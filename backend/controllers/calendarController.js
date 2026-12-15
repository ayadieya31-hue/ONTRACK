import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import CalendarEvent from '../models/CalendarEvent.js';
import StudyMaterial from '../models/StudyMaterial.js';
import User from '../models/User.js';
import { secret } from '../middleware/auth.js';
import { isDbReady, memoryStore } from '../config/db.js';
import { DEMO_EMAILS } from '../config/constants.js';
import { extractUploadedText, extractExamDateCandidates } from '../services/generator.js';
import {
  deleteGoogleEvent,
  disconnectGoogleCalendar,
  googleCalendarConfigured,
  googleCalendarRedirectUri,
  storeGoogleRefreshToken,
  syncGoogleEvent
} from '../services/googleCalendar.js';

function resolveAppOrigin(req) {
  const origin = req.get('origin');
  if (origin) return origin.replace(/\/$/, '');
  const referer = req.get('referer');
  if (referer) {
    try {
      return new URL(referer).origin.replace(/\/$/, '');
    } catch {
      /* ignore invalid referer */
    }
  }
  return String(process.env.APP_BASE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
}

export const getGoogleStatus = (req, res) =>
  res.json({
    configured: googleCalendarConfigured(),
    connected: Boolean(req.user.googleCalendarRefreshToken && req.user.googleCalendarSynced)
  });

export const connectGoogleCalendar = (req, res) => {
  if (!googleCalendarConfigured()) return res.redirect('/app/tools/calendar?googleCalendar=setup-required');
  const appOrigin = resolveAppOrigin(req);
  const state = jwt.sign({ sub: req.userId, appOrigin }, secret, {
    expiresIn: '10m',
    audience: 'ontrack-google-calendar'
  });
  const query = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: googleCalendarRedirectUri(req),
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/calendar.events',
    access_type: 'offline',
    prompt: 'consent',
    state
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${query}`);
};

export const handleGoogleCallback = async (req, res) => {
  let appOrigin = process.env.APP_BASE_URL || `${req.protocol}://${req.get('host')}`;
  try {
    const state = jwt.verify(String(req.query.state || ''), secret, { audience: 'ontrack-google-calendar' });
    appOrigin = String(state.appOrigin || appOrigin).replace(/\/$/, '');
    if (req.query.error) return res.redirect(`${appOrigin}/app/tools/calendar?googleCalendar=cancelled`);
    if (!googleCalendarConfigured() || !req.query.code)
      throw new Error('Google Calendar connection could not be completed.');
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(req.query.code),
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: googleCalendarRedirectUri(req),
        grant_type: 'authorization_code'
      })
    });
    const tokenData = await tokenResponse.json().catch(() => ({}));
    const user = isDbReady()
      ? await User.findById(state.sub).select('+googleCalendarRefreshToken _id googleCalendarSynced')
      : memoryStore.users.get(state.sub);
    if (!user) throw new Error('Your OnTrack session could not be found. Please sign in and connect again.');
    const refreshToken = tokenData.refresh_token || user.googleCalendarRefreshToken;
    if (!tokenResponse.ok || !refreshToken)
      throw new Error(
        tokenData.error_description || 'Google did not provide calendar access. Please try connecting again.'
      );
    await storeGoogleRefreshToken(user, refreshToken);
    const events = isDbReady()
      ? await CalendarEvent.find({ user: state.sub }).select('+googleEventId').lean()
      : [...memoryStore.calendarEvents.values()].filter(event => event.userId === state.sub);
    let synced = 0;
    let failed = 0;
    for (const event of events) {
      try {
        await syncGoogleEvent(event, user);
        synced += 1;
      } catch (syncError) {
        failed += 1;
        console.warn('Initial Google Calendar sync failed:', syncError.message);
      }
    }
    return res.redirect(`${appOrigin}/app/tools/calendar?googleCalendar=connected&synced=${synced}&failed=${failed}`);
  } catch (error) {
    console.error('Google Calendar OAuth error:', error.message);
    return res.redirect(`${appOrigin}/app/tools/calendar?googleCalendar=error`);
  }
};

export const disconnectGoogle = async (req, res) => {
  try {
    await disconnectGoogleCalendar(req.user);
    res.json({ ok: true, connected: false });
  } catch {
    res.status(500).json({ error: 'Could not disconnect Google Calendar.' });
  }
};

