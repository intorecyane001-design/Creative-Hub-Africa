const crypto = require('crypto');
const prisma = require('../lib/prisma');
const { HttpError, ok } = require('../utils/http');
const {
  ORDER_STATUSES,
  effectiveCommissionRate,
  computeSplit,
  findSellerForUser,
} = require('../utils/marketplace');

// POST /api/orders — buyer only. Creates an order with status "pending",
// computing amount / platform_fee / seller_earnings up front using the
// seller's commission rate (Section 5 of the plan). Real Flutterwave payment
// verification is a later milestone — flutterwave_ref is a unique placeholder
// until then, and the seller's balance is only credited on completion.
async function createOrder(req, res) {
  const body = req.body || {};
  const productId = parseInt(body.productId, 10);
  if (!Number.isInteger(productId) || productId <= 0) {
    throw new HttpError(400, 'productId is required.', 'VALIDATION_ERROR');
  }

  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { seller: true },
  });
  if (!product) throw new HttpError(404, 'Product not found.', 'NOT_FOUND');
  if (product.status !== 'published') {
    throw new HttpError(400, 'This product is not available for purchase.', 'NOT_AVAILABLE');
  }

  const commissionRate = effectiveCommissionRate(product.seller);
  const { platformFee, sellerEarnings } = computeSplit(Number(product.price), commissionRate);
  const flutterwaveRef = `FLW-PENDING-${Date.now()}-${crypto
    .randomBytes(4)
    .toString('hex')
    .toUpperCase()}`;

  const order = await prisma.order.create({
    data: {
      buyerId: req.user.id,
      productId: product.id,
      amount: product.price,
      platformFee,
      sellerEarnings,
      status: 'pending',
      flutterwaveRef,
    },
    include: {
      product: {
        include: {
          seller: { select: { id: true, businessName: true } },
          course: { select: { id: true, totalLessons: true } },
        },
      },
    },
  });
  ok(res, order, 201);
}

// GET /api/orders — buyer: their own orders. Seller: orders on their own
// products. Admin: all orders, optionally filtered by
// ?status=pending|completed|refunded.
async function listOrders(req, res) {
  const { status } = req.query;
  if (status && !ORDER_STATUSES.includes(status)) {
    throw new HttpError(
      400,
      `status must be one of: ${ORDER_STATUSES.join(', ')}`,
      'VALIDATION_ERROR'
    );
  }

  const where = status ? { status } : {};
  if (req.user.role === 'buyer') where.buyerId = req.user.id;
  if (req.user.role === 'seller') {
    const seller = await findSellerForUser(req.user.id);
    if (!seller) {
      throw new HttpError(403, 'You need a seller profile to view sales.', 'FORBIDDEN');
    }
    where.product = { sellerId: seller.id };
  }

  const orders = await prisma.order.findMany({
    where,
    include: {
      product: {
        include: {
          seller: { select: { id: true, businessName: true } },
          course: { select: { id: true, totalLessons: true } },
        },
      },
      buyer: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  ok(res, orders);
}

// GET /api/orders/:id — the order's buyer, or any admin.
async function getOrder(req, res) {
  const id = parseInt(req.params.id, 10);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, 'Invalid order id.', 'VALIDATION_ERROR');
  }

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      product: {
        include: {
          seller: { select: { id: true, businessName: true } },
          course: { select: { id: true, totalLessons: true } },
        },
      },
    },
  });
  if (!order) throw new HttpError(404, 'Order not found.', 'NOT_FOUND');
  if (order.buyerId !== req.user.id && req.user.role !== 'admin') {
    throw new HttpError(403, 'You can only view your own orders.', 'FORBIDDEN');
  }
  ok(res, order);
}

module.exports = { createOrder, listOrders, getOrder };
