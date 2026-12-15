import React from 'react';
import Icon from '../../components/Icon.jsx';

/** "overview" tab of the study set studio. State and handlers live in StudySetStudio and arrive as props. */
export default function OverviewTab({
  activeUnitIndex,
  beginGuidedSession,
  currentPlanTopic,
  currentUnit,
  materialCards,
  navigate,
  plainNotesBody,
  planUnits,
  recommendedTopics,
  selectedPlanTopic,
  setActiveUnitIndex,
  setCardIndex,
  setInputMessage,
  setIsFlipped,
  setNotice,
  setPlanDrawerOpen,
  setQuizIndex,
  setSelectedPlanTopic,
  setShowMoreRecommended,
  setTab,
  setUploadModalOpen,
  showMoreRecommended,
  studySet,
  t,
  toggleChat
}) {
  return (
    <section className="studio-tab-view studyfetch-set-overview">
      <section className="study-plan-recommendations">
        <div className="studyfetch-section-title">
          <h2>
            <Icon name="bookOpen" size={20} /> {t('studio.recommended')}
          </h2>
          <button type="button" onClick={() => setPlanDrawerOpen(true)}>
            {t('studio.viewFullPlan')}
          </button>
        </div>
        <div className="study-unit-tabs" role="tablist" aria-label="Study plan units">
          {planUnits.map((unit, index) => (
            <button
              type="button"
              role="tab"
              aria-selected={activeUnitIndex === index}
              className={activeUnitIndex === index ? 'active' : ''}
              key={`${unit.title}-${index}`}
              onClick={() => {
                setActiveUnitIndex(index);
                setSelectedPlanTopic(0);
              }}
            >
              <span>{String(index + 1).padStart(2, '0')}</span>
              {unit.title}
            </button>
          ))}
        </div>
        <div className="study-topic-feature">
          <div className="study-topic-feature-heading">
            <div>
              <small>
                Topic {Math.min(selectedPlanTopic + 1, recommendedTopics.length)} of {recommendedTopics.length} from{' '}
                <strong>{currentUnit.title}</strong>
              </small>
              <h3>{currentPlanTopic.title}</h3>
            </div>
            <button type="button" onClick={() => setSelectedPlanTopic(index => (index + 1) % recommendedTopics.length)}>
              Skip topic &nbsp;▷
            </button>
          </div>
          <div className="study-topic-tool-grid" id="study-topic-tool-grid">
            <button
              type="button"
              className="study-topic-tool recommended"
              onClick={() => beginGuidedSession(currentPlanTopic.title)}
            >
              <small>Recommended</small>
              <span className="study-topic-art lilac">
                <Icon name="chat" size={56} />
              </span>
              <b>
                <Icon name="chat" size={17} /> Guided Chat
              </b>
              <p>Work through this topic with Sparky.</p>
            </button>
            <button type="button" className="study-topic-tool catchup" onClick={() => setTab('notes')}>
              <small>Catch up quickly</small>
              <span className="study-topic-art olive">
                <Icon name="bookOpen" size={58} />
              </span>
              <b>
                <Icon name="bookOpen" size={17} /> Read
              </b>
              <p>Review the notes for this topic.</p>
            </button>
            <button
              type="button"
              className="study-topic-tool"
              onClick={() => {
                setCardIndex(Math.max(0, currentPlanTopic.index));
                setIsFlipped(false);
                setTab('flashcards');
              }}
            >
              <small>Build recall</small>
              <span className="study-topic-art green">
                <Icon name="cards" size={58} />
              </span>
              <b>
                <Icon name="cards" size={17} /> Flashcards
              </b>
              <p>Practice key ideas from this topic.</p>
            </button>
            <button
              type="button"
              className="study-topic-tool"
              onClick={() => {
                setQuizIndex(0);
                setTab('quiz');
              }}
            >
              <small>Check understanding</small>
              <span className="study-topic-art aqua">
                <Icon name="check" size={58} />
              </span>
              <b>
                <Icon name="check" size={17} /> QuizFetch
              </b>
              <p>Test what you know with a quick quiz.</p>
            </button>
            {showMoreRecommended && (
              <>
                <button type="button" className="study-topic-tool" onClick={() => setTab('audio')}>
                  <small>Listen &amp; retain</small>
                  <span className="study-topic-art yellow">
                    <Icon name="microphone" size={54} />
                  </span>
                  <b>
                    <Icon name="microphone" size={17} /> Audio Recap
                  </b>
                  <p>Listen to a clear narrated summary.</p>
                </button>
                <button type="button" className="study-topic-tool" onClick={() => setTab('tests')}>
                  <small>Exam mode</small>
                  <span className="study-topic-art peach">
                    <Icon name="fileText" size={54} />
                  </span>
                  <b>
                    <Icon name="fileText" size={17} /> Practice Test
                  </b>
                  <p>Take a timed exam simulation.</p>
                </button>
                <button
                  type="button"
                  className="study-topic-tool"
                  onClick={() => {
                    setInputMessage(`Tutor me through ${currentPlanTopic.title}`);
                    toggleChat(true);
                  }}
                >
                  <small>Direct help</small>
                  <span className="study-topic-art lilac">
                    <Icon name="sparkles" size={54} />
                  </span>
                  <b>
                    <Icon name="sparkles" size={17} /> Tutor
                  </b>
                  <p>Ask Sparky focused questions anytime.</p>
                </button>
                <button type="button" className="study-topic-tool" onClick={() => setTab('arcade')}>
                  <small>Game mode</small>
                  <span className="study-topic-art green">
                    <Icon name="gamepad" size={54} />
                  </span>
                  <b>
                    <Icon name="gamepad" size={17} /> Arcade
                  </b>
                  <p>Match prompts quickly on the board.</p>
                </button>
              </>
            )}
          </div>
          <button
            type="button"
            className="study-topic-show-more"
            aria-expanded={showMoreRecommended}
            aria-controls="study-topic-tool-grid"
            onClick={() => setShowMoreRecommended(value => !value)}
          >
            {showMoreRecommended ? t('studio.showLess') : t('studio.showMore')}{' '}
            <Icon name={showMoreRecommended ? 'chevronLeft' : 'chevronDown'} size={14} />
          </button>
        </div>
      </section>

      <section className="studyfetch-quick-actions">
        <div className="studyfetch-section-title">
          <h2>Quick Actions</h2>
        </div>
        <div className="studyfetch-action-grid">
          {[
            ['Upload Materials', 'read', 'neutral', () => setUploadModalOpen(true)],
            ['Start a Live Lecture', 'microphone', 'yellow', () => setTab('live')],
            ['Start a Tutor Session', 'tutor', 'lilac', () => toggleChat(true)],
            ['Start a Guided Chat', 'chat', 'pink', () => beginGuidedSession()],
            ['Take a Quiz', 'quizCircle', 'aqua', () => setTab('quiz')],
            ['Create Flashcards', 'cards', 'green', () => setTab('flashcards')],
            ['Create an Audio Recap', 'waveform', 'pink', () => setTab('audio')],
            [
              'Create an Explainer Video',
              'videoFrame',
              'lilac',
              () => navigate(`/app/tools/explainer-video?setId=${encodeURIComponent(studySet._id || studySet.id)}`)
            ],
            ['Create a Read Article', 'fileText', 'yellow', () => setTab('notes')],
            ['Plan my Study Time', 'calendar', 'peach', () => navigate('/app/tools/calendar')]
          ].map(([label, icon, tone, action]) => (
            <button type="button" className="studyfetch-action-card" key={label} onClick={action}>
              <span className={`studyfetch-action-icon ${tone}`}>
                <Icon name={icon} size={23} />
              </span>
              <strong>{label}</strong>
            </button>
          ))}
        </div>
      </section>

      <section className="studyfetch-materials-section">
        <div className="studyfetch-section-title">
          <h2>Recent Materials</h2>
          <button
            type="button"
            className="material-filter-button"
            onClick={() => setNotice('Showing all material in this study set.')}
          >
            All Types⌄
          </button>
        </div>
        <div className="studyfetch-material-grid">
          {(materialCards.length
            ? materialCards
            : [
                {
                  title: studySet.title,
                  body: String(studySet.notes || studySet.description || 'Course notes and study resources.').slice(
                    0,
                    320
                  )
                }
              ]
          )
            .slice(0, 5)
            .map((material, index) => (
              <button
                type="button"
                className="studyfetch-material-card"
                key={`${material.title}-${index}`}
                onClick={() => setTab('notes')}
              >
                <span className={`material-preview preview-${index % 5}`}>
                  <strong>{material.title || material.filename || studySet.title}</strong>
                  <small>
                    {material.body ||
                      material.summary ||
                      plainNotesBody.slice(index * 160, index * 160 + 180) ||
                      studySet.description}
                  </small>
                </span>
                <b>
                  <i>▤</i>
                  {material.title || material.filename || studySet.title}
                </b>
              </button>
            ))}
        </div>
      </section>

      <section className="studyfetch-highlights-section">
        <div className="studyfetch-section-title">
          <h2>Recent Highlights</h2>
          <button type="button" onClick={() => setTab('notes')}>
            View in Notes
          </button>
        </div>
        {studySet.noteHighlights?.length ? (
          <div className="notes-saved-highlights" style={{ borderBottom: 'none', paddingBottom: 0 }}>
            {studySet.noteHighlights.slice(0, 6).map(h => (
              <span key={h.id} className={`notes-hl-chip is-${h.color || 'yellow'}`}>
                <span>{h.text}</span>
              </span>
            ))}
          </div>
        ) : (
          <p>Select text in your notes and choose a highlight color to save your first highlight.</p>
        )}
      </section>
      <div className="studyfetch-widgets-grid">
        <section>
          <h2>
            Syllabus <span title="Upload a syllabus to tailor your study plan">ⓘ</span>
          </h2>
          <button type="button" onClick={() => navigate('/app/tools/calendar')}>
            ＋ Add syllabus
          </button>
        </section>
        <section>
          <h2>
            Exam Dates <span title="Add upcoming exams to plan study time">ⓘ</span>
          </h2>
          <button type="button" onClick={() => navigate('/app/tools/calendar')}>
            ＋ Add exam
          </button>
        </section>
      </div>
    </section>
  );
}
