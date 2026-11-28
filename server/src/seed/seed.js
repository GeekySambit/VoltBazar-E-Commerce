import bcrypt from 'bcryptjs';
import Product from '../models/Product.js';
import Coupon from '../models/Coupon.js';
import User from '../models/User.js';
import { config } from '../config.js';
import { slugify } from '../utils/slug.js';
import { catalogue } from './catalogue.js';

export async function seedProducts() {
  const operations = catalogue.map((product) => {
    const slug = slugify(product.name);
    const discount = Math.round(((product.mrp - product.price) / product.mrp) * 100);
    // $setOnInsert adds missing products without overwriting your edits.
    return { updateOne: { filter: { slug }, update: { $setOnInsert: { ...product, slug, discount } }, upsert: true } };
  });
  const result = await Product.bulkWrite(operations);
  return result.upsertedCount;
}

export async function seedCoupons() {
  const coupons = [
    { code: 'WELCOME10', description: '10% off your first order above ₹999, up to ₹1,000', type: 'percent', value: 10, minOrder: 999, maxDiscount: 1000, oncePerUser: true },
    { code: 'BIG2000', description: '₹2,000 off orders above ₹50,000', type: 'flat', value: 2000, minOrder: 50000, oncePerUser: true },
  ];
  for (const coupon of coupons) {
    await Coupon.updateOne({ code: coupon.code }, { $setOnInsert: coupon }, { upsert: true });
  }
}

export async function seedIfEmpty() {
  if (await Product.exists({})) return;
  const added = await seedProducts();
  await seedCoupons();
  console.log(`Empty database: added ${added} products and starter coupons.`);
}

// Creates the first admin from ADMIN_EMAIL and ADMIN_PASSWORD. There is no built-in default password.
export async function ensureAdmin() {
  const { email, password, name } = config.admin;
  if (!email || !password) {
    if (!(await User.exists({ role: 'admin' }))) console.warn('No admin account yet. Set ADMIN_EMAIL and ADMIN_PASSWORD, then restart.');
    return;
  }
  if (await User.exists({ role: 'admin' })) return;
  if (password.length < 8) {
    console.warn('ADMIN_PASSWORD must be at least 8 characters. Admin was not created.');
    return;
  }
  // An existing customer account is never promoted automatically: someone else may have registered it.
  if (await User.exists({ email })) {
    console.warn(`A customer account already uses ${email}. Admin was not created. Use a different ADMIN_EMAIL.`);
    return;
  }
  await User.create({ name, email, role: 'admin', passwordHash: await bcrypt.hash(password, 12) });
  console.log(`Admin account created for ${email}.`);
}
