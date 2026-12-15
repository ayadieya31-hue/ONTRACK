import mongoose from 'mongoose';
import { randomBytes } from 'node:crypto';
import StudySet from '../models/StudySet.js';
import StudyMaterial from '../models/StudyMaterial.js';
import { hasPlan } from '../middleware/auth.js';
import { isDbReady, memoryStore } from '../config/db.js';
import { DEMO_EMAILS, FREE_STUDY_SET_LIMIT } from '../config/constants.js';
import { getInitialStudySets } from '../initialData.js';
import {
  buildStudentProfilePrompt,
  completeWithModel,
  completeWithModelInfo,
  parseModelJson,
  transcribeWithOpenAI
} from '../services/ai.js';
import {
  GROUNDING_RULES,
  LOCAL_JSON_ADDENDUM,
  LOCAL_MODEL_ADDENDUM,
  buildStudySetSystemPrompt
} from '../services/prompts.js';
import {
  buildStructuredStudyDraft,
  cleanSourceText,
  extractUploadedText,
  groundDraftToSource,
  normalizeGeneratedDraft,
  maxExtractedChars,
  stripRichTextHtml
} from '../services/generator.js';
import { extractYouTubeContent } from '../services/youtube.js';

async function enforceStudySetLimit(req) {
  if (hasPlan(req.user, 'premium')) return null;
  const count = isDbReady()
    ? await StudySet.countDocuments({ user: req.userId, deletedAt: null })
    : [...memoryStore.studySets.values()].filter(item => item.userId === req.userId && !item.deletedAt).length;
  if (count >= FREE_STUDY_SET_LIMIT) {
    return {
      status: 403,
      body: {
        error: `Free accounts include up to ${FREE_STUDY_SET_LIMIT} study sets. Upgrade to OnTrack Premium for unlimited study sets.`,
        code: 'PLAN_REQUIRED',
        requiredPlan: 'premium'
      }
    };
  }
  return null;
}

// GET all study sets
// Fields left out of `?view=summary` lists (cards stay because dashboards show card counts).
const SUMMARY_EXCLUDED_FIELDS = [
  'notes',
  'audioScript',
  'chatHistory',
  'liveLectures',
  'quiz',
  'practiceTest',
  'stickyNotes',
  'noteHighlights'
];

/** Reads optional `?page=&limit=` pagination; returns null when the client wants the full list. */
function readPagination(query) {
  if (query.page === undefined && query.limit === undefined) return null;
  const number = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 24));
  return { number, limit };
}

function toSummary(set) {
  const copy = typeof set.toObject === 'function' ? set.toObject() : { ...set };
  for (const field of SUMMARY_EXCLUDED_FIELDS) delete copy[field];
  return copy;
}

/**
 * GET /api/study-sets
 * Optional query: `view=summary` (lighter payload for list screens) and `page`/`limit`
 * (pagination, total count in the X-Total-Count header). Without them the full list is returned.
 */
export const listStudySets = async (req, res) => {
  const summary = req.query.view === 'summary';
  const page = readPagination(req.query);
  try {
    let list = [];
    if (isDbReady()) {
      let query = StudySet.find({ user: req.userId, deletedAt: null }).sort({ sortOrder: 1, updatedAt: -1 });
      if (summary) query = query.select(SUMMARY_EXCLUDED_FIELDS.map(field => `-${field}`).join(' '));
      if (page) query = query.skip((page.number - 1) * page.limit).limit(page.limit);
      list = await query.lean();
      if (page)
        res.setHeader('X-Total-Count', String(await StudySet.countDocuments({ user: req.userId, deletedAt: null })));
      if (list.length === 0 && DEMO_EMAILS.has(req.user.email)) {
        const anyIncludingDeleted = await StudySet.countDocuments({ user: req.userId });
        if (anyIncludingDeleted === 0) {
          const initial = getInitialStudySets().map(s => ({ ...s, user: req.userId }));
          list = await StudySet.insertMany(initial);
        }
      }
    } else {
      for (const item of memoryStore.studySets.values()) {
        if (item.userId === req.userId && !item.deletedAt) list.push(item);
      }
      if (list.length === 0 && DEMO_EMAILS.has(req.user.email)) {
        const anyIncludingDeleted = [...memoryStore.studySets.values()].some(item => item.userId === req.userId);
        if (!anyIncludingDeleted) {
          const initial = getInitialStudySets();
          for (const s of initial) {
            const id = String(++memoryStore.idCounter);
            const item = {
              id,
              _id: id,
              userId: req.userId,
              deletedAt: null,
              ...s,
              createdAt: new Date(),
              updatedAt: new Date()
            };
            memoryStore.studySets.set(id, item);
            list.push(item);
          }
        }
      }
      list.sort(
        (a, b) =>
          Number(a.sortOrder || 0) - Number(b.sortOrder || 0) ||
          new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt)
      );
      if (page) {
        res.setHeader('X-Total-Count', String(list.length));
        list = list.slice((page.number - 1) * page.limit, page.number * page.limit);
      }
    }
    res.json(summary ? list.map(toSummary) : list);
  } catch (err) {
    console.error('Fetch study sets error:', err);
    res.status(500).json({ error: 'Could not load study sets.' });
  }
};

