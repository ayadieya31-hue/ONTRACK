const MODEL_TIMEOUT_MS = 60_000;
// Local models (Qwen 3.5 via Ollama) are much slower than OpenRouter, especially on
// long transcripts, so they get a longer timeout.
const LOCAL_MODEL_TIMEOUT_MS = Number(process.env.OLLAMA_TIMEOUT_MS) || 240_000; // stays under Node's 300 s request timeout
const DEFAULT_LOCAL_MODEL = 'qwen3.5:4b';

// Several OpenRouter keys can be set (OPENROUTER_API_KEY, OPENROUTER_API_KEY_2, _3 …).
// When a key reports that its daily limit is used up, it is skipped until its reset
// time and the next key is used; when all are used up, the local model takes over.
const openRouterBlockedUntil = new Map();

function openRouterKeys() {
  return [process.env.OPENROUTER_API_KEY, process.env.OPENROUTER_API_KEY_2, process.env.OPENROUTER_API_KEY_3]
    .map(key => String(key || '').trim())
    .filter(Boolean);
}

export function availableOpenRouterKeys() {
  const now = Date.now();
  return openRouterKeys().filter(key => (openRouterBlockedUntil.get(key) || 0) <= now);
}

export function buildStudentProfilePrompt(user, { grounded = false } = {}) {
  if (!user) return '';
  const lang = String(user.preferredLanguage || 'English').trim();
  const level = String(user.studyLevel || '').trim();
  const specialty = String(user.specialty || '').trim();
  const parts = [];
  if (lang && lang !== 'English') parts.push(`Write explanations, notes, examples, and answers in ${lang} unless the student asks for another language.`);
  else parts.push('Respond in English unless the student writes or asks in another language.');
  if (grounded) {
    // Study material built from a source must not pull in outside content, so the
    // specialty is not used to add examples here.
    if (level) parts.push(`Student academic level: ${level}. Adjust wording and clarity for a ${level} learner, but never add content that is not in the source.`);
  } else {
    if (level) parts.push(`Student academic level: ${level}. Adjust rigor, depth, and terminology for a ${level} learner.`);
    if (specialty) parts.push(`Student field/speciality: ${specialty}. Connect explanations, worked examples, and clinical/technical framing to ${specialty} when helpful.`);
  }
  return parts.length ? `\n\nSTUDENT PERSONALIZATION:\n${parts.join(' ')}` : '';
}

export function modelIsConfigured() {
  const provider = String(process.env.AI_PROVIDER || 'auto').toLowerCase();
  return provider === 'ollama'
    ? Boolean(process.env.OLLAMA_BASE_URL)
    : provider === 'openrouter'
      ? Boolean(openRouterKeys().length || process.env.OLLAMA_BASE_URL)
    : provider === 'openai'
      ? Boolean(process.env.OPENAI_API_KEY)
      : Boolean(openRouterKeys().length || process.env.OLLAMA_BASE_URL || process.env.OPENAI_API_KEY);
}

function stripThinking(text) {
  return String(text || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

async function callOllama(messages, { json, temperature, localSystemAddendum = '' }) {
  const base = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/$/, '');
  const localMessages = localSystemAddendum
    ? messages.map((message, index) => (index === 0 && message.role === 'system' ? { ...message, content: message.content + localSystemAddendum } : message))
    : messages;
  const response = await fetch(`${base}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.OLLAMA_MODEL || DEFAULT_LOCAL_MODEL,
      messages: localMessages,
      stream: false,
      think: false,
      format: json ? 'json' : undefined,
      keep_alive: '15m',
      options: {
        temperature: Math.min(temperature, 0.2),
        top_p: 0.8,
        top_k: 20,
        repeat_penalty: 1.05,
        num_ctx: Number(process.env.OLLAMA_NUM_CTX) || 16384,
        num_predict: Number(process.env.OLLAMA_NUM_PREDICT) || 6144
      }
    }),
    signal: AbortSignal.timeout(LOCAL_MODEL_TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`Local model returned ${response.status}: ${(await response.text().catch(() => '')).slice(0, 200)}`);
  const data = await response.json();
  return stripThinking(data.message?.content) || null;
}

function isLimitError(status, body) {
  if (status === 402 || status === 429) return true;
  return status === 403 && /limit|credit|quota/i.test(JSON.stringify(body || {}));
}

async function callOpenAICompatible(messages, { json, temperature, useOpenRouter, apiKey: openRouterKey }) {
  const base = (useOpenRouter
    ? (process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1')
    : (process.env.AI_BASE_URL || 'https://api.openai.com/v1')).replace(/\/$/, '');
  const apiKey = useOpenRouter ? openRouterKey : process.env.OPENAI_API_KEY;
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` };
  if (useOpenRouter) {
    if (process.env.OPENROUTER_SITE_URL) headers['HTTP-Referer'] = process.env.OPENROUTER_SITE_URL;
    headers['X-Title'] = process.env.OPENROUTER_APP_NAME || 'OnTrack';
  }
  const response = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: useOpenRouter ? (process.env.OPENROUTER_MODEL || process.env.AI_MODEL || 'openai/gpt-4o-mini') : (process.env.AI_MODEL || 'gpt-4o-mini'),
      messages,
      temperature,
      ...(json ? { response_format: { type: 'json_object' } } : {})
    }),
    signal: AbortSignal.timeout(MODEL_TIMEOUT_MS)
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const error = new Error(`AI provider returned ${response.status}.`);
    error.status = response.status;
    error.limitHit = useOpenRouter && isLimitError(response.status, body);
    const resetsAt = Date.parse(body?.error?.metadata?.resets_at || '');
    error.resetsAt = Number.isFinite(resetsAt) ? resetsAt : 0;
    throw error;
  }
  const data = await response.json();
  return String(data.choices?.[0]?.message?.content || '').trim() || null;
}

