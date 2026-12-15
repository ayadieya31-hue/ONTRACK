import React from 'react';
import { Link } from 'react-router-dom';

/** "calendar" tab of the study set studio. State and handlers live in StudySetStudio and arrive as props. */
export default function CalendarTab({ studySet }) {
  return (
    <section className="studio-tab-view calendar-tab-view">
      <div className="calendar-sync-banner not-synced">
        <div className="calendar-sync-status">
          <div className="calendar-sync-icon-wrap">📅</div>
          <div className="calendar-sync-text">
            <div className="calendar-sync-headline">
              <strong>{studySet.course} study schedule</strong>
              <span className="sync-pill">OnTrack calendar</span>
            </div>
            <p>
              Schedule sessions in OnTrack and export your events as an .ics file. Direct Google Calendar sync is not
              configured.
            </p>
          </div>
        </div>
        <div className="calendar-sync-actions">
          <a
            className="calendar-btn-sync"
            href={`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(studySet.title + ' Exam Prep')}&details=${encodeURIComponent('Course study session for ' + studySet.course)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            + Add to Google Calendar ↗
          </a>
          <Link to="/app/tools/calendar" className="calendar-btn-toggle">
            View Master Calendar
          </Link>
        </div>
      </div>
    </section>
  );
}
