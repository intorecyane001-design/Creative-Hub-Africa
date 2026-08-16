// Admin panel endpoints (Milestone 4): seller approval/commission, product
// moderation. Overview/orders/withdrawals live in their existing controllers
// (users.controller.js, orders.controller.js, withdrawals.controller.js).
const prisma = require('../lib/prisma');
const { HttpError, ok } = require('../utils/http');

const SELLER_STATUSES = ['pending', 'approved', 'rejected'];
const PRODUCT_STATUSES = ['draft', 'published', 'archived'];

function parseId(raw, label = 'id') {
  const id = parseInt(raw, 10);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, `Invalid ${label}.`, 'VALIDATION_ERROR');
  }
  return id;
}

// GET /api/admin/sellers — admin. All seller profiles with account info,
// product counts and balances, newest first.
async function listSellers(req, res) {
  const sellers = await prisma.seller.findMany({
    include: {
      user: { select: { id: true, name: true, email: true } },
      _count: { select: { products: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  ok(
    res,
    sellers.map((s) => ({
      id: s.id,
      businessName: s.businessName,
      bio: s.bio,
      status: s.status,
      commissionRate: Number(s.commissionRate),
      balance: Number(s.balance),
      productCount: s._count.products,
      user: s.user,
      createdAt: s.createdAt,
    }))
  );
}

// PATCH /api/admin/sellers/:id — admin. Approve/reject a seller
// ({status: "approved"|"rejected"|"pending"}) and/or set their commission
// rate ({commissionRate: number, 0–100}). At least one field is required.
async function updateSeller(req, res) {
  const id = parseId(req.params.id, 'seller id');
  const body = req.body || {};
  const data = {};

  if (body.status !== undefined) {
    if (!SELLER_STATUSES.includes(body.status)) {
      throw new HttpError(
        400,
        `status must be one of: ${SELLER_STATUSES.join(', ')}`,
        'VALIDATION_ERROR'
      );
    }
    data.status = body.status;
  }
  if (body.commissionRate !== undefined) {
    const rate = Number(body.commissionRate);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
      throw new HttpError(
        400,
        'commissionRate must be a number between 0 and 100.',
        'VALIDATION_ERROR'
      );
    }
    data.commissionRate = Math.round(rate * 100) / 100;
  }
  if (Object.keys(data).length === 0) {
    throw new HttpError(
      400,
      'Provide status and/or commissionRate to update.',
      'VALIDATION_ERROR'
    );
  }

  const seller = await prisma.seller.findUnique({ where: { id } });
  if (!seller) throw new HttpError(404, 'Seller not found.', 'NOT_FOUND');

  const updated = await prisma.seller.update({
    where: { id },
    data,
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  ok(res, {
    id: updated.id,
    businessName: updated.businessName,
    status: updated.status,
    commissionRate: Number(updated.commissionRate),
    balance: Number(updated.balance),
    user: updated.user,
  });
}

// GET /api/admin/products — admin. All products with seller info, optional
// ?status filter (draft|published|archived).
async function listAdminProducts(req, res) {
  const { status } = req.query;
  if (status && !PRODUCT_STATUSES.includes(status)) {
    throw new HttpError(
      400,
      `status must be one of: ${PRODUCT_STATUSES.join(', ')}`,
      'VALIDATION_ERROR'
    );
  }
  const products = await prisma.product.findMany({
    where: status ? { status } : {},
    include: {
      seller: {
        select: {
          id: true,
          businessName: true,
          user: { select: { name: true, email: true } },
        },
      },
      _count: { select: { orders: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  ok(
    res,
    products.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      category: p.category,
      price: Number(p.price),
      previewUrl: p.previewUrl,
      status: p.status,
      createdAt: p.createdAt,
      orderCount: p._count.orders,
      seller: p.seller
        ? { id: p.seller.id, businessName: p.seller.businessName, user: p.seller.user }
        : null,
    }))
  );
}

// PATCH /api/admin/products/:id — admin. Moderation: force-publish
// ({status:"published"}), archive, or restore to draft.
async function moderateProduct(req, res) {
  const id = parseId(req.params.id, 'product id');
  const status = (req.body || {}).status;
  if (!PRODUCT_STATUSES.includes(status)) {
    throw new HttpError(
      400,
      `status must be one of: ${PRODUCT_STATUSES.join(', ')}`,
      'VALIDATION_ERROR'
    );
  }
  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) throw new HttpError(404, 'Product not found.', 'NOT_FOUND');

  const updated = await prisma.product.update({ where: { id }, data: { status } });
  ok(res, { id: updated.id, title: updated.title, status: updated.status });
}

module.exports = { listSellers, updateSeller, listAdminProducts, moderateProduct };
