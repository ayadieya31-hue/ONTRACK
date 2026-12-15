import React from 'react';

/** Slide-in study plan (units, progress and filters). State and handlers live in StudySetStudio and arrive as props. */
export default function StudyPlanDrawer({
  activeUnitIndex,
  allPlanTopics,
  coveredPlanCount,
  masteredPlanCount,
  planUnits,
  selectedPlanTopic,
  setActiveUnitIndex,
  setCardIndex,
  setIsFlipped,
  setPlanDrawerOpen,
  setSelectedPlanTopic,
  setStudyPlanFilter,
  setStudyPlanMenu,
  setStudyPlanMode,
  setTab,
  studyPlanFilter,
  studyPlanMenu,
  studyPlanMode,
  studySet
}) {
  return (
    <aside className="study-plan-drawer" aria-label="Study plan">
      <header>
        <div className="study-plan-drawer-title">
          <span>▤</span>
          <strong>{studySet.title}</strong>
        </div>
        <button type="button" aria-label="Study plan outline" className="plan-header-active" title="Study plan outline">
          ▱
        </button>
        <button type="button" aria-label="Close study plan" onClick={() => setPlanDrawerOpen(false)}>
          ⇥
        </button>
      </header>
      <button type="button" className="study-plan-exit" onClick={() => setPlanDrawerOpen(false)}>
        ← &nbsp; Exit Study Plan
      </button>
      <div className="study-plan-progress-label">
        {coveredPlanCount} Covered · {masteredPlanCount} Mastered
      </div>
      <div
        className="study-plan-progress"
        role="progressbar"
        aria-label="Study plan progress"
        aria-valuenow={allPlanTopics.length ? Math.round((coveredPlanCount / allPlanTopics.length) * 100) : 0}
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <span
          style={{
            width: `${allPlanTopics.length ? Math.round((coveredPlanCount / allPlanTopics.length) * 100) : 0}%`
          }}
        />
      </div>
      <div className="study-plan-material-filter">
        <div className="study-plan-select-wrap">
          <button
            type="button"
            aria-expanded={studyPlanMenu === 'mode'}
            onClick={() => setStudyPlanMenu(studyPlanMenu === 'mode' ? '' : 'mode')}
          >
            ▱ &nbsp;{studyPlanMode} <span>⌄</span>
          </button>
          {studyPlanMenu === 'mode' && (
            <div className="study-plan-popover" role="menu">
              <small>Study plan mode</small>
              {['Recommended', 'Material', 'Exam', 'Syllabus', 'Custom'].map(mode => (
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={studyPlanMode === mode}
                  className={studyPlanMode === mode ? 'selected' : ''}
                  key={mode}
                  onClick={() => {
                    setStudyPlanMode(mode);
                    setStudyPlanMenu('');
                    setStudyPlanFilter(mode === 'Recommended' ? 'To study' : 'All topics');
                  }}
                >
                  {mode === 'Recommended'
                    ? '☆'
                    : mode === 'Exam'
                      ? '♧'
                      : mode === 'Syllabus'
                        ? '▤'
                        : mode === 'Custom'
                          ? '☷'
                          : '▱'}{' '}
                  &nbsp;{mode}
                  <span>{studyPlanMode === mode ? '✓' : ''}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="study-plan-select-wrap filter-wrap">
          <button
            type="button"
            aria-label="Filter study topics"
            aria-expanded={studyPlanMenu === 'filter'}
            onClick={() => setStudyPlanMenu(studyPlanMenu === 'filter' ? '' : 'filter')}
          >
            ▽
          </button>
          {studyPlanMenu === 'filter' && (
            <div className="study-plan-popover filter-popover" role="menu">
              <small>Filter topics</small>
              {['All topics', 'To study', 'Covered', 'Mastered'].map(filter => (
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={studyPlanFilter === filter}
                  className={studyPlanFilter === filter ? 'selected' : ''}
                  key={filter}
                  onClick={() => {
                    setStudyPlanFilter(filter);
                    setStudyPlanMenu('');
                  }}
                >
                  {filter}
                  <span>{studyPlanFilter === filter ? '✓' : ''}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="study-plan-outline">
        {studyPlanMode === 'Exam' && (
          <button
            type="button"
            className="study-plan-pretest"
            onClick={() => {
              setTab('tests');
              setPlanDrawerOpen(false);
            }}
          >
            ◴ &nbsp;Pre-test <span>{studySet.practiceTest?.length || studySet.quiz?.length || 0} questions</span>
          </button>
        )}
        {planUnits.length > 0 ? (
          planUnits.map((unit, unitIndex) => (
            <section className="study-plan-unit" key={`${unit.title}-${unitIndex}`}>
              <button
                type="button"
                className="study-plan-unit-heading"
                aria-expanded={activeUnitIndex === unitIndex}
                onClick={() => {
                  setActiveUnitIndex(activeUnitIndex === unitIndex ? -1 : unitIndex);
                  setSelectedPlanTopic(0);
                }}
              >
                <strong>{unit.title}</strong>
                <span>{activeUnitIndex === unitIndex ? '⌄' : '›'}</span>
              </button>
              {activeUnitIndex === unitIndex && (
                <>
                  <button
                    type="button"
                    className="study-plan-pretest"
                    onClick={() => {
                      setTab('tests');
                      setPlanDrawerOpen(false);
                    }}
                  >
                    ◴ &nbsp;Pre-test{' '}
                    <span>{studySet.practiceTest?.length || studySet.quiz?.length || 0} questions</span>
                  </button>
                  <div className="study-plan-topic-list">
                    {unit.topics
                      .filter(
                        topic =>
                          studyPlanFilter === 'All topics' ||
                          (studyPlanFilter === 'To study' &&
                            !(topic.card.covered || topic.card.mastered || Number(topic.card.repetitionStage) > 0)) ||
                          (studyPlanFilter === 'Covered' &&
                            (topic.card.covered || topic.card.mastered || Number(topic.card.repetitionStage) > 0)) ||
                          (studyPlanFilter === 'Mastered' &&
                            (topic.card.mastered || Number(topic.card.repetitionStage) >= 2))
                      )
                      .map((topic, topicIndex) => (
                        <button
                          type="button"
                          className={`study-plan-topic ${selectedPlanTopic === topicIndex ? 'active' : ''} ${topic.card?.mastered || Number(topic.card?.repetitionStage) >= 2 ? 'mastered' : ''}`}
                          key={`${topic.title}-${topic.index}`}
                          title={topic.title}
                          onClick={() => {
                            setActiveUnitIndex(unitIndex);
                            setSelectedPlanTopic(topicIndex);
                            setCardIndex(topic.index);
                            setIsFlipped(false);
                            setTab('flashcards');
                            setPlanDrawerOpen(false);
                          }}
                        >
                          <i>
                            {topic.card?.mastered || Number(topic.card?.repetitionStage) >= 2
                              ? '✓'
                              : topic.card?.covered || Number(topic.card?.repetitionStage) > 0
                                ? '◷'
                                : '◯'}
                          </i>
                          <span>{topic.title}</span>
                        </button>
                      ))}
                  </div>
                  {unit.topics.filter(
                    topic =>
                      studyPlanFilter === 'All topics' ||
                      (studyPlanFilter === 'To study' &&
                        !(topic.card.covered || topic.card.mastered || Number(topic.card.repetitionStage) > 0)) ||
                      (studyPlanFilter === 'Covered' &&
                        (topic.card.covered || topic.card.mastered || Number(topic.card.repetitionStage) > 0)) ||
                      (studyPlanFilter === 'Mastered' &&
                        (topic.card.mastered || Number(topic.card.repetitionStage) >= 2))
                  ).length === 0 && <p className="study-plan-empty">No topics match this filter.</p>}
                </>
              )}
            </section>
          ))
        ) : (
          <p className="study-plan-empty">Add notes or flashcards to build a detailed plan for this course.</p>
        )}
      </div>
    </aside>
  );
}
