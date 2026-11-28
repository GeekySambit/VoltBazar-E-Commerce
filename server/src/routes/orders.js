import crypto from 'node:crypto';
import { Router } from 'express';
import Order from '../models/Order.js';
import { requireAuth } from '../middleware/auth.js';
import { orderLimiter } from '../middleware/security.js';
import { config, razorpayEnabled } from '../config.js';
import { CUSTOMER_CANCELLABLE } from '../constants.js';
import { buildQuote } from '../utils/pricing.js';
import { parseAddress } from '../utils/address.js';
import { reserveStock, restock, cancelOrder, markPaid } from '../utils/orders.js';
import { createRazorpayOrder, validSignature } from '../utils/razorpay.js';
import { sendOrderMail } from '../utils/mail.js';
import { fail, str, objectId } from '../utils/validate.js';

export const cartRouter = Router();

cartRouter.post('/quote', async (req, res) => {
  res.json(await buildQuote(req.body.items, req.body.coupon, req.user));
});

const router = Router();
router.use(requireAuth);

const newOrderNumber = () => {
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).replaceAll('-', '').slice(2);
  return `VB${day}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
};

const paymentDetails = (order) => ({
  keyId: config.razorpay.keyId,
  orderId: order.razorpay.orderId,
  amount: Math.round(order.total * 100),
  currency: 'INR',
});

async function ownOrder(req) {
  const order = await Order.findOne({ _id: objectId(req.params.id, 'Order'), user: req.user._id });
  if (!order) fail(404, 'Order not found.');
  return order;
}

router.post('/', orderLimiter, async (req, res) => {
  const method = req.body.paymentMethod;
  if (!['cod', 'razorpay'].includes(method)) fail(400, 'Choose a payment method.');
  const address = parseAddress(req.body.address);
  const quote = await buildQuote(req.body.items, req.body.coupon, req.user);
  if (quote.unavailable.length) fail(409, 'Some items are no longer sold. Review your cart and try again.');
  if (quote.couponError) fail(400, quote.couponError);
  if (method === 'razorpay' && !razorpayEnabled()) fail(400, 'Online payment is not available right now.');
  if (method === 'cod' && !quote.paymentMethods.cod) {
    fail(400, `Cash on delivery is available for orders up to ₹${config.codLimit.toLocaleString('en-IN')}.`);
  }
  // The browser sends the total it showed the buyer, so a price change is never charged silently.
  if (req.body.expectedTotal !== undefined && Number(req.body.expectedTotal) !== quote.total) {
    fail(409, 'Prices changed while you were checking out. Review the new total and place the order again.');
  }
  if (method === 'razorpay' && (await Order.countDocuments({ user: req.user._id, status: 'awaiting_payment' })) >= 3) {
    fail(429, 'You have 3 unpaid orders. Pay for or cancel one from My orders first.');
  }
  if (method === 'cod' && (await Order.countDocuments({ user: req.user._id, paymentMethod: 'cod', status: { $in: ['placed', 'confirmed', 'packed', 'shipped'] } })) >= 5) {
    fail(429, 'You have 5 cash on delivery orders on the way. Place the next one after a delivery arrives.');
  }

  const items = quote.items.map(({ stock: _stock, ...item }) => item);
  await reserveStock(items);

  let order;
  try {
    const orderNumber = newOrderNumber();
    const status = method === 'cod' ? 'placed' : 'awaiting_payment';
    const razorpay = method === 'razorpay'
      ? { orderId: (await createRazorpayOrder({ amountRupees: quote.total, receipt: orderNumber })).id }
      : undefined;
    order = await Order.create({
      orderNumber, user: req.user._id, items, address,
      subtotal: quote.subtotal, discount: quote.discount, shippingFee: quote.shippingFee,
      total: quote.total, gstIncluded: quote.gstIncluded, couponCode: quote.couponCode,
      paymentMethod: method, status, razorpay, stockReserved: true,
      history: [{ status, note: method === 'cod' ? 'Order placed, pay on delivery' : 'Waiting for payment' }],
      expiresAt: method === 'razorpay' ? new Date(Date.now() + config.paymentWindowMinutes * 60000) : undefined,
    });
  } catch (error) {
    await restock(items);
    throw error;
  }

  if (req.body.saveAddress && req.user.addresses.length < 8) {
    const exists = req.user.addresses.some((a) => a.line1 === address.line1 && a.pincode === address.pincode);
    if (!exists) {
      req.user.addresses.push(address);
      await req.user.save();
    }
  }
  if (method === 'cod') sendOrderMail(req.user, order);
  res.status(201).json({ order, payment: method === 'razorpay' ? paymentDetails(order) : null });
});

router.get('/', async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100);
  res.json({ orders });
});

router.get('/:id', async (req, res) => {
  res.json({ order: await ownOrder(req) });
});

router.post('/:id/pay', async (req, res) => {
  const order = await ownOrder(req);
  if (order.status !== 'awaiting_payment' || order.expiresAt < new Date()) fail(409, 'This order can no longer be paid for. Place a new order.');
  if (!razorpayEnabled()) fail(400, 'Online payment is not available right now.');
  res.json({ payment: paymentDetails(order) });
});

router.post('/:id/verify', async (req, res) => {
  const order = await ownOrder(req);
  const paymentId = str(req.body.razorpay_payment_id, 'Payment reference', { max: 80 });
  const signature = str(req.body.razorpay_signature, 'Payment signature', { max: 200 });
  const ok = order.razorpay?.orderId
    && validSignature(`${order.razorpay.orderId}|${paymentId}`, signature, config.razorpay.keySecret);
  if (!ok) fail(400, 'We could not verify this payment. If money was deducted, contact support with your order number.');
  res.json({ order: await markPaid(order, paymentId) });
});

router.post('/:id/cancel', async (req, res) => {
  const order = await ownOrder(req);
  const cancelled = await cancelOrder(order._id, CUSTOMER_CANCELLABLE, 'Cancelled by customer');
  if (!cancelled) fail(409, 'This order can no longer be cancelled.');
  res.json({ order: cancelled });
});

export default router;
