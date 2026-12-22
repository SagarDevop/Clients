import http from 'http';
import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { createApp } from './app.js';
import { startMonthlySubscriptionScheduler } from './services/schedulerService.js';
import { initWebSocketServer } from './services/wsService.js';

async function startServer() {
  try {
    await connectDatabase();
    console.log('[DB] Connected to MongoDB');

    const app = createApp();
    const httpServer = http.createServer(app);
    initWebSocketServer(httpServer);
    startMonthlySubscriptionScheduler();

    httpServer.listen(env.port, () => {
      console.log(`[Server] Client Portal API + WS running on port ${env.port} (${env.nodeEnv})`);
    });
  } catch (err) {
    console.error('[Server] Startup failed:', err);
    process.exit(1);
  }
}

startServer();
