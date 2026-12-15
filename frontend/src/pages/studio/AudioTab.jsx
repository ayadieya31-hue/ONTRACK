import React from 'react';
import { hasPlan } from '../../utils/plans.js';

/** "audio" tab of the study set studio. State and handlers live in StudySetStudio and arrive as props. */
export default function AudioTab({
  isPlayingAudio,
  playbackSpeed,
  setPlaybackSpeed,
  studySet,
  toggleAudioPlayback,
  user
}) {
  return (
    <section className="studio-tab-view audio-view">
      <div className="audio-player-card">
        <div className="player-art-wrap">
          <span className="player-mic-icon">🎙</span>
          <div className={`waveform-visualizer ${isPlayingAudio ? 'animating' : ''}`}>
            <span></span>
            <span></span>
            <span></span>
            <span></span>
            <span></span>
            <span></span>
            <span></span>
            <span></span>
          </div>
        </div>

        <h3>{studySet.title} · Audio Recap</h3>
        <p className="player-sub">5-minute AI lecture podcast narrated using natural speech synthesis.</p>

        <div className="audio-controls-wrap">
          <div className="speed-selector">
            {[0.8, 1, 1.25, 1.5].map(speed => {
              const speedLocked = speed !== 1 && !hasPlan(user, 'premium');
              return (
                <button
                  key={speed}
                  type="button"
                  className={playbackSpeed === speed ? 'active' : ''}
                  onClick={() => {
                    if (speedLocked) {
                      window.dispatchEvent(
                        new CustomEvent('ontrack-open-upgrade', {
                          detail: {
                            reason: 'Custom playback speeds (0.8x, 1.25x, 1.5x) require OnTrack Premium.'
                          }
                        })
                      );
                      return;
                    }
                    setPlaybackSpeed(speed);
                  }}
                >
                  {speed}x{speedLocked ? ' · PRO' : ''}
                </button>
              );
            })}
          </div>

          <button type="button" className="btn-play-pause" onClick={toggleAudioPlayback}>
            {isPlayingAudio ? '⏸ Pause Recap' : '▶ Play Recap'}
          </button>
        </div>

        {/* Live Transcript Display */}
        <div className="transcript-box">
          <h4>Narration Transcript</h4>
          <p>{studySet.audioScript || 'No transcript generated yet.'}</p>
        </div>
      </div>
    </section>
  );
}
