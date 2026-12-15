import mongoose from 'mongoose';

const supportTicketSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true },
    kind: { type: String, enum: ['support', 'feedback'], default: 'support' },
    subject: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 4000 },
    status: { type: String, enum: ['open', 'received'], default: 'received' }
  },
  { timestamps: true }
);

export default mongoose.models.SupportTicket || mongoose.model('SupportTicket', supportTicketSchema);
