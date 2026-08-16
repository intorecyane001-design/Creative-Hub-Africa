const express = require('express');
const {
  initializePayment,
  webhook,
  verifyOrder,
} = require('../controllers/payments.controller');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');

const router = express.Router();

// Buyer initializes payment for a pending order.
router.post('/initialize', authenticate, requireRole('buyer'), asyncHandler(initializePayment));

// Flutterwave server-to-server webhook — deliberately NO auth middleware: the
// controller verifies the verif-hash header (when FLW_WEBHOOK_SECRET is set)
// and re-verifies every "successful" event with the Flutterwave API.
router.post('/webhook', asyncHandler(webhook));

// Buyer's return page after payment (also reconciles webhooks that haven't
// landed yet). Admin may check any order.
router.get('/verify/:orderId', authenticate, requireRole('buyer', 'admin'), asyncHandler(verifyOrder));

module.exports = router;
