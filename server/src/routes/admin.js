import { Router } from 'express';
import multer from 'multer';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import Coupon from '../models/Coupon.js';
import Review from '../models/Review.js';
import Image from '../models/Image.js';
import { requireAdmin } from '../middleware/auth.js';
import { CATEGORY_SLUGS, ART_TYPES, FULFILMENT_FLOW, ORDER_STATUSES } from '../constants.js';
import { cancelOrder } from '../utils/orders.js';
import { uniqueSlug } from '../utils/slug.js';
import { fail, str, int, objectId, escapeRegex } from '../utils/validate.js';

const router = Router();
router.use(requireAdmin);

const PAGE = 20;
const pageOf = (q) => Math.max(1, parseInt(q.page, 10) || 1);

router.get('/stats', async (_req, res) => {
  const since = new Date(Date.now() - 13 * 86400000);
  const sinceDay = since.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const sinceStart = new Date(`${sinceDay}T00:00:00+05:30`);
  const [revenue, byStatus, daily, lowStock, customers, products, recent, refunds] = await Promise.all([
    Order.aggregate([{ $match: { paymentStatus: 'paid' } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
    Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: { createdAt: { $gte: sinceStart }, status: { $nin: ['cancelled', 'awaiting_payment'] } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } },
          total: { $sum: '$total' },
          orders: { $sum: 1 },
        },
      },
    ]),
    Product.find({ active: true, stock: { $lte: 5 } }).sort({ stock: 1 }).limit(10).select('name stock slug'),
    User.countDocuments({ role: 'customer' }),
    Product.countDocuments({ active: true }),
    Order.find().sort({ createdAt: -1 }).limit(6).populate('user', 'name'),
    Order.countDocuments({ paymentStatus: 'refund_required' }),
  ]);
  const days = new Map(daily.map((d) => [d._id, d]));
  const series = Array.from({ length: 14 }, (_, i) => {
    const date = new Date(sinceStart.getTime() + i * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    return { date, total: days.get(date)?.total || 0, orders: days.get(date)?.orders || 0 };
  });
  res.json({
    revenue: revenue[0]?.total || 0,
    byStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.count])),
    series, lowStock, customers, products, recent, refunds,
  });
});

function parseProduct(body) {
  const category = str(body.category, 'Category');
  if (!CATEGORY_SLUGS.includes(category)) fail(400, 'Choose a category from the list.');
  const price = int(body.price, 'Selling price', { min: 1, max: 10000000 });
  const mrp = int(body.mrp, 'MRP', { min: 1, max: 10000000 });
  if (mrp < price) fail(400, 'MRP cannot be lower than the selling price.');
  const art = ART_TYPES.includes(body.art?.type) ? body.art.type : 'phone';
  const color = /^#[0-9a-f]{6}$/i.test(body.art?.color) ? body.art.color : '#3a4256';
  const images = (Array.isArray(body.images) ? body.images : [])
    .filter((u) => typeof u === 'string' && /^(https:\/\/|\/api\/images\/)\S+$/.test(u.trim()))
    .map((u) => u.trim())
    .slice(0, 6);
  return {
    name: str(body.name, 'Product name', { min: 3, max: 150 }),
    brand: str(body.brand, 'Brand', { max: 60 }),
    category, price, mrp,
    stock: int(body.stock, 'Stock', { max: 100000 }),
    description: str(body.description, 'Description', { optional: true, max: 3000 }),
    highlights: (Array.isArray(body.highlights) ? body.highlights : [])
      .filter((h) => typeof h === 'string' && h.trim()).map((h) => h.trim().slice(0, 150)).slice(0, 8),
    specs: (Array.isArray(body.specs) ? body.specs : [])
      .filter((s) => typeof s?.label === 'string' && typeof s?.value === 'string' && s.label.trim() && s.value.trim())
      .map((s) => ({ label: s.label.trim().slice(0, 60), value: s.value.trim().slice(0, 200) }))
      .slice(0, 30),
    images,
    art: { type: art, color },
    featured: body.featured === true,
    active: body.active !== false,
  };
}

