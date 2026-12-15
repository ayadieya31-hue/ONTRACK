import React from 'react';
import Icon from '../../components/Icon.jsx';

/** Study set title, actions and tab navigation. State and handlers live in StudySetStudio and arrive as props. */
export default function StudioHeader({
  activeTab,
  cardsDeck,
  coveredPlanCount,
  masteredPlanCount,
  planDrawerOpen,
  setPlanDrawerOpen,
  setSettingsOpen,
  setTab,
  studySet,
  t
}) {
  return (
    <header className="studio-top-header studyset-header">
      <div className="studio-title-action-row">
        <div className="studio-main-heading">
          <span
            className="studio-set-icon"
            style={{
              background:
                studySet.coverColor || (String(studySet.color || '').startsWith('#') ? studySet.color : undefined)
            }}
          >
            {studySet.coverImage ? (
              <img src={studySet.coverImage} alt="" />
            ) : (
              <>
                <span>{studySet.sticker || studySet.icon || '🧬'}</span>
                {studySet.coverDrawing && (
                  <svg viewBox="0 0 300 420" preserveAspectRatio="none">
                    <path
                      d={studySet.coverDrawing}
                      stroke={studySet.ink || '#222'}
                      strokeWidth={studySet.strokeWidth || 5}
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </>
            )}
          </span>
          <div>
            <div className="studio-studyset-title">
              <h1>{studySet.title}</h1>
              <button
                type="button"
                title="Edit study set"
                aria-label="Edit study set"
                onClick={() => setSettingsOpen(true)}
              >
                <Icon name="settings" size={19} />
              </button>
            </div>
            <div
              className="studyset-progress-strip"
              aria-label={`${cardsDeck.length} topics, ${coveredPlanCount} covered, ${masteredPlanCount} mastered`}
            >
              <span title="Topics in this study set">
                <Icon name="bookOpen" size={15} />
                <b>{cardsDeck.length} Topics</b>
              </span>
              <i aria-hidden="true" />
              <span className="covered" title="Complete one learning path on a topic to mark it covered.">
                <Icon name="check" size={15} />
                <b>{coveredPlanCount} Covered</b>
              </span>
              <i aria-hidden="true" />
              <span className="mastered" title="Mastery is reached after repeated practice shows strong recall.">
                <Icon name="sparkles" size={15} />
                <b>{masteredPlanCount} Mastered</b>
              </span>
              <div
                className="studyset-progress-track"
                role="progressbar"
                aria-label="Study set topics covered"
                aria-valuemin={0}
                aria-valuemax={cardsDeck.length}
                aria-valuenow={coveredPlanCount}
              >
                <span
                  style={{
                    width: `${cardsDeck.length ? Math.min(100, (coveredPlanCount / cardsDeck.length) * 100) : 0}%`
                  }}
                />
              </div>
            </div>
          </div>
        </div>
        <button
          type="button"
          className="study-plan-toggle"
          onClick={() => setPlanDrawerOpen(value => !value)}
          aria-expanded={planDrawerOpen}
        >
          <Icon name="bookOpen" size={16} /> <span>Study Plan</span>
        </button>
      </div>

      {activeTab !== 'overview' && (
        <nav className="studio-tabs-nav">
          <button
            type="button"
            className={`studio-tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setTab('overview')}
          >
            <Icon name="home" size={15} /> Overview
          </button>
          <button
            type="button"
            className={`studio-tab-btn ${activeTab === 'flashcards' ? 'active' : ''}`}
            onClick={() => setTab('flashcards')}
          >
            <Icon name="cards" size={15} /> Flashcards ({studySet.cards?.length || 0})
          </button>
          <button
            type="button"
            className={`studio-tab-btn ${activeTab === 'notes' ? 'active' : ''}`}
            onClick={() => setTab('notes')}
          >
            <Icon name="fileText" size={15} /> {t('studio.notes')}
          </button>
          <button
            type="button"
            className={`studio-tab-btn ${activeTab === 'live' ? 'active' : ''}`}
            onClick={() => setTab('live')}
          >
            <Icon name="microphone" size={15} /> {t('studio.live')}
          </button>
          <button
            type="button"
            className={`studio-tab-btn ${activeTab === 'quiz' ? 'active' : ''}`}
            onClick={() => setTab('quiz')}
          >
            <Icon name="quizCircle" size={15} /> QuizFetch ({studySet.quiz?.length || 0})
          </button>
          <button
            type="button"
            className={`studio-tab-btn ${activeTab === 'tutor' ? 'active' : ''}`}
            onClick={() => setTab('tutor')}
          >
            <Icon name="sparkles" size={15} /> Sparky AI Tutor
          </button>
          <button
            type="button"
            className={`studio-tab-btn ${activeTab === 'audio' ? 'active' : ''}`}
            onClick={() => setTab('audio')}
          >
            <Icon name="waveform" size={15} /> Audio Recap
          </button>
          <button
            type="button"
            className={`studio-tab-btn ${activeTab === 'video' ? 'active' : ''}`}
            onClick={() => setTab('video')}
          >
            <Icon name="videoFrame" size={15} /> Explainer Video
          </button>
          <button
            type="button"
            className={`studio-tab-btn ${activeTab === 'tests' ? 'active' : ''}`}
            onClick={() => setTab('tests')}
          >
            <Icon name="checklist" size={15} /> Practice Test
          </button>
          <button
            type="button"
            className={`studio-tab-btn ${activeTab === 'arcade' ? 'active' : ''}`}
            onClick={() => setTab('arcade')}
          >
            <Icon name="gamepad" size={15} /> Arcade Games
          </button>
          <button
            type="button"
            className={`studio-tab-btn ${activeTab === 'calendar' ? 'active' : ''}`}
            onClick={() => setTab('calendar')}
          >
            <Icon name="calendar" size={15} /> Calendar Planner
          </button>
        </nav>
      )}
    </header>
  );
}
