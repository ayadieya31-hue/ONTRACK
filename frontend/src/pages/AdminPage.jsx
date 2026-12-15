import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Icon from '../components/Icon.jsx';
import '../styles/app.css';

import { apiFetch } from '../api/client.js';
import { useConfirm } from '../context/ConfirmContext.jsx';
async function readResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'The request could not be completed.');
  return data;
}

export default function AdminPage() {
  const confirm = useConfirm();
  const { user, logout } = useAuth();
  const [section, setSection] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [systemStatus, setSystemStatus] = useState(null);
  const [systemBusy, setSystemBusy] = useState(false);
  const [tickets, setTickets] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [planFilter, setPlanFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(true);
  const [updatingId, setUpdatingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadOverview = useCallback(async () => {
    const data = await readResponse(await apiFetch('/api/admin/overview', { credentials: 'same-origin' }));
    setOverview(data);
  }, []);

  const loadSystemStatus = useCallback(async () => {
    setSystemBusy(true);
    try {
      const data = await readResponse(await apiFetch('/api/admin/system', { credentials: 'same-origin' }));
      setSystemStatus(data);
    } finally {
      setSystemBusy(false);
    }
  }, []);

  const loadSupport = useCallback(async () => {
    const data = await readResponse(await apiFetch('/api/admin/support', { credentials: 'same-origin' }));
    setTickets(data.tickets || []);
  }, []);

  const loadAccounts = useCallback(async () => {
    setBusy(true);
    const query = new URLSearchParams({ page: String(page), limit: '25' });
    if (search.trim()) query.set('search', search.trim());
    if (roleFilter) query.set('role', roleFilter);
    if (planFilter) query.set('plan', planFilter);
    if (statusFilter) query.set('status', statusFilter);
    try {
      const data = await readResponse(await apiFetch(`/api/admin/users?${query}`, { credentials: 'same-origin' }));
      setAccounts(data.users || []);
      setTotal(data.total || 0);
    } finally {
      setBusy(false);
    }
  }, [page, planFilter, roleFilter, search, statusFilter]);

  useEffect(() => {
    if (!user || user.role !== 'admin') return;
    loadOverview().catch(loadError => setError(loadError.message));
  }, [loadOverview, user]);

  useEffect(() => {
    if (!user || user.role !== 'admin') return;
    loadAccounts().catch(loadError => setError(loadError.message));
  }, [loadAccounts, user]);

  useEffect(() => {
    if (!user || user.role !== 'admin') return;
    if (section === 'system') loadSystemStatus().catch(loadError => setError(loadError.message));
    if (section === 'support') loadSupport().catch(loadError => setError(loadError.message));
  }, [loadSupport, loadSystemStatus, section, user]);

  // Sign-in and the admin role are checked by <AdminRoute> in App.jsx (and requireAdmin on the server).

  async function signOut() {
    await logout();
    window.location.assign('/login');
  }

  async function updateAccount(account, changes) {
    setError('');
    setNotice('');
    const id = account._id || account.id;
    setUpdatingId(id);
    try {
      const response = await apiFetch(`/api/admin/users/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changes)
      });
      const data = await readResponse(response);
      setAccounts(current => current.map(item => ((item._id || item.id) === id ? { ...item, ...data.user } : item)));
      setNotice(`${data.user.name}'s account was updated.`);
      await loadOverview();
    } catch (updateError) {
      setError(updateError.message);
    } finally {
      setUpdatingId('');
    }
  }

  async function toggleStatus(account) {
    const nextActive = account.isActive === false;
    const action = nextActive ? 'restore access to' : 'disable';
    if (
      !(await confirm({
        title: 'Change account access?',
        message: `Are you sure you want to ${action} ${account.name}'s account?`,
        confirmLabel: 'Yes, continue',
        danger: action === 'disable'
      }))
    )
      return;
    updateAccount(account, { isActive: nextActive });
  }

  const maxPages = Math.max(1, Math.ceil(total / 25));

  return (
    <main className="admin-page">
      <header className="admin-header">
        <Link to="/app" className="admin-brand">
          <img src="/assets/ontrack/mascot-mark.svg" alt="" /> OnTrack <span>ADMIN</span>
        </Link>
        <div>
          <span>{user.name}</span>
          <Link to="/app" className="admin-action" style={{ background: '#eeece5', color: '#191817' }}>
            Study Space
          </Link>
          <button type="button" onClick={signOut}>
            Log out
          </button>
        </div>
      </header>

      <div className="admin-layout">
        <aside className="admin-nav" aria-label="Admin sections">
          {[
            ['overview', 'Overview', 'chart'],
            ['accounts', 'Accounts', 'user'],
            ['system', 'System status', 'settings'],
            ['support', 'Support inbox', 'chat']
          ].map(([id, label, iconName]) => (
            <button
              type="button"
              key={id}
              className={section === id ? 'active' : ''}
              onClick={() => {
                setError('');
                setNotice('');
                setSection(id);
              }}
            >
              <Icon name={iconName} size={17} /> {label}
            </button>
          ))}
          <div className="admin-nav-note">
            <b>Privacy first</b>
            <p>Account controls never expose learners’ notes, files, or study conversations.</p>
          </div>
        </aside>

        <section className="admin-content">
          {error && (
            <p className="admin-error" role="alert">
              {error}
              <button type="button" onClick={() => setError('')}>
                Dismiss
              </button>
            </p>
          )}
          {notice && (
            <p className="admin-notice" role="status">
              {notice}
              <button type="button" onClick={() => setNotice('')}>
                Dismiss
              </button>
            </p>
          )}

          {section === 'overview' && (
            <>
              <p className="admin-eyebrow">WORKSPACE OVERVIEW</p>
              <div className="admin-title-row">
                <div>
                  <h1>Welcome, {user.name.split(' ')[0]}</h1>
                  <p className="admin-description">A quick view of OnTrack account and learning activity.</p>
                </div>
                <button
                  className="admin-refresh"
                  type="button"
                  onClick={() => {
                    setError('');
                    Promise.all([loadOverview(), loadAccounts()]).catch(loadError => setError(loadError.message));
                  }}
                >
                  <Icon name="refresh" size={16} /> Refresh
                </button>
              </div>
              <div className="admin-stat-grid">
                {[
                  ['Accounts', overview?.users?.total, 'All registered users'],
                  ['Students', overview?.users?.students, 'Learner accounts'],
                  ['Premium / Max', overview?.users?.paid, 'Paid subscriptions'],
                  ['Administrators', overview?.users?.admins, 'Admin access'],
                  ['Active accounts', overview?.users?.active, 'Can sign in'],
                  ['Study sets', overview?.content?.studySets, 'Active in OnTrack'],
                  ['Materials', overview?.content?.materials, 'Files and notes'],
                  ['Study sessions', overview?.recentActivity, 'Last 30 days']
                ].map(([label, value, hint]) => (
                  <article className="admin-stat-card" key={label}>
                    <span>{label}</span>
                    <strong>{value ?? '—'}</strong>
                    <small>{hint}</small>
                  </article>
                ))}
              </div>
              <section className="admin-panel">
                <div>
                  <p className="admin-eyebrow">QUICK ACTION</p>
                  <h2>Manage accounts</h2>
                  <p>Search accounts, assign Free / Premium / Max plans, update admin roles, or disable sign-in.</p>
                </div>
                <button type="button" className="admin-action" onClick={() => setSection('accounts')}>
                  Open accounts <Icon name="arrowRight" size={16} />
                </button>
              </section>
            </>
          )}

          {section === 'accounts' && (
            <>
              <p className="admin-eyebrow">PEOPLE &amp; ACCESS</p>
              <div className="admin-title-row">
                <div>
                  <h1>Accounts</h1>
                  <p className="admin-description">
                    Manage roles, subscription plans, and sign-in access. Changes to role or status end active sessions.
                  </p>
                </div>
                <button
                  className="admin-refresh"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setError('');
                    loadAccounts().catch(loadError => setError(loadError.message));
                  }}
                >
                  <Icon name="refresh" size={16} /> Refresh
                </button>
              </div>

              <div className="admin-toolbar">
                <label className="admin-search">
                  <Icon name="search" size={17} />
                  <input
                    value={search}
                    onChange={event => {
                      setPage(1);
                      setSearch(event.target.value);
                    }}
                    placeholder="Search name or email"
                  />
                </label>
                <select
                  aria-label="Filter by role"
                  value={roleFilter}
                  onChange={event => {
                    setPage(1);
                    setRoleFilter(event.target.value);
                  }}
                >
                  <option value="">All roles</option>
                  <option value="student">Students</option>
                  <option value="admin">Admins</option>
                </select>
                <select
                  aria-label="Filter by plan"
                  value={planFilter}
                  onChange={event => {
                    setPage(1);
                    setPlanFilter(event.target.value);
                  }}
                >
                  <option value="">All plans</option>
                  <option value="free">Free</option>
                  <option value="premium">Premium</option>
                  <option value="max">Max</option>
                </select>
                <select
                  aria-label="Filter by account status"
                  value={statusFilter}
                  onChange={event => {
                    setPage(1);
                    setStatusFilter(event.target.value);
                  }}
                >
                  <option value="">All statuses</option>
                  <option value="active">Active</option>
                  <option value="inactive">Disabled</option>
                </select>
              </div>

              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Account</th>
                      <th>Role</th>
                      <th>Plan</th>
                      <th>Status</th>
                      <th>Joined</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {busy ? (
                      <tr>
                        <td colSpan="6">Loading accounts…</td>
                      </tr>
                    ) : accounts.length ? (
                      accounts.map(account => {
                        const id = String(account._id || account.id);
                        const isUpdating = updatingId === id;
                        const isAdminRow = account.role === 'admin';
                        const isSelf = id === String(user.id);
                        return (
                          <tr key={id}>
                            <td>
                              <b>
                                {account.name}
                                {isAdminRow && (
                                  <span className="admin-role is-admin" style={{ marginLeft: 8 }}>
                                    Admin
                                  </span>
                                )}
                              </b>
                              <small>{account.email}</small>
                            </td>
                            <td>
                              <select
                                aria-label={`Role for ${account.email}`}
                                value={account.role || 'student'}
                                disabled={isUpdating || isSelf}
                                onChange={event => updateAccount(account, { role: event.target.value })}
                              >
                                <option value="student">Student</option>
                                <option value="admin">Admin</option>
                              </select>
                            </td>
                            <td>
                              {isAdminRow ? (
                                <span className="admin-role is-admin">Full access</span>
                              ) : (
                                <select
                                  aria-label={`Plan for ${account.email}`}
                                  value={account.plan || 'free'}
                                  disabled={isUpdating}
                                  onChange={event => updateAccount(account, { plan: event.target.value })}
                                >
                                  <option value="free">Free</option>
                                  <option value="premium">Premium</option>
                                  <option value="max">Max</option>
                                </select>
                              )}
                            </td>
                            <td>
                              <span
                                className={`admin-role ${account.isActive === false ? 'is-disabled' : 'is-active'}`}
                              >
                                {account.isActive === false ? 'Disabled' : 'Active'}
                              </span>
                            </td>
                            <td>{account.createdAt ? new Date(account.createdAt).toLocaleDateString() : '—'}</td>
                            <td>
                              <button
                                type="button"
                                className="admin-row-action"
                                disabled={isUpdating || isSelf}
                                onClick={() => toggleStatus(account)}
                              >
                                {isUpdating ? 'Saving…' : account.isActive === false ? 'Restore' : 'Disable'}
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan="6">No matching accounts.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="admin-pagination">
                <span>{total ? `${(page - 1) * 25 + 1}–${Math.min(page * 25, total)} of ${total}` : '0 accounts'}</span>
                <div>
                  <button type="button" disabled={page <= 1 || busy} onClick={() => setPage(v => v - 1)}>
                    Previous
                  </button>
                  <span>
                    Page {page} of {maxPages}
                  </span>
                  <button type="button" disabled={page >= maxPages || busy} onClick={() => setPage(v => v + 1)}>
                    Next
                  </button>
                </div>
              </div>

              <section className="admin-panel admin-create-note">
                <div>
                  <p className="admin-eyebrow">NEW ACCOUNT</p>
                  <h2>Add an administrator</h2>
                  <p>
                    For a secure setup, run the account creator in the project terminal. It prompts for a password
                    safely.
                  </p>
                  <code>npm run create-admin</code>
                </div>
              </section>
            </>
          )}

          {section === 'system' && (
            <>
              <p className="admin-eyebrow">SERVICE HEALTH</p>
              <div className="admin-title-row">
                <div>
                  <h1>System status</h1>
                  <p className="admin-description">
                    Live connectivity diagnostics across database, AI services, and workspace integrations.
                  </p>
                </div>
                <button
                  className="admin-refresh"
                  type="button"
                  disabled={systemBusy}
                  onClick={() => {
                    setError('');
                    loadSystemStatus().catch(loadError => setError(loadError.message));
                  }}
                >
                  <Icon name="refresh" size={16} /> {systemBusy ? 'Checking…' : 'Run diagnostics'}
                </button>
              </div>

              <div className="admin-system-grid">
                <article className="admin-system-card">
                  <span>Database</span>
                  <b
                    className={
                      String(systemStatus?.database?.status || overview?.services?.database || '').includes('memory')
                        ? 'muted'
                        : ''
                    }
                  >
                    {systemStatus?.database?.status || overview?.services?.database || 'Checking…'}
                  </b>
                  <small>
                    {systemStatus?.database?.detail || 'MongoDB / fallback'}
                    {typeof systemStatus?.database?.latencyMs === 'number'
                      ? ` · ${systemStatus.database.latencyMs}ms ping`
                      : ''}
                  </small>
                </article>
                <article className="admin-system-card">
                  <span>AI service</span>
                  <b
                    className={
                      String(systemStatus?.ai?.status || overview?.services?.ai || '').includes('offline')
                        ? 'muted'
                        : ''
                    }
                  >
                    {systemStatus?.ai?.status || overview?.services?.ai || 'Checking…'}
                  </b>
                  <small>{systemStatus?.ai?.detail || 'Model status'}</small>
                </article>
                <article className="admin-system-card">
                  <span>Video renderer</span>
                  <b>{systemStatus?.integrations?.videoRenderer || 'Checking…'}</b>
                  <small>Explainer Video MP4 &amp; interactive storyboard engine</small>
                </article>
                <article className="admin-system-card">
                  <span>Google OAuth &amp; Calendar</span>
                  <b>{systemStatus?.integrations?.googleOAuth || 'Checking…'}</b>
                  <small>Email delivery: {systemStatus?.integrations?.emailDelivery || '—'}</small>
                </article>
              </div>

              {systemStatus?.collections && (
                <div className="admin-stat-grid" style={{ marginTop: 18 }}>
                  {[
                    ['Users', systemStatus.collections.users, 'Registered accounts'],
                    [
                      'Active study sets',
                      systemStatus.collections.activeStudySets,
                      `${systemStatus.collections.trashedStudySets} in 30d trash`
                    ],
                    ['Uploaded materials', systemStatus.collections.materials, 'PDF, slides, syllabi'],
                    [
                      'Server runtime',
                      systemStatus.runtime?.nodeVersion,
                      `Uptime ${systemStatus.runtime?.uptimeSeconds || 0}s`
                    ]
                  ].map(([label, val, hint]) => (
                    <article className="admin-stat-card" key={label}>
                      <span>{label}</span>
                      <strong>{val ?? '—'}</strong>
                      <small>{hint}</small>
                    </article>
                  ))}
                </div>
              )}

              <section className="admin-panel">
                <div>
                  <p className="admin-eyebrow">DATA ACCESS</p>
                  <h2>Student privacy</h2>
                  <p>
                    This admin console only displays account metadata, service health, and aggregate counts. It does not
                    open students’ private study sets, uploaded materials, or tutoring conversations.
                  </p>
                </div>
              </section>
            </>
          )}

          {section === 'support' && (
            <>
              <p className="admin-eyebrow">INCOMING MESSAGES</p>
              <div className="admin-title-row">
                <div>
                  <h1>Support &amp; Feedback</h1>
                  <p className="admin-description">
                    Recent help requests and product feedback sent from Settings → Support.
                  </p>
                </div>
                <button
                  className="admin-refresh"
                  type="button"
                  onClick={() => {
                    setError('');
                    loadSupport().catch(loadError => setError(loadError.message));
                  }}
                >
                  <Icon name="refresh" size={16} /> Refresh
                </button>
              </div>
              <div className="admin-table-wrap" style={{ marginTop: 22 }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Sender</th>
                      <th>Type</th>
                      <th>Subject &amp; Message</th>
                      <th>Submitted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tickets.length ? (
                      tickets.map(ticket => (
                        <tr key={ticket._id || ticket.id}>
                          <td>
                            <b>{ticket.name}</b>
                            <small>{ticket.email}</small>
                          </td>
                          <td>
                            <span className={`admin-role ${ticket.kind === 'feedback' ? 'is-active' : 'is-admin'}`}>
                              {ticket.kind}
                            </span>
                          </td>
                          <td>
                            <b>{ticket.subject}</b>
                            <small>{ticket.message}</small>
                          </td>
                          <td>{ticket.createdAt ? new Date(ticket.createdAt).toLocaleString() : '—'}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="4">No support requests or feedback submissions yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
