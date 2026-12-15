import React, { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import '../styles/study-set-settings.css';
import '../styles/study-set-art.css';

import { useConfirm } from '../context/ConfirmContext.jsx';
import { useLatest } from '../utils/useLatest.js';
const COLORS = [
  '#f2d8fa',
  '#ffc894',
  '#fff27d',
  '#afe8e9',
  '#a8f56e',
  '#c77cdb',
  '#ffa45d',
  '#00b7c4',
  '#63bd00',
  '#292929',
  '#f0eee5'
];
const PRESETS = [
  ['Lab day', '#afe8e9', '⚗️'],
  ['Late night', '#292929', '🌙'],
  ['Sunny', '#fff27d', '☀️'],
  ['Launch', '#f2d8fa', '🚀'],
  ['Coffee', '#ffc894', '☕'],
  ['Big brain', '#c77cdb', '🧠'],
  ['Game day', '#a8f56e', '🏆'],
  ['Notebook', '#f0eee5', '📖'],
  ['Bloom', '#63bd00', '🦋'],
  ['Rainbow', '#afe8e9', '🌈'],
  ['Pizza', '#ffa45d', '🍕'],
  ['Scribbles', '#fff27d', '〰️'],
  ['Math', '#00b7c4', 'π'],
  ['Playlist', '#292929', '🎵'],
  ['Love it', '#f2d8fa', '💗'],
  ['Just color', '#ffc894', '']
];
const SPARKY = ['Sparky'];
const SPARKY_MARK = '/assets/ontrack/mascot-mark.svg';
const DOODLES = [
  '⚛',
  '⚗',
  '🧬',
  '🍃',
  '🪐',
  '🧠',
  '♧',
  '📖',
  '▤',
  '◎',
  '🏛',
  '⚖',
  '↗',
  'π',
  '‹/›',
  '⚙',
  '♫',
  '🎨',
  '♡',
  '🎓',
  '⚕',
  '💊',
  '🔬',
  '▦',
  '⌕',
  '◎',
  '◉',
  '☕'
];
const EMOJIS = [
  '📚',
  '✏️',
  '🧪',
  '🧬',
  '🔬',
  '🧠',
  '💡',
  '⭐',
  '✨',
  '🔥',
  '🎯',
  '🏆',
  '🌱',
  '🌍',
  '🎨',
  '🎵',
  '💻',
  '🧮',
  '📐',
  '🏛',
  '🥑',
  '☕',
  '🍕',
  '🐶',
  '🐱',
  '🦋',
  '🌈',
  '❤️',
  '💯',
  '🚀',
  '🌙',
  '🎧'
];

function Cover({ draft, className = '' }) {
  return (
    <div className={`set-custom-preview-cover ${className}`} style={{ background: draft.color }}>
      {draft.coverImage ? (
        <img src={draft.coverImage} alt="Study set cover" />
      ) : (
        <>
          {draft.coverDrawing && (
            <svg className="cover-drawing" viewBox="0 0 300 420" preserveAspectRatio="none" aria-hidden="true">
              <path
                d={draft.coverDrawing}
                fill="none"
                stroke={draft.ink || '#222'}
                strokeWidth={draft.strokeWidth || 5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
          <span className="set-cover-sticker">{draft.sticker || draft.icon || '▤'}</span>
        </>
      )}
      <i className="set-cover-notch" />
    </div>
  );
}

export default function StudySetSettingsModal({ studySet, onClose, onSave, onDelete }) {
  const confirm = useConfirm();
  const [draft, setDraft] = useState(() => ({
    title: studySet.title || '',
    description: studySet.description || '',
    course: studySet.course || 'General',
    color:
      studySet.coverColor ||
      studySet.colorHex ||
      (String(studySet.color || '').startsWith('#')
        ? studySet.color
        : {
            orange: '#ffa45d',
            peach: '#ffc894',
            lilac: '#f2d8fa',
            lavender: '#f2d8fa',
            cyan: '#afe8e9',
            blue: '#afe8e9',
            green: '#a8f56e',
            yellow: '#fff27d'
          }[studySet.color] || '#ffa45d'),
    icon: studySet.icon || '📖',
    sticker: studySet.sticker || '',
    coverImage: studySet.coverImage || '',
    coverDrawing: studySet.coverDrawing || '',
    ink: studySet.ink || '#222',
    strokeWidth: Number(studySet.strokeWidth) || 5,
    access: studySet.access || 'private'
  }));
  const [section, setSection] = useState('general');
  const [customizing, setCustomizing] = useState(false);
  const [customBackup, setCustomBackup] = useState(null);
  const [mode, setMode] = useState('Color');
  const [stickerCategory, setStickerCategory] = useState('Sparky');
  const [tool, setTool] = useState('Pen');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [strokeHistory, setStrokeHistory] = useState(() =>
    studySet.coverDrawing
      ? [{ d: studySet.coverDrawing, ink: studySet.ink || '#222', width: Number(studySet.strokeWidth) || 5 }]
      : []
  );
  const [redoHistory, setRedoHistory] = useState([]);
  const [emojiText, setEmojiText] = useState('');
  const canvasRef = useRef(null);
  const fileRef = useRef(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef(null);
  const pathRef = useRef('');

  useEffect(() => {
    const onKey = event => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const redrawCanvasRef = useLatest(redrawCanvas);
  useEffect(() => {
    if (mode === 'Draw') redrawCanvasRef.current();
  }, [mode, strokeHistory, redrawCanvasRef]);

  function setField(key, value) {
    setDraft(previous => ({ ...previous, [key]: value }));
  }
  function openCustomizer() {
    setCustomBackup(draft);
    setCustomizing(true);
  }
  function cancelCustomizer() {
    if (customBackup) {
      setDraft(customBackup);
      setStrokeHistory(
        customBackup.coverDrawing
          ? [{ d: customBackup.coverDrawing, ink: customBackup.ink || '#222', width: customBackup.strokeWidth || 5 }]
          : []
      );
      setRedoHistory([]);
    }
    setCustomizing(false);
  }
  async function save(event) {
    event?.preventDefault();
    if (!draft.title.trim()) {
      setError('Enter a title for this study set.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({ ...draft, icon: draft.sticker || draft.icon, color: draft.color, coverColor: draft.color });
      onClose();
    } catch (saveError) {
      setError(saveError.message || 'Could not save your study set.');
    } finally {
      setSaving(false);
    }
  }
  async function remove() {
    if (
      !(await confirm({
        title: 'Delete study set?',
        message: `Delete “${studySet.title}”? This will permanently remove the study set and its cards.`,
        confirmLabel: 'Delete',
        danger: true
      }))
    )
      return;
    try {
      await onDelete();
      onClose();
    } catch (deleteError) {
      setError(deleteError.message || 'Could not delete this study set.');
    }
  }
  function point(event) {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: Math.round(((event.clientX - rect.left) / rect.width) * 300),
      y: Math.round(((event.clientY - rect.top) / rect.height) * 420)
    };
  }
  function beginDraw(event) {
    if (mode !== 'Draw' || !canvasRef.current) return;
    drawingRef.current = true;
    canvasRef.current.setPointerCapture(event.pointerId);
    const p = point(event);
    lastPointRef.current = p;
    if (tool === 'Eraser') {
      setStrokeHistory(previous => {
        const next = previous.slice(0, -1);
        setDraft(draftPrevious => ({ ...draftPrevious, coverDrawing: next.map(line => line.d).join(' ') }));
        setRedoHistory(items => (previous.length ? [...items, previous.at(-1)] : items));
        requestAnimationFrame(() => redrawCanvas(next));
        return next;
      });
      pathRef.current = '';
      return;
    }
    pathRef.current = `M ${p.x} ${p.y}`;
    const ctx = canvasRef.current.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.strokeStyle = draft.ink;
    ctx.lineWidth = draft.strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineTo(p.x + 0.01, p.y + 0.01);
    ctx.stroke();
  }
  function draw(event) {
    if (!drawingRef.current || tool === 'Eraser' || !canvasRef.current) return;
    const p = point(event);
    const ctx = canvasRef.current.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = draft.ink;
    ctx.lineWidth = draft.strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    pathRef.current += ` L ${p.x} ${p.y}`;
    lastPointRef.current = p;
  }
  function endDraw() {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (pathRef.current) {
      const next = [...strokeHistory, { d: pathRef.current, ink: draft.ink, width: draft.strokeWidth }];
      setStrokeHistory(next);
      setRedoHistory([]);
      setDraft(previous => ({ ...previous, coverDrawing: next.map(line => line.d).join(' ') }));
    }
    pathRef.current = '';
  }
  function redrawCanvas(lines = strokeHistory) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 300, 420);
    lines.forEach(line => {
      const path = new Path2D(line.d);
      ctx.beginPath();
      ctx.strokeStyle = line.ink;
      ctx.lineWidth = line.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke(path);
    });
  }
  function undo() {
    if (!strokeHistory.length) return;
    const last = strokeHistory.at(-1);
    const next = strokeHistory.slice(0, -1);
    setStrokeHistory(next);
    setRedoHistory(items => [...items, last]);
    setDraft(previous => ({ ...previous, coverDrawing: next.map(line => line.d).join(' ') }));
    redrawCanvas(next);
  }
  function redo() {
    if (!redoHistory.length) return;
    const next = [...strokeHistory, redoHistory.at(-1)];
    setStrokeHistory(next);
    setRedoHistory(items => items.slice(0, -1));
    setDraft(previous => ({ ...previous, coverDrawing: next.map(line => line.d).join(' ') }));
    redrawCanvas(next);
  }
  function clearDraw() {
    setStrokeHistory([]);
    setRedoHistory([]);
    setDraft(previous => ({ ...previous, coverDrawing: '' }));
    redrawCanvas([]);
  }
  async function uploadCover(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 1024 * 1024) {
      setError('Choose an image smaller than 1 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setDraft(previous => ({ ...previous, coverImage: String(reader.result), sticker: '' }));
    reader.readAsDataURL(file);
  }

  const customContent = (
    <>
      <header className="set-customizer-heading">
        <div>
          <h2 id="set-customizer-title">Customize Study Set</h2>
          <p>Make {draft.title || 'your study set'} easy to spot on your home.</p>
        </div>
        <button type="button" aria-label="Close customizer" onClick={cancelCustomizer}>
          ×
        </button>
      </header>
      <div className="set-customizer-tabs">
        {['Color', 'Stickers', 'Draw'].map(item => (
          <button type="button" key={item} className={mode === item ? 'active' : ''} onClick={() => setMode(item)}>
            {item}
          </button>
        ))}
      </div>
      <div className="set-customizer-tools">
        {mode === 'Color' && (
          <>
            <div className="set-customizer-colors">
              {COLORS.map(color => (
                <button
                  type="button"
                  key={color}
                  title={color}
                  aria-label={`Set cover color ${color}`}
                  aria-pressed={draft.color === color}
                  style={{ background: color }}
                  onClick={() => setDraft(previous => ({ ...previous, color, coverImage: '' }))}
                />
              ))}
              <label className="set-custom-color" title="Choose custom color">
                <input
                  type="color"
                  value={draft.color.startsWith('#') ? draft.color : '#ffa45d'}
                  onChange={event => setDraft(previous => ({ ...previous, color: event.target.value, coverImage: '' }))}
                />
                <span>◉</span>
              </label>
            </div>
            <div className="set-custom-divider" />
            <b>Or start from a look</b>
            <div className="set-custom-preset-grid">
              {PRESETS.map(([name, color, sticker]) => (
                <button
                  type="button"
                  key={name}
                  className={draft.color === color && draft.sticker === sticker ? 'selected' : ''}
                  onClick={() => {
                    setDraft(previous => ({
                      ...previous,
                      color,
                      sticker,
                      icon: sticker || '',
                      coverImage: '',
                      coverDrawing: ''
                    }));
                    setStrokeHistory([]);
                  }}
                >
                  <span style={{ background: color }}>{sticker}</span>
                  {name}
                </button>
              ))}
            </div>
          </>
        )}
        {mode === 'Stickers' && (
          <>
            <div className="set-custom-subtabs">
              {['Sparky', 'Doodles', 'Emoji'].map(item => (
                <button
                  type="button"
                  key={item}
                  className={stickerCategory === item ? 'active' : ''}
                  onClick={() => setStickerCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>
            {stickerCategory === 'Emoji' && (
              <form
                className="set-emoji-entry"
                onSubmit={event => {
                  event.preventDefault();
                  if (emojiText.trim()) {
                    setDraft(previous => ({ ...previous, sticker: emojiText.trim().slice(0, 8), coverImage: '' }));
                    setEmojiText('');
                  }
                }}
              >
                <input
                  value={emojiText}
                  onChange={event => setEmojiText(event.target.value)}
                  placeholder="Type an emoji or its name"
                />
                <button disabled={!emojiText.trim()}>Add</button>
              </form>
            )}
            <div className="set-sticker-grid">
              {stickerCategory === 'Sparky'
                ? SPARKY.map((sticker, index) => (
                    <button
                      type="button"
                      key={`${sticker}-${index}`}
                      className={draft.coverImage === SPARKY_MARK ? 'selected' : ''}
                      aria-label="Choose the Sparky logo"
                      onClick={() => {
                        setField('coverImage', SPARKY_MARK);
                        setField('sticker', '');
                      }}
                    >
                      <img className="sparky-sticker-mark" src={SPARKY_MARK} alt="Sparky" />
                    </button>
                  ))
                : (stickerCategory === 'Doodles' ? DOODLES : EMOJIS).map((sticker, index) => (
                    <button
                      type="button"
                      key={`${sticker}-${index}`}
                      className={draft.sticker === sticker ? 'selected' : ''}
                      aria-label={`Choose ${sticker}`}
                      onClick={() => {
                        setField('sticker', sticker);
                        setField('coverImage', '');
                      }}
                    >
                      {sticker}
                    </button>
                  ))}
            </div>
          </>
        )}
        {mode === 'Draw' && (
          <>
            <div className="set-draw-tool-row">
              <span>Tool</span>
              <button type="button" className={tool === 'Pen' ? 'active' : ''} onClick={() => setTool('Pen')}>
                <Icon name="edit" size={14} /> Pen
              </button>
              <button type="button" className={tool === 'Eraser' ? 'active' : ''} onClick={() => setTool('Eraser')}>
                <Icon name="eraser" size={14} /> Eraser
              </button>
            </div>
            <div className="set-draw-tool-row">
              <span>Ink</span>
              {['#222222', '#fffdf7', '#c85ce0', '#ff7733', '#dfb600', '#65bd00', '#00b5c4'].map(color => (
                <button
                  type="button"
                  className={`set-ink-dot ${draft.ink === color ? 'active' : ''}`}
                  style={{ background: color }}
                  aria-label={`Ink ${color}`}
                  key={color}
                  onClick={() => setField('ink', color)}
                />
              ))}
            </div>
            <div className="set-draw-tool-row">
              <span>Size</span>
              {[3, 6, 10].map(width => (
                <button
                  type="button"
                  className={`set-ink-size ${draft.strokeWidth === width ? 'active' : ''}`}
                  key={width}
                  aria-label={`${width}px drawing size`}
                  onClick={() => setField('strokeWidth', width)}
                >
                  <i style={{ width, height: width }} />
                </button>
              ))}
            </div>
            <div className="set-draw-help">
              Draw right on the folder. The eraser lifts a whole line at a time.{' '}
              <button type="button" onClick={clearDraw}>
                <Icon name="close" size={13} /> Clear
              </button>
            </div>
          </>
        )}
      </div>
      <button type="button" className="set-upload-cover" onClick={() => fileRef.current?.click()}>
        <Icon name="upload" size={15} /> Upload image
      </button>
      <input ref={fileRef} hidden type="file" accept="image/*" onChange={uploadCover} />
      <footer>
        <button type="button" className="soft-action" onClick={cancelCustomizer}>
          Cancel
        </button>
        <button type="button" className="solid-action" onClick={() => setCustomizing(false)}>
          Save
        </button>
      </footer>
    </>
  );

  return (
    <div
      className="set-settings-backdrop"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {customizing ? (
        <section
          className="set-customizer-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="set-customizer-title"
        >
          <div className="set-customizer-preview">
            <div className="set-preview-toolbar">
              <button type="button" title="Undo" aria-label="Undo" disabled={!strokeHistory.length} onClick={undo}>
                <Icon name="undo" size={17} />
              </button>
              <button type="button" title="Redo" aria-label="Redo" disabled={!redoHistory.length} onClick={redo}>
                <Icon name="redo" size={17} />
              </button>
              <button
                type="button"
                title="Clear drawing"
                aria-label="Clear drawing"
                disabled={!strokeHistory.length}
                onClick={clearDraw}
              >
                <Icon name="trash" size={17} />
              </button>
            </div>
            <h3>{draft.title || 'Untitled study set'}</h3>
            <div className="set-preview-stack">
              <Cover draft={draft} />
              {mode === 'Draw' && (
                <canvas
                  ref={canvasRef}
                  width="300"
                  height="420"
                  onPointerDown={beginDraw}
                  onPointerMove={draw}
                  onPointerUp={endDraw}
                  onPointerCancel={endDraw}
                  onLostPointerCapture={endDraw}
                />
              )}
            </div>
          </div>
          <aside className="set-customizer-sidebar">{customContent}</aside>
        </section>
      ) : (
        <section className="set-settings-dialog" role="dialog" aria-modal="true" aria-labelledby="set-settings-title">
          <header className="set-settings-heading">
            <div>
              <h2 id="set-settings-title">Edit Study Set</h2>
              <p>Update the basics, or delete it for good.</p>
            </div>
            <button type="button" aria-label="Close settings" onClick={onClose}>
              ×
            </button>
          </header>
          <nav className="set-settings-sections">
            <button
              type="button"
              className={section === 'general' ? 'active' : ''}
              onClick={() => setSection('general')}
            >
              <Icon name="settings" size={15} /> General
            </button>
            <button
              type="button"
              className={section === 'delete' ? 'delete active' : ''}
              onClick={() => setSection('delete')}
            >
              <Icon name="trash" size={15} /> Delete
            </button>
          </nav>
          <form className="set-settings-body" onSubmit={save}>
            {section === 'general' ? (
              <>
                <label className="set-settings-label">
                  Icon
                  <div className="set-icon-control">
                    <Cover draft={draft} />
                    <button type="button" className="soft-action" onClick={openCustomizer}>
                      <Icon name="palette" size={15} /> Customize icon
                    </button>
                  </div>
                </label>
                <label className="set-settings-label">
                  Title
                  <input
                    autoFocus
                    required
                    maxLength={160}
                    value={draft.title}
                    onChange={event => setField('title', event.target.value)}
                  />
                </label>
                <label className="set-settings-label">
                  Description
                  <textarea
                    rows="4"
                    maxLength={2000}
                    value={draft.description}
                    onChange={event => setField('description', event.target.value)}
                    placeholder="Add a description for this study set"
                  />
                </label>
                <label className="set-settings-label">
                  Group
                  <input
                    maxLength={80}
                    value={draft.course}
                    onChange={event => setField('course', event.target.value)}
                    placeholder="General"
                  />
                </label>
                <label className="set-settings-label">
                  Who has access
                  <select value={draft.access} onChange={event => setField('access', event.target.value)}>
                    <option value="private">Only me</option>
                    <option value="link">Anyone with the share link</option>
                  </select>
                </label>
                <p className="set-access-help">
                  {draft.access === 'link'
                    ? 'Anyone with the link can open this study set.'
                    : 'Only you can open this study set.'}
                </p>
              </>
            ) : (
              <div className="set-delete-panel">
                <div>♲</div>
                <h3>Delete this study set?</h3>
                <p>
                  This permanently removes <strong>{studySet.title}</strong>, including its saved cards and progress.
                </p>
                <button type="button" className="set-delete-confirm" onClick={remove}>
                  Delete study set
                </button>
              </div>
            )}
            {error && (
              <p className="set-settings-error" role="alert">
                {error}
              </p>
            )}
          </form>
          <footer className="set-settings-footer">
            <button type="button" className="soft-action" onClick={onClose}>
              Cancel
            </button>
            {section === 'general' && (
              <button type="button" className="solid-action" disabled={saving} onClick={save}>
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
            )}
          </footer>
        </section>
      )}
    </div>
  );
}
