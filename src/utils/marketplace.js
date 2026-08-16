// Shared marketplace helpers: allowed values, commission math, access checks.
const env = require('../config/env');
const prisma = require('../lib/prisma');

const PRODUCT_CATEGORIES = ['website', 'template', 'course'];
const PRODUCT_STATUSES = ['draft', 'published', 'archived'];
// "failed" marks a payment that Flutterwave reported as failed/cancelled —
// the buyer can create a fresh order to retry. Refunded is set by admins.
const ORDER_STATUSES = ['pending', 'completed', 'failed', 'refunded'];
const WITHDRAWAL_STATUSES = ['pending', 'processed', 'rejected'];

// Effective commission rate for a seller: their profile rate when set and
// positive, otherwise the platform default (DEFAULT_COMMISSION_RATE env, 20%).
function effectiveCommissionRate(seller) {
  const rate =
    seller && seller.commissionRate !== null && seller.commissionRate !== undefined
      ? Number(seller.commissionRate)
      : Number(env.defaultCommissionRate);
  return rate > 0 ? rate : Number(env.defaultCommissionRate);
}

// Commission split (Section 5 of the plan): buyer pays the full amount, the
// platform deducts commission (rate %), the remainder is credited to the
// seller's balance. Rounded to 2dp and returned as fixed-point strings so
// Decimal columns serialize consistently ("5.80", not "5.8").
function computeSplit(amount, commissionRate) {
  const fee = Math.round(amount * (commissionRate / 100) * 100) / 100;
  const earnings = Math.round((amount - fee) * 100) / 100;
  return {
    platformFee: fee.toFixed(2),
    sellerEarnings: earnings.toFixed(2),
  };
}

// Seller profile for a user, or null if the user has none.
function findSellerForUser(userId) {
  return prisma.seller.findUnique({ where: { userId } });
}

// Truthy when the buyer has a completed order for the product.
function hasCompletedOrder(buyerId, productId) {
  return prisma.order.findFirst({
    where: { buyerId, productId, status: 'completed' },
  });
}

module.exports = {
  PRODUCT_CATEGORIES,
  PRODUCT_STATUSES,
  ORDER_STATUSES,
  WITHDRAWAL_STATUSES,
  effectiveCommissionRate,
  computeSplit,
  findSellerForUser,
  hasCompletedOrder,
};
