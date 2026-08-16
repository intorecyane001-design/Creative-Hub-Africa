const express = require('express');
const authRoutes = require('./auth.routes');
const userRoutes = require('./users.routes');
const productRoutes = require('./products.routes');
const reviewRoutes = require('./reviews.routes');
const orderRoutes = require('./orders.routes');
const withdrawalRoutes = require('./withdrawals.routes');
const courseRoutes = require('./courses.routes');
const paymentRoutes = require('./payments.routes');
const adminRoutes = require('./admin.routes');

const router = express.Router();

// Public health check (used by deployment probes and manual verification).
router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'creativehub-africa-api',
    time: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/products', productRoutes);
router.use('/products', reviewRoutes);
router.use('/orders', orderRoutes);
router.use('/withdrawals', withdrawalRoutes);
router.use('/courses', courseRoutes);
router.use('/payments', paymentRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
