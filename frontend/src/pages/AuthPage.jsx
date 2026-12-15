import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';

import { useLatest } from '../utils/useLatest.js';
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

const UNIVERSITIES = [
  {
    name: 'MSB · Mediterranean School of Business',
    src: '/assets/ontrack/universities/msb.png',
    alt: 'MSB Mediterranean School of Business'
  },
  {
    name: 'MedTech · Mediterranean Institute of Technology',
    src: '/assets/ontrack/universities/medtech.png',
    alt: 'MedTech Mediterranean Institute of Technology'
  },
  {
    name: 'MSH · Mediterranean School of Health',
    src: '/assets/ontrack/universities/msh.png',
    alt: 'MSH Mediterranean School of Health'
  }
];

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const googleButton = useRef(null);
  const [params] = useSearchParams();
  const { login, register, loginWithGoogle } = useAuth();
  const { language, meta, t } = useI18n();
  const navigate = useNavigate();

  const routeAfterAuth = (user, isNewAccount = false) => {
    const requestedNext = params.get('next');
    if (user?.role === 'admin') {
      navigate(requestedNext || '/admin', { replace: true });
      return;
    }
    if (isRegister || isNewAccount) {
      navigate(requestedNext ? `/onboarding?next=${encodeURIComponent(requestedNext)}` : '/onboarding', {
        replace: true
      });
      return;
    }
    navigate(requestedNext || '/app', { replace: true });
  };
  const routeAfterAuthRef = useLatest(routeAfterAuth);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !googleButton.current) return;
    let cancelled = false;
    const mount = () => {
      if (cancelled || !window.google?.accounts?.id || !googleButton.current) return;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async ({ credential }) => {
          if (!credential) return;
          setBusy(true);
          setError('');
          try {
            const result = await loginWithGoogle({ credential });
            routeAfterAuthRef.current(result.user, Boolean(result.isNewUser));
          } catch (err) {
            setError(err.message);
          } finally {
            setBusy(false);
          }
        }
      });
      googleButton.current.replaceChildren();
      window.google.accounts.id.renderButton(googleButton.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        width: Math.min(440, googleButton.current.clientWidth || 440),
        logo_alignment: 'left',
        locale: meta?.htmlLang || 'en'
      });
    };
    if (window.google?.accounts?.id) mount();
    else {
      let script = document.querySelector('script[data-google-identity]');
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        script.dataset.googleIdentity = 'true';
        document.head.appendChild(script);
      }
      script.addEventListener('load', mount);
    }
    return () => {
      cancelled = true;
    };
  }, [loginWithGoogle, navigate, params, meta?.htmlLang, routeAfterAuthRef]);

  const update = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  async function submit(event) {
    event.preventDefault();
    setError('');
    if (isRegister && form.password !== form.confirmPassword) {
      setError(t('auth.passwordMismatch'));
      return;
    }
    setBusy(true);
    try {
      const payload = isRegister
        ? {
            name: form.name,
            email: form.email,
            password: form.password,
            confirmPassword: form.confirmPassword,
            preferredLanguage: language
          }
        : { email: form.email, password: form.password };
      const result = await (isRegister ? register(payload) : login(payload));
      routeAfterAuth(result.user, isRegister);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <header className="auth-header">
        <Link to="/" className="brand">
          <img className="brand-mark" src="/assets/ontrack/mascot-mark.svg" alt="" />
          <span>OnTrack</span>
        </Link>
        <Link className="auth-back" to="/">
          {t('auth.backHome')} <span>↗</span>
        </Link>
      </header>
      <div className="auth-layout">
        <section className="auth-form-side" aria-labelledby="auth-title">
          <div className="auth-card">
            <p className="auth-eyebrow">{isRegister ? 'START LEARNING' : 'WELCOME BACK'}</p>
            <h1 id="auth-title">
              {isRegister ? (
                t('auth.registerTitle')
              ) : (
                <>
                  {t('auth.loginTitle1')}
                  <br />
                  OnTrack
                </>
              )}
            </h1>
            <div className="auth-google-slot">
              {GOOGLE_CLIENT_ID ? (
                <div className="auth-google-button" ref={googleButton} />
              ) : (
                <button
                  className="auth-google-fallback"
                  type="button"
                  disabled
                  title="Set VITE_GOOGLE_CLIENT_ID to enable Google sign-in"
                >
                  <GoogleMark />
                  {t('auth.google')}
                </button>
              )}
            </div>
            {!GOOGLE_CLIENT_ID && (
              <p className="auth-config-note">Google sign-in needs a configured OAuth client ID.</p>
            )}
            <div className="auth-divider">
              <span>{t('auth.or')}</span>
            </div>
            <form onSubmit={submit} className="auth-fields">
              {isRegister && (
                <label>
                  {t('auth.nameLabel')}
                  <input
                    name="name"
                    value={form.name}
                    onChange={update}
                    autoComplete="name"
                    required
                    minLength="2"
                    maxLength="80"
                    placeholder={t('auth.namePlaceholder')}
                  />
                </label>
              )}
              <label>
                {t('auth.emailLabel')}
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={update}
                  autoComplete="email"
                  required
                  placeholder={t('auth.emailPlaceholder')}
                />
              </label>
              <label>
                {t('auth.passwordLabel')}
                <div className="auth-password">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    value={form.password}
                    onChange={update}
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    minLength="8"
                    maxLength="128"
                    required
                    placeholder={t('auth.passwordPlaceholder')}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? t('auth.hide') : t('auth.show')}
                    onClick={() => setShowPassword(value => !value)}
                  >
                    {showPassword ? t('auth.hide') : t('auth.show')}
                  </button>
                </div>
              </label>
              {isRegister && (
                <label>
                  {t('auth.confirmLabel')}
                  <div className="auth-password">
                    <input
                      type={showConfirm ? 'text' : 'password'}
                      name="confirmPassword"
                      value={form.confirmPassword}
                      onChange={update}
                      autoComplete="new-password"
                      minLength="8"
                      maxLength="128"
                      required
                      placeholder={t('auth.confirmPlaceholder')}
                    />
                    <button
                      type="button"
                      aria-label={showConfirm ? t('auth.hide') : t('auth.show')}
                      onClick={() => setShowConfirm(value => !value)}
                    >
                      {showConfirm ? t('auth.hide') : t('auth.show')}
                    </button>
                  </div>
                </label>
              )}
              {!isRegister && (
                <Link
                  className="auth-reset-link"
                  to={`/forgot-password${form.email ? `?email=${encodeURIComponent(form.email)}` : ''}`}
                >
                  {t('auth.forgot')}
                </Link>
              )}
              {error && (
                <p className="auth-error" role="alert">
                  {error}
                </p>
              )}
              <button className="auth-submit" type="submit" disabled={busy}>
                {busy ? t('auth.wait') : isRegister ? t('auth.registerBtn') : t('auth.loginBtn')} <span>→</span>
              </button>
            </form>
            <p className="auth-terms">
              {t('auth.termsPrefix')} <Link to="/terms">{t('auth.terms')}</Link> {t('auth.and')}{' '}
              <Link to="/privacy">{t('auth.privacy')}</Link>.
            </p>
            <p className="auth-switch">
              {isRegister ? t('auth.hasAccount') : t('auth.noAccount')}{' '}
              <Link to={isRegister ? '/login' : '/signup'}>
                {isRegister ? t('auth.loginLink') : t('auth.registerLink')}
              </Link>
            </p>
          </div>
        </section>
        <aside className="auth-story">
          <p className="auth-proof">
            <em>{t('auth.proofEm')}</em>
            {t('auth.proofRest')}
          </p>
          <div className="auth-art">
            {!videoFailed ? (
              <video
                className="auth-hero-video"
                src="https://studyfetchcdn.studyfetch.com/videos/hero-accent-light.mp4"
                autoPlay
                loop
                muted
                playsInline
                onError={() => setVideoFailed(true)}
              />
            ) : (
              <div className="auth-lecture-anim" aria-hidden="true">
                <svg viewBox="0 0 640 380" className="auth-lecture-svg">
                  <rect x="145" y="45" width="350" height="175" rx="8" fill="#fff" stroke="#222" strokeWidth="2.5" />
                  <line x1="175" y1="88" x2="290" y2="88" stroke="#222" strokeWidth="2.5" strokeLinecap="round" />
                  <line x1="175" y1="112" x2="265" y2="112" stroke="#8a847b" strokeWidth="2" strokeLinecap="round" />
                  <line x1="175" y1="136" x2="280" y2="136" stroke="#8a847b" strokeWidth="2" strokeLinecap="round" />
                  <path
                    d="M330 165 Q365 95 405 120 T465 80"
                    fill="none"
                    stroke="#222"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <circle cx="435" cy="95" r="14" fill="#ecd2f6" stroke="#222" strokeWidth="2" />
                  <rect x="65" y="252" width="510" height="18" rx="6" fill="#ebe8df" stroke="#222" strokeWidth="2" />
                  <rect x="115" y="285" width="410" height="22" rx="6" fill="#f7f5ee" stroke="#222" strokeWidth="2" />
                  <rect
                    x="255"
                    y="198"
                    width="95"
                    height="32"
                    rx="8"
                    fill="#c7e8ff"
                    stroke="#222"
                    strokeWidth="2"
                    className="anim-pill p1"
                  />
                  <rect
                    x="165"
                    y="216"
                    width="84"
                    height="30"
                    rx="8"
                    fill="#d9f4bd"
                    stroke="#222"
                    strokeWidth="2"
                    className="anim-pill p2"
                  />
                  <rect
                    x="375"
                    y="214"
                    width="112"
                    height="30"
                    rx="8"
                    fill="#ebd5f8"
                    stroke="#222"
                    strokeWidth="2"
                    className="anim-pill p3"
                  />
                  <text x="302" y="218" textAnchor="middle" fontSize="11" fontWeight="600" fill="#171717">
                    Live Lecture
                  </text>
                  <text x="207" y="235" textAnchor="middle" fontSize="11" fontWeight="600" fill="#171717">
                    Notes AI
                  </text>
                  <text x="431" y="233" textAnchor="middle" fontSize="11" fontWeight="600" fill="#171717">
                    Practice Tests
                  </text>
                </svg>
              </div>
            )}
          </div>
          <div className="auth-story-copy">
            <h2>
              {t('auth.storyHeadline1')}
              <br />
              {t('auth.storyHeadline2')}
            </h2>
            <p className="auth-trusted-label">{t('auth.trusted')}</p>
            <div className="auth-universities" aria-label={t('auth.trusted')}>
              {UNIVERSITIES.map(uni => (
                <div className="auth-uni-item" key={uni.name} title={uni.name}>
                  <img src={uni.src} alt={uni.alt} />
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48">
      <path
        fill="#FFC107"
        d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.9 6.1-15Z"
      />
      <path
        fill="#34A853"
        d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z"
      />
      <path fill="#4A90E2" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z" />
      <path
        fill="#EA4335"
        d="M24 12c3 0 5.6 1 7.7 3l5.8-5.8A19.4 19.4 0 0 0 24 4 20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12Z"
      />
    </svg>
  );
}
