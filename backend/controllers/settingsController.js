import mongoose from 'mongoose';
import User from '../models/User.js';
import StudySet from '../models/StudySet.js';
import StudyMaterial from '../models/StudyMaterial.js';
import CalendarEvent from '../models/CalendarEvent.js';
import Course from '../models/Course.js';
import StudyActivity from '../models/StudyActivity.js';
import ArcadeScore from '../models/ArcadeScore.js';
import SupportTicket from '../models/SupportTicket.js';
import { hasPlan, safeUser, clearSession } from '../middleware/auth.js';
import { isDbReady, memoryStore } from '../config/db.js';
import { FREE_STUDY_SET_LIMIT } from '../config/constants.js';

const RETENTION_MS = 30 * 86400000;
const FREE_LIMITS = {
  studySets: FREE_STUDY_SET_LIMIT,
  fileUploads: 5,
  practiceTests: 3,
  quizzes: 3,
  flashcardSets: 6,
  readArticles: 6,
  chatMessages: 20,
  audioRecaps: 2
};

// GET live usage & plan limits
export const getUsage = async (req, res) => {
  try {
    const unlimited = hasPlan(req.user, 'premium');
    const [sets, uploadCount] = await Promise.all([
      isDbReady()
        ? StudySet.find({ user: req.userId, deletedAt: null })
            .select('cards quiz practiceTest notes audioScript chatHistory')
            .lean()
        : Promise.resolve([...memoryStore.studySets.values()].filter(s => s.userId === req.userId && !s.deletedAt)),
      isDbReady()
        ? StudyMaterial.countDocuments({ user: req.userId })
        : Promise.resolve([...memoryStore.materials.values()].filter(m => m.userId === req.userId).length)
    ]);

    const chatMessagesCount = sets.reduce((sum, s) => {
      const userMsgs = (s.chatHistory || []).filter(msg => msg.role === 'user').length;
      return sum + userMsgs;
    }, 0);

    const metrics = [
      { id: 'studySets', label: 'Study Sets', count: sets.length, limit: unlimited ? null : FREE_LIMITS.studySets },
      {
        id: 'fileUploads',
        label: 'File Uploads',
        count: uploadCount,
        limit: unlimited ? null : FREE_LIMITS.fileUploads
      },
      {
        id: 'practiceTests',
        label: 'Practice Tests',
        count: sets.filter(s => (s.practiceTest || []).length > 0).length,
        limit: unlimited ? null : FREE_LIMITS.practiceTests
      },
      {
        id: 'quizzes',
        label: 'Quizzes',
        count: sets.filter(s => (s.quiz || []).length > 0).length,
        limit: unlimited ? null : FREE_LIMITS.quizzes
      },
      {
        id: 'flashcardSets',
        label: 'Flashcard Sets',
        count: sets.filter(s => (s.cards || []).length > 0).length,
        limit: unlimited ? null : FREE_LIMITS.flashcardSets
      },
      {
        id: 'readArticles',
        label: 'Read Articles',
        count: sets.filter(s => String(s.notes || '').trim().length > 40).length,
        limit: unlimited ? null : FREE_LIMITS.readArticles
      },
      {
        id: 'chatMessages',
        label: 'Chat Messages',
        count: chatMessagesCount,
        limit: unlimited ? null : FREE_LIMITS.chatMessages
      },
      {
        id: 'audioRecaps',
        label: 'Audio Recaps',
        count: sets.filter(s => String(s.audioScript || '').trim().length > 10).length,
        limit: unlimited ? null : FREE_LIMITS.audioRecaps
      }
    ];

    res.json({
      plan: req.user.role === 'admin' ? 'admin' : req.user.plan || 'free',
      unlimited,
      metrics
    });
  } catch (err) {
    console.error('Settings usage error:', err);
    res.status(500).json({ error: 'Could not load usage metrics.' });
  }
};

