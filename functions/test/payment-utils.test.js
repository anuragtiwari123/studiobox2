const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { FREE_DAILY_CREDITS, getPlan, getRemainingCredits, isValidPaymentSignature } = require('../payment-utils');

test('only the configured monthly and yearly plans resolve', () => {
  assert.deepEqual(getPlan('monthly'), { name: 'Pro Monthly', amount: 9900, durationDays: 30 });
  assert.deepEqual(getPlan('yearly'), { name: 'Pro Yearly', amount: 49900, durationDays: 365 });
  assert.equal(getPlan('custom'), null);
});

test('Razorpay checkout signatures require the exact order, payment, and secret', () => {
  const orderId = 'order_example123';
  const paymentId = 'pay_example456';
  const secret = 'test-secret';
  const signature = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  assert.equal(isValidPaymentSignature(orderId, paymentId, signature, secret), true);
  assert.equal(isValidPaymentSignature(orderId, paymentId, '0'.repeat(64), secret), false);
  assert.equal(isValidPaymentSignature('', paymentId, signature, secret), false);
});

test('daily AI credits reset by day and clamp at zero', () => {
  assert.equal(FREE_DAILY_CREDITS, 5);
  assert.equal(getRemainingCredits({ date: '2026-12-05', used: 2 }, '2026-12-05'), 3);
  assert.equal(getRemainingCredits({ date: '2026-12-04', used: 5 }, '2026-12-05'), 5);
  assert.equal(getRemainingCredits({ date: '2026-12-05', used: 9 }, '2026-12-05'), 0);
});
