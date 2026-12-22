import { connectDatabase } from '../config/db.js';
import { User } from '../models/User.js';
import { Client } from '../models/Client.js';
import { Package } from '../models/Package.js';
import { MonthlySubscription } from '../models/MonthlySubscription.js';
import { Deliverable } from '../models/Deliverable.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { Feedback } from '../models/Feedback.js';
import mongoose from 'mongoose';

async function resetDatabase() {
  await connectDatabase();

  const [delivRes, subRes, clientRes, pkgRes, logRes, fbRes, userRes] = await Promise.all([
    Deliverable.deleteMany({}),
    MonthlySubscription.deleteMany({}),
    Client.deleteMany({}),
    Package.deleteMany({}),
    ActivityLog.deleteMany({}),
    Feedback.deleteMany({}),
    User.deleteMany({ role: { $ne: 'admin' } }),
  ]);

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@agency.com').toLowerCase().trim();
  const adminPassword = process.env.ADMIN_PASSWORD || 'ChangeMeStrong123!';

  let admin = await User.findOne({ role: 'admin' });
  if (!admin) {
    admin = await User.create({
      email: adminEmail,
      password: adminPassword,
      role: 'admin',
      isActive: true,
    });
  }

  console.log('Database cleaned successfully:');
  console.log(`- Deliverables deleted: ${delivRes.deletedCount}`);
  console.log(`- Subscriptions deleted: ${subRes.deletedCount}`);
  console.log(`- Clients deleted: ${clientRes.deletedCount}`);
  console.log(`- Packages deleted: ${pkgRes.deletedCount}`);
  console.log(`- ActivityLogs deleted: ${logRes.deletedCount}`);
  console.log(`- Feedbacks deleted: ${fbRes.deletedCount}`);
  console.log(`- Non-admin Users deleted: ${userRes.deletedCount}`);
  console.log(`- Preserved Admin: ${admin.email}`);

  await mongoose.disconnect();
  process.exit(0);
}

resetDatabase().catch((err) => {
  console.error('Reset failed:', err);
  process.exit(1);
});
