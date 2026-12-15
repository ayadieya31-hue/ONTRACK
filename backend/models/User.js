import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true },
    role: { type: String, enum: ['student', 'admin'], default: 'student', index: true },
    plan: { type: String, enum: ['free', 'premium', 'max'], default: 'free', index: true },
    billingCycle: { type: String, enum: ['yearly', 'monthly'], default: 'yearly' },
    planUpdatedAt: { type: Date, default: null },
    // Free Max trial: until this moment a Free account can use every Premium and Max feature.
    trialEndsAt: { type: Date, default: null },
    // Billing: a paid plan is prepaid for one period (a month or a year) and lapses to Free at its end.
    subscriptionStatus: { type: String, enum: ['none', 'active', 'canceled', 'expired'], default: 'none' },
    currentPeriodEnd: { type: Date, default: null },
    cancelAtPeriodEnd: { type: Boolean, default: false },
    paymentMethod: {
      brand: { type: String, default: '' },
      last4: { type: String, default: '' },
      expMonth: { type: Number, default: null },
      expYear: { type: Number, default: null }
    },
    isActive: { type: Boolean, default: true, index: true },
    passwordHash: { type: String, required: false },
    passwordResetTokenHash: { type: String, default: undefined, index: true },
    passwordResetExpires: { type: Date, default: undefined },
    sessionVersion: { type: Number, default: 0 },
    googleId: { type: String, sparse: true, index: true },
    avatar: { type: String, default: '' },
    googleCalendarSynced: { type: Boolean, default: false },
    googleCalendarRefreshToken: { type: String, select: false },
    preferredLanguage: { type: String, default: 'English', maxlength: 40 },
    studyLevel: { type: String, default: '', maxlength: 80 },
    specialty: { type: String, default: '', maxlength: 140 },
    onboardingCompleted: { type: Boolean, default: false },
    preferences: {
      marketingEmails: { type: Boolean, default: false },
      uploadCompletionEmails: { type: Boolean, default: true },
      streakReminders: { type: Boolean, default: true },
      weeklyDigest: { type: Boolean, default: true }
    },
    studyAvailability: {
      type: [
        {
          dayOfWeek: { type: Number, min: 0, max: 6, required: true },
          start: { type: String, default: '17:00' },
          end: { type: String, default: '21:00' },
          enabled: { type: Boolean, default: true }
        }
      ],
      default: []
    }
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model('User', userSchema);
