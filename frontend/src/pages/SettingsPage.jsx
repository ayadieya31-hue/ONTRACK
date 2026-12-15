import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import { STUDY_LEVELS } from '../data/translations.js';
import Sidebar from '../components/Sidebar.jsx';
import TopBar from '../components/TopBar.jsx';
import UploadModal from '../components/UploadModal.jsx';
import Icon from '../components/Icon.jsx';
import '../styles/platform.css';
import '../styles/settings.css';

import { apiFetch } from '../api/client.js';
import { isPaidPlan, isTrialActive } from '../utils/plans.js';
import { cardBrandLabel, formatCountdown, formatDT, formatDate, useCountdown } from '../utils/billing.js';
import { useConfirm } from '../context/ConfirmContext.jsx';
const TABS = [
  ['settings', 'Settings'],
  ['subscription', 'Subscription'],
  ['usage', 'Usage'],
  ['notifications', 'Notifications'],
  ['personalization', 'Personalization'],
  ['integrations', 'Integrations'],
  ['privacy', 'Privacy & Data'],
  ['support', 'Support']
];

const METRIC_VISUALS = {
  studySets: { icon: 'folder', tone: 'gray' },
  fileUploads: { icon: 'fileText', tone: 'gray' },
  practiceTests: { icon: 'chart', tone: 'gray' },
  quizzes: { icon: 'checklist', tone: 'blue' },
  flashcardSets: { icon: 'cards', tone: 'green' },
  readArticles: { icon: 'bookOpen', tone: 'yellow' },
  chatMessages: { icon: 'chat', tone: 'lavender' },
  audioRecaps: { icon: 'audio', tone: 'lavender' }
};

