import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function PasswordRecoveryPage({ reset = false }) {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [email, setEmail] = useState(params.get('email') || '');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [devResetUrl, setDevResetUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { requestPasswordReset, resetPassword } = useAuth();

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    setDevResetUrl('');
    try {
      if (reset) {
        if (password !== confirmation) throw new Error('Your passwords do not match.');
        const result = await resetPassword({ token, password });
        setMessage(result.message);
      } else {
        const result = await requestPasswordReset({ email });
        setMessage(result.message);
        setDevResetUrl(result.devResetUrl || '');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page auth-recovery-page">
      <header className="auth-header">
        <Link to="/" className="brand">
          <img className="brand-mark" src="/assets/ontrack/mascot-mark.svg" alt="" />
          <span>OnTrack</span>
        </Link>
      </header>
      <div className="auth-recovery-layout">
        <section className="auth-form-side">
          <div className="auth-card">
            <p className="auth-eyebrow">ACCOUNT RECOVERY</p>
            <h1>{reset ? 'Choose a new password' : 'Reset your password'}</h1>
            <p className="auth-intro">
              {reset
                ? 'Choose a strong password you have not used before.'
                : 'Enter the email address on your account and we’ll send you a secure reset link.'}
            </p>
            <form className="auth-fields" onSubmit={submit}>
              {!reset ? (
                <label>
                  Your Email
                  <input
                    type="email"
                    value={email}
                    onChange={event => setEmail(event.target.value)}
                    autoComplete="email"
                    required
                    placeholder="Enter your email"
                  />
                </label>
              ) : (
                <>
                  {!token && (
                    <p className="auth-error" role="alert">
                      This reset link is missing or invalid. Request a new one.
                    </p>
                  )}
                  <label>
                    New Password
                    <input
                      type="password"
                      value={password}
                      onChange={event => setPassword(event.target.value)}
                      autoComplete="new-password"
                      minLength="8"
                      maxLength="128"
                      required
                      placeholder="At least 8 characters"
                      disabled={!token}
                    />
                  </label>
                  <label>
                    Confirm New Password
                    <input
                      type="password"
                      value={confirmation}
                      onChange={event => setConfirmation(event.target.value)}
                      autoComplete="new-password"
                      minLength="8"
                      maxLength="128"
                      required
                      placeholder="Enter your password again"
                      disabled={!token}
                    />
                  </label>
                </>
              )}
              {error && (
                <p className="auth-error" role="alert">
                  {error}
                </p>
              )}
              {message && (
                <p className="auth-success" role="status">
                  {message}
                </p>
              )}
              {devResetUrl && (
                <p className="auth-hint">
                  Local development link: <a href={devResetUrl}>Reset your password</a>
                </p>
              )}
              <button className="auth-submit" type="submit" disabled={busy || (reset && !token)}>
                {busy ? 'Please wait…' : reset ? 'Change password' : 'Send reset link'} <span>→</span>
              </button>
            </form>
            <p className="auth-switch">
              {reset && !message && (
                <>
                  Need a new link? <Link to="/forgot-password">Request another</Link>
                  <br />
                </>
              )}
              <Link to="/login">← Back to log in</Link>
            </p>
          </div>
        </section>
        <aside className="auth-recovery-art">
          <img src="/assets/ontrack/hero-scene.svg" alt="A student learning with OnTrack" />
          <p>
            One secure link gets you
            <br />
            back to your study plan.
          </p>
        </aside>
      </div>
    </main>
  );
}
