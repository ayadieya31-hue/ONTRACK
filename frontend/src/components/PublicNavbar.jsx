import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useI18n } from '../context/I18nContext.jsx';
import Icon from './Icon.jsx';
import {
  FEATURES_CATALOG,
  FEATURES_MENU_GROUPS,
  GUIDE_MENU_GROUPS,
  getFeatureBySlug
} from '../data/featuresCatalog.js';

export function Brand() {
  return (
    <Link className="brand" to="/" aria-label="OnTrack home">
      <img className="brand-mark" src="/assets/ontrack/mascot-mark.svg" alt="" />
      <span>OnTrack</span>
    </Link>
  );
}

export default function PublicNavbar({ scrolled = false }) {
  const { t } = useI18n();
  const [openMenu, setOpenMenu] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setOpenMenu('');
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  return (
    <header className={`nav-wrap${scrolled ? ' is-scrolled' : ''}`}>
      <nav className="navbar">
        <Brand />
        <div className="nav-center">
          <button
            type="button"
            className={openMenu === 'Features' ? 'selected' : ''}
            aria-expanded={openMenu === 'Features'}
            onClick={() => setOpenMenu(openMenu === 'Features' ? '' : 'Features')}
          >
            {t('nav.features')}
            <span>⌄</span>
          </button>
          <button
            type="button"
            className={openMenu === 'Guide' ? 'selected' : ''}
            aria-expanded={openMenu === 'Guide'}
            onClick={() => setOpenMenu(openMenu === 'Guide' ? '' : 'Guide')}
          >
            {t('nav.guide')}
            <span>⌄</span>
          </button>
        </div>
        <div className="nav-actions">
          <Link className="login-button" to="/login">
            {t('nav.login')}
          </Link>
          <Link className="black-button nav-cta" to="/signup">
            {t('nav.startFree')}
          </Link>
          <button
            type="button"
            className="menu-toggle"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle navigation"
          >
            ☰
          </button>
        </div>

        {openMenu === 'Features' && (
          <div className="mega-menu mega-columns-3">
            {FEATURES_MENU_GROUPS.map(group => (
              <div className="mega-group" key={group.title}>
                <b>{group.title}</b>
                {group.slugs.map(slug => {
                  const item = getFeatureBySlug(slug);
                  if (!item) return null;
                  return (
                    <Link to={`/features/${item.slug}`} key={item.slug} onClick={() => setOpenMenu('')}>
                      <span className="mega-icon">
                        <Icon name={item.icon} size={17} />
                      </span>
                      <span>
                        {item.name}
                        <small>{item.landingTitle}</small>
                      </span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        )}

        {openMenu === 'Guide' && (
          <div className="mega-menu mega-columns-2">
            {GUIDE_MENU_GROUPS.map(group => (
              <div className="mega-group" key={group.title}>
                <b>{group.title}</b>
                {group.links.map((link, i) =>
                  link.to.startsWith('mailto:') ? (
                    <a href={link.to} key={link.label} onClick={() => setOpenMenu('')}>
                      <span className="mega-icon">
                        <Icon name="mail" size={17} />
                      </span>
                      <span>
                        {link.label}
                        <small>{link.desc}</small>
                      </span>
                    </a>
                  ) : (
                    <Link to={link.to} key={link.label} onClick={() => setOpenMenu('')}>
                      <span className="mega-icon">
                        <Icon name={['sparkles', 'bookOpen', 'calendar', 'help'][i % 4]} size={17} />
                      </span>
                      <span>
                        {link.label}
                        <small>{link.desc}</small>
                      </span>
                    </Link>
                  )
                )}
              </div>
            ))}
          </div>
        )}
      </nav>

      <div className={`mobile-drawer ${mobileOpen ? 'is-open' : ''}`}>
        <button
          type="button"
          onClick={() => {
            setOpenMenu(openMenu === 'Features' ? '' : 'Features');
            setMobileOpen(false);
          }}
        >
          All {FEATURES_CATALOG.length} Features<span>⌄</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setOpenMenu(openMenu === 'Guide' ? '' : 'Guide');
            setMobileOpen(false);
          }}
        >
          Guide &amp; Help<span>⌄</span>
        </button>
        <Link to="/signup">Start for Free →</Link>
      </div>
    </header>
  );
}
