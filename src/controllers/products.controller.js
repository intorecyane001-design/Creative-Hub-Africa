const prisma = require('../lib/prisma');
const { HttpError, ok } = require('../utils/http');
const {
  PRODUCT_CATEGORIES,
  PRODUCT_STATUSES,
  findSellerForUser,
  hasCompletedOrder,
} = require('../utils/marketplace');

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

// Validates and normalizes product fields. `partial: true` makes every field
// optional (PATCH); otherwise title/category/price are required (POST).
function validateProductInput(body, { partial = false } = {}) {
  const errors = [];
  const data = {};
  const text = (v) => (typeof v === 'string' ? v.trim() : '');

  if (body.title !== undefined || !partial) {
    const title = text(body.title);
    if (!title) errors.push('title is required');
    else if (title.length < 3) errors.push('title must be at least 3 characters');
    data.title = title;
  }
  if (body.description !== undefined) data.description = text(body.description);
  if (body.category !== undefined || !partial) {
    const category = body.category || 'website';
    if (!PRODUCT_CATEGORIES.includes(category)) {
      errors.push(`category must be one of: ${PRODUCT_CATEGORIES.join(', ')}`);
    }
    data.category = category;
  }
  if (body.price !== undefined || !partial) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price <= 0) {
      errors.push('price must be a positive number');
    } else {
      data.price = Math.round(price * 100) / 100;
    }
  }
  if (body.previewUrl !== undefined) data.previewUrl = text(body.previewUrl) || null;
  if (body.fileUrl !== undefined) data.fileUrl = text(body.fileUrl) || null;
  if (body.status !== undefined) {
    if (!PRODUCT_STATUSES.includes(body.status)) {
      errors.push(`status must be one of: ${PRODUCT_STATUSES.join(', ')}`);
    } else {
      data.status = body.status;
    }
  }
  return { data, errors };
}

function parseId(raw) {
  const id = parseInt(raw, 10);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, 'Invalid id.', 'VALIDATION_ERROR');
  }
  return id;
}

// ---------------------------------------------------------------------------
// Public listing / detail
// ---------------------------------------------------------------------------

// GET /api/products — public. Lists published products. Query params:
//   category (website|template|course), search (title substring),
//   sort (newest|price_asc|price_desc|rating), page, limit.
async function listProducts(req, res) {
  const { category, search, sort = 'newest' } = req.query;

  if (category && !PRODUCT_CATEGORIES.includes(category)) {
    throw new HttpError(
      400,
      `category must be one of: ${PRODUCT_CATEGORIES.join(', ')}`,
      'VALIDATION_ERROR'
    );
  }
  if (!['newest', 'price_asc', 'price_desc', 'rating'].includes(sort)) {
    throw new HttpError(
      400,
      'sort must be one of: newest, price_asc, price_desc, rating',
      'VALIDATION_ERROR'
    );
  }
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 50);

  const where = {
    status: 'published',
    ...(category ? { category } : {}),
    ...(search ? { title: { contains: search } } : {}),
  };

  const [products, total, reviewAgg] = await Promise.all([
    prisma.product.findMany({
      where,
      include: { seller: { select: { id: true, businessName: true } } },
    }),
    prisma.product.count({ where }),
    prisma.review.groupBy({
      by: ['productId'],
      _avg: { rating: true },
      _count: { rating: true },
    }),
  ]);

  const ratings = new Map(
    reviewAgg.map((r) => [
      r.productId,
      {
        avgRating: r._avg.rating === null ? null : Math.round(r._avg.rating * 10) / 10,
        reviewCount: r._count.rating,
      },
    ])
  );

  const items = products.map((p) => ({
    id: p.id,
    title: p.title,
    description: p.description,
    category: p.category,
    price: p.price,
    previewUrl: p.previewUrl,
    status: p.status,
    createdAt: p.createdAt,
    avgRating: ratings.get(p.id)?.avgRating ?? null,
    reviewCount: ratings.get(p.id)?.reviewCount ?? 0,
    seller: p.seller ? { businessName: p.seller.businessName } : null,
  }));

  if (sort === 'rating') {
    items.sort((a, b) => (b.avgRating ?? -1) - (a.avgRating ?? -1));
  } else if (sort === 'price_asc') {
    items.sort((a, b) => Number(a.price) - Number(b.price));
  } else if (sort === 'price_desc') {
    items.sort((a, b) => Number(b.price) - Number(a.price));
  } else {
    items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  const totalPages = Math.max(Math.ceil(total / limit), 1);
  const start = (page - 1) * limit;
  ok(res, {
    items: items.slice(start, start + limit),
    pagination: { page, limit, total, totalPages },
  });
}

