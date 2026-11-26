import mongoose from 'mongoose';
import env from './env.js';

export default async function connectDB() {
  try {
    const conn = await mongoose.connect(env.MONGODB_URI);
    console.log(`[Dwellio DB] Connected to MongoDB: ${conn.connection.host}/${conn.connection.name}`);

    mongoose.connection.on('error', (err) => {
      console.error('[Dwellio DB] Connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('[Dwellio DB] Disconnected from MongoDB');
    });

    return conn;
  } catch (err) {
    console.error('[Dwellio DB] Failed to connect:', err.message);
    process.exit(1);
  }
}
