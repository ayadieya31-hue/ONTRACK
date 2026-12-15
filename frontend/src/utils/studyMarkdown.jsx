import React from 'react';

// Renders the lightweight Markdown used in AI-generated study notes into React elements.

function renderMarkdownInline(text, prefix) {
  const tokenPattern = /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  return String(text)
    .split(tokenPattern)
    .filter(Boolean)
    .map((part, index) => {
      const key = `${prefix}-${index}`;
      if (/^\*\*.+\*\*$|^__.+__$/.test(part)) return <strong key={key}>{part.slice(2, -2)}</strong>;
      if (/^\*[^*]+\*$/.test(part)) return <em key={key}>{part.slice(1, -1)}</em>;
      if (/^`[^`]+`$/.test(part)) return <code key={key}>{part.slice(1, -1)}</code>;
      const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(part);
      if (link)
        return (
          <a key={key} href={link[2]} target="_blank" rel="noreferrer">
            {link[1]}
          </a>
        );
      return part;
    });
}

export function renderStudyMarkdown(markdown) {
  const lines = String(markdown || '')
    .replace(/\r/g, '')
    .split('\n');
  const blocks = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index].trim();
    if (!line) {
      index += 1;
      continue;
    }
    if (line.startsWith('```')) {
      const code = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith('```')) code.push(lines[index++]);
      index += 1;
      blocks.push(
        <pre key={`code-${index}`}>
          <code>{code.join('\n')}</code>
        </pre>
      );
      continue;
    }
    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading) {
      const level = Math.min(4, heading[1].length + 1);
      blocks.push(
        React.createElement(
          `h${level}`,
          { key: `heading-${index}` },
          renderMarkdownInline(heading[2], `heading-${index}`)
        )
      );
      index += 1;
      continue;
    }
    if (/^([-*_]\s*){3,}$/.test(line)) {
      blocks.push(<hr key={`rule-${index++}`} />);
      continue;
    }
    if (/^\d+[.)]\s+/.test(line)) {
      const items = [];
      while (index < lines.length && /^\s*\d+[.)]\s+/.test(lines[index])) {
        const item = lines[index++].replace(/^\s*\d+[.)]\s+/, '');
        items.push(<li key={`item-${index}`}>{renderMarkdownInline(item, `ordered-${index}`)}</li>);
      }
      blocks.push(<ol key={`list-${index}`}>{items}</ol>);
      continue;
    }
    if (/^[-*+]\s+/.test(line)) {
      const items = [];
      while (index < lines.length && /^\s*[-*+]\s+/.test(lines[index])) {
        const item = lines[index++].replace(/^\s*[-*+]\s+/, '');
        items.push(<li key={`item-${index}`}>{renderMarkdownInline(item, `unordered-${index}`)}</li>);
      }
      blocks.push(<ul key={`list-${index}`}>{items}</ul>);
      continue;
    }
    if (line.startsWith('>')) {
      const quote = [];
      while (index < lines.length && /^\s*>/.test(lines[index])) quote.push(lines[index++].replace(/^\s*>\s?/, ''));
      blocks.push(
        <blockquote key={`quote-${index}`}>{renderMarkdownInline(quote.join(' '), `quote-${index}`)}</blockquote>
      );
      continue;
    }
    const paragraph = [line];
    index += 1;
    while (
      index < lines.length &&
      lines[index].trim() &&
      !/^(#{1,6}\s|\d+[.)]\s|[-*+]\s|>|```)/.test(lines[index].trim())
    )
      paragraph.push(lines[index++].trim());
    blocks.push(<p key={`paragraph-${index}`}>{renderMarkdownInline(paragraph.join(' '), `paragraph-${index}`)}</p>);
  }
  return blocks.length ? blocks : <p>No notes available.</p>;
}
