const express = require('express');
const { createOrder, listOrders, getOrder } = require('../controllers/orders.controller');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');

const router = express.Router();

router.post('/', authenticate, requireRole('buyer'), asyncHandler(createOrder));
// Buyer sees own orders; seller sees orders on their products; admin sees all.
router.get('/', authenticate, requireRole('buyer', 'seller', 'admin'), asyncHandler(listOrders));
router.get('/:id', authenticate, requireRole('buyer', 'admin'), asyncHandler(getOrder));

module.exports = router;
