import React from 'react';
import Icon from '../../components/Icon.jsx';

/** "video" tab of the study set studio. State and handlers live in StudySetStudio and arrive as props. */
export default function VideoTab({ navigate, studySet }) {
  return (
    <section className="studio-tab-view" aria-labelledby="studyset-explainer-heading">
      <div className="study-plan-recommendations">
        <div className="studyfetch-section-title">
          <h2 id="studyset-explainer-heading">
            <Icon name="play" size={20} /> Create an Explainer Video
          </h2>
        </div>
        <p>
          Turn this study set into a short visual lesson. OnTrack will use its notes and flashcards to keep the
          explanation focused on your material.
        </p>
        <button
          type="button"
          className="primary-btn"
          onClick={() =>
            navigate(`/app/tools/explainer-video?setId=${encodeURIComponent(studySet._id || studySet.id)}`)
          }
        >
          Create video from this set <Icon name="arrowRight" size={16} />
        </button>
      </div>
    </section>
  );
}
