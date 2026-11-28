import mongoose from 'mongoose';
import { config } from './config.js';

mongoose.set('strictQuery', true);

export async function connectDatabase(uri = config.mongoUri) {
  if (!uri) throw new Error('MONGODB_URI is not set. Add your MongoDB connection string to the environment.');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}
