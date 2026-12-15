import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar.jsx';
import TopBar from '../components/TopBar.jsx';
import UploadModal from '../components/UploadModal.jsx';
import Icon from '../components/Icon.jsx';
import { useAuth } from '../context/AuthContext.jsx';

import { apiFetch } from '../api/client.js';
import { hasPlan } from '../utils/plans.js';
const HOUR_HEIGHT = 64;
const FIRST_HOUR = 7;
const LAST_HOUR = 22;
const HOURS = Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, index) => FIRST_HOUR + index);
const CATEGORY_NAMES = {
  study: 'Study session',
  review: 'Review',
  exam: 'Exam',
  milestone: 'Milestone',
  quiz: 'Quiz',
  assignment: 'Assignment'
};
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function dateAt(date, day = date.getDate()) {
  return new Date(date.getFullYear(), date.getMonth(), day);
}
function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function eventOverlapsDay(event, date) {
  const start = new Date(event.startDate).getTime();
  const end = new Date(event.endDate).getTime();
  const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const nextDayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
  return Number.isFinite(start) && Number.isFinite(end) && end > dayStart && start < nextDayStart;
}
function startOfWeek(date, monday = false) {
  const day = date.getDay();
  return dateAt(date, date.getDate() - ((day + (monday ? 6 : 0)) % 7));
}
function daysForView(date, view, monday = false) {
  if (view === 'day') return [dateAt(date)];
  if (view === 'month') {
    const first = new Date(date.getFullYear(), date.getMonth(), 1);
    const start = startOfWeek(first, monday);
    return Array.from({ length: 42 }, (_, index) => dateAt(start, start.getDate() + index));
  }
  const start = startOfWeek(date, monday);
  return Array.from({ length: 7 }, (_, index) => dateAt(start, start.getDate() + index));
}
function shiftDate(date, view, direction) {
  const next = dateAt(date);
  if (view === 'day') next.setDate(next.getDate() + direction);
  else if (view === 'month') next.setMonth(next.getMonth() + direction, 1);
  else next.setDate(next.getDate() + direction * 7);
  return next;
}
function timeLabel(hour, format24 = false) {
  if (format24) return `${String(hour).padStart(2, '0')}:00`;
  const suffix = hour < 12 ? 'AM' : 'PM';
  const value = hour % 12 || 12;
  return `${value} ${suffix}`;
}
function monthLabel(date, year = true) {
  return new Intl.DateTimeFormat('en-US', { month: 'long', ...(year ? { year: 'numeric' } : {}) }).format(date);
}
function visibleRangeLabel(date, view, monday) {
  if (view === 'month') return monthLabel(date);
  if (view === 'day')
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }).format(date);
  const start = startOfWeek(date, monday);
  const end = dateAt(start, start.getDate() + 6);
  const startMonth = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(start);
  const endMonth = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(end);
  if (start.getMonth() === end.getMonth())
    return `${startMonth} ${start.getDate()} – ${end.getDate()}, ${end.getFullYear()}`;
  return `${startMonth} ${start.getDate()} – ${endMonth} ${end.getDate()}, ${end.getFullYear()}`;
}
function localInputDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export default function CalendarPage() {
  const navigate = useNavigate();
  const { user, loading: authLoading, refresh: refreshAuth } = useAuth();
  const [events, setEvents] = useState([]);
  const [sets, setSets] = useState([]);
  const [courses, setCourses] = useState([]);
  const [academicSummary, setAcademicSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [view, setView] = useState(() => (window.innerWidth <= 700 ? 'day' : 'week'));
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [miniMonth, setMiniMonth] = useState(() => new Date());
  const [showSettings, setShowSettings] = useState(false);
  const [mondayStart, setMondayStart] = useState(
    () => window.localStorage.getItem('ontrack-calendar-monday-start') === 'true'
  );
  const [format24, setFormat24] = useState(() => window.localStorage.getItem('ontrack-calendar-24h') === 'true');
  const [eventModal, setEventModal] = useState(false);
  const [eventCategory, setEventCategory] = useState('study');
  const [taskMode, setTaskMode] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [syllabusOpen, setSyllabusOpen] = useState(false);
  const [syllabusFile, setSyllabusFile] = useState(null);
  const [syllabusContent, setSyllabusContent] = useState('');
  const [syllabusExams, setSyllabusExams] = useState([]);
  const [syllabusError, setSyllabusError] = useState('');
  const [syllabusBusy, setSyllabusBusy] = useState(false);
  const [chatOpen, setChatOpen] = useState(() => {
    const saved = window.localStorage.getItem('ontrack-calendar-chat-open');
    return saved === null ? window.innerWidth > 1220 : saved === 'true';
  });
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [remindersEnabled, setRemindersEnabled] = useState(
    () => window.localStorage.getItem('ontrack-calendar-reminders') === 'true'
  );
  const [notificationPermission, setNotificationPermission] = useState(() =>
    'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [googleCalendarConnected, setGoogleCalendarConnected] = useState(false);
  const [googleCalendarConfigured, setGoogleCalendarConfigured] = useState(false);
  const [guided, setGuided] = useState(true);
  const chatBottomRef = React.useRef(null);
  const calendarHeadingsRef = React.useRef(null);
  const calendarTimeScrollRef = React.useRef(null);
  const [form, setForm] = useState(() => ({
    title: '',
    category: 'study',
    date: localInputDate(new Date()),
    time: '14:00',
    duration: '60',
    description: '',
    course: '',
    difficulty: '3',
    priority: 'normal',
    estimatedMinutes: '60'
  }));

  useEffect(() => {
    if (authLoading) return undefined;
    if (!user) return undefined; // signed-out visitors are redirected by <ProtectedRoute>
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [calendarResponse, setsResponse, coursesResponse, academicResponse] = await Promise.all([
          apiFetch('/api/calendar/events', { credentials: 'same-origin' }),
          apiFetch('/api/study-sets?view=summary', { credentials: 'same-origin' }),
          apiFetch('/api/academic/courses', { credentials: 'same-origin' }),
          apiFetch('/api/academic/summary', { credentials: 'same-origin' })
        ]);
        const [calendarData, setsData, coursesData, academicData] = await Promise.all([
          calendarResponse.json(),
          setsResponse.json(),
          coursesResponse.json(),
          academicResponse.json()
        ]);
        if (!calendarResponse.ok) throw new Error(calendarData.error || 'Could not load your calendar.');
        if (!setsResponse.ok) throw new Error(setsData.error || 'Could not load your study sets.');
        if (active) {
          setEvents(Array.isArray(calendarData.events) ? calendarData.events : []);
          setSets(Array.isArray(setsData) ? setsData : []);
          setCourses(Array.isArray(coursesData) ? coursesData : []);
          setGoogleCalendarConnected(Boolean(calendarData.googleCalendarSynced));
          setGoogleCalendarConfigured(Boolean(calendarData.googleCalendarConfigured));
          if (academicResponse.ok) setAcademicSummary(academicData);
        }
      } catch (loadError) {
        if (active) setError(loadError.message || 'Could not load your calendar.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [authLoading, user, navigate]);

  useEffect(() => {
    window.localStorage.setItem('ontrack-calendar-monday-start', String(mondayStart));
  }, [mondayStart]);
  useEffect(() => {
    window.localStorage.setItem('ontrack-calendar-24h', String(format24));
  }, [format24]);
  useEffect(() => {
    window.localStorage.setItem('ontrack-calendar-chat-open', String(chatOpen));
  }, [chatOpen]);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const result = params.get('googleCalendar');
    if (!result) return;
    if (result === 'connected') {
      const failed = Number(params.get('failed') || 0);
      setNotice(
        `Google Calendar connected. ${params.get('synced') || 0} existing item(s) synced.${failed ? ` ${failed} item(s) need a manual retry from calendar settings.` : ''}`
      );
      refreshAuth();
    } else if (result === 'setup-required')
      setError(
        'Google Calendar needs GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and an authorized OAuth redirect URI configured on the server.'
      );
    else if (result === 'error')
      setError(
        'Google Calendar could not finish connecting. Check the OAuth credentials and authorized redirect URI, then try again.'
      );
    else if (result === 'cancelled') setNotice('Google Calendar connection was cancelled.');
    window.history.replaceState({}, '', `${window.location.pathname}${window.location.hash}`);
    // Runs once after the Google OAuth redirect; refreshAuth is a stable callback.
  }, [refreshAuth]);
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [chatMessages, chatBusy, chatOpen]);
  useEffect(() => {
    const headings = calendarHeadingsRef.current;
    const grid = calendarTimeScrollRef.current;
    if (!headings || !grid || view === 'month') return undefined;
    const syncHeadings = () => {
      if (headings.scrollLeft !== grid.scrollLeft) headings.scrollLeft = grid.scrollLeft;
    };
    const syncGrid = () => {
      if (grid.scrollLeft !== headings.scrollLeft) grid.scrollLeft = headings.scrollLeft;
    };
    grid.addEventListener('scroll', syncHeadings, { passive: true });
    headings.addEventListener('scroll', syncGrid, { passive: true });
    return () => {
      grid.removeEventListener('scroll', syncHeadings);
      headings.removeEventListener('scroll', syncGrid);
    };
  }, [view]);

  const visibleDays = useMemo(() => daysForView(selectedDate, view, mondayStart), [selectedDate, view, mondayStart]);
  const monthDays = useMemo(() => daysForView(miniMonth, 'month', mondayStart), [miniMonth, mondayStart]);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local time';
  const currentEvents = useMemo(() => {
    return events.filter(event => visibleDays.some(day => eventOverlapsDay(event, day)));
  }, [events, visibleDays]);
  const formDate = form.date || localInputDate(selectedDate);

  function chooseDate(date) {
    setSelectedDate(dateAt(date));
    setMiniMonth(new Date(date.getFullYear(), date.getMonth(), 1));
  }
  function moveRange(direction) {
    const next = shiftDate(selectedDate, view, direction);
    setSelectedDate(next);
    if (next.getMonth() !== miniMonth.getMonth() || next.getFullYear() !== miniMonth.getFullYear())
      setMiniMonth(new Date(next.getFullYear(), next.getMonth(), 1));
  }
  function openAdd(category = 'study', date = selectedDate, time = '14:00') {
    setEditingEvent(null);
    setTaskMode(false);
    setEventCategory(category);
    setForm({
      title: '',
      category,
      date: localInputDate(date),
      time,
      duration: '60',
      description: '',
      course: '',
      difficulty: '3',
      priority: 'normal',
      estimatedMinutes: '60'
    });
    setEventModal(true);
  }
  function openAddTask(category = 'assignment', date = selectedDate, time = '14:00') {
    setEditingEvent(null);
    setTaskMode(true);
    setEventCategory(category);
    setForm({
      title: '',
      category,
      date: localInputDate(date),
      time,
      duration: '60',
      description: '',
      course: '',
      difficulty: '3',
      priority: 'normal',
      estimatedMinutes: '60'
    });
    setEventModal(true);
  }
  function openEdit(event) {
    const start = new Date(event.startDate);
    const end = new Date(event.endDate);
    const duration = Math.max(30, Math.round((end - start) / 60_000));
    setEditingEvent(event);
    setTaskMode(event.itemType === 'task');
    setEventCategory(event.category || 'study');
    setForm({
      title: event.title || '',
      category: event.category || 'study',
      date: localInputDate(start),
      time: `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`,
      duration: String([30, 45, 60, 90, 120].includes(duration) ? duration : 60),
      description: event.description || '',
      course: event.course || '',
      difficulty: String(event.difficulty || 3),
      priority: event.priority || 'normal',
      estimatedMinutes: String(event.estimatedMinutes || 60)
    });
    setEventModal(true);
    setSelectedEvent(null);
  }
  function closeEventModal() {
    if (!busy) {
      setEventModal(false);
      setEditingEvent(null);
    }
  }
  async function refreshAcademicData() {
    const [calendarResponse, summaryResponse] = await Promise.all([
      apiFetch('/api/calendar/events', { credentials: 'same-origin' }),
      apiFetch('/api/academic/summary', { credentials: 'same-origin' })
    ]);
    const [calendarData, summary] = await Promise.all([calendarResponse.json(), summaryResponse.json()]);
    if (calendarResponse.ok) setEvents(Array.isArray(calendarData.events) ? calendarData.events : []);
    if (summaryResponse.ok) setAcademicSummary(summary);
  }
  async function createEvent(event) {
    event.preventDefault();
    const [year, month, day] = formDate.split('-').map(Number);
    const [hours, minutes] = form.time.split(':').map(Number);
    const start = new Date(year, month - 1, day, hours, minutes);
    const durationMinutes = Number(form.duration || 60);
    if (
      !Number.isFinite(start.getTime()) ||
      !Number.isFinite(durationMinutes) ||
      durationMinutes < 15 ||
      durationMinutes > 1440
    ) {
      setError('Choose a valid date, start time, and duration.');
      return;
    }
    const end = new Date(start.getTime() + durationMinutes * 60_000);
    setBusy(true);
    setError('');
    try {
      const eventId = editingEvent?._id || editingEvent?.id;
      const response = await apiFetch(
        taskMode
          ? editingEvent
            ? `/api/academic/tasks/${eventId}`
            : '/api/academic/tasks'
          : editingEvent
            ? `/api/calendar/events/${eventId}`
            : '/api/calendar/events',
        {
          method: editingEvent ? 'PUT' : 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: form.title.trim(),
            category: eventCategory,
            description: form.description.trim(),
            startDate: start.toISOString(),
            endDate: end.toISOString(),
            dueDate: start.toISOString(),
            course: form.course,
            difficulty: Number(form.difficulty),
            priority: form.priority,
            estimatedMinutes: Number(form.estimatedMinutes),
            timeZone: timezone
          })
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save this event.');
      const saved = taskMode ? data.task : data.event;
      if (!saved) throw new Error('The calendar did not return the saved item.');
      if (taskMode) await refreshAcademicData();
      else
        setEvents(previous =>
          [...previous.filter(item => (item._id || item.id) !== (saved._id || saved.id)), saved].sort(
            (a, b) => new Date(a.startDate) - new Date(b.startDate)
          )
        );
      window.dispatchEvent(new Event('ontrack-calendar-events-updated'));
      setSelectedDate(dateAt(start));
      setMiniMonth(new Date(start.getFullYear(), start.getMonth(), 1));
      setEventModal(false);
      setEditingEvent(null);
      setNotice(
        taskMode
          ? `${editingEvent ? 'Task updated' : 'Academic task added'}; your study plan was adapted.`
          : editingEvent
            ? 'Calendar event updated.'
            : `${CATEGORY_NAMES[eventCategory]} added to your calendar.`
      );
      window.setTimeout(() => setNotice(''), 3500);
    } catch (createError) {
      setError(createError.message || 'Could not save this event.');
    } finally {
      setBusy(false);
    }
  }
  const isPaidPlan = hasPlan(user, 'premium');

  function openSyllabus() {
    if (!isPaidPlan) {
      window.dispatchEvent(
        new CustomEvent('ontrack-open-upgrade', {
          detail: { reason: 'Syllabus Exam Extractor requires OnTrack Premium.' }
        })
      );
      return;
    }
    setSyllabusFile(null);
    setSyllabusContent('');
    setSyllabusExams([]);
    setSyllabusError('');
    setSyllabusOpen(true);
  }
  async function readSyllabus(file) {
    if (!file) return;
    setSyllabusFile(file);
    setSyllabusExams([]);
    setSyllabusError('');
    setSyllabusBusy(true);
    try {
      if (file.size > 8 * 1024 * 1024) throw new Error('Choose a file smaller than 8 MB.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = '';
      for (let offset = 0; offset < bytes.length; offset += 0x8000)
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
      const content = `data:${file.type || 'application/octet-stream'};base64,${btoa(binary)}`;
      setSyllabusContent(content);
      const response = await apiFetch('/api/calendar/syllabus/preview', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: file.name, content })
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 403 && data.code === 'PLAN_REQUIRED')
          window.dispatchEvent(new CustomEvent('ontrack-open-upgrade', { detail: { reason: data.error } }));
        throw new Error(data.error || 'Could not read this syllabus.');
      }
      setSyllabusExams((data.exams || []).map(exam => ({ ...exam, selected: true })));
      if (!data.exams?.length)
        setSyllabusError(data.message || 'No exam dates detected. You can still save this syllabus.');
    } catch (readError) {
      setSyllabusError(readError.message || 'Could not read this syllabus.');
    } finally {
      setSyllabusBusy(false);
    }
  }
  async function saveSyllabus() {
    if (!syllabusFile || !syllabusContent || syllabusBusy) return;
    setSyllabusBusy(true);
    setSyllabusError('');
    try {
      const exams = syllabusExams
        .filter(exam => exam.selected)
        .map(exam => ({ title: exam.title, startDate: new Date(`${exam.date}T09:00:00`).toISOString() }));
      const response = await apiFetch('/api/calendar/syllabus', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: syllabusFile.name, content: syllabusContent, exams })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save this syllabus.');
      setEvents(previous =>
        [...previous, ...(data.events || [])].sort((a, b) => new Date(a.startDate) - new Date(b.startDate))
      );
      setSyllabusOpen(false);
      setNotice(data.message || 'Syllabus saved to your materials.');
      window.setTimeout(() => setNotice(''), 4000);
    } catch (saveError) {
      setSyllabusError(saveError.message || 'Could not save this syllabus.');
    } finally {
      setSyllabusBusy(false);
    }
  }
  async function deleteEvent(event) {
    setBusy(true);
    setError('');
    try {
      const id = event._id || event.id;
      const response = await apiFetch(
        event.itemType === 'task'
          ? `/api/academic/tasks/${id}?timeZone=${encodeURIComponent(timezone)}`
          : `/api/calendar/events/${id}`,
        { method: 'DELETE', credentials: 'same-origin' }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not remove this event.');
      if (event.itemType === 'task') await refreshAcademicData();
      else setEvents(previous => previous.filter(item => (item._id || item.id) !== (event._id || event.id)));
      window.dispatchEvent(new Event('ontrack-calendar-events-updated'));
      setSelectedEvent(null);
      setNotice('Event removed from your calendar.');
      window.setTimeout(() => setNotice(''), 3500);
    } catch (deleteError) {
      setError(deleteError.message || 'Could not remove this event.');
    } finally {
      setBusy(false);
    }
  }
  async function sendToSparky(event) {
    event.preventDefault();
    const message = chatInput.trim();
    if (!message || chatBusy) return;
    setChatInput('');
    setChatMessages(previous => [...previous, { role: 'user', text: message }]);
    setChatBusy(true);
    try {
      const response = await apiFetch('/api/tutor/chat', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          setId: sets[0]?._id || sets[0]?.id,
          context: 'academic-planner',
          timeZone: timezone
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Sparky is unavailable right now.');
      setChatMessages(previous => [...previous, { role: 'assistant', text: data.reply }]);
    } catch (chatError) {
      setChatMessages(previous => [
        ...previous,
        { role: 'assistant', text: chatError.message || 'Sparky could not connect.' }
      ]);
    } finally {
      setChatBusy(false);
    }
  }
  async function shareCalendar() {
    const shareData = {
      title: 'My OnTrack Calendar',
      text: 'View my OnTrack study calendar.',
      url: window.location.href
    };
    try {
      if (navigator.share) await navigator.share(shareData);
      else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(window.location.href);
        setNotice('Calendar link copied.');
        window.setTimeout(() => setNotice(''), 3000);
      } else setNotice('Use your browser address bar to copy this calendar link.');
    } catch (shareError) {
      if (shareError.name !== 'AbortError') setNotice('Calendar link could not be shared from this browser.');
    }
  }
  async function enableReminders() {
    if (!('Notification' in window)) {
      setNotice(
        'This browser does not support desktop notifications. Upcoming reminders will still appear in your calendar.'
      );
      return;
    }
    const permission =
      Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    setNotificationPermission(permission);
    if (permission !== 'granted') {
      setError(
        permission === 'denied'
          ? 'Notifications are blocked in your browser settings. Allow them for OnTrack to receive calendar reminders.'
          : 'Browser notification permission was not granted.'
      );
      return;
    }
    setRemindersEnabled(true);
    window.localStorage.setItem('ontrack-calendar-reminders', 'true');
    window.dispatchEvent(new Event('ontrack-calendar-reminder-change'));
    setNotice(
      'Reminders are on across OnTrack: deadlines and exams get advance alerts, and study sessions get a 10-minute and start-time alert while the app is open.'
    );
    window.setTimeout(() => setNotice(''), 6000);
  }
  function disableReminders() {
    setRemindersEnabled(false);
    window.localStorage.setItem('ontrack-calendar-reminders', 'false');
    window.dispatchEvent(new Event('ontrack-calendar-reminder-change'));
    setNotice('Calendar reminders are paused.');
    window.setTimeout(() => setNotice(''), 3000);
  }
  async function toggleGoogleCalendar() {
    if (!googleCalendarConnected) {
      if (!googleCalendarConfigured) {
        setError(
          'Google Calendar sync needs OAuth credentials configured by the app administrator. You can still export the .ics calendar file.'
        );
        return;
      }
      window.location.assign('/api/calendar/google/connect');
      return;
    }
    try {
      const response = await apiFetch('/api/calendar/google/disconnect', {
        method: 'POST',
        credentials: 'same-origin'
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not disconnect Google Calendar.');
      setGoogleCalendarConnected(false);
      setNotice('Google Calendar disconnected. Events already copied to Google remain in that calendar.');
      window.setTimeout(() => setNotice(''), 5000);
    } catch (disconnectError) {
      setError(disconnectError.message);
    }
  }
  async function adaptStudyPlan() {
    if (!isPaidPlan) {
      window.dispatchEvent(
        new CustomEvent('ontrack-open-upgrade', {
          detail: { reason: 'Adaptive AI Study Schedule requires OnTrack Premium.' }
        })
      );
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await apiFetch('/api/academic/schedule/adapt', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timeZone: timezone })
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 403 && data.code === 'PLAN_REQUIRED')
          window.dispatchEvent(new CustomEvent('ontrack-open-upgrade', { detail: { reason: data.error } }));
        throw new Error(data.error || 'Could not adapt your study plan.');
      }
      await refreshAcademicData();
      const missed = data.unscheduledTasks?.length
        ? ` ${data.unscheduledTasks.length} task${data.unscheduledTasks.length === 1 ? '' : 's'} still need more available time.`
        : '';
      setNotice(`${data.message}${missed}`);
    } catch (scheduleError) {
      setError(scheduleError.message);
    } finally {
      setBusy(false);
    }
  }
  async function completeTask(task) {
    setBusy(true);
    setError('');
    try {
      const response = await apiFetch(`/api/academic/tasks/${task._id || task.id}/complete`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timeZone: timezone })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not complete this task.');
      setSelectedEvent(null);
      await refreshAcademicData();
      setNotice('Task completed; your remaining plan was adapted.');
    } catch (completeError) {
      setError(completeError.message);
    } finally {
      setBusy(false);
    }
  }
  async function saveAvailability(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await apiFetch('/api/academic/availability', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ availability: academicSummary?.availability || [], timeZone: timezone })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save your study availability.');
      await refreshAcademicData();
      setNotice(`Availability saved. ${data.scheduledSessions} study sessions are now on your plan.`);
    } catch (availabilityError) {
      setError(availabilityError.message);
    } finally {
      setBusy(false);
    }
  }
  function setAvailability(dayOfWeek, patch) {
    const current =
      academicSummary?.availability?.length === 7
        ? academicSummary.availability
        : WEEKDAYS.map((_, day) => ({
            dayOfWeek: day,
            start: day === 0 || day === 6 ? '10:00' : '17:00',
            end: day === 0 || day === 6 ? '13:00' : '21:00',
            enabled: day !== 0
          }));
    setAcademicSummary(summary => ({
      ...(summary || {}),
      availability: current.map(day => (day.dayOfWeek === dayOfWeek ? { ...day, ...patch } : day))
    }));
  }

  const monthName = monthLabel(miniMonth);
  const weekLabels = mondayStart ? ['M', 'T', 'W', 'T', 'F', 'S', 'S'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const availabilityDraft =
    academicSummary?.availability?.length === 7
      ? [...academicSummary.availability].sort((a, b) => a.dayOfWeek - b.dayOfWeek)
      : WEEKDAYS.map((_, dayOfWeek) => ({
          dayOfWeek,
          start: dayOfWeek === 0 || dayOfWeek === 6 ? '10:00' : '17:00',
          end: dayOfWeek === 0 || dayOfWeek === 6 ? '13:00' : '21:00',
          enabled: dayOfWeek !== 0
        }));
  const nextReminders = events
    .filter(
      item =>
        item.status !== 'completed' &&
        new Date(item.startDate).getTime() > Date.now() &&
        (item.itemType === 'task' || item.category === 'exam' || item.category === 'study')
    )
    .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))
    .slice(0, 3);

  return (
    <div
      className={`platform-shell student-app-shell calendar-platform-shell ${chatOpen ? 'chat-open' : 'chat-closed'}`}
    >
      <Sidebar onOpenUpload={() => setUploadOpen(true)} />
      <main className="platform-main calendar-platform-main">
        <TopBar context="Calendar" onOpenUpload={() => setUploadOpen(true)} onShare={shareCalendar} />
        <div className="calendar-toolbar">
          <div className="calendar-date-controls">
            <button type="button" className="calendar-today-button" onClick={() => chooseDate(new Date())}>
              Today
            </button>
            <button type="button" className="calendar-arrow-button" aria-label="Previous" onClick={() => moveRange(-1)}>
              <Icon name="chevronLeft" />
            </button>
            <button type="button" className="calendar-arrow-button" aria-label="Next" onClick={() => moveRange(1)}>
              <Icon name="chevronRight" />
            </button>
            <h1>{visibleRangeLabel(selectedDate, view, mondayStart)}</h1>
          </div>
          <div className="calendar-toolbar-actions">
            <div className="calendar-view-switch" role="tablist" aria-label="Calendar view">
              {['day', 'week', 'month'].map(option => (
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === option}
                  className={view === option ? 'active' : ''}
                  key={option}
                  onClick={() => setView(option)}
                >
                  {option[0].toUpperCase() + option.slice(1)}
                </button>
              ))}
            </div>
            <button type="button" className="calendar-add-button" onClick={() => openAdd()}>
              <Icon name="plus" size={16} /> Add
            </button>
            <button
              type="button"
              className={`calendar-settings-button ${showSettings ? 'active' : ''}`}
              aria-label="Calendar settings"
              aria-expanded={showSettings}
              onClick={() => setShowSettings(open => !open)}
            >
              <Icon name="settings" />
            </button>
          </div>
        </div>
        {error && (
          <div className="calendar-alert" role="alert">
            {error}
            <button type="button" onClick={() => setError('')}>
              Dismiss
            </button>
          </div>
        )}
        {notice && (
          <div className="calendar-notice" role="status">
            {notice}
          </div>
        )}
        <div className="calendar-workspace">
          <aside className="calendar-left-panel">
            <div className="calendar-mini-heading">
              <h2>{monthName}</h2>
              <div>
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() => setMiniMonth(date => new Date(date.getFullYear(), date.getMonth() - 1, 1))}
                >
                  ‹
                </button>
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() => setMiniMonth(date => new Date(date.getFullYear(), date.getMonth() + 1, 1))}
                >
                  ›
                </button>
              </div>
            </div>
            <div className="calendar-mini-grid" aria-label={monthName}>
              {weekLabels.map((label, index) => (
                <span className="calendar-mini-weekday" key={`${label}-${index}`}>
                  {label}
                </span>
              ))}
              {monthDays.map((day, index) => (
                <button
                  type="button"
                  key={`${dateKey(day)}-${index}`}
                  aria-label={new Intl.DateTimeFormat('en-US', { dateStyle: 'full' }).format(day)}
                  aria-pressed={dateKey(day) === dateKey(selectedDate)}
                  className={`calendar-mini-day ${day.getMonth() !== miniMonth.getMonth() ? 'outside' : ''} ${dateKey(day) === dateKey(selectedDate) ? 'selected' : ''} ${dateKey(day) === dateKey(new Date()) ? 'today' : ''}`}
                  onClick={() => chooseDate(day)}
                >
                  {day.getDate()}
                </button>
              ))}
            </div>
            <div className="calendar-sidebar-tools">
              <a
                className="calendar-export-button"
                href="/api/calendar/export.ics"
                download="ontrack-study-calendar.ics"
              >
                <Icon name="download" size={15} /> Export calendar
              </a>
              <button type="button" className="calendar-connect-button" onClick={toggleGoogleCalendar}>
                <Icon name={googleCalendarConnected ? 'check' : 'arrowUpRight'} size={15} />{' '}
                {googleCalendarConnected ? 'Google Calendar · Disconnect' : 'Connect Google Calendar'}
              </button>
            </div>
            <section className="calendar-syllabus-card">
              <div className="calendar-side-card-heading">
                <span className="calendar-syllabus-icon">
                  <Icon name="bookOpen" size={17} />
                </span>
                <h2>Upload your syllabus</h2>
              </div>
              <p>We’ll find possible exam dates in your syllabus for you to review.</p>
              {sets.slice(0, 2).map((set, index) => (
                <button
                  type="button"
                  className="calendar-set-shortcut"
                  key={set._id || set.id}
                  onClick={() => navigate(`/app/sets/${set._id || set.id}`)}
                >
                  <span className={`calendar-set-mark tone-${index}`}>
                    <Icon name="bookOpen" size={15} />
                  </span>
                  <span>{set.title || 'Study set'}</span>
                  <b>
                    <Icon name="arrowUpRight" size={14} />
                  </b>
                </button>
              ))}
              <button type="button" className="calendar-new-set-button" onClick={openSyllabus}>
                <Icon name="plus" size={15} /> Upload syllabus
                {!isPaidPlan && <span className="pro-lock-pill">PRO</span>}
              </button>
              <button type="button" className="calendar-new-set-button secondary" onClick={() => setUploadOpen(true)}>
                <Icon name="plus" size={15} /> Add a study set
              </button>
            </section>
            <section className="calendar-syllabus-card calendar-academic-card">
              <div className="calendar-side-card-heading">
                <span className="calendar-syllabus-icon">
                  <Icon name="chart" size={17} />
                </span>
                <h2>Academic workload</h2>
              </div>
              {academicSummary ? (
                <>
                  <p>
                    {academicSummary.workload.pendingTasks} pending · {academicSummary.workload.pendingWorkloadHours}{' '}
                    hours estimated
                  </p>
                  <p>
                    {academicSummary.workload.overdueTasks} overdue · {academicSummary.workload.overloadedDays}{' '}
                    overloaded days in the next 2 weeks
                  </p>
                  <p>{academicSummary.analytics.completionRate}% of tasks completed</p>
                </>
              ) : (
                <p>Loading your task and study data…</p>
              )}
              <button type="button" className="calendar-new-set-button" onClick={() => openAddTask()}>
                <Icon name="plus" size={15} /> Add academic task
              </button>
              <button
                type="button"
                className="calendar-new-set-button secondary"
                onClick={adaptStudyPlan}
                disabled={busy}
              >
                <Icon name="refresh" size={15} /> Adapt study plan
                {!isPaidPlan && <span className="pro-lock-pill">PRO</span>}
              </button>
            </section>
            <section className="calendar-syllabus-card calendar-reminders-card">
              <div className="calendar-side-card-heading">
                <span className="calendar-syllabus-icon">
                  <Icon name="bell" size={17} />
                </span>
                <h2>Calendar reminders</h2>
              </div>
              <p>
                {remindersEnabled && notificationPermission === 'granted'
                  ? 'Browser alerts are on for upcoming deadlines, exams, and study sessions.'
                  : 'Turn on browser alerts for deadlines, exams, and reserved study sessions.'}
              </p>
              <button
                type="button"
                className="calendar-new-set-button"
                onClick={remindersEnabled ? disableReminders : enableReminders}
              >
                {remindersEnabled ? 'Pause reminders' : 'Enable reminders'}
              </button>
              {nextReminders.length ? (
                <div className="calendar-up-next-list">
                  {nextReminders.map(item => (
                    <div key={item._id || item.id}>
                      <i>
                        {item.category === 'exam' ? 'Exam' : item.itemType === 'task' ? 'Deadline' : 'Study session'}
                      </i>
                      <b>{item.title}</b>
                      <small>
                        {new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(
                          new Date(item.startDate)
                        )}
                      </small>
                    </div>
                  ))}
                </div>
              ) : (
                <small className="calendar-reminders-empty">Nothing scheduled next.</small>
              )}
            </section>
            <div className="calendar-timezone">
              <span>
                <Icon name="clock" size={15} />
              </span>
              <span>{timezone}</span>
              <small>
                {new Intl.DateTimeFormat('en', { timeZoneName: 'short' }).format(new Date()).split(' ').at(-1)}
              </small>
            </div>
          </aside>

          <section className="calendar-center-panel" aria-label={`${view} calendar`}>
            <div
              ref={calendarHeadingsRef}
              className={`calendar-day-headings ${view === 'month' ? 'month-view' : `${view}-view`}`}
              style={{ '--calendar-day-count': view === 'month' ? 7 : visibleDays.length }}
            >
              {view !== 'month' && <span className="calendar-time-spacer" />}
              {view === 'month'
                ? weekLabels.map((label, index) => (
                    <span className="calendar-month-weekday" key={`${label}-${index}`}>
                      {label}
                    </span>
                  ))
                : visibleDays.map(day => (
                    <button
                      type="button"
                      key={dateKey(day)}
                      className={`calendar-day-heading ${dateKey(day) === dateKey(new Date()) ? 'today' : ''} ${dateKey(day) === dateKey(selectedDate) ? 'selected' : ''}`}
                      onClick={() => {
                        chooseDate(day);
                        if (view === 'week') setView('day');
                      }}
                    >
                      <span>{new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(day)}</span>
                      <b>{day.getDate()}</b>
                    </button>
                  ))}
            </div>
            {view === 'month' ? (
              <div className="calendar-month-grid" style={{ '--calendar-day-count': 7 }}>
                {visibleDays.map((day, index) => {
                  const dayEvents = events.filter(item => eventOverlapsDay(item, day));
                  return (
                    <div
                      key={`${dateKey(day)}-${index}`}
                      className={`calendar-month-cell ${day.getMonth() !== selectedDate.getMonth() ? 'outside' : ''}`}
                    >
                      <button
                        type="button"
                        aria-label={`View ${new Intl.DateTimeFormat('en-US', { dateStyle: 'full' }).format(day)}`}
                        className={`calendar-month-date ${dateKey(day) === dateKey(new Date()) ? 'today' : ''} ${dateKey(day) === dateKey(selectedDate) ? 'selected' : ''}`}
                        onClick={() => {
                          chooseDate(day);
                          setView('day');
                        }}
                      >
                        {day.getDate()}
                      </button>
                      {dayEvents.slice(0, 3).map(item => (
                        <button
                          type="button"
                          key={item._id || item.id}
                          className={`month-event ${item.category} ${item.itemType === 'task' ? 'task' : ''} ${item.status === 'completed' ? 'completed' : ''}`}
                          onClick={() => setSelectedEvent(item)}
                        >
                          {item.title}
                        </button>
                      ))}
                      {dayEvents.length > 3 && <small className="month-more">+{dayEvents.length - 3} more</small>}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div ref={calendarTimeScrollRef} className="calendar-time-scroll">
                <div
                  className={`calendar-day-columns ${view}`}
                  style={{
                    '--calendar-day-count': visibleDays.length,
                    '--calendar-hour-height': `${HOUR_HEIGHT}px`,
                    '--calendar-hours': HOURS.length
                  }}
                >
                  <div className="calendar-times">
                    {HOURS.map(hour => (
                      <span key={hour}>{timeLabel(hour, format24)}</span>
                    ))}
                  </div>
                  {visibleDays.map(day => {
                    const dayEvents = events.filter(item => eventOverlapsDay(item, day));
                    return (
                      <div
                        className={`calendar-day-column ${dateKey(day) === dateKey(new Date()) ? 'today' : ''}`}
                        key={dateKey(day)}
                        onDoubleClick={event => {
                          const bounds = event.currentTarget.getBoundingClientRect();
                          const minuteOffset = Math.max(
                            0,
                            Math.min(HOURS.length * 60 - 15, ((event.clientY - bounds.top) / HOUR_HEIGHT) * 60)
                          );
                          const totalMinutes = FIRST_HOUR * 60 + Math.floor(minuteOffset / 15) * 15;
                          const time = `${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}`;
                          setSelectedDate(dateAt(day));
                          setMiniMonth(new Date(day.getFullYear(), day.getMonth(), 1));
                          openAdd('study', day, time);
                        }}
                      >
                        {HOURS.map(hour => (
                          <div className="calendar-hour-cell" key={hour} aria-hidden="true" />
                        ))}
                        {dateKey(day) === dateKey(new Date()) &&
                          new Date().getHours() >= FIRST_HOUR &&
                          new Date().getHours() <= LAST_HOUR && (
                            <div
                              className="calendar-now-line"
                              style={{
                                top: `${(((new Date().getHours() - FIRST_HOUR) * 60 + new Date().getMinutes()) * HOUR_HEIGHT) / 60}px`
                              }}
                            >
                              <i />
                            </div>
                          )}
                        {dayEvents.map(item => {
                          const start = new Date(item.startDate),
                            end = new Date(item.endDate);
                          const dayStart = new Date(
                            day.getFullYear(),
                            day.getMonth(),
                            day.getDate(),
                            FIRST_HOUR
                          ).getTime();
                          const dayEnd = dayStart + HOURS.length * 60 * 60_000;
                          const visibleStart = Math.max(start.getTime(), dayStart);
                          const visibleEnd = Math.min(end.getTime(), dayEnd);
                          if (
                            !Number.isFinite(visibleStart) ||
                            !Number.isFinite(visibleEnd) ||
                            visibleEnd <= visibleStart
                          )
                            return null;
                          const top = (((visibleStart - dayStart) / 60_000) * HOUR_HEIGHT) / 60;
                          const height = Math.max(28, (((visibleEnd - visibleStart) / 60_000) * HOUR_HEIGHT) / 60);
                          return (
                            <button
                              type="button"
                              key={item._id || item.id}
                              className={`calendar-event-chip ${item.category} ${item.itemType === 'task' ? 'task' : ''} ${item.status === 'completed' ? 'completed' : ''}`}
                              style={{ top: `${top}px`, height: `${height}px` }}
                              onClick={() => setSelectedEvent(item)}
                              onDoubleClick={event => event.stopPropagation()}
                            >
                              <strong>{item.title}</strong>
                              <span>
                                {new Intl.DateTimeFormat('en', {
                                  hour: 'numeric',
                                  minute: '2-digit',
                                  hour12: !format24
                                }).format(start)}{' '}
                                · {item.itemType === 'task' ? 'Due · ' : ''}
                                {CATEGORY_NAMES[item.category] || 'Study'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
                {!loading && currentEvents.length === 0 && (
                  <div className="calendar-empty-overlay">
                    <span className="calendar-empty-icon">▦</span>
                    <h2>{events.length ? 'Plan your next study session' : 'Add your first exam'}</h2>
                    <p>
                      {events.length
                        ? 'Choose a time and add a study session to your calendar.'
                        : "Tell yourself when your exam is and what it covers. We'll help you set aside study time for it."}
                    </p>
                    <button
                      type="button"
                      className="calendar-add-button"
                      onClick={() => openAdd(events.length ? 'study' : 'exam')}
                    >
                      <span>＋</span> {events.length ? 'Add a session' : 'Add an exam'}
                    </button>
                  </div>
                )}
              </div>
            )}
            {loading && <div className="calendar-loading">Loading your calendar…</div>}
          </section>

          {chatOpen ? (
            <aside className="calendar-chat-panel" aria-label="OnTrack tutor">
              <header>
                <button type="button" onClick={() => setNotice('Your calendar tutor chat.')}>
                  Chat⌄
                </button>
                <span />
                <button type="button" aria-label="New chat" onClick={() => setChatMessages([])}>
                  ＋
                </button>
                <button type="button" aria-label="Collapse chat" onClick={() => setChatOpen(false)}>
                  ⇥
                </button>
              </header>
              <div className="calendar-chat-content">
                <img src="/assets/ontrack/mascot-mark.svg" alt="" />
                <h2>{chatMessages.length ? 'Keep going.' : 'How can I help?'}</h2>
                {chatMessages.length === 0 ? (
                  <>
                    <button
                      type="button"
                      className="chat-plan-button"
                      onClick={() => {
                        chooseDate(new Date());
                        setView('day');
                      }}
                    >
                      ▦ &nbsp; Today’s plan
                    </button>
                    <button
                      type="button"
                      className="chat-view-more"
                      onClick={() => setChatInput('What should I prioritize on my study calendar?')}
                    >
                      View More
                    </button>
                    <div className="chat-prompt-pills">
                      <button type="button" onClick={() => setChatInput('Help me plan my study week')}>
                        ✧ Prompts
                      </button>
                      <button type="button" onClick={() => setChatInput('Help me prepare for my next exam')}>
                        ✧ Study plan
                      </button>
                    </div>
                    <button
                      type="button"
                      className="chat-guided-session"
                      onClick={() => setChatInput('Help me plan my next study session')}
                    >
                      ⌁ &nbsp; Start a Guided Session <b>→</b>
                    </button>
                  </>
                ) : (
                  <div className="calendar-chat-messages">
                    {chatMessages.map((message, index) => (
                      <p key={`${message.role}-${index}`} className={message.role}>
                        {message.text}
                      </p>
                    ))}
                    {chatBusy && <p className="assistant">Sparky is thinking…</p>}
                    <div ref={chatBottomRef} />
                  </div>
                )}
              </div>
              <form className="calendar-chat-form" onSubmit={sendToSparky}>
                <textarea
                  rows="2"
                  value={chatInput}
                  onChange={event => setChatInput(event.target.value)}
                  placeholder="Ask your AI tutor anything…"
                />
                <button
                  type="submit"
                  className="calendar-chat-send"
                  aria-label="Send message"
                  disabled={chatBusy || !chatInput.trim()}
                >
                  {chatBusy ? '…' : '↑'}
                </button>
                <div>
                  <button type="button" onClick={() => setUploadOpen(true)}>
                    ＋
                  </button>
                  <button type="button" onClick={() => setGuided(value => !value)}>
                    {guided ? '⌁ Guided' : '⌁ Direct'}
                  </button>
                </div>
              </form>
            </aside>
          ) : (
            <button
              type="button"
              className="calendar-reopen-chat"
              aria-label="Open Sparky chat"
              onClick={() => setChatOpen(true)}
            >
              <img src="/assets/ontrack/mascot-mark.svg" alt="" />
              <span>Chat</span>
            </button>
          )}
        </div>

        {showSettings && (
          <aside className="calendar-settings-popover" aria-label="Calendar settings">
            <div>
              <h2>Calendar settings</h2>
              <button type="button" aria-label="Close settings" onClick={() => setShowSettings(false)}>
                ×
              </button>
            </div>
            <label className="calendar-setting-row">
              <span>Week starts on Monday</span>
              <input type="checkbox" checked={mondayStart} onChange={event => setMondayStart(event.target.checked)} />
            </label>
            <label className="calendar-setting-row">
              <span>Use 24-hour time</span>
              <input type="checkbox" checked={format24} onChange={event => setFormat24(event.target.checked)} />
            </label>
            <div className="calendar-setting-timezone">
              <span>Time zone</span>
              <strong>{timezone}</strong>
            </div>
            <form className="academic-availability-form" onSubmit={saveAvailability}>
              <h3>Weekly study availability</h3>
              <p>OnTrack schedules focused sessions during these hours.</p>
              {availabilityDraft.map(day => (
                <div className="academic-availability-row" key={day.dayOfWeek}>
                  <label>
                    <input
                      type="checkbox"
                      checked={day.enabled}
                      onChange={event => setAvailability(day.dayOfWeek, { enabled: event.target.checked })}
                    />
                    <span>{WEEKDAYS[day.dayOfWeek].slice(0, 3)}</span>
                  </label>
                  <input
                    aria-label={`${WEEKDAYS[day.dayOfWeek]} start`}
                    type="time"
                    disabled={!day.enabled}
                    value={day.start}
                    onChange={event => setAvailability(day.dayOfWeek, { start: event.target.value })}
                  />
                  <span>to</span>
                  <input
                    aria-label={`${WEEKDAYS[day.dayOfWeek]} end`}
                    type="time"
                    disabled={!day.enabled}
                    value={day.end}
                    onChange={event => setAvailability(day.dayOfWeek, { end: event.target.value })}
                  />
                </div>
              ))}
              <button className="calendar-add-button" type="submit" disabled={busy}>
                {busy ? 'Saving…' : 'Save availability'}
              </button>
            </form>
            <a href="/api/calendar/export.ics" download="ontrack-study-calendar.ics">
              Export calendar (.ics) ↗
            </a>
          </aside>
        )}
      </main>

      {eventModal && (
        <div
          className="calendar-modal-backdrop"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget) closeEventModal();
          }}
        >
          <section
            className="calendar-event-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="calendar-event-title"
          >
            <header>
              <div>
                <span className="studio-eyebrow">ONTRACK ACADEMIC PLANNER</span>
                <h2 id="calendar-event-title">
                  {taskMode
                    ? editingEvent
                      ? 'Edit academic task'
                      : 'Add academic task'
                    : editingEvent
                      ? 'Edit calendar event'
                      : eventCategory === 'exam'
                        ? 'Add an exam'
                        : 'Add to your calendar'}
                </h2>
              </div>
              <button type="button" aria-label="Close" onClick={closeEventModal}>
                ×
              </button>
            </header>
            <form onSubmit={createEvent}>
              <label>
                {taskMode ? 'Task name' : 'Title'}
                <input
                  autoFocus
                  value={form.title}
                  onChange={event => setForm(current => ({ ...current, title: event.target.value }))}
                  placeholder={
                    eventCategory === 'exam'
                      ? 'e.g. Biology midterm'
                      : taskMode
                        ? 'e.g. Submit research paper'
                        : 'e.g. Review lecture notes'
                  }
                  maxLength="180"
                  required
                />
              </label>
              <label>
                {taskMode ? 'Task type' : 'Event type'}
                <select value={eventCategory} onChange={event => setEventCategory(event.target.value)}>
                  {Object.entries(CATEGORY_NAMES)
                    .filter(([value]) =>
                      taskMode ? ['assignment', 'exam', 'quiz', 'milestone'].includes(value) : value !== 'assignment'
                    )
                    .map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                </select>
              </label>
              <div className="calendar-form-row">
                <label>
                  {taskMode ? 'Due date' : 'Date'}
                  <input
                    type="date"
                    value={formDate}
                    onChange={event => setForm(current => ({ ...current, date: event.target.value }))}
                    required
                  />
                </label>
                <label>
                  {taskMode ? 'Due time' : 'Start time'}
                  <input
                    type="time"
                    value={form.time}
                    onChange={event => setForm(current => ({ ...current, time: event.target.value }))}
                    required
                  />
                </label>
              </div>
              {taskMode ? (
                <>
                  <label>
                    Course
                    <select
                      value={form.course}
                      onChange={event => setForm(current => ({ ...current, course: event.target.value }))}
                    >
                      <option value="">No course selected</option>
                      {courses.map(course => (
                        <option key={course.id} value={course.name}>
                          {course.name}
                          {course.code ? ` · ${course.code}` : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="calendar-form-row">
                    <label>
                      Priority
                      <select
                        value={form.priority}
                        onChange={event => setForm(current => ({ ...current, priority: event.target.value }))}
                      >
                        <option value="low">Low</option>
                        <option value="normal">Normal</option>
                        <option value="high">High</option>
                        <option value="urgent">Urgent</option>
                      </select>
                    </label>
                    <label>
                      Difficulty
                      <select
                        value={form.difficulty}
                        onChange={event => setForm(current => ({ ...current, difficulty: event.target.value }))}
                      >
                        <option value="1">1 · Easy</option>
                        <option value="2">2 · Light</option>
                        <option value="3">3 · Moderate</option>
                        <option value="4">4 · Hard</option>
                        <option value="5">5 · Very hard</option>
                      </select>
                    </label>
                  </div>
                  <label>
                    Estimated workload{' '}
                    <select
                      value={form.estimatedMinutes}
                      onChange={event => setForm(current => ({ ...current, estimatedMinutes: event.target.value }))}
                    >
                      <option value="30">30 minutes</option>
                      <option value="60">1 hour</option>
                      <option value="90">1.5 hours</option>
                      <option value="120">2 hours</option>
                      <option value="180">3 hours</option>
                      <option value="240">4 hours</option>
                      <option value="360">6 hours</option>
                      <option value="480">8 hours</option>
                    </select>
                  </label>
                </>
              ) : (
                eventCategory !== 'exam' && (
                  <label>
                    Duration
                    <select
                      value={form.duration}
                      onChange={event => setForm(current => ({ ...current, duration: event.target.value }))}
                    >
                      <option value="30">30 minutes</option>
                      <option value="45">45 minutes</option>
                      <option value="60">1 hour</option>
                      <option value="90">1.5 hours</option>
                      <option value="120">2 hours</option>
                    </select>
                  </label>
                )
              )}
              <label>
                {taskMode ? 'Task details' : 'What will you study?'} <span className="optional-label">Optional</span>
                <textarea
                  rows="3"
                  value={form.description}
                  onChange={event => setForm(current => ({ ...current, description: event.target.value }))}
                  placeholder={taskMode ? 'Add instructions, scope, or notes' : 'Add a topic or note'}
                  maxLength="2000"
                />
              </label>
              <footer>
                <button type="button" className="calendar-cancel-button" onClick={closeEventModal}>
                  Cancel
                </button>
                <button type="submit" className="calendar-add-button" disabled={busy}>
                  {busy
                    ? 'Saving…'
                    : editingEvent
                      ? 'Save changes'
                      : taskMode
                        ? 'Add task & adapt plan'
                        : eventCategory === 'exam'
                          ? 'Add exam'
                          : 'Add event'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
      {syllabusOpen && (
        <div
          className="calendar-modal-backdrop"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !syllabusBusy) setSyllabusOpen(false);
          }}
        >
          <section
            className="calendar-event-modal calendar-syllabus-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="calendar-syllabus-title"
          >
            <header>
              <div>
                <span className="studio-eyebrow">ONTRACK CALENDAR</span>
                <h2 id="calendar-syllabus-title">Upload your syllabus</h2>
              </div>
              <button type="button" aria-label="Close" onClick={() => !syllabusBusy && setSyllabusOpen(false)}>
                ×
              </button>
            </header>
            <p className="syllabus-intro">
              Choose a syllabus file and we’ll look for exam dates. Review the dates before they’re added to your
              calendar.
            </p>
            <label className="syllabus-file-picker">
              {syllabusFile ? `▤  ${syllabusFile.name}` : 'Choose syllabus file'}
              <input
                type="file"
                accept=".pdf,.docx,.pptx,.txt,.md,.csv"
                onChange={event => readSyllabus(event.target.files?.[0])}
              />
            </label>
            <small className="syllabus-supported">PDF, DOCX, PPTX, TXT, Markdown or CSV · up to 8 MB</small>
            {syllabusBusy && <p className="syllabus-status">Reading syllabus…</p>}
            {syllabusError && <p className="syllabus-status">{syllabusError}</p>}
            {syllabusExams.length > 0 && (
              <div className="syllabus-candidates">
                <h3>Possible exam dates</h3>
                <p>Confirm the dates and titles you want to add.</p>
                {syllabusExams.map((exam, index) => (
                  <div className="syllabus-candidate" key={`${exam.date}-${index}`}>
                    <input
                      type="checkbox"
                      aria-label={`Add ${exam.title}`}
                      checked={exam.selected}
                      onChange={event =>
                        setSyllabusExams(rows =>
                          rows.map((row, rowIndex) =>
                            rowIndex === index ? { ...row, selected: event.target.checked } : row
                          )
                        )
                      }
                    />
                    <input
                      aria-label="Exam title"
                      maxLength="180"
                      value={exam.title}
                      onChange={event =>
                        setSyllabusExams(rows =>
                          rows.map((row, rowIndex) =>
                            rowIndex === index ? { ...row, title: event.target.value } : row
                          )
                        )
                      }
                    />
                    <input
                      aria-label="Exam date"
                      type="date"
                      value={exam.date}
                      onChange={event =>
                        setSyllabusExams(rows =>
                          rows.map((row, rowIndex) => (rowIndex === index ? { ...row, date: event.target.value } : row))
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            )}
            <footer>
              <button
                type="button"
                className="calendar-cancel-button"
                onClick={() => setSyllabusOpen(false)}
                disabled={syllabusBusy}
              >
                Cancel
              </button>
              <button
                type="button"
                className="calendar-add-button"
                onClick={saveSyllabus}
                disabled={!syllabusContent || syllabusBusy}
              >
                {syllabusBusy
                  ? 'Saving…'
                  : `Save syllabus${syllabusExams.some(exam => exam.selected) ? ` · ${syllabusExams.filter(exam => exam.selected).length} exams` : ''}`}
              </button>
            </footer>
          </section>
        </div>
      )}
      {selectedEvent && (
        <div
          className="calendar-modal-backdrop"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setSelectedEvent(null);
          }}
        >
          <section
            className="calendar-event-modal event-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="calendar-event-detail-title"
          >
            <header>
              <div>
                <span className={`calendar-category-dot ${selectedEvent.category}`} />
                <span className="studio-eyebrow">
                  {selectedEvent.itemType === 'task'
                    ? `${CATEGORY_NAMES[selectedEvent.category] || 'Academic'} · ${selectedEvent.status || 'pending'}`
                    : CATEGORY_NAMES[selectedEvent.category] || 'Study event'}
                </span>
                <h2 id="calendar-event-detail-title">{selectedEvent.title}</h2>
              </div>
              <button type="button" aria-label="Close" onClick={() => setSelectedEvent(null)}>
                ×
              </button>
            </header>
            <p>
              {new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeStyle: 'short' }).format(
                new Date(selectedEvent.startDate)
              )}
            </p>
            {selectedEvent.itemType === 'task' && (
              <p>
                {selectedEvent.course || 'No course'} · {String(selectedEvent.priority || 'normal').toUpperCase()}{' '}
                priority · Difficulty {selectedEvent.difficulty || 3}/5 ·{' '}
                {Math.round(((selectedEvent.estimatedMinutes || 60) / 60) * 10) / 10} estimated hours
              </p>
            )}
            {selectedEvent.description && <p>{selectedEvent.description}</p>}
            <footer>
              <button type="button" className="calendar-cancel-button" onClick={() => setSelectedEvent(null)}>
                Close
              </button>
              <button type="button" className="calendar-cancel-button" onClick={() => openEdit(selectedEvent)}>
                Edit {selectedEvent.itemType === 'task' ? 'task' : 'event'}
              </button>
              {selectedEvent.itemType === 'task' && selectedEvent.status !== 'completed' && (
                <button
                  type="button"
                  className="calendar-add-button"
                  onClick={() => completeTask(selectedEvent)}
                  disabled={busy}
                >
                  {busy ? 'Saving…' : 'Mark complete'}
                </button>
              )}
              <button
                type="button"
                className="calendar-delete-button"
                onClick={() => deleteEvent(selectedEvent)}
                disabled={busy}
              >
                Delete {selectedEvent.itemType === 'task' ? 'task' : 'event'}
              </button>
            </footer>
          </section>
        </div>
      )}
      <UploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onCreated={newSet => {
          setUploadOpen(false);
          navigate(`/app/sets/${newSet._id || newSet.id}`);
        }}
      />
    </div>
  );
}
