import { transcribeYouTubeWithModel } from './ai.js';

function decodeEntities(value = '') {
  return String(value)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractYouTubeVideoId(url = '') {
  const raw = String(url || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') return parsed.pathname.slice(1).split('/')[0];
    if (host.endsWith('youtube.com')) {
      if (parsed.searchParams.get('v')) return parsed.searchParams.get('v');
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (['embed', 'shorts', 'live', 'v'].includes(parts[0]) && parts[1]) return parts[1];
    }
  } catch {
    const match = raw.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/);
    if (match) return match[1];
  }
  return '';
}

function extractBalancedJson(html, marker) {
  const idx = html.indexOf(marker);
  if (idx < 0) return null;
  const start = html.indexOf('{', idx + marker.length);
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < html.length; i += 1) {
    const ch = html[i];
    if (escaped) { escaped = false; continue; }
    if (ch === '\\') { escaped = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (!inString) {
      if (ch === '{') depth += 1;
      else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          try { return JSON.parse(html.slice(start, i + 1)); }
          catch { return null; }
        }
      }
    }
  }
  return null;
}

async function fetchCaptionText(trackUrl) {
  const json3Url = trackUrl.includes('fmt=') ? trackUrl : `${trackUrl}&fmt=json3`;
  const res = await fetch(json3Url, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) return '';
  const body = await res.text();
  if (body.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(body);
      const segments = (parsed.events || [])
        .flatMap(ev => ev.segs || [])
        .map(seg => String(seg.utf8 || '').replace(/\n/g, ' ').trim())
        .filter(Boolean);
      return decodeEntities(segments.join(' '));
    } catch { /* fall through to XML parser */ }
  }
  const matches = [...body.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map(m => decodeEntities(m[1]));
  return matches.join(' ').trim();
}

export async function extractYouTubeContent(url) {
  const videoId = extractYouTubeVideoId(url);
  if (!videoId || !/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
    throw Object.assign(new Error('Enter a valid YouTube video URL (youtube.com/watch?v=... or youtu.be/...).'), { status: 400 });
  }

  let title = '';
  let author = '';
  let description = '';
  let transcript = '';

  try {
    const watchRes = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9'
      },
      signal: AbortSignal.timeout(20_000)
    });
    if (watchRes.ok) {
      const html = await watchRes.text();
      const player = extractBalancedJson(html, 'var ytInitialPlayerResponse =')
        || extractBalancedJson(html, 'ytInitialPlayerResponse =');
      if (player) {
        title = String(player.videoDetails?.title || '').trim();
        author = String(player.videoDetails?.author || '').trim();
        description = String(player.videoDetails?.shortDescription || '').trim();
        const tracks = player.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
        const preferredTrack = tracks.find(t => /^en\b/i.test(t.languageCode) && !t.kind)
          || tracks.find(t => /^en\b/i.test(t.languageCode))
          || tracks[0];
        if (preferredTrack?.baseUrl) {
          transcript = await fetchCaptionText(preferredTrack.baseUrl).catch(() => '');
        }
      }
    }
  } catch (err) {
    console.warn('YouTube watch fetch warning:', err.message);
  }

  if (!title) {
    try {
      const oembed = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`, {
        signal: AbortSignal.timeout(10_000)
      });
      if (oembed.ok) {
        const meta = await oembed.json();
        title = String(meta.title || '').trim();
        author = String(meta.author_name || '').trim();
      }
    } catch { /* ignore oembed failure */ }
  }

  if (!transcript && !description && !title) {
    throw Object.assign(new Error('Could not reach YouTube for that video. Check the URL or try again.'), { status: 502 });
  }

  // Study material is built from what the lecturer says only. The channel name, tags and
  // description (links, promos, sponsors) are not course content, so they are left out.
  // YouTube often refuses to give its captions to apps. Then the video itself is sent to a
  // video model (Gemini through OpenRouter), which writes the transcript.
  let transcriptSource = 'captions';
  if (transcript.length < 200) {
    transcript = await transcribeYouTubeWithModel(`https://www.youtube.com/watch?v=${videoId}`);
    transcriptSource = 'video-model';
    if (transcript.length < 200 && !process.env.GEMINI_API_KEY) console.warn('YouTube blocked the captions. Set a free GEMINI_API_KEY (Google AI Studio) in .env so OnTrack can read videos.');
  }
  if (transcript.length < 200) {
    throw Object.assign(new Error('OnTrack could not read this video right now. Open the video on YouTube, click …more → Show transcript, copy it, and use Paste Notes instead.'), { status: 422 });
  }
  const combined = transcript.slice(0, 38000);

  return {
    videoId,
    title: title || 'YouTube Lecture Notes',
    author,
    hasCaptions: transcript.length > 50,
    transcriptSource,
    content: combined
  };
}
