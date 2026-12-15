import mongoose from 'mongoose';

const cardSchema = new mongoose.Schema(
  {
    prompt: { type: String, required: true, trim: true, maxlength: 2000 },
    answer: { type: String, required: true, trim: true, maxlength: 6000 },
    covered: { type: Boolean, default: false },
    mastered: { type: Boolean, default: false },
    starred: { type: Boolean, default: false },
    repetitionStage: { type: Number, default: 0 }
  },
  { _id: true }
);

const quizQuestionSchema = new mongoose.Schema(
  {
    questionType: { type: String, enum: ['multiple-choice', 'true-false', 'short-answer'], default: 'multiple-choice' },
    question: { type: String, required: true, maxlength: 2000 },
    options: [{ type: String, maxlength: 1000 }],
    answer: { type: mongoose.Schema.Types.Mixed, required: true },
    explanation: { type: String, default: '', maxlength: 4000 }
  },
  { _id: true }
);

const studySetSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    course: { type: String, default: 'General', maxlength: 80 },
    description: { type: String, default: '', maxlength: 2000 },
    color: { type: String, default: 'lavender' },
    icon: { type: String, default: '▦' },
    coverImage: { type: String, default: '', maxlength: 1500000 },
    coverDrawing: { type: String, default: '', maxlength: 20000 },
    coverColor: { type: String, default: '' },
    sticker: { type: String, default: '', maxlength: 24 },
    ink: { type: String, default: '#222222', maxlength: 20 },
    strokeWidth: { type: Number, default: 5, min: 1, max: 16 },
    access: { type: String, enum: ['private', 'link'], default: 'private' },
    shareToken: { type: String, default: '' },
    sortOrder: { type: Number, default: 0, index: true },
    deletedAt: { type: Date, default: null, index: true },
    quizTitle: { type: String, default: '', maxlength: 160 },
    type: { type: String, default: 'study-set' },
    notes: { type: String, default: '' },
    cards: { type: [cardSchema], default: [] },
    quiz: { type: [quizQuestionSchema], default: [] },
    practiceTest: { type: [quizQuestionSchema], default: [] },
    audioScript: { type: String, default: '' },
    stickyNotes: [
      {
        id: { type: String, required: true, maxlength: 80 },
        title: { type: String, default: '', maxlength: 120 },
        text: { type: String, required: true, maxlength: 2000 },
        color: { type: String, enum: ['yellow', 'lavender', 'mint', 'peach'], default: 'yellow' },
        pinnedTo: { type: String, default: '', maxlength: 160 },
        createdAt: { type: Date, default: Date.now }
      }
    ],
    noteHighlights: [
      {
        id: { type: String, required: true, maxlength: 80 },
        text: { type: String, required: true, maxlength: 600 },
        color: { type: String, enum: ['yellow', 'lavender', 'mint', 'rose'], default: 'yellow' },
        createdAt: { type: Date, default: Date.now }
      }
    ],
    liveLectures: [
      {
        id: { type: String, required: true, maxlength: 80 },
        title: { type: String, default: 'Untitled Lecture', maxlength: 160 },
        notes: { type: String, default: '' },
        enhancedNotes: { type: String, default: '' },
        transcript: { type: String, default: '' },
        transcriptSegments: [
          {
            timeLabel: { type: String, maxlength: 20 },
            seconds: { type: Number, default: 0 },
            text: { type: String, maxlength: 2000 }
          }
        ],
        audioDataUrl: { type: String, default: '', maxlength: 4500000 },
        durationSeconds: { type: Number, default: 0 },
        createdAt: { type: Date, default: Date.now },
        updatedAt: { type: Date, default: Date.now }
      }
    ],
    chatHistory: [
      {
        role: { type: String, enum: ['user', 'assistant'] },
        content: { type: String },
        timestamp: { type: Date, default: Date.now }
      }
    ],
    stats: {
      cardsLearned: { type: Number, default: 0 },
      quizHighScore: { type: Number, default: 0 },
      testScore: { type: Number, default: 0 },
      lastStudied: { type: Date, default: Date.now }
    }
  },
  { timestamps: true }
);

// Indexes for the most common queries:
// the user's active sets in display order, the recycle bin, and public share links.
studySetSchema.index({ user: 1, deletedAt: 1, sortOrder: 1, updatedAt: -1 });
studySetSchema.index({ shareToken: 1 }, { partialFilterExpression: { access: 'link' } });

export default mongoose.models.StudySet || mongoose.model('StudySet', studySetSchema);
