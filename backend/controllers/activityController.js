import mongoose from 'mongoose';
import StudySet from '../models/StudySet.js';
import StudyActivity from '../models/StudyActivity.js';
import ArcadeScore from '../models/ArcadeScore.js';
import { isDbReady, memoryStore } from '../config/db.js';

// GET user study stats
export const getUserStats = async (req, res) => {
  try {
    const [sets, activities] = isDbReady()
      ? await Promise.all([
          StudySet.find({ user: req.userId, deletedAt: null }).select('cards stats').lean(),
          StudyActivity.find({ user: req.userId }).select('minutes createdAt').lean()
        ])
      : [
          [...memoryStore.studySets.values()].filter(set => set.userId === req.userId && !set.deletedAt),
          memoryStore.activities.filter(activity => activity.userId === req.userId)
        ];
    const cardsMastered = sets.reduce((sum, set) => sum + (set.cards?.filter(card => card.mastered).length || 0), 0);
    const activeDays = [...new Set(activities.map(item => new Date(item.createdAt).toISOString().slice(0, 10)))]
      .sort()
      .reverse();
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const last = activeDays[0] ? new Date(`${activeDays[0]}T00:00:00Z`) : null;
    let streakDays = 0;
    if (last && (today - last) / 86_400_000 <= 1) {
      let expected = new Date(last);
      for (const day of activeDays) {
        const active = new Date(`${day}T00:00:00Z`);
        if (active.getTime() !== expected.getTime()) break;
        streakDays += 1;
        expected = new Date(expected.getTime() - 86_400_000);
      }
    }
    res.json({
      streakDays,
      cardsMastered,
      setsCount: sets.length,
      studyMinutes: activities.reduce((sum, activity) => sum + (Number(activity.minutes) || 0), 0),
      googleCalendarSynced: Boolean(req.user.googleCalendarSynced)
    });
  } catch (error) {
    console.error('Study stats error:', error);
    res.status(500).json({ error: 'Could not load your study statistics.' });
  }
};

// POST study activity
export const listStudyActivity = async (req, res) => {
  try {
    const days = Math.max(1, Math.min(30, Number(req.query.days) || 7));
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const activities = isDbReady()
      ? await StudyActivity.find({ user: req.userId, createdAt: { $gte: since } })
          .select('kind minutes createdAt')
          .sort({ createdAt: -1 })
          .limit(500)
          .lean()
      : memoryStore.activities
          .filter(item => item.userId === req.userId && new Date(item.createdAt) >= since)
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
          .slice(0, 500);
    res.json({
      activities: activities.map(({ kind, minutes, createdAt }) => ({ kind, minutes: Number(minutes) || 0, createdAt }))
    });
  } catch (error) {
    console.error('Study activity list error:', error);
    res.status(500).json({ error: 'Could not load your study activity.' });
  }
};

// POST study activity
export const logStudyActivity = async (req, res) => {
  try {
    const kind = ['timer', 'flashcard', 'quiz', 'practice-test', 'arcade'].includes(req.body?.kind)
      ? req.body.kind
      : null;
    const minutes = Number(req.body?.minutes || 0);
    const score = req.body?.score === undefined ? undefined : Number(req.body.score);
    const setId = String(req.body?.setId || '').slice(0, 80);
    if (
      !kind ||
      !Number.isFinite(minutes) ||
      minutes < 0 ||
      minutes > 600 ||
      (score !== undefined && (!Number.isFinite(score) || score < 0 || score > 100))
    ) {
      return res.status(400).json({ error: 'Provide a valid activity kind, duration, and score.' });
    }
    if (setId) {
      if (isDbReady()) {
        if (!mongoose.isValidObjectId(setId) || !(await StudySet.exists({ _id: setId, user: req.userId })))
          return res.status(404).json({ error: 'Study set not found.' });
      } else {
        const set = memoryStore.studySets.get(setId);
        if (!set || set.userId !== req.userId) return res.status(404).json({ error: 'Study set not found.' });
      }
    }
    const activity = {
      user: req.userId,
      userId: req.userId,
      kind,
      setId,
      minutes,
      ...(score === undefined ? {} : { score }),
      createdAt: new Date()
    };
    if (isDbReady()) {
      const saved = await StudyActivity.create(activity);
      return res.status(201).json({ id: saved.id, kind, minutes, score, createdAt: saved.createdAt });
    }
    memoryStore.activities.push(activity);
    res.status(201).json({ kind, minutes, score, createdAt: activity.createdAt });
  } catch (error) {
    console.error('Study activity error:', error);
    res.status(500).json({ error: 'Could not save this study activity.' });
  }
};

// POST arcade score
export const saveArcadeScore = async (req, res) => {
  try {
    const game = String(req.body?.game || 'match').slice(0, 40);
    const score = Number(req.body?.score);
    const moves = Number(req.body?.moves);
    const timeSeconds = Number(req.body?.timeSeconds);
    const setId = String(req.body?.setId || '').slice(0, 80);
    if (
      !Number.isInteger(score) ||
      score < 0 ||
      score > 1_000_000 ||
      !Number.isInteger(moves) ||
      moves < 0 ||
      !Number.isInteger(timeSeconds) ||
      timeSeconds < 0 ||
      timeSeconds > 86400
    ) {
      return res.status(400).json({ error: 'Provide a valid arcade score, move count, and completion time.' });
    }
    if (
      setId &&
      isDbReady() &&
      (!mongoose.isValidObjectId(setId) || !(await StudySet.exists({ _id: setId, user: req.userId })))
    ) {
      return res.status(404).json({ error: 'Study set not found.' });
    }
    const entry = {
      user: req.userId,
      userId: req.userId,
      game,
      score,
      moves,
      timeSeconds,
      setId,
      createdAt: new Date()
    };
    let highScore;
    if (isDbReady()) {
      await ArcadeScore.create(entry);
      const best = await ArcadeScore.findOne({ user: req.userId, game }).sort({ score: -1 }).select('score').lean();
      highScore = best?.score || score;
    } else {
      if (setId) {
        const set = memoryStore.studySets.get(setId);
        if (!set || set.userId !== req.userId) return res.status(404).json({ error: 'Study set not found.' });
      }
      memoryStore.arcadeScores.push(entry);
      highScore = Math.max(
        score,
        ...memoryStore.arcadeScores
          .filter(item => item.userId === req.userId && item.game === game)
          .map(item => item.score)
      );
    }
    res.status(201).json({ ok: true, score, highScore });
  } catch (error) {
    console.error('Arcade score error:', error);
    res.status(500).json({ error: 'Could not save your arcade score.' });
  }
};
