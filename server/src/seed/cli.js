import mongoose from 'mongoose';
import { connectDatabase } from '../db.js';
import { seedProducts, seedCoupons, ensureAdmin } from './seed.js';
import Product from '../models/Product.js';
import Review from '../models/Review.js';

const reset = process.argv.includes('--reset-catalogue');
await connectDatabase();
if (reset) {
  await Promise.all([Product.deleteMany({}), Review.deleteMany({})]);
  console.log('Removed all products and reviews.');
}
console.log(`Added ${await seedProducts()} products.`);
await seedCoupons();
await ensureAdmin();
await mongoose.disconnect();