// Read-only link shared study set
export const getSharedStudySet = async (req, res) => {
  try {
    const set = isDbReady()
      ? await StudySet.findOne({ shareToken: req.params.token, access: 'link' })
          .select(
            'title description course color icon sticker coverColor coverImage coverDrawing access cards createdAt'
          )
          .lean()
      : [...memoryStore.studySets.values()].find(
          item => item.shareToken === req.params.token && item.access === 'link'
        );
    if (!set || set.access !== 'link')
      return res.status(404).json({ error: 'This study set is private or the share link has expired.' });
    res.json({
      title: set.title,
      description: set.description,
      course: set.course,
      color: set.color,
      icon: set.icon,
      sticker: set.sticker,
      coverColor: set.coverColor,
      coverImage: set.coverImage,
      coverDrawing: set.coverDrawing,
      cards: (set.cards || []).map(({ prompt, answer }) => ({ prompt, answer })),
      createdAt: set.createdAt
    });
  } catch {
    res.status(404).json({ error: 'This study set is private or the share link has expired.' });
  }
};

// GET single study set
export const getStudySet = async (req, res) => {
  try {
    let set = null;
    if (isDbReady()) {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Study set not found.' });
      set = await StudySet.findOne({ _id: req.params.id, user: req.userId, deletedAt: null }).lean();
    } else {
      set = memoryStore.studySets.get(req.params.id);
      if (set && (set.userId !== req.userId || set.deletedAt)) set = null;
    }
    if (!set) return res.status(404).json({ error: 'Study set not found.' });
    res.json(set);
  } catch (err) {
    res.status(500).json({ error: 'Could not load study set.' });
  }
};

// CREATE study set
export const createStudySet = async (req, res) => {
  try {
    const limitHit = await enforceStudySetLimit(req);
    if (limitHit) return res.status(limitHit.status).json(limitHit.body);
    const title = String(req.body?.title || '').trim();
    const course = String(req.body?.course || 'General').trim();
    const description = String(req.body?.description || '').trim();
    const color = String(req.body?.color || 'lavender').slice(0, 24);
    const icon = String(req.body?.icon || '▦').slice(0, 24);
    const coverImage = String(req.body?.coverImage || '').slice(0, 1500000);
    const coverDrawing = String(req.body?.coverDrawing || '').slice(0, 20000);
    const coverColor = String(req.body?.coverColor || '').slice(0, 20);
    const sticker = String(req.body?.sticker || '').slice(0, 24);
    const ink = String(req.body?.ink || '#222222').slice(0, 20);
    const strokeWidth = Math.max(1, Math.min(16, Number(req.body?.strokeWidth) || 5));
    const quizTitle = String(req.body?.quizTitle || '').slice(0, 160);
    const notes = String(req.body?.notes || '');
    const audioScript = String(req.body?.audioScript || '');
    const cards = Array.isArray(req.body?.cards) ? req.body.cards.map(({ _id, ...card }) => ({ ...card })) : [];
    const quiz = Array.isArray(req.body?.quiz) ? req.body.quiz.map(({ _id, ...q }) => ({ ...q })) : [];
    const practiceTest = Array.isArray(req.body?.practiceTest)
      ? req.body.practiceTest.map(({ _id, ...q }) => ({ ...q }))
      : [];

    if (!title) return res.status(400).json({ error: 'Please enter a title for the study set.' });

    if (isDbReady()) {
      const set = await StudySet.create({
        user: req.userId,
        title,
        course,
        description,
        color,
        icon,
        coverImage,
        coverDrawing,
        coverColor,
        sticker,
        ink,
        strokeWidth,
        quizTitle,
        notes,
        cards,
        quiz,
        practiceTest,
        audioScript,
        stats: { cardsLearned: 0, quizHighScore: 0, testScore: 0, lastStudied: new Date() }
      });
      return res.status(201).json(set);
    }

    const id = String(++memoryStore.idCounter);
    const now = new Date();
    const set = {
      id,
      _id: id,
      userId: req.userId,
      title,
      course,
      description,
      color,
      icon,
      coverImage,
      coverDrawing,
      coverColor,
      sticker,
      ink,
      strokeWidth,
      quizTitle,
      notes,
      cards,
      quiz,
      practiceTest,
      audioScript,
      chatHistory: [],
      stats: { cardsLearned: 0, quizHighScore: 0, testScore: 0, lastStudied: now },
      createdAt: now,
      updatedAt: now
    };
    memoryStore.studySets.set(id, set);
    res.status(201).json(set);
  } catch (err) {
    console.error('Create study set error:', err);
    res.status(500).json({ error: 'Could not create study set.' });
  }
};

