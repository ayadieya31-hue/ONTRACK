import React from 'react';
import { hasPlan } from '../../utils/plans.js';

/** "quiz" tab of the study set studio. State and handlers live in StudySetStudio and arrive as props. */
export default function QuizTab({
  cardsDeck,
  createConfiguredQuiz,
  currentQuizItem,
  isAnswerSubmitted,
  nextQuizQuestion,
  openQuizBuilder,
  quizBuilderBusy,
  quizBuilderError,
  quizBuilderOpen,
  quizBuilderStep,
  quizCounts,
  quizFinished,
  quizIncludeNotes,
  quizIndex,
  quizName,
  quizScore,
  quizSelectedCards,
  quizSourceCards,
  quizSourceMode,
  quizTextAnswer,
  resetQuiz,
  selectedOption,
  setQuizBuilderError,
  setQuizBuilderOpen,
  setQuizBuilderStep,
  setQuizCounts,
  setQuizIncludeNotes,
  setQuizName,
  setQuizSelectedCards,
  setQuizSourceMode,
  setQuizTextAnswer,
  setSelectedOption,
  setTab,
  studySet,
  submitQuizAnswer,
  user,
  userAnswers
}) {
  return (
    <section className="studio-tab-view quiz-view">
      <div className="quiz-builder-entry">
        <div>
          <span>QUIZFETCH</span>
          <h2>
            {studySet.quiz?.length
              ? studySet.quizTitle || 'Practice your knowledge'
              : 'Build a quiz from this study set'}
          </h2>
          <p>
            {studySet.quiz?.length
              ? `${studySet.quiz.length} saved questions · Best score ${studySet.stats?.quizHighScore || 0}%`
              : 'Choose the material and question types you want to practice.'}
          </p>
        </div>
        <button type="button" className="primary-btn" onClick={openQuizBuilder}>
          {studySet.quiz?.length ? '＋ Create Quiz' : 'Create Quiz →'}
        </button>
      </div>
      {!quizFinished && currentQuizItem ? (
        <div className="quiz-card-box">
          <div className="quiz-card-header">
            <span className="quiz-counter">
              Question {quizIndex + 1} of {studySet.quiz?.length || 0} ·{' '}
              {currentQuizItem.questionType === 'true-false'
                ? 'True / False'
                : currentQuizItem.questionType === 'short-answer'
                  ? 'Short Answer'
                  : 'Multiple Choice'}
            </span>
            <span className="quiz-score-badge">Score: {quizScore}</span>
          </div>
          <div className="quiz-progress-line">
            <span
              style={{
                width: `${((quizIndex + (isAnswerSubmitted ? 1 : 0)) / Math.max(1, studySet.quiz?.length || 1)) * 100}%`
              }}
            />
          </div>

          <h3 className="quiz-question-text">{currentQuizItem.question}</h3>

          {currentQuizItem.questionType === 'short-answer' ? (
            <label className="quiz-short-answer">
              <span>Your answer</span>
              <textarea
                rows="3"
                value={quizTextAnswer}
                onChange={event => setQuizTextAnswer(event.target.value)}
                disabled={isAnswerSubmitted}
                placeholder="Write a short answer…"
              />
              {isAnswerSubmitted && <small>Reference answer: {currentQuizItem.answer}</small>}
            </label>
          ) : (
            <div className="quiz-options-list">
              {currentQuizItem.options.map((opt, optIdx) => {
                let btnClass = 'quiz-option-btn';
                if (selectedOption === optIdx) btnClass += ' selected';
                if (isAnswerSubmitted) {
                  if (optIdx === Number(currentQuizItem.answer)) btnClass += ' correct';
                  else if (selectedOption === optIdx) btnClass += ' incorrect';
                }

                return (
                  <button
                    key={optIdx}
                    type="button"
                    className={btnClass}
                    disabled={isAnswerSubmitted}
                    onClick={() => setSelectedOption(optIdx)}
                  >
                    <span className="opt-letter">
                      {currentQuizItem.questionType === 'true-false'
                        ? optIdx === 0
                          ? '✓'
                          : '×'
                        : ['A', 'B', 'C', 'D', 'E', 'F'][optIdx]}
                    </span>
                    <span className="opt-text">{opt}</span>
                  </button>
                );
              })}
            </div>
          )}

          {isAnswerSubmitted && (
            <div
              className={`quiz-explanation-box ${userAnswers[userAnswers.length - 1]?.correct ? 'correct' : 'incorrect'}`}
            >
              <strong>{userAnswers[userAnswers.length - 1]?.correct ? '✓ Correct!' : '✗ Incorrect'}</strong>
              <p>
                {currentQuizItem.explanation ||
                  `Reference answer: ${currentQuizItem.questionType === 'short-answer' ? currentQuizItem.answer : currentQuizItem.options?.[currentQuizItem.answer]}`}
              </p>
            </div>
          )}

          <div className="quiz-actions-footer">
            {!isAnswerSubmitted ? (
              <button
                type="button"
                className="primary-btn"
                disabled={
                  currentQuizItem.questionType === 'short-answer' ? !quizTextAnswer.trim() : selectedOption === null
                }
                onClick={submitQuizAnswer}
              >
                Submit Answer →
              </button>
            ) : (
              <button type="button" className="primary-btn" onClick={nextQuizQuestion}>
                {quizIndex + 1 === (studySet.quiz?.length || 0) ? 'View Results 🏆' : 'Next Question →'}
              </button>
            )}
          </div>
        </div>
      ) : quizFinished ? (
        <div className="quiz-results-card">
          <div className="results-trophy">🏆</div>
          <h2>Quiz Complete!</h2>
          <p className="results-score-big">{Math.round((quizScore / (studySet.quiz?.length || 1)) * 100)}%</p>
          <p className="results-sub">
            You answered {quizScore} out of {studySet.quiz?.length} questions correctly.
          </p>

          <div className="results-actions">
            <button type="button" className="primary-btn" onClick={resetQuiz}>
              🔄 Retake Quiz
            </button>
            <button type="button" className="quiet-btn" onClick={() => setTab('flashcards')}>
              Review Flashcards →
            </button>
          </div>
        </div>
      ) : (
        <div className="quiz-results-card quiz-empty-state">
          <h2>No quiz questions yet</h2>
          <p className="results-sub">Build a quiz from the notes and flashcards in this study set.</p>
          <button type="button" className="primary-btn" onClick={openQuizBuilder}>
            Create your first quiz →
          </button>
        </div>
      )}
      {quizBuilderOpen && (
        <div className="quiz-maker-backdrop">
          <section className="quiz-maker-dialog" role="dialog" aria-modal="true" aria-labelledby="quiz-maker-title">
            <header className="quiz-maker-header">
              <span>☷</span>
              <h2 id="quiz-maker-title">Create Quiz</h2>
              <button type="button" onClick={() => setQuizBuilderOpen(false)}>
                × Exit
              </button>
            </header>
            <div className="quiz-maker-body">
              <div className="quiz-maker-steps">
                <small>Step {quizBuilderStep} of 4</small>
                {quizBuilderStep === 1 && (
                  <>
                    <h3>How would you like to create your quiz?</h3>
                    <div className="quiz-source-options">
                      {[
                        ['materials', '▤', 'Create from Materials', 'Generate from your course notes and materials'],
                        ['flashcards', '▰', 'Create from Flashcards', 'Use the flashcards in this study set'],
                        ['highlights', '✎', 'Create from Highlights', 'Focus on concepts you have marked as important']
                      ].map(([mode, icon, title, description]) => (
                        <button
                          type="button"
                          className={quizSourceMode === mode ? 'selected' : ''}
                          key={mode}
                          onClick={() => {
                            setQuizSourceMode(mode);
                            setQuizIncludeNotes(mode !== 'flashcards');
                          }}
                        >
                          <span>{icon}</span>
                          <strong>{title}</strong>
                          <small>{description}</small>
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {quizBuilderStep === 2 && (
                  <>
                    <h3>Select your materials</h3>
                    <p>
                      {quizSourceMode === 'highlights'
                        ? 'Choose the flashcards you have starred as important.'
                        : 'Choose the notes and flashcards to draw questions from.'}
                    </p>
                    <div className="quiz-material-picker">
                      {quizSourceMode === 'materials' && Boolean(studySet.notes?.trim()) && (
                        <label>
                          <input
                            type="checkbox"
                            checked={quizIncludeNotes}
                            onChange={event => setQuizIncludeNotes(event.target.checked)}
                          />
                          <span>
                            <strong>{studySet.title} · Course notes</strong>
                            <small>{studySet.notes.slice(0, 180).replace(/\s+/g, ' ')}…</small>
                          </span>
                        </label>
                      )}
                      {quizSourceMode !== 'highlights' && (
                        <label>
                          <input
                            type="checkbox"
                            checked={quizSelectedCards.length === cardsDeck.length && cardsDeck.length > 0}
                            onChange={event =>
                              setQuizSelectedCards(event.target.checked ? cardsDeck.map((_, index) => index) : [])
                            }
                          />{' '}
                          Select all flashcards ({cardsDeck.length})
                        </label>
                      )}
                      {quizSourceCards.map(({ card, index }) => (
                        <label key={index}>
                          <input
                            type="checkbox"
                            checked={quizSelectedCards.includes(index)}
                            onChange={event =>
                              setQuizSelectedCards(previous =>
                                event.target.checked ? [...previous, index] : previous.filter(value => value !== index)
                              )
                            }
                          />
                          <span>
                            <strong>{card.prompt}</strong>
                            <small>{card.answer}</small>
                          </span>
                        </label>
                      ))}
                      {quizSourceMode === 'highlights' && quizSourceCards.length === 0 && (
                        <p className="quiz-builder-error">
                          No highlighted flashcards yet. Star cards in the Flashcards tab, then come back here.
                        </p>
                      )}
                    </div>
                  </>
                )}
                {quizBuilderStep === 3 && (
                  <>
                    <h3>How many questions of each type?</h3>
                    <p>
                      Pick question types and counts. Maximum 100 questions per quiz
                      {!hasPlan(user, 'premium') ? ' (Free tier: up to 10 Multiple Choice).' : '.'}
                    </p>
                    <div className="quiz-count-total">
                      Total:{' '}
                      <strong>
                        {Object.values(quizCounts).reduce((sum, value) => sum + Number(value || 0), 0)} / 100
                      </strong>
                    </div>
                    <div className="quiz-count-list">
                      {[
                        ['multipleChoice', 'Multiple Choice', 'Choose the correct answer from options'],
                        ['trueFalse', 'True / False', 'Decide whether a statement is true or false'],
                        ['shortAnswer', 'Short Answer', 'Write a short response from memory']
                      ].map(([key, title, description]) => {
                        const proLocked = key !== 'multipleChoice' && !hasPlan(user, 'premium');
                        return (
                          <label key={key}>
                            <span>
                              <strong>
                                {title}
                                {proLocked && <span className="pro-lock-pill">PRO</span>}
                              </strong>
                              <small>{description}</small>
                            </span>
                            <button
                              type="button"
                              aria-label={`Decrease ${title}`}
                              onClick={() => setQuizCounts(value => ({ ...value, [key]: Math.max(0, value[key] - 1) }))}
                            >
                              −
                            </button>
                            <input
                              aria-label={`${title} question count`}
                              type="number"
                              min="0"
                              max="100"
                              value={quizCounts[key]}
                              onChange={event => {
                                if (proLocked) {
                                  window.dispatchEvent(
                                    new CustomEvent('ontrack-open-upgrade', {
                                      detail: { reason: `${title} questions require OnTrack Premium.` }
                                    })
                                  );
                                  return;
                                }
                                setQuizCounts(value => ({
                                  ...value,
                                  [key]: Math.max(0, Math.min(100, Number(event.target.value) || 0))
                                }));
                              }}
                            />
                            <button
                              type="button"
                              aria-label={`Increase ${title}`}
                              onClick={() => {
                                if (proLocked) {
                                  window.dispatchEvent(
                                    new CustomEvent('ontrack-open-upgrade', {
                                      detail: { reason: `${title} questions require OnTrack Premium.` }
                                    })
                                  );
                                  return;
                                }
                                setQuizCounts(value => ({ ...value, [key]: Math.min(100, value[key] + 1) }));
                              }}
                            >
                              ＋
                            </button>
                          </label>
                        );
                      })}
                    </div>
                  </>
                )}
                {quizBuilderStep === 4 && (
                  <>
                    <h3>Additional Settings</h3>
                    <p>Name this quiz so you can find it in this study set.</p>
                    <label className="quiz-name-field">
                      Quiz name
                      <input
                        autoFocus
                        maxLength="160"
                        value={quizName}
                        onChange={event => setQuizName(event.target.value)}
                        placeholder="Enter quiz name"
                      />
                    </label>
                    <div className="quiz-settings-summary">
                      <strong>
                        {Object.values(quizCounts).reduce((sum, value) => sum + Number(value || 0), 0)} questions
                      </strong>
                      <span>
                        {quizSourceMode === 'flashcards'
                          ? `${quizSelectedCards.length} flashcards`
                          : 'Study material and selected flashcards'}
                      </span>
                    </div>
                  </>
                )}
                {quizBuilderError && (
                  <p className="quiz-builder-error" role="alert">
                    {quizBuilderError}
                  </p>
                )}
              </div>
            </div>
            <footer className="quiz-maker-footer">
              <button
                type="button"
                className="quiet-btn"
                onClick={() =>
                  quizBuilderStep === 1 ? setQuizBuilderOpen(false) : setQuizBuilderStep(step => step - 1)
                }
              >
                ← {quizBuilderStep === 1 ? 'Cancel' : 'Back'}
              </button>
              {quizBuilderStep < 4 ? (
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => {
                    setQuizBuilderError('');
                    const hasSource =
                      quizSelectedCards.length > 0 ||
                      (quizIncludeNotes &&
                        quizSourceMode === 'materials' &&
                        String(studySet.notes || '').trim().length >= 30);
                    if (quizBuilderStep === 2 && !hasSource)
                      setQuizBuilderError('Select notes or at least one flashcard.');
                    else setQuizBuilderStep(step => (quizBuilderStep === 2 && !hasSource ? step : step + 1));
                  }}
                >
                  Next →
                </button>
              ) : (
                <button type="button" className="primary-btn" disabled={quizBuilderBusy} onClick={createConfiguredQuiz}>
                  {quizBuilderBusy ? 'Creating quiz…' : 'Create quiz →'}
                </button>
              )}
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}
