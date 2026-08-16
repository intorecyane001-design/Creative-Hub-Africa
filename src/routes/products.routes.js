const express = require('express');
const {
  listProducts,
  getProduct,
  listOwnProducts,
  createProduct,
  updateProduct,
  deleteProduct,
} = require('../controllers/products.controller');
const { authenticate, optionalAuth, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');

const router = express.Router();

// Public marketplace listing + detail.
router.get('/', asyncHandler(listProducts));
// Seller's own products (all statuses) — must be registered before /:id.
router.get('/own', authenticate, requireRole('seller'), asyncHandler(listOwnProducts));
// optionalAuth: draft/archived products are visible to their owner/admin.
router.get('/:id', optionalAuth, asyncHandler(getProduct));

// Seller CRUD (own products only — enforced in the controller).
router.post('/', authenticate, requireRole('seller'), asyncHandler(createProduct));
router.patch('/:id', authenticate, requireRole('seller'), asyncHandler(updateProduct));
router.delete('/:id', authenticate, requireRole('seller'), asyncHandler(deleteProduct));

module.exports = router;