/**
 * Same as completeWithModel, but also says which provider answered:
 * { text, provider: 'openrouter' | 'openai' | 'ollama' | null }.
 * Options: json, temperature, localSystemAddendum (appended to the system prompt
 * only when the local Qwen model is used).
 */
export async function completeWithModelInfo(messages, { json = false, temperature = 0.2, localSystemAddendum = '' } = {}) {
  const provider = String(process.env.AI_PROVIDER || 'auto').toLowerCase();
  if (!modelIsConfigured()) return { text: null, provider: null };
  const hasOllama = Boolean(process.env.OLLAMA_BASE_URL);
  const tryOllama = async reason => {
    if (!hasOllama) return { text: null, provider: null };
    try {
      if (reason) console.info(`Using local model ${process.env.OLLAMA_MODEL || DEFAULT_LOCAL_MODEL}: ${reason}`);
      return { text: await callOllama(messages, { json, temperature, localSystemAddendum }), provider: 'ollama' };
    } catch (error) {
      console.warn('Local model is unavailable; using the rule-based study fallback:', error.message);
      return { text: null, provider: null };
    }
  };

  if (provider === 'ollama' || (provider === 'auto' && !openRouterKeys().length && !process.env.OPENAI_API_KEY)) {
    return tryOllama('');
  }

  const useOpenRouter = provider === 'openrouter' || (provider === 'auto' && openRouterKeys().length > 0);
  if (!useOpenRouter) {
    try {
      const text = await callOpenAICompatible(messages, { json, temperature, useOpenRouter: false });
      if (text) return { text, provider: 'openai' };
      throw new Error('AI provider returned an empty answer.');
    } catch (error) {
      console.warn('Configured AI provider is unavailable; trying the local model:', error.message);
      return tryOllama('AI provider request failed');
    }
  }

  const keys = availableOpenRouterKeys();
  if (!keys.length) return tryOllama(openRouterKeys().length ? 'all OpenRouter keys reached their daily limit; waiting for reset' : 'no OpenRouter key set');
  for (const [index, apiKey] of keys.entries()) {
    try {
      const text = await callOpenAICompatible(messages, { json, temperature, useOpenRouter: true, apiKey });
      if (text) return { text, provider: 'openrouter' };
      throw new Error('AI provider returned an empty answer.');
    } catch (error) {
      const keyNumber = openRouterKeys().indexOf(apiKey) + 1;
      if (error.limitHit) {
        const until = error.resetsAt > Date.now() ? error.resetsAt : Date.now() + 60 * 60 * 1000;
        openRouterBlockedUntil.set(apiKey, until);
        console.warn(`OpenRouter key #${keyNumber} reached its limit until ${new Date(until).toISOString()}${index < keys.length - 1 ? '; trying the next key.' : '.'}`);
        continue;
      }
      console.warn(`OpenRouter key #${keyNumber} request failed:`, error.message);
      // Not a limit problem (network, timeout, bad answer): try the next key, then the local model.
    }
  }
  return tryOllama('OpenRouter keys are used up or unavailable');
}

