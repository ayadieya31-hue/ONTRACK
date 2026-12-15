import React, { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import './upload-modal.css';

import { apiFetch } from '../api/client.js';
const DEFAULT_COURSE_SUGGESTIONS = [
  'Biology 101',
  'Organic Chemistry',
  'Cognitive Psychology',
  'Computer Science',
  'World History',
  'General Studies'
];

export default function UploadModal({ isOpen, onClose, onCreated, initialTab = 'upload' }) {
  const [activeTab, setActiveTab] = useState('upload'); // blank, upload, text, youtube, audio
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [course, setCourse] = useState('');
  const [courseOptions, setCourseOptions] = useState(DEFAULT_COURSE_SUGGESTIONS);
  const [text, setText] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [generatingProgress, setGeneratingProgress] = useState(0);

  // Audio Recording + Live Speech Recognition State
  const [recording, setRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState(null);
  const [audioTranscript, setAudioTranscript] = useState('');
  const [interimSpeech, setInterimSpeech] = useState('');
  const mediaRecorderRef = useRef(null);
  const recognitionRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearInterval(timerRef.current);
      try {
        recognitionRef.current?.stop();
      } catch {
        /* ignore */
      }
      streamRef.current?.getTracks().forEach(t => t.stop());
    },
    []
  );

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      apiFetch('/api/courses', { credentials: 'same-origin' })
        .then(r => (r.ok ? r.json() : []))
        .then(list => {
          if (!Array.isArray(list)) return;
          const merged = [
            ...new Set([...list.map(c => String(c.name || '').trim()).filter(Boolean), ...DEFAULT_COURSE_SUGGESTIONS])
          ];
          setCourseOptions(merged);
        })
        .catch(() => {});
    }
    if (!isOpen) {
      setTitle('');
      setDescription('');
      setCourse('');
      setText('');
      setYoutubeUrl('');
      setFile(null);
      setError('');
      setBusy(false);
      setGeneratingProgress(0);
      stopRecording();
      setRecordedBlob(null);
      setRecordingTime(0);
      setAudioTranscript('');
      setInterimSpeech('');
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  async function startRecording() {
    setError('');
    setRecordedBlob(null);
    setInterimSpeech('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      const chunks = [];

      mediaRecorder.ondataavailable = e => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const mimeType = mediaRecorder.mimeType || 'audio/webm';
        const blob = new Blob(chunks, { type: mimeType });
        setRecordedBlob(blob);
        stream.getTracks().forEach(t => t.stop());
      };

      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRec) {
        try {
          const rec = new SpeechRec();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = navigator.language || 'en-US';
          rec.onresult = event => {
            let finalChunk = '';
            let interimChunk = '';
            for (let i = event.resultIndex; i < event.results.length; i += 1) {
              const part = event.results[i][0]?.transcript || '';
              if (event.results[i].isFinal) finalChunk += `${part} `;
              else interimChunk += part;
            }
            if (finalChunk.trim()) {
              setAudioTranscript(prev => `${prev ? `${prev.trim()} ` : ''}${finalChunk.trim()}`);
            }
            setInterimSpeech(interimChunk);
          };
          rec.onerror = () => {
            /* audio blob still captured */
          };
          rec.start();
          recognitionRef.current = rec;
        } catch {
          recognitionRef.current = null;
        }
      }

      mediaRecorder.start();
      setRecording(true);
      setRecordingTime(0);

      timerRef.current = setInterval(() => {
        setRecordingTime(t => t + 1);
      }, 1000);
    } catch {
      setError(
        'Microphone access was denied or is unavailable. You can still type or paste a lecture transcript below.'
      );
    }
  }

  function stopRecording() {
    try {
      recognitionRef.current?.stop();
    } catch {
      /* ignore */
    }
    recognitionRef.current = null;
    setInterimSpeech('');
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
    if (timerRef.current) clearInterval(timerRef.current);
  }

  async function handleCreate(e) {
    e.preventDefault();
    setError('');

    const finalCourse = course.trim() || 'General';
    let finalTitle = title.trim();
    let content = '';
    const source = activeTab;

    if (activeTab === 'blank') {
      if (!finalTitle) {
        setError('Please enter a name for the study set.');
        return;
      }
      setBusy(true);
      try {
        const response = await apiFetch('/api/study-sets', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: finalTitle, course: finalCourse, description })
        });
        const data = await response.json();
        if (!response.ok) {
          if (response.status === 403 && data.code === 'PLAN_REQUIRED') {
            onClose();
            window.dispatchEvent(new CustomEvent('ontrack-open-upgrade', { detail: { reason: data.error } }));
          }
          throw new Error(data.error || 'Could not create this study set.');
        }
        onCreated(data);
        onClose();
      } catch (err) {
        setError(err.message || 'Could not create this study set.');
        setBusy(false);
      }
      return;
    }

    if (activeTab === 'upload') {
      if (!file) {
        setError('Please select a document or slide file.');
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        setError('Choose a file smaller than 8 MB.');
        return;
      }
      if (!finalTitle) finalTitle = file.name.replace(/\.[^/.]+$/, '');
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = '';
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      content = `data:${file.type || 'application/octet-stream'};base64,${btoa(binary)}`;
    } else if (activeTab === 'text') {
      if (!text.trim()) {
        setError('Please paste your lecture notes or text.');
        return;
      }
      if (!finalTitle) finalTitle = 'Lecture Notes: ' + text.trim().slice(0, 30);
      content = text;
    } else if (activeTab === 'youtube') {
      const rawUrl = youtubeUrl.trim();
      if (!rawUrl || !/(youtube\.com|youtu\.be)/i.test(rawUrl)) {
        setError('Please enter a valid YouTube video URL (youtube.com or youtu.be).');
        return;
      }
      content = rawUrl;
    } else if (activeTab === 'audio') {
      if (recording) {
        setError('Stop the recording before creating your study set.');
        return;
      }
      const cleanTranscript = audioTranscript.trim();
      if ((!recordedBlob || recordingTime < 2) && cleanTranscript.length < 25) {
        setError('Record at least a few seconds of audio or enter a brief spoken transcript.');
        return;
      }
      if (recordedBlob && recordedBlob.size > 8 * 1024 * 1024) {
        setError('This recording is larger than 8 MB. Record a shorter snippet and try again.');
        return;
      }
      if (!finalTitle) finalTitle = `Lecture Recording ${new Date().toLocaleDateString()}`;
      if (recordedBlob) {
        const bytes = new Uint8Array(await recordedBlob.arrayBuffer());
        let binary = '';
        for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        content = `data:${recordedBlob.type || 'audio/webm'};base64,${btoa(binary)}`;
      }
    }

    setBusy(true);
    setGeneratingProgress(35);

    try {
      const res = await apiFetch('/api/study-sets/generate', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: finalTitle,
          course: finalCourse,
          content,
          transcript: activeTab === 'audio' ? audioTranscript.trim() : undefined,
          filename: file?.name || finalTitle,
          source
        })
      });

      const data = await res.json();
      setGeneratingProgress(100);

      if (!res.ok) {
        if (res.status === 403 && data.code === 'PLAN_REQUIRED') {
          onClose();
          window.dispatchEvent(new CustomEvent('ontrack-open-upgrade', { detail: { reason: data.error } }));
        }
        throw new Error(data.error || 'Failed to create study set.');
      }

      setTimeout(() => {
        onCreated(data);
        onClose();
      }, 350);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const formatTimer = sec => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="upload-modal-backdrop" onClick={onClose}>
      <div className="upload-modal-content" onClick={e => e.stopPropagation()}>
        <header className="upload-modal-header">
          <div className="upload-header-left">
            <span className="sparky-badge">
              <Icon name="plus" size={20} />
            </span>
            <h2>Create Study Set</h2>
          </div>
          <button type="button" className="upload-modal-close" onClick={onClose} aria-label="Close modal">
            <Icon name="close" size={18} />
          </button>
        </header>

        <div className="upload-tabs-bar">
          <button
            type="button"
            className={`upload-tab-btn ${activeTab === 'blank' ? 'active' : ''}`}
            onClick={() => setActiveTab('blank')}
          >
            <Icon name="plus" size={15} /> Blank Set
          </button>
          <button
            type="button"
            className={`upload-tab-btn ${activeTab === 'upload' ? 'active' : ''}`}
            onClick={() => setActiveTab('upload')}
          >
            <Icon name="folder" size={15} /> Upload Files
          </button>
          <button
            type="button"
            className={`upload-tab-btn ${activeTab === 'text' ? 'active' : ''}`}
            onClick={() => setActiveTab('text')}
          >
            <Icon name="edit" size={15} /> Paste Notes
          </button>
          <button
            type="button"
            className={`upload-tab-btn ${activeTab === 'youtube' ? 'active' : ''}`}
            onClick={() => setActiveTab('youtube')}
          >
            <Icon name="videoFrame" size={15} /> YouTube URL
          </button>
          <button
            type="button"
            className={`upload-tab-btn ${activeTab === 'audio' ? 'active' : ''}`}
            onClick={() => setActiveTab('audio')}
          >
            <Icon name="microphone" size={15} /> Record Audio
          </button>
        </div>

        <form onSubmit={handleCreate} className="upload-form">
          <div className="upload-meta-row">
            <label className="input-group">
              <span>
                {activeTab === 'blank'
                  ? 'Study Set Name *'
                  : activeTab === 'youtube'
                    ? 'Study Set Title (Optional)'
                    : 'Study Set Title'}
              </span>
              <input
                type="text"
                placeholder={
                  activeTab === 'blank'
                    ? 'e.g. Biology Chapter 5'
                    : activeTab === 'youtube'
                      ? 'Auto-filled from video or custom title'
                      : 'e.g. Molecular Genetics & Transcription'
                }
                value={title}
                onChange={e => setTitle(e.target.value)}
                maxLength={120}
                required={activeTab === 'blank'}
              />
            </label>

            <label className="input-group">
              <span>Class / Course</span>
              <input
                type="text"
                list="ontrack-course-suggestions"
                value={course}
                onChange={e => setCourse(e.target.value)}
                placeholder="Type any course name…"
                maxLength={80}
              />
              <datalist id="ontrack-course-suggestions">
                {courseOptions.map(opt => (
                  <option key={opt} value={opt} />
                ))}
              </datalist>
            </label>
          </div>

          {activeTab === 'blank' && (
            <div className="text-area-wrap blank-set-description">
              <label>
                Description <span>(Optional)</span>
              </label>
              <textarea
                rows={3}
                maxLength={500}
                placeholder="What are you studying in this set?"
                value={description}
                onChange={event => setDescription(event.target.value)}
              />
            </div>
          )}

          {activeTab === 'blank' && (
            <div className="blank-set-empty-state">
              <span>
                <Icon name="bookOpen" size={22} />
              </span>
              <strong>Your study set is ready to fill</strong>
              <p>Add study materials, notes, and flashcards whenever you’re ready.</p>
            </div>
          )}

          {activeTab === 'upload' && (
            <div className="dropzone-area">
              <input
                type="file"
                id="file-input"
                className="dropzone-input"
                accept=".pdf,.pptx,.docx,.txt,.md,.csv"
                onChange={e => setFile(e.target.files[0])}
              />
              <label htmlFor="file-input" className="dropzone-label">
                <span className="dropzone-icon">
                  <Icon name="fileText" size={28} />
                </span>
                <strong>{file ? file.name : 'Choose a class file or drag & drop'}</strong>
                <p>Supports PDF, DOCX, PPTX, Markdown, CSV, or text up to 8 MB</p>
                {file && <span className="file-ready-pill">File Ready ({(file.size / 1024).toFixed(1)} KB)</span>}
              </label>
            </div>
          )}

          {activeTab === 'text' && (
            <div className="text-area-wrap">
              <label>Paste Lecture Notes or Text</label>
              <textarea
                rows={7}
                placeholder="Paste class notes, readings, or lecture transcripts here..."
                value={text}
                onChange={e => setText(e.target.value)}
              />
            </div>
          )}

          {activeTab === 'youtube' && (
            <div className="youtube-input-wrap">
              <label>YouTube Video URL</label>
              <input
                type="url"
                placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                value={youtubeUrl}
                onChange={e => setYoutubeUrl(e.target.value)}
              />
              <p className="field-hint">
                OnTrack automatically extracts captions, chapters, and lesson key points from CrashCourse, Khan Academy,
                MIT OpenCourseWare, or any public YouTube lecture.
              </p>
            </div>
          )}

          {activeTab === 'audio' && (
            <div className="audio-record-wrap">
              <div className={`record-status-circle ${recording ? 'pulsing' : ''}`}>
                <Icon name="microphone" size={24} />
              </div>
              <h3>
                {recording ? 'Recording Lecture...' : recordedBlob ? 'Recording Complete' : 'Record Lecture Audio'}
              </h3>
              <p className="record-timer">{formatTimer(recordingTime)}</p>

              <div className="record-actions">
                {!recording ? (
                  <button type="button" className="btn-record-start" onClick={startRecording}>
                    <Icon name="microphone" size={14} /> {recordedBlob ? 'Record Again' : 'Start Recording'}
                  </button>
                ) : (
                  <button type="button" className="btn-record-stop" onClick={stopRecording}>
                    <Icon name="pause" size={14} /> Stop &amp; Save
                  </button>
                )}
              </div>

              <div className="audio-transcript-box">
                <label htmlFor="audio-live-transcript">
                  Live Speech Transcript {recording && <em>(listening…)</em>}
                </label>
                <textarea
                  id="audio-live-transcript"
                  rows={4}
                  placeholder="Spoken words appear here in real time while recording, or you can type/edit key lecture notes before creating your set."
                  value={
                    interimSpeech ? `${audioTranscript ? `${audioTranscript} ` : ''}${interimSpeech}` : audioTranscript
                  }
                  onChange={e => {
                    setInterimSpeech('');
                    setAudioTranscript(e.target.value);
                  }}
                />
              </div>
            </div>
          )}

          {error && <div className="upload-error-box">{error}</div>}

          {busy && (
            <div className="generating-box">
              <div className="generating-header">
                <span>Generating structured study notes, flashcards, and practice quiz…</span>
                <span>{generatingProgress}%</span>
              </div>
              <div className="generating-bar">
                <div className="generating-fill" style={{ width: `${generatingProgress}%` }}></div>
              </div>
              <div className="generating-steps">
                <span className={generatingProgress >= 35 ? 'done' : ''}>Extracting source content</span>
                <span className={generatingProgress >= 65 ? 'done' : ''}>Building cards &amp; notes</span>
                <span className={generatingProgress >= 90 ? 'done' : ''}>Saving study set</span>
              </div>
            </div>
          )}

          <footer className="upload-modal-footer">
            <button type="button" className="btn-cancel" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="btn-generate-set" disabled={busy}>
              {busy ? 'Creating Set…' : 'Create Study Set'}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
