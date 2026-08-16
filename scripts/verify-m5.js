// Milestone 5 verification — Flutterwave payment flow (no real keys).
// Run: node scripts/verify-m5.js   (from the repo root)
//
// Proves (without real Flutterwave keys):
//   A. Initialize returns a clear PAYMENT_NOT_CONFIGURED 503 when keys are empty
//   B. Order completion + balance credit: pending → completed exactly once,
//      seller credited exactly the STORED seller_earnings, platform fee
//      untouched, duplicate delivery ignored (idempotent)
//   C. Course access becomes derivable for a completed course order
//   D. GET /payments/verify/:orderId returns completed + download info
//   E. Webhook endpoint: success event without keys → 200, order stays pending
//      (verification impossible — graceful degradation); failed event → order
//      marked failed; unknown ref ignored; 401 on bad signature (separate
//      dummy-key phase, done manually in the task report).
//
// NOTE: mutates the dev DB (creates orders, credits balances). Fine to re-run.
process.env.NODE_ENV = 'development';
require('/home/team/shared/creativehub-africa/node_modules/dotenv').config({
  override: true,
  path: '/home/team/shared/creativehub-africa/.env',
});
process.env.DATABASE_URL = 'file:/home/team/shared/creativehub-africa/prisma/dev.db';
const { PrismaClient } = require('/home/team/shared/creativehub-africa/node_modules/@prisma/client');
const prisma = new PrismaClient();
// The SAME completion function the webhook + return page use.
const { completeOrder, markOrderFailed } = require('/home/team/shared/creativehub-africa/src/utils/payments.js');

const BASE = 'http://localhost:4000/api';
let pass = 0;
let fail = 0;
const lines = [];
function check(name, cond, extra) {
  if (cond) { pass++; lines.push(`  PASS  ${name}`); }
  else { fail++; lines.push(`  FAIL  ${name} ${extra || ''}`); }
}

async function api(method, path, token, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  let payload = null;
  try { payload = await res.json(); } catch { /* ignore */ }
  return { status: res.status, payload };
}