// UPDATE study set
export const updateStudySet = async (req, res) => {
  try {
    let set = null;
    if (isDbReady()) {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Study set not found.' });
      set = await StudySet.findOne({ _id: req.params.id, user: req.userId });
      if (!set) return res.status(404).json({ error: 'Study set not found.' });

      if (req.body.title) set.title = String(req.body.title).trim();
      if (req.body.course) set.course = String(req.body.course).trim();
      if (req.body.course === '') set.course = 'General';
      if (req.body.color) set.color = String(req.body.color).slice(0, 24);
      if (req.body.description !== undefined) set.description = String(req.body.description).slice(0, 2000);
      if (req.body.icon !== undefined) set.icon = String(req.body.icon).slice(0, 24);
      if (req.body.sticker !== undefined) set.sticker = String(req.body.sticker).slice(0, 24);
      if (req.body.coverImage !== undefined) {
        const image = String(req.body.coverImage || '');
        if (image.length > 1500000 || (image && !/^data:image\/(png|jpeg|webp|gif);base64,/i.test(image)))
          return res.status(400).json({ error: 'Choose a PNG, JPEG, WebP, or GIF image smaller than 1 MB.' });
        set.coverImage = image;
      }
      if (req.body.coverDrawing !== undefined) set.coverDrawing = String(req.body.coverDrawing || '').slice(0, 20000);
      if (req.body.coverColor !== undefined) set.coverColor = String(req.body.coverColor || '').slice(0, 20);
      if (req.body.ink !== undefined) set.ink = String(req.body.ink || '#222222').slice(0, 20);
      if (req.body.strokeWidth !== undefined)
        set.strokeWidth = Math.max(1, Math.min(16, Number(req.body.strokeWidth) || 5));
      if (req.body.access !== undefined) {
        if (!['private', 'link'].includes(req.body.access))
          return res.status(400).json({ error: 'Choose private access or link access.' });
        set.access = req.body.access;
        if (set.access === 'link' && !set.shareToken) set.shareToken = randomBytes(24).toString('base64url');
      }
      if (Number.isFinite(Number(req.body.sortOrder))) set.sortOrder = Number(req.body.sortOrder);
      if (req.body.notes !== undefined) set.notes = String(req.body.notes);
      if (req.body.audioScript !== undefined) set.audioScript = String(req.body.audioScript);
      if (Array.isArray(req.body.stickyNotes)) {
        set.stickyNotes = req.body.stickyNotes
          .slice(0, 40)
          .filter(n => String(n?.text || '').trim())
          .map(n => ({
            id: String(n.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`).slice(0, 80),
            title: String(n.title || '')
              .trim()
              .slice(0, 120),
            text: String(n.text).trim().slice(0, 2000),
            color: ['yellow', 'lavender', 'mint', 'peach'].includes(n.color) ? n.color : 'yellow',
            pinnedTo: String(n.pinnedTo || '')
              .trim()
              .slice(0, 160),
            createdAt: n.createdAt ? new Date(n.createdAt) : new Date()
          }));
      }
      if (Array.isArray(req.body.noteHighlights)) {
        set.noteHighlights = req.body.noteHighlights
          .slice(0, 80)
          .filter(h => String(h?.text || '').trim())
          .map(h => ({
            id: String(h.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`).slice(0, 80),
            text: String(h.text).trim().slice(0, 600),
            color: ['yellow', 'lavender', 'mint', 'rose'].includes(h.color) ? h.color : 'yellow',
            createdAt: h.createdAt ? new Date(h.createdAt) : new Date()
          }));
      }
      if (Array.isArray(req.body.liveLectures)) {
        set.liveLectures = req.body.liveLectures.slice(0, 30).map(lec => ({
          id: String(lec?.id || `lec-${Date.now()}`).slice(0, 80),
          title:
            String(lec?.title || 'Untitled Lecture')
              .trim()
              .slice(0, 160) || 'Untitled Lecture',
          notes: String(lec?.notes || '').slice(0, 40000),
          enhancedNotes: String(lec?.enhancedNotes || '').slice(0, 40000),
          transcript: String(lec?.transcript || '').slice(0, 40000),
          transcriptSegments: Array.isArray(lec?.transcriptSegments)
            ? lec.transcriptSegments
                .slice(0, 400)
                .map(seg => ({
                  timeLabel: String(seg?.timeLabel || '0:00').slice(0, 20),
                  seconds: Math.max(0, Number(seg?.seconds) || 0),
                  text: String(seg?.text || '').slice(0, 2000)
                }))
                .filter(seg => seg.text.trim())
            : [],
          audioDataUrl: /^data:audio\//i.test(String(lec?.audioDataUrl || ''))
            ? String(lec.audioDataUrl).slice(0, 4500000)
            : '',
          durationSeconds: Math.max(0, Math.floor(Number(lec?.durationSeconds) || 0)),
          createdAt: lec?.createdAt ? new Date(lec.createdAt) : new Date(),
          updatedAt: new Date()
        }));
      }
      if (Array.isArray(req.body.cards)) {
        if (
          req.body.cards.length > 200 ||
          req.body.cards.some(
            card =>
              !String(card?.prompt || '').trim() ||
              !String(card?.answer || '').trim() ||
              String(card.prompt).length > 2000 ||
              String(card.answer).length > 6000
          )
        ) {
          return res
            .status(400)
            .json({ error: 'Each study card needs a prompt and answer within the supported length.' });
        }
        set.cards = req.body.cards.map(card => ({
          prompt: String(card.prompt).trim(),
          answer: String(card.answer).trim(),
          mastered: Boolean(card.mastered),
          covered: Boolean(card.covered || card.mastered || Number(card.repetitionStage) > 0),
          starred: Boolean(card.starred),
          repetitionStage: Math.max(0, Math.min(3, Number(card.repetitionStage) || 0))
        }));
      }
      if (Array.isArray(req.body.quiz)) set.quiz = req.body.quiz;
      if (Array.isArray(req.body.practiceTest)) set.practiceTest = req.body.practiceTest;
      if (req.body.stats)
        set.stats = { ...(set.stats?.toObject?.() || set.stats || {}), ...req.body.stats, lastStudied: new Date() };

      await set.save();
      return res.json(set);
    }

    set = memoryStore.studySets.get(req.params.id);
    if (!set || set.userId !== req.userId) return res.status(404).json({ error: 'Study set not found.' });

    if (req.body.title) set.title = String(req.body.title).trim();
    if (req.body.course) set.course = String(req.body.course).trim();
    if (req.body.course === '') set.course = 'General';
    if (req.body.color) set.color = String(req.body.color).slice(0, 24);
    if (req.body.description !== undefined) set.description = String(req.body.description).slice(0, 2000);
    if (req.body.icon !== undefined) set.icon = String(req.body.icon).slice(0, 24);
    if (req.body.sticker !== undefined) set.sticker = String(req.body.sticker).slice(0, 24);
    if (req.body.coverImage !== undefined) {
      const image = String(req.body.coverImage || '');
      if (image.length > 1500000 || (image && !/^data:image\/(png|jpeg|webp|gif);base64,/i.test(image)))
        return res.status(400).json({ error: 'Choose a PNG, JPEG, WebP, or GIF image smaller than 1 MB.' });
      set.coverImage = image;
    }
    if (req.body.coverDrawing !== undefined) set.coverDrawing = String(req.body.coverDrawing || '').slice(0, 20000);
    if (req.body.coverColor !== undefined) set.coverColor = String(req.body.coverColor || '').slice(0, 20);
    if (req.body.ink !== undefined) set.ink = String(req.body.ink || '#222222').slice(0, 20);
    if (req.body.strokeWidth !== undefined)
      set.strokeWidth = Math.max(1, Math.min(16, Number(req.body.strokeWidth) || 5));
    if (req.body.access !== undefined) {
      if (!['private', 'link'].includes(req.body.access))
        return res.status(400).json({ error: 'Choose private access or link access.' });
      set.access = req.body.access;
      if (set.access === 'link' && !set.shareToken) set.shareToken = randomBytes(24).toString('base64url');
    }
    if (Number.isFinite(Number(req.body.sortOrder))) set.sortOrder = Number(req.body.sortOrder);
    if (req.body.notes !== undefined) set.notes = String(req.body.notes);
    if (req.body.audioScript !== undefined) set.audioScript = String(req.body.audioScript);
    if (Array.isArray(req.body.stickyNotes)) {
      set.stickyNotes = req.body.stickyNotes
        .slice(0, 40)
        .filter(n => String(n?.text || '').trim())
        .map(n => ({
          id: String(n.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`).slice(0, 80),
          title: String(n.title || '')
            .trim()
            .slice(0, 120),
          text: String(n.text).trim().slice(0, 2000),
          color: ['yellow', 'lavender', 'mint', 'peach'].includes(n.color) ? n.color : 'yellow',
          pinnedTo: String(n.pinnedTo || '')
            .trim()
            .slice(0, 160),
          createdAt: n.createdAt ? new Date(n.createdAt) : new Date()
        }));
    }
    if (Array.isArray(req.body.noteHighlights)) {
      set.noteHighlights = req.body.noteHighlights
        .slice(0, 80)
        .filter(h => String(h?.text || '').trim())
        .map(h => ({
          id: String(h.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`).slice(0, 80),
          text: String(h.text).trim().slice(0, 600),
          color: ['yellow', 'lavender', 'mint', 'rose'].includes(h.color) ? h.color : 'yellow',
          createdAt: h.createdAt ? new Date(h.createdAt) : new Date()
        }));
    }
    if (Array.isArray(req.body.liveLectures)) {
      set.liveLectures = req.body.liveLectures.slice(0, 30).map(lec => ({
        id: String(lec?.id || `lec-${Date.now()}`).slice(0, 80),
        title:
          String(lec?.title || 'Untitled Lecture')
            .trim()
            .slice(0, 160) || 'Untitled Lecture',
        notes: String(lec?.notes || '').slice(0, 40000),
        enhancedNotes: String(lec?.enhancedNotes || '').slice(0, 40000),
        transcript: String(lec?.transcript || '').slice(0, 40000),
        transcriptSegments: Array.isArray(lec?.transcriptSegments)
          ? lec.transcriptSegments
              .slice(0, 400)
              .map(seg => ({
                timeLabel: String(seg?.timeLabel || '0:00').slice(0, 20),
                seconds: Math.max(0, Number(seg?.seconds) || 0),
                text: String(seg?.text || '').slice(0, 2000)
              }))
              .filter(seg => seg.text.trim())
          : [],
        audioDataUrl: /^data:audio\//i.test(String(lec?.audioDataUrl || ''))
          ? String(lec.audioDataUrl).slice(0, 4500000)
          : '',
        durationSeconds: Math.max(0, Math.floor(Number(lec?.durationSeconds) || 0)),
        createdAt: lec?.createdAt ? new Date(lec.createdAt) : new Date(),
        updatedAt: new Date()
      }));
    }
    if (Array.isArray(req.body.cards)) {
      if (
        req.body.cards.length > 200 ||
        req.body.cards.some(
          card =>
            !String(card?.prompt || '').trim() ||
            !String(card?.answer || '').trim() ||
            String(card.prompt).length > 2000 ||
            String(card.answer).length > 6000
        )
      ) {
        return res
          .status(400)
          .json({ error: 'Each study card needs a prompt and answer within the supported length.' });
      }
      set.cards = req.body.cards.map(card => ({
        ...card,
        prompt: String(card.prompt).trim(),
        answer: String(card.answer).trim(),
        mastered: Boolean(card.mastered),
        starred: Boolean(card.starred),
        repetitionStage: Math.max(0, Math.min(3, Number(card.repetitionStage) || 0))
      }));
    }
    if (Array.isArray(req.body.quiz)) set.quiz = req.body.quiz;
    if (Array.isArray(req.body.practiceTest)) set.practiceTest = req.body.practiceTest;
    if (req.body.stats) set.stats = { ...set.stats, ...req.body.stats, lastStudied: new Date() };
    set.updatedAt = new Date();

    res.json(set);
  } catch (err) {
    res.status(500).json({ error: 'Could not update study set.' });
  }
};

