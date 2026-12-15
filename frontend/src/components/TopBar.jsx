import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import Icon from './Icon.jsx';
import StudyTimer from './StudyTimer.jsx';
import UpgradeModal from './UpgradeModal.jsx';

import { apiFetch } from '../api/client.js';
import { isPaidPlan, isTrialActive } from '../utils/plans.js';
import { formatCountdown, useCountdown } from '../utils/billing.js';
export default function TopBar({
  onOpenUpload,
  onSearch,
  onShare,
  searchQuery = '',
  searchOpen = false,
  context = ''
}) {
  const { user } = useAuth();
  const { t } = useI18n();
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState('');
  const [reminderEvents, setReminderEvents] = useState([]);
  const [nextExam, setNextExam] = useState(null);
  const [calendarLoaded, setCalendarLoaded] = useState(false);
  const [remindersEnabled, setRemindersEnabled] = useState(
    () => window.localStorage.getItem('ontrack-calendar-reminders') === 'true'
  );
  const [notificationPermission, setNotificationPermission] = useState(() =>
    'Notification' in window ? Notification.permission : 'unsupported'
  );
  useEffect(() => {
    const syncReminderPrefs = () => {
      setRemindersEnabled(window.localStorage.getItem('ontrack-calendar-reminders') === 'true');
      setNotificationPermission('Notification' in window ? Notification.permission : 'unsupported');
    };
    const loadEvents = async () => {
      if (context && !(remindersEnabled && notificationPermission === 'granted')) return;
      try {
        const response = await apiFetch('/api/calendar/events', { credentials: 'same-origin' });
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.events)) throw new Error('Calendar unavailable');
        setReminderEvents(data.events);
        if (!context) {
          const now = Date.now();
          const upcoming = data.events
            .filter(item => {
              const date = new Date(item.startDate).getTime();
              return (
                item.status !== 'completed' &&
                Number.isFinite(date) &&
                date > now &&
                (item.category === 'exam' || /\b(exam|midterm|finals?|test)\b/i.test(item.title || ''))
              );
            })
            .sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
          setNextExam(upcoming[0] || null);
          setCalendarLoaded(true);
        }
      } catch {
        if (!context) setCalendarLoaded(true);
      }
    };
    window.addEventListener('ontrack-calendar-reminder-change', syncReminderPrefs);
    window.addEventListener('ontrack-calendar-events-updated', loadEvents);
    window.addEventListener('focus', loadEvents);
    document.addEventListener('visibilitychange', loadEvents);
    loadEvents();
    const refresh = window.setInterval(loadEvents, context ? 5 * 60_000 : 60_000);
    return () => {
      window.removeEventListener('ontrack-calendar-reminder-change', syncReminderPrefs);
      window.removeEventListener('ontrack-calendar-events-updated', loadEvents);
      window.removeEventListener('focus', loadEvents);
      document.removeEventListener('visibilitychange', loadEvents);
      window.clearInterval(refresh);
    };
  }, [context, remindersEnabled, notificationPermission]);
  useEffect(() => {
    if (!remindersEnabled || notificationPermission !== 'granted' || !('Notification' in window)) return undefined;
    const check = () => {
      const now = Date.now();
      let storedKeys = [];
      try {
        storedKeys = JSON.parse(window.localStorage.getItem('ontrack-calendar-reminders-sent') || '[]');
      } catch {
        storedKeys = [];
      }
      const seen = new Set(Array.isArray(storedKeys) ? storedKeys : []);
      const notify = (item, kind, triggerAt, title, body) => {
        const id = item._id || item.id || item.title;
        const key = `${id}:${kind}:${new Date(triggerAt).toISOString()}`;
        if (seen.has(key) || triggerAt > now || now - triggerAt > 45_000) return;
        seen.add(key);
        const notification = new Notification(title, {
          body,
          icon: '/assets/ontrack/mascot-mark.svg',
          tag: key,
          renotify: false
        });
        notification.onclick = () => {
          window.focus();
          notification.close();
        };
      };
      for (const item of reminderEvents) {
        if (item.status === 'completed') continue;
        const start = new Date(item.startDate).getTime();
        if (!Number.isFinite(start) || start < now - 45_000) continue;
        const isTask = item.itemType === 'task';
        const isExam = item.category === 'exam';
        const isStudy = item.category === 'study' && !isTask;
        const label = `${item.title}${item.course ? ` · ${item.course}` : ''}`;
        const schedule = isStudy
          ? [
              [10 * 60_000, 'session-soon', 'Study session in 10 minutes', label],
              [0, 'session-start', 'Your study session is starting', label]
            ]
          : isTask || isExam
            ? [
                [24 * 60 * 60_000, 'deadline-day', isExam ? 'Exam tomorrow' : 'Academic deadline tomorrow', item.title],
                [
                  60 * 60_000,
                  'deadline-hour',
                  isExam ? 'Exam in one hour' : 'Academic deadline in one hour',
                  item.title
                ],
                [0, 'deadline-now', isExam ? 'Your exam is starting' : 'Academic deadline is now', item.title]
              ]
            : [];
        for (const [lead, kind, title, body] of schedule) notify(item, kind, start - lead, title, body);
      }
      window.localStorage.setItem('ontrack-calendar-reminders-sent', JSON.stringify([...seen].slice(-250)));
    };
    check();
    const timer = window.setInterval(check, 30_000);
    return () => window.clearInterval(timer);
  }, [reminderEvents, remindersEnabled, notificationPermission]);
  useEffect(() => {
    const openUpgrade = event => {
      if (user?.role === 'admin') return;
      setUpgradeReason(String(event?.detail?.reason || ''));
      setUpgradeOpen(true);
    };
    window.addEventListener('ontrack-open-upgrade', openUpgrade);
    return () => window.removeEventListener('ontrack-open-upgrade', openUpgrade);
  }, [user?.role]);

  const isAdmin = user?.role === 'admin';
  const plan = user?.plan || 'free';
  const trialActive = !isAdmin && isTrialActive(user);
  const trialSecondsLeft = useCountdown(trialActive ? user.trial.endsAt : null);

  return (
    <>
      <header className="platform-topbar">
        <div className="topbar-context">
          {context || (
            <span className="today-chip">
              <span className="today-calendar">
                <Icon name="calendar" size={17} />
              </span>
              <span>
                <b>Today</b>
                <small>
                  {!calendarLoaded
                    ? 'Checking your calendar…'
                    : nextExam
                      ? (() => {
                          const date = new Date(nextExam.startDate);
                          const today = new Date();
                          const targetDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
                          const currentDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
                          const days = Math.round((targetDay - currentDay) / 86_400_000);
                          const when = days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`;
                          return `${nextExam.title} · ${when}`;
                        })()
                      : 'No exams coming up'}
                </small>
              </span>
            </span>
          )}
        </div>
        <div className="topbar-right-actions">
          {isAdmin ? (
            <Link to="/admin" className="topbar-admin-tag" title="Administrator account — full access">
              <Icon name="shield" size={14} /> <span>Admin</span>
            </Link>
          ) : isPaidPlan(plan) ? (
            <button
              type="button"
              className={`topbar-plan-badge is-${plan}`}
              onClick={() => {
                setUpgradeReason('');
                setUpgradeOpen(true);
              }}
              title="Manage your OnTrack plan"
            >
              <Icon name="sparkles" size={15} /> <span>{plan === 'max' ? 'Max' : 'Premium'}</span>
            </button>
          ) : (
            <>
              {trialActive && trialSecondsLeft > 0 && (
                <button
                  type="button"
                  className="topbar-plan-badge is-max topbar-trial-badge"
                  onClick={() => {
                    setUpgradeReason('');
                    setUpgradeOpen(true);
                  }}
                  title="Your free Max trial: every feature is unlocked until the timer ends"
                >
                  <Icon name="sparkles" size={15} /> <span>Max trial · {formatCountdown(trialSecondsLeft)}</span>
                </button>
              )}
              <button
                type="button"
                className="topbar-upgrade"
                onClick={() => {
                  setUpgradeReason('');
                  setUpgradeOpen(true);
                }}
              >
                <Icon name="sparkles" size={16} /> <span>{t('topbar.upgrade')}</span>
              </button>
            </>
          )}
          {onShare && (
            <button type="button" className="topbar-share" onClick={onShare}>
              <Icon name="share" size={16} /> <span>Share</span>
            </button>
          )}
          <button
            type="button"
            className="topbar-square-action"
            onClick={onOpenUpload}
            aria-label="Create a study set"
            title="Create a study set"
          >
            <Icon name="plus" />
          </button>
          <StudyTimer />
          {searchOpen && onSearch && (
            <input
              autoFocus
              className="topbar-search-input"
              type="search"
              placeholder="Search study sets…"
              aria-label="Search study sets"
              value={searchQuery}
              onChange={e => onSearch(e.target.value)}
            />
          )}
        </div>
      </header>
      <UpgradeModal
        open={upgradeOpen}
        onClose={() => {
          setUpgradeOpen(false);
          setUpgradeReason('');
        }}
        reason={upgradeReason}
      />
    </>
  );
}
