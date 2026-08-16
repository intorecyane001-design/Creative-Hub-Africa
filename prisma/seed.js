/**
 * Seed script — CreativeHub Africa (Phase 1) sample data.
 * Idempotent: safe to run repeatedly (upserts by unique keys).
 *
 * Usage: npm run seed
 *
 * Creates:
 *   1 admin, 4 sellers (3 approved + 1 pending applicant), 1 buyer,
 *   products across all three categories (website / template / course),
 *   a course with 3 lessons, one completed order demonstrating the
 *   commission split, a review, and a sample workspace.
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const COMMISSION_RATE = 20; // platform commission % for seeded sellers

// ---------------------------------------------------------------------------
// Helpers (idempotent upserts)
// ---------------------------------------------------------------------------

async function upsertUser({ name, email, password, role }) {
  const passwordHash = await bcrypt.hash(password, 10);
  return prisma.user.upsert({
    where: { email },
    update: { name, role },
    create: { name, email, passwordHash, role },
  });
}

async function upsertSeller(user, { businessName, bio, status }) {
  const data = { businessName, bio, status, commissionRate: COMMISSION_RATE };
  return prisma.seller.upsert({
    where: { userId: user.id },
    update: data,
    create: { userId: user.id, ...data },
  });
}

// Products have no natural unique key — match on (sellerId, title).
async function upsertProduct(seller, data) {
  const existing = await prisma.product.findFirst({
    where: { sellerId: seller.id, title: data.title },
  });
  if (existing) {
    return prisma.product.update({ where: { id: existing.id }, data });
  }
  return prisma.product.create({ data: { ...data, sellerId: seller.id } });
}

async function upsertLesson(courseId, { title, videoUrl, durationSeconds, lessonOrder }) {
  const existing = await prisma.lesson.findFirst({
    where: { courseId, lessonOrder },
  });
  const data = { title, videoUrl, durationSeconds, lessonOrder };
  if (existing) {
    return prisma.lesson.update({ where: { id: existing.id }, data });
  }
  return prisma.lesson.create({ data: { courseId, ...data } });
}

async function upsertWorkspace(userId, { type, projectName, data }) {
  const existing = await prisma.workspace.findFirst({
    where: { userId, projectName },
  });
  if (existing) {
    return prisma.workspace.update({ where: { id: existing.id }, data: { type, data } });
  }
  return prisma.workspace.create({ data: { userId, type, projectName, data } });
}

// ---------------------------------------------------------------------------
// Main seed
// ---------------------------------------------------------------------------

async function main() {
  console.log('Seeding CreativeHub Africa (Phase 1 sample data)...\n');

  // --- Users ---------------------------------------------------------------
  const admin = await upsertUser({
    name: 'Amahoro Admin',
    email: 'admin@creativehub.africa',
    password: 'Admin123!',
    role: 'admin',
  });
  const keza = await upsertUser({
    name: 'Keza Ingabire',
    email: 'keza@creativehub.africa',
    password: 'Seller123!',
    role: 'seller',
  });
  const mukiza = await upsertUser({
    name: 'Mukiza Niyonzima',
    email: 'mukiza@creativehub.africa',
    password: 'Seller123!',
    role: 'seller',
  });
  const uwera = await upsertUser({
    name: 'Uwera Uwase',
    email: 'uwera@creativehub.africa',
    password: 'Seller123!',
    role: 'seller',
  });
  const diane = await upsertUser({
    name: 'Diane Mukamana',
    email: 'diane@creativehub.africa',
    password: 'Seller123!',
    role: 'seller',
  });
  const buyer = await upsertUser({
    name: 'Jean Bosco',
    email: 'buyer@creativehub.africa',
    password: 'Buyer123!',
    role: 'buyer',
  });
  console.log(`users: admin(${admin.id}) sellers(${keza.id},${mukiza.id},${uwera.id},${diane.id}) buyer(${buyer.id})`);

  // --- Sellers --------------------------------------------------------------
  const kezaSeller = await upsertSeller(keza, {
    businessName: 'Keza Web Studio',
    bio: 'Kigali-based web designer building restaurant, hotel and portfolio websites for local businesses.',
    status: 'approved',
  });
  const mukizaSeller = await upsertSeller(mukiza, {
    businessName: 'Mukiza Templates',
    bio: 'Clean, modern website templates for designers and agencies across East Africa.',
    status: 'approved',
  });
  const uweraSeller = await upsertSeller(uwera, {
    businessName: 'Uwera Coding Academy',
    bio: 'Video courses on web design, coding and digital marketing taught by experienced educators.',
    status: 'approved',
  });
  const dianeSeller = await upsertSeller(diane, {
    businessName: 'Diane Designs',
    bio: 'Branding and UI designer applying to sell templates on CreativeHub.',
    status: 'pending', // pending applicant — demonstrates the admin approval flow
  });
  console.log('sellers: keza/approved, mukiza/approved, uwera/approved, diane/pending');

  // --- Products (websites, templates, courses) ------------------------------
  const pRestaurant = await upsertProduct(kezaSeller, {
    title: 'Restaurant Website Pro',
    description: 'Fully built restaurant website with menu manager, reservations form, and mobile-first layout. You get full ownership of all files.',
    category: 'website',
    price: '249.00',
    previewUrl: 'https://demo.creativehub.africa/restaurant-pro',
    status: 'published',
  });
  const pHotel = await upsertProduct(kezaSeller, {
    title: 'Hotel Booking Website',
    description: 'Complete hotel website with room gallery, booking enquiry form and admin panel for availability.',
    category: 'website',
    price: '399.00',
    previewUrl: 'https://demo.creativehub.africa/hotel-booking',
    status: 'published',
  });
  const pPortfolio = await upsertProduct(mukizaSeller, {
    title: 'Minimal Portfolio Template',
    description: 'One-page minimalist portfolio template for designers and photographers. HTML/CSS/JS, easy to customise.',
    category: 'template',
    price: '29.00',
    fileUrl: '/uploads/templates/minimal-portfolio.zip',
    previewUrl: 'https://demo.creativehub.africa/portfolio-minimal',
    status: 'published',
  });
  const pEcom = await upsertProduct(mukizaSeller, {
    title: 'E-commerce Template Pack',
    description: 'Three responsive e-commerce store templates with product grids, cart UI and checkout pages.',
    category: 'template',
    price: '49.00',
    fileUrl: '/uploads/templates/ecommerce-pack.zip',
    previewUrl: 'https://demo.creativehub.africa/ecom-pack',
    status: 'published',
  });
  const pCourse = await upsertProduct(uweraSeller, {
    title: 'Web Design Fundamentals',
    description: 'Learn HTML, CSS and responsive design by building real pages. 3 video lessons, beginner friendly.',
    category: 'course',
    price: '59.00',
    previewUrl: 'https://demo.creativehub.africa/courses/web-design-fundamentals',
    status: 'published',
  });
  const pDraft = await upsertProduct(kezaSeller, {
    title: 'Restaurant Site — Starter',
    description: 'Budget-friendly starter restaurant site (draft, not yet published).',
    category: 'website',
    price: '99.00',
    status: 'draft',
  });
  console.log(`products: ${pRestaurant.title}, ${pHotel.title}, ${pPortfolio.title}, ${pEcom.title}, ${pCourse.title} (+ draft: ${pDraft.title})`);

  // --- Course + lessons ------------------------------------------------------
  const course = await prisma.course.upsert({
    where: { productId: pCourse.id },
    update: { totalLessons: 3, description: 'Three video lessons covering the basics of building responsive websites.' },
    create: {
      productId: pCourse.id,
      totalLessons: 3,
      description: 'Three video lessons covering the basics of building responsive websites.',
    },
  });
  await upsertLesson(course.id, {
    title: 'Introduction to HTML',
    videoUrl: 'https://cdn.creativehub.africa/courses/web-design-fundamentals/lesson-1.mp4',
    durationSeconds: 720,
    lessonOrder: 1,
  });
  await upsertLesson(course.id, {
    title: 'Styling with CSS',
    videoUrl: 'https://cdn.creativehub.africa/courses/web-design-fundamentals/lesson-2.mp4',
    durationSeconds: 900,
    lessonOrder: 2,
  });
  await upsertLesson(course.id, {
    title: 'Responsive Layouts',
    videoUrl: 'https://cdn.creativehub.africa/courses/web-design-fundamentals/lesson-3.mp4',
    durationSeconds: 840,
    lessonOrder: 3,
  });
  console.log(`course: ${course.id} with 3 lessons`);

  // --- Completed order demonstrating the commission split ---------------------
  // Buyer pays full price (29.00). Platform deducts 20% commission (5.80).
  // Seller is credited with the remainder (23.20) on their balance.
  const order = await prisma.order.upsert({
    where: { flutterwaveRef: 'FLW-MOCK-20260810-0001' },
    update: {},
    create: {
      buyerId: buyer.id,
      productId: pPortfolio.id,
      amount: '29.00',
      platformFee: '5.80',
      sellerEarnings: '23.20',
      status: 'completed',
      flutterwaveRef: 'FLW-MOCK-20260810-0001',
    },
  });
  await prisma.seller.update({
    where: { id: mukizaSeller.id },
    data: { balance: '23.20' }, // consistent with the completed order above
  });
  console.log(`order: #${order.id} completed, amount 29.00, platform_fee 5.80, seller_earnings 23.20`);

  // --- Review -----------------------------------------------------------------
  await prisma.review.upsert({
    where: { buyerId_productId: { buyerId: buyer.id, productId: pPortfolio.id } },
    update: {},
    create: {
      buyerId: buyer.id,
      productId: pPortfolio.id,
      rating: 5,
      comment: 'Clean and easy to customise. Download was instant after payment!',
    },
  });
  console.log('review: 5 stars on Minimal Portfolio Template');

  // --- Sample workspace (Phase 2 data, table present now) ----------------------
  await upsertWorkspace(keza.id, {
    type: 'designer',
    projectName: 'Restaurant Pro v2',
    data: { blocks: 12, published: false, version: 2 },
  });
  console.log('workspace: designer project for Keza');

  // --- Summary -----------------------------------------------------------------
  const counts = {
    users: await prisma.user.count(),
    sellers: await prisma.seller.count(),
    products: await prisma.product.count(),
    courses: await prisma.course.count(),
    lessons: await prisma.lesson.count(),
    orders: await prisma.order.count(),
    reviews: await prisma.review.count(),
    withdrawals: await prisma.withdrawal.count(),
    workspaces: await prisma.workspace.count(),
  };
  console.log('\nSeed complete. Row counts:', counts);
  console.log('\nDemo credentials:');
  console.log('  admin : admin@creativehub.africa / Admin123!');
  console.log('  seller: keza@creativehub.africa / Seller123!');
  console.log('  buyer : buyer@creativehub.africa / Buyer123!');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
