const prisma = require('../lib/prisma');
const { HttpError, ok } = require('../utils/http');
const { hasCompletedOrder } = require('../utils/marketplace');

// POST /api/products/:productId/reviews — buyer only. Requires a completed
// order for the product; one review per buyer per product (enforced by the
// @@unique([buyerId, productId]) constraint as well as this pre-check).
async function createReview(req, res) {
  const productId = parseInt(req.params.productId, 10);
  if (!Number.isInteger(productId) || productId <= 0) {
    throw new HttpError(400, 'Invalid product id.', 'VALIDATION_ERROR');
  }

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw new HttpError(404, 'Product not found.', 'NOT_FOUND');

  const body = req.body || {};
  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new HttpError(400, 'rating must be an integer between 1 and 5.', 'VALIDATION_ERROR');
  }
  const comment = typeof body.comment === 'string' ? body.comment.trim() : '';

  if (!(await hasCompletedOrder(req.user.id, productId))) {
    throw new HttpError(
      403,
      'You can only review a product after a completed purchase.',
      'PURCHASE_REQUIRED'
    );
  }

  const existing = await prisma.review.findUnique({
    where: { buyerId_productId: { buyerId: req.user.id, productId } },
  });
  if (existing) {
    throw new HttpError(409, 'You have already reviewed this product.', 'DUPLICATE_REVIEW');
  }

  const review = await prisma.review.create({
    data: { buyerId: req.user.id, productId, rating, comment },
    include: { buyer: { select: { id: true, name: true } } },
  });
  ok(res, review, 201);
}

// GET /api/products/:productId/reviews — public. Newest first.
async function listReviews(req, res) {
  const productId = parseInt(req.params.productId, 10);
  if (!Number.isInteger(productId) || productId <= 0) {
    throw new HttpError(400, 'Invalid product id.', 'VALIDATION_ERROR');
  }

  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true },
  });
  if (!product) throw new HttpError(404, 'Product not found.', 'NOT_FOUND');

  const reviews = await prisma.review.findMany({
    where: { productId },
    include: { buyer: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'desc' },
  });
  ok(res, reviews);
}

module.exports = { createReview, listReviews };
