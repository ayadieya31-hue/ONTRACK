import React, { useEffect, useMemo, useState } from 'react';
import Icon from './Icon.jsx';

import { apiFetch } from '../api/client.js';
const PRESETS = [10, 25, 50];
const COLORS = [
  { name: 'Aqua', value: '#c8f3f1' },
  { name: 'Peach', value: '#ffd6b5' },
  { name: 'Lavender', value: '#f0d8f7' },
  { name: 'Lemon', value: '#fff2a3' },
  { name: 'Mint', value: '#ddf5bd' },
  { name: 'Lilac', value: '#f4e7fa' },
  { name: 'Sunshine', value: '#ffe991' },
  { name: 'Cloud', value: '#f4f2eb' },
  { name: 'Midnight', value: '#242322' }
];
const readJson = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const pad = value => String(value).padStart(2, '0');
const clockText = seconds => `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;

export default function StudyTimer() {
  const savedEnd = Number(localStorage.getItem('ontrack-study-timer-end') || 0);
  const [timerEnd, setTimerEnd] = useState(() => (savedEnd > Date.now() ? savedEnd : 0));
  const [seconds, setSeconds] = useState(() =>
    savedEnd > Date.now()
      ? Math.ceil((savedEnd - Date.now()) / 1000)
      : Math.max(0, Number(localStorage.getItem('ontrack-study-timer-remaining') || 600))
  );
  const [duration, setDuration] = useState(() => Number(localStorage.getItem('ontrack-study-timer-duration') || 10));
  const [mode, setMode] = useState(() => localStorage.getItem('ontrack-study-timer-mode') || 'timer');
  const [color, setColor] = useState(() => localStorage.getItem('ontrack-study-timer-color') || COLORS[3].value);
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState('timer');
  const [pomodoro, setPomodoro] = useState(() =>
    readJson('ontrack-pomodoro-durations', { focus: 25, short: 5, long: 15 })
  );
  const [customTimers, setCustomTimers] = useState(() => readJson('ontrack-custom-timers', []));
  const [customName, setCustomName] = useState('');
  const [customMinutes, setCustomMinutes] = useState(30);
  const [activities, setActivities] = useState([]);
  const [statsRange, setStatsRange] = useState('today');
  const [statsTab, setStatsTab] = useState('learn');
  const [statsError, setStatsError] = useState('');
  const [message, setMessage] = useState('');
  const running = timerEnd > 0;
  const darkColor = color === '#242322';

  useEffect(() => {
    if (!running) return undefined;
    const tick = () => setSeconds(Math.max(0, Math.ceil((timerEnd - Date.now()) / 1000)));
    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [running, timerEnd]);

  useEffect(() => {
    if (seconds !== 0 || !running) return;
    setTimerEnd(0);
    localStorage.removeItem('ontrack-study-timer-end');
    localStorage.setItem('ontrack-study-timer-remaining', '0');
    recordActivity(duration);
    setMessage(mode === 'pomodoro' ? 'Focus block complete. Take a short break.' : 'Timer complete. Nice work!');
    if ('Notification' in window && Notification.permission === 'granted')
      new Notification('Study timer complete', {
        body: 'Your focused study session is finished.',
        icon: '/assets/ontrack/mascot-mark.svg'
      });
  }, [seconds, running, duration, mode]);

  useEffect(() => {
    if (!open || panel !== 'stats') return undefined;
    const controller = new AbortController();
    apiFetch(`/api/study-activity?days=${statsRange === 'today' ? 1 : 7}`, {
      credentials: 'same-origin',
      signal: controller.signal
    })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load study stats.');
        setActivities(data.activities || []);
        setStatsError('');
      })
      .catch(error => {
        if (error.name !== 'AbortError') setStatsError(error.message || 'Could not load study stats.');
      });
    return () => controller.abort();
  }, [open, panel, statsRange]);

  useEffect(() => {
    const onKeyDown = event => {
      if (event.key === 'Escape') {
        setOpen(false);
        setMessage('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!open || panel === 'stats') return undefined;
    const onPointerDown = event => {
      if (event.target.closest?.('.study-timer-popover, .study-timer-toggle')) return;
      setOpen(false);
      setMessage('');
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open, panel]);

  const summary = useMemo(() => {
    const today = new Date();
    const filtered = activities.filter(item => {
      const date = new Date(item.createdAt);
      return (
        statsRange === '7days' ||
        (date.getFullYear() === today.getFullYear() &&
          date.getMonth() === today.getMonth() &&
          date.getDate() === today.getDate())
      );
    });
    const learn = filtered.filter(item => item.kind !== 'timer');
    const focus = filtered.filter(item => item.kind === 'timer');
    const bars = Array.from({ length: statsRange === 'today' ? 12 : 7 }, (_, index) => {
      const date = new Date();
      if (statsRange === 'today') date.setHours(index * 2, 0, 0, 0);
      else date.setDate(date.getDate() - (6 - index));
      const total = filtered
        .filter(item => {
          const d = new Date(item.createdAt);
          return statsRange === 'today'
            ? d.toDateString() === date.toDateString() && Math.floor(d.getHours() / 2) === index
            : d.toDateString() === date.toDateString();
        })
        .reduce((sum, item) => sum + item.minutes, 0);
      return {
        label:
          statsRange === 'today'
            ? index % 3 === 0
              ? `${index || 12}${index < 6 ? 'a' : 'p'}`
              : ''
            : date.toLocaleDateString(undefined, { weekday: 'short' }),
        total
      };
    });
    const totals = {
      learn: learn.reduce((n, item) => n + item.minutes, 0),
      focus: focus.reduce((n, item) => n + item.minutes, 0)
    };
    return {
      filtered,
      bars,
      totals,
      total: totals.learn + totals.focus,
      longest: [...filtered].sort((a, b) => b.minutes - a.minutes)[0]
    };
  }, [activities, statsRange]);

  function recordActivity(minutes) {
    const amount = Math.max(0, Math.min(600, Math.floor(minutes)));
    if (amount < 1) return;
    apiFetch('/api/study-activity', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'timer', minutes: amount })
    }).catch(() => {});
  }

  function startTimer(minutes = duration, nextMode = mode) {
    const total = Math.max(1, Math.min(600, Number(minutes) || 10));
    setDuration(total);
    setMode(nextMode);
    setSeconds(total * 60);
    const end = Date.now() + total * 60_000;
    setTimerEnd(end);
    localStorage.setItem('ontrack-study-timer-duration', String(total));
    localStorage.setItem('ontrack-study-timer-remaining', String(total * 60));
    localStorage.setItem('ontrack-study-timer-end', String(end));
    localStorage.setItem('ontrack-study-timer-mode', nextMode);
    setMessage('');
    setPanel('timer');
    setOpen(true);
  }

  function resumeTimer() {
    const remaining = Math.max(1, seconds);
    const end = Date.now() + remaining * 1000;
    setTimerEnd(end);
    localStorage.setItem('ontrack-study-timer-end', String(end));
    localStorage.setItem('ontrack-study-timer-remaining', String(remaining));
  }

  function pauseTimer() {
    setTimerEnd(0);
    localStorage.removeItem('ontrack-study-timer-end');
    localStorage.setItem('ontrack-study-timer-remaining', String(seconds));
  }

  function resetTimer() {
    recordActivity(Math.max(0, duration * 60 - seconds) / 60);
    setTimerEnd(0);
    setSeconds(duration * 60);
    localStorage.removeItem('ontrack-study-timer-end');
    localStorage.setItem('ontrack-study-timer-remaining', String(duration * 60));
  }

  function chooseDuration(minutes) {
    const value = Number(minutes);
    setDuration(value);
    setSeconds(value * 60);
    localStorage.setItem('ontrack-study-timer-duration', String(value));
    localStorage.setItem('ontrack-study-timer-remaining', String(value * 60));
    setTimerEnd(0);
    localStorage.removeItem('ontrack-study-timer-end');
  }

  function chooseColor(value) {
    setColor(value);
    localStorage.setItem('ontrack-study-timer-color', value);
  }
  function savePomodoro(next) {
    setPomodoro(next);
    localStorage.setItem('ontrack-pomodoro-durations', JSON.stringify(next));
  }
  function addCustomTimer(event) {
    event.preventDefault();
    const minutes = Math.max(1, Math.min(600, Number(customMinutes) || 30));
    const entry = {
      id: crypto.randomUUID?.() || `${Date.now()}`,
      name: customName.trim() || `${minutes} minute focus`,
      minutes
    };
    const next = [...customTimers, entry];
    setCustomTimers(next);
    localStorage.setItem('ontrack-custom-timers', JSON.stringify(next));
    setCustomName('');
    setCustomMinutes(30);
    setMessage('Timer saved to your library.');
  }

  async function shareStats() {
    const text = `I studied for ${summary.total} minutes ${statsRange === 'today' ? 'today' : 'this week'} with OnTrack.`;
    try {
      if (navigator.share) await navigator.share({ title: 'My OnTrack study stats', text });
      else {
        await navigator.clipboard.writeText(text);
        setMessage('Study summary copied to clipboard.');
      }
    } catch (error) {
      if (error.name !== 'AbortError') setMessage('Could not share stats from this browser.');
    }
  }

  function openPanel(name) {
    setPanel(name);
    setMessage('');
    setOpen(true);
  }

  return (
    <>
      <button
        type="button"
        className={`topbar-timer study-timer-toggle ${running ? 'running' : ''}`}
        onClick={() => {
          if (open) setOpen(false);
          else openPanel('timer');
        }}
        aria-expanded={open}
        aria-label={running ? `Study timer ${clockText(seconds)} remaining` : `Study timer ${duration} minutes`}
        title="Open study timer"
      >
        <Icon name="clock" size={16} />
        <span>{running ? clockText(seconds) : `${duration}m`}</span>
      </button>
      {open && (
        <>
          {panel === 'stats' && (
            <div
              className="timer-stats-backdrop"
              onMouseDown={event => {
                if (event.target === event.currentTarget) setOpen(false);
              }}
            >
              <section className="timer-stats-page" role="dialog" aria-modal="true" aria-labelledby="timer-stats-title">
                <header>
                  <div>
                    <span className="timer-eyebrow">ONTRACK · STUDY INSIGHTS</span>
                    <h1 id="timer-stats-title">Your study stats</h1>
                    <p>Small, focused sessions add up. Here’s your progress.</p>
                  </div>
                  <button type="button" className="timer-outline-button" onClick={() => setOpen(false)}>
                    Close <Icon name="close" size={15} />
                  </button>
                </header>
                <div className="timer-stats-range">
                  <button className={statsRange === 'today' ? 'active' : ''} onClick={() => setStatsRange('today')}>
                    Today
                  </button>
                  <button className={statsRange === '7days' ? 'active' : ''} onClick={() => setStatsRange('7days')}>
                    Last 7 days
                  </button>
                </div>
                {statsError && (
                  <p className="timer-error" role="alert">
                    {statsError}
                  </p>
                )}
                <div className="timer-stats-grid">
                  <article className="timer-stats-highlight">
                    <div className="timer-share-row">
                      <h2>Share your hard work</h2>
                      <button type="button" className="timer-dark-button" onClick={shareStats}>
                        Share <Icon name="share" size={14} />
                      </button>
                    </div>
                    <div className="timer-mascot">
                      <img src="/assets/ontrack/mascot-mark.svg" alt="" />
                      <span>{summary.total} min</span>
                    </div>
                    <strong>
                      {statsRange === 'today' ? 'Total time studied today' : 'Total time studied this week'}
                    </strong>
                    <b className="timer-total-number">{summary.total}m</b>
                    <small>
                      {summary.total ? 'Keep building your routine.' : 'Start a study session to see your stats.'}
                    </small>
                  </article>
                  <article className="timer-chart-card">
                    <h2>How did I spend {statsRange === 'today' ? 'today' : 'this week'}?</h2>
                    <div className="timer-chart-tabs">
                      <button className={statsTab === 'learn' ? 'active' : ''} onClick={() => setStatsTab('learn')}>
                        Learn
                      </button>
                      <button className={statsTab === 'focus' ? 'active' : ''} onClick={() => setStatsTab('focus')}>
                        Focus
                      </button>
                    </div>
                    <div className="timer-chart-legend">
                      <span>
                        <i className={statsTab} />
                        {statsTab === 'learn' ? 'Learning activities' : 'Focus timer'}
                      </span>
                      <b>{summary.totals[statsTab]} min</b>
                    </div>
                    <div
                      className="timer-bars"
                      aria-label={`${summary.totals[statsTab]} minutes ${statsTab === 'learn' ? 'learning' : 'focused'}`}
                    >
                      {summary.bars.map((bar, index) => {
                        const value =
                          statsTab === 'focus'
                            ? activities
                                .filter(
                                  item =>
                                    item.kind === 'timer' &&
                                    (statsRange === 'today'
                                      ? new Date(item.createdAt).toDateString() === new Date().toDateString() &&
                                        Math.floor(new Date(item.createdAt).getHours() / 2) === index
                                      : new Date(item.createdAt).toDateString() ===
                                        (() => {
                                          const d = new Date();
                                          d.setDate(d.getDate() - (6 - index));
                                          return d.toDateString();
                                        })())
                                )
                                .reduce((sum, item) => sum + item.minutes, 0)
                            : bar.total -
                              activities
                                .filter(
                                  item =>
                                    item.kind === 'timer' &&
                                    (statsRange === 'today'
                                      ? new Date(item.createdAt).toDateString() === new Date().toDateString() &&
                                        Math.floor(new Date(item.createdAt).getHours() / 2) === index
                                      : new Date(item.createdAt).toDateString() ===
                                        (() => {
                                          const d = new Date();
                                          d.setDate(d.getDate() - (6 - index));
                                          return d.toDateString();
                                        })())
                                )
                                .reduce((sum, item) => sum + item.minutes, 0);
                        return (
                          <div key={index} className="timer-bar-column">
                            <span className="timer-bar-track">
                              <i
                                className={statsTab}
                                style={{
                                  height: `${summary.total ? Math.max(4, (value / Math.max(...summary.bars.map(item => item.total), 1)) * 100) : 0}%`
                                }}
                              />
                            </span>
                            <small>{bar.label}</small>
                          </div>
                        );
                      })}
                    </div>
                    <div className="timer-chart-empty">
                      {summary.filtered.length
                        ? `${summary.filtered.length} study ${summary.filtered.length === 1 ? 'activity' : 'activities'} recorded`
                        : 'No activity yet'}
                    </div>
                  </article>
                  <article className="timer-longest-card">
                    <h2>Longest study sessions</h2>
                    {summary.longest ? (
                      <div className="timer-session-row">
                        <span className="timer-avatar">
                          {summary.longest.kind === 'timer' ? (
                            <Icon name="clock" size={16} />
                          ) : (
                            <Icon name="bookOpen" size={16} />
                          )}
                        </span>
                        <span>
                          <b>
                            {summary.longest.kind === 'timer' ? 'Focus timer' : summary.longest.kind.replace('-', ' ')}
                          </b>
                          <small>{new Date(summary.longest.createdAt).toLocaleDateString()}</small>
                        </span>
                        <strong>{summary.longest.minutes}m</strong>
                      </div>
                    ) : (
                      <p>Your longest sessions will appear here after you study.</p>
                    )}
                  </article>
                </div>
                {message && (
                  <p className="timer-feedback" role="status">
                    {message}
                  </p>
                )}
              </section>
            </div>
          )}
          {panel !== 'stats' && (
            <div
              className="study-timer-popover"
              style={{ '--timer-color': color, '--timer-ink': darkColor ? '#fff' : '#161513' }}
            >
              <div className="study-timer-heading">
                <h2>{panel === 'settings' ? 'Settings' : panel === 'library' ? 'Timer Library' : 'Study Timer'}</h2>
                {panel === 'timer' ? (
                  <button aria-label="Timer settings" onClick={() => openPanel('settings')}>
                    <Icon name="settings" size={19} />
                  </button>
                ) : (
                  <button aria-label="Back to timer" onClick={() => openPanel('timer')}>
                    <Icon name="close" size={19} />
                  </button>
                )}
              </div>
              {panel === 'timer' && (
                <>
                  <div className="study-timer-clock" aria-live="polite">
                    {clockText(seconds)}
                  </div>
                  {running && (
                    <div className="study-timer-focus-label">{mode === 'pomodoro' ? 'FOCUS' : 'STUDY SESSION'}</div>
                  )}
                  {!running && (
                    <div className="study-timer-presets">
                      {PRESETS.map(value => (
                        <button
                          key={value}
                          className={duration === value && mode === 'timer' ? 'active' : ''}
                          onClick={() => {
                            setMode('timer');
                            chooseDuration(value);
                          }}
                        >
                          {value} min
                        </button>
                      ))}
                    </div>
                  )}
                  {running ? (
                    <div className="study-timer-controls">
                      <button onClick={pauseTimer}>
                        <span>Ⅱ</span> Pause
                      </button>
                      <button onClick={resetTimer}>
                        <Icon name="refresh" size={17} /> Reset
                      </button>
                    </div>
                  ) : (
                    <button
                      className="study-timer-start"
                      onClick={() =>
                        seconds > 0 && seconds < duration * 60 ? resumeTimer() : startTimer(duration, mode)
                      }
                    >
                      {seconds > 0 && seconds < duration * 60 ? 'Resume Timer' : 'Start Timer'}
                    </button>
                  )}
                  <div className="study-timer-links">
                    <button onClick={() => openPanel('stats')}>View Stats</button>
                    <i />
                    <button onClick={() => openPanel('library')}>Timer Library</button>
                  </div>
                </>
              )}
              {panel === 'settings' && (
                <div className="study-timer-settings">
                  <label className="timer-setting-label">MODE</label>
                  <div className="timer-mode-switch">
                    <button
                      className={mode === 'timer' ? 'active' : ''}
                      onClick={() => {
                        setMode('timer');
                        chooseDuration(PRESETS.includes(duration) ? duration : 25);
                      }}
                    >
                      Timer
                    </button>
                    <button
                      className={mode === 'pomodoro' ? 'active' : ''}
                      onClick={() => {
                        setMode('pomodoro');
                        chooseDuration(pomodoro.focus);
                      }}
                    >
                      Pomodoro
                    </button>
                  </div>
                  <label className="timer-setting-label">DURATIONS</label>
                  {mode === 'pomodoro' ? (
                    <div className="timer-duration-grid">
                      {[
                        ['focus', 'Focus'],
                        ['short', 'Short break'],
                        ['long', 'Long break']
                      ].map(([key, label]) => (
                        <label key={key}>
                          {label}
                          <input
                            type="number"
                            min="1"
                            max="180"
                            value={pomodoro[key]}
                            onChange={event =>
                              savePomodoro({ ...pomodoro, [key]: Math.max(1, Number(event.target.value) || 1) })
                            }
                          />
                          <small>min</small>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <label className="timer-single-duration">
                      <input
                        type="number"
                        min="1"
                        max="600"
                        value={duration}
                        onChange={event => chooseDuration(Math.max(1, Math.min(600, Number(event.target.value) || 1)))}
                      />
                      <span>min</span>
                    </label>
                  )}
                  <label className="timer-setting-label">COLOR</label>
                  <div className="timer-color-options">
                    {COLORS.map(item => (
                      <button
                        key={item.value}
                        aria-label={`${item.name} timer color`}
                        title={item.name}
                        aria-pressed={color === item.value}
                        onClick={() => chooseColor(item.value)}
                        style={{ background: item.value }}
                      />
                    ))}
                  </div>
                  <button className="timer-library-link" onClick={() => openPanel('library')}>
                    <Icon name="plus" size={17} /> Create new timer <Icon name="chevronRight" size={15} />
                  </button>
                </div>
              )}
              {panel === 'library' && (
                <div className="study-timer-library">
                  <p>Choose a saved timer or make one for your next study block.</p>
                  <div className="timer-library-list">
                    {PRESETS.map(value => (
                      <button
                        key={`preset-${value}`}
                        onClick={() => {
                          setMode('timer');
                          chooseDuration(value);
                          openPanel('timer');
                        }}
                      >
                        <span>
                          <b>{value} minute focus</b>
                          <small>Quick start</small>
                        </span>
                        <Icon name="chevronRight" size={16} />
                      </button>
                    ))}
                    {customTimers.map(timer => (
                      <button
                        key={timer.id}
                        onClick={() => {
                          setMode('timer');
                          chooseDuration(timer.minutes);
                          openPanel('timer');
                        }}
                      >
                        <span>
                          <b>{timer.name}</b>
                          <small>{timer.minutes} minutes</small>
                        </span>
                        <Icon name="chevronRight" size={16} />
                      </button>
                    ))}
                  </div>
                  <form className="timer-create-form" onSubmit={addCustomTimer}>
                    <h3>Create a timer</h3>
                    <input
                      aria-label="Timer name"
                      placeholder="Timer name"
                      value={customName}
                      onChange={event => setCustomName(event.target.value)}
                    />
                    <div>
                      <input
                        aria-label="Timer minutes"
                        type="number"
                        min="1"
                        max="600"
                        value={customMinutes}
                        onChange={event => setCustomMinutes(event.target.value)}
                      />
                      <span>min</span>
                      <button type="submit" className="timer-dark-button">
                        Save
                      </button>
                    </div>
                  </form>
                </div>
              )}
              {message && (
                <p className="timer-feedback" role="status">
                  {message}
                </p>
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}
