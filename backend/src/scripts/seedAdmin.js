import { connectDatabase } from '../config/db.js';
import { User } from '../models/User.js';

async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || 'admin@agency.com').toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || 'ChangeMeStrong123!';

  await connectDatabase();

  const existing = await User.findOne({ email });
  if (existing) {
    console.log(`Admin user already exists: ${email}`);
    process.exit(0);
  }

  await User.create({
    email,
    password,
    role: 'admin',
    isActive: true,
  });

  console.log(`Created admin user: ${email}`);
  process.exit(0);
}

seedAdmin().catch((err) => {
  console.error('Failed to seed admin:', err);
  process.exit(1);
});
