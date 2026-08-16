// Payment endpoints (milestone 5 — real Flutterwave flow).
//   POST /api/payments/initialize    — buyer; create a payment for a pending order
//   POST /api/payments/webhook       — Flutterwave server-to-server events
//   GET  /api/payments/verify/:orderId — buyer's return page reconciliation
//
// Robustness decisions (documented in README):
//   * The webhook NEVER trusts the payload alone: when FLW_WEBHOOK_SECRET is
//     set the verif-hash header must match, and a "successful" event is only
//     acted on after re-verifying with Flutterwave's verify endpoint (by
//     transaction id, falling back to tx_ref). If verification is impossible
//     (no keys yet, API down) the order is left pending and responds 200 —
//     the buyer's return page reconciles later via GET /verify/:orderId.
//   * Completing an order / crediting the seller goes through
//     completeOrder() (utils/payments.js) — idempotent, transactional, and
//     uses the seller_earnings stored at order creation.
const prisma = require('../lib/prisma');
const env = require('../config/env');
const { HttpError, ok, fail } = require('../utils/http');
const flw = require('../utils/flutterwave');
const { completeOrder, markOrderFailed } = require('../utils/payments');

// POST /api/payments/initialize — buyer only. Validates the order belongs to
// the buyer and is still pending, then returns everything the client needs to
// pay: the hosted payment link (when the Flutterwave API accepted it) plus the
// inline-modal payload (public key, amount, currency, tx_ref, customer,
// redirect_url). With an empty FLW_SECRET_KEY this returns a clear 503 so the
// frontend can show "payments not configured" instead of a broken modal.
async function initializePayment(req, res) {
  const orderId = parseInt(req.body && req.body.orderId, 10);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    throw new HttpError(400, 'orderId is required.', 'VALIDATION_ERROR');
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { product: true },
  });
  if (!order) throw new HttpError(404, 'Order not found.', 'NOT_FOUND');
  if (order.buyerId !== req.user.id) {
    throw new HttpError(403, 'You can only pay for your own orders.', 'FORBIDDEN');
  }
  if (order.status !== 'pending') {
    throw new HttpError(
      400,
      `This order cannot be paid (status: ${order.status}).`,
      'INVALID_ORDER_STATE'
    );
  }
  if (!flw.isConfigured()) {
    throw new HttpError(
      503,
      'Payments are not configured yet — the Flutterwave keys are missing. Please try again later.',
      'PAYMENT_NOT_CONFIGURED'
    );
  }

  const buyer = await prisma.user.findUnique({ where: { id: order.buyerId } });
  const payload = flw.buildPaymentPayload(order, buyer);

  // The inline modal is the primary client flow, so a failed payment-creation
  // call must not block checkout: return the payload with paymentLink null and
  // the reason in linkError (logged server-side too).
  let paymentLink = null;
  let linkError = null;
  try {
    const created = await flw.createPayment(payload);
    paymentLink = created.link || null;
  } catch (err) {
    linkError = err.message;
    console.warn('[payments] initialize: Flutterwave payment creation failed:', err.message);
  }

  ok(res, {
    paymentLink,
    linkError,
    publicKey: env.flwPublicKey || null,
    amount: Number(order.amount),
    currency: env.flwCurrency || 'USD',
    txRef: order.flutterwaveRef,
    orderId: order.id,
    customer: { email: buyer.email, name: buyer.name },
    redirectUrl: payload.redirect_url,
  });
}

