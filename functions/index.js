const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');
const { getAuth } = require('firebase-admin/auth');
const { FieldValue, Timestamp, getFirestore } = require('firebase-admin/firestore');
const Razorpay = require('razorpay');
const { FREE_DAILY_CREDITS, getPlan, getRemainingCredits, isValidPaymentSignature } = require('./payment-utils');

admin.initializeApp();

const db = getFirestore();
const RAZORPAY_KEY_ID = 'rzp_live_U8G6bYhVSVOIiN';
const RAZORPAY_KEY_SECRET = defineSecret('RAZORPAY_KEY_SECRET');
const functionOptions = {
  region: 'asia-south1',
  cors: ['https://studiobox.in', 'http://localhost:8765', 'http://127.0.0.1:8765'],
  maxInstances: 10
};

function razorpayClient() {
  const keySecret = RAZORPAY_KEY_SECRET.value();
  if (!keySecret) throw new Error('Razorpay server secret is not configured.');
  return new Razorpay({ key_id: RAZORPAY_KEY_ID, key_secret: keySecret });
}

async function authenticatedUid(request) {
  const authorization = request.get('authorization') || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    const error = new Error('Sign in before starting checkout.');
    error.status = 401;
    throw error;
  }
  try {
    const decoded = await getAuth().verifyIdToken(match[1]);
    return decoded.uid;
  } catch {
    const error = new Error('Your sign-in session is invalid or expired.');
    error.status = 401;
    throw error;
  }
}

function requirePost(request, response) {
  response.set('Cache-Control', 'no-store');
  if (request.method === 'OPTIONS') {
    response.status(204).end();
    return false;
  }
  if (request.method !== 'POST') {
    response.status(405).json({ error: 'Use POST for this endpoint.' });
    return false;
  }
  return true;
}

function sendError(response, error, fallbackMessage) {
  const status = Number.isInteger(error.status) ? error.status : 500;
  if (status >= 500) console.error(fallbackMessage, error);
  response.status(status).json({
    error: status >= 500 ? fallbackMessage : error.message
  });
}

function membershipResponse(record) {
  const now = Date.now();
  const expiresAt = record?.expiresAt?.toMillis?.() || 0;
  const active = record?.isPro === true && expiresAt > now;
  return {
    verified: true,
    isPro: active,
    plan: active ? record.plan : 'Free',
    expiresAt: active ? new Date(expiresAt).toISOString() : null
  };
}

function indiaDateKey() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

exports.razorpayCreateOrder = onRequest(
  { ...functionOptions, secrets: [RAZORPAY_KEY_SECRET] },
  async (request, response) => {
    if (!requirePost(request, response)) return;
    try {
      const uid = await authenticatedUid(request);
      const planId = request.body?.planId;
      const plan = getPlan(planId);
      if (!plan) {
        response.status(400).json({ error: 'Choose a valid Pro plan.' });
        return;
      }

      const receipt = `sb-${planId}-${Date.now()}`;
      const order = await razorpayClient().orders.create({
        amount: plan.amount,
        currency: 'INR',
        receipt,
        notes: { firebaseUid: uid, planId }
      });
      await db.collection('razorpayOrders').doc(order.id).create({
        uid,
        planId,
        amount: plan.amount,
        currency: 'INR',
        status: 'created',
        createdAt: FieldValue.serverTimestamp()
      });
      response.status(200).json({ orderId: order.id, amount: plan.amount, currency: 'INR' });
    } catch (error) {
      sendError(response, error, 'Could not create a secure Razorpay order.');
    }
  }
);

