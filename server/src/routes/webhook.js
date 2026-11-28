import express, { Router } from 'express';
import Order from '../models/Order.js';
import { config } from '../config.js';
import { validSignature } from '../utils/razorpay.js';
import { markPaid } from '../utils/orders.js';

const router = Router();

// Needs the untouched request body, so it is mounted before the JSON parser.
router.post('/razorpay', express.raw({ type: '*/*', limit: '200kb' }), async (req, res) => {
  if (!Buffer.isBuffer(req.body) || !validSignature(req.body, req.get('x-razorpay-signature'), config.razorpay.webhookSecret)) {
    return res.status(400).json({ message: 'Invalid signature.' });
  }
  let event;
  try {
    event = JSON.parse(req.body.toString('utf8'));
  } catch {
    return res.status(400).json({ message: 'Invalid payload.' });
  }
  const payment = event.payload?.payment?.entity;
  if (['payment.captured', 'order.paid'].includes(event.event) && typeof payment?.order_id === 'string') {
    const order = await Order.findOne({ 'razorpay.orderId': payment.order_id });
    if (order && payment.amount === Math.round(order.total * 100)) await markPaid(order, String(payment.id));
  }
  return res.json({ received: true });
});

export default router;
