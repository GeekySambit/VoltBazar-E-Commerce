import Product from '../models/Product.js';
import Coupon from '../models/Coupon.js';
import Order from '../models/Order.js';
import { config, razorpayEnabled } from '../config.js';
import { fail, int, objectId } from './validate.js';

export function parseItems(items) {
  if (!Array.isArray(items) || items.length === 0) fail(400, 'Your cart is empty.');
  if (items.length > 30) fail(400, 'A single order can hold up to 30 different products.');
  const merged = new Map();
  for (const item of items) {
    const id = objectId(item?.productId, 'Product');
    const qty = int(item?.qty, 'Quantity', { min: 1, max: config.maxQtyPerItem });
    merged.set(id, Math.min(config.maxQtyPerItem, (merged.get(id) || 0) + qty));
  }
  return [...merged].map(([productId, qty]) => ({ productId, qty }));
}

async function evaluateCoupon(code, subtotal, user) {
  const coupon = await Coupon.findOne({ code });
  if (!coupon || !coupon.active) return { error: 'This coupon code is not valid.' };
  if (coupon.expiresAt && coupon.expiresAt < new Date()) return { error: 'This coupon has expired.' };
  if (subtotal < coupon.minOrder) {
    return { error: `Add items worth ₹${(coupon.minOrder - subtotal).toLocaleString('en-IN')} more to use ${code}.` };
  }
  if (coupon.oncePerUser && user) {
    const used = await Order.exists({ user: user._id, couponCode: code, status: { $ne: 'cancelled' } });
    if (used) return { error: `You have already used ${code}.` };
  }
  let discount = coupon.type === 'percent' ? Math.floor((subtotal * coupon.value) / 100) : coupon.value;
  if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
  return { discount: Math.min(discount, subtotal - 1) };
}

// The only place totals are worked out. Prices always come from the database, never from the browser.
export async function buildQuote(rawItems, rawCoupon, user) {
  const wanted = parseItems(rawItems);
  const products = await Product.find({ _id: { $in: wanted.map((w) => w.productId) }, active: true });
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const items = [];
  const unavailable = [];
  for (const { productId, qty } of wanted) {
    const p = byId.get(productId);
    if (!p) {
      unavailable.push(productId);
      continue;
    }
    items.push({
      product: p._id, name: p.name, slug: p.slug, brand: p.brand, price: p.price, mrp: p.mrp, qty,
      image: p.images[0] || '', art: p.art, stock: p.stock,
    });
  }

  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const mrpTotal = items.reduce((sum, i) => sum + i.mrp * i.qty, 0);
  const couponCode = typeof rawCoupon === 'string' ? rawCoupon.trim().toUpperCase().slice(0, 30) : '';
  let discount = 0;
  let couponError = '';
  if (couponCode && items.length) {
    const result = await evaluateCoupon(couponCode, subtotal, user);
    discount = result.discount || 0;
    couponError = result.error || '';
  }
  const shippingFee = !items.length || subtotal >= config.shipping.freeAbove ? 0 : config.shipping.fee;
  const total = subtotal - discount + shippingFee;
  const gstIncluded = Math.round((total * config.gstRate) / (100 + config.gstRate));
  const codAllowed = !config.codLimit || total <= config.codLimit;

  return {
    items, unavailable, subtotal, mrpTotal, discount, shippingFee, total, gstIncluded,
    couponCode: couponCode && !couponError ? couponCode : '',
    couponError,
    paymentMethods: { cod: codAllowed, razorpay: razorpayEnabled() },
  };
}
