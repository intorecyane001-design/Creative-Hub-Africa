// Milestone 2 verification suite — CreativeHub Africa marketplace APIs.
// Run: node /tmp/m2-verify.js   (from anywhere)
process.env.NODE_ENV = 'development';
require('/home/team/shared/creativehub-africa/node_modules/dotenv').config({
  override: true,
  path: '/home/team/shared/creativehub-africa/.env',
});
// Absolute SQLite path so the client resolves dev.db regardless of cwd.
process.env.DATABASE_URL = 'file:/home/team/shared/creativehub-africa/prisma/dev.db';

const { PrismaClient } = require('/home/team/shared/creativehub-africa/node_modules/@prisma/client');
const prisma = new PrismaClient();

const BASE = 'http://localhost:4000/api';
let pass = 0;
let fail = 0;
const lines = [];

function check(name, cond, extra) {
  if (cond) {
    pass++;
    lines.push(`  PASS  ${name}`);
  } else {
    fail++;
    lines.push(`  FAIL  ${name} ${extra || ''}`);
  }
}

async function api(method, path, token, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try {
    json = await res.json();
  } catch {}
  return { status: res.status, json };
}

// Simulates the payment milestone: marks an order completed and credits the
// seller's balance with seller_earnings (the real flow will do this via
// Flutterwave webhook verification).
async function completeOrder(orderId) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { product: { include: { seller: true } } },
  });
  if (!order) throw new Error(`order ${orderId} not found`);
  await prisma.order.update({ where: { id: orderId }, data: { status: 'completed' } });
  if (order.product.seller) {
    const b = Number(order.product.seller.balance) + Number(order.sellerEarnings);
    await prisma.seller.update({
      where: { id: order.product.seller.id },
      data: { balance: b.toFixed(2) },
    });
  }
  return order;
}