exports.razorpayVerifyPayment = onRequest(
  { ...functionOptions, secrets: [RAZORPAY_KEY_SECRET] },
  async (request, response) => {
    if (!requirePost(request, response)) return;
    try {
      const uid = await authenticatedUid(request);
      const { planId, orderId, payment } = request.body || {};
      const plan = getPlan(planId);
      const paymentId = payment?.razorpay_payment_id;
      const paymentOrderId = payment?.razorpay_order_id;
      const signature = payment?.razorpay_signature;
      if (!plan || !/^order_[A-Za-z0-9]+$/.test(orderId || '') || orderId !== paymentOrderId || !/^pay_[A-Za-z0-9]+$/.test(paymentId || '')) {
        response.status(400).json({ error: 'The payment response is incomplete or invalid.' });
        return;
      }

      const keySecret = RAZORPAY_KEY_SECRET.value();
      if (!isValidPaymentSignature(orderId, paymentId, signature, keySecret)) {
        response.status(400).json({ error: 'Razorpay signature verification failed.' });
        return;
      }

      const orderRef = db.collection('razorpayOrders').doc(orderId);
      const orderSnapshot = await orderRef.get();
      if (!orderSnapshot.exists) {
        response.status(404).json({ error: 'This Razorpay order was not found.' });
        return;
      }
      const orderData = orderSnapshot.data();
      if (orderData.uid !== uid || orderData.planId !== planId || orderData.amount !== plan.amount) {
        response.status(403).json({ error: 'This payment does not match your account and selected plan.' });
        return;
      }

      const razorpay = razorpayClient();
      let verifiedPayment = await razorpay.payments.fetch(paymentId);
      if (verifiedPayment.order_id !== orderId || verifiedPayment.amount !== plan.amount || verifiedPayment.currency !== 'INR') {
        response.status(400).json({ error: 'The payment amount or order did not match.' });
        return;
      }
      if (verifiedPayment.status === 'authorized') {
        verifiedPayment = await razorpay.payments.capture(paymentId, plan.amount, 'INR');
      }
      if (verifiedPayment.status !== 'captured') {
        response.status(402).json({ error: 'Payment has not been captured; Pro access was not enabled.' });
        return;
      }

      const result = await db.runTransaction(async transaction => {
        const freshOrder = await transaction.get(orderRef);
        if (!freshOrder.exists || freshOrder.data().uid !== uid || freshOrder.data().planId !== planId) {
          const error = new Error('This order is not available for this account.');
          error.status = 403;
          throw error;
        }
        const subscriptionRef = db.collection('subscriptions').doc(uid);
        const subscriptionSnapshot = await transaction.get(subscriptionRef);
        if (freshOrder.data().status === 'paid') {
          return membershipResponse(subscriptionSnapshot.data());
        }
        if (freshOrder.data().status !== 'created') {
          const error = new Error('This order has already been processed.');
          error.status = 409;
          throw error;
        }

        const current = subscriptionSnapshot.data();
        const now = Date.now();
        const oldExpiry = current?.expiresAt?.toMillis?.() || 0;
        const startsAt = current?.isPro === true && oldExpiry > now ? oldExpiry : now;
        const expiresAt = Timestamp.fromMillis(startsAt + plan.durationDays * 24 * 60 * 60 * 1000);
        const nextMembership = {
          isPro: true,
          plan: plan.name,
          planId,
          paymentId,
          expiresAt,
          updatedAt: FieldValue.serverTimestamp()
        };
        transaction.update(orderRef, {
          status: 'paid',
          paymentId,
          verifiedAt: FieldValue.serverTimestamp()
        });
        transaction.set(subscriptionRef, nextMembership, { merge: true });
        return membershipResponse(nextMembership);
      });
      if (!result.isPro) {
        response.status(409).json({ error: 'This payment is valid, but the Pro access period has expired.' });
        return;
      }
      response.status(200).json(result);
    } catch (error) {
      sendError(response, error, 'Could not verify the Razorpay payment.');
    }
  }
);

exports.razorpaySubscriptionStatus = onRequest(functionOptions, async (request, response) => {
  if (!requirePost(request, response)) return;
  try {
    const uid = await authenticatedUid(request);
    const [subscriptionSnapshot, creditSnapshot] = await Promise.all([
      db.collection('subscriptions').doc(uid).get(),
      db.collection('aiCredits').doc(uid).get()
    ]);
    const membership = membershipResponse(subscriptionSnapshot.exists ? subscriptionSnapshot.data() : null);
    response.status(200).json({
      ...membership,
      remainingCredits: membership.isPro
        ? null
        : getRemainingCredits(creditSnapshot.exists ? creditSnapshot.data() : null, indiaDateKey())
    });
  } catch (error) {
    sendError(response, error, 'Could not read the verified subscription status.');
  }
});

exports.consumeAICredit = onRequest(functionOptions, async (request, response) => {
  if (!requirePost(request, response)) return;
  try {
    const uid = await authenticatedUid(request);
    const today = indiaDateKey();
    const subscriptionRef = db.collection('subscriptions').doc(uid);
    const creditRef = db.collection('aiCredits').doc(uid);
    const result = await db.runTransaction(async transaction => {
      const [subscriptionSnapshot, creditSnapshot] = await Promise.all([
        transaction.get(subscriptionRef),
        transaction.get(creditRef)
      ]);
      const membership = membershipResponse(subscriptionSnapshot.exists ? subscriptionSnapshot.data() : null);
      if (membership.isPro) {
        return { allowed: true, isPro: true, unlimited: true, remainingCredits: null, plan: membership.plan };
      }

      const current = creditSnapshot.exists ? creditSnapshot.data() : null;
      const remaining = getRemainingCredits(current, today);
      if (remaining <= 0) return { allowed: false, isPro: false, unlimited: false, remainingCredits: 0 };
      const used = current?.date === today && Number.isInteger(current.used) ? Math.max(0, current.used) : 0;
      const remainingCredits = Math.max(0, FREE_DAILY_CREDITS - used - 1);
      transaction.set(creditRef, {
        date: today,
        used: used + 1,
        updatedAt: FieldValue.serverTimestamp()
      });
      return { allowed: true, isPro: false, unlimited: false, remainingCredits };
    });
    response.status(200).json(result);
  } catch (error) {
    sendError(response, error, 'Could not verify or consume an AI credit.');
  }
});
