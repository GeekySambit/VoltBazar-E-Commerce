import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(here, '../..');
dotenv.config({ path: path.join(ROOT_DIR, '.env'), quiet: true });

const env = process.env;
const isProd = env.NODE_ENV === 'production';
const num = (value, fallback) => (value === undefined || value === '' || Number.isNaN(Number(value)) ? fallback : Number(value));

let jwtSecret = env.JWT_SECRET;
if (!jwtSecret || jwtSecret.length < 32) {
  if (isProd) {
    console.error('JWT_SECRET must be set to a random string of at least 32 characters in production.');
    process.exit(1);
  }
  jwtSecret = crypto.randomBytes(32).toString('hex');
  console.warn('JWT_SECRET is not set. Using a temporary key, so logins reset when the server restarts.');
}

export const config = {
  isProd,
  port: num(env.PORT, 5000),
  mongoUri: env.MONGODB_URI || (isProd ? '' : 'mongodb://127.0.0.1:27017/voltbazaar'),
  jwtSecret,
  appUrl: (env.APP_URL || env.RENDER_EXTERNAL_URL || 'http://localhost:5173').replace(/\/$/, ''),
  seedOnStart: env.SEED_ON_START !== 'false',
  admin: {
    name: env.ADMIN_NAME || 'Store Admin',
    email: (env.ADMIN_EMAIL || '').trim().toLowerCase(),
    password: env.ADMIN_PASSWORD || '',
  },
  store: {
    name: env.STORE_NAME || 'VoltBazaar',
    email: env.STORE_EMAIL || 'support@example.com',
    phone: env.STORE_PHONE || '+91 00000 00000',
    address: env.STORE_ADDRESS || 'Add your business address in the STORE_ADDRESS setting',
    gstin: env.STORE_GSTIN || '',
  },
  shipping: {
    freeAbove: num(env.FREE_SHIPPING_ABOVE, 999),
    fee: num(env.SHIPPING_FEE, 79),
  },
  codLimit: num(env.COD_LIMIT, 0), // 0 means no limit
  gstRate: num(env.GST_RATE, 18),
  maxQtyPerItem: 5,
  paymentWindowMinutes: 30,
  razorpay: {
    keyId: env.RAZORPAY_KEY_ID || '',
    keySecret: env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: env.RAZORPAY_WEBHOOK_SECRET || '',
    apiUrl: env.RAZORPAY_API_URL || 'https://api.razorpay.com/v1',
  },
  mail: {
    smtpUrl: env.SMTP_URL || '',
    from: env.MAIL_FROM || 'VoltBazaar <no-reply@example.com>',
  },
};

export const razorpayEnabled = () => Boolean(config.razorpay.keyId && config.razorpay.keySecret);
export const mailEnabled = () => Boolean(config.mail.smtpUrl);
