const prisma = require('../lib/prisma');
const { HttpError, ok } = require('../utils/http');
const { findSellerForUser } = require('../utils/marketplace');

// POST /api/withdrawals — seller only. Requests a payout from the seller's
// balance (amount > 0 and ≤ balance). Status starts "pending"; the balance is
// only deducted when an admin approves. Flutterwave payout integration is a
// later milestone.
async function createWithdrawal(req, res) {
  const seller = await findSellerForUser(req.user.id);
  if (!seller) {
    throw new HttpError(403, 'You need a seller profile to withdraw earnings.', 'FORBIDDEN');
  }

  const amount = Number((req.body || {}).amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new HttpError(400, 'amount must be a positive number.', 'VALIDATION_ERROR');
  }
  const rounded = Math.round(amount * 100) / 100;
  if (rounded > Number(seller.balance)) {
    throw new HttpError(
      400,
      'Withdrawal amount exceeds your available balance.',
      'INSUFFICIENT_BALANCE'
    );
  }

  const withdrawal = await prisma.withdrawal.create({
    data: { userId: req.user.id, amount: rounded.toFixed(2), status: 'pending' },
  });
  ok(res, withdrawal, 201);
}

// GET /api/withdrawals — seller: their own requests. Admin: all requests.
async function listWithdrawals(req, res) {
  const where = req.user.role === 'seller' ? { userId: req.user.id } : {};
  const withdrawals = await prisma.withdrawal.findMany({
    where,
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: 'desc' },
  });
  ok(res, withdrawals);
}

// PATCH /api/withdrawals/:id — admin only. action: "approve" (deduct the
// amount from the seller's balance, status → processed) or "reject"
// (status → rejected). Balance is re-checked at approval time so a pending
// request can't overdraw the balance.
async function updateWithdrawal(req, res) {
  const id = parseInt(req.params.id, 10);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, 'Invalid withdrawal id.', 'VALIDATION_ERROR');
  }
  const action = (req.body || {}).action;
  if (!['approve', 'reject'].includes(action)) {
    throw new HttpError(400, 'action must be "approve" or "reject".', 'VALIDATION_ERROR');
  }

  const withdrawal = await prisma.withdrawal.findUnique({ where: { id } });
  if (!withdrawal) throw new HttpError(404, 'Withdrawal not found.', 'NOT_FOUND');
  if (withdrawal.status !== 'pending') {
    throw new HttpError(
      400,
      `This withdrawal is already ${withdrawal.status}.`,
      'INVALID_STATE'
    );
  }

  if (action === 'reject') {
    const updated = await prisma.withdrawal.update({
      where: { id },
      data: { status: 'rejected' },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    return ok(res, updated);
  }

  // approve — deduct from the seller's balance
  const seller = await prisma.seller.findUnique({ where: { userId: withdrawal.userId } });
  if (!seller) {
    throw new HttpError(400, 'The requesting user has no seller profile.', 'INVALID_STATE');
  }
  const balance = Number(seller.balance);
  const amount = Number(withdrawal.amount);
  if (amount > balance) {
    throw new HttpError(
      400,
      'Seller balance is no longer sufficient for this withdrawal.',
      'INSUFFICIENT_BALANCE'
    );
  }

  await prisma.seller.update({
    where: { id: seller.id },
    data: { balance: (Math.round((balance - amount) * 100) / 100).toFixed(2) },
  });
  const updated = await prisma.withdrawal.update({
    where: { id },
    data: { status: 'processed' },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  ok(res, updated);
}

module.exports = { createWithdrawal, listWithdrawals, updateWithdrawal };
