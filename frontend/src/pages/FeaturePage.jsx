import React, { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import PublicNavbar, { Brand } from '../components/PublicNavbar.jsx';
import { FEATURES_CATALOG, getFeatureBySlug } from '../data/featuresCatalog.js';

function FeatureFooter() {
  return (
    <footer className="feature-footer section-width">
      <Brand />
      <span>Make every study session count.</span>
      <div>
        <Link to="/terms">Terms</Link>
        <Link to="/privacy">Privacy</Link>
        <Link to="/">OnTrack home</Link>
      </div>
    </footer>
  );
}

function ScreenshotFrame({ src, alt, caption = 'OnTrack Workspace Preview' }) {
  return (
    <div className="real-screenshot-frame">
      <div className="real-screenshot-chrome" aria-hidden="true">
        <i />
        <i />
        <i />
        <span>{caption}</span>
      </div>
      <img src={src} alt={alt} />
    </div>
  );
}

function CalendarFeaturePage({ guide }) {
  const [activeStep, setActiveStep] = useState(0);
  const step = guide.steps[activeStep] || guide.steps[0];
  const exploreList = FEATURES_CATALOG.filter(item => item.slug !== 'calendar');

  return (
    <div className="feature-page calendar-feature-page">
      <PublicNavbar />
      <main>
        <section className="calendar-feature-hero section-width">
          <div className="calendar-feature-copy">
            <p className="studio-eyebrow">{guide.eyebrow}</p>
            <span className="calendar-feature-icon">
              <Icon name="calendar" size={22} />
            </span>
            <h1>
              {guide.heroTitle}
              <em>{guide.heroEm}</em>
              {guide.heroTail}
            </h1>
            <p>{guide.subtitle}</p>
            <div className="calendar-feature-actions">
              <Link className="black-button" to={`/signup?next=${encodeURIComponent(guide.toolRoute)}`}>
                {guide.ctaLabel} ↗
              </Link>
              <a className="feature-learn-more" href="#calendar-how">
                How Calendar works
              </a>
            </div>
          </div>
          <div className="calendar-feature-art">
            <ScreenshotFrame
              src={guide.screenshot}
              alt="Live OnTrack Calendar Planner interface"
              caption="OnTrack · Calendar Planner"
            />
          </div>
        </section>

        <section className="calendar-how section-width" id="calendar-how">
          <div className="calendar-how-heading">
            <p className="studio-eyebrow">REAL WORKSPACE WORKFLOW</p>
            <h2>How OnTrack Calendar works</h2>
            <p>
              Upload your syllabus once, manage tasks &amp; deadlines, and keep everything synced with Google Calendar.
            </p>
          </div>
          <div className="calendar-how-tabs" role="tablist" aria-label="Calendar steps">
            {guide.steps.map((item, index) => (
              <button
                type="button"
                key={item.kicker}
                role="tab"
                aria-selected={activeStep === index}
                className={activeStep === index ? 'active' : ''}
                onClick={() => setActiveStep(index)}
              >
                <span>
                  <Icon name={item.icon || 'calendar'} size={18} />
                </span>
                <small>{item.kicker}</small>
                <b>{item.title}</b>
              </button>
            ))}
          </div>
          <article className="calendar-how-detail" key={step.kicker}>
            <div>
              <span>{step.kicker}</span>
              <h3>{step.title}</h3>
              <p>{step.copy}</p>
              <Link to="/app/tools/calendar">Open Calendar Planner ↗</Link>
            </div>
            <ScreenshotFrame
              src={guide.screenshot}
              alt={`OnTrack Calendar step: ${step.title}`}
              caption="OnTrack · Calendar Planner"
            />
          </article>
        </section>

        <section className="section-width feature-explore-band">
          <div className="feature-explore-head">
            <p className="studio-eyebrow">EXPLORE ALL FEATURES</p>
            <h2>Every tool inside OnTrack</h2>
          </div>
          <div className="feature-explore-grid">
            {exploreList.map(item => (
              <Link to={`/features/${item.slug}`} className="feature-explore-card" key={item.slug}>
                <span className="feature-explore-swatch" style={{ background: item.heroTone }} />
                <div>
                  <strong>{item.name}</strong>
                  <small>{item.landingCopy}</small>
                </div>
                <Icon name="arrowUpRight" size={16} />
              </Link>
            ))}
          </div>
        </section>

        <section className="calendar-reminder-promo">
          <div className="section-width">
            <span>ONTRACK REMINDERS</span>
            <h2>Know when it’s time to study.</h2>
            <p>
              Turn on browser reminders for upcoming exams and deadlines, or export any schedule straight to Google
              Calendar or `.ics`.
            </p>
            <Link className="black-button" to="/signup?next=%2Fapp%2Ftools%2Fcalendar">
              Plan a study week ↗
            </Link>
          </div>
        </section>
      </main>
      <FeatureFooter />
    </div>
  );
}

export default function FeaturePage() {
  const { slug } = useParams();
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    setStepIdx(0);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [slug]);

  const guide = getFeatureBySlug(slug);
  if (!guide) return <Navigate to="/" replace />;
  if (slug === 'calendar') return <CalendarFeaturePage guide={guide} />;

  const activeStep = guide.steps[stepIdx] || guide.steps[0];
  const exploreList = FEATURES_CATALOG.filter(item => item.slug !== slug);

  return (
    <div className="feature-page calendar-feature-page">
      <PublicNavbar />
      <main>
        <section className="calendar-feature-hero section-width" style={{ background: guide.heroTone }}>
          <div className="calendar-feature-copy">
            <p className="studio-eyebrow">{guide.eyebrow}</p>
            <h1>
              {guide.heroTitle}
              <em>{guide.heroEm}</em>
              {guide.heroTail}
            </h1>
            <p>{guide.subtitle}</p>
            <div className="calendar-feature-actions">
              <Link className="black-button" to={`/signup?next=${encodeURIComponent(guide.toolRoute)}`}>
                {guide.ctaLabel} ↗
              </Link>
              <a className="feature-learn-more" href="#how-it-works">
                See how it works
              </a>
            </div>
          </div>

          <div className="calendar-feature-art">
            <ScreenshotFrame
              src={guide.screenshot}
              alt={`Live OnTrack ${guide.name} screen`}
              caption={`OnTrack · ${guide.name}`}
            />
          </div>
        </section>

        <section className="calendar-how section-width" id="how-it-works">
          <div className="calendar-how-heading">
            <p className="studio-eyebrow">INSIDE ONTRACK</p>
            <h2>How {guide.name} works in 3 simple steps</h2>
            <p>Built right into your OnTrack workspace—no separate setup or complicated tools.</p>
          </div>

          <div className="feature-steps-tabs" role="tablist" aria-label={`${guide.name} steps`}>
            {guide.steps.map((step, index) => (
              <button
                key={step.kicker}
                type="button"
                role="tab"
                aria-selected={stepIdx === index}
                className={stepIdx === index ? 'active' : ''}
                onClick={() => setStepIdx(index)}
              >
                <small>{step.kicker}</small>
                <b>{step.title}</b>
              </button>
            ))}
          </div>

          <article className="feature-step-card" key={activeStep.kicker}>
            <div className="feature-step-body">
              <span>{activeStep.kicker}</span>
              <h3>{activeStep.title}</h3>
              <p>{activeStep.copy}</p>
              <div className="feature-step-tip">
                <Icon name="sparkles" size={15} /> <span>{activeStep.tip}</span>
              </div>
            </div>
            <div className="feature-step-cta">
              <Link className="black-button" to={`/signup?next=${encodeURIComponent(guide.toolRoute)}`}>
                Try {guide.name} free ↗
              </Link>
              <Link className="text-link" to={guide.toolRoute}>
                Already signed in? Open now →
              </Link>
            </div>
          </article>
        </section>

        <section className="section-width feature-benefits-band">
          <div className="feature-benefits-grid">
            {guide.benefits.map(benefit => (
              <article className="feature-benefit-card" key={benefit.title}>
                <span className="feature-benefit-icon">
                  <Icon name={benefit.icon} size={20} />
                </span>
                <h3>{benefit.title}</h3>
                <p>{benefit.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="section-width feature-explore-band">
          <div className="feature-explore-head">
            <p className="studio-eyebrow">EXPLORE ALL FEATURES</p>
            <h2>Every tool inside OnTrack</h2>
          </div>
          <div className="feature-explore-grid">
            {exploreList.map(item => (
              <Link to={`/features/${item.slug}`} className="feature-explore-card" key={item.slug}>
                <span className="feature-explore-swatch" style={{ background: item.heroTone }} />
                <div>
                  <strong>{item.name}</strong>
                  <small>{item.landingCopy}</small>
                </div>
                <Icon name="arrowUpRight" size={16} />
              </Link>
            ))}
          </div>
        </section>
      </main>
      <FeatureFooter />
    </div>
  );
}
