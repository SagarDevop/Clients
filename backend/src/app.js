import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { ApiError } from './utils/ApiError.js';
import { verifyCsrf } from './middleware/csrf.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import v1Routes from './routes/v1/index.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());

  const defaultAllowed = ['https://portal.jugarr.in', 'https://www.portal.jugarr.in'];
  const allowedOrigins = Array.from(
    new Set([
      ...defaultAllowed,
      ...env.clientOrigin
        .split(',')
        .map((o) => o.trim().replace(/\/+$/, ''))
        .filter(Boolean),
    ])
  );

  const corsOptions = {
    origin(origin, callback) {
      const normalized = origin ? origin.replace(/\/+$/, '') : origin;
      if (!normalized || allowedOrigins.includes(normalized)) {
        callback(null, true);
      } else {
        callback(new ApiError(403, `Origin ${origin} not allowed by CORS`));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
  };

  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser(env.cookieSecret));

  if (env.nodeEnv !== 'test') {
    const authLimiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 50,
      standardHeaders: true,
      legacyHeaders: false,
      message: { success: false, message: 'Too many authentication attempts, please try again later.' },
    });
    app.use('/api/v1/auth/login', authLimiter);

    const apiLimiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 600,
      standardHeaders: true,
      legacyHeaders: false,
    });
    app.use('/api/v1', apiLimiter);
  }

  app.use(verifyCsrf);

  // Lightweight root health endpoint for external uptime monitors (no DB query, no secrets)
  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/v1', v1Routes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