async function main() {
  // ---- login buyer ----
  const login = await api('POST', '/auth/login', null, { email: 'buyer@creativehub.africa', password: 'Buyer123!' });
  check('buyer login works', login.status === 200 && login.payload?.data?.token, `status=${login.status}`);
  const token = login.payload?.data?.token;
  if (!token) { console.log(lines.join('\n')); return; }

  const buyer = login.payload.data.user || {};

  // ---- A. initialize with empty keys → 503 PAYMENT_NOT_CONFIGURED ----
  // The seed only creates one COMPLETED demo order (#1) — there is no seeded
  // pending order, so create one for the buyer here (self-sufficient script).
  const aOrder = await api('POST', '/orders', token, { productId: 3 });
  check('A0: create pending order for initialize test', aOrder.status === 201, `status=${aOrder.status}`);
  const init = await api('POST', '/payments/initialize', token, { orderId: aOrder.payload?.data?.id });
  check(
    'A1: initialize → 503 with clear message when FLW_SECRET_KEY empty',
    init.status === 503 && init.payload?.error?.code === 'PAYMENT_NOT_CONFIGURED',
    `status=${init.status} code=${init.payload?.error?.code}`
  );
  check(
    'A2: error message mentions payments not configured',
    /not configured/i.test(init.payload?.error?.message || ''),
    init.payload?.error?.message
  );

  // ---- fresh buyer for the course-access checks (re-runnable) ----
  const freshEmail = `m5buyer${Date.now()}@example.com`;
  const reg = await api('POST', '/auth/register', null, {
    name: 'M5 Fresh Buyer',
    email: freshEmail,
    password: 'Test1234!',
    role: 'buyer',
  });
  check('register fresh buyer (re-runnable suite)', reg.status === 201 && !!reg.payload?.data?.token, `status=${reg.status}`);
  const freshToken = reg.payload?.data?.token;

  // ---- create fresh orders ----
  // Product 3: Minimal Portfolio Template, $29, seller 2 (25% commission →
  // fee 7.25, seller_earnings 21.75 as stored at creation).
  const o1 = await api('POST', '/orders', token, { productId: 3 });
  check('create order (template $29) succeeds', o1.status === 201 && o1.payload?.data?.status === 'pending', `status=${o1.status}`);
  const order1 = o1.payload?.data;
  check('order stores flutterwaveRef', !!order1?.flutterwaveRef);
  const ref1 = order1?.flutterwaveRef;

  const seller2Before = await prisma.seller.findUnique({ where: { id: order1.product.seller.id } });

  // ---- B. completion + credit ----
  const done1 = await completeOrder(order1.id);
  check('B1: completeOrder transitions pending → completed', done1.completed && done1.reason === 'completed', JSON.stringify(done1));
  const order1After = await prisma.order.findUnique({ where: { id: order1.id } });
  check('B2: order status is completed', order1After.status === 'completed', order1After.status);
  check(
    'B3: seller credited exactly stored seller_earnings',
    Number(order1After.sellerEarnings) > 0 &&
      Number(seller2Before.balance) + Number(order1After.sellerEarnings) === Number((await prisma.seller.findUnique({ where: { id: order1.product.seller.id } })).balance),
    `before=${seller2Before.balance} earnings=${order1After.sellerEarnings} after=${(await prisma.seller.findUnique({ where: { id: order1.product.seller.id } })).balance}`
  );
  check(
    'B4: platform fee unchanged (stored at creation, not re-computed)',
    Number(order1After.platformFee) === Number(order1.platformFee),
    `${order1After.platformFee} vs ${order1.platformFee}`
  );
  check('B5: amount unchanged', Number(order1After.amount) === Number(order1.amount), `${order1After.amount} vs ${order1.amount}`);

  // Duplicate delivery: second call must be ignored, balance must NOT move again.
  const balanceAfterFirst = Number((await prisma.seller.findUnique({ where: { id: order1.product.seller.id } })).balance);
  const done1b = await completeOrder(order1.id);
  const balanceAfterSecond = Number((await prisma.seller.findUnique({ where: { id: order1.product.seller.id } })).balance);
  check('B6: duplicate completeOrder ignored (already_completed)', done1b.completed === false && done1b.reason === 'already_completed', JSON.stringify(done1b));
  check('B7: no double credit on duplicate webhook', balanceAfterSecond === balanceAfterFirst, `${balanceAfterSecond} vs ${balanceAfterFirst}`);

  // ---- C. course order → access (fresh buyer: no completed orders yet) ----
  // Product 5: Web Design Fundamentals (course), $59, seller 3 (20% → fee 11.8, earnings 47.2).
  const o2 = await api('POST', '/orders', freshToken, { productId: 5 });
  check('create course order succeeds', o2.status === 201, `status=${o2.status}`);
  const order2 = o2.payload?.data;
  const seller3Before = await prisma.seller.findUnique({ where: { id: order2.product.seller.id } });
  const noAccessYet = await api('GET', '/courses/1/lessons', freshToken);
  check('C1: course lessons 403 BEFORE payment', noAccessYet.status === 403, `status=${noAccessYet.status}`);

  const done2 = await completeOrder(order2.id);
  check('C2: course order completed', done2.completed, JSON.stringify(done2));
  const seller3After = await prisma.seller.findUnique({ where: { id: order2.product.seller.id } });
  check(
    'C3: seller 3 credited exactly seller_earnings',
    Number(seller3After.balance) === Number(seller3Before.balance) + Number(order2.sellerEarnings),
    `${seller3Before.balance} + ${order2.sellerEarnings} = ${seller3After.balance}`
  );
  const lessons = await api('GET', '/courses/1/lessons', freshToken);
  check('C4: course lessons 200 AFTER payment (access derivable)', lessons.status === 200 && Array.isArray(lessons.payload?.data), `status=${lessons.status}`);
  const prod5 = await api('GET', '/products/5', freshToken);
  check('C5: product detail exposes hasAccess=true for buyer', prod5.payload?.data?.hasAccess === true, JSON.stringify(prod5.payload?.data?.hasAccess));
  const prod3 = await api('GET', '/products/3', token);
  check('C6: hasAccess=true for completed template too', prod3.payload?.data?.hasAccess === true);

  // ---- D. verify endpoint ----
  const v1 = await api('GET', `/payments/verify/${order1.id}`, token);
  check('D1: verify returns completed=true + download info', v1.status === 200 && v1.payload?.data?.completed === true, JSON.stringify(v1.payload?.data));
  check('D2: download.fileUrl present for template', v1.payload?.data?.download?.fileUrl === '/uploads/templates/minimal-portfolio.zip', JSON.stringify(v1.payload?.data?.download));
  const v2 = await api('GET', `/payments/verify/${order2.id}`, freshToken);
  check('D3: course order verify → download.courseId=1', v2.payload?.data?.download?.courseId === 1, JSON.stringify(v2.payload?.data?.download));

  // ---- E. webhook endpoint ----
  // E1: successful event, no keys → 200, order stays pending (nothing verified).
  const wOrder = await api('POST', '/orders', token, { productId: 3 });
  const wRef = wOrder.payload?.data?.flutterwaveRef;
  const wh1 = await api('POST', '/payments/webhook', null, {
    event: 'charge.completed',
    data: { id: 424242, tx_ref: wRef, status: 'successful', amount: 29 },
  });
  check('E1: webhook success event → 200', wh1.status === 200, `status=${wh1.status}`);
  const wOrderAfter = await prisma.order.findUnique({ where: { flutterwaveRef: wRef } });
  check('E2: order left pending when verification impossible', wOrderAfter.status === 'pending', wOrderAfter.status);

  // E2: failed event → marked failed.
  const wRef2 = (await api('POST', '/orders', token, { productId: 3 })).payload?.data?.flutterwaveRef;
  const wh2 = await api('POST', '/payments/webhook', null, {
    event: 'charge.failed',
    data: { tx_ref: wRef2, status: 'failed', amount: 29 },
  });
  check('E3: webhook failure event → 200', wh2.status === 200, `status=${wh2.status}`);
  const wOrder2After = await prisma.order.findUnique({ where: { flutterwaveRef: wRef2 } });
  check('E4: failed event marks order failed', wOrder2After.status === 'failed', wOrder2After.status);

  // E3: unknown ref → 200 ignored.
  const wh3 = await api('POST', '/payments/webhook', null, {
    event: 'charge.completed',
    data: { id: 1, tx_ref: 'FLW-NO-SUCH-REF', status: 'successful' },
  });
  check('E5: unknown tx_ref → 200 ignored', wh3.status === 200 && wh3.payload?.data?.ignored === 'unknown tx_ref', JSON.stringify(wh3.payload));

  // E4: verify pending order without keys → paymentNotConfigured=true.
  const v3 = await api('GET', `/payments/verify/${wOrder.payload?.data?.id}`, token);
  check('E6: verify on pending order w/o keys → paymentNotConfigured', v3.status === 200 && v3.payload?.data?.completed === false && v3.payload?.data?.paymentNotConfigured === true, JSON.stringify(v3.payload?.data));

  // markOrderFailed direct (idempotency check on failed order).
  const wRef3 = (await api('POST', '/orders', token, { productId: 3 })).payload?.data?.flutterwaveRef;
  const wOrder3 = await prisma.order.findUnique({ where: { flutterwaveRef: wRef3 } });
  const mf1 = await markOrderFailed(wOrder3.id);
  const mf2 = await markOrderFailed(wOrder3.id);
  check('E7: markOrderFailed idempotent (second call ignored)', mf1.completed === true && mf2.completed === false && mf2.reason === 'not_pending:failed', JSON.stringify({ mf1, mf2 }));

  // ---- report ----
  console.log('\n--- EXACT NUMBERS ---');
  const s2 = await prisma.seller.findUnique({ where: { id: order1.product.seller.id } });
  const s3 = await prisma.seller.findUnique({ where: { id: order2.product.seller.id } });
  console.log(`Order #${order1.id} (product 3, $29): platform_fee=${order1After.platformFee}, seller_earnings=${order1After.sellerEarnings}, status=${order1After.status}`);
  console.log(`Seller 2 (Mukiza Templates) balance: ${seller2Before.balance} → ${s2.balance}  (Δ ${(Number(s2.balance) - Number(seller2Before.balance)).toFixed(2)})`);
  console.log(`Order #${order2.id} (product 5 course, $59): platform_fee=${order2.platformFee}, seller_earnings=${order2.sellerEarnings}, status=${(await prisma.order.findUnique({ where: { id: order2.id } })).status}`);
  console.log(`Seller 3 (Uwera Coding Academy) balance: ${seller3Before.balance} → ${s3.balance}  (Δ ${(Number(s3.balance) - Number(seller3Before.balance)).toFixed(2)})`);
  console.log(`\n${lines.join('\n')}`);
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  await prisma.$disconnect();
  process.exit(fail ? 1 : 0);
}

main().catch(async (e) => {
  console.error('verify-m5 crashed:', e);
  await prisma.$disconnect();
  process.exit(1);
});
