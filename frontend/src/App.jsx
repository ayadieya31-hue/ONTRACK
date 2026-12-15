import React, { Suspense, lazy, useEffect, useState } from 'react';
import Icon from './components/Icon.jsx';
import { useI18n } from './context/I18nContext.jsx';
import PublicNavbar, { Brand } from './components/PublicNavbar.jsx';
import { FEATURES_CATALOG } from './data/featuresCatalog.js';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import AdminRoute from './routes/AdminRoute.jsx';

// Pages are code-split: each one is downloaded the first time it is visited.
const AuthPage = lazy(() => import('./pages/AuthPage.jsx'));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage.jsx'));
const PasswordRecoveryPage = lazy(() => import('./pages/PasswordRecoveryPage.jsx'));
const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'));
const StudySetStudio = lazy(() => import('./pages/StudySetStudio.jsx'));
const ExplainerVideoPage = lazy(() => import('./pages/ExplainerVideoPage.jsx'));
const CalendarPage = lazy(() => import('./pages/CalendarPage.jsx'));
const SharedStudySetPage = lazy(() => import('./pages/SharedStudySetPage.jsx'));
const FeaturePage = lazy(() => import('./pages/FeaturePage.jsx'));
const InfoPage = lazy(() => import('./pages/InfoPage.jsx'));
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'));
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'));
const ReceiptPage = lazy(() => import('./pages/billing/ReceiptPage.jsx'));
const BillingReturnPage = lazy(() => import('./pages/billing/BillingReturnPage.jsx'));

const questions = [
  [
    'What file types work?',
    'You can add PDFs, PowerPoints, documents, lecture recordings, and links to YouTube lectures.'
  ],
  [
    'How does Sparky guide learning?',
    'Sparky uses your course material to explain concepts, ask useful questions, and help you find the answer yourself.'
  ],
  [
    'Can I use OnTrack for any subject?',
    'Yes. Type any custom course name and organize all your study tools cleanly around the classes you take.'
  ],
  [
    'How fast do study tools generate?',
    'Add your course material and OnTrack quickly turns it into Notes AI, Flashcards, QuizFetch, Practice Tests, and Audio Recap.'
  ],
  [
    'Is my data private and secure?',
    'Your study materials stay linked to your OnTrack account in MongoDB and deleted study sets remain recoverable for 30 days in Settings.'
  ]
];

const stories = [
  {
    quote:
      "I went from a low grade at the beginning of the semester to ending with A's and B's, and I've maintained them every semester since.",
    name: 'Samantha Gonzales',
    school: 'Pre-Med Biology at Hartnell Community College'
  },
  {
    quote: 'The moment it clicked was when I realized I was actually having fun finding the answers myself.',
    name: 'Carol Barragan',
    school: 'Graphic Design at Dallas College'
  },
  {
    quote: 'If I got answers wrong, OnTrack explained why, so I was understanding the material. It clicked then.',
    name: 'Nicole Gamblin',
    school: 'Nursing at DSCC'
  }
];

function HeroArt({ visual }) {
  const rightBadges = ['badge-sound.svg', 'badge-star.svg', 'pictograph-video.svg', 'pictograph-flashcards.svg'];
  const leftBadges = ['pictograph-flashcards.svg', 'pictograph-slides.svg', 'badge-star.svg', 'pictograph-video.svg'];
  return (
    <div className="hero-art" aria-hidden="true">
      <img className="hero-scene" src="/assets/ontrack/hero-scene.svg" alt="" />
      <img className="hero-birds" src="/assets/ontrack/hero-birds.svg" alt="" />
      <img
        key={`r1-${visual}`}
        className="hero-float hero-float-main"
        src={`/assets/ontrack/${rightBadges[visual]}`}
        alt=""
      />
      <img
        key={`r2-${visual}`}
        className="hero-float hero-float-small"
        src={`/assets/ontrack/${['pictograph-slides.svg', 'pictograph-video.svg', 'badge-star.svg'][visual % 3]}`}
        alt=""
      />
      <img
        key={`l1-${visual}`}
        className="hero-float hero-float-left-main"
        src={`/assets/ontrack/${leftBadges[visual]}`}
        alt=""
      />
      <img
        key={`l2-${visual}`}
        className="hero-float hero-float-left-small"
        src={`/assets/ontrack/${['badge-star.svg', 'badge-sound.svg', 'pictograph-flashcards.svg'][visual % 3]}`}
        alt=""
      />
    </div>
  );
}

