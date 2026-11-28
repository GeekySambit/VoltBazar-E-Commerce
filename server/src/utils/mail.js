import nodemailer from 'nodemailer';
import { config, mailEnabled } from '../config.js';

let transport;

// Email is optional. A failure here is logged and never blocks an order or a login.
export async function sendMail({ to, subject, text }) {
  if (!mailEnabled()) return false;
  try {
    transport ||= nodemailer.createTransport(config.mail.smtpUrl);
    await transport.sendMail({ from: config.mail.from, to, subject, text });
    return true;
  } catch (error) {
    console.error('Email could not be sent:', error.message);
    return false;
  }
}

const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

export function sendOrderMail(user, order) {
  const lines = order.items.map((i) => `${i.qty} x ${i.name}: ${rupees(i.price * i.qty)}`).join('\n');
  return sendMail({
    to: user.email,
    subject: `${config.store.name} order ${order.orderNumber} confirmed`,
    text: `Hi ${user.name},\n\nWe have received your order ${order.orderNumber}.\n\n${lines}\n\nTotal: ${rupees(order.total)} (${order.paymentMethod === 'cod' ? 'pay on delivery' : 'paid online'})\n\nTrack it here: ${config.appUrl}/orders/${order._id}\n\n${config.store.name}`,
  });
}