router.get('/products', async (req, res) => {
  const filter = {};
  if (typeof req.query.q === 'string' && req.query.q.trim()) {
    const re = new RegExp(escapeRegex(req.query.q.trim().slice(0, 80)), 'i');
    filter.$or = [{ name: re }, { brand: re }];
  }
  const page = pageOf(req.query);
  const [items, total] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1, _id: 1 }).skip((page - 1) * PAGE).limit(PAGE),
    Product.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / PAGE)) });
});

router.get('/products/:id', async (req, res) => {
  const product = await Product.findById(objectId(req.params.id, 'Product'));
  if (!product) fail(404, 'Product not found.');
  res.json({ product });
});

router.post('/products', async (req, res) => {
  const data = parseProduct(req.body);
  const product = await Product.create({ ...data, slug: await uniqueSlug(data.name) });
  res.status(201).json({ product });
});

router.put('/products/:id', async (req, res) => {
  const product = await Product.findById(objectId(req.params.id, 'Product'));
  if (!product) fail(404, 'Product not found.');
  const data = parseProduct(req.body);
  // If an order changed the stock while the form was open, keep that change.
  if (req.body.loadedStock !== undefined && Number(req.body.loadedStock) !== product.stock) {
    if (data.stock === Number(req.body.loadedStock)) data.stock = product.stock;
    else fail(409, `Stock changed to ${product.stock} while you were editing. Reload the page and try again.`);
  }
  product.set(data);
  await product.save();
  res.json({ product });
});

// Products with orders are hidden rather than removed, so order history stays intact.
router.delete('/products/:id', async (req, res) => {
  const id = objectId(req.params.id, 'Product');
  if (await Order.exists({ 'items.product': id })) {
    const hidden = await Product.findByIdAndUpdate(id, { active: false, featured: false });
    if (!hidden) fail(404, 'Product not found.');
    return res.json({ message: 'This product has orders, so it was hidden from the store instead of deleted.' });
  }
  const removed = await Product.findByIdAndDelete(id);
  if (!removed) fail(404, 'Product not found.');
  await Review.deleteMany({ product: id });
  return res.json({ message: 'Product deleted.' });
});

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } });

// Reads the first bytes of the file, because the declared file type can be faked.
function sniff(buffer) {
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

router.post('/images', upload.single('image'), async (req, res) => {
  const contentType = req.file && sniff(req.file.buffer);
  if (!contentType) fail(400, 'Upload a JPG, PNG or WebP image up to 2 MB.');
  const image = await Image.create({ data: req.file.buffer, contentType });
  res.status(201).json({ url: `/api/images/${image._id}` });
});

router.get('/orders', async (req, res) => {
  const filter = {};
  if (ORDER_STATUSES.includes(req.query.status)) filter.status = req.query.status;
  if (req.query.refunds === '1') filter.paymentStatus = 'refund_required';
  if (typeof req.query.q === 'string' && req.query.q.trim()) {
    filter.orderNumber = new RegExp(escapeRegex(req.query.q.trim().slice(0, 40)), 'i');
  }
  const page = pageOf(req.query);
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PAGE).limit(PAGE).populate('user', 'name email'),
    Order.countDocuments(filter),
  ]);
  res.json({ orders, total, page, pages: Math.max(1, Math.ceil(total / PAGE)) });
});

router.get('/orders/:id', async (req, res) => {
  const order = await Order.findById(objectId(req.params.id, 'Order')).populate('user', 'name email');
  if (!order) fail(404, 'Order not found.');
  res.json({ order });
});