function RoutineShowcaseVisual({ slide }) {
  if (slide === 1) {
    return (
      <div className="routine-visual is-engine" aria-hidden="true">
        <div className="routine-card">
          <div className="routine-card-top">
            <span className="routine-dot is-lilac" />
            <strong>OnTrack Learn Engine</strong>
            <em>Adaptive Path</em>
          </div>
          <div className="engine-pipeline">
            <div className="engine-step is-done">
              <span>✓</span>
              <div>
                <b>Notes AI</b>
                <small>Key concepts &amp; highlights extracted</small>
              </div>
            </div>
            <div className="engine-step is-active">
              <span>2</span>
              <div>
                <b>Spaced Flashcards</b>
                <small>12 cards due today · 88% mastery</small>
              </div>
            </div>
            <div className="engine-step">
              <span>3</span>
              <div>
                <b>Practice QuizFetch</b>
                <small>Targeted weak-topic drill ready</small>
              </div>
            </div>
          </div>
          <div className="engine-meter">
            <span>Exam Readiness</span>
            <strong>88%</strong>
          </div>
          <div className="engine-bar">
            <i />
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="routine-visual is-schedule" aria-hidden="true">
      <div className="routine-card">
        <div className="routine-card-top">
          <span className="routine-dot is-aqua" />
          <strong>Weekly Study Routine</strong>
          <em>Google Calendar Synced</em>
        </div>
        <div className="routine-schedule-rows">
          <div className="routine-row">
            <time>Mon · 18:00</time>
            <div>
              <b>Cellular Bio · Review Notes</b>
              <small>25m Focus Block · Syllabus Ch. 4</small>
            </div>
            <i className="tone-lilac" />
          </div>
          <div className="routine-row">
            <time>Wed · 16:30</time>
            <div>
              <b>Live Lecture · Organic Chem</b>
              <small>Auto-transcript + Flashcards</small>
            </div>
            <i className="tone-yellow" />
          </div>
          <div className="routine-row">
            <time>Fri · 10:00</time>
            <div>
              <b>Timed Exam Simulation</b>
              <small>Midterm prep · 20 questions</small>
            </div>
            <i className="tone-green" />
          </div>
        </div>
      </div>
    </div>
  );
}

function FeatureArtwork({ selected }) {
  return (
    <div
      className={`feature-art feature-art-${selected.slug}`}
      role="img"
      aria-label={`${selected.name} workspace preview`}
    >
      <div className="real-screenshot-frame">
        <div className="real-screenshot-chrome" aria-hidden="true">
          <i />
          <i />
          <i />
          <span>OnTrack · {selected.name}</span>
        </div>
        <img src={selected.screenshot} alt={`Live OnTrack ${selected.name} interface`} />
      </div>
    </div>
  );
}

function HomePage() {
  const location = useLocation();
  const { t } = useI18n();
  const [feature, setFeature] = useState(0);
  const [featureDirection, setFeatureDirection] = useState('forward');
  const [faq, setFaq] = useState(-1);
  const [visual, setVisual] = useState(0);
  const [slide, setSlide] = useState(0);
  const [story, setStory] = useState(0);
  const [navScrolled, setNavScrolled] = useState(false);
  const selected = FEATURES_CATALOG[feature] || FEATURES_CATALOG[0];

  const selectFeature = index => {
    if (index === feature) return;
    setFeatureDirection(index > feature ? 'forward' : 'backward');
    setFeature(index);
  };

  useEffect(() => {
    if (!location.hash) return;
    const target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView({ behavior: 'smooth' });
  }, [location.hash]);

  useEffect(() => {
    const updateNavigation = () => setNavScrolled(window.scrollY > 72);
    updateNavigation();
    window.addEventListener('scroll', updateNavigation, { passive: true });
    return () => window.removeEventListener('scroll', updateNavigation);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setVisual(v => (v + 1) % 4), 4200);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    const timer = window.setInterval(() => setSlide(v => (v + 1) % 2), 7000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    const timer = window.setInterval(() => setStory(v => (v + 1) % 3), 6500);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    const observer = new IntersectionObserver(
      entries =>
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0.12 }
    );
    document.querySelectorAll('.reveal').forEach(element => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  return (
    <div id="top" className="site-shell">
      <PublicNavbar scrolled={navScrolled} />
      <main>
        <section className="hero">
          <h1>
            {t('hero.line1')}
            <br />
            <em>{t('hero.line2')}</em>
          </h1>
          <Link className="black-button hero-button" to="/signup">
            {t('hero.cta')}
          </Link>
          <Link className="ios-link" to="/signup">
            <span>●</span> {t('hero.ios')}
          </Link>
          <HeroArt visual={visual} />
        </section>

        <section id="impact" className="impact section-width reveal">
          <h2>
            {t('impact.title1')}
            <br />
            {t('impact.title2')}
            <br />
            {t('impact.title3')}
          </h2>
          <div className="metric metric-users">
            <strong>8M+</strong>
            <span>{t('impact.users')}</span>
          </div>
          <div className="metric metric-grades">
            <img src="/assets/ontrack/students-grass.jpg" alt="Students studying together" />
            <strong>92%</strong>
            <span>
              {t('impact.grades').split('\n')[0]}
              <br />
              {t('impact.grades').split('\n')[1] || ''}
            </span>
          </div>
          <div className="metric metric-rating">
            <img src="/assets/ontrack/rating-student.jpg" alt="Student studying at a desk" />
            <strong>4.9 ★</strong>
            <span>{t('impact.rating')}</span>
          </div>
        </section>

        <section className="intro section-width reveal">
          <p className="eyebrow">{t('intro.eyebrow')}</p>
          <h2>
            {t('intro.title1')}
            <em>{t('intro.titleEm')}</em>
            {t('intro.title2')}
          </h2>
          <p className="intro-copy">{t('intro.copy')}</p>
          <div className="video-card">
            <div className="video-brand-preview" aria-hidden="true">
              <div className="video-brand-wordmark">
                <img src="/assets/ontrack/mascot-mark.svg" alt="" />
                <span>OnTrack</span>
                <small>YOUR STUDY SPACE</small>
              </div>
              <div className="video-product-ui">
                <aside>
                  <b>My courses</b>
                  <span>⌂　Overview</span>
                  <span>▤　Study plan</span>
                  <span>▧　My materials</span>
                  <span>✳　Ask Sparky</span>
                </aside>
                <div className="video-product-main">
                  <small>MONDAY · YOUR STUDY DASHBOARD</small>
                  <h3>Make progress, one session at a time.</h3>
                  <div className="video-product-cards">
                    <article>
                      <i>◷</i>
                      <b>Today’s plan</b>
                      <span>3 focused sessions</span>
                      <div className="video-progress">
                        <i />
                      </div>
                    </article>
                    <article>
                      <i>✳</i>
                      <b>Ask Sparky</b>
                      <span>Get help with your course material</span>
                      <em>Ask a question　↗</em>
                    </article>
                  </div>
                </div>
              </div>
            </div>
            <Link className="play-button" to="/features/study-plan" aria-label="Explore OnTrack study features">
              Explore OnTrack <span>↗</span>
            </Link>
            <span className="video-corner">ONTRACK&nbsp; / &nbsp;YOUR STUDY SPACE</span>
          </div>
        </section>

        <section id="features" className="features-section">
          <div className="section-width">
            <p className="eyebrow">{t('features.eyebrow')}</p>
            <h2>
              {t('features.title1')}
              <br />
              <em>{t('features.title2')}</em>
            </h2>
            <p className="section-subtitle">
              Explore all {FEATURES_CATALOG.length} tools inside your OnTrack study workspace.
            </p>
            <div className="feature-tabs feature-tabs-all" role="tablist" aria-label="Explore OnTrack features">
              {FEATURES_CATALOG.map((item, i) => (
                <button
                  key={item.slug}
                  className={i === feature ? 'active' : ''}
                  onClick={() => selectFeature(i)}
                  role="tab"
                  aria-selected={i === feature}
                  aria-controls="feature-panel"
                >
                  {item.name}
                </button>
              ))}
            </div>
            <div className="feature-deck">
              {[1, 2, 3].map(step => {
                const item = FEATURES_CATALOG[(feature + step) % FEATURES_CATALOG.length];
                return (
                  <div
                    key={`${step}-${item.slug}`}
                    className={`feature-stack-card feature-stack-${step} ${item.tone}`}
                    aria-hidden="true"
                  />
                );
              })}
              <div
                key={selected.slug}
                id="feature-panel"
                role="tabpanel"
                className={`feature-display ${selected.tone} slide-${featureDirection}`}
              >
                <div className="feature-copy">
                  <p className="eyebrow">{selected.eyebrow}</p>
                  <span className="feature-icon">
                    <Icon name={selected.icon} size={26} />
                  </span>
                  <h3>{selected.landingTitle}</h3>
                  <p>{selected.landingCopy}</p>
                  <div className="feature-actions">
                    <Link className="feature-get-started" to={`/signup?next=${encodeURIComponent(selected.toolRoute)}`}>
                      {t('features.getStarted')} <span>↗</span>
                    </Link>
                    <Link className="feature-learn-more" to={`/features/${selected.slug}`}>
                      {t('features.learnMore')}
                    </Link>
                  </div>
                </div>
                <FeatureArtwork selected={selected} />
              </div>
            </div>
          </div>
        </section>

        <section id="research" className="research-section reveal">
          <div className="section-width research-inner">
            <div className="research-copy">
              <p className="eyebrow">{t('research.eyebrow')}</p>
              <h2>
                {t('research.title1')}
                <br />
                {t('research.title2')}
                <br />
                <em>{t('research.title3')}</em>
              </h2>
              <a href="#features" className="text-link">
                {t('research.link')} <span>↗</span>
              </a>
            </div>
            <div className="research-stats">
              <div>
                <img src="/assets/ontrack/research-stat-1.svg" alt="" />
                <strong>92%</strong>
                <span>of regular active users reported grade improvements</span>
              </div>
              <div>
                <img src="/assets/ontrack/research-stat-2.svg" alt="" />
                <strong>85%</strong>
                <span>of total users reported grade improvements</span>
              </div>
              <div>
                <img src="/assets/ontrack/research-stat-3.svg" alt="" />
                <strong>30%</strong>
                <span>reduction in average study time reported</span>
              </div>
              <p>*Based on a study of 1,000 OnTrack students during finals</p>
            </div>
          </div>
        </section>

        <section className="feature-carousel section-width reveal">
          <div className="carousel-copy">
            <p className="eyebrow">{slide === 0 ? t('routine.eyebrow1') : t('routine.eyebrow2')}</p>
            <h2>
              {slide === 0 ? (
                <>
                  {t('routine.title1a')}
                  <br />
                  <em>{t('routine.title1b')}</em>
                </>
              ) : (
                <>
                  {t('routine.title2a')}
                  <br />
                  <em>{t('routine.title2b')}</em>
                </>
              )}
            </h2>
            <p>{slide === 0 ? t('routine.copy1') : t('routine.copy2')}</p>
            <a className="text-link" href="#features">
              {t('routine.explore')} <span>↗</span>
            </a>
            <div className="carousel-dots">
              <button aria-label="Slide 1" className={slide === 0 ? 'active' : ''} onClick={() => setSlide(0)} />
              <button aria-label="Slide 2" className={slide === 1 ? 'active' : ''} onClick={() => setSlide(1)} />
            </div>
          </div>
          <div className={`carousel-image slide-${slide}`}>
            <RoutineShowcaseVisual slide={slide} />
            <span>{slide === 0 ? 'Plan your next session' : 'Build your own learning path'}</span>
          </div>
        </section>

        <section id="about" className="faq-section section-width">
          <div className="faq-intro">
            <p className="eyebrow">{t('faq.eyebrow')}</p>
            <h2>
              {t('faq.title1')}
              <br />
              <em>{t('faq.title2')}</em>
            </h2>
            <p>{t('faq.copy')}</p>
            <a className="text-link" href="mailto:hello@ontrack.study">
              {t('faq.email')} <span>↗</span>
            </a>
          </div>
          <div className="faq-photos">
            <img src="/assets/ontrack/students-grass.jpg" alt="Students working together in a study lounge" />
            <img src="/assets/ontrack/rating-student.jpg" alt="Student smiling while studying on a laptop" />
            <img className="faq-arrow" src="/assets/ontrack/drawn-arrow.svg" alt="" />
          </div>
          <div className="faq-list">
            {questions.map(([q, a], i) => (
              <div className={`faq-item ${faq === i ? 'open' : ''}`} key={q}>
                <button onClick={() => setFaq(faq === i ? -1 : i)}>
                  {q}
                  <span>{faq === i ? '−' : '+'}</span>
                </button>
                {faq === i && <p>{a}</p>}
              </div>
            ))}
          </div>
        </section>

        <section className="testimonial-section">
          <div className="section-width">
            <p className="eyebrow">{t('testimonials.eyebrow')}</p>
            <h2>
              {t('testimonials.title1')}
              <br />
              <em>{t('testimonials.title2')}</em>
            </h2>
            <div className="testimonial-card">
              <span className="quote-mark">“</span>
              <blockquote>{stories[story].quote}</blockquote>
              <div className="story-byline">
                <b>{stories[story].name}</b>
                <span>{stories[story].school}</span>
              </div>
              <div className="carousel-dots">
                <button aria-label="Story 1" className={story === 0 ? 'active' : ''} onClick={() => setStory(0)} />
                <button aria-label="Story 2" className={story === 1 ? 'active' : ''} onClick={() => setStory(1)} />
                <button aria-label="Story 3" className={story === 2 ? 'active' : ''} onClick={() => setStory(2)} />
              </div>
            </div>
          </div>
        </section>

        <section id="upload" className="final-cta section-width">
          <p className="eyebrow">{t('cta.eyebrow')}</p>
          <h2>
            {t('cta.title1')}
            <br />
            <em>{t('cta.title2')}</em>
          </h2>
          <Link className="black-button upload-button" to="/signup">
            {t('cta.btn')}
          </Link>
          <p className="cta-note">{t('cta.note')}</p>
        </section>
      </main>

      <footer id="footer" className="footer section-width">
        <div className="footer-top">
          <div>
            <Brand />
            <p>Make every study session count.</p>
            <div className="social-links">
              <a href="https://instagram.com" aria-label="Instagram">
                ◎
              </a>
              <a href="https://x.com" aria-label="X">
                𝕏
              </a>
              <a href="https://linkedin.com" aria-label="LinkedIn">
                in
              </a>
              <a href="https://youtube.com" aria-label="YouTube">
                ▶
              </a>
            </div>
          </div>
          <div>
            <b>Website</b>
            <Link to="/">Home</Link>
            <Link to="/login">Login</Link>
            <Link to="/signup">Sign Up</Link>
          </div>
          <div>
            <b>Platform</b>
            <a href="#features">All features</a>
            <Link to="/features/calendar">Calendar</Link>
            <a href="#about">FAQ</a>
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/terms">Terms of Service</Link>
          </div>
          <div>
            <b>Student tools</b>
            {FEATURES_CATALOG.slice(0, 6).map(item => (
              <Link to={`/features/${item.slug}`} key={item.slug}>
                {item.name}
              </Link>
            ))}
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 OnTrack. All Rights Reserved.</span>
          <span>
            <Link to="/terms">Terms of Service</Link> &nbsp; · &nbsp; <Link to="/privacy">Privacy Policy</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}

/**
 * Route map.
 * - Public pages: home, auth, password recovery, features, shared study sets, legal pages.
 * - <ProtectedRoute>: every /app page and onboarding require a signed-in user.
 * - <AdminRoute>: the admin console requires the `admin` role.
 * - Unknown URLs render a "page not found" screen.
 */
export default function App() {
  return (
    <Suspense
      fallback={
        <div className="studio-loading" role="status">
          Loading…
        </div>
      }
    >
      <Routes>
        {/* Public */}
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/signup" element={<AuthPage mode="register" />} />
        <Route path="/forgot-password" element={<PasswordRecoveryPage />} />
        <Route path="/reset-password" element={<PasswordRecoveryPage reset />} />
        <Route path="/shared/sets/:shareToken" element={<SharedStudySetPage />} />
        <Route path="/features/:slug" element={<FeaturePage />} />
        {['privacy', 'terms'].map(path => (
          <Route key={path} path={`/${path}`} element={<InfoPage />} />
        ))}

        {/* Signed-in users */}
        <Route element={<ProtectedRoute />}>
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="/app" element={<DashboardPage />} />
          <Route path="/app/sets" element={<DashboardPage />} />
          <Route path="/app/sets/:setId" element={<StudySetStudio />} />
          <Route path="/app/tools/calendar" element={<CalendarPage />} />
          <Route path="/app/tools/explainer-video" element={<ExplainerVideoPage />} />
          <Route path="/app/tools/:slug" element={<StudySetStudio />} />
          <Route path="/app/tutor" element={<StudySetStudio />} />
          <Route path="/app/settings" element={<SettingsPage />} />
          <Route path="/app/receipts/:paymentId" element={<ReceiptPage />} />
          <Route path="/billing/return" element={<BillingReturnPage />} />
        </Route>

        {/* Administrators */}
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<AdminPage />} />
        </Route>

        {/* Redirects for old links */}
        <Route path="/platform" element={<Navigate to="/app" replace />} />
        <Route path="/app/calendar" element={<Navigate to="/app/tools/calendar" replace />} />
        <Route path="/admin/login" element={<Navigate to="/login?next=%2Fadmin" replace />} />

        <Route path="*" element={<InfoPage notFound />} />
      </Routes>
    </Suspense>
  );
}
