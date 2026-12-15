import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import Sidebar from '../components/Sidebar.jsx';
import TopBar from '../components/TopBar.jsx';
import UploadModal from '../components/UploadModal.jsx';
import StudySetSettingsModal from '../components/StudySetSettingsModal.jsx';
import Icon from '../components/Icon.jsx';

import { apiFetch } from '../api/client.js';
import { useConfirm } from '../context/ConfirmContext.jsx';
const quickActions = [
  ['Explore more prompts', 'prompts', 'lavender'],
  ['Start a Guided Chat', 'chat', 'pink'],
  ['Create a Read Article', 'read', 'yellow'],
  ['Play a Game', 'game', 'green'],
  ['Upload Materials', 'upload', 'gray'],
  ['Start a Tutor Session', 'tutor', 'lavender'],
  ['Take a Practice Test', 'test', 'blue'],
  ['Create an Explainer Video', 'video', 'pink'],
  ['Create Flashcards', 'cards', 'green'],
  ['Create an Audio Recap', 'audio', 'yellow'],
  ['Create a Cheatsheet', 'notes', 'blue'],
  ['Take a Quiz', 'quiz', 'yellow'],
  ['Start a Live Lecture', 'lecture', 'lilac'],
  ['Plan my Study Time', 'plan', 'lavender']
];
export default function DashboardPage() {
  const confirm = useConfirm();
  const { user, loading: authLoading } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [studySets, setStudySets] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [groups, setGroups] = useState([]);
  const [stats, setStats] = useState({ streakDays: 0, cardsMastered: 0, setsCount: 0, studyMinutes: 0 });
  const [academicSummary, setAcademicSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadInitialTab, setUploadInitialTab] = useState('upload');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [chatOpen, setChatOpen] = useState(() => {
    const saved = window.localStorage.getItem('ontrack-calendar-chat-open');
    return saved === null ? window.innerWidth > 1220 : saved === 'true';
  });
  const [chatBusy, setChatBusy] = useState(false);
  const [chatMessage, setChatMessage] = useState('');
  const [guided, setGuided] = useState(true);
  const [sortMode, setSortMode] = useState('recent');
  const [manualOrder, setManualOrder] = useState(false);
  const [menuSetId, setMenuSetId] = useState(null);
  const [setDialog, setSetDialog] = useState(null);
  const [setDraft, setSetDraft] = useState({ title: '', course: '', color: 'orange' });
  const [groupName, setGroupName] = useState('');
  const selectedCourse = params.get('course') || '';
  const isSetLibrary = location.pathname === '/app/sets';
  const isMaterialLibrary = isSetLibrary && params.get('view') === 'materials';
  const selectedSetId = studySets[0]?._id || studySets[0]?.id;

  useEffect(() => {
    window.localStorage.setItem('ontrack-calendar-chat-open', String(chatOpen));
  }, [chatOpen]);

  async function loadData() {
    setLoading(true);
    try {
      const [setsRes, statsRes, materialsRes, coursesRes, academicRes] = await Promise.all([
        apiFetch('/api/study-sets?view=summary', { credentials: 'same-origin' }),
        apiFetch('/api/user/stats', { credentials: 'same-origin' }),
        apiFetch('/api/materials', { credentials: 'same-origin' }),
        apiFetch('/api/courses', { credentials: 'same-origin' }),
        apiFetch('/api/academic/summary', { credentials: 'same-origin' })
      ]);
      const [sets, summary, materialList, courseList, academic] = await Promise.all([
        setsRes.json(),
        statsRes.json(),
        materialsRes.json(),
        coursesRes.json(),
        academicRes.json()
      ]);
      if (!setsRes.ok) throw new Error(sets?.error || 'Could not load study sets.');
      if (Array.isArray(sets)) setStudySets(sets);
      if (materialsRes.ok && Array.isArray(materialList)) setMaterials(materialList);
      if (coursesRes.ok && Array.isArray(courseList)) setGroups(courseList);
      if (statsRes.ok) setStats(summary);
      if (academicRes.ok) setAcademicSummary(academic);
    } catch (loadError) {
      setError(loadError?.message || 'Could not load your study space. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user) loadData();
  }, [user]);
  const filteredSets = useMemo(
    () =>
      studySets
        .filter(set => {
          const title = String(set.title || ''),
            course = String(set.course || '');
          return (
            (!searchQuery || `${title} ${course}`.toLowerCase().includes(searchQuery.toLowerCase())) &&
            (!selectedCourse || course.toLowerCase() === selectedCourse.toLowerCase())
          );
        })
        .sort((a, b) => {
          if (sortMode === 'custom') return Number(a.sortOrder || 0) - Number(b.sortOrder || 0);
          if (sortMode === 'name') return String(a.title || '').localeCompare(String(b.title || ''));
          if (sortMode === 'created') return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
          return (
            new Date(b.stats?.lastStudied || b.updatedAt || 0) - new Date(a.stats?.lastStudied || a.updatedAt || 0)
          );
        }),
    [studySets, searchQuery, selectedCourse, sortMode]
  );

  function handleSetCreated(newSet) {
    setStudySets(prev => [newSet, ...prev]);
    navigate(`/app/sets/${newSet._id || newSet.id}`);
  }
  function openUpload() {
    setUploadInitialTab('upload');
    setUploadModalOpen(true);
  }
  function openBlankSet() {
    setUploadInitialTab('blank');
    setUploadModalOpen(true);
  }
  async function saveSetChanges(setId, changes) {
    const response = await apiFetch(`/api/study-sets/${setId}`, {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(changes)
    });
    const updated = await response.json();
    if (!response.ok) throw new Error(updated.error || 'Could not update this study set.');
    setStudySets(previous => previous.map(item => ((item._id || item.id) === setId ? updated : item)));
    setSetDialog(null);
    setMenuSetId(null);
  }
  async function deleteStudySet(set, confirmed = false) {
    const setId = set._id || set.id;
    if (
      !confirmed &&
      !(await confirm({
        title: 'Delete study set?',
        message: `Delete “${set.title}”? This will remove the study set and its saved cards.`,
        confirmLabel: 'Delete',
        danger: true
      }))
    )
      return;
    try {
      const response = await apiFetch(`/api/study-sets/${setId}`, { method: 'DELETE', credentials: 'same-origin' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not delete this study set.');
      setStudySets(previous => previous.filter(item => (item._id || item.id) !== setId));
      setMenuSetId(null);
      if (confirmed) setSetDialog(null);
    } catch (deleteError) {
      setError(deleteError.message || 'Could not delete this study set.');
    }
  }
  async function duplicateStudySet(set) {
    try {
      // The dashboard list is a light summary, so load the full set (notes, quizzes…) before copying it.
      const fullResponse = await apiFetch(`/api/study-sets/${set._id || set.id}`, { credentials: 'same-origin' });
      const fullSet = await fullResponse.json();
      if (!fullResponse.ok) throw new Error(fullSet.error || 'Could not duplicate this set.');
      const { _id, id, createdAt, updatedAt, shareToken, access, ...rest } = fullSet;
      const response = await apiFetch('/api/study-sets', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...rest, title: `${set.title} (copy)` })
      });
      const copy = await response.json();
      if (!response.ok) {
        if (response.status === 403 && copy.code === 'PLAN_REQUIRED')
          window.dispatchEvent(new CustomEvent('ontrack-open-upgrade', { detail: { reason: copy.error } }));
        throw new Error(copy.error || 'Could not duplicate this set.');
      }
      setStudySets(previous => [copy, ...previous]);
      setMenuSetId(null);
    } catch (duplicateError) {
      setError(duplicateError.message || 'Could not duplicate this study set.');
    }
  }
  async function reorderStudySet(set, direction) {
    const ordered = [...studySets].sort(
      (a, b) =>
        Number(a.sortOrder || 0) - Number(b.sortOrder || 0) || new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0)
    );
    const index = ordered.findIndex(item => (item._id || item.id) === (set._id || set.id));
    const target = index + direction;
    if (index < 0 || target < 0 || target >= ordered.length) return;
    [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
    const reordered = ordered.map((item, position) => ({ ...item, sortOrder: position }));
    setStudySets(reordered);
    setManualOrder(true);
    setSortMode('custom');
    setMenuSetId(null);
    try {
      const results = await Promise.all(
        reordered.map(item =>
          apiFetch(`/api/study-sets/${item._id || item.id}`, {
            method: 'PATCH',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sortOrder: item.sortOrder })
          })
        )
      );
      if (results.some(result => !result.ok)) throw new Error();
    } catch {
      setError('Order changed on this screen but could not be saved.');
    }
  }
  function startAction(label) {
    if (label === 'Upload Materials') {
      openUpload();
      return;
    }
    if (label === 'Plan my Study Time') {
      navigate('/app/tools/study-plan');
      return;
    }
    if (label === 'Play a Game') {
      navigate(selectedSetId ? `/app/sets/${selectedSetId}?tab=arcade` : '/app/tools/arcade');
      return;
    }
    if (label === 'Start a Tutor Session' || label === 'Start a Guided Chat') {
      setChatOpen(true);
      return;
    }
    if (
      label === 'Create Flashcards' ||
      label === 'Take a Quiz' ||
      label === 'Take a Practice Test' ||
      label === 'Create an Audio Recap' ||
      label === 'Create a Cheatsheet' ||
      label === 'Create a Read Article'
    ) {
      if (!selectedSetId) {
        openUpload();
        return;
      }
      const tab =
        label === 'Create Flashcards'
          ? 'flashcards'
          : label === 'Take a Quiz'
            ? 'quiz'
            : label === 'Take a Practice Test'
              ? 'tests'
              : label === 'Create an Audio Recap'
                ? 'audio'
                : 'notes';
      navigate(`/app/sets/${selectedSetId}?tab=${tab}`);
      return;
    }
    if (label === 'Create an Explainer Video') {
      navigate('/app/tools/explainer-video');
      return;
    }
    if (label === 'Start a Live Lecture') {
      navigate(selectedSetId ? `/app/sets/${selectedSetId}?tab=live` : '/app/tools/record-lecture');
      return;
    }
    if (label === 'Explore more prompts') setPrompt('Help me study the key ideas in my materials');
  }

  async function sendPrompt(e) {
    e.preventDefault();
    const message = prompt.trim();
    if (!message) return;
    if (!selectedSetId) {
      setChatOpen(true);
      setChatMessage('Add a study set before starting a tutor chat.');
      return;
    }
    setChatOpen(true);
    setChatBusy(true);
    setChatMessage('');
    try {
      const res = await apiFetch('/api/tutor/chat', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, setId: selectedSetId })
      });
      const data = await res.json();
      setChatMessage(res.ok ? data.reply : data.error || 'Tutor chat is not available.');
    } catch {
      setChatMessage('Tutor chat could not connect.');
    } finally {
      setChatBusy(false);
    }
  }

  async function sendChat(e) {
    e.preventDefault();
    if (!prompt.trim()) return;
    setChatBusy(true);
    setChatMessage('');
    try {
      const res = await apiFetch('/api/tutor/chat', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: prompt.trim(), setId: selectedSetId })
      });
      const data = await res.json();
      setChatMessage(res.ok ? data.reply : data.error || 'Tutor chat is not available.');
    } catch {
      setChatMessage('Tutor chat could not connect.');
    } finally {
      setChatBusy(false);
      setPrompt('');
    }
  }

  if (authLoading || !user) return <div className="platform-loading">Opening your study space…</div>;
  return (
    <div className={`platform-shell student-app-shell dashboard-app-shell ${chatOpen ? 'chat-open' : 'chat-closed'}`}>
      <Sidebar onOpenUpload={openUpload} onOpenSearch={() => setSearchOpen(v => !v)} />
      <main className="platform-main">
        <TopBar
          onOpenUpload={openUpload}
          searchQuery={searchQuery}
          onSearch={setSearchQuery}
          searchOpen={searchOpen}
          context={isMaterialLibrary ? 'My Materials' : isSetLibrary ? 'My Study Sets' : ''}
        />
        <div className={`platform-content-scroll ${isSetLibrary ? 'sets-page' : 'home-page'}`}>
          {error && (
            <div className="platform-alert" role="alert">
              {error}
              <button type="button" onClick={loadData}>
                Try again
              </button>
            </div>
          )}
          {notice && (
            <div className="sets-notice" role="status">
              {notice}
            </div>
          )}
          {isMaterialLibrary ? (
            <>
              <div className="sets-toolbar materials-toolbar">
                <label className="sets-search">
                  <Icon name="search" />
                  <input
                    aria-label="Search materials"
                    value={searchQuery}
                    onChange={event => setSearchQuery(event.target.value)}
                    placeholder="Search materials…"
                  />
                </label>
                <Link to="/app/sets" className="soft-action">
                  <Icon name="cards" size={15} /> <span>My Study Sets</span>
                </Link>
                <button type="button" className="solid-action" onClick={openUpload}>
                  <Icon name="plus" size={15} /> <span>Upload Materials</span>
                </button>
              </div>
              <div className="material-library-grid">
                {materials
                  .filter(
                    item =>
                      !searchQuery ||
                      `${item.filename || ''} ${item.source || ''}`.toLowerCase().includes(searchQuery.toLowerCase())
                  )
                  .map((material, index) => (
                    <article className="material-library-card" key={material._id || material.id || index}>
                      <span className={`material-art material-tone-${index % 5}`}>
                        <Icon name="read" />
                      </span>
                      <strong>{material.filename || 'Study material'}</strong>
                      <small>
                        {material.source === 'upload' ? 'Uploaded material' : 'Notes'} ·{' '}
                        {material.createdAt ? relativeTime(material.createdAt) : 'Recently added'}
                      </small>
                      <button
                        type="button"
                        onClick={() =>
                          material.studySetId || material.studySet || selectedSetId
                            ? navigate(
                                `/app/sets/${material.studySetId || material.studySet || selectedSetId}?tab=notes`
                              )
                            : setError('This material is not attached to a study set yet.')
                        }
                      >
                        Open material <Icon name="arrowRight" size={14} />
                      </button>
                    </article>
                  ))}
                {!materials.length && <div className="empty-copy">Your uploaded materials will appear here.</div>}
              </div>
            </>
          ) : isSetLibrary ? (
            <>
              <div className="sets-toolbar">
                <label className="sets-search">
                  <Icon name="search" />
                  <input
                    aria-label="Search study sets"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Search study sets…"
                  />
                </label>
                <label className="sets-sort" aria-label="Sort study sets">
                  <Icon name="clock" size={14} />{' '}
                  <select value={sortMode} onChange={event => setSortMode(event.target.value)}>
                    <option value="recent">Last Accessed</option>
                    <option value="created">Date Created</option>
                    <option value="name">Name</option>
                    {manualOrder && <option value="custom">Custom Order</option>}
                  </select>
                  <Icon name="chevronDown" size={14} />
                </label>
                <Link to="/app/sets?view=materials" className="soft-action">
                  <Icon name="folder" size={15} /> <span>Materials</span>
                </Link>
                <button
                  type="button"
                  className="soft-action"
                  onClick={() => {
                    setGroupName('');
                    setSetDialog({ type: 'group' });
                  }}
                >
                  <Icon name="layers" size={15} /> <span>Create Group</span>
                </button>
                <button type="button" className="solid-action" onClick={openBlankSet}>
                  <Icon name="plus" size={15} /> <span>Create Study Set</span>
                </button>
              </div>
              <div className="set-library-grid">
                <button type="button" className="new-set-card" onClick={openBlankSet}>
                  <span className="new-set-cover">
                    <b>＋</b>
                  </span>
                  <strong>New study set</strong>
                  <small>Start from any material</small>
                </button>
                {loading ? (
                  <div className="loading-copy">Loading your study sets…</div>
                ) : (
                  filteredSets.map((set, i) => (
                    <StudySetTile
                      key={set._id || set.id}
                      set={set}
                      index={i}
                      menuOpen={menuSetId === (set._id || set.id)}
                      onMenu={() => setMenuSetId(id => (id === (set._id || set.id) ? null : set._id || set.id))}
                      onOpen={() => navigate(`/app/sets/${set._id || set.id}`)}
                      onRename={() => {
                        setSetDialog({ type: 'edit', set });
                        setMenuSetId(null);
                      }}
                      onMoveGroup={() => {
                        setSetDraft({
                          title: set.title || '',
                          course: set.course || 'General',
                          color: set.color || 'orange'
                        });
                        setSetDialog({ type: 'move', set });
                        setMenuSetId(null);
                      }}
                      onDuplicate={() => duplicateStudySet(set)}
                      onDelete={() => deleteStudySet(set)}
                      onShare={async () => {
                        try {
                          if (set.access !== 'link') {
                            setError('Enable “Anyone with the share link” in Edit Study Set before sharing.');
                            return;
                          }
                          await navigator.clipboard.writeText(
                            `${window.location.origin}/shared/sets/${set.shareToken}`
                          );
                          setNotice('Study set link copied.');
                          setTimeout(() => setNotice(''), 2500);
                        } catch {
                          setError('Could not copy the study set link.');
                        }
                        setMenuSetId(null);
                      }}
                      onMoveEarlier={() => reorderStudySet(set, -1)}
                      onMoveLater={() => reorderStudySet(set, 1)}
                    />
                  ))
                )}
              </div>
              {!loading && filteredSets.length === 0 && (
                <div className="empty-copy">Your new study sets will show up here. Add materials to get started.</div>
              )}
            </>
          ) : (
            <>
              <section className="home-composer">
                <div className="home-title-row">
                  <img src="/assets/ontrack/mascot-mark.svg" alt="" />
                  <h1>{t('dash.greeting')}</h1>
                </div>
                <form className="home-prompt-box" onSubmit={sendPrompt}>
                  {studySets.length > 0 && (
                    <button
                      type="button"
                      className="selected-set-chip"
                      onClick={() => navigate(`/app/sets/${selectedSetId}`)}
                    >
                      <span className="tiny-set-icon">▤</span>
                      {studySets[0].title}
                      <span>⌄</span>
                    </button>
                  )}
                  <label className="visually-hidden" htmlFor="home-study-prompt">
                    Ask OnTrack
                  </label>
                  <textarea
                    id="home-study-prompt"
                    rows="2"
                    value={prompt}
                    onChange={e => setPrompt(e.target.value)}
                    placeholder={t('dash.promptPlaceholder')}
                  />
                  <div className="composer-tools">
                    <button type="button" className="composer-attach" onClick={openUpload} aria-label="Add or attach">
                      ＋
                    </button>
                    <button
                      type="button"
                      className={`guided-toggle ${guided ? 'on' : ''}`}
                      onClick={() => setGuided(v => !v)}
                      aria-pressed={guided}
                    >
                      <span>⌁</span>
                      {guided ? 'Guided' : 'Direct'}
                    </button>
                    <span className="composer-spacer" />
                    <button
                      type="submit"
                      className="send-prompt"
                      aria-label="Send"
                      disabled={chatBusy || !prompt.trim()}
                    >
                      {chatBusy ? '…' : '↑'}
                    </button>
                  </div>
                </form>
              </section>
              <section id="quick-actions" className="quick-actions-section">
                <div className="home-section-heading">
                  <h2>{t('dash.quickActions')}</h2>
                </div>
                <div className="quick-actions-strip">
                  {quickActions.map(([label, icon, tone]) => {
                    const actionKey = {
                      'Start a Live Lecture': 'dash.startLiveLecture',
                      'Upload Materials': 'dash.uploadMaterials',
                      'Start a Tutor Session': 'dash.startTutor',
                      'Start a Guided Chat': 'dash.startGuidedChat',
                      'Create Flashcards': 'dash.createFlashcards',
                      'Take a Quiz': 'dash.takeQuiz',
                      'Take a Practice Test': 'dash.takeTest',
                      'Create an Audio Recap': 'dash.createAudio',
                      'Create an Explainer Video': 'dash.createVideo',
                      'Create a Read Article': 'dash.createArticle',
                      'Plan my Study Time': 'dash.planTime',
                      'Play a Game': 'dash.playGame'
                    }[label];
                    return (
                      <button
                        key={label}
                        className="quick-action-card"
                        type="button"
                        onClick={() => startAction(label)}
                      >
                        <span className={`quick-action-art ${tone}`}>
                          <Icon name={icon} />
                        </span>
                        <span className="quick-action-label">{actionKey ? t(actionKey) : label}</span>
                        <span className="quick-action-arrow">↗</span>
                      </button>
                    );
                  })}
                </div>
              </section>
              {academicSummary && (
                <section className="home-section platform-announcements academic-overview">
                  <div className="home-section-heading">
                    <h2>{t('dash.academicProgress')}</h2>
                    <Link to="/app/tools/calendar" className="soft-action">
                      {t('dash.openPlanner')} <span>→</span>
                    </Link>
                  </div>
                  <div className="announcement-list">
                    <article>
                      <strong>
                        {academicSummary.analytics.completedTasks} complete · {academicSummary.analytics.pendingTasks}{' '}
                        pending
                      </strong>
                      <p>
                        {academicSummary.analytics.completionRate}% of your academic tasks are complete.{' '}
                        {academicSummary.workload.overdueTasks
                          ? `${academicSummary.workload.overdueTasks} task${academicSummary.workload.overdueTasks === 1 ? '' : 's'} overdue.`
                          : 'No overdue tasks.'}
                      </p>
                    </article>
                    <article>
                      <strong>{academicSummary.workload.pendingWorkloadHours} hours of estimated work</strong>
                      <p>
                        {academicSummary.workload.dueSoon} deadlines in the next 7 days ·{' '}
                        {academicSummary.workload.overloadedDays} days with more work than available study time.
                      </p>
                    </article>
                    <article className="productivity-trend-card">
                      <strong>{academicSummary.analytics.studyHours} study hours recorded</strong>
                      <p>Daily study time · last 7 days</p>
                      <div
                        className="productivity-bars"
                        role="img"
                        aria-label="Study minutes during the last seven days"
                      >
                        {academicSummary.analytics.studyMinutesByDay.map(day => (
                          <span key={day.date} title={`${day.minutes} minutes`}>
                            <i
                              style={{
                                height: `${Math.max(4, Math.min(100, (day.minutes / Math.max(1, ...academicSummary.analytics.studyMinutesByDay.map(item => item.minutes))) * 100))}%`
                              }}
                            />
                          </span>
                        ))}
                      </div>
                    </article>
                  </div>
                </section>
              )}
              <section className="home-section recent-sets-section">
                <div className="home-section-heading">
                  <h2>{t('dash.recentSets')}</h2>
                  <button type="button" className="solid-action new-shortcut" onClick={openBlankSet}>
                    ＋ <span>{t('dash.new')}</span>
                  </button>
                </div>
                {loading ? (
                  <div className="loading-copy">Loading your study sets…</div>
                ) : (
                  <div className="recent-sets-grid">
                    {filteredSets.slice(0, 5).map((set, i) => (
                      <StudySetTile
                        key={set._id || set.id}
                        set={set}
                        index={i}
                        onOpen={() => navigate(`/app/sets/${set._id || set.id}`)}
                      />
                    ))}
                    {studySets.length === 0 && (
                      <div className="course-empty-card">
                        <strong>One study set for each class</strong>
                        <span>Start by adding your course materials.</span>
                        <button type="button" onClick={openBlankSet}>
                          ＋ New Set
                        </button>
                      </div>
                    )}
                    {studySets.length > 0 && (
                      <Link className="all-sets-tile" to="/app/sets">
                        View all study sets <span>→</span>
                      </Link>
                    )}
                  </div>
                )}
              </section>
              <section className="home-section recent-materials-section">
                <div className="home-section-heading">
                  <h2>{t('dash.recentMaterials')}</h2>
                  <Link to="/app/sets?view=materials" className="soft-action">
                    {t('dash.allSets')} <span>→</span>
                  </Link>
                </div>
                {materials.length ? (
                  <div className="recent-material-list">
                    {materials.slice(0, 5).map((material, i) => {
                      const linkedSetId =
                        material.studySetId || material.studySet?._id || material.studySet || selectedSetId;
                      return (
                        <button
                          type="button"
                          className="material-tile"
                          key={material._id || material.id || i}
                          onClick={() => linkedSetId && navigate(`/app/sets/${linkedSetId}?tab=notes`)}
                        >
                          <span className={`material-art material-tone-${i % 5}`}>
                            <Icon name="read" />
                          </span>
                          <span>
                            <strong>{material.filename || material.title || material.name || 'Study material'}</strong>
                            <small>{material.fileName || 'Course notes'}</small>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="course-empty-card materials-empty">
                    <strong>Add your classes</strong>
                    <span>Upload material and organize it by course.</span>
                    <button type="button" onClick={openUpload}>
                      Upload Materials
                    </button>
                  </div>
                )}
              </section>
              <section className="home-section platform-announcements">
                <div className="home-section-heading">
                  <h2>{t('dash.announcements')}</h2>
                </div>
                <div className="announcement-list">
                  <article>
                    <strong>Build a focused study plan</strong>
                    <p>Bring your course material together and choose what to review next.</p>
                  </article>
                  <article>
                    <strong>Use active recall to review</strong>
                    <p>Turn your notes into flashcards and practice questions.</p>
                  </article>
                  <article>
                    <strong>Keep your study calendar handy</strong>
                    <p>Add sessions to your OnTrack calendar and export them when you need.</p>
                  </article>
                </div>
              </section>
              <section className="home-section recent-activities">
                <div className="home-section-heading">
                  <h2>{t('dash.recentActivities')}</h2>
                  <button type="button" className="soft-action">
                    All activities <span>→</span>
                  </button>
                </div>
                {stats.cardsMastered ? (
                  <p>{stats.cardsMastered} cards mastered so far.</p>
                ) : (
                  <div className="activities-empty">
                    <img src="/assets/ontrack/mascot-mark.svg" alt="" />
                    <strong>No activities yet</strong>
                    <span>
                      The flashcards, quizzes, and other activities you complete in your study sets will appear here.
                    </span>
                    <button
                      type="button"
                      className="text-link-button"
                      onClick={() => document.querySelector('#quick-actions')?.scrollIntoView({ behavior: 'smooth' })}
                    >
                      Choose a quick action
                    </button>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </main>
      {chatOpen && (
        <aside className="platform-chat-panel" aria-label="OnTrack tutor">
          <div className="chat-panel-header">
            <button type="button" className="chat-title">
              Chat⌄
            </button>
            <span />
            <button type="button" aria-label="New chat" onClick={() => setChatMessage('')}>
              ＋
            </button>
            <button type="button" aria-label="Close chat" onClick={() => setChatOpen(false)}>
              ▣
            </button>
          </div>
          <div className="chat-panel-body">
            <img src="/assets/ontrack/mascot-mark.svg" alt="" />
            <h2>How can I help?</h2>
            <p>Ask about your study materials or choose a quick action.</p>
            {chatMessage && (
              <div className="chat-unavailable" role="status">
                {chatMessage}
              </div>
            )}
            {!chatMessage && (
              <div className="chat-suggestions">
                <button type="button" onClick={() => setPrompt('Explain the key ideas in my study set')}>
                  Explain this study set
                </button>
                <button type="button" onClick={() => setPrompt('Create flashcards from my notes')}>
                  Create flashcards
                </button>
                <button type="button" onClick={() => setPrompt('Make me a study plan')}>
                  Make a study plan
                </button>
              </div>
            )}
          </div>
          <form className="chat-panel-form" onSubmit={sendChat}>
            <button type="button" aria-label="Attach a file" onClick={openUpload}>
              ＋
            </button>
            <textarea
              rows="2"
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              placeholder="Ask your OnTrack tutor anything…"
            />
            <button type="submit" aria-label="Send message" disabled={chatBusy || !prompt.trim()}>
              {chatBusy ? '…' : '↑'}
            </button>
            <div>
              <button type="button" onClick={() => setGuided(v => !v)}>
                {guided ? '⌁ Guided' : '⌁ Direct'}
              </button>
            </div>
          </form>
        </aside>
      )}
      {!chatOpen && (
        <button
          type="button"
          className="floating-chat-open"
          aria-label="Open Sparky chat"
          onClick={() => setChatOpen(true)}
        >
          <img src="/assets/ontrack/mascot-mark.svg" alt="" />
          <span>Chat</span>
        </button>
      )}
      <UploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onCreated={handleSetCreated}
        initialTab={uploadInitialTab}
      />
      {setDialog?.type === 'edit' && (
        <StudySetSettingsModal
          studySet={setDialog.set}
          onClose={() => setSetDialog(null)}
          onSave={changes => saveSetChanges(setDialog.set._id || setDialog.set.id, changes)}
          onDelete={async () => {
            const id = setDialog.set._id || setDialog.set.id;
            const response = await apiFetch(`/api/study-sets/${id}`, { method: 'DELETE', credentials: 'same-origin' });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || 'Could not delete this study set.');
            setStudySets(previous => previous.filter(item => (item._id || item.id) !== id));
            setMenuSetId(null);
            setSetDialog(null);
          }}
        />
      )}
      {setDialog?.type === 'move' && (
        <div
          className="set-modal-backdrop"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setSetDialog(null);
          }}
        >
          <form
            className="set-modal group-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="move-set-title"
            onSubmit={async event => {
              event.preventDefault();
              try {
                await saveSetChanges(setDialog.set._id || setDialog.set.id, { course: setDraft.course });
              } catch (moveError) {
                setError(moveError.message);
              }
            }}
          >
            <header>
              <span className="set-modal-cover cyan">▦</span>
              <h2 id="move-set-title">Move to group</h2>
              <button type="button" aria-label="Close" onClick={() => setSetDialog(null)}>
                ×
              </button>
            </header>
            <p>
              Choose a group for <strong>{setDialog.set.title}</strong>.
            </p>
            <label>
              Group
              <select
                autoFocus
                value={setDraft.course}
                onChange={event => setSetDraft(draft => ({ ...draft, course: event.target.value }))}
              >
                <option value="General">General</option>
                {groups
                  .filter(group => group.name !== 'General')
                  .map(group => (
                    <option value={group.name} key={group.id || group.name}>
                      {group.name}
                    </option>
                  ))}
              </select>
            </label>
            <footer>
              <button type="button" className="soft-action" onClick={() => setSetDialog(null)}>
                Cancel
              </button>
              <button type="submit" className="solid-action">
                Move set
              </button>
            </footer>
          </form>
        </div>
      )}
      {setDialog?.type === 'group' && (
        <div
          className="set-modal-backdrop"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setSetDialog(null);
          }}
        >
          <form
            className="set-modal group-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="group-modal-title"
            onSubmit={async event => {
              event.preventDefault();
              try {
                const response = await apiFetch('/api/courses', {
                  method: 'POST',
                  credentials: 'same-origin',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ name: groupName.trim() })
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.error || 'Could not create this group.');
                setGroups(previous => [...previous, data]);
                setSetDialog(null);
                setNotice(`Group “${data.name}” created. Assign study sets from their options menu.`);
                setTimeout(() => setNotice(''), 4000);
              } catch (groupError) {
                setError(groupError.message || 'Could not create this group.');
              }
            }}
          >
            <header>
              <span className="set-modal-cover cyan">▦</span>
              <h2 id="group-modal-title">Create Group</h2>
              <button type="button" aria-label="Close" onClick={() => setSetDialog(null)}>
                ×
              </button>
            </header>
            <p>Organize study sets by class or subject.</p>
            <label>
              Group name
              <input
                autoFocus
                required
                maxLength="80"
                value={groupName}
                onChange={event => setGroupName(event.target.value)}
                placeholder="e.g. Biology 101"
              />
            </label>
            <footer>
              <button type="button" className="soft-action" onClick={() => setSetDialog(null)}>
                Cancel
              </button>
              <button type="submit" className="solid-action">
                Create Group
              </button>
            </footer>
          </form>
        </div>
      )}
    </div>
  );
}

function StudySetTile({
  set,
  index = 0,
  onOpen,
  menuOpen,
  onMenu,
  onRename,
  onMoveGroup,
  onDuplicate,
  onDelete,
  onShare,
  onMoveEarlier,
  onMoveLater
}) {
  const palette = ['orange', 'lilac', 'cyan', 'green', 'yellow'];
  const coverColor = set.coverColor || (String(set.color || '').startsWith('#') ? set.color : undefined);
  return (
    <article className="study-set-tile-wrap">
      <button type="button" className="study-set-tile" onClick={onOpen}>
        <span
          className={`study-set-cover ${set.color || palette[index % palette.length]}`}
          style={coverColor ? { background: coverColor } : undefined}
        >
          {set.coverImage ? (
            <img className="study-set-cover-image" src={set.coverImage} alt="" />
          ) : (
            <>
              <span className="cover-icon">{set.sticker || set.icon || <Icon name="read" />}</span>
              {set.coverDrawing && (
                <svg className="tile-cover-drawing" viewBox="0 0 300 420" preserveAspectRatio="none">
                  <path
                    d={set.coverDrawing}
                    stroke={set.ink || '#222'}
                    strokeWidth={set.strokeWidth || 5}
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </>
          )}
          <span className="cover-shadow" />
        </span>
        <strong>{set.title}</strong>
        <small>
          <Icon name="cards" size={12} /> {set.cards?.length || set.materialCount || 0} &nbsp;|&nbsp;{' '}
          {set.updatedAt ? relativeTime(set.updatedAt) : 'Recently added'}
        </small>
      </button>
      <button
        type="button"
        className="set-tile-menu-button"
        aria-label={`Options for ${set.title}`}
        aria-expanded={menuOpen}
        onClick={onMenu}
      >
        ···
      </button>
      {menuOpen && (
        <>
          <button className="set-menu-dismiss" aria-label="Close set menu" onClick={onMenu} />
          <div className="set-tile-menu" role="menu">
            <button type="button" role="menuitem" onClick={onOpen}>
              <Icon name="arrowUpRight" size={14} /> Open
            </button>
            <button type="button" role="menuitem" onClick={onRename}>
              <Icon name="edit" size={14} /> Edit study set
            </button>
            <button type="button" role="menuitem" onClick={onMoveGroup}>
              <Icon name="folder" size={14} /> Move to group
            </button>
            <button type="button" role="menuitem" onClick={onMoveEarlier}>
              <Icon name="chevronLeft" size={14} /> Move earlier
            </button>
            <button type="button" role="menuitem" onClick={onMoveLater}>
              <Icon name="chevronRight" size={14} /> Move later
            </button>
            <button type="button" role="menuitem" onClick={onDuplicate}>
              <Icon name="copy" size={14} /> Duplicate
            </button>
            <button type="button" role="menuitem" onClick={onShare}>
              <Icon name="share" size={14} /> Share
            </button>
            <button type="button" role="menuitem" className="delete" onClick={onDelete}>
              <Icon name="trash" size={14} /> Delete study set
            </button>
          </div>
        </>
      )}
    </article>
  );
}
function relativeTime(value) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}
