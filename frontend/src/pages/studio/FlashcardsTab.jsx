import React from 'react';

/** "flashcards" tab of the study set studio. State and handlers live in StudySetStudio and arrive as props. */
export default function FlashcardsTab({
  cardIndex,
  cardsDeck,
  currentCard,
  handleRateCard,
  isFlipped,
  nextCard,
  prevCard,
  setCardIndex,
  setIsFlipped,
  shuffleDeck,
  speakText,
  toggleStarCard
}) {
  return (
    <section className="studio-tab-view flashcards-view">
      <div className="flashcards-stage">
        {/* 3D Flip Card Container */}
        <div
          className={`flashcard-3d-box ${isFlipped ? 'flipped' : ''}`}
          onClick={() => setIsFlipped(!isFlipped)}
          tabIndex={0}
          role="button"
          aria-label="Flip flashcard"
          onKeyDown={e => e.key === ' ' && setIsFlipped(!isFlipped)}
        >
          <div className="flashcard-face flashcard-front">
            <span className="card-side-tag">PROMPT · TAP TO REVEAL ANSWER</span>
            <div className="card-body-text">
              <p>{currentCard?.prompt}</p>
            </div>
            <div className="card-face-footer">
              <span>Click anywhere to flip</span>
              <button
                type="button"
                className="btn-card-audio"
                onClick={e => {
                  e.stopPropagation();
                  speakText(currentCard?.prompt);
                }}
                title="Pronounce text"
              >
                🔊
              </button>
            </div>
          </div>

          <div className="flashcard-face flashcard-back">
            <span className="card-side-tag answer">ANSWER · TAP TO FLIP BACK</span>
            <div className="card-body-text">
              <p>{currentCard?.answer}</p>
            </div>
            <div className="card-face-footer">
              <span>Click to flip back</span>
              <button
                type="button"
                className="btn-card-audio"
                onClick={e => {
                  e.stopPropagation();
                  speakText(currentCard?.answer);
                }}
                title="Pronounce text"
              >
                🔊
              </button>
            </div>
          </div>
        </div>

        {/* Spaced Repetition Rating Buttons */}
        <div className="leitner-rating-bar">
          <span className="leitner-prompt">How well did you know this?</span>
          <div className="leitner-buttons">
            <button type="button" className="rate-btn again" onClick={() => handleRateCard(0)}>
              Again <span>1m</span>
            </button>
            <button type="button" className="rate-btn hard" onClick={() => handleRateCard(1)}>
              Hard <span>10m</span>
            </button>
            <button type="button" className="rate-btn good" onClick={() => handleRateCard(2)}>
              Good <span>1d</span>
            </button>
            <button type="button" className="rate-btn easy" onClick={() => handleRateCard(3)}>
              Easy <span>4d</span>
            </button>
          </div>
        </div>

        {/* Card Controls & Navigation */}
        <div className="flashcard-controls-row">
          <button type="button" className="ctrl-btn" onClick={prevCard}>
            ← Previous
          </button>

          <div className="deck-progress-indicator">
            <span>
              Card {cardIndex + 1} of {cardsDeck.length}
            </span>
            <div className="deck-progress-bar">
              <div
                className="deck-progress-fill"
                style={{ width: `${((cardIndex + 1) / (cardsDeck.length || 1)) * 100}%` }}
              ></div>
            </div>
          </div>

          <button type="button" className="ctrl-btn" onClick={nextCard}>
            Next →
          </button>

          <button
            type="button"
            className={`ctrl-icon-btn ${currentCard?.starred ? 'starred' : ''}`}
            onClick={toggleStarCard}
            title="Star card for review"
          >
            ★
          </button>

          <button type="button" className="ctrl-icon-btn" onClick={shuffleDeck} title="Shuffle Deck">
            🔀
          </button>
        </div>
      </div>

      {/* Complete Card List Table */}
      <div className="cards-table-container">
        <div className="table-header-row">
          <h3>Cards in this Deck ({cardsDeck.length})</h3>
          <span>{cardsDeck.filter(c => c.mastered).length} mastered</span>
        </div>
        <div className="cards-list-grid">
          {cardsDeck.map((card, idx) => (
            <div
              key={idx}
              className={`card-list-item ${idx === cardIndex ? 'current' : ''} ${card.mastered ? 'mastered' : ''}`}
              onClick={() => {
                setCardIndex(idx);
                setIsFlipped(false);
              }}
            >
              <div className="item-num">#{idx + 1}</div>
              <div className="item-prompt">
                <strong>Prompt:</strong> {card.prompt}
              </div>
              <div className="item-answer">
                <strong>Answer:</strong> {card.answer}
              </div>
              {card.mastered && <span className="mastered-check">✓ Mastered</span>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
