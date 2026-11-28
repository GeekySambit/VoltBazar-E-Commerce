import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { startSession, endSession } from '../middleware/auth.js';
import { authLimiter } from '../middleware/security.js';
import { config, mailEnabled } from '../config.js';
import { sendMail } from '../utils/mail.js';
import { fail, str, email, password, phone } from '../utils/validate.js';

const router = Router();
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);
const sha = (value) => crypto.createHash('sha256').update(value).digest('hex');

router.post('/register', authLimiter, async (req, res) => {
  const data = {
    name: str(req.body.name, 'Name', { min: 2, max: 80 }),
    email: email(req.body.email),
    phone: phone(req.body.phone, { optional: true }),
  };
  const plain = password(req.body.password);
  if (await User.exists({ email: data.email })) fail(409, 'An account with this email already exists. Log in instead.');
  const user = await User.create({ ...data, passwordHash: await bcrypt.hash(plain, 12) });
  startSession(req, res, user);
  res.status(201).json({ user: user.toSafeJSON() });
});

router.post('/login', authLimiter, async (req, res) => {
  const address = email(req.body.email);
  const plain = typeof req.body.password === 'string' ? req.body.password : '';
  const user = await User.findOne({ email: address }).select('+passwordHash');
  // Compare even when the account is missing so response time does not reveal which emails exist.
  const ok = await bcrypt.compare(plain, user?.passwordHash || DUMMY_HASH);
  if (!user || !ok) fail(401, 'Email or password is incorrect.');
  startSession(req, res, user);
  res.json({ user: user.toSafeJSON() });
});

router.post('/logout', (req, res) => {
  endSession(req, res);
  res.json({ ok: true });
});

router.get('/me', (req, res) => {
  res.json({ user: req.user ? req.user.toSafeJSON() : null });
});

router.post('/forgot-password', authLimiter, async (req, res) => {
  const address = email(req.body.email);
  if (!mailEnabled()) fail(503, `Password reset by email is not set up yet. Contact ${config.store.email}.`);
  const user = await User.findOne({ email: address });
  if (user) {
    const token = crypto.randomBytes(32).toString('hex');
    user.resetTokenHash = sha(token);
    user.resetExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();
    // Not awaited, so the response takes the same time whether or not the account exists.
    sendMail({
      to: user.email,
      subject: `Reset your ${config.store.name} password`,
      text: `Open this link within one hour to choose a new password:\n${config.appUrl}/reset-password/${token}\n\nIf you did not ask for this, ignore this email.`,
    });
  }
  res.json({ message: 'If an account exists for that email, a reset link is on its way.' });
});

router.post('/reset-password', authLimiter, async (req, res) => {
  const token = str(req.body.token, 'Reset token', { max: 100 });
  const plain = password(req.body.password);
  const user = await User.findOne({ resetTokenHash: sha(token), resetExpires: { $gt: new Date() } });
  if (!user) fail(400, 'This reset link is invalid or has expired. Request a new one.');
  user.passwordHash = await bcrypt.hash(plain, 12);
  user.resetTokenHash = undefined;
  user.resetExpires = undefined;
  user.tokenVersion += 1;
  await user.save();
  startSession(req, res, user);
  res.json({ user: user.toSafeJSON() });
});

export default router;
