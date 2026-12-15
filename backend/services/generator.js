import path from 'node:path';
import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import mammoth from 'mammoth';
import AdmZip from 'adm-zip';

export const maxFileBytes = 8 * 1024 * 1024;
export const maxExtractedChars = 40000;

export function decodeXmlText(value) {
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_match, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, ' ')
    .trim();
}

export async function extractUploadedText(dataUrl, filename) {
  const match = /^data:([^;,]+)?;base64,([\s\S]+)$/.exec(dataUrl);
  if (!match) throw Object.assign(new Error('The uploaded file could not be read. Please select it again.'), { status: 400 });
  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length || buffer.length > maxFileBytes) throw Object.assign(new Error('Choose a file between 1 byte and 8 MB.'), { status: 413 });
  const ext = path.extname(filename).toLowerCase();
  let text = '';
  if (ext === '.pdf' || match[1] === 'application/pdf') {
    const parsed = await pdfParse(buffer);
    text = parsed.text;
  } else if (ext === '.docx' || match[1] === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    const parsed = await mammoth.extractRawText({ buffer });
    text = parsed.value;
  } else if (ext === '.pptx' || match[1] === 'application/vnd.openxmlformats-officedocument.presentationml.presentation') {
    const zip = new AdmZip(buffer);
    text = zip.getEntries()
      .filter(entry => /^ppt\/slides\/slide\d+\.xml$/i.test(entry.entryName))
      .sort((a, b) => a.entryName.localeCompare(b.entryName, undefined, { numeric: true }))
      .map(entry => decodeXmlText(entry.getData().toString('utf8')))
      .join('\n');
  } else if (['.txt', '.md', '.csv'].includes(ext) || ['text/plain', 'text/markdown', 'text/csv'].includes(match[1])) {
    text = buffer.toString('utf8');
  } else {
    throw Object.assign(new Error('Supported files are PDF, DOCX, PPTX, TXT, Markdown, and CSV.'), { status: 415 });
  }
  text = text.replace(/\0/g, '').trim().slice(0, maxExtractedChars);
  if (text.length < 30) throw Object.assign(new Error('This file did not contain enough readable text. Add text notes or try another file.'), { status: 422 });
  return text;
}

