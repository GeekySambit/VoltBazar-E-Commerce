import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import { fail } from './validate.js';
import { sendOrderMail } from './mail.js';

// Each decrement only succeeds if enough stock remains, so two buyers cannot take the last unit.
export async function reserveStock(items) {
  const taken = [];
  try {
    for (const item of items) {
      const result = await Product.updateOne(
        { _id: item.product, active: true, stock: { $gte: item.qty } },
        { $inc: { stock: -item.qty, sold: item.qty } },
      );
      if (result.modifiedCount !== 1) fail(409, `${item.name} does not have ${item.qty} in stock. Update your cart and try again.`);
      taken.push(item);
    }
  } catch (error) {
    await restock(taken);
    throw error;
  }
}

export async function restock(items) {
  for (const item of items) {
    await Product.updateOne({ _id: item.product }, { $inc: { stock: item.qty, sold: -item.qty } });
  }
}

// Cancels an order once, even if several requests arrive together, and returns its stock.
export async function cancelOrder(orderId, allowedStatuses, note) {
  const before = await Order.findOneAndUpdate(
    { _id: orderId, status: { $in: allowedStatuses } },
    {
      $set: { status: 'cancelled', stockReserved: false },
      $push: { history: { status: 'cancelled', note, at: new Date() } },
      $unset: { expiresAt: 1 },
    },
    { returnDocument: 'before' },
  );
  if (!before) return null;
  if (before.stockReserved) await restock(before.items);
  const paymentStatus = before.paymentStatus === 'paid' ? 'refund_required'
    : before.paymentStatus === 'pending' ? 'not_charged' : before.paymentStatus;
  return Order.findByIdAndUpdate(orderId, { $set: { paymentStatus } }, { returnDocument: 'after' });
}

// Safe to call from both the browser callback and the webhook.
export async function markPaid(order, paymentId) {
  const paid = await Order.findOneAndUpdate(
    { _id: order._id, status: 'awaiting_payment' },
    {
      $set: { status: 'placed', paymentStatus: 'paid', paidAt: new Date(), 'razorpay.paymentId': paymentId },
      $push: { history: { status: 'placed', note: 'Payment received', at: new Date() } },
      $unset: { expiresAt: 1 },
    },
    { returnDocument: 'after' },
  );
  if (paid) {
    const user = await User.findById(paid.user);
    if (user) sendOrderMail(user, paid);
    return paid;
  }
  // Money arrived after the order was cancelled or expired: flag it so the admin refunds it.
  await Order.updateOne(
    { _id: order._id, status: 'cancelled', paymentStatus: { $in: ['pending', 'not_charged'] } },
    {
      $set: { paymentStatus: 'refund_required', 'razorpay.paymentId': paymentId },
      $push: { history: { status: 'cancelled', note: 'Payment arrived after cancellation. Refund needed.', at: new Date() } },
    },
  );
  return Order.findById(order._id);
}

export async function expireUnpaidOrders() {
  const stale = await Order.find({ status: 'awaiting_payment', expiresAt: { $lt: new Date() } }).select('_id');
  for (const { _id } of stale) {
    await cancelOrder(_id, ['awaiting_payment'], 'Payment was not completed in time');
  }
  return stale.length;
}
