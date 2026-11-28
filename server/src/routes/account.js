import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Product from '../models/Product.js';
import { requireAuth, startSession } from '../middleware/auth.js';
import { authLimiter } from '../middleware/security.js';
import { parseAddress } from '../utils/address.js';
import { fail, str, password, phone, objectId } from '../utils/validate.js';

const router = Router();
router.use(requireAuth);

router.put('/profile', async (req, res) => {
  req.user.name = str(req.body.name, 'Name', { min: 2, max: 80 });
  req.user.phone = phone(req.body.phone, { optional: true });
  await req.user.save();
  res.json({ user: req.user.toSafeJSON() });
});

router.put('/password', authLimiter, async (req, res) => {
  const next = password(req.body.newPassword);
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!(await bcrypt.compare(String(req.body.currentPassword || ''), user.passwordHash))) {
    fail(400, 'Your current password is incorrect.');
  }
  user.passwordHash = await bcrypt.hash(next, 12);
  user.tokenVersion += 1;
  await user.save();
  startSession(req, res, user);
  res.json({ message: 'Password changed. Other devices have been logged out.' });
});

router.post('/addresses', async (req, res) => {
  if (req.user.addresses.length >= 8) fail(400, 'You can save up to 8 addresses. Delete one first.');
  req.user.addresses.push(parseAddress(req.body));
  await req.user.save();
  res.status(201).json({ user: req.user.toSafeJSON() });
});

router.put('/addresses/:id', async (req, res) => {
  const address = req.user.addresses.id(objectId(req.params.id, 'Address'));
  if (!address) fail(404, 'Address not found.');
  address.set(parseAddress(req.body));
  await req.user.save();
  res.json({ user: req.user.toSafeJSON() });
});

router.delete('/addresses/:id', async (req, res) => {
  req.user.addresses.pull({ _id: objectId(req.params.id, 'Address') });
  await req.user.save();
  res.json({ user: req.user.toSafeJSON() });
});

router.get('/wishlist', async (req, res) => {
  const items = await Product.find({ _id: { $in: req.user.wishlist }, active: true });
  res.json({ items });
});

router.put('/wishlist/:productId', async (req, res) => {
  const id = objectId(req.params.productId, 'Product');
  if (!(await Product.exists({ _id: id }))) fail(404, 'Product not found.');
  await User.updateOne({ _id: req.user._id }, { $addToSet: { wishlist: id } });
  const user = await User.findById(req.user._id);
  res.json({ user: user.toSafeJSON() });
});

router.delete('/wishlist/:productId', async (req, res) => {
  const id = objectId(req.params.productId, 'Product');
  await User.updateOne({ _id: req.user._id }, { $pull: { wishlist: id } });
  const user = await User.findById(req.user._id);
  res.json({ user: user.toSafeJSON() });
});

export default router;
