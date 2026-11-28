import mongoose from 'mongoose';
import { config, razorpayEnabled } from './config.js';
import { connectDatabase } from './db.js';
import { createApp } from './app.js';
import { ensureAdmin, seedIfEmpty } from './seed/seed.js';
import { expireUnpaidOrders } from './utils/orders.js';

async function main() {
  const app = createApp();
  await connectDatabase();
  console.log('Connected to MongoDB.');
  if (config.seedOnStart) await seedIfEmpty();
  await ensureAdmin();

  const server = app.listen(config.port, () => {
    console.log(`${config.store.name} is running on port ${config.port}.`);
    if (!razorpayEnabled()) console.log('Online payments are off (no Razorpay keys). Cash on delivery is available.');
  });

  const sweep = () => expireUnpaidOrders().catch((e) => console.error('Could not expire unpaid orders:', e.message));
  sweep();
  const timer = setInterval(sweep, 5 * 60 * 1000);

  const stop = () => {
    clearInterval(timer);
    server.close(() => mongoose.disconnect().finally(() => process.exit(0)));
    setTimeout(() => process.exit(0), 8000).unref();
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

main().catch((error) => {
  console.error('Startup failed:', error.message);
  process.exit(1);
});
