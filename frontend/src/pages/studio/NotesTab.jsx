import React from 'react';
import NotesWorkspace from '../../components/NotesWorkspace.jsx';

/** "notes" tab of the study set studio. State and handlers live in StudySetStudio and arrive as props. */
export default function NotesTab({ persistProgress, setNotice, studySet }) {
  return <NotesWorkspace studySet={studySet} onPatchStudySet={persistProgress} onNotice={msg => setNotice(msg)} />;
}
