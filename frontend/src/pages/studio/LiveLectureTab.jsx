import React from 'react';
import LiveLectureStudio from '../../components/LiveLectureStudio.jsx';

/** "live" tab of the study set studio. State and handlers live in StudySetStudio and arrive as props. */
export default function LiveLectureTab({ persistProgress, setNotice, setTab, studySet }) {
  return (
    <LiveLectureStudio
      studySet={studySet}
      onPatchStudySet={persistProgress}
      onNavigateTab={setTab}
      onNotice={msg => setNotice(msg)}
    />
  );
}