function createInitialEvents() {
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const inThreeDays = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
  const inFiveDays = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);

  return [
    {
      title: 'Biology: Cellular Respiration Review',
      description: 'Review glycolysis, Krebs cycle, and oxidative phosphorylation flashcards in OnTrack.',
      startDate: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 16, 0),
      endDate: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 17, 30),
      category: 'study',
      syncedToGoogle: true
    },
    {
      title: 'Organic Chemistry Flashcard Milestone',
      description: 'Reaction mechanisms spaced repetition active recall session on OnTrack.',
      startDate: new Date(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate(), 14, 0),
      endDate: new Date(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate(), 15, 0),
      category: 'review',
      syncedToGoogle: true
    },
    {
      title: 'Practice Exam Simulation & QuizFetch',
      description: 'Timed full-length exam simulation to test test-day readiness.',
      startDate: new Date(inThreeDays.getFullYear(), inThreeDays.getMonth(), inThreeDays.getDate(), 10, 0),
      endDate: new Date(inThreeDays.getFullYear(), inThreeDays.getMonth(), inThreeDays.getDate(), 11, 45),
      category: 'quiz',
      syncedToGoogle: true
    },
    {
      title: 'Midterm Examination Milestone',
      description: 'Course Midterm Examination. Bring materials and student ID.',
      startDate: new Date(inFiveDays.getFullYear(), inFiveDays.getMonth(), inFiveDays.getDate(), 9, 0),
      endDate: new Date(inFiveDays.getFullYear(), inFiveDays.getMonth(), inFiveDays.getDate(), 11, 0),
      category: 'exam',
      syncedToGoogle: true
    }
  ];
}

// Syllabus preview
export const previewSyllabus = async (req, res) => {
  try {
    const filename = String(req.body?.filename || '')
      .trim()
      .slice(0, 240);
    const content = String(req.body?.content || '');
    if (!filename) return res.status(400).json({ error: 'Choose a syllabus file.' });
    const extractedText = await extractUploadedText(content, filename);
    const exams = extractExamDateCandidates(extractedText);
    res.json({
      filename,
      exams,
      message: exams.length
        ? `Found ${exams.length} possible exam date${exams.length === 1 ? '' : 's'}. Review them before adding.`
        : 'No exam dates were detected. You can still save the syllabus and add dates manually.'
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.status ? err.message : 'Could not read this syllabus.' });
  }
};

// Syllabus import
export const importSyllabus = async (req, res) => {
  let savedMaterial = null;
  try {
    const filename = String(req.body?.filename || '')
      .trim()
      .slice(0, 240);
    if (!filename) return res.status(400).json({ error: 'Choose a syllabus file.' });
    const extractedText = await extractUploadedText(String(req.body?.content || ''), filename);
    const candidates = Array.isArray(req.body?.exams) ? req.body.exams.slice(0, 25) : [];
    const examEvents = [];
    for (const candidate of candidates) {
      const title = String(candidate?.title || '')
        .trim()
        .slice(0, 180);
      const startDate = new Date(candidate?.startDate);
      if (!title || Number.isNaN(startDate.getTime())) continue;
      examEvents.push({
        user: req.userId,
        userId: req.userId,
        title,
        description: `Added from ${filename}. Review the syllabus for exam coverage details.`,
        startDate,
        endDate: new Date(startDate.getTime() + 60 * 60 * 1000),
        category: 'exam',
        location: 'OnTrack Study Space',
        syncedToGoogle: false
      });
    }

    if (isDbReady()) {
      savedMaterial = await StudyMaterial.create({
        user: req.userId,
        filename: `Syllabus - ${filename}`.slice(0, 240),
        mimeType: 'text/plain',
        content: extractedText,
        source: 'upload'
      });
      const savedEvents = examEvents.length ? await CalendarEvent.insertMany(examEvents) : [];
      if (req.user.googleCalendarRefreshToken && req.user.googleCalendarSynced)
        for (const event of savedEvents)
          await syncGoogleEvent(event, req.user).catch(error =>
            console.warn('Imported exam Google sync failed:', error.message)
          );
      return res.status(201).json({
        material: { id: savedMaterial.id, _id: savedMaterial.id, filename: savedMaterial.filename },
        events: savedEvents,
        message: examEvents.length
          ? `Syllabus saved and ${savedEvents.length} exam date${savedEvents.length === 1 ? '' : 's'} added.`
          : 'Syllabus saved. Add exam dates manually from your calendar.'
      });
    }

    const materialId = String(++memoryStore.idCounter);
    savedMaterial = {
      id: materialId,
      _id: materialId,
      userId: req.userId,
      filename: `Syllabus - ${filename}`.slice(0, 240),
      mimeType: 'text/plain',
      content: extractedText,
      source: 'upload',
      createdAt: new Date()
    };
    memoryStore.materials.set(materialId, savedMaterial);
    const savedEvents = examEvents.map(event => {
      const id = String(++memoryStore.idCounter);
      const item = { ...event, id, _id: id, userId: req.userId, createdAt: new Date() };
      memoryStore.calendarEvents.set(id, item);
      return item;
    });
    if (req.user.googleCalendarRefreshToken && req.user.googleCalendarSynced)
      for (const event of savedEvents)
        await syncGoogleEvent(event, req.user).catch(error =>
          console.warn('Imported exam Google sync failed:', error.message)
        );
    res.status(201).json({
      material: { id: savedMaterial.id, _id: savedMaterial.id, filename: savedMaterial.filename },
      events: savedEvents,
      message: examEvents.length
        ? `Syllabus saved and ${savedEvents.length} exam date${savedEvents.length === 1 ? '' : 's'} added.`
        : 'Syllabus saved. Add exam dates manually from your calendar.'
    });
  } catch (err) {
    if (savedMaterial?._id && isDbReady())
      await StudyMaterial.deleteOne({ _id: savedMaterial._id, user: req.userId }).catch(() => {});
    console.error('Calendar syllabus error:', err);
    res.status(err.status || 500).json({ error: err.status ? err.message : 'Could not save this syllabus.' });
  }
};

