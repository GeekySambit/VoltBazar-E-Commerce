import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import mongoose from 'mongoose';
import multer from 'multer';
import { config, ROOT_DIR, razorpayEnabled, mailEnabled } from './config.js';
import { CATEGORIES, STATES, ART_TYPES } from './constants.js';
import { loadUser } from './middleware/auth.js';
import { sameOrigin, apiLimiter } from './middleware/security.js';
import Coupon from './models/Coupon.js';
import Image from './models/Image.js';
import authRoutes from './routes/auth.js';
import accountRoutes from './routes/account.js';
import productRoutes from './routes/products.js';
import orderRoutes, { cartRouter } from './routes/orders.js';
import adminRoutes from './routes/admin.js';
import webhookRoutes from './routes/webhook.js';
import { objectId } from './utils/validate.js';

export function createApp() {
  const app = express();
  if (config.isProd) app.set('trust proxy', Number(process.env.TRUST_PROXY ?? 1));
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", 'https://checkout.razorpay.com'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'", 'https://api.razorpay.com', 'https://lumberjack.razorpay.com'],
          frameSrc: ['https://api.razorpay.com', 'https://checkout.razorpay.com'],
          upgradeInsecureRequests: null,
        },
      },
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );
  app.use(compression());
  if (process.env.NODE_ENV !== 'test') app.use(morgan(config.isProd ? 'tiny' : 'dev', { skip: (req) => req.path === '/api/health' || req.path.includes('reset') }));

  app.use('/api/payments', webhookRoutes);
  app.use('/api', apiLimiter);
  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());
  app.use((req, _res, next) => {
    req.body ??= {};
    next();
  });
  app.use('/api', sameOrigin);

  app.get('/api/health', (_req, res) => {
    const up = mongoose.connection.readyState === 1;
    res.status(up ? 200 : 503).json({ status: up ? 'ok' : 'database unavailable' });
  });

  app.get('/api/images/:id', async (req, res) => {
    const image = await Image.findById(objectId(req.params.id, 'Image'));
    if (!image) return res.status(404).json({ message: 'Image not found.' });
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    return res.type(image.contentType).send(image.data);
  });

  app.use('/api', loadUser);

  app.get('/api/config', async (_req, res) => {
    const coupons = await Coupon.find({ active: true, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] })
      .select('code description -_id').limit(4);
    res.json({
      store: config.store,
      shipping: config.shipping,
      codLimit: config.codLimit,
      gstRate: config.gstRate,
      maxQtyPerItem: config.maxQtyPerItem,
      onlinePayments: razorpayEnabled(),
      passwordReset: mailEnabled(),
      categories: CATEGORIES,
      artTypes: ART_TYPES,
      states: STATES,
      coupons,
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/account', accountRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/cart', cartRouter);
  app.use('/api/orders', orderRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api', (_req, res) => res.status(404).json({ message: 'This address does not exist.' }));

  // In production this one server also delivers the built React app.
  const dist = path.join(ROOT_DIR, 'client', 'dist');
  if (fs.existsSync(path.join(dist, 'index.html'))) {
    app.use('/assets', express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
    app.use(express.static(dist, { index: false }));
    app.get('/{*path}', (_req, res) => {
      res.set('Cache-Control', 'no-cache');
      res.sendFile('index.html', { root: dist });
    });
  }

  app.use((error, _req, res, _next) => {
    let status = error.status || error.statusCode || 500;
    let message = error.message;
    if (error instanceof multer.MulterError) {
      status = 400;
      message = 'Upload a JPG, PNG or WebP image up to 2 MB.';
    } else if (error.name === 'ValidationError') {
      status = 400;
      message = Object.values(error.errors)[0]?.message || 'Check the details and try again.';
    } else if (error.name === 'CastError') {
      status = 400;
      message = 'Check the details and try again.';
    } else if (error.code === 11000) {
      status = 409;
      message = `That ${Object.keys(error.keyPattern || {})[0] || 'value'} is already in use.`;
    } else if (error.type === 'entity.parse.failed') {
      message = 'The request could not be read.';
    } else if (status === 404 && !error.constructor.name.includes('HttpError')) {
      message = 'File not found.';
    }
    if (status >= 500 && !error.constructor.name.includes('HttpError')) {
      console.error(error);
      message = 'Something went wrong on our side. Try again in a moment.';
    }
    res.status(status).json({ message });
  });

  return app;
}
