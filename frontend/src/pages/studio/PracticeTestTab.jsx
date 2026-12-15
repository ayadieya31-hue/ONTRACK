import React from 'react';

/** "tests" tab of the study set studio. State and handlers live in StudySetStudio and arrive as props. */
export default function PracticeTestTab({
  setTab,
  setTestAnswers,
  setTestSubmitted,
  setTestTimeLeft,
  studySet,
  submitPracticeTest,
  testAnswers,
  testScore,
  testSubmitted,
  testTimeLeft
}) {
  return (
    <section className="studio-tab-view tests-view">
      {(studySet.practiceTest?.length || studySet.quiz?.length || 0) === 0 ? (
        <div className="quiz-results-card quiz-empty-state">
          <h2>No practice test questions yet</h2>
          <p className="results-sub">Create a quiz or add flashcards first to unlock a timed practice test.</p>
          <button type="button" className="primary-btn" onClick={() => setTab('quiz')}>
            Build Quiz Questions →
          </button>
        </div>
      ) : !testSubmitted ? (
        <div className="test-exam-shell">
          <div className="test-timer-banner">
            <span>⏱ Timed Exam Simulation</span>
            <strong>
              {Math.floor(testTimeLeft / 60)}:{(testTimeLeft % 60).toString().padStart(2, '0')} remaining
            </strong>
          </div>

          <div className="test-questions-stack">
            {(studySet.practiceTest?.length ? studySet.practiceTest : studySet.quiz || []).map((q, qIdx) => (
              <div key={qIdx} className="test-question-card">
                <h4>
                  {qIdx + 1}. {q.question}
                </h4>
                <div className="test-options-grid">
                  {q.options.map((opt, oIdx) => (
                    <label key={oIdx} className={`test-option-label ${testAnswers[qIdx] === oIdx ? 'selected' : ''}`}>
                      <input
                        type="radio"
                        name={`q_${qIdx}`}
                        checked={testAnswers[qIdx] === oIdx}
                        onChange={() => setTestAnswers(prev => ({ ...prev, [qIdx]: oIdx }))}
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="test-submit-bar">
            <button type="button" className="primary-btn" onClick={submitPracticeTest}>
              Submit Practice Test for Grading →
            </button>
          </div>
        </div>
      ) : (
        <div className="test-grade-report">
          <h2>Exam Score: {testScore}%</h2>
          <p>
            {testScore >= 85
              ? '🌟 Excellent work! You demonstrate strong mastery of this material.'
              : 'Keep reviewing your flashcards and take the test again to lock in your score.'}
          </p>
          <button
            type="button"
            className="primary-btn"
            onClick={() => {
              setTestSubmitted(false);
              setTestAnswers({});
              setTestTimeLeft(15 * 60);
            }}
          >
            Retake Practice Test
          </button>
        </div>
      )}
    </section>
  );
}