export async function completeWithModel(messages, options = {}) {
  return (await completeWithModelInfo(messages, options)).text;
}

export function parseModelJson(text) {
  if (!text) return null;
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  try { return JSON.parse(cleaned); } catch { /* try extracting the JSON object */ }
  const first = cleaned.indexOf('{');
  const last = cleaned.lastIndexOf('}');
  if (first < 0 || last <= first) return null;
  try { return JSON.parse(cleaned.slice(first, last + 1)); } catch { return null; }
}

export async function transcribeWithOpenAI(dataUrl, filename = 'lecture.webm', browserTranscript = '') {
  const directTranscript = String(browserTranscript || '').trim().slice(0, 40000);
  if (directTranscript.length >= 25) {
    return directTranscript;
  }

  const match = /^data:([^;,]+)(?:;[^,]*)?;base64,([\s\S]+)$/i.exec(String(dataUrl || ''));
  if (!match) {
    throw Object.assign(new Error('The audio recording could not be read. Speak clearly or edit the captured transcript and retry.'), { status: 400 });
  }
  const mime = String(match[1] || 'audio/webm').toLowerCase();
  const base64Data = match[2];
  const bytes = Buffer.from(base64Data, 'base64');
  if (!bytes.length || bytes.length > 8 * 1024 * 1024) {
    throw Object.assign(new Error('Audio recordings must be smaller than 8 MB.'), { status: 413 });
  }

  if (process.env.OPENAI_API_KEY) {
    const file = new Blob([bytes], { type: mime });
    const form = new FormData();
    form.append('file', file, String(filename).slice(0, 180) || 'lecture.webm');
    form.append('model', process.env.TRANSCRIPTION_MODEL || 'whisper-1');
    const base = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
    const response = await fetch(`${base}/audio/transcriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: form,
      signal: AbortSignal.timeout(MODEL_TIMEOUT_MS)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(result.error?.message || `Transcription provider returned ${response.status}.`), { status: response.status });
    const text = String(result.text || '').trim().slice(0, 40000);
    if (text.length < 25) throw Object.assign(new Error('There was not enough clear speech in this recording to create a study set.'), { status: 422 });
    return text;
  }

  const transcriptionKey = availableOpenRouterKeys()[0];
  if (transcriptionKey) {
    const base = (process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/$/, '');
    const audioFormat = mime.includes('wav') ? 'wav' : mime.includes('mp3') || mime.includes('mpeg') ? 'mp3' : mime.includes('ogg') ? 'ogg' : 'webm';
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${transcriptionKey}`,
      'X-Title': process.env.OPENROUTER_APP_NAME || 'OnTrack'
    };
    const response = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: process.env.OPENROUTER_AUDIO_MODEL || 'google/gemini-2.0-flash-001',
        messages: [{
          role: 'user',
          content: [
            { type: 'text', text: 'Transcribe this lecture audio accurately word-for-word. Output only the clean spoken transcript without commentary.' },
            { type: 'input_audio', input_audio: { data: base64Data, format: audioFormat } }
          ]
        }],
        temperature: 0.1
      }),
      signal: AbortSignal.timeout(MODEL_TIMEOUT_MS)
    });
    const result = await response.json().catch(() => ({}));
    if (response.ok) {
      const text = String(result.choices?.[0]?.message?.content || '').trim().slice(0, 40000);
      if (text.length >= 25) return text;
    }
  }

  throw Object.assign(new Error('Could not transcribe the recorded audio. Try speaking closer to the mic, or edit the live transcript box before creating the set.'), { status: 422 });
}

const VIDEO_TRANSCRIPT_PROMPT = 'Transcribe everything the speaker says in this lecture video, in the language spoken, as plain text paragraphs with punctuation. Add short text that is shown on screen (slide titles, definitions, formulas) in square brackets where it appears. Output only the transcript: no summary, no comments, no timestamps, and nothing that is not said or shown in the video.';