export function stripRichTextHtml(value) {
  return String(value || '')
    .replace(/<(?:br|\/p|\/div|\/h[1-6]|\/li|\/tr|\/section|\/blockquote)\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function sourceSentences(text) {
  return [...new Set(
    stripRichTextHtml(text)
      .replace(/^#+\s*/gm, '')
      .split(/\r?\n|(?<=[.!?])\s+/)
      .map(part => part.replace(/^\s*[-*\d.)]+\s*/, '').trim())
      .filter(part => part.length >= 24 && part.length <= 1000)
  )].slice(0, 80);
}

export function makeLocalTutorReply(message, studySet, academicContext = {}) {
  const question = String(message || '').trim();
  const pendingTasks = Array.isArray(academicContext.tasks) ? academicContext.tasks : [];
  if (/stress|overwhelmed|anxious|too much|can't manage|cannot manage/i.test(question)) {
    const nextTask = pendingTasks[0];
    return `That sounds like a lot to carry. Let’s make the next step small: choose one task, set a 20–25 minute focus block, and take a short break afterward.${nextTask ? ` Based on your planner, “${nextTask.title}”${nextTask.course ? ` for ${nextTask.course}` : ''} is a good place to start${nextTask.dueDate ? ` (due ${new Date(nextTask.dueDate).toLocaleDateString()})` : ''}.` : ''} You can also ask your instructor or campus support for help if the workload feels unmanageable.`;
  }
  if (/prioriti[sz]|what should i do next|what should i work on|help me plan|study plan|schedule/i.test(question) && pendingTasks.length) {
    const tasks = [...pendingTasks].sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate) || ({ urgent: 0, high: 1, normal: 2, low: 3 }[a.priority] ?? 2) - ({ urgent: 0, high: 1, normal: 2, low: 3 }[b.priority] ?? 2)).slice(0, 5);
    return `Here’s a practical order based on your deadlines and priorities:\n\n${tasks.map((task, index) => `${index + 1}. ${task.title}${task.course ? ` · ${task.course}` : ''} — due ${new Date(task.dueDate).toLocaleDateString()}, ${task.priority} priority, about ${Math.round((task.estimatedMinutes || 60) / 60 * 10) / 10} hours`).join('\n')}\n\nStart with one focused session on the first task, then use “Adapt study plan” in your calendar if your timing changes.`;
  }
  const content = [
    studySet?.notes || '',
    ...(studySet?.cards || []).flatMap(card => [card.prompt, card.answer]),
    ...(studySet?.quiz || []).map(item => `${item.question} ${item.explanation || ''}`)
  ].filter(Boolean).join('\n');
  const sentences = sourceSentences(content);
  const factualSentences = sentences.filter(sentence => !/\?\s*$/.test(sentence) && !/^(what do your notes say|which statement|explain|discuss|describe|question)\b/i.test(sentence));
  if (!sentences.length) {
    if (/practice|quiz|exercise|test me/i.test(question) && pendingTasks.length) return `I don’t have course notes to build grounded practice questions yet. Add notes or upload material for a course, and I can create practice from it. Your next deadline is “${pendingTasks[0].title}”${pendingTasks[0].course ? ` in ${pendingTasks[0].course}` : ''}.`;
    return `I don’t have notes saved for “${studySet?.title || 'this topic'}” yet. Add notes or upload course material, then ask me again and I’ll use that source.`;
  }

  const words = question.toLowerCase().match(/[a-z0-9]{4,}/g) || [];
  const ignored = new Set(['what','when','where','which','would','could','should','about','explain','please','make','create','study','flashcards','flashcard','quiz','plan','this','that','from','with','your','have','does','help','tell','give','summarize','summary','notes']);
  const terms = [...new Set(words.filter(word => !ignored.has(word)))];
  const matches = factualSentences.map(sentence => ({ sentence, score: terms.reduce((sum, term) => sum + (sentence.toLowerCase().includes(term) ? 1 : 0), 0) })).filter(item => item.score > 0).sort((a, b) => b.score - a.score).slice(0, 3).map(item => item.sentence);

  if (/flash ?cards?/i.test(question)) {
    const cards = (studySet.cards || []).slice(0, 6).map((card, index) => `${index + 1}. ${card.prompt}\n   ${card.answer}`);
    if (cards.length) return `Here are some cards from “${studySet.title}”:\n\n${cards.join('\n\n')}`;
  }
  if (/quiz|test me|practice questions/i.test(question)) {
    const questions = (studySet.quiz || studySet.practiceTest || []).slice(0, 5).map((item, index) => `${index + 1}. ${item.question}`);
    if (questions.length) return `Try these questions from “${studySet.title}”:\n\n${questions.join('\n')}`;
    return `Try these practice prompts based on “${studySet.title}”:\n\n${sentences.slice(0, 4).map((sentence, index) => `${index + 1}. Explain this idea in your own words: ${sentence}`).join('\n')}`;
  }
  if (/study plan|how should i study|schedule/i.test(question)) return `A practical plan for “${studySet.title}”:\n\n1. Read one section of your notes and write down the key idea.\n2. Review the matching flashcards without looking at the answers.\n3. Take the quiz, then revisit any missed concepts.\n\nStart with: ${(studySet.cards || [])[0]?.prompt || sentences[0]}`;
  if (/summary|summarize|overview|what is this study set about/i.test(question)) {
    const summary = (studySet.description || '').trim();
    const points = factualSentences.slice(0, 4).map(sentence => `• ${sentence}`);
    return `“${studySet.title}”${summary ? ` — ${summary}` : ''}\n\nKey points from your saved material:\n${points.join('\n')}`;
  }
  if (!matches.length) return `I couldn’t find a direct answer to that in “${studySet.title}”. The saved notes don’t contain enough information for me to answer without guessing. Try asking about a specific term or add more source material.`;
  return `From your “${studySet.title}” notes:\n\n${matches.map(sentence => `• ${sentence}`).join('\n')}`;
}