// GET all calendar events
export const listEvents = async (req, res) => {
  try {
    let events = [];

    if (isDbReady()) {
      events = await CalendarEvent.find({ user: req.userId }).sort({ startDate: 1 }).lean();
      if (events.length === 0 && DEMO_EMAILS.has(req.user.email)) {
        const seeds = createInitialEvents().map(e => ({ ...e, syncedToGoogle: false, user: req.userId }));
        events = await CalendarEvent.insertMany(seeds);
      }
    } else {
      for (const ev of memoryStore.calendarEvents.values()) {
        if (ev.userId === req.userId) events.push(ev);
      }
      if (events.length === 0 && DEMO_EMAILS.has(req.user.email)) {
        const seeds = createInitialEvents().map(event => ({ ...event, syncedToGoogle: false }));
        for (const s of seeds) {
          const id = String(++memoryStore.idCounter);
          const item = { id, _id: id, userId: req.userId, ...s, createdAt: new Date() };
          memoryStore.calendarEvents.set(id, item);
          events.push(item);
        }
      }
      events.sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
    }

    res.json({
      events,
      googleCalendarSynced: Boolean(req.user.googleCalendarSynced && req.user.googleCalendarRefreshToken),
      googleCalendarConfigured: googleCalendarConfigured(),
      userEmail: req.user.email
    });
  } catch (err) {
    console.error('Fetch calendar error:', err);
    res.status(500).json({ error: 'Could not load calendar events.' });
  }
};

// CREATE calendar event
export const createEvent = async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim();
    const category = ['study', 'review', 'exam', 'milestone', 'quiz'].includes(req.body?.category)
      ? req.body.category
      : 'study';
    const startDate = new Date(req.body?.startDate);
    const endDate = req.body?.endDate ? new Date(req.body.endDate) : new Date(startDate.getTime() + 60 * 60 * 1000);

    if (!title || title.length > 180)
      return res.status(400).json({ error: 'Enter an event title up to 180 characters.' });
    if (description.length > 2000)
      return res.status(400).json({ error: 'Event notes must be 2,000 characters or fewer.' });
    if (!Number.isFinite(startDate.getTime()))
      return res.status(400).json({ error: 'Select a valid start date and time.' });
    if (!Number.isFinite(endDate.getTime()) || endDate <= startDate)
      return res.status(400).json({ error: 'The event end time must be after its start time.' });

    const shouldSyncGoogle = Boolean(req.user.googleCalendarSynced && req.user.googleCalendarRefreshToken);

    let event = null;
    if (isDbReady()) {
      event = await CalendarEvent.create({
        user: req.userId,
        title,
        description,
        startDate,
        endDate,
        category,
        location: 'OnTrack Study Space',
        syncedToGoogle: false
      });
    } else {
      const id = String(++memoryStore.idCounter);
      event = {
        id,
        _id: id,
        userId: req.userId,
        title,
        description,
        startDate,
        endDate,
        category,
        location: 'OnTrack Study Space',
        syncedToGoogle: false,
        createdAt: new Date()
      };
      memoryStore.calendarEvents.set(id, event);
    }

    let syncWarning = '';
    if (shouldSyncGoogle) {
      try {
        await syncGoogleEvent(event, req.user);
      } catch (syncError) {
        syncWarning = syncError.message;
      }
    }
    res.status(201).json({
      event,
      syncedToGoogle: Boolean(event.syncedToGoogle),
      syncWarning,
      message: event.syncedToGoogle ? 'Scheduled and synced with Google Calendar.' : 'Scheduled in OnTrack Study Space.'
    });
  } catch (err) {
    console.error('Create calendar event error:', err);
    res.status(500).json({ error: 'Could not schedule event.' });
  }
};