async function transcribeYouTubeWithGoogle(videoUrl) {
  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return '';
  // Free-tier models are sometimes busy (503/429), so a few models are tried in turn.
  // Flash-Lite is fast and good enough for transcribing; the larger models are backups.
  const models = [...new Set([process.env.GEMINI_VIDEO_MODEL, 'gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-flash-latest'].filter(Boolean))];
  const deadline = Date.now() + (Number(process.env.VIDEO_TRANSCRIPT_BUDGET_MS) || 200_000);
  for (const model of models) {
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      const remaining = deadline - Date.now();
      if (remaining < 15_000) return '';
      try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ file_data: { file_uri: videoUrl } }, { text: VIDEO_TRANSCRIPT_PROMPT }] }],
            // Low video resolution: speech is what matters, and it uses far fewer free-tier tokens.
            generationConfig: { temperature: 0, mediaResolution: 'MEDIA_RESOLUTION_LOW', maxOutputTokens: 32768 }
          }),
          signal: AbortSignal.timeout(Math.min(remaining, Number(process.env.VIDEO_TRANSCRIPT_TIMEOUT_MS) || 150_000))
        });
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          console.warn(`Gemini ${model} could not read the video: ${response.status} ${String(body?.error?.message || '').slice(0, 160)}`);
          if ((response.status === 503 || response.status === 500) && attempt === 1) { await new Promise(resolve => setTimeout(resolve, 3000)); continue; }
          break;
        }
        const text = (body.candidates?.[0]?.content?.parts || []).filter(part => !part.thought).map(part => part.text || '').join('').replace(/^```\w*\s*|\s*```$/g, '').trim();
        if (text.length >= 200) { console.info(`Video transcript written by Gemini ${model} (${text.length} characters).`); return text.slice(0, 40000); }
        console.warn(`Gemini ${model} transcript came back too short.`);
        break;
      } catch (error) {
        console.warn(`Gemini ${model} could not read the video:`, error.message);
        break;
      }
    }
  }
  return '';
}

/**
 * Gets a lecture transcript by sending the YouTube link to a video model on OpenRouter
 * (Gemini on Google AI Studio watches the video). Used when YouTube does not let the app
 * download the captions. Tries each OpenRouter key in order; returns '' if none works.
 */
export async function transcribeYouTubeWithModel(videoUrl) {
  // 1) Free option: Google's own Gemini API (free tier reads up to 8 hours of public YouTube video a day).
  const googleText = await transcribeYouTubeWithGoogle(videoUrl);
  if (googleText) return googleText;
  // 2) OpenRouter (needs a paid account balance for video).
  const base = (process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/$/, '');
  const timeoutMs = Number(process.env.VIDEO_TRANSCRIPT_TIMEOUT_MS) || 180_000;
  for (const apiKey of availableOpenRouterKeys()) {
    const keyNumber = openRouterKeys().indexOf(apiKey) + 1;
    try {
      const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}`, 'X-Title': process.env.OPENROUTER_APP_NAME || 'OnTrack' };
      if (process.env.OPENROUTER_SITE_URL) headers['HTTP-Referer'] = process.env.OPENROUTER_SITE_URL;
      const response = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: process.env.OPENROUTER_VIDEO_MODEL || '~google/gemini-flash-latest',
          temperature: 0,
          messages: [{
            role: 'user',
            content: [
              { type: 'text', text: VIDEO_TRANSCRIPT_PROMPT },
              { type: 'video_url', video_url: { url: videoUrl } }
            ]
          }]
        }),
        signal: AbortSignal.timeout(timeoutMs)
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (/requires at least .* balance for video/i.test(String(body?.error?.message || ''))) {
          // Not a daily-limit problem: OpenRouter only reads videos for accounts with at least $1 of credit.
          console.warn(`Video reading needs at least $1 of OpenRouter credit on the account of key #${keyNumber}; add credit at https://openrouter.ai/settings/credits.`);
        } else if (isLimitError(response.status, body)) {
          const resetsAt = Date.parse(body?.error?.metadata?.resets_at || '');
          openRouterBlockedUntil.set(apiKey, Number.isFinite(resetsAt) && resetsAt > Date.now() ? resetsAt : Date.now() + 60 * 60 * 1000);
          console.warn(`OpenRouter key #${keyNumber} reached its limit while reading the video; trying the next key.`);
        } else {
          console.warn(`Video transcript with OpenRouter key #${keyNumber} failed: ${response.status} ${String(body?.error?.message || '').slice(0, 200)}`);
        }
        continue;
      }
      const text = String(body.choices?.[0]?.message?.content || '').replace(/^```\w*\s*|\s*```$/g, '').trim();
      if (text.length >= 200) return text.slice(0, 40000);
      console.warn(`Video transcript with OpenRouter key #${keyNumber} came back too short.`);
    } catch (error) {
      console.warn(`Video transcript with OpenRouter key #${keyNumber} failed:`, error.message);
    }
  }
  return '';
}
