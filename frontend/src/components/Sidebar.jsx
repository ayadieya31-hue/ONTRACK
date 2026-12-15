import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import Icon from './Icon.jsx';

import { isPaidPlan } from '../utils/plans.js';
const iconNames = { sets: 'bookOpen', add: 'plus' };
function SidebarIcon({ name }) {
  return <Icon name={iconNames[name] || name} />;
}

export default function Sidebar({ onOpenUpload, onOpenSearch }) {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [profileOpen, setProfileOpen] = useState(false);
  const [theme, setTheme] = useState(() => window.localStorage.getItem('ontrack-theme') || 'light');
  const [accent, setAccent] = useState(() => window.localStorage.getItem('ontrack-accent') || 'lavender');
  const [font, setFont] = useState(() => window.localStorage.getItem('ontrack-font') || 'ontrack');
  const [textSize, setTextSize] = useState(() => window.localStorage.getItem('ontrack-text-size') || 'standard');
  const [appearanceOpen, setAppearanceOpen] = useState(false);

  useEffect(
    () => () => {
      const root = document.documentElement;
      root.removeAttribute('data-theme');
      root.removeAttribute('data-accent');
      root.removeAttribute('data-font');
      root.removeAttribute('data-text-size');
      root.style.colorScheme = '';
    },
    []
  );

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const resolved = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme;
      root.dataset.theme = resolved;
      root.dataset.accent = accent;
      root.dataset.font = font;
      root.dataset.textSize = textSize;
      root.style.colorScheme = resolved;
    };
    applyTheme();
    const onSystemThemeChange = () => {
      if (theme === 'system') applyTheme();
    };
    media.addEventListener?.('change', onSystemThemeChange);
    return () => media.removeEventListener?.('change', onSystemThemeChange);
  }, [theme, accent, font, textSize]);

  useEffect(() => {
    if (!appearanceOpen) return undefined;
    const closeOnEscape = event => {
      if (event.key === 'Escape') setAppearanceOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [appearanceOpen]);

  function chooseTheme(nextTheme) {
    setTheme(nextTheme);
    window.localStorage.setItem('ontrack-theme', nextTheme);
  }
  function saveAppearance(key, value, setter) {
    setter(value);
    window.localStorage.setItem(key, value);
  }
  const items = [
    { label: t('sidebar.home'), path: '/app', icon: 'home' },
    { label: t('sidebar.search'), action: onOpenSearch, icon: 'search' },
    { label: t('sidebar.sets'), path: '/app/sets', icon: 'sets' },
    { label: t('sidebar.calendar'), path: '/app/tools/calendar', icon: 'calendar' },
    ...(user?.role === 'admin' ? [{ label: t('sidebar.admin'), path: '/admin', icon: 'settings' }] : [])
  ];
  async function handleLogout() {
    await logout();
    navigate('/', { replace: true });
  }

  return (
    <aside className="platform-sidebar" aria-label="Main navigation">
      <Link to="/app" className="rail-brand" aria-label="OnTrack home">
        <img src="/assets/ontrack/mascot-mark.svg" alt="" />
      </Link>
      <nav className="rail-nav">
        {items.map(item => {
          const active =
            item.path &&
            (location.pathname === item.path || (item.path !== '/app' && location.pathname.startsWith(item.path)));
          const content = (
            <>
              <SidebarIcon name={item.icon} />
              <span className="rail-tooltip">{item.label}</span>
            </>
          );
          return item.path ? (
            <Link
              key={item.label}
              to={item.path}
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
              className={`rail-link ${active ? 'active' : ''}`}
            >
              {content}
            </Link>
          ) : (
            <button key={item.label} type="button" className="rail-link" aria-label={item.label} onClick={item.action}>
              {content}
            </button>
          );
        })}
      </nav>
      <div className="rail-bottom">
        <Link to="/app/settings?tab=support" className="rail-link" aria-label="Help &amp; Support">
          <SidebarIcon name="help" />
          <span className="rail-tooltip">Help &amp; Support</span>
        </Link>
        <button
          type="button"
          className={`rail-profile ${user?.role === 'admin' ? 'is-admin' : isPaidPlan(user?.plan) ? `is-${user.plan}` : ''}`}
          aria-label="Account menu"
          aria-expanded={profileOpen}
          onClick={() => setProfileOpen(v => !v)}
        >
          {user?.name?.slice(0, 1).toUpperCase() || 'U'}
        </button>
        {profileOpen && (
          <div className="rail-profile-menu">
            <div className="rail-profile-head">
              <strong>{user?.name || 'Learner'}</strong>
              <span
                className={`rail-account-badge ${user?.role === 'admin' ? 'is-admin' : `is-${user?.plan || 'free'}`}`}
              >
                {user?.role === 'admin'
                  ? 'ADMIN'
                  : user?.plan === 'max'
                    ? 'MAX'
                    : user?.plan === 'premium'
                      ? 'PREMIUM'
                      : 'FREE'}
              </span>
            </div>
            <span>{user?.email}</span>
            {user?.role === 'admin' ? (
              <Link to="/admin" onClick={() => setProfileOpen(false)}>
                Admin console
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  window.dispatchEvent(new CustomEvent('ontrack-open-upgrade'));
                }}
              >
                {user?.plan === 'free' || !user?.plan
                  ? 'Upgrade plan'
                  : `Manage ${user.plan === 'max' ? 'Max' : 'Premium'} plan`}
              </button>
            )}
            <Link to="/app/settings" onClick={() => setProfileOpen(false)}>
              {t('sidebar.settings')} &amp; Usage
            </Link>
            <Link to="/">OnTrack home</Link>
            <button type="button" onClick={handleLogout}>
              {t('settings.signOut')}
            </button>
            <div className="theme-picker" role="group" aria-label="Theme">
              <span className="theme-picker-label">
                <Icon name="monitor" size={15} /> Theme
              </span>
              <div className="theme-picker-options">
                <button
                  type="button"
                  aria-label="Light mode"
                  title="Light"
                  aria-pressed={theme === 'light'}
                  onClick={() => chooseTheme('light')}
                >
                  <Icon name="sun" size={15} />
                </button>
                <button
                  type="button"
                  aria-label="Dark mode"
                  title="Dark"
                  aria-pressed={theme === 'dark'}
                  onClick={() => chooseTheme('dark')}
                >
                  <Icon name="moon" size={15} />
                </button>
                <button
                  type="button"
                  aria-label="Use system theme"
                  title="System"
                  aria-pressed={theme === 'system'}
                  onClick={() => chooseTheme('system')}
                >
                  <Icon name="monitor" size={15} />
                </button>
              </div>
            </div>
            <button
              type="button"
              className="appearance-open-button"
              onClick={() => {
                setProfileOpen(false);
                setAppearanceOpen(true);
              }}
            >
              <Icon name="sliders" size={16} /> Customize appearance
            </button>
          </div>
        )}
      </div>
      <button type="button" className="rail-create" onClick={onOpenUpload} aria-label="Create study set">
        <SidebarIcon name="add" />
        <span className="rail-tooltip">Create study set</span>
      </button>
      {appearanceOpen &&
        createPortal(
          <div
            className="appearance-backdrop"
            role="presentation"
            onMouseDown={event => {
              if (event.target === event.currentTarget) setAppearanceOpen(false);
            }}
          >
            <section className="appearance-dialog" role="dialog" aria-modal="true" aria-labelledby="appearance-title">
              <header>
                <div>
                  <span className="appearance-kicker">MAKE ONTRACK YOURS</span>
                  <h2 id="appearance-title">Appearance</h2>
                  <p>Your choices are saved on this device.</p>
                </div>
                <button type="button" aria-label="Close appearance settings" onClick={() => setAppearanceOpen(false)}>
                  <Icon name="close" size={18} />
                </button>
              </header>
              <div className="appearance-section">
                <h3>Color mode</h3>
                <div className="appearance-choice-grid">
                  {[
                    ['light', 'Light', 'sun'],
                    ['dark', 'Dark', 'moon'],
                    ['system', 'System', 'monitor']
                  ].map(([value, label, icon]) => (
                    <button
                      type="button"
                      key={value}
                      className={theme === value ? 'selected' : ''}
                      aria-pressed={theme === value}
                      onClick={() => chooseTheme(value)}
                    >
                      <Icon name={icon} size={18} />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="appearance-section">
                <h3>Accent color</h3>
                <div className="appearance-accent-options">
                  {[
                    ['lavender', '#a56bb4', 'Lavender'],
                    ['ocean', '#388da5', 'Ocean'],
                    ['sage', '#5d966b', 'Sage'],
                    ['rose', '#bd6683', 'Rose']
                  ].map(([value, swatch, label]) => (
                    <button
                      type="button"
                      key={value}
                      aria-label={`${label} accent`}
                      title={label}
                      aria-pressed={accent === value}
                      onClick={() => saveAppearance('ontrack-accent', value, setAccent)}
                      style={{ '--swatch': swatch }}
                    />
                  ))}
                </div>
              </div>
              <div className="appearance-section">
                <h3>Font</h3>
                <div className="appearance-segmented">
                  {[
                    ['ontrack', 'OnTrack'],
                    ['modern', 'Modern sans'],
                    ['serif', 'Classic serif']
                  ].map(([value, label]) => (
                    <button
                      type="button"
                      key={value}
                      className={font === value ? 'active' : ''}
                      aria-pressed={font === value}
                      onClick={() => saveAppearance('ontrack-font', value, setFont)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="appearance-section">
                <h3>Text size</h3>
                <div className="appearance-segmented size-segmented">
                  {[
                    ['small', 'Small'],
                    ['standard', 'Standard'],
                    ['large', 'Large']
                  ].map(([value, label]) => (
                    <button
                      type="button"
                      key={value}
                      className={textSize === value ? 'active' : ''}
                      aria-pressed={textSize === value}
                      onClick={() => saveAppearance('ontrack-text-size', value, setTextSize)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <footer>
                <button type="button" className="appearance-done" onClick={() => setAppearanceOpen(false)}>
                  Done
                </button>
              </footer>
            </section>
          </div>,
          document.body
        )}
    </aside>
  );
}
