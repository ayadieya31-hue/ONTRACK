import React from 'react';

/** "arcade" tab of the study set studio. State and handlers live in StudySetStudio and arrive as props. */
export default function ArcadeTab({
  arcadeActive,
  arcadeMoves,
  arcadeScore,
  arcadeTiles,
  arcadeTime,
  handleTileClick,
  matchedIds,
  selectedTile,
  startArcadeGame
}) {
  return (
    <section className="studio-tab-view arcade-view">
      <div className="arcade-game-header">
        <div>
          <h3>Tile Match Arcade</h3>
          <p>Match each prompt to its definition as quickly as possible!</p>
        </div>
        <div className="arcade-stats-hud">
          <span>⏱ {arcadeTime}s</span>
          <span>🏆 Score: {arcadeScore}</span>
          <span>Moves: {arcadeMoves}</span>
        </div>
      </div>

      {!arcadeActive && matchedIds.size === 0 ? (
        <div className="arcade-start-card">
          <span className="arcade-icon">🎮</span>
          <h3>Ready to test your speed?</h3>
          <p>12 tiles will be placed on the board. Clear all pairs to earn high-score points.</p>
          <button type="button" className="primary-btn" onClick={startArcadeGame}>
            Start Match Game ✦
          </button>
        </div>
      ) : (
        <div className="arcade-board-grid">
          {arcadeTiles.map(tile => {
            const isMatched = matchedIds.has(tile.id);
            const isSelected = selectedTile?.id === tile.id;
            return (
              <button
                key={tile.id}
                type="button"
                className={`arcade-tile ${isMatched ? 'matched' : ''} ${isSelected ? 'selected' : ''}`}
                disabled={isMatched}
                onClick={() => handleTileClick(tile)}
              >
                <span>{tile.text}</span>
              </button>
            );
          })}
        </div>
      )}

      {matchedIds.size > 0 && matchedIds.size === arcadeTiles.length && (
        <div className="arcade-win-banner">
          <h3>🎉 You cleared the board in {arcadeTime} seconds!</h3>
          <button type="button" className="primary-btn" onClick={startArcadeGame}>
            Play Again
          </button>
        </div>
      )}
    </section>
  );
}