// PATCH email & notification preferences
export const updatePreferences = async (req, res) => {
  try {
    const incoming = req.body || {};
    const current = req.user.preferences || {};
    const nextPrefs = {
      marketingEmails:
        typeof incoming.marketingEmails === 'boolean' ? incoming.marketingEmails : Boolean(current.marketingEmails),
      uploadCompletionEmails:
        typeof incoming.uploadCompletionEmails === 'boolean'
          ? incoming.uploadCompletionEmails
          : current.uploadCompletionEmails !== false,
      streakReminders:
        typeof incoming.streakReminders === 'boolean' ? incoming.streakReminders : current.streakReminders !== false,
      weeklyDigest: typeof incoming.weeklyDigest === 'boolean' ? incoming.weeklyDigest : current.weeklyDigest !== false
    };
    req.user.preferences = nextPrefs;
    if (incoming.preferredLanguage !== undefined) {
      const lang = String(incoming.preferredLanguage || '')
        .trim()
        .slice(0, 40);
      if (lang) req.user.preferredLanguage = lang;
    }
    if (incoming.studyLevel !== undefined) {
      req.user.studyLevel = String(incoming.studyLevel || '')
        .trim()
        .slice(0, 80);
    }
    if (incoming.specialty !== undefined) {
      req.user.specialty = String(incoming.specialty || '')
        .trim()
        .slice(0, 140);
    }
    if (typeof incoming.onboardingCompleted === 'boolean') {
      req.user.onboardingCompleted = incoming.onboardingCompleted;
    }
    if (isDbReady()) await req.user.save();
    else memoryStore.users.set(req.userId, req.user);
    res.json({ user: safeUser(req.user) });
  } catch (err) {
    console.error('Update preferences error:', err);
    res.status(500).json({ error: 'Could not save preferences.' });
  }
};

// GET soft-deleted study sets (kept 30 days)
export const listDeletedItems = async (req, res) => {
  try {
    const cutoff = new Date(Date.now() - RETENTION_MS);
    if (isDbReady()) {
      await StudySet.deleteMany({ user: req.userId, deletedAt: { $ne: null, $lt: cutoff } });
      const items = await StudySet.find({ user: req.userId, deletedAt: { $ne: null } })
        .select('title course color deletedAt')
        .sort({ deletedAt: -1 })
        .lean();
      return res.json({
        items: items.map(item => ({
          id: item._id.toString(),
          title: item.title,
          kind: 'Study Set',
          deletedAt: item.deletedAt,
          daysRemaining: Math.max(
            0,
            Math.ceil((new Date(item.deletedAt).getTime() + RETENTION_MS - Date.now()) / 86400000)
          )
        }))
      });
    }
    const items = [];
    for (const [id, item] of memoryStore.studySets.entries()) {
      if (item.userId !== req.userId || !item.deletedAt) continue;
      if (new Date(item.deletedAt) < cutoff) {
        memoryStore.studySets.delete(id);
        continue;
      }
      items.push({
        id: item._id || item.id,
        title: item.title,
        kind: 'Study Set',
        deletedAt: item.deletedAt,
        daysRemaining: Math.max(
          0,
          Math.ceil((new Date(item.deletedAt).getTime() + RETENTION_MS - Date.now()) / 86400000)
        )
      });
    }
    items.sort((a, b) => new Date(b.deletedAt) - new Date(a.deletedAt));
    res.json({ items });
  } catch (err) {
    console.error('Fetch deleted items error:', err);
    res.status(500).json({ error: 'Could not load recently deleted items.' });
  }
};

// POST restore soft-deleted study set
export const restoreDeletedItem = async (req, res) => {
  try {
    if (!hasPlan(req.user, 'premium')) {
      const activeCount = isDbReady()
        ? await StudySet.countDocuments({ user: req.userId, deletedAt: null })
        : [...memoryStore.studySets.values()].filter(s => s.userId === req.userId && !s.deletedAt).length;
      if (activeCount >= FREE_LIMITS.studySets) {
        return res.status(403).json({
          error: `Free accounts include up to ${FREE_LIMITS.studySets} active study sets. Upgrade to OnTrack Premium or remove a study set to restore this item.`,
          code: 'PLAN_REQUIRED',
          requiredPlan: 'premium'
        });
      }
    }
    if (isDbReady()) {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Deleted item not found.' });
      const restored = await StudySet.findOneAndUpdate(
        { _id: req.params.id, user: req.userId, deletedAt: { $ne: null } },
        { $set: { deletedAt: null } },
        { new: true }
      ).lean();
      if (!restored) return res.status(404).json({ error: 'Deleted item not found.' });
      return res.json({ ok: true, restored: { id: restored._id.toString(), title: restored.title } });
    }
    const item = memoryStore.studySets.get(req.params.id);
    if (!item || item.userId !== req.userId || !item.deletedAt)
      return res.status(404).json({ error: 'Deleted item not found.' });
    item.deletedAt = null;
    memoryStore.studySets.set(req.params.id, item);
    res.json({ ok: true, restored: { id: item._id || item.id, title: item.title } });
  } catch (err) {
    res.status(500).json({ error: 'Could not restore this study set.' });
  }
};