// GENERATE QUIZ
export const generateQuiz = async (req, res) => {
  try {
    const counts = req.body?.counts || {};
    const typeCounts = {
      'multiple-choice': Math.max(0, Math.min(100, Math.floor(Number(counts.multipleChoice) || 0))),
      'true-false': Math.max(0, Math.min(100, Math.floor(Number(counts.trueFalse) || 0))),
      'short-answer': Math.max(0, Math.min(100, Math.floor(Number(counts.shortAnswer) || 0)))
    };
    const total = Object.values(typeCounts).reduce((sum, count) => sum + count, 0);
    if (!total || total > 100) return res.status(400).json({ error: 'Choose between 1 and 100 questions.' });
    if (
      !hasPlan(req.user, 'premium') &&
      (total > 10 || typeCounts['true-false'] > 0 || typeCounts['short-answer'] > 0)
    ) {
      return res.status(403).json({
        error:
          'Custom quizzes with more than 10 questions or True/False & Short Answer formats require OnTrack Premium.',
        code: 'PLAN_REQUIRED',
        requiredPlan: 'premium'
      });
    }

    let set;
    if (isDbReady()) {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Study set not found.' });
      set = await StudySet.findOne({ _id: req.params.id, user: req.userId });
    } else {
      set = memoryStore.studySets.get(req.params.id);
      if (set?.userId !== req.userId) set = null;
    }
    if (!set) return res.status(404).json({ error: 'Study set not found.' });

    const title = String(req.body?.title || `${set.title} Quiz`)
      .trim()
      .slice(0, 160);
    const sourceText = String(req.body?.sourceText || '')
      .trim()
      .slice(0, 30000);
    if (sourceText.length < 30)
      return res.status(422).json({ error: 'Add more study notes or select useful flashcards.' });

    const cards = Array.isArray(req.body?.cards)
      ? req.body.cards
          .slice(0, 100)
          .filter(card => String(card?.prompt || '').trim() && String(card?.answer || '').trim())
      : [];
    const modelResponse = await completeWithModel(
      [
        {
          role: 'system',
          content: `${GROUNDING_RULES}\n\nGenerate factual practice questions using only supplied study material. Return JSON {questions:[{questionType,question,options,answer,explanation}]}. questionType is multiple-choice, true-false, or short-answer. Multiple choice has 4 options and answer is a zero-based index; true-false has exactly True and False options and answer index; short-answer has options [] and answer as a concise reference answer. Generate the exact requested counts. Avoid duplicates and do not reveal answers in questions.${buildStudentProfilePrompt(req.user, { grounded: true })}`
        },
        {
          role: 'user',
          content: `Quiz: ${title}\nRequested counts: ${JSON.stringify(typeCounts)}\nMaterial:\n${sourceText}`
        }
      ],
      { json: true, temperature: 0.2, localSystemAddendum: LOCAL_JSON_ADDENDUM }
    );

    let generated = parseModelJson(modelResponse)?.questions;
    const normalize = (items = []) =>
      items
        .slice(0, total)
        .map(item => {
          const questionType = ['multiple-choice', 'true-false', 'short-answer'].includes(item?.questionType)
            ? item.questionType
            : 'multiple-choice';
          const options = Array.isArray(item?.options)
            ? item.options
                .slice(0, 6)
                .map(value => String(value).trim().slice(0, 1000))
                .filter(Boolean)
            : [];
          const answer =
            questionType === 'short-answer'
              ? String(item?.answer || '')
                  .trim()
                  .slice(0, 2000)
              : Number(item?.answer);
          if (
            !String(item?.question || '').trim() ||
            !String(answer).length ||
            (questionType !== 'short-answer' && (!Number.isInteger(answer) || answer < 0 || answer >= options.length))
          )
            return null;
          if (questionType === 'true-false' && options.length !== 2) return null;
          if (questionType === 'multiple-choice' && options.length < 2) return null;
          return {
            questionType,
            question: String(item.question).trim().slice(0, 2000),
            options,
            answer,
            explanation: String(item?.explanation || '')
              .trim()
              .slice(0, 2000)
          };
        })
        .filter(Boolean);

    let questions = normalize(Array.isArray(generated) ? generated : []);
    const requiredTotal = total;
    const generatedCounts = questions.reduce(
      (result, question) => ({ ...result, [question.questionType]: (result[question.questionType] || 0) + 1 }),
      {}
    );
    const usedModel =
      questions.length === requiredTotal &&
      Object.entries(typeCounts).every(([type, count]) => (generatedCounts[type] || 0) === count);
    if (!usedModel) questions = [];

    if (questions.length < requiredTotal) {
      const facts = cards.length
        ? cards
        : sourceText
            .split(/\r?\n|(?<=[.!?])\s+/)
            .map(line => {
              const match = line.match(/^\s*(.{2,100}?)\s*[:—–-]\s+(.{12,})$/);
              return match
                ? { prompt: `What does ${match[1]} mean?`, answer: match[2] }
                : { prompt: `What is a key idea about ${line.split(/\s+/).slice(0, 6).join(' ')}?`, answer: line };
            })
            .filter(item => String(item.answer).length >= 12)
            .map(item => ({ prompt: item.prompt, answer: item.answer }));

      const used = new Set(questions.map(item => item.question.toLowerCase()));
      const neededByType = Object.entries(typeCounts).flatMap(([type, count]) =>
        Array.from({ length: count }, () => type)
      );

      for (let index = 0; index < neededByType.length && facts.length; index++) {
        const fact = facts[index % facts.length];
        const questionType = neededByType[index];
        let question,
          options = [],
          answer;
        if (questionType === 'short-answer') {
          question = fact.prompt;
          answer = fact.answer;
        } else if (questionType === 'true-false') {
          question = fact.answer;
          options = ['True', 'False'];
          answer = 0;
        } else {
          question = fact.prompt;
          const distractors = facts
            .filter(candidate => candidate.answer !== fact.answer)
            .map(candidate => candidate.answer)
            .slice(0, 3);
          if (!distractors.length) continue;
          options = [fact.answer, ...distractors];
          answer = Math.floor(Math.random() * options.length);
          [options[0], options[answer]] = [options[answer], options[0]];
        }
        if (used.has(question.toLowerCase())) question = `${question} (key idea ${index + 1})`;
        used.add(question.toLowerCase());
        questions.push({
          questionType,
          question,
          options,
          answer,
          explanation: `Review the source material for this idea: ${fact.answer}`
        });
      }
    }

    if (questions.length < requiredTotal)
      return res.status(422).json({
        error:
          'There is not enough distinct material for that many questions. Select fewer questions or add more notes.'
      });
    set.quiz = questions.slice(0, requiredTotal);
    set.stats = { ...(set.stats?.toObject?.() || set.stats || {}), lastStudied: new Date() };
    set.quizTitle = title;
    if (isDbReady()) await set.save();
    else set.updatedAt = new Date();
    res.json({ title, quiz: set.quiz, generationMode: usedModel ? 'model' : 'local' });
  } catch (error) {
    console.error('Generate quiz error:', error);
    res.status(500).json({ error: 'Could not generate this quiz.' });
  }
};

