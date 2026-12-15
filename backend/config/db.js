import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

// In-Memory Fallback Store if local MongoDB is not running
export const memoryStore = {
  users: new Map(),
  materials: new Map(),
  studySets: new Map(),
  courses: new Map(),
  calendarEvents: new Map(),
  arcadeScores: [],
  activities: [],
  supportTickets: [],
  payments: new Map(),
  idCounter: 1000
};

export function isDbReady() {
  return mongoose.connection.readyState === 1;
}

// Pre-seed demo users so login always succeeds
async function seedDefaultUsers() {
  const defaultHash = await bcrypt.hash('password123', 8);
  const demoUsers = [
    {
      id: 'demo_101',
      _id: 'demo_101',
      name: 'Alex Student',
      email: 'student@ontrack.study',
      passwordHash: defaultHash,
      role: 'student',
      plan: 'free',
      billingCycle: 'yearly',
      googleCalendarSynced: true,
      googleId: 'g_alex_default',
      createdAt: new Date()
    },
    {
      id: 'demo_102',
      _id: 'demo_102',
      name: 'Demo Learner',
      email: 'demo@ontrack.study',
      passwordHash: defaultHash,
      role: 'student',
      plan: 'free',
      billingCycle: 'yearly',
      googleCalendarSynced: false,
      createdAt: new Date()
    },
    {
      id: 'demo_103',
      _id: 'demo_103',
      name: 'Alex Student',
      email: 'alex.student@gmail.com',
      passwordHash: defaultHash,
      role: 'student',
      plan: 'premium',
      billingCycle: 'yearly',
      googleCalendarSynced: true,
      googleId: 'g_alex_gmail',
      createdAt: new Date()
    }
  ];

  for (const u of demoUsers) {
    memoryStore.users.set(u.id, u);
  }
}
seedDefaultUsers().catch(console.error);

export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.log('Running with in-memory persistence fallback (no MONGODB_URI set).');
    return;
  }
  try {
    await mongoose.connect(uri);
    console.log('MongoDB connected successfully');
  } catch (error) {
    console.warn('MongoDB connection failed (using fast in-memory fallback):', error.message);
  }
}
