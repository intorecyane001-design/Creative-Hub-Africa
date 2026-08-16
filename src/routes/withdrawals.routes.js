const express = require('express');
const {
  createWithdrawal,
  listWithdrawals,
  updateWithdrawal,
} = require('../controllers/withdrawals.controller');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');

const router = express.Router();

router.post('/', authenticate, requireRole('seller'), asyncHandler(createWithdrawal));
// Seller sees own; admin sees all.
router.get('/', authenticate, requireRole('seller', 'admin'), asyncHandler(listWithdrawals));
// Admin approves (deducts balance) or rejects.
router.patch('/:id', authenticate, requireRole('admin'), asyncHandler(updateWithdrawal));

module.exports = router;
