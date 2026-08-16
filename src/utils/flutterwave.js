// Flutterwave v3 API client (server-side).
// All calls are server-to-server with the SECRET key — never expose the
// secret to the browser. The public key is only used by the client-side
// inline checkout modal (VITE_FLW_PUBLIC_KEY).
//
// API reference: https://developer.flutterwave.com/reference
//   POST /v3/payments                          — create a payment (hosted link)
//   GET  /v3/transactions/:id/verify           — verify by transaction id
//   GET  /v3/transactions/verify_by_reference  — verify by tx_ref
const env = require('../config/env');

const FLW_API_BASE = (env.flwApiBase || 'https://api.flutterwave.com/v3').replace(/\/+$/, '');

// True when a secret key is present. Everything else (webhook verification,
// payment creation) is gated on this — missing keys must fail gracefully,
// never fall back to a dev bypass.
function isConfigured() {
  return Boolean(env.flwSecretKey);
}

function authHeaders() {
  return {
    Authorization: `Bearer ${env.flwSecretKey}`,
    'Content-Type': 'application/json',
  };
}

// The payment payload sent to Flutterwave (and mirrored to the client for the
// inline modal). tx_ref is the order's stored flutterwaveRef — unique per
// order, so the webhook / return-page verification can look the order up.
function buildPaymentPayload(order, buyer) {
  const product = order.product || {};
  return {
    tx_ref: order.flutterwaveRef,
    amount: Number(order.amount),
    currency: env.flwCurrency || 'USD',
    redirect_url: `${env.flwRedirectBase}/checkout/${order.id}`,
    customer: {
      email: buyer.email,
      name: buyer.name || buyer.email,
    },
    customizations: {
      title: product.title
        ? `CreativeHub Africa — ${product.title}`
        : 'CreativeHub Africa purchase',
      description: product.description || 'Digital product purchase on CreativeHub Africa',
    },
    meta: {
      orderId: String(order.id),
      productId: String(order.productId || ''),
    },
  };
}

// POST /v3/payments — creates the payment and returns the hosted checkout
// link (data.link). Throws on API errors (bad/unauthorized key, network…).
async function createPayment(payload) {
  let res;
  try {
    res = await fetch(`${FLW_API_BASE}/payments`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
  } catch (err) {
    const e = new Error(`Flutterwave payment creation failed (network): ${err.message}`);
    e.code = 'FLW_API_ERROR';
    e.status = 502;
    throw e;
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.status !== 'success') {
    const e = new Error(
      json.message || `Flutterwave payment creation failed (HTTP ${res.status})`
    );
    e.code = 'FLW_API_ERROR';
    e.status = res.status || 502;
    throw e;
  }
  return json.data || {};
}

// GET /v3/transactions/:id/verify — canonical verification by transaction id
// (the webhook payload carries data.id). Returns the verified transaction
// object, or null when the call fails / the transaction isn't found.
async function verifyById(transactionId) {
  if (!transactionId) return null;
  try {
    const res = await fetch(`${FLW_API_BASE}/transactions/${transactionId}/verify`, {
      headers: authHeaders(),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.status !== 'success' || !json.data) return null;
    return json.data;
  } catch {
    return null;
  }
}

// GET /v3/transactions/verify_by_reference?tx_ref=… — verification when we
// only know the order's tx_ref (used by the buyer's return page before the
// webhook has landed).
async function verifyByTxRef(txRef) {
  if (!txRef) return null;
  try {
    const res = await fetch(
      `${FLW_API_BASE}/transactions/verify_by_reference?tx_ref=${encodeURIComponent(txRef)}`,
      { headers: authHeaders() }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.status !== 'success' || !json.data) return null;
    return json.data;
  } catch {
    return null;
  }
}

module.exports = { isConfigured, buildPaymentPayload, createPayment, verifyById, verifyByTxRef };
