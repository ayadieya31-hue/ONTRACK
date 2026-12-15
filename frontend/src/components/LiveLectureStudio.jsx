import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import Icon from './Icon.jsx';
import '../styles/live-lecture.css';

import { apiFetch } from '../api/client.js';
import { useLatest } from '../utils/useLatest.js';
const HIGHLIGHT_COLORS = [
  { name: 'Yellow', hex: '#fef08a' },
  { name: 'Lavender', hex: '#e9d5ff' },
  { name: 'Mint', hex: '#bbf7d0' },
  { name: 'Peach', hex: '#fed7aa' }
];

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function LiveLectureStudio({ studySet, onPatchStudySet, onNavigateTab, onNotice }) {
  const { user } = useAuth();
  const { language, t } = useI18n();
  const navigate = useNavigate();

  const existingLectures = useMemo(
    () => (Array.isArray(studySet?.liveLectures) ? studySet.liveLectures : []),
    [studySet?.liveLectures]
  );

  const [lectureId, setLectureId] = useState(() => existingLectures[0]?.id || `lec-${Date.now()}`);
  const [title, setTitle] = useState(() => existingLectures[0]?.title || 'Untitled Lecture');
  const [subView, setSubView] = useState('notes'); // 'notes' | 'enhanced' | 'material' | 'audio'
  const [notesHtml, setNotesHtml] = useState(() => existingLectures[0]?.notes || '');
  const [enhancedHtml, setEnhancedHtml] = useState(() => existingLectures[0]?.enhancedNotes || '');
  const [segments, setSegments] = useState(() => existingLectures[0]?.transcriptSegments || []);
  const [savedAudioUrl, setSavedAudioUrl] = useState(() => existingLectures[0]?.audioDataUrl || '');

  const [transcriptOpen, setTranscriptOpen] = useState(true);
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(() => existingLectures[0]?.durationSeconds || 0);
  const [interimText, setInterimText] = useState('');
  const [manualLine, setManualLine] = useState('');
  const [micQuality, setMicQuality] = useState('Great');
  const [statusError, setStatusError] = useState('');
  const [busyAi, setBusyAi] = useState(false);
  const [turnIntoOpen, setTurnIntoOpen] = useState(false);
  const [lecturePickerOpen, setLecturePickerOpen] = useState(false);
  const [highlightMenuOpen, setHighlightMenuOpen] = useState(false);
  const [fontSize, setFontSize] = useState('14');
  const [fontFamily, setFontFamily] = useState('Inter');
  const [expandedEditor, setExpandedEditor] = useState(false);

  const editorRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const recognitionRef = useRef(null);
  const audioChunksRef = useRef([]);
  const timerRef = useRef(null);
  const analyserRafRef = useRef(null);
  const pausedRef = useRef(false);
  const elapsedRef = useRef(0);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  useEffect(() => {
    elapsedRef.current = elapsed;
  }, [elapsed]);

  // Load selected lecture cleanly into DOM editor when switching lectures
  // (only on lecture/view switch, not on every keystroke, so the latest notes are read from a ref).
  const notesHtmlRef = useLatest(notesHtml);
  useEffect(() => {
    if (editorRef.current && subView === 'notes') {
      if (editorRef.current.innerHTML !== notesHtmlRef.current) {
        editorRef.current.innerHTML = notesHtmlRef.current || '';
      }
    }
  }, [lectureId, subView, notesHtmlRef]);

  // Cleanup recording resources on unmount
  useEffect(
    () => () => {
      stopRecordingHardware();
    },
    []
  );

  function selectLecture(lec) {
    setLectureId(lec.id);
    setTitle(lec.title || 'Untitled Lecture');
    setNotesHtml(lec.notes || '');
    setEnhancedHtml(lec.enhancedNotes || '');
    setSegments(Array.isArray(lec.transcriptSegments) ? lec.transcriptSegments : []);
    setSavedAudioUrl(lec.audioDataUrl || '');
    setElapsed(lec.durationSeconds || 0);
    setLecturePickerOpen(false);
    setSubView('notes');
    if (editorRef.current) editorRef.current.innerHTML = lec.notes || '';
  }

  function createNewLecture() {
    const newId = `lec-${Date.now()}`;
    setLectureId(newId);
    setTitle(`Lecture ${existingLectures.length + 1}`);
    setNotesHtml('');
    setEnhancedHtml('');
    setSegments([]);
    setSavedAudioUrl('');
    setElapsed(0);
    setLecturePickerOpen(false);
    setSubView('notes');
    if (editorRef.current) editorRef.current.innerHTML = '';
  }

  async function persistCurrentLecture(overrides = {}) {
    const currentNotes = editorRef.current && subView === 'notes' ? editorRef.current.innerHTML : notesHtml;
    const nextSegments = overrides.transcriptSegments ?? segments;
    const nextAudio = overrides.audioDataUrl ?? savedAudioUrl;
    const nextEnhanced = overrides.enhancedNotes ?? enhancedHtml;
    const nextTitle = (overrides.title ?? title).trim() || 'Untitled Lecture';
    const nextDuration = overrides.durationSeconds ?? elapsed;

    const fullTranscript = nextSegments
      .map(s => s.text)
      .join(' ')
      .trim();
    const record = {
      id: lectureId,
      title: nextTitle,
      notes: currentNotes,
      enhancedNotes: nextEnhanced,
      transcript: fullTranscript,
      transcriptSegments: nextSegments,
      audioDataUrl: nextAudio,
      durationSeconds: nextDuration,
      updatedAt: new Date().toISOString()
    };

    const rest = existingLectures.filter(item => item.id !== lectureId);
    const updatedList = [record, ...rest].slice(0, 30);
    await onPatchStudySet({ liveLectures: updatedList });
  }

  function stopRecordingHardware() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (analyserRafRef.current) {
      cancelAnimationFrame(analyserRafRef.current);
      analyserRafRef.current = null;
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      /* ignore */
    }
    recognitionRef.current = null;
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } catch {
      /* ignore */
    }
    mediaRecorderRef.current = null;
    try {
      streamRef.current?.getTracks().forEach(track => track.stop());
    } catch {
      /* ignore */
    }
    streamRef.current = null;
  }

  async function startLiveCapture() {
    setStatusError('');
    setTranscriptOpen(true);
    setPaused(false);
    audioChunksRef.current = [];

    // Start live speech recognition immediately if browser supports it
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang =
          language === 'Français'
            ? 'fr-FR'
            : language === 'العربية'
              ? 'ar-TN'
              : language === 'Español'
                ? 'es-ES'
                : language === 'Deutsch'
                  ? 'de-DE'
                  : 'en-US';
        rec.onresult = event => {
          if (pausedRef.current) return;
          let interim = '';
          const committed = [];
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const text = event.results[i][0]?.transcript?.trim() || '';
            if (!text) continue;
            if (event.results[i].isFinal) {
              committed.push({
                timeLabel: fmtTime(elapsedRef.current),
                seconds: elapsedRef.current,
                text
              });
            } else {
              interim += `${interim ? ' ' : ''}${text}`;
            }
          }
          setInterimText(interim);
          if (committed.length) {
            setSegments(prev => [...prev, ...committed]);
          }
        };
        rec.onerror = () => {
          /* continue timer + audio recorder gracefully */
        };
        rec.start();
        recognitionRef.current = rec;
      } catch {
        /* ignore if speech API blocked */
      }
    }

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          'Microphone capture is not available in this browser — you can still type or paste transcript notes live.'
        );
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Monitor real microphone level
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const tickLevel = () => {
          analyser.getByteFrequencyData(data);
          const avg = data.reduce((s, v) => s + v, 0) / data.length;
          setMicQuality(avg > 22 ? 'Great' : avg > 6 ? 'Good' : 'Quiet');
          analyserRafRef.current = requestAnimationFrame(tickLevel);
        };
        tickLevel();
      } catch {
        /* optional meter */
      }

      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = e => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        if (!audioChunksRef.current.length) return;
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size <= 3_000_000) {
          const reader = new FileReader();
          reader.onloadend = async () => {
            const dataUrl = typeof reader.result === 'string' ? reader.result : '';
            setSavedAudioUrl(dataUrl);
            await persistCurrentLecture({ audioDataUrl: dataUrl });
            onNotice?.('Live lecture audio & transcript saved.');
          };
          reader.readAsDataURL(blob);
        } else {
          await persistCurrentLecture();
          onNotice?.('Live lecture transcript & notes saved.');
        }
      };
      recorder.start(1000);
      mediaRecorderRef.current = recorder;
    } catch (err) {
      setStatusError(
        err.message || 'Microphone access unavailable — recording timer & live transcript input remain active.'
      );
    }

    setRecording(true);
    timerRef.current = setInterval(() => {
      if (!pausedRef.current) setElapsed(sec => sec + 1);
    }, 1000);
  }

  async function stopAndSaveCapture() {
    const hasRecorder = Boolean(mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive');
    stopRecordingHardware();
    setRecording(false);
    setPaused(false);
    setInterimText('');
    if (!hasRecorder) {
      await persistCurrentLecture();
      onNotice?.('Live lecture notes saved.');
    }
  }

  function addManualSegment(e) {
    e.preventDefault();
    const clean = manualLine.trim();
    if (!clean) return;
    const nextSeg = { timeLabel: fmtTime(elapsed), seconds: elapsed, text: clean };
    const updated = [...segments, nextSeg];
    setSegments(updated);
    setManualLine('');
    persistCurrentLecture({ transcriptSegments: updated });
  }

  function applyCommand(cmd, val = null) {
    if (subView !== 'notes') setSubView('notes');
    editorRef.current?.focus();
    document.execCommand(cmd, false, val);
    if (editorRef.current) setNotesHtml(editorRef.current.innerHTML);
  }

  async function handleEnhanceNotes() {
    setBusyAi(true);
    setStatusError('');
    try {
      const id = studySet._id || studySet.id;
      const currentNotes = editorRef.current && subView === 'notes' ? editorRef.current.innerHTML : notesHtml;
      const transcriptText = segments
        .map(s => s.text)
        .join(' ')
        .trim();
      const res = await apiFetch(`/api/study-sets/${id}/live-lectures/enhance`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          notes: currentNotes,
          transcript: transcriptText,
          audioDataUrl: savedAudioUrl
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not enhance lecture notes.');
      setEnhancedHtml(data.enhancedNotes);
      setSubView('enhanced');
      await persistCurrentLecture({ enhancedNotes: data.enhancedNotes });
      onNotice?.('Enhanced AI lecture notes generated cleanly.');
    } catch (err) {
      setStatusError(err.message);
    } finally {
      setBusyAi(false);
    }
  }

  async function handleTurnInto(target) {
    setTurnIntoOpen(false);
    if (target === 'video') {
      await persistCurrentLecture();
      navigate(`/app/tools/explainer-video?setId=${encodeURIComponent(studySet._id || studySet.id)}`);
      return;
    }
    setBusyAi(true);
    setStatusError('');
    try {
      const id = studySet._id || studySet.id;
      const currentNotes = editorRef.current && subView === 'notes' ? editorRef.current.innerHTML : notesHtml;
      const transcriptText = segments
        .map(s => s.text)
        .join(' ')
        .trim();
      const res = await apiFetch(`/api/study-sets/${id}/live-lectures/turn-into`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target,
          title,
          notes: currentNotes,
          enhancedNotes: enhancedHtml,
          transcript: transcriptText
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not convert lecture content.');
      if (data.studySet)
        await onPatchStudySet({ cards: data.studySet.cards, quiz: data.studySet.quiz, notes: data.studySet.notes });
      onNotice?.(data.message || 'Lecture converted successfully.');
      if (target === 'flashcards') onNavigateTab?.('flashcards');
      else if (target === 'quiz') onNavigateTab?.('quiz');
      else if (target === 'notes') onNavigateTab?.('notes');
    } catch (err) {
      setStatusError(err.message);
    } finally {
      setBusyAi(false);
    }
  }

  return (
    <section
      className={`live-studio-shell ${transcriptOpen ? 'transcript-open' : ''} ${expandedEditor ? 'is-expanded' : ''}`}
    >
      {/* Top Subheader Toolbar (Breadcrumb + Turn Into + Transcript toggle) */}
      <div className="live-studio-subhead">
        <div className="live-breadcrumb">
          <span className="live-crumb-set">{studySet.title}</span>
          <span className="live-crumb-sep">›</span>
          <div className="live-picker-wrap">
            <button type="button" className="live-title-btn" onClick={() => setLecturePickerOpen(v => !v)}>
              <Icon name="microphone" size={14} />
              <strong>{title}</strong>
              <span>⌄</span>
            </button>
            {lecturePickerOpen && (
              <div className="live-dropdown-menu" role="menu">
                <div className="live-dropdown-rename">
                  <input
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    onBlur={() => persistCurrentLecture()}
                    placeholder="Lecture title…"
                  />
                </div>
                {existingLectures.map(lec => (
                  <button
                    key={lec.id}
                    type="button"
                    className={lec.id === lectureId ? 'active' : ''}
                    onClick={() => selectLecture(lec)}
                  >
                    <span>{lec.title}</span>
                    <small>{fmtTime(lec.durationSeconds || 0)}</small>
                  </button>
                ))}
                <button type="button" className="is-new" onClick={createNewLecture}>
                  + New Live Lecture
                </button>
              </div>
            )}
          </div>

          <div className="live-turninto-wrap">
            <button
              type="button"
              className="live-turninto-btn"
              disabled={busyAi}
              onClick={() => setTurnIntoOpen(v => !v)}
            >
              <Icon name="refresh" size={13} /> {busyAi ? 'Working…' : t('live.turnInto')}
            </button>
            {turnIntoOpen && (
              <div className="live-dropdown-menu" role="menu">
                <button type="button" onClick={() => handleTurnInto('flashcards')}>
                  <Icon name="cards" size={14} /> Flashcards
                </button>
                <button type="button" onClick={() => handleTurnInto('quiz')}>
                  <Icon name="quizCircle" size={14} /> QuizFetch Quiz
                </button>
                <button type="button" onClick={() => handleTurnInto('notes')}>
                  <Icon name="fileText" size={14} /> Study Set Notes AI
                </button>
                <button type="button" onClick={() => handleTurnInto('video')}>
                  <Icon name="videoFrame" size={14} /> Explainer Video
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="live-subhead-right">
          {user?.specialty && (
            <span className="live-profile-pill" title="AI personalizes lecture notes & quizzes to this field">
              {user.studyLevel ? `${user.studyLevel} · ` : ''}
              {user.specialty}
            </span>
          )}
          <button type="button" className="live-transcript-toggle" onClick={() => setTranscriptOpen(v => !v)}>
            <Icon name="audio" size={14} /> {t('live.transcript')}
          </button>
        </div>
      </div>

      {statusError && (
        <div className="live-inline-alert" role="status">
          <span>{statusError}</span>
          <button type="button" onClick={() => setStatusError('')}>
            ×
          </button>
        </div>
      )}

      {/* Split Workspace: Notes Canvas (Left) + Transcript Drawer (Right) */}
      <div className="live-workspace-body">
        <div className="live-editor-column">
          {/* Word-like Floating Formatting Ribbon */}
          <div className="live-ribbon" role="toolbar" aria-label="Lecture note formatting">
            <select
              aria-label="Font family"
              value={fontFamily}
              onChange={e => {
                setFontFamily(e.target.value);
                applyCommand('fontName', e.target.value);
              }}
            >
              <option value="Inter">Inter</option>
              <option value="Georgia">Bitter Serif</option>
              <option value="monospace">Monospace</option>
            </select>
            <select
              aria-label="Font size"
              value={fontSize}
              onChange={e => {
                setFontSize(e.target.value);
                applyCommand('fontSize', e.target.value === '18' ? '5' : e.target.value === '14' ? '3' : '2');
              }}
            >
              <option value="11">11</option>
              <option value="14">14</option>
              <option value="18">18</option>
            </select>
            <span className="ribbon-sep" />
            <button
              type="button"
              onMouseDown={e => {
                e.preventDefault();
                applyCommand('bold');
              }}
              title="Bold"
            >
              <b>B</b>
            </button>
            <button
              type="button"
              onMouseDown={e => {
                e.preventDefault();
                applyCommand('italic');
              }}
              title="Italic"
            >
              <i>I</i>
            </button>
            <button
              type="button"
              onMouseDown={e => {
                e.preventDefault();
                applyCommand('underline');
              }}
              title="Underline"
            >
              <u>U</u>
            </button>
            <button
              type="button"
              onMouseDown={e => {
                e.preventDefault();
                applyCommand('strikeThrough');
              }}
              title="Strikethrough"
            >
              <s>S</s>
            </button>
            <div className="ribbon-hl-wrap">
              <button
                type="button"
                onMouseDown={e => {
                  e.preventDefault();
                  setHighlightMenuOpen(v => !v);
                }}
                title="Highlight text"
              >
                <Icon name="highlight" size={14} />
              </button>
              {highlightMenuOpen && (
                <div className="ribbon-hl-pop">
                  {HIGHLIGHT_COLORS.map(c => (
                    <button
                      key={c.name}
                      type="button"
                      style={{ backgroundColor: c.hex }}
                      title={c.name}
                      onMouseDown={e => {
                        e.preventDefault();
                        applyCommand('hiliteColor', c.hex);
                        setHighlightMenuOpen(false);
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
            <span className="ribbon-sep" />
            <button
              type="button"
              onMouseDown={e => {
                e.preventDefault();
                applyCommand('justifyLeft');
              }}
              title="Align left"
            >
              ≡
            </button>
            <button
              type="button"
              onMouseDown={e => {
                e.preventDefault();
                applyCommand('justifyCenter');
              }}
              title="Align center"
            >
              ≣
            </button>
            <button
              type="button"
              onMouseDown={e => {
                e.preventDefault();
                applyCommand('insertUnorderedList');
              }}
              title="Bullet list"
            >
              •≡
            </button>
            <button
              type="button"
              onMouseDown={e => {
                e.preventDefault();
                applyCommand('insertOrderedList');
              }}
              title="Numbered list"
            >
              1≡
            </button>
            <span className="ribbon-sep" />
            <button
              type="button"
              onMouseDown={e => {
                e.preventDefault();
                applyCommand('undo');
              }}
              title="Undo"
            >
              ↶
            </button>
            <button
              type="button"
              onMouseDown={e => {
                e.preventDefault();
                applyCommand('redo');
              }}
              title="Redo"
            >
              ↷
            </button>
            <button
              type="button"
              onClick={() => persistCurrentLecture().then(() => onNotice?.('Lecture saved!'))}
              title="Save lecture"
            >
              <Icon name="check" size={14} />
            </button>
            <button type="button" onClick={() => setExpandedEditor(v => !v)} title="Toggle focus width">
              <Icon name="arrowUpRight" size={14} />
            </button>
          </div>

          {/* Center Viewport */}
          <div className="live-stage-scroll">
            {subView === 'notes' && (
              <div
                ref={editorRef}
                className="live-rich-editor"
                contentEditable
                suppressContentEditableWarning
                data-placeholder={t('live.notesPlaceholder')}
                onInput={e => setNotesHtml(e.currentTarget.innerHTML)}
                onBlur={() => persistCurrentLecture()}
              />
            )}

            {subView === 'enhanced' && (
              <div className="live-enhanced-pane">
                <div className="live-enhanced-head">
                  <div>
                    <strong>{t('live.enhancedNotes')}</strong>
                    <small>Combines your notes + live speech transcript into structured exam takeaways</small>
                  </div>
                  <button type="button" className="live-enhance-action" disabled={busyAi} onClick={handleEnhanceNotes}>
                    <Icon name="sparkles" size={14} /> {busyAi ? 'Generating…' : t('live.enhanceBtn')}
                  </button>
                </div>
                {enhancedHtml ? (
                  <div className="live-enhanced-html" dangerouslySetInnerHTML={{ __html: enhancedHtml }} />
                ) : (
                  <div className="live-empty-box">
                    <Icon name="sparkles" size={28} />
                    <p>
                      Click “{t('live.enhanceBtn')}” to turn your raw lecture transcript and notes into clean structured
                      outlines.
                    </p>
                  </div>
                )}
              </div>
            )}

            {subView === 'material' && (
              <div className="live-material-pane">
                <h3>{studySet.title} · Source Reference</h3>
                {studySet.notes ? (
                  <div className="live-material-html" dangerouslySetInnerHTML={{ __html: studySet.notes }} />
                ) : (
                  <p className="live-empty-copy">
                    {studySet.description ||
                      'Your study set notes and uploaded lecture files appear here for reference.'}
                  </p>
                )}
              </div>
            )}

            {subView === 'audio' && (
              <div className="live-audio-pane">
                <h3>Saved Lecture Recordings</h3>
                <div className="live-audio-list">
                  {[
                    {
                      id: lectureId,
                      title,
                      durationSeconds: elapsed,
                      audioDataUrl: savedAudioUrl,
                      transcriptSegments: segments
                    },
                    ...existingLectures.filter(l => l.id !== lectureId)
                  ].map(lec => (
                    <article className="live-audio-card" key={lec.id}>
                      <div className="live-audio-card-head">
                        <strong>{lec.title || 'Untitled Lecture'}</strong>
                        <span>
                          {fmtTime(lec.durationSeconds || 0)} · {lec.transcriptSegments?.length || 0} transcript lines
                        </span>
                      </div>
                      {lec.audioDataUrl ? (
                        <audio controls src={lec.audioDataUrl} />
                      ) : (
                        <p className="live-audio-note">
                          Transcript saved (
                          {(lec.transcriptSegments || [])
                            .map(s => s.text)
                            .join(' ')
                            .slice(0, 120) || 'No audio recorded yet'}
                          ).
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Floating Bottom Mode Bar + Circular Dark Mic Toggle */}
          <div className="live-bottom-bar-wrap">
            <div className="live-mode-pillbar" role="tablist">
              <button type="button" className={subView === 'notes' ? 'active' : ''} onClick={() => setSubView('notes')}>
                <Icon name="fileText" size={14} /> {t('live.myNotes')}
              </button>
              <button
                type="button"
                className={subView === 'enhanced' ? 'active' : ''}
                onClick={() => {
                  setSubView('enhanced');
                  if (!enhancedHtml && (segments.length || notesHtml.trim())) handleEnhanceNotes();
                }}
              >
                <Icon name="sparkles" size={14} /> {t('live.enhancedNotes')}
              </button>
              <button
                type="button"
                className={subView === 'material' ? 'active' : ''}
                onClick={() => setSubView('material')}
              >
                <Icon name="bookOpen" size={14} /> {t('live.material')}
              </button>
              <button type="button" className={subView === 'audio' ? 'active' : ''} onClick={() => setSubView('audio')}>
                <Icon name="audio" size={14} /> {t('live.audioFiles')}
              </button>
            </div>
            <button
              type="button"
              className={`live-floating-mic ${recording ? 'is-recording' : ''}`}
              title={recording ? t('live.stopSave') : t('live.startMic')}
              onClick={() => (recording ? stopAndSaveCapture() : startLiveCapture())}
            >
              <Icon name={recording ? 'pause' : 'microphone'} size={18} />
            </button>
          </div>
        </div>

        {/* Right Collapsible Transcript Drawer */}
        {transcriptOpen && (
          <aside className="live-transcript-drawer" aria-label={t('live.transcript')}>
            <header className="live-transcript-head">
              <button type="button" onClick={() => setTranscriptOpen(false)} aria-label="Close transcript">
                ×
              </button>
              <button type="button" onClick={() => setSubView('enhanced')} title="Enhance with AI">
                <Icon name="sparkles" size={15} />
              </button>
              <strong>{t('live.transcript')}</strong>
            </header>

            <div className="live-transcript-feed">
              {segments.length === 0 && !interimText ? (
                <div className="live-transcript-idle">
                  <Icon name="microphone" size={26} />
                  <span>{recording ? t('live.listening') : 'Click the mic below to capture live audio'}</span>
                </div>
              ) : (
                <>
                  {segments.map((seg, i) => (
                    <div className="live-transcript-row" key={`${seg.timeLabel}-${i}`}>
                      <time>{seg.timeLabel}</time>
                      <p>{seg.text}</p>
                    </div>
                  ))}
                  {interimText && (
                    <div className="live-transcript-row is-interim">
                      <time>{fmtTime(elapsed)}</time>
                      <p>{interimText}</p>
                    </div>
                  )}
                  {recording && !paused && <div className="live-listening-dot">• {t('live.listening')}</div>}
                </>
              )}
            </div>

            <form className="live-transcript-manual" onSubmit={addManualSegment}>
              <input
                type="text"
                value={manualLine}
                onChange={e => setManualLine(e.target.value)}
                placeholder="Type or paste a spoken point…"
              />
              <button type="submit">+</button>
            </form>

            {/* Dark Recording Telemetry Pill HUD */}
            <div className="live-hud-pill">
              {!recording ? (
                <button type="button" className="hud-start-btn" onClick={startLiveCapture}>
                  <Icon name="microphone" size={15} /> {t('live.startMic')}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="hud-circle-btn"
                    title={paused ? 'Resume' : 'Pause'}
                    onClick={() => setPaused(v => !v)}
                  >
                    <Icon name={paused ? 'play' : 'pause'} size={14} />
                  </button>
                  <span className="hud-stat">
                    <Icon name="microphone" size={13} /> {micQuality}
                  </span>
                  <span className="hud-stat is-signal">
                    <Icon name="audio" size={13} /> Live
                  </span>
                  <span className="hud-timer">{fmtTime(elapsed)}</span>
                  <button type="button" className="hud-stop-btn" onClick={stopAndSaveCapture}>
                    Save
                  </button>
                </>
              )}
            </div>
          </aside>
        )}
      </div>
    </section>
  );
}
