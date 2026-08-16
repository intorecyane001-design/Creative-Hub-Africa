// Order lifecycle transitions driven by verified payments. These are the ONLY
// places an order becomes "completed" and a seller's balance is credited in
// milestone 5 — both the webhook handler and the return-page verification go
// through completeOrder(), so the math and the idempotency live in one spot.
//
// Credit rule (plan Section 5): the buyer pays the full amount; the platform
// keeps the commission (platform_fee) and the seller's balance is credited
// with the STORED seller_earnings — the split was computed once at order
// creation (computeSplit in utils/marketplace.js) and is NEVER re-computed
// here.
const prisma = require('../lib/prisma');

// Complete a pending order exactly once: status pending → completed AND credit
// the seller's balance. Returns:
//   { completed: true,  reason: 'completed',          order }
//   { completed: false, reason: 'already_completed',  order }   (idempotent)
//   { completed: false, reason: 'not_pending:<status>', order }
//   { completed: false, reason: 'not_found', order: null }
// The whole transition + credit runs inside a transaction: a concurrent
// duplicate webhook can never double-credit the seller.
async function completeOrder(orderId) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { product: { include: { seller: true, course: true } } },
    });
    if (!order) return { completed: false, reason: 'not_found', order: null };
    if (order.status === 'completed') {
      return { completed: false, reason: 'already_completed', order };
    }
    if (order.status !== 'pending') {
      return { completed: false, reason: `not_pending:${order.status}`, order };
    }

    const updated = await tx.order.update({
      where: { id: orderId },
      data: { status: 'completed' },
      include: { product: { include: { course: true } } },
    });

    if (order.product && order.product.seller) {
      await tx.seller.update({
        where: { id: order.product.seller.id },
        data: { balance: { increment: Number(order.sellerEarnings) } },
      });
    }

    return { completed: true, reason: 'completed', order: updated };
  });
}

// Mark a pending order as failed (Flutterwave reported a failed/cancelled
// payment). Idempotent; never credits anything. The buyer can create a fresh
// order to retry.
async function markOrderFailed(orderId) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) return { completed: false, reason: 'not_found', order: null };
    if (order.status !== 'pending') {
      return { completed: false, reason: `not_pending:${order.status}`, order };
    }
    const updated = await tx.order.update({
      where: { id: orderId },
      data: { status: 'failed' },
    });
    return { completed: true, reason: 'failed', order: updated };
  });
}

module.exports = { completeOrder, markOrderFailed };
