const crypto = require('node:crypto');

const PLANS = Object.freeze({
  monthly: Object.freeze({ name: 'Pro Monthly', amount: 9900, durationDays: 30 }),
  yearly: Object.freeze({ name: 'Pro Yearly', amount: 49900, durationDays: 365 })
});
const FREE_DAILY_CREDITS = 5;

function isValidPaymentSignature(orderId, paymentId, signature, secret) {
  if (![orderId, paymentId, signature, secret].every(value => typeof value === 'string' && value.length > 0)) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest();
  let actual;
  try {
    actual = Buffer.from(signature, 'hex');
  } catch (error) {
    return false;
  }
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function getPlan(planId) {
  return Object.prototype.hasOwnProperty.call(PLANS, planId) ? PLANS[planId] : null;
}

function getRemainingCredits(record, today) {
  if (!record || record.date !== today || !Number.isInteger(record.used)) return FREE_DAILY_CREDITS;
  return Math.max(0, FREE_DAILY_CREDITS - Math.max(0, record.used));
}

module.exports = { FREE_DAILY_CREDITS, PLANS, getPlan, getRemainingCredits, isValidPaymentSignature };
