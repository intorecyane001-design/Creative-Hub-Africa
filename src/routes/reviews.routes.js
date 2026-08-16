const express = require('express');
const { createReview, listReviews } = require('../controllers/reviews.controller');
const { authenticate, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');

const router = express.Router();

// Reviews live under /api/products/:productId/reviews.
router.post('/:productId/reviews', authenticate, requireRole('buyer'), asyncHandler(createReview));
router.get('/:productId/reviews', asyncHandler(listReviews));

module.exports = router;