// SOFT-DELETE study set (moves to Privacy & Data -> Recently Deleted for 30 days)
export const deleteStudySet = async (req, res) => {
  try {
    if (isDbReady()) {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Study set not found.' });
      const updated = await StudySet.findOneAndUpdate(
        { _id: req.params.id, user: req.userId, deletedAt: null },
        { $set: { deletedAt: new Date() } },
        { new: true }
      );
      if (!updated) return res.status(404).json({ error: 'Study set not found.' });
      return res.json({ ok: true, softDeleted: true });
    }
    const item = memoryStore.studySets.get(req.params.id);
    if (!item || item.userId !== req.userId || item.deletedAt)
      return res.status(404).json({ error: 'Study set not found.' });
    item.deletedAt = new Date();
    memoryStore.studySets.set(req.params.id, item);
    res.json({ ok: true, softDeleted: true });
  } catch (err) {
    res.status(500).json({ error: 'Could not delete study set.' });
  }
};

// Words are compared with the source to drop off-topic AI content. When the student
// asked for output in another language, the words cannot match, so the check is looser.
function groundingThreshold(user) {
  const lang = String(user?.preferredLanguage || 'English')
    .trim()
    .toLowerCase();
  return !lang || lang === 'english' ? 0.75 : 0;
}

// GENERATE STUDY SET (from text, file upload, or audio transcription)
export const generateStudySet = async (req, res) => {
  try {
    const limitHit = await enforceStudySetLimit(req);
    if (limitHit) return res.status(limitHit.status).json(limitHit.body);
    let rawTitle = String(req.body?.title || '')
      .trim()
      .slice(0, 160);
    const course =
      String(req.body?.course || 'General')
        .trim()
        .slice(0, 80) || 'General';
    const source = String(req.body?.source || 'text');
    let content = String(req.body?.content || '');

    if (source === 'youtube') {
      const yt = await extractYouTubeContent(content);
      content = yt.content;
      if (!rawTitle) rawTitle = yt.title.slice(0, 160);
    } else if (source === 'upload') {
      if (!rawTitle) return res.status(400).json({ error: 'Add a title for this study set.' });
      content = await extractUploadedText(content, String(req.body?.filename || rawTitle));
    } else if (source === 'audio') {
      if (!rawTitle) rawTitle = `Recorded Lecture (${new Date().toLocaleDateString()})`;
      content = await transcribeWithOpenAI(
        content,
        String(req.body?.filename || `${rawTitle}.webm`),
        String(req.body?.transcript || '')
      );
    }
    if (!rawTitle) return res.status(400).json({ error: 'Add a title for this study set.' });

    if (content.length > maxExtractedChars) content = content.slice(0, maxExtractedChars);
    if (content.trim().length < 30)
      return res.status(422).json({ error: 'Add at least 30 characters of readable notes to create a study set.' });

    const cleanLines = [
      ...new Set(
        stripRichTextHtml(content)
          .split(/\r?\n|(?<=[.!?])\s+/)
          .map(line => line.replace(/^\s*[-*#\d.)]+\s*/, '').trim())
          .filter(line => line.length >= 12 && line.length <= 1000)
      )
    ].slice(0, 60);
    if (!cleanLines.length)
      return res.status(422).json({ error: 'Add a few clear sentences or bullet points in your notes.' });

    const structuredFallback = buildStructuredStudyDraft({ title: rawTitle, course, content, source, user: req.user });

    // Only course content goes to the model: promos, links and caption noise are removed first.
    const groundedSource = cleanSourceText(content).slice(0, 18000);
    const { text: modelOutput, provider: modelProvider } = await completeWithModelInfo(
      [
        { role: 'system', content: buildStudySetSystemPrompt(buildStudentProfilePrompt(req.user, { grounded: true })) },
        {
          role: 'user',
          content: `Study set title: ${rawTitle}\nCourse: ${course}\nSource type: ${source}\n\nSOURCE MATERIAL (the only allowed source of facts):\n<<<\n${groundedSource}\n>>>\n\nBuild the study set JSON from the SOURCE MATERIAL only.`
        }
      ],
      { json: true, temperature: 0.2, localSystemAddendum: LOCAL_MODEL_ADDENDUM }
    );

    const modelDraft = groundDraftToSource(
      normalizeGeneratedDraft(parseModelJson(modelOutput), rawTitle, cleanLines),
      content,
      { threshold: groundingThreshold(req.user) }
    );
    const learningContent = modelDraft || structuredFallback;

    const now = new Date();
    const draft = {
      user: req.userId,
      userId: req.userId,
      title: rawTitle,
      course,
      description: modelDraft
        ? `Study set built only from your ${source === 'youtube' ? 'video transcript' : source}.`
        : structuredFallback.description,
      color: ['lavender', 'peach', 'blue', 'green', 'yellow'][Math.floor(Math.random() * 5)],
      icon: '✦',
      notes: learningContent.notes,
      cards: learningContent.cards,
      quiz: learningContent.quiz,
      practiceTest: learningContent.practiceTest,
      audioScript: learningContent.audioScript,
      chatHistory: [],
      stats: { cardsLearned: 0, quizHighScore: 0, testScore: 0, lastStudied: now }
    };

    let set;
    if (isDbReady()) set = await StudySet.create(draft);
    else {
      const id = String(++memoryStore.idCounter);
      set = { ...draft, id, _id: id, createdAt: now, updatedAt: now };
      memoryStore.studySets.set(id, set);
    }

    const studySetId = String(set._id || set.id);
    const material = {
      user: req.userId,
      userId: req.userId,
      studySetId,
      filename: String(req.body?.filename || rawTitle).slice(0, 240),
      mimeType: 'text/plain',
      content,
      source: source === 'upload' ? 'upload' : 'notes',
      createdAt: now
    };

    if (isDbReady()) {
      try {
        await StudyMaterial.create(material);
      } catch (error) {
        console.warn('Study set was saved, but its source material index was not:', error.message);
      }
    } else {
      const materialId = String(++memoryStore.idCounter);
      memoryStore.materials.set(materialId, { ...material, id: materialId, _id: materialId });
    }

    res.status(201).json({
      ...(set.toObject?.() || set),
      generationMode: modelDraft ? 'model' : 'local',
      modelProvider: modelDraft ? modelProvider : null
    });
  } catch (err) {
    console.error('Generate set error:', err);
    res.status(err.status || 500).json({ error: err.status ? err.message : 'Could not create study set.' });
  }
};

// LIVE LECTURE: ENHANCE NOTES (combining typed notes + live transcript + user study profile)
export const enhanceLiveLecture = async (req, res) => {
  try {
    let set = null;
    if (isDbReady()) {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Study set not found.' });
      set = await StudySet.findOne({ _id: req.params.id, user: req.userId, deletedAt: null });
    } else {
      set = memoryStore.studySets.get(req.params.id);
      if (set && (set.userId !== req.userId || set.deletedAt)) set = null;
    }
    if (!set) return res.status(404).json({ error: 'Study set not found.' });

    const lectureTitle = String(req.body?.title || 'Live Lecture')
      .trim()
      .slice(0, 160);
    const notesText = stripRichTextHtml(req.body?.notes || '').slice(0, 16000);
    let transcriptText = String(req.body?.transcript || '')
      .trim()
      .slice(0, 20000);
    const audioDataUrl = String(req.body?.audioDataUrl || '');
    if (!transcriptText && /^data:audio\//i.test(audioDataUrl)) {
      try {
        transcriptText = await transcribeWithOpenAI(audioDataUrl, `${lectureTitle}.webm`, '');
      } catch {
        transcriptText = '';
      }
    }
    const combined = [
      notesText ? `Student notes:\n${notesText}` : '',
      transcriptText ? `Live lecture transcript:\n${transcriptText}` : ''
    ]
      .filter(Boolean)
      .join('\n\n');
    if (combined.trim().length < 15) {
      return res
        .status(422)
        .json({ error: 'Type some notes or record speech in your lecture transcript before enhancing.' });
    }

    const aiHtml = await completeWithModel(
      [
        {
          role: 'system',
          content: `You are OnTrack's Live Lecture Note Enhancer. Combine the student's lecture notes and spoken transcript into clear, cleanly structured study notes in clean HTML (use only <h1>, <h2>, <p>, <ul>, <li>, <strong>, <mark style="background-color: #fef08a;"> tags — no markdown code fences). Use only what the student wrote or the lecturer said; do not add outside facts, examples or background.\n\n${GROUNDING_RULES}${buildStudentProfilePrompt(req.user, { grounded: true })}`
        },
        {
          role: 'user',
          content: `Study set: ${set.title}\nLecture title: ${lectureTitle}\n\n${combined.slice(0, 18000)}`
        }
      ],
      { temperature: 0.25 }
    );

    let enhancedNotes = '';
    if (aiHtml) {
      enhancedNotes = aiHtml
        .replace(/^```(?:html)?\s*/i, '')
        .replace(/\s*```$/, '')
        .trim();
    } else {
      const sentences = [
        ...new Set(
          combined
            .replace(/^Student notes:|^Live lecture transcript:/gm, '')
            .split(/\r?\n|(?<=[.!?])\s+/)
            .map(s => s.trim())
            .filter(s => s.length >= 16)
        )
      ].slice(0, 18);
      const escapeHtml = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
      const bullets = sentences
        .map((line, idx) =>
          idx === 0
            ? `<li><mark style="background-color: #fef08a;">${escapeHtml(line)}</mark></li>`
            : `<li>${escapeHtml(line)}</li>`
        )
        .join('');
      const contextLine =
        req.user.specialty || req.user.studyLevel
          ? `<p><em>Tailored for ${escapeHtml([req.user.studyLevel, req.user.specialty].filter(Boolean).join(' · '))}</em></p>`
          : '';
      enhancedNotes = `<h1>${escapeHtml(lectureTitle)} — Enhanced Lecture Notes</h1>${contextLine}<h2>Key Concepts &amp; Takeaways</h2><ul>${bullets || '<li>Review your captured lecture transcript carefully.</li>'}</ul>`;
    }

    res.json({ enhancedNotes, transcript: transcriptText, mode: aiHtml ? 'model' : 'local' });
  } catch (err) {
    console.error('Enhance live lecture error:', err);
    res.status(500).json({ error: 'Could not enhance lecture notes right now.' });
  }
};

// LIVE LECTURE: TURN INTO (flashcards, quiz, notes)
export const convertLiveLecture = async (req, res) => {
  try {
    const target = ['flashcards', 'quiz', 'notes'].includes(req.body?.target) ? req.body.target : 'flashcards';
    let set = null;
    if (isDbReady()) {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Study set not found.' });
      set = await StudySet.findOne({ _id: req.params.id, user: req.userId, deletedAt: null });
    } else {
      set = memoryStore.studySets.get(req.params.id);
      if (set && (set.userId !== req.userId || set.deletedAt)) set = null;
    }
    if (!set) return res.status(404).json({ error: 'Study set not found.' });

    const lectureTitle = String(req.body?.title || 'Live Lecture')
      .trim()
      .slice(0, 160);
    const lectureHtml = String(req.body?.enhancedNotes || req.body?.notes || '');
    const rawCombined = [stripRichTextHtml(lectureHtml), String(req.body?.transcript || '').trim()]
      .filter(Boolean)
      .join('\n\n')
      .slice(0, 20000);
    if (rawCombined.length < 24) {
      return res
        .status(422)
        .json({ error: 'Record speech or type at least a few sentences before converting this lecture.' });
    }

    if (target === 'notes') {
      const appendHtml = lectureHtml.includes('<')
        ? lectureHtml
        : `<h2>${lectureTitle}</h2><p>${rawCombined.replace(/\n+/g, '</p><p>')}</p>`;
      set.notes = [set.notes || '', appendHtml].filter(Boolean).join('\n');
      if (isDbReady()) await set.save();
      else set.updatedAt = new Date();
      return res.json({ studySet: set, message: 'Lecture notes added to your Study Set Notes AI.' });
    }

    const lines = [
      ...new Set(
        rawCombined
          .split(/\r?\n|(?<=[.!?])\s+/)
          .map(l => l.trim())
          .filter(l => l.length >= 16)
      )
    ].slice(0, 20);
    const aiResult = await completeWithModel(
      [
        {
          role: 'system',
          content: `${GROUNDING_RULES}\n\nTurn this live lecture content into ${target === 'flashcards' ? '6-10 concise study flashcards JSON {cards:[{prompt,answer}]}' : '4-6 multiple-choice quiz questions JSON {quiz:[{questionType:"multiple-choice",question,options:[...4],answer:0,explanation}]}'}. Return JSON only.${buildStudentProfilePrompt(req.user, { grounded: true })}`
        },
        { role: 'user', content: `Lecture: ${lectureTitle}\n\n${rawCombined.slice(0, 14000)}` }
      ],
      { json: true, temperature: 0.2, localSystemAddendum: LOCAL_JSON_ADDENDUM }
    );
    const parsed = parseModelJson(aiResult);

    if (target === 'flashcards') {
      let newCards = Array.isArray(parsed?.cards)
        ? parsed.cards
            .slice(0, 12)
            .map(c => ({
              prompt: String(c?.prompt || '').trim(),
              answer: String(c?.answer || '').trim(),
              covered: false,
              mastered: false,
              starred: false,
              repetitionStage: 0
            }))
            .filter(c => c.prompt && c.answer)
        : [];
      if (!newCards.length) {
        newCards = lines.slice(0, 8).map(line => {
          const def = line.match(/^(.{3,80}?)\s*[:—–-]\s+(.{10,})$/);
          const topic = line.split(/\s+/).slice(0, 6).join(' ');
          return {
            prompt: def ? `What is ${def[1].trim()}?` : `What key concept from “${lectureTitle}” covers ${topic}?`,
            answer: def ? def[2].trim() : line,
            covered: false,
            mastered: false,
            starred: false,
            repetitionStage: 0
          };
        });
      }
      set.cards = [...(set.cards || []), ...newCards].slice(0, 200);
      if (isDbReady()) await set.save();
      else set.updatedAt = new Date();
      return res.json({
        studySet: set,
        added: newCards.length,
        message: `Added ${newCards.length} flashcards from "${lectureTitle}".`
      });
    }

    let newQuiz = Array.isArray(parsed?.quiz)
      ? parsed.quiz
          .slice(0, 10)
          .map(q => ({
            questionType: 'multiple-choice',
            question: String(q?.question || '').trim(),
            options: Array.isArray(q?.options)
              ? q.options
                  .slice(0, 4)
                  .map(o => String(o).trim())
                  .filter(Boolean)
              : [],
            answer: Number.isInteger(Number(q?.answer)) ? Number(q.answer) : 0,
            explanation: String(q?.explanation || '').trim()
          }))
          .filter(q => q.question && q.options.length >= 2)
      : [];
    if (!newQuiz.length && lines.length >= 2) {
      newQuiz = lines.slice(0, Math.min(5, lines.length)).map((line, idx) => {
        const distractors = lines.filter((_, j) => j !== idx).slice(0, 3);
        const options = [line, ...distractors];
        return {
          questionType: 'multiple-choice',
          question: `Which takeaway accurately reflects "${lectureTitle}" point ${idx + 1}?`,
          options,
          answer: 0,
          explanation: `Mentioned directly during ${lectureTitle}: ${line}`
        };
      });
    }
    set.quiz = [...(set.quiz || []), ...newQuiz].slice(0, 100);
    if (isDbReady()) await set.save();
    else set.updatedAt = new Date();
    return res.json({
      studySet: set,
      added: newQuiz.length,
      message: `Created ${newQuiz.length} quiz questions from "${lectureTitle}".`
    });
  } catch (err) {
    console.error('Turn-into live lecture error:', err);
    res.status(500).json({ error: 'Could not convert lecture content right now.' });
  }
};
