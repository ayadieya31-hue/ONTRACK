import { jsPDF } from 'jspdf';
import { looksLikeRichHtml, notesToHtml } from './notesRichText.js';

const SECTION_ACCENTS = [
  [140, 78, 163],
  [25, 114, 120],
  [79, 119, 45],
  [180, 95, 62]
];

const STICKY_RGB = {
  yellow: { bg: [254, 249, 195], border: [234, 179, 8] },
  lavender: { bg: [243, 232, 255], border: [168, 85, 247] },
  mint: { bg: [220, 252, 231], border: [34, 197, 94] },
  peach: { bg: [255, 237, 213], border: [249, 115, 22] }
};

function parseCssColor(value = '', fallback = null) {
  if (!value) return fallback;
  const s = String(value).trim();
  const rgbMatch = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(s);
  if (rgbMatch) return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  const hexMatch = /^#([0-9a-f]{6})$/i.exec(s);
  if (hexMatch) {
    const n = parseInt(hexMatch[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  return fallback;
}

function collectStyledRuns(node, inherited = { bold: false, italic: false, bg: null, color: null }) {
  const runs = [];
  for (const child of node.childNodes) {
    if (child.nodeType === 3) {
      const txt = child.nodeValue || '';
      if (txt) runs.push({ text: txt, ...inherited });
      continue;
    }
    if (child.nodeType !== 1) continue;
    if (child.tagName === 'BR') {
      runs.push({ text: ' ', ...inherited });
      continue;
    }
    const nextStyle = {
      bold: inherited.bold || child.tagName === 'STRONG' || child.tagName === 'B',
      italic: inherited.italic || child.tagName === 'EM' || child.tagName === 'I',
      bg:
        child.tagName === 'MARK'
          ? parseCssColor(child.style?.backgroundColor, [254, 240, 138])
          : parseCssColor(child.style?.backgroundColor, inherited.bg),
      color: parseCssColor(child.style?.color, inherited.color)
    };
    runs.push(...collectStyledRuns(child, nextStyle));
  }
  return runs;
}

function renderRichRunsLineWrapped(
  doc,
  runs,
  xStart,
  maxW,
  initialY,
  lineH,
  defaultColor,
  fontFamily,
  fontSize,
  ensureSpace
) {
  let y = initialY;
  let x = xStart;
  const xMax = xStart + maxW;

  const setRunFont = run => {
    const style = run.bold && run.italic ? 'bolditalic' : run.bold ? 'bold' : run.italic ? 'italic' : 'normal';
    doc.setFont(fontFamily, style);
    doc.setFontSize(fontSize);
  };

  for (const run of runs) {
    const words = run.text.split(/(\s+)/).filter(Boolean);
    for (const token of words) {
      setRunFont(run);
      const tokenW = doc.getTextWidth(token);
      if (/^\s+$/.test(token) && x === xStart) continue;
      if (x + tokenW > xMax && x > xStart) {
        y += lineH;
        ensureSpace(lineH + 4);
        x = xStart;
        if (/^\s+$/.test(token)) continue;
      }
      if (run.bg) {
        doc.setFillColor(...run.bg);
        doc.roundedRect(x - 1, y - fontSize * 0.82, tokenW + 2, fontSize * 1.05, 2, 2, 'F');
      }
      doc.setTextColor(...(run.color || defaultColor));
      doc.text(token, x, y);
      x += tokenW;
    }
  }
  return y + lineH;
}

export function exportNotesToColoredPdf({
  title = 'OnTrack Study Guide',
  course = 'General',
  notes = '',
  highlights = [],
  stickyNotes = []
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 46;
  const maxW = pageW - margin * 2;
  let y = 0;

  const ensureSpace = needed => {
    if (y + needed > pageH - 52) {
      doc.addPage();
      y = 48;
    }
  };

  // Top editorial banner
  doc.setFillColor(246, 233, 253);
  doc.rect(0, 0, pageW, 108, 'F');
  doc.setFillColor(140, 78, 163);
  doc.rect(0, 0, pageW, 6, 'F');

  const courseLabel = String(course || 'General').toUpperCase();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  const badgeW = Math.min(220, doc.getTextWidth(courseLabel) + 20);
  doc.setFillColor(25, 24, 23);
  doc.roundedRect(margin, 24, badgeW, 18, 9, 9, 'F');
  doc.setTextColor(255, 255, 255);
  doc.text(courseLabel, margin + 10, 36);

  doc.setTextColor(108, 98, 118);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`OnTrack Study Guide · ${new Date().toLocaleDateString()}`, pageW - margin, 36, { align: 'right' });

  doc.setTextColor(25, 24, 23);
  doc.setFont('times', 'bold');
  doc.setFontSize(23);
  const titleLines = doc.splitTextToSize(String(title || 'Course Study Guide'), maxW);
  doc.text(titleLines, margin, 68);
  y = 128 + Math.max(0, titleLines.length - 1) * 18;

  // Convert Markdown or HTML uniformly into rich DOM nodes so colored text & inline marks render in PDF
  const richHtml = looksLikeRichHtml(notes) ? notes : notesToHtml(notes, highlights);
  const container = document.createElement('div');
  container.innerHTML = richHtml;

  let sectionIdx = 0;
  const blocks = [...container.childNodes];

  for (const block of blocks) {
    if (block.nodeType === 3) {
      const txt = block.nodeValue?.trim();
      if (!txt) continue;
      ensureSpace(24);
      y =
        renderRichRunsLineWrapped(
          doc,
          [{ text: txt, bold: false, italic: false, bg: null, color: null }],
          margin,
          maxW,
          y,
          15,
          [42, 39, 35],
          'helvetica',
          10.5,
          ensureSpace
        ) + 4;
      continue;
    }
    if (block.nodeType !== 1) continue;

    const tag = block.tagName;
    if (tag === 'H1' || tag === 'H2' || tag === 'H3' || tag === 'H4') {
      const level = Number(tag.slice(1));
      const accent = SECTION_ACCENTS[sectionIdx % SECTION_ACCENTS.length];
      if (level <= 2) sectionIdx += 1;
      ensureSpace(34);
      y += level === 1 ? 10 : 7;
      if (level <= 2) {
        doc.setFillColor(...accent);
        doc.roundedRect(margin, y - 12, 4, level === 1 ? 19 : 16, 2, 2, 'F');
      }
      const runs = collectStyledRuns(block, { bold: true, italic: false, bg: null, color: null });
      const size = level === 1 ? 17.5 : level === 2 ? 14 : 12;
      y =
        renderRichRunsLineWrapped(
          doc,
          runs,
          level <= 2 ? margin + 12 : margin,
          maxW - 14,
          y,
          size + 5,
          level <= 2 ? accent : [38, 35, 32],
          'times',
          size,
          ensureSpace
        ) + 3;
      continue;
    }

    if (tag === 'BLOCKQUOTE') {
      const text = (block.innerText || block.textContent || '').trim();
      if (!text) continue;
      const wrapped = doc.splitTextToSize(text, maxW - 24);
      const boxH = wrapped.length * 14.5 + 14;
      ensureSpace(boxH + 8);
      doc.setFillColor(246, 241, 247);
      doc.rect(margin, y - 10, maxW, boxH, 'F');
      doc.setFillColor(140, 78, 163);
      doc.rect(margin, y - 10, 3.5, boxH, 'F');
      const runs = collectStyledRuns(block, { bold: false, italic: true, bg: null, color: null });
      y =
        renderRichRunsLineWrapped(
          doc,
          runs,
          margin + 12,
          maxW - 22,
          y + 4,
          14.5,
          [75, 65, 82],
          'helvetica',
          10,
          ensureSpace
        ) + 10;
      continue;
    }

    if (tag === 'UL' || tag === 'OL') {
      const items = [...block.children].filter(c => c.tagName === 'LI');
      items.forEach((li, idx) => {
        ensureSpace(22);
        const prefix = tag === 'OL' ? `${idx + 1}.` : '•';
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(140, 78, 163);
        doc.text(prefix, margin + 6, y);
        const runs = collectStyledRuns(li);
        y =
          renderRichRunsLineWrapped(
            doc,
            runs,
            margin + 22,
            maxW - 24,
            y,
            14.8,
            [42, 39, 35],
            'helvetica',
            10.5,
            ensureSpace
          ) + 3;
      });
      y += 4;
      continue;
    }

    if (tag === 'HR') {
      ensureSpace(14);
      doc.setDrawColor(225, 220, 210);
      doc.line(margin, y, pageW - margin, y);
      y += 12;
      continue;
    }

    const runs = collectStyledRuns(block);
    if (!runs.length) continue;
    ensureSpace(22);
    y = renderRichRunsLineWrapped(doc, runs, margin, maxW, y, 15, [42, 39, 35], 'helvetica', 10.5, ensureSpace) + 5;
  }

  // Sticky Notes appendix
  if (stickyNotes.length > 0) {
    ensureSpace(70);
    y += 14;
    doc.setFillColor(140, 78, 163);
    doc.roundedRect(margin, y - 12, 4, 16, 2, 2, 'F');
    doc.setFont('times', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(25, 24, 23);
    doc.text('Sticky Notes', margin + 12, y);
    y += 18;

    for (const note of stickyNotes) {
      const palette = STICKY_RGB[note.color] || STICKY_RGB.yellow;
      const bodyLines = doc.splitTextToSize(String(note.text || ''), maxW - 28);
      const cardH = (note.title ? 20 : 6) + bodyLines.length * 13.5 + 16;
      ensureSpace(cardH + 10);

      doc.setFillColor(...palette.bg);
      doc.setDrawColor(...palette.border);
      doc.roundedRect(margin, y, maxW, cardH, 8, 8, 'FD');

      let cy = y + 17;
      if (note.title) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(28, 25, 23);
        doc.text(String(note.title), margin + 14, cy);
        cy += 16;
      }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.8);
      doc.setTextColor(45, 42, 38);
      doc.text(bodyLines, margin + 14, cy);
      y += cardH + 10;
    }
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(135, 130, 122);
    doc.text(`OnTrack · ${title}`, margin, pageH - 22);
    doc.text(`Page ${p} of ${totalPages}`, pageW - margin, pageH - 22, { align: 'right' });
  }

  const safeFilename = String(title || 'OnTrack_Notes')
    .replace(/[^a-z0-9-_]+/gi, '_')
    .replace(/^_+|_+$/g, '');
  doc.save(`${safeFilename || 'OnTrack'}_Study_Guide.pdf`);
}