// GET /api/products/:id — public. Detail with average rating, seller business
// name, and course info when the product is a course. Draft/archived products
// are only visible to their owner or an admin (otherwise 404).
async function getProduct(req, res) {
  const id = parseId(req.params.id);

  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      seller: { select: { id: true, businessName: true } },
      course: {
        include: {
          lessons: {
            select: { id: true, title: true, durationSeconds: true, lessonOrder: true },
            orderBy: { lessonOrder: 'asc' },
          },
        },
      },
    },
  });
  if (!product) throw new HttpError(404, 'Product not found.', 'NOT_FOUND');

  if (product.status !== 'published') {
    const seller = req.user ? await findSellerForUser(req.user.id) : null;
    const owner = !!(seller && product.seller && seller.id === product.seller.id);
    const admin = !!(req.user && req.user.role === 'admin');
    if (!owner && !admin) {
      throw new HttpError(404, 'Product not found.', 'NOT_FOUND');
    }
  }

  const agg = await prisma.review.aggregate({
    where: { productId: id },
    _avg: { rating: true },
    _count: { rating: true },
  });

  // Course-player access for the CURRENT caller: owning seller, admin, or a
  // buyer with a completed order for this product. Anonymous → false.
  const callerSeller = req.user ? await findSellerForUser(req.user.id) : null;
  const isOwner = !!(callerSeller && product.seller && callerSeller.id === product.seller.id);
  const isAdmin = !!(req.user && req.user.role === 'admin');
  const purchased = req.user ? !!(await hasCompletedOrder(req.user.id, id)) : false;
  const hasAccess = isAdmin || isOwner || purchased;

  ok(res, {
    id: product.id,
    title: product.title,
    description: product.description,
    category: product.category,
    price: product.price,
    previewUrl: product.previewUrl,
    fileUrl: product.fileUrl,
    status: product.status,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
    avgRating: agg._avg.rating === null ? null : Math.round(agg._avg.rating * 10) / 10,
    reviewCount: agg._count.rating,
    hasAccess,
    seller: product.seller
      ? { id: product.seller.id, businessName: product.seller.businessName }
      : null,
    course: product.course
      ? {
          id: product.course.id,
          totalLessons: product.course.totalLessons,
          description: product.course.description,
          lessons: product.course.lessons,
        }
      : null,
  });
}

// ---------------------------------------------------------------------------
// Seller CRUD
// ---------------------------------------------------------------------------

// GET /api/products/own — seller. Lists ALL of the seller's own products
// (draft/published/archived) with order counts and course info, newest first.
// Used by the seller dashboard's product manager.
async function listOwnProducts(req, res) {
  const seller = await findSellerForUser(req.user.id);
  if (!seller) {
    throw new HttpError(403, 'You need a seller profile to manage products.', 'FORBIDDEN');
  }

  const products = await prisma.product.findMany({
    where: { sellerId: seller.id },
    include: {
      course: { select: { id: true, totalLessons: true } },
      _count: { select: { orders: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  ok(
    res,
    products.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      category: p.category,
      price: Number(p.price),
      previewUrl: p.previewUrl,
      fileUrl: p.fileUrl,
      status: p.status,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      orderCount: p._count.orders,
      course: p.course ? { id: p.course.id, totalLessons: p.course.totalLessons } : null,
    }))
  );
}

// POST /api/products — seller. Creates a product, defaulting to status
// "draft" (seller publishes it later). Course products get a Course row so
// lessons can be attached.
async function createProduct(req, res) {
  const seller = await findSellerForUser(req.user.id);
  if (!seller) {
    throw new HttpError(403, 'You need a seller profile to list products.', 'FORBIDDEN');
  }

  const { data, errors } = validateProductInput(req.body || {});
  if (errors.length) throw new HttpError(400, errors.join('; '), 'VALIDATION_ERROR');
  if (data.status === 'archived') {
    throw new HttpError(400, 'A new product cannot be created as archived.', 'VALIDATION_ERROR');
  }

  const product = await prisma.product.create({
    data: { ...data, status: data.status || 'draft', sellerId: seller.id },
  });

  if (product.category === 'course') {
    await prisma.course.create({ data: { productId: product.id } });
  }

  const full = await prisma.product.findUnique({
    where: { id: product.id },
    include: {
      seller: { select: { id: true, businessName: true } },
      course: true,
    },
  });
  ok(res, full, 201);
}

// PATCH /api/products/:id — seller. Updates own product only.
async function updateProduct(req, res) {
  const id = parseId(req.params.id);
  const seller = await findSellerForUser(req.user.id);
  if (!seller) {
    throw new HttpError(403, 'You need a seller profile to manage products.', 'FORBIDDEN');
  }

  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) throw new HttpError(404, 'Product not found.', 'NOT_FOUND');
  if (product.sellerId !== seller.id) {
    throw new HttpError(403, 'You can only edit your own products.', 'FORBIDDEN');
  }

  const { data, errors } = validateProductInput(req.body || {}, { partial: true });
  if (errors.length) throw new HttpError(400, errors.join('; '), 'VALIDATION_ERROR');
  if (Object.keys(data).length === 0) {
    throw new HttpError(400, 'Nothing to update.', 'VALIDATION_ERROR');
  }

  const updated = await prisma.product.update({ where: { id }, data });

  // Category changed to course → ensure a Course row exists for lessons.
  if (updated.category === 'course' && product.category !== 'course') {
    await prisma.course.upsert({
      where: { productId: updated.id },
      update: {},
      create: { productId: updated.id },
    });
  }

  ok(res, updated);
}

// DELETE /api/products/:id — seller. Archives the seller's own product
// (soft delete keeps order history intact).
async function deleteProduct(req, res) {
  const id = parseId(req.params.id);
  const seller = await findSellerForUser(req.user.id);
  if (!seller) {
    throw new HttpError(403, 'You need a seller profile to manage products.', 'FORBIDDEN');
  }

  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) throw new HttpError(404, 'Product not found.', 'NOT_FOUND');
  if (product.sellerId !== seller.id) {
    throw new HttpError(403, 'You can only archive your own products.', 'FORBIDDEN');
  }
  if (product.status === 'archived') {
    throw new HttpError(400, 'Product is already archived.', 'VALIDATION_ERROR');
  }

  const updated = await prisma.product.update({
    where: { id },
    data: { status: 'archived' },
  });
  ok(res, { id: updated.id, status: updated.status, message: 'Product archived.' });
}

module.exports = {
  listProducts,
  getProduct,
  listOwnProducts,
  createProduct,
  updateProduct,
  deleteProduct,
};