router.patch('/orders/:id', async (req, res) => {
  const id = objectId(req.params.id, 'Order');
  const order = await Order.findById(id);
  if (!order) fail(404, 'Order not found.');
  const { status, markRefunded } = req.body;

  if (markRefunded === true) {
    if (order.paymentStatus !== 'refund_required') fail(409, 'This order has no refund pending.');
    order.paymentStatus = 'refunded';
    order.history.push({ status: order.status, note: 'Refund completed' });
    await order.save();
  } else if (status === 'cancelled') {
    const done = await cancelOrder(id, ['awaiting_payment', 'placed', 'confirmed', 'packed', 'shipped'], 'Cancelled by the store');
    if (!done) fail(409, 'This order can no longer be cancelled.');
  } else if (status !== undefined) {
    const from = FULFILMENT_FLOW.indexOf(order.status);
    const to = FULFILMENT_FLOW.indexOf(status);
    if (from < 0 || to <= from) fail(409, `An order that is ${order.status.replace('_', ' ')} cannot move to ${String(status)}.`);
    const set = { status };
    if (status === 'delivered') {
      set.deliveredAt = new Date();
      if (order.paymentMethod === 'cod') {
        set.paymentStatus = 'paid';
        set.paidAt = new Date();
      }
    }
    if (req.body.tracking !== undefined) set.tracking = str(req.body.tracking, 'Tracking details', { optional: true, max: 200 });
    const moved = await Order.updateOne(
      { _id: id, status: order.status },
      { $set: set, $push: { history: { status, note: '', at: new Date() } } },
    );
    if (!moved.modifiedCount) fail(409, 'This order was just updated elsewhere. Reload and try again.');
  } else if (req.body.tracking !== undefined) {
    order.tracking = str(req.body.tracking, 'Tracking details', { optional: true, max: 200 });
    await order.save();
  }
  res.json({ order: await Order.findById(id).populate('user', 'name email') });
});

router.get('/users', async (req, res) => {
  const page = pageOf(req.query);
  const [users, total] = await Promise.all([
    User.find().sort({ createdAt: -1 }).skip((page - 1) * PAGE).limit(PAGE).select('name email phone role createdAt'),
    User.countDocuments(),
  ]);
  res.json({ users, total, page, pages: Math.max(1, Math.ceil(total / PAGE)) });
});

router.patch('/users/:id', async (req, res) => {
  const id = objectId(req.params.id, 'User');
  if (id === String(req.user._id)) fail(400, 'You cannot change your own role.');
  if (!['customer', 'admin'].includes(req.body.role)) fail(400, 'Choose a valid role.');
  const user = await User.findByIdAndUpdate(id, { role: req.body.role }, { returnDocument: 'after' });
  if (!user) fail(404, 'User not found.');
  res.json({ user: user.toSafeJSON() });
});

function parseCoupon(body) {
  const code = str(body.code, 'Code', { min: 3, max: 30 }).toUpperCase();
  if (!/^[A-Z0-9]+$/.test(code)) fail(400, 'Use only letters and numbers in the code.');
  if (!['percent', 'flat'].includes(body.type)) fail(400, 'Choose a discount type.');
  let expiresAt = null;
  if (body.expiresAt) {
    expiresAt = new Date(/^\d{4}-\d{2}-\d{2}$/.test(body.expiresAt) ? `${body.expiresAt}T23:59:59+05:30` : body.expiresAt);
    if (Number.isNaN(expiresAt.getTime())) fail(400, 'Enter a valid expiry date.');
  }
  return {
    code, type: body.type, expiresAt,
    value: int(body.value, 'Discount value', { min: 1, max: body.type === 'percent' ? 90 : 1000000 }),
    minOrder: int(body.minOrder || 0, 'Minimum order'),
    maxDiscount: int(body.maxDiscount || 0, 'Maximum discount'),
    description: str(body.description, 'Description', { optional: true, max: 150 }),
    oncePerUser: body.oncePerUser === true,
    active: body.active !== false,
  };
}

router.get('/coupons', async (_req, res) => {
  res.json({ coupons: await Coupon.find().sort({ createdAt: -1 }) });
});

router.post('/coupons', async (req, res) => {
  res.status(201).json({ coupon: await Coupon.create(parseCoupon(req.body)) });
});

router.put('/coupons/:id', async (req, res) => {
  const coupon = await Coupon.findByIdAndUpdate(objectId(req.params.id, 'Coupon'), parseCoupon(req.body), { returnDocument: 'after', runValidators: true });
  if (!coupon) fail(404, 'Coupon not found.');
  res.json({ coupon });
});

router.delete('/coupons/:id', async (req, res) => {
  const coupon = await Coupon.findByIdAndDelete(objectId(req.params.id, 'Coupon'));
  if (!coupon) fail(404, 'Coupon not found.');
  res.json({ message: 'Coupon deleted.' });
});

export default router;
