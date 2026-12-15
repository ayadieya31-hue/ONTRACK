const HIGHLIGHT_HEX = {
  yellow: '#fef08a',
  lavender: '#e9d5ff',
  mint: '#bbf7d0',
  rose: '#fecdd3'
};

function escapeHtml(text = '') {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function inlineMarkdownToHtml(text = '') {
  let out = escapeHtml(text);
  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/__([^_]+)__/g, '<u>$1</u>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  return out;
}

export function looksLikeRichHtml(value = '') {
  return /^\s*<(p|h[1-4]|ul|ol|blockquote|div|pre|section)\b/i.test(String(value || ''));
}

export function sanitizeRichNotesHtml(html = '') {
  if (typeof document === 'undefined') return String(html || '');
  const allowedTags = new Set([
    'H1',
    'H2',
    'H3',
    'H4',
    'P',
    'DIV',
    'BR',
    'STRONG',
    'B',
    'EM',
    'I',
    'U',
    'S',
    'UL',
    'OL',
    'LI',
    'BLOCKQUOTE',
    'PRE',
    'CODE',
    'MARK',
    'SPAN',
    'A',
    'HR'
  ]);
  const tpl = document.createElement('template');
  tpl.innerHTML = String(html || '');

  const cleanNode = node => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 8) {
        child.remove();
        continue;
      }
      if (child.nodeType === 1) {
        if (!allowedTags.has(child.tagName)) {
          const span = document.createElement('span');
          span.innerHTML = child.innerHTML;
          cleanNode(span);
          child.replaceWith(...span.childNodes);
          continue;
        }
        const styleBg = child.style?.backgroundColor || '';
        const styleColor = child.style?.color || '';
        const href = child.tagName === 'A' ? child.getAttribute('href') || '' : '';
        const cls = child.getAttribute('class') || '';
        for (const attr of [...child.attributes]) child.removeAttribute(attr.name);
        if (styleBg) child.style.backgroundColor = styleBg;
        if (styleColor) child.style.color = styleColor;
        if (href && /^https?:\/\//i.test(href)) {
          child.setAttribute('href', href);
          child.setAttribute('target', '_blank');
          child.setAttribute('rel', 'noreferrer');
        }
        if (cls && /\bnote-hl\b/.test(cls)) child.setAttribute('class', cls);
        cleanNode(child);
      }
    }
  };

  cleanNode(tpl.content);
  return tpl.innerHTML.trim();
}

export function notesToHtml(rawNotes = '', legacyHighlights = []) {
  const source = String(rawNotes || '').trim();
  if (!source) return '<p>Start writing or editing your course notes here.</p>';
  let html = '';

  if (looksLikeRichHtml(source)) {
    html = sanitizeRichNotesHtml(source);
  } else {
    const lines = source.replace(/\r/g, '').split('\n');
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i].trim();
      if (!line) {
        i += 1;
        continue;
      }
      if (line.startsWith('```')) {
        const code = [];
        i += 1;
        while (i < lines.length && !lines[i].trim().startsWith('```')) code.push(lines[i++]);
        i += 1;
        out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
        continue;
      }
      const h = /^(#{1,4})\s+(.+)$/.exec(line);
      if (h) {
        const lvl = Math.min(4, h[1].length);
        out.push(`<h${lvl}>${inlineMarkdownToHtml(h[2])}</h${lvl}>`);
        i += 1;
        continue;
      }
      if (/^([-*_]\s*){3,}$/.test(line)) {
        out.push('<hr>');
        i += 1;
        continue;
      }
      if (/^\d+[.)]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
          items.push(`<li>${inlineMarkdownToHtml(lines[i++].replace(/^\s*\d+[.)]\s+/, ''))}</li>`);
        }
        out.push(`<ol>${items.join('')}</ol>`);
        continue;
      }
      if (/^[-*+]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
          items.push(`<li>${inlineMarkdownToHtml(lines[i++].replace(/^\s*[-*+]\s+/, ''))}</li>`);
        }
        out.push(`<ul>${items.join('')}</ul>`);
        continue;
      }
      if (line.startsWith('>')) {
        const quote = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) quote.push(lines[i++].replace(/^\s*>\s?/, ''));
        out.push(`<blockquote>${inlineMarkdownToHtml(quote.join(' '))}</blockquote>`);
        continue;
      }
      const para = [line];
      i += 1;
      while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|\d+[.)]\s|[-*+]\s|>|```)/.test(lines[i].trim())) {
        para.push(lines[i++].trim());
      }
      out.push(`<p>${inlineMarkdownToHtml(para.join(' '))}</p>`);
    }
    html = out.join('\n') || `<p>${inlineMarkdownToHtml(source)}</p>`;
  }

  // Upgrade any legacy keyword highlights inline if not already marked
  if (Array.isArray(legacyHighlights) && legacyHighlights.length && typeof document !== 'undefined') {
    const wrap = document.createElement('div');
    wrap.innerHTML = html;
    for (const hl of legacyHighlights) {
      const target = String(hl?.text || '').trim();
      if (target.length < 3) continue;
      const walker = document.createTreeWalker(wrap, NodeFilter.SHOW_TEXT);
      const nodes = [];
      let n;
      while ((n = walker.nextNode())) {
        if (!n.parentElement?.closest('mark') && n.nodeValue.toLowerCase().includes(target.toLowerCase())) {
          nodes.push(n);
        }
      }
      const bg = HIGHLIGHT_HEX[hl.color] || HIGHLIGHT_HEX.yellow;
      for (const node of nodes.slice(0, 1)) {
        const idx = node.nodeValue.toLowerCase().indexOf(target.toLowerCase());
        if (idx >= 0) {
          const before = document.createTextNode(node.nodeValue.slice(0, idx));
          const mark = document.createElement('mark');
          mark.style.backgroundColor = bg;
          mark.textContent = node.nodeValue.slice(idx, idx + target.length);
          const after = document.createTextNode(node.nodeValue.slice(idx + target.length));
          node.replaceWith(before, mark, after);
        }
      }
    }
    html = wrap.innerHTML;
  }

  return html;
}

export function extractPlainTextFromNotes(notes = '') {
  if (!looksLikeRichHtml(notes)) return String(notes || '');
  if (typeof document === 'undefined')
    return String(notes || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const div = document.createElement('div');
  div.innerHTML = notes;
  return (div.innerText || div.textContent || '').trim();
}
