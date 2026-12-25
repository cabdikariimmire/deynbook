import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { csrfProtection } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import customerRoutes from './routes/customerRoutes.js';
import debtRoutes from './routes/debtRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';
import reversalRoutes from './routes/reversalRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import reminderRoutes from './routes/reminderRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import activityLogRoutes from './routes/activityLogRoutes.js';
import superadminRoutes from './routes/superadminRoutes.js';
import productRoutes from './routes/productRoutes.js';
import storedGoodRoutes from './routes/storedGoodRoutes.js';
import expenseRoutes from './routes/expenseRoutes.js';
import siteContentRoutes from './routes/siteContentRoutes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (env.CLIENT_URLS.includes(origin)) return cb(null, true);
        return cb(null, false);
      },
      credentials: true,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  const apiLimiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX_REQUESTS,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: { code: 'RATE_LIMITED', message: 'Too many requests. Please slow down.' },
    },
  });

  app.get('/api/v1/health', (_req, res) => {
    res.json({
      success: true,
      data: { status: 'ok', service: 'DeynBook API', version: '1.0.0' },
    });
  });

  app.use('/api/v1', apiLimiter);
  app.use('/api/v1', csrfProtection);

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/users', userRoutes);
  app.use('/api/v1/customers', customerRoutes);
  app.use('/api/v1/debts', debtRoutes);
  app.use('/api/v1/payments', paymentRoutes);
  app.use('/api/v1/transactions', transactionRoutes);
  app.use('/api/v1/reversals', reversalRoutes);
  app.use('/api/v1/dashboard', dashboardRoutes);
  app.use('/api/v1/reports', reportRoutes);
  app.use('/api/v1/reminders', reminderRoutes);
  app.use('/api/v1/notifications', notificationRoutes);
  app.use('/api/v1/settings', settingsRoutes);
  app.use('/api/v1/activity-logs', activityLogRoutes);
  app.use('/api/v1/superadmin', superadminRoutes);
  app.use('/api/v1/products', productRoutes);
  app.use('/api/v1/stored-goods', storedGoodRoutes);
  app.use('/api/v1/expenses', expenseRoutes);
  app.use('/api/v1/site-content', siteContentRoutes);

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
