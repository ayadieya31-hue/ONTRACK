import mongoose from 'mongoose';

const studyActivitySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    kind: { type: String, enum: ['timer', 'flashcard', 'quiz', 'practice-test', 'arcade'], required: true },
    setId: { type: String, default: '', maxlength: 80 },
    minutes: { type: Number, required: true, min: 0, max: 600 },
    score: { type: Number, min: 0, max: 100 }
  },
  { timestamps: true }
);

// Streaks and weekly stats read a user's newest activity first.
studyActivitySchema.index({ user: 1, createdAt: -1 });

export const StudyActivity = mongoose.models.StudyActivity || mongoose.model('StudyActivity', studyActivitySchema);
export default StudyActivity;
