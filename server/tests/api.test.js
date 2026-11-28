// End-to-end API tests against a real MongoDB.
// Run: TEST_MONGODB_URI=mongodb://127.0.0.1:27017/voltbazaar_test npm test
// The database named in TEST_MONGODB_URI is wiped.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';

const uri = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/voltbazaar_test';
if (!/test/i.test(new URL(uri).pathname)) throw new Error('The test database name must contain "test".');

let razorpayCount = 0;
const gateway = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    razorpayCount += 1;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ id: `order_test_${razorpayCount}`, ...JSON.parse(body) }));
  });
});
await new Promise((r) => gateway.listen(0, r));

Object.assign(process.env, {
  NODE_ENV: 'test', JWT_SECRET: 'x'.repeat(48), ADMIN_EMAIL: 'admin@test.in', ADMIN_PASSWORD: 'admin-pass-123',
  RAZORPAY_KEY_ID: 'rzp_test_key', RAZORPAY_KEY_SECRET: 'rzp_secret', RAZORPAY_WEBHOOK_SECRET: 'hook_secret',
  RAZORPAY_API_URL: `http://127.0.0.1:${gateway.address().port}`, COD_LIMIT: '', SMTP_URL: '',
});

const mongoose = (await import('mongoose')).default;
const { connectDatabase } = await import('../src/db.js');
const { createApp } = await import('../src/app.js');
const { seedIfEmpty, ensureAdmin } = await import('../src/seed/seed.js');
const { expireUnpaidOrders } = await import('../src/utils/orders.js');
const Product = (await import('../src/models/Product.js')).default;
const Order = (await import('../src/models/Order.js')).default;

let server;
let base;