export function normalizeGeneratedDraft(data, title, sourceSentencesList) {
  if (!data || typeof data !== 'object') return null;
  const cards = Array.isArray(data.cards) ? data.cards.slice(0, 30).map(card => ({ prompt: String(card?.prompt || '').trim().slice(0, 2000), answer: String(card?.answer || '').trim().slice(0, 6000), mastered: false, starred: false, repetitionStage: 0 })).filter(card => card.prompt && card.answer) : [];
  const normalizeQuestions = value => Array.isArray(value) ? value.slice(0, 25).map(item => {
    const options = Array.isArray(item?.options) ? item.options.slice(0, 6).map(option => String(option).trim().slice(0, 1000)).filter(Boolean) : [];
    const answer = Number(item?.answer);
    return { question: String(item?.question || '').trim().slice(0, 2000), options, answer: Number.isInteger(answer) && answer >= 0 && answer < options.length ? answer : 0, explanation: String(item?.explanation || '').trim().slice(0, 2000) };
  }).filter(item => item.question && item.options.length >= 2) : [];
  const quiz = normalizeQuestions(data.quiz);
  if (cards.length < 2 || quiz.length < 2) return null;
  const pt = normalizeQuestions(data.practiceTest);
  return {
    notes: String(data.notes || '').trim().slice(0, 40000) || `<h1>${title}</h1><ul>${sourceSentencesList.map(line => `<li>${line}</li>`).join('')}</ul>`,
    cards,
    quiz,
    practiceTest: pt.length ? pt : quiz,
    audioScript: String(data.audioScript || '').trim().slice(0, 20000) || `Study notes for ${title}. ${sourceSentencesList.slice(0, 8).join(' ')}`
  };
}

