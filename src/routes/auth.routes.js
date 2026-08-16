const express = require('express');
const { register, login, me } = require('../controllers/auth.controller');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');

const router = express.Router();

router.post('/register', asyncHandler(register)); // public
router.post('/login', asyncHandler(login)); // public
router.get('/me', authenticate, asyncHandler(me)); // any authenticated role

module.exports = router;