function client() {
  let cookie = '';
  return async (method, path, body, headers = {}) => {
    const isForm = body instanceof FormData;
    const raw = typeof body === 'string';
    const res = await fetch(base + path, {
      method,
      headers: { ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
      body: body === undefined ? undefined : isForm || raw ? body : JSON.stringify(body),
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const type = res.headers.get('content-type') || '';
    return { status: res.status, body: type.includes('json') ? await res.json() : await res.arrayBuffer(), headers: res.headers };
  };
}

const guest = client();
const buyer = client();
const other = client();
const admin = client();
const address = { fullName: 'Asha Rao', phone: '+91 98765 43210', line1: '12, MG Road', city: 'Bengaluru', state: 'Karnataka', pincode: '560001' };
const stockOf = async (id) => (await Product.findById(id)).stock;
const hmac = (data, key) => crypto.createHmac('sha256', key).update(data).digest('hex');
let phone;
let cable;

before(async () => {
  await connectDatabase(uri);
  await mongoose.connection.db.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  await seedIfEmpty();
  await ensureAdmin();
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  phone = await Product.findOne({ slug: 'apple-iphone-17-256-gb' });
  cable = await Product.findOne({ brand: 'boAt', category: 'audio', price: 1199 });
});

after(async () => {
  server.close();
  gateway.close();
  await mongoose.disconnect();
});

test('health and config', async () => {
  assert.equal((await guest('GET', '/api/health')).status, 200);
  const { body } = await guest('GET', '/api/config');
  assert.equal(body.categories.length, 9);
  assert.equal(body.onlinePayments, true);
  assert.ok(!JSON.stringify(body).includes('rzp_secret'));
});

test('catalogue is seeded once and has sane prices', async () => {
  const count = await Product.countDocuments();
  assert.ok(count >= 50, `only ${count}`);
  await seedIfEmpty();
  assert.equal(await Product.countDocuments(), count);
  for (const p of await Product.find()) {
    assert.ok(p.price <= p.mrp, p.name);
    assert.ok(p.specs.length && p.highlights.length, p.name);
  }
});

test('search, filter, sort and paginate', async () => {
  let { body } = await guest('GET', '/api/products?category=smartphones&sort=price_asc&limit=4');
  assert.equal(body.items.length, 4);
  assert.ok(body.items[0].price <= body.items[3].price);
  assert.ok(body.pages > 1);
  ({ body } = await guest('GET', '/api/products?q=sony+headphones'));
  assert.ok(body.total >= 1);
  ({ body } = await guest('GET', '/api/products?brand=Apple&max=30000'));
  assert.ok(body.items.every((p) => p.brand === 'Apple' && p.price <= 30000));
  assert.equal((await guest('GET', '/api/products?q=((&brand[$ne]=x&sort=__proto__')).status, 200);
  assert.equal((await guest('GET', `/api/products/${phone.slug}`)).body.product.price, phone.price);
  assert.equal((await guest('GET', '/api/products/nope')).status, 404);
});

test('registration, login and protection', async () => {
  const account = { name: 'Asha Rao', email: 'Asha@Test.in', password: 'secret-pass-1', role: 'admin' };
  const res = await buyer('POST', '/api/auth/register', account);
  assert.equal(res.status, 201);
  assert.equal(res.body.user.role, 'customer');
  assert.ok(!res.body.user.passwordHash);
  assert.match(res.headers.get('set-cookie'), /HttpOnly/);
  assert.equal((await guest('POST', '/api/auth/register', account)).status, 409);
  assert.equal((await guest('POST', '/api/auth/login', { email: 'asha@test.in', password: 'wrong-pass' })).status, 401);
  assert.equal((await guest('POST', '/api/auth/login', { email: { $ne: null }, password: 'x' })).status, 400);
  assert.equal((await guest('GET', '/api/orders')).status, 401);
  assert.equal((await buyer('GET', '/api/admin/stats')).status, 403);
  assert.equal((await buyer('GET', '/api/auth/me')).body.user.email, 'asha@test.in');
  assert.equal((await other('POST', '/api/auth/register', { name: 'Ravi', email: 'ravi@test.in', password: 'secret-pass-2' })).status, 201);
  assert.equal((await admin('POST', '/api/auth/login', { email: 'admin@test.in', password: 'admin-pass-123' })).status, 200);
});

test('requests from another website are blocked', async () => {
  const res = await buyer('POST', '/api/auth/logout', {}, { Origin: 'https://evil.example' });
  assert.equal(res.status, 403);
});

test('profile, addresses and wishlist', async () => {
  assert.equal((await buyer('PUT', '/api/account/profile', { name: 'Asha R', phone: '12345' })).status, 400);
  let res = await buyer('POST', '/api/account/addresses', address);
  assert.equal(res.status, 201);
  assert.equal(res.body.user.addresses[0].phone, '9876543210');
  assert.equal((await buyer('POST', '/api/account/addresses', { ...address, pincode: '012' })).status, 400);
  res = await buyer('PUT', `/api/account/wishlist/${phone.id}`);
  assert.equal(res.body.user.wishlist.length, 1);
  assert.equal((await buyer('GET', '/api/account/wishlist')).body.items.length, 1);
  res = await buyer('DELETE', `/api/account/wishlist/${phone.id}`);
  assert.equal(res.body.user.wishlist.length, 0);
});

test('quote uses server prices, shipping, GST and coupons', async () => {
  let { body } = await guest('POST', '/api/cart/quote', { items: [{ productId: cable.id, qty: 1, price: 1 }] });
  assert.equal(body.subtotal, 1199);
  assert.equal(body.shippingFee, 0);
  assert.equal(body.gstIncluded, Math.round((1199 * 18) / 118));
  ({ body } = await guest('POST', '/api/cart/quote', { items: [{ productId: phone.id, qty: 1 }], coupon: 'welcome10' }));
  assert.equal(body.discount, 1000);
  assert.equal(body.total, phone.price - 1000);
  ({ body } = await guest('POST', '/api/cart/quote', { items: [{ productId: cable.id, qty: 1 }], coupon: 'BIG2000' }));
  assert.equal(body.discount, 0);
  assert.ok(body.couponError);
  assert.equal((await guest('POST', '/api/cart/quote', { items: [{ productId: cable.id, qty: -3 }] })).status, 400);
});

let codOrder;
test('cash on delivery order reserves stock and is private', async () => {
  const start = await stockOf(phone.id);
  const payload = { items: [{ productId: phone.id, qty: 2 }], address, paymentMethod: 'cod', coupon: 'WELCOME10', expectedTotal: phone.price * 2 - 1000 };
  assert.equal((await buyer('POST', '/api/orders', { ...payload, expectedTotal: 5 })).status, 409);
  const res = await buyer('POST', '/api/orders', payload);
  assert.equal(res.status, 201, res.body.message);
  codOrder = res.body.order;
  assert.equal(codOrder.status, 'placed');
  assert.equal(await stockOf(phone.id), start - 2);
  assert.equal((await other('GET', `/api/orders/${codOrder._id}`)).status, 404);
  assert.equal((await other('POST', `/api/orders/${codOrder._id}/cancel`)).status, 404);
  assert.equal((await buyer('POST', '/api/orders', { ...payload, expectedTotal: undefined })).status, 400, 'coupon is once per user');
});

test('cancelling twice returns stock only once', async () => {
  const res = await buyer('POST', '/api/orders', { items: [{ productId: cable.id, qty: 3 }], address, paymentMethod: 'cod' });
  const during = await stockOf(cable.id);
  const results = await Promise.all([1, 2, 3].map(() => buyer('POST', `/api/orders/${res.body.order._id}/cancel`)));
  assert.equal(results.filter((r) => r.status === 200).length, 1);
  assert.equal(await stockOf(cable.id), during + 3);
});

test('two buyers cannot both take the last unit, and failed orders keep stock', async () => {
  await Product.updateOne({ _id: cable.id }, { stock: 1 });
  const phoneStock = await stockOf(phone.id);
  const order = { items: [{ productId: phone.id, qty: 1 }, { productId: cable.id, qty: 1 }], address, paymentMethod: 'cod' };
  const results = await Promise.all([buyer('POST', '/api/orders', order), other('POST', '/api/orders', order)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  assert.equal(await stockOf(cable.id), 0);
  assert.equal(await stockOf(phone.id), phoneStock - 1);
  await Product.updateOne({ _id: cable.id }, { stock: 50 });
});

test('online payment is confirmed only with a valid signature', async () => {
  const res = await buyer('POST', '/api/orders', { items: [{ productId: phone.id, qty: 1 }], address, paymentMethod: 'razorpay' });
  assert.equal(res.status, 201, res.body.message);
  const { order, payment } = res.body;
  assert.equal(order.status, 'awaiting_payment');
  assert.equal(payment.amount, phone.price * 100);
  const url = `/api/orders/${order._id}/verify`;
  assert.equal((await buyer('POST', url, { razorpay_payment_id: 'pay_1', razorpay_signature: 'bad' })).status, 400);
  const signature = hmac(`${payment.orderId}|pay_1`, 'rzp_secret');
  const ok = await buyer('POST', url, { razorpay_payment_id: 'pay_1', razorpay_signature: signature });
  assert.equal(ok.body.order.paymentStatus, 'paid');
  assert.equal(ok.body.order.status, 'placed');
  const cancel = await buyer('POST', `/api/orders/${order._id}/cancel`);
  assert.equal(cancel.body.order.paymentStatus, 'refund_required');
  const refunded = await admin('PATCH', `/api/admin/orders/${order._id}`, { markRefunded: true });
  assert.equal(refunded.body.order.paymentStatus, 'refunded');
});

const webhook = (orderId, amount, secret = 'hook_secret') => {
  const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_hook', order_id: orderId, amount } } } });
  return guest('POST', '/api/payments/razorpay', body, { 'x-razorpay-signature': hmac(body, secret) });
};

test('webhook marks paid; unpaid orders expire and late money is flagged', async () => {
  const make = () => buyer('POST', '/api/orders', { items: [{ productId: cable.id, qty: 1 }], address, paymentMethod: 'razorpay' });
  const a = (await make()).body;
  assert.equal((await webhook(a.payment.orderId, a.payment.amount, 'wrong')).status, 400);
  await webhook(a.payment.orderId, 100);
  assert.equal((await Order.findById(a.order._id)).status, 'awaiting_payment', 'wrong amount ignored');
  await webhook(a.payment.orderId, a.payment.amount);
  await webhook(a.payment.orderId, a.payment.amount);
  assert.equal((await Order.findById(a.order._id)).paymentStatus, 'paid');

  const before = await stockOf(cable.id);
  const b = (await make()).body;
  await Order.updateOne({ _id: b.order._id }, { expiresAt: new Date(Date.now() - 1000) });
  assert.equal(await expireUnpaidOrders(), 1);
  assert.equal(await stockOf(cable.id), before);
  await webhook(b.payment.orderId, b.payment.amount);
  const late = await Order.findById(b.order._id);
  assert.equal(late.status, 'cancelled');
  assert.equal(late.paymentStatus, 'refund_required');
});

test('admin fulfils orders in order, and reviews become verified', async () => {
  const url = `/api/admin/orders/${codOrder._id}`;
  assert.equal((await admin('PATCH', url, { status: 'shipped', tracking: 'BlueDart 123' })).body.order.status, 'shipped');
  assert.equal((await admin('PATCH', url, { status: 'confirmed' })).status, 409);
  const done = await admin('PATCH', url, { status: 'delivered' });
  assert.equal(done.body.order.paymentStatus, 'paid');
  assert.equal((await admin('PATCH', url, { status: 'cancelled' })).status, 409);
  assert.equal((await buyer('POST', `/api/orders/${codOrder._id}/cancel`)).status, 409);
  await buyer('POST', `/api/products/${phone.id}/reviews`, { rating: 5, comment: 'Excellent phone' });
  await buyer('POST', `/api/products/${phone.id}/reviews`, { rating: 4, comment: 'Very good phone' });
  await other('POST', `/api/products/${phone.id}/reviews`, { rating: 2, comment: 'Not for me at all' });
  const { body } = await guest('GET', `/api/products/${phone.slug}`);
  assert.equal(body.product.numReviews, 2);
  assert.equal(body.product.rating, 3);
  assert.equal(body.reviews.find((r) => r.name === 'Asha Rao' || r.name === 'Asha R').verified, true);
  assert.equal(body.reviews.find((r) => r.name === 'Ravi').verified, false);
  const mine = body.reviews.find((r) => r.name === 'Ravi');
  assert.equal((await buyer('DELETE', `/api/products/${phone.id}/reviews/${mine._id}`)).status, 404);
  assert.equal((await admin('DELETE', `/api/products/${phone.id}/reviews/${mine._id}`)).status, 200);
});

test('admin manages products, images, coupons, users and sees stats', async () => {
  const form = new FormData();
  form.append('image', new Blob([Buffer.from('89504e470d0a1a0a0000', 'hex')], { type: 'image/png' }), 'a.png');
  const up = await admin('POST', '/api/admin/images', form);
  assert.equal(up.status, 201, up.body.message);
  assert.equal((await guest('GET', up.body.url)).headers.get('content-type'), 'image/png');
  const bad = new FormData();
  bad.append('image', new Blob(['<svg onload=alert(1)>'], { type: 'image/png' }), 'a.png');
  assert.equal((await admin('POST', '/api/admin/images', bad)).status, 400);

  const draft = { name: 'Test Gadget One', brand: 'Acme', category: 'accessories', price: 500, mrp: 1000, stock: 4, images: [up.body.url, 'javascript:alert(1)'], art: { type: 'charger', color: '#112233' } };
  assert.equal((await admin('POST', '/api/admin/products', { ...draft, mrp: 10 })).status, 400);
  const made = await admin('POST', '/api/admin/products', draft);
  assert.equal(made.status, 201, made.body.message);
  assert.equal(made.body.product.discount, 50);
  assert.equal(made.body.product.images.length, 1);
  const again = await admin('POST', '/api/admin/products', draft);
  assert.equal(again.body.product.slug, 'test-gadget-one-2');
  const edit = await admin('PUT', `/api/admin/products/${made.body.product._id}`, { ...draft, price: 600, loadedStock: 4 });
  assert.equal(edit.body.product.price, 600);
  assert.equal((await admin('DELETE', `/api/admin/products/${made.body.product._id}`)).body.message, 'Product deleted.');
  assert.match((await admin('DELETE', `/api/admin/products/${phone.id}`)).body.message, /hidden/);
  assert.equal((await guest('GET', `/api/products/${phone.slug}`)).status, 404);

  const coupon = await admin('POST', '/api/admin/coupons', { code: 'save50', type: 'flat', value: 50, expiresAt: '2030-01-01' });
  assert.equal(coupon.status, 201, coupon.body.message);
  assert.equal((await admin('POST', '/api/admin/coupons', { code: 'SAVE50', type: 'flat', value: 50 })).status, 409);
  assert.equal((await admin('DELETE', `/api/admin/coupons/${coupon.body.coupon._id}`)).status, 200);

  const stats = await admin('GET', '/api/admin/stats');
  assert.equal(stats.status, 200, stats.body.message);
  assert.equal(stats.body.series.length, 14);
  assert.ok(stats.body.revenue > 0);
  assert.equal((await admin('GET', '/api/admin/orders?status=delivered')).body.total, 1);
  assert.equal((await admin('GET', '/api/admin/users')).body.total, 3);
});

test('password change signs out other sessions', async () => {
  const second = client();
  await second('POST', '/api/auth/login', { email: 'ravi@test.in', password: 'secret-pass-2' });
  assert.equal((await other('PUT', '/api/account/password', { currentPassword: 'secret-pass-2', newPassword: 'new-secret-pass' })).status, 200);
  assert.equal((await second('GET', '/api/orders')).status, 401);
  assert.equal((await other('GET', '/api/orders')).status, 200);
});

test('errors are clean', async () => {
  assert.equal((await guest('POST', '/api/auth/login', '{bad')).status, 400);
  assert.equal((await guest('GET', '/api/nope')).status, 404);
  assert.equal((await buyer('GET', '/api/orders/zzz')).status, 404);
  assert.equal((await guest('POST', '/api/auth/forgot-password', { email: 'asha@test.in' })).status, 503);
});
