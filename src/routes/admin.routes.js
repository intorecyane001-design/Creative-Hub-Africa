const express = require('express');
const {
  listSellers,
  updateSeller,
  listAdminProducts,
  moderateProduct,
} = require('../controllers/admin.controller');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');

const router = express.Router();

// Everything under /api/admin is admin-only (role check applies to the whole
// router, so no individual handler can forget it).
router.use(authenticate, requireRole('admin'));

router.get('/sellers', asyncHandler(listSellers));
router.patch('/sellers/:id', asyncHandler(updateSeller));
router.get('/products', asyncHandler(listAdminProducts));
router.patch('/products/:id', asyncHandler(moderateProduct));

module.exports = router;