// POST /api/payments/webhook — Flutterwave event delivery. Responds 200 fast;
// processing errors never bounce back to Flutterwave's retry loop.
async function webhook(req, res) {
  try {
    // Signature check when the webhook secret is configured. Without a secret
    // (dev only) we still re-verify every successful event via the API below.
    if (env.flwWebhookSecret) {
      const hash = req.headers['verif-hash'];
      if (!hash || hash !== env.flwWebhookSecret) {
        return fail(res, 401, 'Invalid webhook signature.', 'INVALID_SIGNATURE');
      }
    }

    const payload = req.body || {};
    const data = payload.data || {};
    const txRef = data.tx_ref;
    if (!txRef) return ok(res, { received: true, ignored: 'missing tx_ref' });

    const order = await prisma.order.findUnique({ where: { flutterwaveRef: txRef } });
    if (!order) return ok(res, { received: true, ignored: 'unknown tx_ref' });

    const status = String(data.status || '').toLowerCase();
    if (status === 'successful' || status === 'success') {
      // Never trust the payload alone — re-verify with Flutterwave.
      const verified = await verifyPayment(data, order);
      if (verified) {
        const result = await completeOrder(order.id);
        console.log(
          `[payments] webhook: order ${order.id} → completed (${result.reason})`
        );
      } else {
        console.warn(
          `[payments] webhook: order ${order.id} NOT completed — verification failed/keys missing; ` +
            'left pending so the buyer return page can reconcile.'
        );
      }
    } else if (status === 'failed' || status === 'cancelled') {
      const result = await markOrderFailed(order.id);
      console.log(`[payments] webhook: order ${order.id} → failed (${result.reason})`);
    } else {
      console.log(`[payments] webhook: unhandled event "${payload.event}" status "${status}" — ignoring`);
    }
    ok(res, { received: true });
  } catch (err) {
    console.error('[payments] webhook error:', err);
    ok(res, { received: true });
  }
}

// Re-verify a webhook "successful" event against Flutterwave. Returns the
// verified transaction when it matches the order (status successful, tx_ref
// and amount agree), otherwise null. Requires a secret key; without one we
// deliberately do NOT act on the event (leave the order pending).
async function verifyPayment(data, order) {
  if (!flw.isConfigured()) return null;
  // Prefer transaction id (canonical), fall back to tx_ref lookup.
  let verified = await flw.verifyById(data.id);
  if (!verified) verified = await flw.verifyByTxRef(order.flutterwaveRef);
  if (!verified) return null;
  if (String(verified.status).toLowerCase() !== 'successful') return null;
  if (verified.tx_ref && verified.tx_ref !== order.flutterwaveRef) return null;
  const amount = Number(verified.amount);
  if (Number.isFinite(amount) && amount !== Number(order.amount)) return null;
  return verified;
}

// GET /api/payments/verify/:orderId — buyer's return page. If the order is
// already completed, returns it as-is. If it's pending and the webhook hasn't
// landed yet, re-verifies with Flutterwave by tx_ref and completes it through
// the same idempotent path. Never marks anything without verification.
async function verifyOrder(req, res) {
  const orderId = parseInt(req.params.orderId, 10);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    throw new HttpError(400, 'Invalid order id.', 'VALIDATION_ERROR');
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { product: { include: { course: true } } },
  });
  if (!order) throw new HttpError(404, 'Order not found.', 'NOT_FOUND');
  if (order.buyerId !== req.user.id && req.user.role !== 'admin') {
    throw new HttpError(403, 'You can only verify your own orders.', 'FORBIDDEN');
  }

  let paymentNotConfigured = false;

  if (order.status === 'pending') {
    if (flw.isConfigured()) {
      const verified = await flw.verifyByTxRef(order.flutterwaveRef);
      if (
        verified &&
        String(verified.status).toLowerCase() === 'successful' &&
        (!verified.tx_ref || verified.tx_ref === order.flutterwaveRef)
      ) {
        const amount = Number(verified.amount);
        if (!Number.isFinite(amount) || amount === Number(order.amount)) {
          await completeOrder(order.id); // idempotent
        }
      }
    } else {
      paymentNotConfigured = true;
    }
  }

  const fresh = await prisma.order.findUnique({
    where: { id: orderId },
    include: { product: { include: { course: true } } },
  });
  const completed = fresh.status === 'completed';
  const download = completed
    ? {
        fileUrl: fresh.product ? fresh.product.fileUrl : null,
        category: fresh.product ? fresh.product.category : null,
        courseId: fresh.product && fresh.product.course ? fresh.product.course.id : null,
      }
    : null;

  ok(res, { completed, order: fresh, download, paymentNotConfigured });
}

module.exports = { initializePayment, webhook, verifyOrder };
