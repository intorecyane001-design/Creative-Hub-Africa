const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const prisma = require('../lib/prisma');
const { HttpError, ok } = require('../utils/http');

// Used when the email is unknown, so login timing stays similar and we don't
// leak which emails are registered.
const DUMMY_HASH = '$2a$10$CKYSjHcwBhVA.AF9PdzaNuXPr5QBMZw8oUqSmWPP4bKOxHkfkU.au';

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function validateRegister(body) {
  const errors = [];
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const role = body.role || 'buyer';

  if (!name) errors.push('name is required');
  else if (name.length < 2) errors.push('name must be at least 2 characters');

  if (!email) errors.push('email is required');
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('email must be a valid email address');

  if (!password) errors.push('password is required');
  else if (password.length < 8) errors.push('password must be at least 8 characters');

  if (!['buyer', 'seller'].includes(role)) {
    errors.push('role must be "buyer" or "seller" (admin cannot be self-assigned)');
  }

  return { name, email, password, role, errors };
}

// POST /api/auth/register — public. Creates a buyer or a seller account.
// Seller registrations create a seller profile with status "pending" until
// an admin approves it. Admin accounts are created only via the seed script.
async function register(req, res) {
  const body = req.body || {};
  const { name, email, password, role, errors } = validateRegister(body);
  if (errors.length) {
    throw new HttpError(400, errors.join('; '), 'VALIDATION_ERROR');
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new HttpError(409, 'An account with this email already exists.', 'EMAIL_TAKEN');
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role,
      seller: role === 'seller' ? { create: { businessName: name, status: 'pending' } } : undefined,
    },
  });

  const token = signToken(user);
  ok(res, { token, user: publicUser(user) }, 201);
}

// POST /api/auth/login — public. Returns a JWT for valid credentials.
async function login(req, res) {
  const body = req.body || {};
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!email || !password) {
    throw new HttpError(400, 'email and password are required.', 'VALIDATION_ERROR');
  }

  const user = await prisma.user.findUnique({ where: { email } });

  const hash = user ? user.passwordHash : DUMMY_HASH;
  const match = await bcrypt.compare(password, hash);
  if (!user || !match) {
    throw new HttpError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const token = signToken(user);
  ok(res, { token, user: publicUser(user) });
}

// GET /api/auth/me — any authenticated role. Returns the current user,
// including their seller profile if they have one.
async function me(req, res) {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: { seller: true },
  });
  ok(res, { ...publicUser(user), seller: user.seller || null });
}

module.exports = { register, login, me };