// UPDATE calendar event
export const updateEvent = async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim();
    const category = ['study', 'review', 'exam', 'milestone', 'quiz'].includes(req.body?.category)
      ? req.body.category
      : 'study';
    const startDate = new Date(req.body?.startDate);
    const endDate = new Date(req.body?.endDate);
    if (!title || title.length > 180)
      return res.status(400).json({ error: 'Enter an event title up to 180 characters.' });
    if (description.length > 2000)
      return res.status(400).json({ error: 'Event notes must be 2,000 characters or fewer.' });
    if (!Number.isFinite(startDate.getTime()))
      return res.status(400).json({ error: 'Select a valid start date and time.' });
    if (!Number.isFinite(endDate.getTime()) || endDate <= startDate)
      return res.status(400).json({ error: 'The event end time must be after its start time.' });

    const updates = { title, description, category, startDate, endDate };
    if (isDbReady()) {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Event not found.' });
      const event = await CalendarEvent.findOneAndUpdate(
        { _id: req.params.id, user: req.userId },
        { $set: updates },
        { new: true, runValidators: true }
      ).lean();
      if (!event) return res.status(404).json({ error: 'Event not found.' });
      if (req.user.googleCalendarRefreshToken && req.user.googleCalendarSynced) {
        try {
          await syncGoogleEvent(event, req.user);
        } catch (syncError) {
          return res.status(202).json({ event, syncWarning: syncError.message });
        }
      }
      return res.json({ event });
    }
    const existing = memoryStore.calendarEvents.get(req.params.id);
    if (!existing || existing.userId !== req.userId) return res.status(404).json({ error: 'Event not found.' });
    const event = { ...existing, ...updates };
    if (req.user.googleCalendarRefreshToken && req.user.googleCalendarSynced) {
      try {
        await syncGoogleEvent(event, req.user);
      } catch (syncError) {
        return res.status(202).json({ event, syncWarning: syncError.message });
      }
    }
    memoryStore.calendarEvents.set(req.params.id, event);
    return res.json({ event });
  } catch (err) {
    console.error('Update calendar event error:', err);
    res.status(500).json({ error: 'Could not update this calendar event.' });
  }
};

