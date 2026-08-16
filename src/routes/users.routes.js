const express = require('express');
const {
  listUsers,
  adminOverview,
  sellerOverview,
} = require('../controllers/users.controller');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');

const router = express.Router();

// Example protected routes demonstrating role-based access.
router.get('/', authenticate, requireRole('admin'), asyncHandler(listUsers));
router.get('/admin/overview', authenticate, requireRole('admin'), asyncHandler(adminOverview));
router.get('/seller/overview', authenticate, requireRole('seller'), asyncHandler(sellerOverview));

module.exports = router;
