import http from 'http';
import express from 'express';
import cors from 'cors';
import env, { isOriginAllowed } from './config/env.js';
import connectDB from './config/db.js';
import errorHandler from './middleware/errorHandler.js';
import { initSocket, emitSocket } from './socket/index.js';

// Route imports
import authRoutes from './routes/auth.routes.js';
import householdRoutes from './routes/household.routes.js';
import expenseRoutes from './routes/expense.routes.js';
import choreRoutes from './routes/chore.routes.js';
import billRoutes from './routes/bill.routes.js';
import shoppingRoutes from './routes/shopping.routes.js';
import activityRoutes from './routes/activity.routes.js';
import announcementRoutes from './routes/announcement.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import settlementRoutes from './routes/settlement.routes.js';

const app = express();
const server = http.createServer(app);

// ─── Middleware ───────────────────────────────────────
app.use(cors({
  origin: (origin, callback) => {
    if (isOriginAllowed(origin)) {
      callback(null, true);
    } else {
      callback(null, false);
    }
  },
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Attach emitSocket to every request for use in controllers/services
app.use((req, _res, next) => {
  req.emitSocket = emitSocket;
  next();
});

// ─── API Routes ──────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/households', householdRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/settlements', settlementRoutes);
app.use('/api/chores', choreRoutes);
app.use('/api/bills', billRoutes);
app.use('/api/shopping', shoppingRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/notifications', notificationRoutes);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 404 fallback
app.use((_req, res) => {
  res.status(404).json({ success: false, error: { message: 'Route not found' } });
});

// Centralized error handler
app.use(errorHandler);

// ─── Start ───────────────────────────────────────────
async function start() {
  await connectDB();
  initSocket(server);

  server.listen(env.PORT, '0.0.0.0', () => {
    console.log(`\n  🏠 Dwellio Backend running on http://localhost:${env.PORT}`);
    console.log(`  📡 Socket.IO ready`);
    console.log(`  🌍 CORS origins: ${env.CLIENT_URLS.join(', ')}`);
    console.log(`  📦 Environment: ${env.NODE_ENV}\n`);
  });
}

start().catch((err) => {
  console.error('[Dwellio] Failed to start:', err);
  process.exit(1);
});
