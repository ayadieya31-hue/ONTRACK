import mongoose from 'mongoose';

const materialSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    studySetId: { type: String, default: '', maxlength: 80, index: true },
    filename: { type: String, required: true, trim: true, maxlength: 240 },
    mimeType: { type: String, default: 'text/plain', maxlength: 140 },
    content: { type: String, default: '', maxlength: 11200000 },
    source: { type: String, enum: ['upload', 'notes'], default: 'upload' }
  },
  { timestamps: true }
);

// Materials are listed per user (newest first) and per study set.
materialSchema.index({ user: 1, createdAt: -1 });
materialSchema.index({ user: 1, studySetId: 1 });

export default mongoose.models.StudyMaterial || mongoose.model('StudyMaterial', materialSchema);