// DELETE calendar event
export const deleteEvent = async (req, res) => {
  try {
    if (isDbReady()) {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Event not found.' });
      const event = await CalendarEvent.findOne({ _id: req.params.id, user: req.userId })
        .select('+googleEventId')
        .lean();
      if (!event) return res.status(404).json({ error: 'Event not found.' });
      await deleteGoogleEvent(event, req.user);
      const result = await CalendarEvent.deleteOne({ _id: req.params.id, user: req.userId });
      if (!result.deletedCount) return res.status(404).json({ error: 'Event not found.' });
      return res.json({ ok: true });
    }
    const item = memoryStore.calendarEvents.get(req.params.id);
    if (!item || item.userId !== req.userId) return res.status(404).json({ error: 'Event not found.' });
    await deleteGoogleEvent(item, req.user);
    memoryStore.calendarEvents.delete(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Could not delete event.' });
  }
};

// Toggle Google Calendar sync
export const toggleGoogleSync = async (req, res) => {
  try {
    if (!req.user.googleCalendarRefreshToken || !req.user.googleCalendarSynced)
      return res.status(409).json({
        error: 'Connect your Google account to enable calendar sync.',
        connectUrl: '/api/calendar/google/connect'
      });
    await disconnectGoogleCalendar(req.user);
    if (isDbReady()) await CalendarEvent.updateMany({ user: req.userId }, { $set: { syncedToGoogle: false } });
    else for (const ev of memoryStore.calendarEvents.values()) if (ev.userId === req.userId) ev.syncedToGoogle = false;
    res.json({ ok: true, googleCalendarSynced: false });
  } catch (err) {
    res.status(500).json({ error: 'Could not toggle sync.' });
  }
};

// Sync all
export const syncAllEvents = async (req, res) => {
  try {
    if (!req.user.googleCalendarRefreshToken || !req.user.googleCalendarSynced)
      return res.status(409).json({ error: 'Connect your Google account before syncing.' });
    const events = isDbReady()
      ? await CalendarEvent.find({ user: req.userId }).select('+googleEventId').lean()
      : [...memoryStore.calendarEvents.values()].filter(event => event.userId === req.userId);
    let count = 0;
    const failures = [];
    for (const event of events) {
      try {
        await syncGoogleEvent(event, req.user);
        count += 1;
      } catch (syncError) {
        failures.push({ title: event.title, message: syncError.message });
      }
    }
    res.status(failures.length ? 207 : 200).json({
      ok: !failures.length,
      count,
      failures,
      message: failures.length
        ? `Synced ${count} of ${events.length} calendar items. Some items need another try.`
        : `Synced ${count} calendar item${count === 1 ? '' : 's'} to Google Calendar.`
    });
  } catch (err) {
    res.status(500).json({ error: 'Could not sync events.' });
  }
};

// Export .ics calendar feed
export const exportIcs = async (req, res) => {
  try {
    let events = [];
    if (isDbReady()) {
      events = await CalendarEvent.find({ user: req.userId }).lean();
    } else {
      for (const ev of memoryStore.calendarEvents.values()) {
        if (ev.userId === req.userId) events.push(ev);
      }
    }

    const formatIcsDate = date =>
      new Date(date)
        .toISOString()
        .replace(/[-:]/g, '')
        .replace(/\.\d{3}/, '');

    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//OnTrack//Study Calendar//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:OnTrack Study Schedule',
      'X-WR-TIMEZONE:UTC'
    ];

    events.forEach(ev => {
      const escapeText = value =>
        String(value || '')
          .replace(/\\/g, '\\\\')
          .replace(/\r?\n/g, '\\n')
          .replace(/,/g, '\\,')
          .replace(/;/g, '\\;');
      const isStudySession = ev.category === 'study' && ev.itemType !== 'task';
      ics.push(
        'BEGIN:VEVENT',
        `UID:${ev._id || ev.id}@ontrack.study`,
        `DTSTAMP:${formatIcsDate(new Date())}`,
        `DTSTART:${formatIcsDate(ev.startDate)}`,
        `DTEND:${formatIcsDate(ev.endDate)}`,
        `SUMMARY:${escapeText(ev.title)}`,
        `DESCRIPTION:${escapeText(ev.description || '')}`,
        `LOCATION:${escapeText(ev.location || 'OnTrack Study Space')}`,
        `STATUS:CONFIRMED`,
        'BEGIN:VALARM',
        isStudySession ? 'TRIGGER:-PT10M' : 'TRIGGER:-P1D',
        'ACTION:DISPLAY',
        `DESCRIPTION:${isStudySession ? 'OnTrack study session starts in 10 minutes' : 'OnTrack academic deadline tomorrow'}`,
        'END:VALARM',
        ...(!isStudySession
          ? [
              'BEGIN:VALARM',
              'TRIGGER:-PT1H',
              'ACTION:DISPLAY',
              'DESCRIPTION:OnTrack academic deadline in one hour',
              'END:VALARM',
              'BEGIN:VALARM',
              'TRIGGER:PT0S',
              'ACTION:DISPLAY',
              'DESCRIPTION:OnTrack academic deadline is now',
              'END:VALARM'
            ]
          : [
              'BEGIN:VALARM',
              'TRIGGER:PT0S',
              'ACTION:DISPLAY',
              'DESCRIPTION:OnTrack study session is starting',
              'END:VALARM'
            ]),
        'END:VEVENT'
      );
    });

    ics.push('END:VCALENDAR');

    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="ontrack-schedule.ics"');
    res.send(ics.join('\r\n'));
  } catch (err) {
    res.status(500).json({ error: 'Could not export calendar feed.' });
  }
};
