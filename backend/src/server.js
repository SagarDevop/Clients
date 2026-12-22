import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { createApp } from './app.js';
import { startMonthlySubscriptionScheduler } from './services/schedulerService.js';

async function startServer() {
  try {
    await connectDatabase();
    console.log('[DB] Connected to MongoDB');

    const app = createApp();
    startMonthlySubscriptionScheduler();

    app.listen(env.port, () => {
      console.log(`[Server] Client Portal API running on port ${env.port} (${env.nodeEnv})`);
    });
  } catch (err) {
    console.error('[Server] Startup failed:', err);
    process.exit(1);
  }
}

startServer();
