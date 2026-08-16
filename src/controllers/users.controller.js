const prisma = require('../lib/prisma');
const { ok } = require('../utils/http');

// Example protected routes demonstrating role-based access control.
// Marketplace-specific APIs (products, orders, reviews, withdrawals,
// Flutterwave payments) are added in later milestones.

// GET /api/users — admin only. Lists all users with their seller status.
async function listUsers(req, res) {
  const users = await prisma.user.findMany({
    orderBy: { id: 'asc' },
    include: { seller: true },
  });
  ok(
    res,
    users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      sellerStatus: u.seller ? u.seller.status : null,
      createdAt: u.createdAt,
    }))
  );
}

// GET /api/admin/overview — admin only. Platform-level stats, including
// pending withdrawals and the 5 most recent orders for the admin home.
async function adminOverview(req, res) {
  const [users, sellers, products, orders, completedOrders, revenue, pendingWithdrawals, recentOrders] =
    await Promise.all([
      prisma.user.count(),
      prisma.seller.count(),
      prisma.product.count(),
      prisma.order.count(),
      prisma.order.count({ where: { status: 'completed' } }),
      prisma.order.aggregate({
        _sum: { platformFee: true },
        where: { status: 'completed' },
      }),
      prisma.withdrawal.count({ where: { status: 'pending' } }),
      prisma.order.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          product: { select: { id: true, title: true } },
          buyer: { select: { id: true, name: true } },
        },
      }),
    ]);

  ok(res, {
    users,
    sellers,
    products,
    orders,
    completedOrders,
    platformRevenue: revenue._sum.platformFee ?? 0,
    pendingWithdrawals,
    recentOrders,
  });
}

// GET /api/seller/overview — seller only. Their listings, balance, sales,
// pending withdrawals and 5 most recent orders for the dashboard home.
async function sellerOverview(req, res) {
  const seller = await prisma.seller.findUnique({ where: { userId: req.user.id } });
  if (!seller) {
    return ok(res, { message: 'No seller profile for this account.' });
  }

  const [products, sales, earnings, pendingWithdrawals, recentOrders] = await Promise.all([
    prisma.product.count({ where: { sellerId: seller.id } }),
    prisma.order.count({
      where: { product: { sellerId: seller.id }, status: 'completed' },
    }),
    prisma.order.aggregate({
      _sum: { sellerEarnings: true },
      where: { product: { sellerId: seller.id }, status: 'completed' },
    }),
    prisma.withdrawal.count({ where: { userId: req.user.id, status: 'pending' } }),
    prisma.order.findMany({
      where: { product: { sellerId: seller.id } },
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        product: { select: { id: true, title: true } },
        buyer: { select: { id: true, name: true } },
      },
    }),
  ]);

  ok(res, {
    businessName: seller.businessName,
    status: seller.status,
    commissionRate: seller.commissionRate,
    balance: seller.balance,
    products,
    sales,
    totalEarnings: earnings._sum.sellerEarnings ?? 0,
    pendingWithdrawals,
    recentOrders,
  });
}

module.exports = { listUsers, adminOverview, sellerOverview };