(async () => {
  const login = async (email, password) => {
    const r = await api('POST', '/auth/login', null, { email, password });
    if (r.status !== 200) throw new Error(`login failed for ${email}: ${r.status}`);
    return r.json.data.token;
  };

  console.log('--- logins ---');
  const admin = await login('admin@creativehub.africa', 'Admin123!');
  const keza = await login('keza@creativehub.africa', 'Seller123!');
  const mukiza = await login('mukiza@creativehub.africa', 'Seller123!');
  const uwera = await login('uwera@creativehub.africa', 'Seller123!');
  const buyer = await login('buyer@creativehub.africa', 'Buyer123!');
  console.log('  all 5 seeded accounts logged in');

  // -------------------------------------------------------------------------
  console.log('\n--- 1. PRODUCTS: public list + filters ---');
  const list = await api('GET', '/products', null);
  const items = list.json.data.items;
  const byTitle = {};
  for (const it of items) byTitle[it.title] = it.id;
  const hotelId = byTitle['Hotel Booking Website'];
  const portfolioId = byTitle['Minimal Portfolio Template'];
  const courseProdId = byTitle['Web Design Fundamentals'];
  check('list returns 200', list.status === 200, `got ${list.status}`);
  check('total = 5 published (draft excluded)', list.json.data.pagination.total === 5, `total=${list.json.data.pagination.total}`);
  check('items include avgRating & reviewCount', items.every((i) => 'avgRating' in i && 'reviewCount' in i));
  check('items include seller businessName', items.every((i) => i.seller && i.seller.businessName));
  check('portfolio has seeded 5-star review', (items.find((i) => i.id === portfolioId) || {}).avgRating === 5, JSON.stringify(items.find((i) => i.id === portfolioId)));

  const catT = await api('GET', '/products?category=template', null);
  check('category=template → only templates', catT.json.data.items.every((i) => i.category === 'template') && catT.json.data.pagination.total === 2, `total=${catT.json.data.pagination.total}`);

  const catX = await api('GET', '/products?category=bad', null);
  check('bad category → 400', catX.status === 400, `got ${catX.status}`);

  const search = await api('GET', '/products?search=restaurant', null);
  check('search=restaurant → 1 hit', search.json.data.pagination.total === 1 && search.json.data.items[0].title === 'Restaurant Website Pro', JSON.stringify(search.json.data.pagination));

  const asc = await api('GET', '/products?sort=price_asc', null);
  check('sort=price_asc → 29 first', Number(asc.json.data.items[0].price) === 29, asc.json.data.items[0].price);
  const desc = await api('GET', '/products?sort=price_desc', null);
  check('sort=price_desc → 399 first', Number(desc.json.data.items[0].price) === 399, desc.json.data.items[0].price);
  const rate = await api('GET', '/products?sort=rating', null);
  check('sort=rating → 5-star portfolio first', rate.json.data.items[0].avgRating === 5 && rate.json.data.items[0].reviewCount === 1, JSON.stringify(rate.json.data.items[0]));

  const page = await api('GET', '/products?page=2&limit=2', null);
  check('pagination page=2 limit=2 → 2 items, page 2 of 3', page.json.data.items.length === 2 && page.json.data.pagination.page === 2 && page.json.data.pagination.totalPages === 3, JSON.stringify(page.json.data.pagination));

  // -------------------------------------------------------------------------
  console.log('\n--- 2. PRODUCT detail + draft visibility ---');
  const detail = await api('GET', `/products/${courseProdId}`, null);
  check('course detail 200', detail.status === 200);
  check('course detail includes course info + lessons', detail.json.data.course && detail.json.data.course.totalLessons === 3 && detail.json.data.course.lessons.length === 3 && detail.json.data.course.lessons[0].videoUrl === undefined, JSON.stringify(detail.json.data.course));
  check('course detail has seller businessName', detail.json.data.seller.businessName === 'Uwera Coding Academy', detail.json.data.seller && detail.json.data.seller.businessName);

  const nf = await api('GET', '/products/99999', null);
  check('nonexistent product → 404', nf.status === 404);

  // product 6 = seeded draft "Restaurant Site — Starter" (Keza's)
  const draftAnon = await api('GET', '/products/6', null);
  check('draft detail anonymous → 404', draftAnon.status === 404, `got ${draftAnon.status}`);
  const draftOwner = await api('GET', '/products/6', keza);
  check('draft detail as owner → 200', draftOwner.status === 200 && draftOwner.json.data.status === 'draft', `got ${draftOwner.status}`);
  const draftOther = await api('GET', '/products/6', mukiza);
  check('draft detail as other seller → 404', draftOther.status === 404, `got ${draftOther.status}`);

  // -------------------------------------------------------------------------
  console.log('\n--- 3. Seller product CRUD ---');
  const created = await api('POST', '/products', keza, {
    title: 'Café Landing Page',
    description: 'Single-page café website.',
    category: 'website',
    price: 149.5,
    previewUrl: 'https://demo.creativehub.africa/cafe',
  });
  check('seller creates product → 201 draft', created.status === 201 && created.json.data.status === 'draft', `got ${created.status}`);
  const pid = created.json.data.id;
  check('created product has seller info', created.json.data.seller.businessName === 'Keza Web Studio');

  const bad = await api('POST', '/products', keza, { title: 'X', price: -5, category: 'nope' });
  check('invalid product create → 400', bad.status === 400, `got ${bad.status}`);

  const updated = await api('PATCH', `/products/${pid}`, keza, { title: 'Café Landing Page Pro', price: 199 });
  check('owner edits own product → 200', updated.status === 200 && updated.json.data.title === 'Café Landing Page Pro' && Number(updated.json.data.price) === 199, `got ${updated.status}`);

  const notOwner = await api('PATCH', `/products/${hotelId}`, mukiza, { title: 'hijack' });
  check('non-owner edit → 403', notOwner.status === 403 && notOwner.json.error.code === 'FORBIDDEN', `got ${notOwner.status}`);

  const pub = await api('PATCH', `/products/${pid}`, keza, { status: 'published' });
  check('draft → published transition works', pub.status === 200 && pub.json.data.status === 'published');

  const del = await api('DELETE', `/products/${pid}`, keza);
  check('seller archives own product → archived', del.status === 200 && del.json.data.status === 'archived', JSON.stringify(del.json.data));
  const delAnon = await api('GET', `/products/${pid}`, null);
  check('archived product invisible publicly → 404', delAnon.status === 404, `got ${delAnon.status}`);
  const delOther = await api('DELETE', `/products/${pid}`, mukiza);
  check('non-owner delete → 403', delOther.status === 403, `got ${delOther.status}`);

  // -------------------------------------------------------------------------
  console.log('\n--- 4. REVIEWS ---');
  const pubRev = await api('GET', `/products/${portfolioId}/reviews`, null);
  check('public review list → 1 seeded review', pubRev.status === 200 && pubRev.json.data.length === 1 && pubRev.json.data[0].rating === 5 && pubRev.json.data[0].buyer.name === 'Jean Bosco', JSON.stringify(pubRev.json.data));

  const noPurchase = await api('POST', `/products/${hotelId}/reviews`, buyer, { rating: 5, comment: 'no order yet' });
  check('review without completed order → 403 PURCHASE_REQUIRED', noPurchase.status === 403 && noPurchase.json.error.code === 'PURCHASE_REQUIRED', `got ${noPurchase.status}`);

  const dup = await api('POST', `/products/${portfolioId}/reviews`, buyer, { rating: 4, comment: 'again' });
  check('duplicate review → 409 DUPLICATE_REVIEW', dup.status === 409 && dup.json.error.code === 'DUPLICATE_REVIEW', `got ${dup.status}`);

  const badRating = await api('POST', `/products/${portfolioId}/reviews`, buyer, { rating: 9 });
  check('rating out of range → 400', badRating.status === 400, `got ${badRating.status}`);

  // complete an order for the hotel, then review it successfully
  const hotelOrder = await api('POST', '/orders', buyer, { productId: hotelId });
  const hotelOid = hotelOrder.json.data.id;
  await completeOrder(hotelOid);
  const goodRev = await api('POST', `/products/${hotelId}/reviews`, buyer, { rating: 4, comment: 'Great hotel site, easy handover.' });
  check('review after completed order → 201', goodRev.status === 201 && goodRev.json.data.rating === 4, `got ${goodRev.status}`);
  const hotelDetail = await api('GET', `/products/${hotelId}`, null);
  check('product detail reflects new rating', hotelDetail.json.data.avgRating === 4 && hotelDetail.json.data.reviewCount === 1, JSON.stringify({ a: hotelDetail.json.data.avgRating, c: hotelDetail.json.data.reviewCount }));

  // -------------------------------------------------------------------------
  console.log('\n--- 5. ORDERS: creation + split + access ---');
  const order399 = await api('POST', '/orders', buyer, { productId: hotelId });
  check('order create → 201 pending', order399.status === 201 && order399.json.data.status === 'pending', `got ${order399.status}`);
  check('order amount = 399', Number(order399.json.data.amount) === 399, order399.json.data.amount);
  check('order platform_fee = 79.8 (20% of 399)', Number(order399.json.data.platformFee) === 79.8, order399.json.data.platformFee);
  check('order seller_earnings = 319.2', Number(order399.json.data.sellerEarnings) === 319.2, order399.json.data.sellerEarnings);
  check('order has unique flutterwave_ref placeholder', /^FLW-PENDING-/.test(order399.json.data.flutterwaveRef), order399.json.data.flutterwaveRef);
  check('fee + earnings = amount', Math.abs((Number(order399.json.data.platformFee) + Number(order399.json.data.sellerEarnings)) - 399) < 0.01);
  const oid = order399.json.data.id;

  const orderDraft = await api('POST', '/orders', buyer, { productId: 6 });
  check('order on draft product → 400 NOT_AVAILABLE', orderDraft.status === 400 && orderDraft.json.error.code === 'NOT_AVAILABLE', `got ${orderDraft.status}`);

  const orderMissing = await api('POST', '/orders', buyer, { productId: 99999 });
  check('order on missing product → 404', orderMissing.status === 404, `got ${orderMissing.status}`);

  const orderBad = await api('POST', '/orders', buyer, {});
  check('order without productId → 400', orderBad.status === 400, `got ${orderBad.status}`);

  // second buyer for isolation test
  const reg = await api('POST', '/auth/register', null, { name: 'Aline Uwase', email: 'buyer2@creativehub.africa', password: 'Buyer123!', role: 'buyer' });
  check('register second buyer → 201', reg.status === 201, `got ${reg.status}`);
  const buyer2 = reg.json.data.token;

  const myOrders = await api('GET', '/orders', buyer);
  check('buyer sees own orders (includes new + hotel)', myOrders.status === 200 && myOrders.json.data.some((o) => o.id === oid) && myOrders.json.data.every((o) => o.buyerId === myOrders.json.data[0].buyerId), `got ${myOrders.status}`);
  check('own order includes product + seller info', myOrders.json.data[0].product && myOrders.json.data[0].product.seller.businessName);

  const b2Orders = await api('GET', '/orders', buyer2);
  check('buyer2 does not see buyer1 orders', b2Orders.json.data.every((o) => o.id !== oid), JSON.stringify(b2Orders.json.data));

  const cross = await api('GET', `/orders/${oid}`, buyer2);
  check('cross-buyer order detail → 403', cross.status === 403, `got ${cross.status}`);
  const adminOrder = await api('GET', `/orders/${oid}`, admin);
  check('admin sees any order → 200', adminOrder.status === 200, `got ${adminOrder.status}`);

  // admin list + status filter: create a pending order on the ecom template
  const ecomId = byTitle['E-commerce Template Pack'];
  const ecomOrder = await api('POST', '/orders', buyer, { productId: ecomId });
  check('pending ecom order split 49 → 9.8/39.2', Number(ecomOrder.json.data.platformFee) === 9.8 && Number(ecomOrder.json.data.sellerEarnings) === 39.2, JSON.stringify({ f: ecomOrder.json.data.platformFee, e: ecomOrder.json.data.sellerEarnings }));
  const allOrders = await api('GET', '/orders', admin);
  check('admin sees all orders', allOrders.status === 200 && allOrders.json.data.length >= 3, `count=${allOrders.json.data.length}`);
  const pendOrders = await api('GET', '/orders?status=pending', admin);
  check('admin status=pending filter', pendOrders.json.data.length >= 1 && pendOrders.json.data.every((o) => o.status === 'pending'), JSON.stringify(pendOrders.json.data.map((o) => o.status)));
  const badStatus = await api('GET', '/orders?status=bogus', admin);
  check('bad status filter → 400', badStatus.status === 400, `got ${badStatus.status}`);
  const sellerOrders = await api('GET', '/orders', keza);
  check('seller cannot list orders → 403', sellerOrders.status === 403, `got ${sellerOrders.status}`);

  // -------------------------------------------------------------------------
  console.log('\n--- 6. WITHDRAWALS ---');
  const ov = await api('GET', '/users/seller/overview', mukiza);
  check('mukiza balance = 23.2 from seed', Number(ov.json.data.balance) === 23.2, ov.json.data.balance);

  const wd = await api('POST', '/withdrawals', mukiza, { amount: 10 });
  check('seller requests withdrawal 10 → 201 pending', wd.status === 201 && wd.json.data.status === 'pending', `got ${wd.status}`);
  const wdId = wd.json.data.id;

  const wdOver = await api('POST', '/withdrawals', mukiza, { amount: 100 });
  check('withdrawal over balance → 400 INSUFFICIENT_BALANCE', wdOver.status === 400 && wdOver.json.error.code === 'INSUFFICIENT_BALANCE', `got ${wdOver.status}`);
  const wdZero = await api('POST', '/withdrawals', mukiza, { amount: 0 });
  check('withdrawal zero → 400', wdZero.status === 400, `got ${wdZero.status}`);

  const myWd = await api('GET', '/withdrawals', mukiza);
  check('seller sees own withdrawals only', myWd.status === 200 && myWd.json.data.length === 1 && myWd.json.data[0].id === wdId, JSON.stringify(myWd.json.data.map((w) => w.id)));
  const allWd = await api('GET', '/withdrawals', admin);
  check('admin sees all withdrawals', allWd.status === 200 && allWd.json.data.some((w) => w.id === wdId), `count=${allWd.json.data.length}`);

  const noWdB = await api('POST', '/withdrawals', buyer, { amount: 5 });
  check('buyer cannot withdraw → 403', noWdB.status === 403, `got ${noWdB.status}`);

  const approve = await api('PATCH', `/withdrawals/${wdId}`, admin, { action: 'approve' });
  check('admin approves → processed', approve.status === 200 && approve.json.data.status === 'processed', JSON.stringify(approve.json.data && approve.json.data.status));
  const ov2 = await api('GET', '/users/seller/overview', mukiza);
  check('balance deducted to 13.2 after approval', Math.abs(Number(ov2.json.data.balance) - 13.2) < 0.001, ov2.json.data.balance);

  const wd2 = await api('POST', '/withdrawals', mukiza, { amount: 5 });
  const wd2Id = wd2.json.data.id;
  const reject = await api('PATCH', `/withdrawals/${wd2Id}`, admin, { action: 'reject' });
  check('admin rejects → rejected', reject.status === 200 && reject.json.data.status === 'rejected', JSON.stringify(reject.json.data && reject.json.data.status));
  const reapprove = await api('PATCH', `/withdrawals/${wdId}`, admin, { action: 'approve' });
  check('approve non-pending → 400 INVALID_STATE', reapprove.status === 400 && reapprove.json.error.code === 'INVALID_STATE', `got ${reapprove.status}`);
  const badAct = await api('PATCH', `/withdrawals/${wd2Id}`, admin, { action: 'maybe' });
  check('bad action → 400', badAct.status === 400, `got ${badAct.status}`);

  // -------------------------------------------------------------------------
  console.log('\n--- 7. COURSES & LESSONS access ---');
  const courses = await api('GET', '/courses', null);
  check('public course list → 1 course, 3 lessons', courses.status === 200 && courses.json.data.length === 1 && courses.json.data[0].course.lessonCount === 3 && courses.json.data[0].course.totalLessons === 3, JSON.stringify(courses.json.data));
  const courseId = courses.json.data[0].course.id;

  const anonLessons = await api('GET', `/courses/${courseId}/lessons`, null);
  check('anonymous lessons → 403', anonLessons.status === 403, `got ${anonLessons.status}`);
  const buyerNoAccess = await api('GET', `/courses/${courseId}/lessons`, buyer);
  check('buyer without completed course order → 403', buyerNoAccess.status === 403, `got ${buyerNoAccess.status}`);
  const ownerLessons = await api('GET', `/courses/${courseId}/lessons`, uwera);
  check('owning seller lessons → 200, 3 lessons', ownerLessons.status === 200 && ownerLessons.json.data.length === 3, `got ${ownerLessons.status}`);
  const adminLessons = await api('GET', `/courses/${courseId}/lessons`, admin);
  check('admin lessons → 200', adminLessons.status === 200, `got ${adminLessons.status}`);
  const otherSellerLessons = await api('GET', `/courses/${courseId}/lessons`, keza);
  check('non-owning seller → 403', otherSellerLessons.status === 403, `got ${otherSellerLessons.status}`);

  // create course order (59) + complete it → buyer gains access
  const courseOrder = await api('POST', '/orders', buyer, { productId: courseProdId });
  check('course order split 59 → 11.8/47.2', Number(courseOrder.json.data.platformFee) === 11.8 && Number(courseOrder.json.data.sellerEarnings) === 47.2, JSON.stringify({ f: courseOrder.json.data.platformFee, e: courseOrder.json.data.sellerEarnings }));
  await completeOrder(courseOrder.json.data.id);
  const buyerLessons = await api('GET', `/courses/${courseId}/lessons`, buyer);
  check('buyer with completed order → 200, 3 lessons', buyerLessons.status === 200 && buyerLessons.json.data.length === 3, `got ${buyerLessons.status}`);
  const lesson1 = buyerLessons.json.data[0];
  check('lesson includes videoUrl for authorized buyer', !!lesson1.videoUrl && lesson1.durationSeconds > 0, JSON.stringify(lesson1));
  const lessonDetail = await api('GET', `/courses/${courseId}/lessons/${lesson1.id}`, buyer);
  check('lesson detail → 200', lessonDetail.status === 200 && lessonDetail.json.data.id === lesson1.id, `got ${lessonDetail.status}`);
  const lessonForeign = await api('GET', `/courses/${courseId}/lessons/99999`, buyer);
  check('foreign lesson in course → 404', lessonForeign.status === 404, `got ${lessonForeign.status}`);

  await prisma.$disconnect();
  console.log('\n========================================');
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  console.log(lines.join('\n'));
  process.exit(fail > 0 ? 1 : 0);
})().catch(async (err) => {
  console.error('VERIFY SUITE CRASHED:', err);
  try {
    await prisma.$disconnect();
  } catch {}
  process.exit(2);
});