const escapeHtml = value => String(value || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const HL_PALETTE = ['#fef08a', '#e9d5ff', '#bbf7d0'];

// ---------------------------------------------------------------------------
// Source cleaning: keep only course content from uploads, transcripts and videos.
// ---------------------------------------------------------------------------

const JUNK_LINE = /(https?:\/\/|www\.|\b(subscribe|subscribers|like and share|hit the bell|notification bell|patreon|sponsor(ed)?|promo code|discount code|affiliate|merch|follow (me|us)|instagram|twitter|tiktok|facebook|discord|linkedin|join (my|our) channel|link in (the )?description|check out my|thanks for watching|see you (in the )?next|revision site|our website|head over to|pressing the link|click the link|have a (fantastic|great|nice) day|hope (that|this) (was|is) helpful|that'?s (everything|all) for (this|today))\b)/i;
const FILLER_LINE = /^(hi|hello|hey|welcome|so,? today|today,? (we|i)|in (this|today'?s) (video|lecture|lesson|class)|let'?s (get started|begin|dive in))\b/i;
const META_PREFIX = /^(video title|channel \/ instructor|channel|key topics|video description & chapters|video transcript)\s*:\s*/i;

const isNoise = line => !line || JUNK_LINE.test(line) || FILLER_LINE.test(line) || /^#\w+(\s+#\w+)*$/.test(line);

export function cleanSourceText(text) {
  return stripRichTextHtml(text)
    .replace(/\[(music|applause|laughter|inaudible|silence|noise|foreign)\]/gi, ' ')
    .replace(/\(\s*(music|applause|laughter)\s*\)/gi, ' ')
    .replace(/>>\s*/g, ' ')
    .split(/\r?\n/)
    .map(line => line.replace(META_PREFIX, '').replace(/^\s*\(?\d{1,2}:\d{2}(?::\d{2})?\)?\s*[-–—:]?\s*/, '').replace(/[ \t]+/g, ' ').trim())
    // Long lines (a whole caption transcript is often one line) are filtered sentence by
    // sentence, so one promo sentence never removes the lecture around it.
    .flatMap(line => (line.length > 300 || /[.!?]\s+\S/.test(line) ? [splitSentences(line).filter(part => !isNoise(part)).join(' ')] : [isNoise(line) ? '' : line]))
    .filter(Boolean)
    .join('\n')
    .trim();
}

// Splits text into sentences; long unpunctuated runs (auto captions) are cut into ~28-word chunks.
function splitSentences(text) {
  const out = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    for (const raw of line.split(/(?<=[.!?])\s+/)) {
      const sentence = raw.replace(/^\s*[-*•\d.)]+\s+/, '').trim();
      if (!sentence) continue;
      const words = sentence.split(/\s+/);
      if (words.length <= 45) { out.push(sentence); continue; }
      for (let i = 0; i < words.length; i += 28) out.push(words.slice(i, i + 28).join(' '));
    }
  }
  return out;
}

const STOPWORDS = new Set(('a an the and or but if then than so of to in on at by for with from into onto over under about as is are was were be been being am do does did done have has had having this that these those it its it\'s they them their there here we you your i me my our he she his her him not no yes can could would should will shall may might must also just very really more most less least such each every any some all both either neither which what who whom whose when where why how one two three first second next other another same own only even because while during before after again further once out up down off now okay ok well like so-called thing things stuff lot lots going gonna wanna kind sort actually basically right yeah uh um').split(/\s+/));

function contentWords(text) {
  return (String(text || '').toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu) || [])
    .map(word => word.replace(/'s$/, ''))
    .filter(word => word.length >= 4 && !STOPWORDS.has(word));
}

function stem(word) {
  let base = word.replace(/(ies|ied)$/, 'y');
  for (const suffix of ['ments', 'ment', 'ing', 'ed', 'es', 's', 'ly']) {
    if (base.endsWith(suffix) && base.length - suffix.length >= 3) { base = base.slice(0, -suffix.length); break; }
  }
  return base.replace(/e$/, '').slice(0, 8);
}

function buildSourceIndex(sourceText) {
  const words = contentWords(sourceText);
  return { exact: new Set(words), stems: new Set(words.map(stem)) };
}

// Words that questions and answers use to ask, not to state facts; they are not checked against the source.
const QUESTION_WORDS = new Set('many much type types kind statement statements correct correctly incorrect describe describes described description true false following best role play plays function functions define defined definition explain explains example main primary purpose called name named term terms allow allows happen happens occur occurs process difference between compare specific specifically according source lecture video context answer option options identify select choose would'.split(' '));

// Share of an item's content words that also appear in the source (1 = fully grounded).
function groundingScore(text, index) {
  const words = contentWords(text).filter(word => !QUESTION_WORDS.has(word));
  if (!words.length) return 1;
  const hits = words.filter(word => index.exact.has(word) || index.stems.has(stem(word))).length;
  return hits / words.length;
}

/**
 * Removes anything from an AI draft that is not supported by the source:
 * note bullets/paragraphs, flashcards and quiz questions whose words are mostly
 * absent from the source. Returns null when too little grounded content is left.
 */
export function groundDraftToSource(draft, sourceText, { threshold = 0.75 } = {}) {
  if (!draft) return null;
  const index = buildSourceIndex(cleanSourceText(sourceText));
  if (index.exact.size < 5) return draft;
  const removed = { notes: 0, cards: 0, quiz: 0, practiceTest: 0 };

  const notes = String(draft.notes || '')
    .replace(/<li>([\s\S]*?)<\/li>/gi, (match, inner) => {
      if (groundingScore(stripRichTextHtml(inner), index) >= threshold) return match;
      removed.notes += 1; return '';
    })
    .replace(/<p>([\s\S]*?)<\/p>/gi, (match, inner) => {
      if (/<strong>(Course|Source):/i.test(inner) || groundingScore(stripRichTextHtml(inner), index) >= threshold) return match;
      removed.notes += 1; return '';
    })
    .replace(/<blockquote>([\s\S]*?)<\/blockquote>/gi, (match, inner) => {
      const text = stripRichTextHtml(inner).replace(/^Part Summary:\s*/i, '');
      if (groundingScore(text, index) >= threshold) return match;
      removed.notes += 1; return '';
    })
    .replace(/<ul>\s*<\/ul>/gi, '');

  const cards = (draft.cards || []).filter(card => {
    const ok = groundingScore(`${card.prompt} ${card.answer}`, index) >= threshold;
    if (!ok) removed.cards += 1;
    return ok;
  });
  const keepQuestion = key => item => {
    const correct = item.options?.[item.answer] ?? '';
    const coreOk = groundingScore(`${item.question} ${correct}`, index) >= threshold;
    // Wrong options are false by design; only reject ones about a clearly unrelated topic.
    const optionsOk = (item.options || []).every(option => contentWords(option).length < 3 || groundingScore(option, index) >= 0.34);
    const ok = coreOk && optionsOk;
    if (!ok) removed[key] += 1;
    return ok;
  };
  const quiz = (draft.quiz || []).filter(keepQuestion('quiz'));
  const practiceTest = (draft.practiceTest || []).filter(keepQuestion('practiceTest'));

  if (Object.values(removed).some(Boolean)) console.info('Grounding check removed items not found in the source:', removed);
  if (cards.length < 4 || quiz.length < 3 || stripRichTextHtml(notes).length < 200) return null;
  return { ...draft, notes, cards, quiz, practiceTest: practiceTest.length >= 3 ? practiceTest : quiz, removed };
}

// ---------------------------------------------------------------------------
// Rule-based starter set: built only from sentences of the source.
// ---------------------------------------------------------------------------

function deriveTopicPhrase(sentence = '') {
  const words = contentWords(sentence).slice(0, 4);
  return words.length ? words.map(w => w[0].toUpperCase() + w.slice(1)).join(' ') : '';
}

function partitionContentSections(content) {
  const raw = cleanSourceText(content);
  const rawLines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const explicitSections = [];
  let current = { heading: '', items: [] };

  const headingRegex = /^(?:#{1,4}\s+(.+)|(?:Chapter|Part|Section|Module|Unit|Slide|Lesson)\s+\d+[:.\s-]*(.+)|([A-Z][A-Za-z0-9\s,&/-]{3,55}):)$/;

  for (const line of rawLines) {
    const hm = headingRegex.exec(line);
    const detectedTitle = hm ? (hm[1] || hm[2] || hm[3] || '').trim() : '';
    const isShortTitle = !hm && line.length >= 4 && line.length <= 52 && !/[.!?,;]$/.test(line) && /^[A-Z]/.test(line) && line.split(/\s+/).length <= 7;

    if (detectedTitle || isShortTitle) {
      if (current.items.length) explicitSections.push(current);
      current = { heading: detectedTitle || line, items: [] };
      continue;
    }
    current.items.push(...splitSentences(line).filter(s => s.length >= 20 && contentWords(s).length >= 3));
  }
  if (current.items.length) explicitSections.push(current);

  const usable = explicitSections.filter(sec => sec.items.length > 0);
  if (usable.length >= 2) {
    return usable.slice(0, 6).map((sec, idx) => ({
      title: sec.heading ? `Part ${idx + 1}: ${sec.heading}` : `Part ${idx + 1}${deriveTopicPhrase(sec.items[0]) ? `: ${deriveTopicPhrase(sec.items[0])}` : ''}`,
      points: [...new Set(sec.items)].slice(0, 10)
    }));
  }

  // Continuous prose or transcript: split evenly into parts, in source order.
  const flat = [...new Set(splitSentences(raw).filter(s => s.length >= 20 && s.length <= 900 && contentWords(s).length >= 3))].slice(0, 40);
  const partCount = flat.length >= 12 ? 4 : flat.length >= 6 ? 3 : flat.length >= 3 ? 2 : 1;
  const perPart = Math.max(1, Math.ceil(flat.length / partCount));
  return Array.from({ length: partCount }, (_, idx) => {
    const slice = flat.slice(idx * perPart, (idx + 1) * perPart);
    if (!slice.length) return null;
    const topic = deriveTopicPhrase(slice[0]);
    return { title: `Part ${idx + 1}${topic ? `: ${topic}` : ''}`, points: slice };
  }).filter(Boolean);
}

// "Term: definition", "Term – definition", "Term is/are/refers to/means definition".
function matchDefinition(sentence) {
  const colon = sentence.match(/^([^:–—]{2,60}?)\s*[:–—]\s+(.{12,})$/);
  if (colon && colon[1].split(/\s+/).length <= 7) return { term: colon[1].trim(), definition: colon[2].trim() };
  const verb = sentence.match(/^((?:the |a |an )?[\p{L}\p{N}][\p{L}\p{N}\s()'-]{1,60}?)\s+(is (?:a|an|the)|are (?:a|an|the)|refers to|means|is defined as)\s+(.{12,})$/iu);
  if (verb && verb[1].split(/\s+/).length <= 6 && !/\b(it|this|that|there|these|those|he|she|they|we|you|i|which|what|today|here)\b/i.test(verb[1].trim())) {
    return { term: verb[1].replace(/^(the|a|an)\s+/i, '').trim(), definition: `${verb[2]} ${verb[3]}`.replace(/^(is|are) /i, '').trim() };
  }
  return null;
}

function pickKeyword(sentence, usedKeywords) {
  const candidates = (sentence.match(/[\p{L}\p{N}][\p{L}\p{N}-]*/gu) || [])
    .filter(word => word.length >= 5 && !STOPWORDS.has(word.toLowerCase()) && !usedKeywords.has(word.toLowerCase()));
  if (!candidates.length) return '';
  return candidates.sort((a, b) => (/[A-Z]/.test(b[0]) - /[A-Z]/.test(a[0])) || b.length - a.length)[0];
}

function seededOrder(items, seed) {
  return items.map((item, index) => ({ item, key: (index * 7919 + seed * 104729) % 1009 })).sort((a, b) => a.key - b.key).map(x => x.item);
}

export function buildStructuredStudyDraft({ title, course = 'General', content, source = 'text' }) {
  const sections = partitionContentSections(content);
  const allPoints = sections.flatMap(sec => sec.points);
  const sourceLabel = source === 'youtube' ? 'YouTube Lecture' : source === 'upload' ? 'Uploaded Document' : source === 'audio' ? 'Recorded Lecture' : 'Course Notes';

  const summaryIntro = allPoints.slice(0, 2).join(' ');
  const sectionHtmlBlocks = sections.map((sec, sIdx) => {
    const hlColor = HL_PALETTE[sIdx % HL_PALETTE.length];
    const bullets = sec.points.map((pt, pIdx) => {
      const def = matchDefinition(pt);
      if (def) return `<li><strong>${escapeHtml(def.term)}:</strong> <mark style="background-color: ${hlColor};">${escapeHtml(def.definition)}</mark></li>`;
      if (pIdx === 0) return `<li><mark style="background-color: ${hlColor};">${escapeHtml(pt)}</mark></li>`;
      return `<li>${escapeHtml(pt)}</li>`;
    }).join('');
    return `<h2>${escapeHtml(sec.title)}</h2>
<blockquote><strong>Part Summary:</strong> ${escapeHtml(sec.points[0] || '')}</blockquote>
<ul>${bullets}</ul>`;
  }).join('\n');

  const checklistItems = sections.map(sec => `<li><strong>${escapeHtml(sec.title)}:</strong> ${escapeHtml(sec.points[0] || '')}</li>`).join('');
  const notes = `<h1>${escapeHtml(title)}</h1>
<p><strong>Course:</strong> ${escapeHtml(course)} · <strong>Source:</strong> ${escapeHtml(sourceLabel)}</p>
${summaryIntro ? `<h2>Overview</h2>\n<p><mark style="background-color: #fef08a;">${escapeHtml(summaryIntro)}</mark></p>` : ''}
${sectionHtmlBlocks}
<h2>Exam Review Checklist</h2>
<ul>${checklistItems}</ul>`;

  // Flashcards: definitions first, then fill-in-the-blank cards from source sentences.
  const cards = [];
  const usedKeywords = new Set();
  sections.forEach(sec => {
    let added = 0;
    for (const sentence of sec.points) {
      if (added >= 4) break;
      const def = matchDefinition(sentence);
      if (def) {
        cards.push({ kind: 'definition', term: def.term, sentence, prompt: `What is ${def.term}?`, answer: def.definition });
        usedKeywords.add(def.term.toLowerCase());
        added += 1;
        continue;
      }
      const keyword = pickKeyword(sentence, usedKeywords);
      if (!keyword) continue;
      usedKeywords.add(keyword.toLowerCase());
      const blanked = sentence.replace(new RegExp(`\\b${keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`), '_____');
      if (blanked === sentence) continue;
      cards.push({ kind: 'cloze', term: keyword, sentence, prompt: `Fill in the blank: ${blanked}`, answer: keyword });
      added += 1;
    }
  });
  const safeCards = cards.slice(0, 20);

  // Quiz: wrong options are other terms/definitions from the same source.
  const termPool = [...new Set(safeCards.map(card => card.term))];
  const definitionPool = safeCards.filter(card => card.kind === 'definition').map(card => card.answer);
  const quiz = safeCards.slice(0, 10).map((card, idx) => {
    const pool = card.kind === 'definition' && definitionPool.length >= 3 ? definitionPool : termPool;
    const distractors = [...new Set(pool.filter(option => option !== card.answer && option !== card.term))].slice(0, 3);
    if (distractors.length < 2) {
      return { questionType: 'true-false', question: `True or false: ${card.sentence}`, options: ['True', 'False'], answer: 0, explanation: `The source states: “${card.sentence}”` };
    }
    const askDefinition = card.kind === 'definition' && pool === definitionPool;
    const correct = askDefinition ? card.answer : card.term;
    const options = seededOrder([correct, ...distractors], idx + 1);
    const question = card.kind === 'definition'
      ? (askDefinition ? card.prompt : `Which term is described as: “${card.answer}”?`)
      : card.prompt.replace(/^Fill in the blank: /, 'Which term completes this statement? ');
    return {
      questionType: 'multiple-choice',
      question,
      options,
      answer: options.indexOf(correct),
      explanation: `The source states: “${card.sentence}”`
    };
  });

  const audioScript = `${title}. ${summaryIntro} ${sections.map(s => `${s.title}. ${s.points.slice(0, 2).join(' ')}`).join(' ')}`.trim();

  return {
    description: `Study guide built only from your ${sourceLabel.toLowerCase()}, in ${sections.length} ${sections.length === 1 ? 'part' : 'parts'}.`,
    notes,
    cards: safeCards.map(({ prompt, answer }) => ({ prompt, answer, covered: false, mastered: false, starred: false, repetitionStage: 0 })),
    quiz,
    practiceTest: quiz,
    audioScript
  };
}

export function extractExamDateCandidates(text) {
  const monthNumbers = new Map([
    ['jan', 1], ['january', 1], ['feb', 2], ['february', 2], ['mar', 3], ['march', 3],
    ['apr', 4], ['april', 4], ['may', 5], ['jun', 6], ['june', 6], ['jul', 7], ['july', 7],
    ['aug', 8], ['august', 8], ['sep', 9], ['sept', 9], ['september', 9], ['oct', 10], ['october', 10],
    ['nov', 11], ['november', 11], ['dec', 12], ['december', 12]
  ]);
  const candidates = [];
  const seen = new Set();
  const lines = String(text || '').split(/\r?\n/).map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
  for (const line of lines) {
    if (!/\b(exam|mid.?term|final|quiz|test)\b/i.test(line)) continue;
    const patterns = [
      /\b(january|february|march|april|may|june|july|august|september|sept|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/i,
      /\b(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|sept|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)(?:,?\s+(\d{4}))?\b/i,
      /\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/
    ];
    for (const pattern of patterns) {
      const match = pattern.exec(line);
      if (!match) continue;
      let month, day, year;
      if (/^[a-z]/i.test(match[1])) {
        month = monthNumbers.get(match[1].toLowerCase()); day = Number(match[2]); year = Number(match[3]) || new Date().getFullYear();
      } else if (/^[a-z]/i.test(match[2])) {
        day = Number(match[1]); month = monthNumbers.get(match[2].toLowerCase()); year = Number(match[3]) || new Date().getFullYear();
      } else {
        month = Number(match[1]); day = Number(match[2]); year = Number(match[3]) || new Date().getFullYear();
        if (year < 100) year += 2000;
      }
      if (!month || month < 1 || month > 12 || day < 1 || day > 31) continue;
      let date = new Date(year, month - 1, day);
      if (date.getMonth() !== month - 1 || date.getDate() !== day) continue;
      if (!match[3] && date < new Date(new Date().setHours(0, 0, 0, 0))) { date = new Date(year + 1, month - 1, day); }
      const isoDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      const title = line.replace(match[0], ' ').replace(/^[\s\d.)#:-]+/, '').replace(/[|:–—-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180) || 'Exam';
      const key = `${isoDate}|${title.toLowerCase()}`;
      if (!seen.has(key)) { seen.add(key); candidates.push({ title, date: isoDate }); }
      break;
    }
    if (candidates.length >= 25) break;
  }
  return candidates;
}