// DELETE permanently remove a soft-deleted study set
export const purgeDeletedItem = async (req, res) => {
  try {
    if (isDbReady()) {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Deleted item not found.' });
      const result = await StudySet.deleteOne({ _id: req.params.id, user: req.userId, deletedAt: { $ne: null } });
      if (!result.deletedCount) return res.status(404).json({ error: 'Deleted item not found.' });
      return res.json({ ok: true });
    }
    const item = memoryStore.studySets.get(req.params.id);
    if (!item || item.userId !== req.userId || !item.deletedAt)
      return res.status(404).json({ error: 'Deleted item not found.' });
    memoryStore.studySets.delete(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Could not permanently delete this item.' });
  }
};

// DELETE user data & account
export const deleteAccount = async (req, res) => {
  try {
    if (req.user.role === 'admin') {
      const activeAdmins = isDbReady()
        ? await User.countDocuments({ role: 'admin', isActive: { $ne: false } })
        : [...memoryStore.users.values()].filter(u => u.role === 'admin' && u.isActive !== false).length;
      if (activeAdmins <= 1) {
        return res
          .status(400)
          .json({ error: 'Keep at least one active administrator account before deleting this admin.' });
      }
    }

    if (isDbReady()) {
      await Promise.all([
        StudySet.deleteMany({ user: req.userId }),
        StudyMaterial.deleteMany({ user: req.userId }),
        CalendarEvent.deleteMany({ user: req.userId }),
        Course.deleteMany({ user: req.userId }),
        StudyActivity.deleteMany({ user: req.userId }),
        ArcadeScore.deleteMany({ user: req.userId }),
        SupportTicket.deleteMany({ user: req.userId }),
        User.deleteOne({ _id: req.userId })
      ]);
    } else {
      for (const [id, item] of memoryStore.studySets.entries())
        if (item.userId === req.userId) memoryStore.studySets.delete(id);
      for (const [id, item] of memoryStore.materials.entries())
        if (item.userId === req.userId) memoryStore.materials.delete(id);
      for (const [id, item] of memoryStore.calendarEvents.entries())
        if (item.userId === req.userId) memoryStore.calendarEvents.delete(id);
      for (const [id, item] of memoryStore.courses.entries())
        if (item.userId === req.userId) memoryStore.courses.delete(id);
      memoryStore.users.delete(req.userId);
    }

    clearSession(res);
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete account error:', err);
    res.status(500).json({ error: 'Could not delete your account.' });
  }
};

// GET & POST support / feedback submissions
export const listMyTickets = async (req, res) => {
  try {
    if (isDbReady()) {
      const tickets = await SupportTicket.find({ user: req.userId }).sort({ createdAt: -1 }).limit(15).lean();
      return res.json({ tickets });
    }
    const tickets = (memoryStore.supportTickets || [])
      .filter(t => t.userId === req.userId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 15);
    res.json({ tickets });
  } catch (err) {
    res.status(500).json({ error: 'Could not load your support history.' });
  }
};

export const createTicket = async (req, res) => {
  try {
    const kind = req.body?.kind === 'feedback' ? 'feedback' : 'support';
    const subject = String(req.body?.subject || '')
      .trim()
      .slice(0, 160);
    const message = String(req.body?.message || '')
      .trim()
      .slice(0, 4000);
    if (subject.length < 2) return res.status(400).json({ error: 'Please add a short subject line.' });
    if (message.length < 10)
      return res.status(400).json({ error: 'Please add at least 10 characters describing your message.' });

    if (isDbReady()) {
      const ticket = await SupportTicket.create({
        user: req.userId,
        email: req.user.email,
        name: req.user.name,
        kind,
        subject,
        message,
        status: 'received'
      });
      return res.status(201).json({
        ticket,
        message:
          kind === 'feedback'
            ? 'Thanks! Your feedback was sent to the OnTrack team.'
            : 'Support request received. We will reply to your account email.'
      });
    }

    const id = String(++memoryStore.idCounter);
    const ticket = {
      id,
      _id: id,
      userId: req.userId,
      email: req.user.email,
      name: req.user.name,
      kind,
      subject,
      message,
      status: 'received',
      createdAt: new Date()
    };
    memoryStore.supportTickets.push(ticket);
    res.status(201).json({
      ticket,
      message:
        kind === 'feedback'
          ? 'Thanks! Your feedback was sent to the OnTrack team.'
          : 'Support request received. We will reply to your account email.'
    });
  } catch (err) {
    console.error('Support submit error:', err);
    res.status(500).json({ error: 'Could not submit your message right now.' });
  }
};