// Access is guarded by <ProtectedRoute> in App.jsx.
export default function SettingsPage() {
  const confirm = useConfirm();
  const { user, refresh, cancelPlan, resumePlan, logout } = useAuth();
  const { language, t } = useI18n();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = TABS.some(([id]) => id === searchParams.get('tab')) ? searchParams.get('tab') : 'usage';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [uploadOpen, setUploadOpen] = useState(false);

  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Account settings form
  const [displayName, setDisplayName] = useState(user?.name || '');
  const [studyLevel, setStudyLevel] = useState(user?.studyLevel || '');
  const [specialty, setSpecialty] = useState(user?.specialty || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Usage tab state
  const [usageData, setUsageData] = useState({ metrics: [], unlimited: false, plan: user?.plan || 'free' });
  const [usageBusy, setUsageBusy] = useState(false);

  // Privacy & Data state
  const [deletedItems, setDeletedItems] = useState([]);
  const [deletedBusy, setDeletedBusy] = useState(false);
  const [actionId, setActionId] = useState('');
  const [confirmAccountDelete, setConfirmAccountDelete] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Notifications & Preferences state
  const [browserReminders, setBrowserReminders] = useState(
    () => window.localStorage.getItem('ontrack-calendar-reminders') === 'true'
  );
  const [googleCalStatus, setGoogleCalStatus] = useState({ configured: false, connected: false });

  // Appearance (Personalization tab synced with Sidebar localStorage keys)
  const [theme, setTheme] = useState(() => window.localStorage.getItem('ontrack-theme') || 'system');
  const [accent, setAccent] = useState(() => window.localStorage.getItem('ontrack-accent') || 'lavender');
  const [font, setFont] = useState(() => window.localStorage.getItem('ontrack-font') || 'ontrack');
  const [textSize, setTextSize] = useState(() => window.localStorage.getItem('ontrack-text-size') || 'default');

  // Support tab state
  const [supportKind, setSupportKind] = useState('support');
  const [supportFormOpen, setSupportFormOpen] = useState(false);
  const [supportSubject, setSupportSubject] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportBusy, setSupportBusy] = useState(false);
  const [tickets, setTickets] = useState([]);

  useEffect(() => {
    setDisplayName(user?.name || '');
    setStudyLevel(user?.studyLevel || '');
    setSpecialty(user?.specialty || '');
  }, [user?.name, user?.studyLevel, user?.specialty]);

  const switchTab = id => {
    setActiveTab(id);
    setError('');
    setNotice('');
    setSearchParams({ tab: id }, { replace: true });
  };

  const loadUsage = useCallback(async () => {
    setUsageBusy(true);
    try {
      const response = await apiFetch('/api/settings/usage', { credentials: 'same-origin' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load usage limits.');
      setUsageData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setUsageBusy(false);
    }
  }, []);

  const loadDeleted = useCallback(async () => {
    setDeletedBusy(true);
    try {
      const response = await apiFetch('/api/settings/deleted', { credentials: 'same-origin' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load recently deleted items.');
      setDeletedItems(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletedBusy(false);
    }
  }, []);

  // Billing history (Subscription tab)
  const [payments, setPayments] = useState([]);
  const [paymentsLoaded, setPaymentsLoaded] = useState(false);
  const [planBusy, setPlanBusy] = useState(false);
  const loadPayments = useCallback(async () => {
    try {
      const response = await apiFetch('/api/billing/payments');
      const data = await response.json();
      if (response.ok) setPayments(data.payments || []);
    } catch {
      /* the history card shows an empty state */
    } finally {
      setPaymentsLoaded(true);
    }
  }, []);

  const loadSupportHistory = useCallback(async () => {
    try {
      const response = await apiFetch('/api/settings/support', { credentials: 'same-origin' });
      const data = await response.json();
      if (response.ok) setTickets(data.tickets || []);
    } catch {
      /* ignore background history load */
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'usage') loadUsage();
    else if (activeTab === 'subscription') loadPayments();
    else if (activeTab === 'privacy') loadDeleted();
    else if (activeTab === 'support') loadSupportHistory();
    else if (activeTab === 'integrations') {
      apiFetch('/api/calendar/google/status', { credentials: 'same-origin' })
        .then(r => r.json())
        .then(d => setGoogleCalStatus({ configured: Boolean(d.configured), connected: Boolean(d.connected) }))
        .catch(() => {});
    }
  }, [activeTab, user?.plan, user?.role, loadUsage, loadDeleted, loadSupportHistory, loadPayments]);

  const handleSaveProfile = async event => {
    event.preventDefault();
    setSavingProfile(true);
    setError('');
    setNotice('');
    try {
      const response = await apiFetch('/api/users/me', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: displayName.trim(),
          preferredLanguage: language,
          studyLevel,
          specialty: specialty.trim()
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update your profile.');
      await refresh();
      setNotice('Profile saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const updatePreference = async patch => {
    setError('');
    try {
      const response = await apiFetch('/api/settings/preferences', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update preference.');
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  };

  const restoreDeleted = async id => {
    setActionId(id);
    setError('');
    setNotice('');
    try {
      const response = await apiFetch(`/api/settings/deleted/${encodeURIComponent(id)}/restore`, {
        method: 'POST',
        credentials: 'same-origin'
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 403 && data.code === 'PLAN_REQUIRED') {
          window.dispatchEvent(new CustomEvent('ontrack-open-upgrade', { detail: { reason: data.error } }));
        }
        throw new Error(data.error || 'Could not restore item.');
      }
      setDeletedItems(items => items.filter(item => item.id !== id));
      setNotice(`Restored "${data.restored?.title || 'Study Set'}".`);
    } catch (err) {
      setError(err.message);
    } finally {
      setActionId('');
    }
  };

  const permanentDelete = async item => {
    if (
      !(await confirm({
        title: 'Delete permanently?',
        message: `Permanently delete "${item.title}"? This cannot be undone.`,
        confirmLabel: 'Delete forever',
        danger: true
      }))
    )
      return;
    setActionId(item.id);
    setError('');
    setNotice('');
    try {
      const response = await apiFetch(`/api/settings/deleted/${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
        credentials: 'same-origin'
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not permanently delete item.');
      setDeletedItems(list => list.filter(x => x.id !== item.id));
      setNotice(`"${item.title}" was permanently removed.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setActionId('');
    }
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    setError('');
    try {
      const response = await apiFetch('/api/settings/account', {
        method: 'DELETE',
        credentials: 'same-origin'
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not delete this account.');
      await refresh();
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
      setDeletingAccount(false);
    }
  };

  const applyThemeChoice = mode => {
    setTheme(mode);
    if (mode === 'system') {
      window.localStorage.removeItem('ontrack-theme');
      const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      document.documentElement.dataset.theme = prefersDark ? 'dark' : 'light';
    } else {
      window.localStorage.setItem('ontrack-theme', mode);
      document.documentElement.dataset.theme = mode;
    }
    window.dispatchEvent(new Event('ontrack-appearance-change'));
  };

  const applyAppearanceSetting = (key, attr, value, setter) => {
    setter(value);
    if (value === 'default' || value === 'ontrack' || value === 'lavender') {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
    document.documentElement.dataset[attr] = value;
  };

  const toggleBrowserReminders = async () => {
    const next = !browserReminders;
    if (next && 'Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
    setBrowserReminders(next);
    window.localStorage.setItem('ontrack-calendar-reminders', String(next));
    window.dispatchEvent(new Event('ontrack-calendar-reminders-changed'));
  };

  const handleSupportSubmit = async event => {
    event.preventDefault();
    setSupportBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await apiFetch('/api/settings/support', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: supportKind, subject: supportSubject, message: supportMessage })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not submit your message.');
      setTickets(prev => [data.ticket, ...prev]);
      setSupportSubject('');
      setSupportMessage('');
      setSupportFormOpen(false);
      setNotice(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSupportBusy(false);
    }
  };

  const isAdmin = user?.role === 'admin';
  const planLabel = isAdmin
    ? 'Admin (Full Access)'
    : user?.plan === 'max'
      ? 'Max'
      : user?.plan === 'premium'
        ? 'Premium'
        : 'Free';
  const prefs = user?.preferences || {};
  const subscription = user?.subscription || {};
  const trialActive = !isAdmin && isTrialActive(user);
  const trialSecondsLeft = useCountdown(trialActive ? user.trial.endsAt : null);
  const displayPlanLabel = trialActive && planLabel === 'Free' ? 'Free · Max trial' : planLabel;

  const togglePlanCancellation = async () => {
    if (!subscription.cancelAtPeriodEnd) {
      const ok = await confirm({
        title: 'Cancel your plan?',
        message: subscription.currentPeriodEnd
          ? `You keep every ${planLabel} feature until ${formatDate(subscription.currentPeriodEnd)}. After that your account moves to Free.`
          : 'Your account moves to the Free plan right away.',
        confirmLabel: 'Cancel plan',
        cancelLabel: 'Keep plan',
        danger: true
      });
      if (!ok) return;
    }
    setPlanBusy(true);
    setError('');
    try {
      const res = subscription.cancelAtPeriodEnd ? await resumePlan() : await cancelPlan();
      setNotice(res.message || 'Your plan was updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setPlanBusy(false);
    }
  };

  return (
    <div className="platform-shell student-app-shell settings-shell">
      <Sidebar onOpenUpload={() => setUploadOpen(true)} />
      <main className="platform-main">
        <TopBar
          context={
            <span className="settings-topbar-title">
              <Icon name="settings" size={16} /> {t('settings.title')}
            </span>
          }
          onOpenUpload={() => setUploadOpen(true)}
        />
        <div className="platform-content-scroll">
          <div className="settings-page-wrap">
            <div className="settings-nav-bar">
              <nav className="settings-tab-pillbar" aria-label="Settings sections">
                {TABS.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={activeTab === id ? 'active' : ''}
                    onClick={() => switchTab(id)}
                  >
                    {id === 'settings' ? t('sidebar.settings', label) : label}
                  </button>
                ))}
              </nav>
              <button
                type="button"
                className="settings-signout-pill"
                onClick={async () => {
                  await logout();
                  navigate('/', { replace: true });
                }}
              >
                {t('settings.signOut')}
              </button>
            </div>

            {error && (
              <div className="settings-feedback-banner is-err" role="alert">
                <span>{error}</span>
                <button type="button" onClick={() => setError('')}>
                  Dismiss
                </button>
              </div>
            )}
            {notice && (
              <div className="settings-feedback-banner is-ok" role="status">
                <span>{notice}</span>
                <button type="button" onClick={() => setNotice('')}>
                  Dismiss
                </button>
              </div>
            )}

            {activeTab === 'settings' && (
              <section className="settings-block">
                <div className="settings-section-head">
                  <div>
                    <h1>{t('settings.account')}</h1>
                    <p>{t('settings.accountDesc')}</p>
                  </div>
                </div>
                <form className="settings-card settings-card-grid" onSubmit={handleSaveProfile}>
                  <div className="settings-field-row">
                    <label htmlFor="settings-name">Full name</label>
                    <input
                      id="settings-name"
                      type="text"
                      minLength={2}
                      maxLength={80}
                      value={displayName}
                      onChange={event => setDisplayName(event.target.value)}
                      required
                    />
                  </div>
                  <div className="settings-field-row">
                    <label>Email address</label>
                    <input type="email" value={user?.email || ''} disabled />
                  </div>
                  <div className="settings-field-row">
                    <label htmlFor="settings-study-level">What are you studying for? (customizable)</label>
                    <input
                      id="settings-study-level"
                      list="ontrack-study-levels"
                      type="text"
                      maxLength={80}
                      value={studyLevel}
                      onChange={event => setStudyLevel(event.target.value)}
                      placeholder="Select a level or type your own (e.g. College, Med School, Engineering Prepa…)"
                    />
                    <datalist id="ontrack-study-levels">
                      {STUDY_LEVELS.map(level => (
                        <option key={level.id} value={level.label} />
                      ))}
                    </datalist>
                  </div>
                  <div className="settings-field-row">
                    <label htmlFor="settings-specialty">Speciality / Major / Goal</label>
                    <input
                      id="settings-specialty"
                      type="text"
                      maxLength={140}
                      value={specialty}
                      onChange={event => setSpecialty(event.target.value)}
                      placeholder="e.g. Computer Science, Finance, Medicine, Bac Math…"
                    />
                  </div>
                  <div className="settings-inline-actions">
                    <span className={`rail-account-badge ${isAdmin ? 'is-admin' : `is-${user?.plan || 'free'}`}`}>
                      {isAdmin ? 'ADMIN' : (user?.plan || 'free').toUpperCase()}
                    </span>
                    <button type="submit" className="support-btn-primary" disabled={savingProfile}>
                      {savingProfile ? 'Saving…' : t('settings.save')}
                    </button>
                    {isAdmin && (
                      <Link to="/admin" className="support-btn-secondary">
                        Open Admin Console
                      </Link>
                    )}
                  </div>
                </form>
              </section>
            )}

            {activeTab === 'subscription' && (
              <section className="settings-block">
                <div className="settings-section-head">
                  <div>
                    <h1>Subscription</h1>
                    <p>
                      Your current plan: <strong>{displayPlanLabel}</strong>
                    </p>
                  </div>
                </div>
                <div className="settings-card settings-card-grid">
                  {isAdmin ? (
                    <>
                      <div>
                        <strong style={{ display: 'block', marginBottom: 6 }}>Administrator Access</strong>
                        <p style={{ margin: 0, fontSize: 13, color: '#6b675f' }}>
                          Your account holds the <strong>ADMIN</strong> role, which includes full access to all study
                          tools, explainer video modes, and account administration without a subscription.
                        </p>
                      </div>
                      <div className="settings-inline-actions">
                        <Link to="/admin" className="support-btn-primary">
                          Manage users &amp; plans in Admin
                        </Link>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <strong style={{ display: 'block', marginBottom: 6 }}>OnTrack {planLabel}</strong>
                        <p style={{ margin: 0, fontSize: 13, color: '#6b675f' }}>
                          {user?.plan === 'max'
                            ? `Billed ${user.billingCycle || 'yearly'} · Includes animated & conversation explainer videos, guided AI tutor sessions, syllabus extraction, and unlimited study sets.`
                            : user?.plan === 'premium'
                              ? `Billed ${user.billingCycle || 'yearly'} · Includes unlimited study sets, guided AI tutor sessions, syllabus extraction, adaptive scheduling, and classic explainer videos.`
                              : 'Free plan · Includes up to 6 study sets, flashcards, quizzes up to 10 questions, arcade games, and basic calendar planning.'}
                        </p>
                        {trialActive && trialSecondsLeft > 0 && (
                          <p className="billing-status-line is-trial">
                            Free Max trial · every feature unlocked for {formatCountdown(trialSecondsLeft)} more
                          </p>
                        )}
                        {!trialActive && user?.trial?.expired && !isPaidPlan(user?.plan) && (
                          <p className="billing-status-line is-ended">
                            Your 15-minute free trial has ended. Premium and Max features are locked.
                          </p>
                        )}
                        {isPaidPlan(user?.plan) && subscription.currentPeriodEnd && (
                          <p
                            className={`billing-status-line ${subscription.cancelAtPeriodEnd ? 'is-ended' : 'is-active'}`}
                          >
                            {subscription.cancelAtPeriodEnd
                              ? `Canceled · access ends on ${formatDate(subscription.currentPeriodEnd)}`
                              : `Active · paid through ${formatDate(subscription.currentPeriodEnd)}`}
                          </p>
                        )}
                      </div>
                      <div className="settings-inline-actions">
                        <button
                          type="button"
                          className="support-btn-primary"
                          onClick={() => window.dispatchEvent(new CustomEvent('ontrack-open-upgrade'))}
                        >
                          {user?.plan === 'free' || !user?.plan ? 'Upgrade OnTrack Plan' : 'Change or Compare Plans'}
                        </button>
                        {isPaidPlan(user?.plan) && (
                          <button
                            type="button"
                            className="support-btn-secondary"
                            disabled={planBusy}
                            onClick={togglePlanCancellation}
                          >
                            {planBusy ? 'Updating…' : subscription.cancelAtPeriodEnd ? 'Resume plan' : 'Cancel plan'}
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
                {!isAdmin && (
                  <>
                    {subscription.paymentMethod && (
                      <div className="settings-card billing-card">
                        <strong className="billing-card-title">Payment method</strong>
                        <p className="billing-method">
                          <span className="billing-card-chip">{cardBrandLabel(subscription.paymentMethod.brand)}</span>
                          ···· {subscription.paymentMethod.last4}
                          {subscription.paymentMethod.expMonth && (
                            <small>
                              Expires {String(subscription.paymentMethod.expMonth).padStart(2, '0')}/
                              {String(subscription.paymentMethod.expYear).slice(-2)}
                            </small>
                          )}
                        </p>
                      </div>
                    )}
                    <div className="settings-card billing-card">
                      <strong className="billing-card-title">Billing history</strong>
                      {!paymentsLoaded ? (
                        <p className="billing-empty">Loading payments…</p>
                      ) : payments.length === 0 ? (
                        <p className="billing-empty">No payments yet. Receipts for every plan you buy appear here.</p>
                      ) : (
                        <table className="billing-history-table">
                          <thead>
                            <tr>
                              <th>Date</th>
                              <th>Description</th>
                              <th>Amount</th>
                              <th>Status</th>
                              <th>
                                <span className="billing-sr-only">Receipt</span>
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {payments.map(payment => (
                              <tr key={payment.id}>
                                <td>{formatDate(payment.paidAt)}</td>
                                <td>
                                  OnTrack {payment.plan === 'max' ? 'Max' : 'Premium'} ·{' '}
                                  {payment.billingCycle === 'yearly' ? 'Yearly' : 'Monthly'}
                                  <small>{payment.receiptNumber}</small>
                                </td>
                                <td>{formatDT(payment.amount)}</td>
                                <td>
                                  <span className="billing-paid-pill">Paid</span>
                                </td>
                                <td>
                                  <Link to={`/app/receipts/${payment.id}`} className="billing-receipt-link">
                                    View receipt
                                  </Link>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </>
                )}
              </section>
            )}

            {activeTab === 'usage' && (
              <section className="settings-block">
                <div className="settings-section-head">
                  <div>
                    <h1>Usage &amp; Limits</h1>
                    <p>
                      Your current plan: <strong>{planLabel}</strong>
                    </p>
                  </div>
                  <button type="button" className="settings-refresh-btn" onClick={loadUsage} disabled={usageBusy}>
                    <Icon name="refresh" size={14} /> {usageBusy ? 'Refreshing…' : 'Refresh'}
                  </button>
                </div>

                <div className="usage-cards-grid">
                  {usageData.metrics.map(metric => {
                    const visual = METRIC_VISUALS[metric.id] || { icon: 'folder', tone: 'gray' };
                    const hasLimit = metric.limit !== null && metric.limit !== undefined;
                    const limitReached = hasLimit && metric.count >= metric.limit;
                    const pct = hasLimit
                      ? Math.min(100, Math.round((metric.count / Math.max(1, metric.limit)) * 100))
                      : metric.count > 0
                        ? Math.min(100, 18 + metric.count * 10)
                        : 0;

                    return (
                      <article
                        key={metric.id}
                        className={`usage-metric-card ${limitReached ? 'is-limit-reached' : ''}`}
                      >
                        <div className="usage-metric-top">
                          <span className={`usage-metric-icon tone-${visual.tone}`}>
                            <Icon name={visual.icon} size={18} />
                          </span>
                          <div className="usage-metric-meta">
                            <strong>{metric.label}</strong>
                            <small>
                              {hasLimit ? `${metric.count} / ${metric.limit}` : `${metric.count} · Unlimited`}
                            </small>
                          </div>
                          {limitReached && <span className="usage-limit-pill">Limit reached</span>}
                        </div>
                        <div className="usage-progress-track" aria-hidden="true">
                          <div className="usage-progress-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </article>
                    );
                  })}
                </div>

                {!isAdmin && (user?.plan === 'free' || !user?.plan) && (
                  <button
                    type="button"
                    className="usage-upgrade-banner"
                    onClick={() => window.dispatchEvent(new CustomEvent('ontrack-open-upgrade'))}
                  >
                    Upgrade to OnTrack Premium for unlimited access to all features
                  </button>
                )}
              </section>
            )}

            {activeTab === 'notifications' && (
              <section className="settings-block">
                <div className="settings-section-head">
                  <div>
                    <h1>Notifications</h1>
                    <p>Choose which study reminders and account updates OnTrack sends you.</p>
                  </div>
                </div>
                <div className="settings-card">
                  <div className="settings-toggle-row">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={browserReminders}
                      className={`settings-switch ${browserReminders ? 'is-on' : ''}`}
                      onClick={toggleBrowserReminders}
                    >
                      <span />
                    </button>
                    <div className="settings-toggle-copy">
                      <strong>Calendar &amp; Exam Browser Alerts</strong>
                      <small>Show desktop reminders before scheduled study blocks and exam deadlines.</small>
                    </div>
                  </div>
                  <div className="settings-toggle-row">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={prefs.streakReminders !== false}
                      className={`settings-switch ${prefs.streakReminders !== false ? 'is-on' : ''}`}
                      onClick={() => updatePreference({ streakReminders: !(prefs.streakReminders !== false) })}
                    >
                      <span />
                    </button>
                    <div className="settings-toggle-copy">
                      <strong>Study Streak Reminders</strong>
                      <small>Keep track of daily active-recall goals across your enrolled courses.</small>
                    </div>
                  </div>
                  <div className="settings-toggle-row">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={prefs.weeklyDigest !== false}
                      className={`settings-switch ${prefs.weeklyDigest !== false ? 'is-on' : ''}`}
                      onClick={() => updatePreference({ weeklyDigest: !(prefs.weeklyDigest !== false) })}
                    >
                      <span />
                    </button>
                    <div className="settings-toggle-copy">
                      <strong>Weekly Study Digest</strong>
                      <small>Receive a weekly summary of cards mastered and upcoming milestones.</small>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {activeTab === 'personalization' && (
              <section className="settings-block">
                <div className="settings-section-head">
                  <div>
                    <h1>Personalization</h1>
                    <p>Customize theme, accent color, font style, and reading scale for this device.</p>
                  </div>
                </div>
                <div className="settings-card settings-card-grid">
                  <div className="settings-field-row">
                    <label>Color mode</label>
                    <div className="settings-inline-actions">
                      {[
                        ['light', 'Light'],
                        ['dark', 'Dark'],
                        ['system', 'System']
                      ].map(([val, lbl]) => (
                        <button
                          key={val}
                          type="button"
                          className={theme === val ? 'support-btn-primary' : 'support-btn-secondary'}
                          onClick={() => applyThemeChoice(val)}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="settings-field-row">
                    <label>Accent color</label>
                    <div className="settings-inline-actions">
                      {[
                        ['lavender', 'Lavender'],
                        ['ocean', 'Ocean'],
                        ['sage', 'Sage'],
                        ['rose', 'Rose']
                      ].map(([val, lbl]) => (
                        <button
                          key={val}
                          type="button"
                          className={accent === val ? 'support-btn-primary' : 'support-btn-secondary'}
                          onClick={() => applyAppearanceSetting('ontrack-accent', 'accent', val, setAccent)}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="settings-field-row">
                    <label>Typography</label>
                    <div className="settings-inline-actions">
                      {[
                        ['ontrack', 'OnTrack'],
                        ['modern', 'Modern sans'],
                        ['serif', 'Classic serif']
                      ].map(([val, lbl]) => (
                        <button
                          key={val}
                          type="button"
                          className={font === val ? 'support-btn-primary' : 'support-btn-secondary'}
                          onClick={() => applyAppearanceSetting('ontrack-font', 'font', val, setFont)}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="settings-field-row">
                    <label>Text size</label>
                    <div className="settings-inline-actions">
                      {[
                        ['small', 'Small'],
                        ['default', 'Default'],
                        ['large', 'Large']
                      ].map(([val, lbl]) => (
                        <button
                          key={val}
                          type="button"
                          className={textSize === val ? 'support-btn-primary' : 'support-btn-secondary'}
                          onClick={() => applyAppearanceSetting('ontrack-text-size', 'textSize', val, setTextSize)}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {activeTab === 'integrations' && (
              <section className="settings-block">
                <div className="settings-section-head">
                  <div>
                    <h1>Integrations</h1>
                    <p>Connect external calendars and sign-in providers to keep deadlines synchronized.</p>
                  </div>
                </div>
                <div className="settings-card settings-card-grid">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      flexWrap: 'wrap'
                    }}
                  >
                    <div>
                      <strong style={{ display: 'block', fontSize: 14 }}>Google Calendar Two-Way Sync</strong>
                      <small style={{ color: '#706c64' }}>
                        {googleCalStatus.connected
                          ? 'Connected — academic tasks and study sessions sync automatically.'
                          : googleCalStatus.configured
                            ? 'Ready to connect from your Calendar planner.'
                            : 'Configure GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env to enable live sync.'}
                      </small>
                    </div>
                    <Link to="/app/tools/calendar" className="support-btn-secondary">
                      Open Calendar Settings
                    </Link>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      flexWrap: 'wrap',
                      paddingTop: 12,
                      borderTop: '1px solid #ece8de'
                    }}
                  >
                    <div>
                      <strong style={{ display: 'block', fontSize: 14 }}>Account Authentication</strong>
                      <small style={{ color: '#706c64' }}>
                        {user?.isGoogleUser ? 'Signed in via Google Account' : 'Email & Password authentication'}
                      </small>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {activeTab === 'privacy' && (
              <section className="settings-block">
                <h2>Recently Deleted</h2>
                <p>
                  Items you&apos;ve deleted are kept here for 30 days. After that, they&apos;re permanently removed and
                  cannot be recovered.
                </p>

                {deletedBusy ? (
                  <p style={{ marginTop: 16, fontSize: 12.5, color: '#706c64' }}>Loading recently deleted items…</p>
                ) : deletedItems.length > 0 ? (
                  <div className="deleted-list">
                    {deletedItems.map(item => (
                      <article className="deleted-item-card" key={item.id}>
                        <div className="deleted-item-left">
                          <span className="deleted-item-icon">
                            <Icon name="folder" size={18} />
                          </span>
                          <div>
                            <strong>{item.title}</strong>
                            <small>
                              {item.kind} · <Icon name="clock" size={12} /> {item.daysRemaining}{' '}
                              {item.daysRemaining === 1 ? 'day' : 'days'} remaining
                            </small>
                          </div>
                        </div>
                        <div className="deleted-item-actions">
                          <button
                            type="button"
                            className="deleted-restore-btn"
                            disabled={actionId === item.id}
                            onClick={() => restoreDeleted(item.id)}
                          >
                            <Icon name="refresh" size={14} /> Restore
                          </button>
                          <button
                            type="button"
                            className="deleted-permanent-btn"
                            disabled={actionId === item.id}
                            onClick={() => permanentDelete(item)}
                          >
                            <Icon name="trash" size={14} /> Delete
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="deleted-empty-box">No recently deleted items in the last 30 days.</div>
                )}

                <div className="settings-toggle-row">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(prefs.marketingEmails)}
                    className={`settings-switch ${prefs.marketingEmails ? 'is-on' : ''}`}
                    onClick={() => updatePreference({ marketingEmails: !prefs.marketingEmails })}
                  >
                    <span />
                  </button>
                  <div className="settings-toggle-copy">
                    <strong>Receive Marketing Emails</strong>
                    <small>We&apos;ll send you updates on new features, promotions, and more.</small>
                  </div>
                </div>

                <div className="settings-toggle-row">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={prefs.uploadCompletionEmails !== false}
                    className={`settings-switch ${prefs.uploadCompletionEmails !== false ? 'is-on' : ''}`}
                    onClick={() =>
                      updatePreference({ uploadCompletionEmails: !(prefs.uploadCompletionEmails !== false) })
                    }
                  >
                    <span />
                  </button>
                  <div className="settings-toggle-copy">
                    <strong>Upload Completion Emails</strong>
                    <small>Receive email notifications when your uploaded files are finished processing.</small>
                  </div>
                </div>

                <hr className="settings-divider" />

                <h2>Delete Your Data and Account</h2>
                <p style={{ marginBottom: 14 }}>
                  If you have an active subscription, or trial, please cancel it before deleting your account.
                </p>

                {!confirmAccountDelete ? (
                  <button type="button" className="danger-delete-btn" onClick={() => setConfirmAccountDelete(true)}>
                    <Icon name="trash" size={15} /> Delete Account
                  </button>
                ) : (
                  <div className="settings-card" style={{ borderColor: '#fecaca', marginTop: 10 }}>
                    <strong style={{ display: 'block', color: '#b91c1c', marginBottom: 6 }}>
                      Permanently delete your OnTrack account?
                    </strong>
                    <p style={{ margin: '0 0 12px', fontSize: 12.5, color: '#6b675f' }}>
                      This removes all your study sets, uploaded materials, calendar plans, and chat history
                      permanently.
                    </p>
                    <div className="settings-inline-actions">
                      <button
                        type="button"
                        className="danger-delete-btn"
                        disabled={deletingAccount}
                        onClick={handleDeleteAccount}
                      >
                        {deletingAccount ? 'Deleting…' : 'Yes, permanently delete my account'}
                      </button>
                      <button
                        type="button"
                        className="support-btn-secondary"
                        disabled={deletingAccount}
                        onClick={() => setConfirmAccountDelete(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                <div className="settings-legal-links">
                  <Link to="/privacy">Privacy Policy</Link>
                  <Link to="/terms">Terms of Service</Link>
                </div>
              </section>
            )}

            {activeTab === 'support' && (
              <section className="settings-block">
                <div className="settings-section-head">
                  <div>
                    <h1>Support</h1>
                    <p>Get help with OnTrack or send us feedback.</p>
                  </div>
                </div>

                <div className="support-actions-row">
                  <button
                    type="button"
                    className="support-btn-primary"
                    onClick={() => {
                      setSupportKind('support');
                      setSupportFormOpen(true);
                    }}
                  >
                    <Icon name="chat" size={16} /> Contact Support
                  </button>
                  <button
                    type="button"
                    className="support-btn-secondary"
                    onClick={() => {
                      setSupportKind('feedback');
                      setSupportFormOpen(true);
                    }}
                  >
                    <Icon name="help" size={16} /> Send Feedback
                  </button>
                </div>

                {supportFormOpen && (
                  <form className="support-composer-card settings-card-grid" onSubmit={handleSupportSubmit}>
                    <div className="settings-field-row">
                      <label htmlFor="support-subject">
                        {supportKind === 'feedback' ? 'Feedback topic' : 'How can we help?'}
                      </label>
                      <input
                        id="support-subject"
                        type="text"
                        placeholder={
                          supportKind === 'feedback'
                            ? 'e.g. Idea for flashcards or study timer'
                            : 'e.g. Issue importing my syllabus PDF'
                        }
                        maxLength={160}
                        value={supportSubject}
                        onChange={event => setSupportSubject(event.target.value)}
                        required
                      />
                    </div>
                    <div className="settings-field-row">
                      <label htmlFor="support-message">Details</label>
                      <textarea
                        id="support-message"
                        rows={4}
                        placeholder="Share the details here…"
                        maxLength={4000}
                        value={supportMessage}
                        onChange={event => setSupportMessage(event.target.value)}
                        required
                      />
                    </div>
                    <div className="settings-inline-actions">
                      <button type="submit" className="support-btn-primary" disabled={supportBusy}>
                        {supportBusy
                          ? 'Sending…'
                          : supportKind === 'feedback'
                            ? 'Submit Feedback'
                            : 'Send Support Request'}
                      </button>
                      <button type="button" className="support-btn-secondary" onClick={() => setSupportFormOpen(false)}>
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {tickets.length > 0 && (
                  <div className="support-history-list">
                    {tickets.map(ticket => (
                      <article className="support-ticket-row" key={ticket._id || ticket.id}>
                        <header>
                          <strong>{ticket.subject}</strong>
                          <span>
                            {ticket.kind === 'feedback' ? 'Feedback' : 'Support'} ·{' '}
                            {new Date(ticket.createdAt).toLocaleDateString()}
                          </span>
                        </header>
                        <p>{ticket.message}</p>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </main>
      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onCreated={set => navigate(`/app/sets/${set._id || set.id}`)}
      />
    </div>
  );
}
