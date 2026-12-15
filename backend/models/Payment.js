import mongoose from 'mongoose';

// One checkout attempt for a paid plan. Only the card brand and last 4 digits are ever stored.
const paymentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    plan: { type: String, enum: ['premium', 'max'], required: true },
    billingCycle: { type: String, enum: ['monthly', 'yearly'], required: true },
    currency: { type: String, default: 'TND' },
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    amount: { type: Number, required: true },
    coupon: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'paid', 'failed', 'expired'], default: 'pending', index: true },
    provider: { type: String, enum: ['stripe', 'test'], required: true },
    providerSessionId: { type: String, default: '', index: true },
    failureReason: { type: String, default: '' },
    cardBrand: { type: String, default: '' },
    cardLast4: { type: String, default: '' },
    billingName: { type: String, default: '' },
    receiptNumber: { type: String, default: '', index: true },
    periodStart: { type: Date, default: null },
    periodEnd: { type: Date, default: null },
    paidAt: { type: Date, default: null }
  },
  { timestamps: true }
);

paymentSchema.index({ user: 1, createdAt: -1 });

export default mongoose.models.Payment || mongoose.model('Payment', paymentSchema);
