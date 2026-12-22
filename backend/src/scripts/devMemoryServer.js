import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { createApp } from '../app.js';
import { User } from '../models/User.js';
import { Package } from '../models/Package.js';
import { startMonthlySubscriptionScheduler } from '../services/schedulerService.js';

async function startDevMemoryServer() {
  console.log('[Dev] Starting in-memory MongoDB...');
  const mongod = await MongoMemoryServer.create({
    instance: { launchTimeout: 60000 },
  });

  const uri = mongod.getUri();
  await connectDatabase(uri);
  console.log('[Dev] Connected to in-memory MongoDB');

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@agency.com').toLowerCase().trim();
  const adminPassword = process.env.ADMIN_PASSWORD || 'ChangeMeStrong123!';

  await User.create({
    email: adminEmail,
    password: adminPassword,
    role: 'admin',
    isActive: true,
  });

  // Seed one default package template for quick testing in local dev
  await Package.create({
    name: 'Social Media Growth Package',
    description: 'Standard monthly social media delivery package',
    deliverables: {
      reels: 12,
      staticPosts: 10,
      carousels: 2,
      stories: 30,
      other: 1,
    },
    isActive: true,
  });

  const app = createApp();
  startMonthlySubscriptionScheduler();

  app.listen(env.port, () => {
    console.log(`[Dev] Backend API running on http://localhost:${env.port}/api/v1`);
    console.log(`[Dev] Admin Login -> Email: ${adminEmail} | Password: ${adminPassword}`);
  });
}

startDevMemoryServer().catch((err) => {
  console.error('[Dev] Failed to start:', err);
  process.exit(1);
});
