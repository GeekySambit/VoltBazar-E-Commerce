import { Router } from 'express';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Review from '../models/Review.js';
import Order from '../models/Order.js';
import { requireAuth } from '../middleware/auth.js';
import { CATEGORY_SLUGS, CATEGORIES } from '../constants.js';
import { fail, str, int, objectId, escapeRegex } from '../utils/validate.js';

const router = Router();

const SORTS = {
  popular: { featured: -1, sold: -1, _id: 1 },
  newest: { createdAt: -1, _id: 1 },
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: 1 },
  rating: { rating: -1, numReviews: -1, _id: 1 },
  discount: { discount: -1, _id: 1 },
};

const text = (value) => (typeof value === 'string' ? value.trim() : '');

function searchFilter(query) {
  const words = text(query).slice(0, 80).split(/\s+/).filter(Boolean).slice(0, 6);
  return words.map((word) => {
    const re = new RegExp(escapeRegex(word), 'i');
    const categories = CATEGORIES.filter((c) => re.test(c.label)).map((c) => c.slug);
    return { $or: [{ name: re }, { brand: re }, { category: { $in: categories } }] };
  });
}

router.get('/', async (req, res) => {
  const q = req.query;
  const base = { active: true };
  const and = searchFilter(q.q);
  if (and.length) base.$and = and;
  if (CATEGORY_SLUGS.includes(q.category)) base.category = q.category;

  const filter = { ...base };
  const brands = text(q.brand).split(',').filter(Boolean).slice(0, 20);
  if (brands.length) filter.brand = { $in: brands };
  const min = Number(q.min);
  const max = Number(q.max);
  if (min > 0 || max > 0) {
    filter.price = {};
    if (min > 0) filter.price.$gte = min;
    if (max > 0) filter.price.$lte = max;
  }
  if (Number(q.rating) > 0) filter.rating = { $gte: Number(q.rating) };
  if (q.inStock === '1') filter.stock = { $gt: 0 };
  if (q.deals === '1') filter.discount = { $gte: 10 };
  if (q.featured === '1') filter.featured = true;

  const page = Math.max(1, Math.min(500, parseInt(q.page, 10) || 1));
  const limit = Math.max(1, Math.min(48, parseInt(q.limit, 10) || 12));
  const sort = Object.hasOwn(SORTS, q.sort) ? SORTS[q.sort] : SORTS.popular;

  const [items, total, brandList] = await Promise.all([
    Product.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).select('-description -specs'),
    Product.countDocuments(filter),
    Product.distinct('brand', base),
  ]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)), brands: brandList.sort() });
});

router.get('/:slug', async (req, res) => {
  const product = await Product.findOne({ slug: String(req.params.slug), active: true });
  if (!product) fail(404, 'Product not found.');
  const [related, reviews] = await Promise.all([
    Product.find({ category: product.category, active: true, _id: { $ne: product._id } }).sort(SORTS.popular).limit(4).select('-description -specs'),
    Review.find({ product: product._id }).sort({ createdAt: -1 }).limit(50),
  ]);
  res.json({ product, related, reviews });
});

export async function refreshRating(productId) {
  const [stats] = await Review.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(String(productId)) } },
    { $group: { _id: '$product', rating: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Product.updateOne(
    { _id: productId },
    { rating: stats ? Math.round(stats.rating * 10) / 10 : 0, numReviews: stats?.count || 0 },
  );
}

// Creates the review, or replaces the one this customer already wrote.
router.post('/:id/reviews', requireAuth, async (req, res) => {
  const id = objectId(req.params.id, 'Product');
  if (!(await Product.exists({ _id: id, active: true }))) fail(404, 'Product not found.');
  const data = {
    rating: int(req.body.rating, 'Rating', { min: 1, max: 5 }),
    title: str(req.body.title, 'Title', { optional: true, max: 100 }),
    comment: str(req.body.comment, 'Review', { min: 5, max: 1500 }),
    name: req.user.name,
    verified: Boolean(await Order.exists({ user: req.user._id, status: 'delivered', 'items.product': id })),
  };
  await Review.findOneAndUpdate({ product: id, user: req.user._id }, data, { upsert: true, runValidators: true });
  await refreshRating(id);
  res.status(201).json({ message: 'Review saved.' });
});

router.delete('/:id/reviews/:reviewId', requireAuth, async (req, res) => {
  const id = objectId(req.params.id, 'Product');
  const filter = { _id: objectId(req.params.reviewId, 'Review'), product: id };
  if (req.user.role !== 'admin') filter.user = req.user._id;
  const removed = await Review.findOneAndDelete(filter);
  if (!removed) fail(404, 'Review not found.');
  await refreshRating(id);
  res.json({ message: 'Review deleted.' });
});

export default router;
