import express from 'express';
import cors from 'cors';
import { isOriginAllowed } from './config/env.js';
import errorHandler from './middleware/errorHandler.js';
import { emitSocket } from './socket/index.js';

import authRoutes from './routes/auth.routes.js';
import householdRoutes from './routes/household.routes.js';
import expenseRoutes from './routes/expense.routes.js';
import recurringExpenseRoutes from './routes/recurringExpense.routes.js';
import choreRoutes from './routes/chore.routes.js';
import billRoutes from './routes/bill.routes.js';
import shoppingRoutes from './routes/shopping.routes.js';
import activityRoutes from './routes/activity.routes.js';
import announcementRoutes from './routes/announcement.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import settlementRoutes from './routes/settlement.routes.js';
import mealRoutes from './routes/meal.routes.js';
import awayRoutes from './routes/away.routes.js';
import rentRoutes from './routes/rent.routes.js';
import pollRoutes from './routes/poll.routes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(
    cors({
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '4mb' }));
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
  app.use('/api/recurring-expenses', recurringExpenseRoutes);
  app.use('/api/settlements', settlementRoutes);
  app.use('/api/chores', choreRoutes);
  app.use('/api/bills', billRoutes);
  app.use('/api/shopping', shoppingRoutes);
  app.use('/api/activity', activityRoutes);
  app.use('/api/announcements', announcementRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/meals', mealRoutes);
  app.use('/api/away', awayRoutes);
  app.use('/api/rent', rentRoutes);
  app.use('/api/polls', pollRoutes);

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

  return app;
}

export default createApp;
