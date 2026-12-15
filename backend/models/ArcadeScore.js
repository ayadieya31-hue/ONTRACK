import mongoose from 'mongoose';

const arcadeScoreSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    game: { type: String, required: true, maxlength: 40 },
    score: { type: Number, required: true, min: 0, max: 1000000 },
    moves: { type: Number, required: true, min: 0 },
    timeSeconds: { type: Number, required: true, min: 0, max: 86400 },
    setId: { type: String, default: '', maxlength: 80 }
  },
  { timestamps: true }
);

// Personal best per game.
arcadeScoreSchema.index({ user: 1, game: 1, score: -1 });

export const ArcadeScore = mongoose.models.ArcadeScore || mongoose.model('ArcadeScore', arcadeScoreSchema);
export default ArcadeScore;
