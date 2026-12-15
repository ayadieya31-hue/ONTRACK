import React, { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { exportNotesToColoredPdf } from '../utils/notesPdf.js';
import { extractPlainTextFromNotes, notesToHtml, sanitizeRichNotesHtml } from '../utils/notesRichText.js';
import './notes-workspace.css';

import { useLatest } from '../utils/useLatest.js';
const HIGHLIGHT_SWATCHES = [
  ['yellow', '#fef08a', 'Yellow'],
  ['lavender', '#e9d5ff', 'Lavender'],
  ['mint', '#bbf7d0', 'Mint'],
  ['rose', '#fecdd3', 'Rose']
];

const TEXT_COLORS = [
  ['#1b1917', 'Dark ink'],
  ['#7e3b94', 'Plum'],
  ['#146c72', 'Teal'],
  ['#2e6b3e', 'Forest'],
  ['#b84435', 'Coral']
];

const STICKY_COLORS = ['yellow', 'lavender', 'mint', 'peach'];

export default function NotesWorkspace({ studySet, onPatchStudySet, onNotice }) {
  const editorRef = useRef(null);
  const saveTimerRef = useRef(null);

  const [editing, setEditing] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [addPartOpen, setAddPartOpen] = useState(false);
  const [partHeading, setPartHeading] = useState('');
  const [partBody, setPartBody] = useState('');

  const [activeHlHex, setActiveHlHex] = useState('#fef08a');

  const [stickyOpen, setStickyOpen] = useState(false);
  const [stickyTitle, setStickyTitle] = useState('');
  const [stickyBody, setStickyBody] = useState('');
  const [stickyColor, setStickyColor] = useState('yellow');
  const [editingStickyId, setEditingStickyId] = useState('');

  const stickyNotes = useMemo(
    () => (Array.isArray(studySet.stickyNotes) ? studySet.stickyNotes : []),
    [studySet.stickyNotes]
  );

  // Re-render the editor when another set is opened or its saved notes change;
  // the dirty flag and highlights are read from refs so typing does not reset the editor.
  const dirtyRef = useLatest(dirty);
  const highlightsRef = useLatest(studySet.noteHighlights);
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (document.activeElement === el && dirtyRef.current) return;
    el.innerHTML = notesToHtml(studySet.notes, highlightsRef.current);
    setDirty(false);
  }, [studySet._id, studySet.id, studySet.notes, dirtyRef, highlightsRef]);

  useEffect(
    () => () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    },
    []
  );

  async function persistDocumentHtml(immediate = false, noticeMsg = '') {
    const el = editorRef.current;
    if (!el) return;
    const cleanedHtml = sanitizeRichNotesHtml(el.innerHTML);
    const runSave = async () => {
      setSaving(true);
      try {
        await onPatchStudySet({ notes: cleanedHtml });
        setDirty(false);
        if (noticeMsg) onNotice(noticeMsg);
      } finally {
        setSaving(false);
      }
    };

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    if (immediate) {
      await runSave();
    } else {
      setDirty(true);
      saveTimerRef.current = window.setTimeout(runSave, 900);
    }
  }

  function applyFormatCommand(command, value = null) {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    document.execCommand(command, false, value);
    persistDocumentHtml(false);
  }

  function applyInlineHighlight(hex) {
    setActiveHlHex(hex);
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !editorRef.current?.contains(sel.anchorNode)) {
      onNotice('Select text in the document first, then click a highlight color.');
      return;
    }

    const range = sel.getRangeAt(0);
    try {
      const mark = document.createElement('mark');
      mark.style.backgroundColor = hex;
      if (!hex) {
        document.execCommand('removeFormat', false, null);
      } else {
        const extracted = range.extractContents();
        mark.appendChild(extracted);
        range.insertNode(mark);
        sel.removeAllRanges();
      }
    } catch {
      document.execCommand('hiliteColor', false, hex || 'transparent');
    }
    persistDocumentHtml(true, hex ? 'Highlighted text directly in notes.' : 'Highlight cleared.');
  }

  async function handleAddSection(event) {
    event.preventDefault();
    const h = partHeading.trim();
    const b = partBody.trim();
    if (!h && !b) return;
    const el = editorRef.current;
    if (el) {
      const fragment = document.createDocumentFragment();
      if (h) {
        const h2 = document.createElement('h2');
        h2.textContent = h;
        fragment.appendChild(h2);
      }
      if (b) {
        for (const line of b.split(/\r?\n/).filter(Boolean)) {
          const p = document.createElement('p');
          p.textContent = line;
          fragment.appendChild(p);
        }
      }
      el.appendChild(fragment);
      await persistDocumentHtml(true, 'New section added to notes.');
    }
    setPartHeading('');
    setPartBody('');
    setAddPartOpen(false);
  }

  async function handleSaveSticky(event) {
    event.preventDefault();
    const cleanText = stickyBody.trim();
    if (!cleanText) return;
    setSaving(true);
    try {
      const next = editingStickyId
        ? stickyNotes.map(n =>
            n.id === editingStickyId ? { ...n, title: stickyTitle.trim(), text: cleanText, color: stickyColor } : n
          )
        : [
            {
              id: `sn-${Date.now()}`,
              title: stickyTitle.trim(),
              text: cleanText,
              color: stickyColor,
              createdAt: new Date().toISOString()
            },
            ...stickyNotes
          ];
      await onPatchStudySet({ stickyNotes: next });
      onNotice(editingStickyId ? 'Sticky note updated.' : 'Sticky note pinned.');
      setStickyTitle('');
      setStickyBody('');
      setEditingStickyId('');
      setStickyOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function deleteSticky(id) {
    setSaving(true);
    try {
      await onPatchStudySet({ stickyNotes: stickyNotes.filter(n => n.id !== id) });
      onNotice('Sticky note removed.');
    } finally {
      setSaving(false);
    }
  }

  const showSidebar = stickyNotes.length > 0 || stickyOpen;

  return (
    <section className="studio-tab-view notes-view">
      <div className="notes-toolbar-row">
        <div className="notes-tools-left">
          <button
            type="button"
            className={`notes-tool-btn ${editing ? 'is-active' : ''}`}
            onClick={() => setEditing(v => !v)}
          >
            <Icon name="edit" size={14} /> {editing ? 'Word Editor On' : 'Enable Editing'}
          </button>
          <button
            type="button"
            className={`notes-tool-btn ${addPartOpen ? 'is-active' : ''}`}
            onClick={() => setAddPartOpen(v => !v)}
          >
            <Icon name="plus" size={14} /> Add Section
          </button>
          <button
            type="button"
            className={`notes-tool-btn ${stickyOpen ? 'is-active' : ''}`}
            onClick={() => {
              setEditingStickyId('');
              setStickyTitle('');
              setStickyBody('');
              setStickyOpen(v => !v);
            }}
          >
            <Icon name="stickyNote" size={14} /> Sticky Note
          </button>
          <span className="notes-save-status">{saving ? 'Saving…' : dirty ? 'Unsaved edits…' : 'Saved'}</span>
        </div>

        <div className="notes-tools-right">
          {dirty && (
            <button
              type="button"
              className="notes-tool-btn"
              onClick={() => persistDocumentHtml(true, 'Course notes saved.')}
            >
              <Icon name="save" size={14} /> Save Now
            </button>
          )}
          <button
            type="button"
            className="notes-tool-btn"
            onClick={() => {
              const plain = extractPlainTextFromNotes(editorRef.current?.innerHTML || studySet.notes || '');
              navigator.clipboard.writeText(plain);
              onNotice('Notes copied to clipboard.');
            }}
          >
            <Icon name="copy" size={14} /> Copy Text
          </button>
          <button
            type="button"
            className="notes-tool-btn is-pdf"
            onClick={() => {
              const currentContent = editorRef.current
                ? sanitizeRichNotesHtml(editorRef.current.innerHTML)
                : studySet.notes;
              exportNotesToColoredPdf({
                title: studySet.title,
                course: studySet.course,
                notes: currentContent,
                highlights: studySet.noteHighlights || [],
                stickyNotes
              });
              onNotice('Colored PDF study guide downloaded.');
            }}
          >
            <Icon name="download" size={14} /> Download PDF
          </button>
        </div>
      </div>

      {/* Word-like Formatting & Direct Highlight Ribbon */}
      <div className="notes-word-ribbon" role="toolbar" aria-label="Document formatting">
        <div className="ribbon-group">
          <button
            type="button"
            className="ribbon-btn"
            onClick={() => applyFormatCommand('formatBlock', 'H1')}
            title="Title"
          >
            H1
          </button>
          <button
            type="button"
            className="ribbon-btn"
            onClick={() => applyFormatCommand('formatBlock', 'H2')}
            title="Section Heading"
          >
            H2
          </button>
          <button
            type="button"
            className="ribbon-btn"
            onClick={() => applyFormatCommand('formatBlock', 'H3')}
            title="Subheading"
          >
            H3
          </button>
          <button
            type="button"
            className="ribbon-btn"
            onClick={() => applyFormatCommand('formatBlock', 'P')}
            title="Normal Paragraph"
          >
            P
          </button>
        </div>

        <div className="ribbon-group">
          <button type="button" className="ribbon-btn" onClick={() => applyFormatCommand('bold')} title="Bold">
            <strong>B</strong>
          </button>
          <button type="button" className="ribbon-btn" onClick={() => applyFormatCommand('italic')} title="Italic">
            <em>I</em>
          </button>
          <button
            type="button"
            className="ribbon-btn"
            onClick={() => applyFormatCommand('underline')}
            title="Underline"
          >
            <u>U</u>
          </button>
          <button
            type="button"
            className="ribbon-btn"
            onClick={() => applyFormatCommand('insertUnorderedList')}
            title="Bullet List"
          >
            • List
          </button>
          <button
            type="button"
            className="ribbon-btn"
            onClick={() => applyFormatCommand('insertOrderedList')}
            title="Numbered List"
          >
            1. List
          </button>
        </div>

        <div className="ribbon-group">
          <span className="ribbon-label">Text</span>
          {TEXT_COLORS.map(([hex, label]) => (
            <button
              key={hex}
              type="button"
              className="notes-color-dot"
              style={{ background: hex }}
              title={`Text color: ${label}`}
              aria-label={`Text color ${label}`}
              onClick={() => applyFormatCommand('foreColor', hex)}
            />
          ))}
        </div>

        <div className="ribbon-group">
          <span className="ribbon-label">
            <Icon name="highlighter" size={13} /> Highlight
          </span>
          {HIGHLIGHT_SWATCHES.map(([key, hex, label]) => (
            <button
              key={key}
              type="button"
              className={`notes-hl-dot is-${key} ${activeHlHex === hex ? 'active' : ''}`}
              title={`Highlight selected text (${label})`}
              aria-label={`Highlight selected text ${label}`}
              onMouseDown={e => {
                e.preventDefault();
                applyInlineHighlight(hex);
              }}
            />
          ))}
          <button
            type="button"
            className="ribbon-btn"
            title="Clear highlight / formatting on selection"
            onMouseDown={e => {
              e.preventDefault();
              applyInlineHighlight('');
            }}
          >
            Clear
          </button>
        </div>
      </div>

      {addPartOpen && (
        <form className="notes-add-part-card" onSubmit={handleAddSection}>
          <strong>Insert New Section into Document</strong>
          <input
            type="text"
            placeholder="Section heading (e.g. Exam Review Summary)"
            value={partHeading}
            onChange={e => setPartHeading(e.target.value)}
            maxLength={140}
          />
          <textarea
            rows={4}
            placeholder="Write section paragraphs or key takeaways…"
            value={partBody}
            onChange={e => setPartBody(e.target.value)}
            required
          />
          <div className="notes-tools-right">
            <button type="button" className="notes-tool-btn" onClick={() => setAddPartOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="notes-tool-btn is-pdf" disabled={saving}>
              <Icon name="save" size={14} /> Insert Section
            </button>
          </div>
        </form>
      )}

      <div className={`notes-workspace-grid ${showSidebar ? 'has-sidebar' : ''}`}>
        <article className="notes-word-document">
          <div
            ref={editorRef}
            className={`notes-word-canvas ${editing ? 'is-editing' : ''}`}
            contentEditable={editing}
            suppressContentEditableWarning
            onInput={() => persistDocumentHtml(false)}
            onBlur={() => {
              if (dirty) persistDocumentHtml(true);
            }}
          />
        </article>

        {showSidebar && (
          <aside className="sticky-notes-rail" aria-label="Sticky notes">
            <div className="sticky-rail-head">
              <span>
                <Icon name="stickyNote" size={14} /> Sticky Notes ({stickyNotes.length})
              </span>
              {!stickyOpen && (
                <button
                  type="button"
                  className="notes-tool-btn"
                  style={{ height: 28, fontSize: 11 }}
                  onClick={() => {
                    setEditingStickyId('');
                    setStickyTitle('');
                    setStickyBody('');
                    setStickyOpen(true);
                  }}
                >
                  <Icon name="plus" size={12} /> New
                </button>
              )}
            </div>

            {stickyOpen && (
              <form className={`sticky-composer-card is-${stickyColor}`} onSubmit={handleSaveSticky}>
                <div className="ribbon-group" style={{ border: 0 }}>
                  {STICKY_COLORS.map(c => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Sticky color ${c}`}
                      className={`notes-hl-dot ${stickyColor === c ? 'active' : ''}`}
                      style={{
                        width: 18,
                        height: 18,
                        background:
                          c === 'yellow'
                            ? '#fef08a'
                            : c === 'lavender'
                              ? '#e9d5ff'
                              : c === 'mint'
                                ? '#bbf7d0'
                                : '#fed7aa'
                      }}
                      onClick={() => setStickyColor(c)}
                    />
                  ))}
                </div>
                <input
                  type="text"
                  placeholder="Title (optional)"
                  value={stickyTitle}
                  onChange={e => setStickyTitle(e.target.value)}
                  maxLength={120}
                />
                <textarea
                  rows={3}
                  placeholder="Write a reminder, formula, or exam tip…"
                  value={stickyBody}
                  onChange={e => setStickyBody(e.target.value)}
                  required
                />
                <div className="sticky-note-actions">
                  <button type="submit" disabled={saving}>
                    {editingStickyId ? 'Save' : 'Pin Note'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStickyOpen(false);
                      setEditingStickyId('');
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {stickyNotes.map(note => (
              <article key={note.id} className={`sticky-note-card is-${note.color || 'yellow'}`}>
                <div className="sticky-note-head">
                  <strong>{note.title || 'Pinned Note'}</strong>
                  <div className="sticky-note-actions">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingStickyId(note.id);
                        setStickyTitle(note.title || '');
                        setStickyBody(note.text || '');
                        setStickyColor(note.color || 'yellow');
                        setStickyOpen(true);
                      }}
                    >
                      Edit
                    </button>
                    <button type="button" onClick={() => deleteSticky(note.id)}>
                      ×
                    </button>
                  </div>
                </div>
                <p className="sticky-note-body">{note.text}</p>
              </article>
            ))}
          </aside>
        )}
      </div>
    </section>
  );
}
