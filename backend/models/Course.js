import mongoose from 'mongoose';

const courseSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    code: { type: String, default: '', maxlength: 30 },
    color: { type: String, default: 'lavender' }
  },
  { timestamps: true }
);

// Group lookups by name for duplicate checks.
courseSchema.index({ user: 1, name: 1 });

export default mongoose.models.Course || mongoose.model('Course', courseSchema);
