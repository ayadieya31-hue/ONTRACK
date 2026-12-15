import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Sidebar from '../components/Sidebar.jsx';
import TopBar from '../components/TopBar.jsx';
import Icon from '../components/Icon.jsx';
import '../styles/explainer-video.css';

import { apiRequest as request } from '../api/client.js';
import { hasPlan } from '../utils/plans.js';
const styles = [
  ['professional', 'Professional', 'Clear and structured'],
  ['teacher', 'Teacher', 'Friendly with examples'],
  ['quick-guide', 'Quick Guide', 'Concise and focused'],
  ['storyteller', 'Storyteller', 'Engaging and narrative'],
  ['comedy', 'Light and fun', 'A little playful'],
  ['deep-dive', 'Deep Dive', 'Detailed and thorough'],
  ['other', 'Other', 'A style you describe']
];
const lengths = [
  [5, '5 seconds', 'Short visual explainer'],
  [10, '10 seconds', 'Balanced visual overview'],
  [15, '15 seconds', 'More room for key ideas']
];
const themes = [
  ['clean', 'Clean', '#f8f7f1', '#222'],
  ['dark-pro', 'Dark Pro', '#202124', '#fff'],
  ['blackboard', 'Blackboard', '#20251f', '#f5f0df'],
  ['minimal', 'Minimal', '#fff', '#252525'],
  ['warm', 'Warm', '#fff3df', '#493124'],
  ['custom', 'Custom', '#f5edff', '#30223b']
];
const themeStyle = (theme, customBg, customInk) =>
  theme === 'custom' ? ['custom', 'Custom', customBg, customInk] : themes.find(item => item[0] === theme) || themes[0];
const escapeSvgText = value =>
  String(value || '').replace(
    /[&<>"']/g,
    char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]
  );
function makeVideoPoster(video, background, foreground) {
  const title = escapeSvgText(video?.scenes?.[0]?.heading || video?.title || 'Your explainer lesson');
  const bg = /^#[0-9a-f]{6}$/i.test(background) ? background : '#f8f7f1';
  const fg = /^#[0-9a-f]{6}$/i.test(foreground) ? foreground : '#222222';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${bg}"/><stop offset="1" stop-color="#eee9f2"/></linearGradient></defs><rect width="1280" height="720" fill="url(#g)"/><circle cx="640" cy="360" r="250" fill="none" stroke="${fg}" stroke-opacity=".08" stroke-width="2"/><circle cx="640" cy="360" r="185" fill="none" stroke="#aa72bd" stroke-opacity=".25" stroke-width="3"/><rect x="110" y="140" width="1060" height="440" rx="34" fill="#fff" fill-opacity=".9"/><text x="160" y="220" font-family="Arial,sans-serif" font-size="22" font-weight="700" letter-spacing="4" fill="#8b6395">ONTRACK · EXPLAINER</text><text x="160" y="320" font-family="Georgia,serif" font-size="50" fill="${fg}">${title}</text><g transform="translate(160 390)"><rect width="245" height="105" rx="22" fill="#ead5f3"/><rect x="285" width="245" height="105" rx="22" fill="#c8eff0"/><rect x="570" width="245" height="105" rx="22" fill="#c2f28b"/><path d="M250 52h28m-9-10 10 10-10 10M535 52h28m-9-10 10 10-10 10" fill="none" stroke="${fg}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="122" cy="52" r="22" fill="#fff"/><circle cx="407" cy="52" r="22" fill="#fff"/><circle cx="692" cy="52" r="22" fill="#fff"/><text x="160" y="555" font-family="Arial,sans-serif" font-size="19" fill="#77736b">Press play to watch your generated video</text></g><circle cx="1060" cy="515" r="40" fill="#191817"/><path d="m1051 495 29 20-29 20z" fill="#fff"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// Access is guarded by <ProtectedRoute> in App.jsx.
export default function ExplainerVideoPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const linkedSetId = searchParams.get('setId') || '';
  const savedVideoKey = `ontrack-explainer-video:${user?.id || user?._id || user?.email || 'account'}`;
  const [step, setStep] = useState(1);
  const [mode, setMode] = useState('materials');
  const [materials, setMaterials] = useState([]);
  const [sets, setSets] = useState([]);
  const [selectedMaterials, setSelectedMaterials] = useState([]);
  const [selectedHighlights, setSelectedHighlights] = useState([]);
  const [topic, setTopic] = useState('');
  const [search, setSearch] = useState('');
  const [videoType, setVideoType] = useState('classic');
  const [style, setStyle] = useState('teacher');
  const [customStyle, setCustomStyle] = useState('');
  const [length, setLength] = useState(10);
  const [theme, setTheme] = useState('clean');
  const [customBg, setCustomBg] = useState('#f5edff');
  const [customInk, setCustomInk] = useState('#30223b');
  const [language, setLanguage] = useState('English');
  const [videoReady, setVideoReady] = useState(false);
  const [acknowledgeCost, setAcknowledgeCost] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [uploadBusy, setUploadBusy] = useState(false);
  const [video, setVideo] = useState(null);
  const [videoPlaybackError, setVideoPlaybackError] = useState('');
  const [sceneIndex, setSceneIndex] = useState(0);
  const [isPlayingSlides, setIsPlayingSlides] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const wizardBodyRef = useRef(null);
  const linkedSet = useMemo(
    () => sets.find(set => String(set._id || set.id) === linkedSetId) || null,
    [sets, linkedSetId]
  );

  useEffect(() => {
    if (wizardBodyRef.current) wizardBodyRef.current.scrollTop = 0;
  }, [step]);

  useEffect(() => {
    Promise.allSettled([
      request('/api/materials'),
      request('/api/study-sets'),
      request('/api/explainer-videos/status')
    ]).then(([library, studySets, provider]) => {
      if (library.status === 'fulfilled') setMaterials(library.value);
      else setError(library.reason.message);
      if (studySets.status === 'fulfilled') setSets(studySets.value);
      else setError(studySets.reason.message);
      if (provider.status === 'fulfilled') setVideoReady(Boolean(provider.value.mp4Configured));
    });
    try {
      const saved = JSON.parse(localStorage.getItem(savedVideoKey) || 'null');
      if (saved?.scenes?.length && (saved?.videoUrl || saved?.renderMode === 'interactive-slides')) setVideo(saved);
    } catch {
      /* ignore invalid local playback data */
    }
  }, [savedVideoKey]);

  useEffect(() => {
    if (!linkedSet) return;
    setMode('study-set');
    setTopic(current => current || linkedSet.title || '');
  }, [linkedSet]);

  const highlights = useMemo(
    () =>
      sets.flatMap(set =>
        (set.cards || [])
          .filter(card => card.starred)
          .map((card, index) => ({
            key: `${set._id || set.id}-${card._id || index}`,
            setTitle: set.title,
            prompt: card.prompt,
            answer: card.answer
          }))
      ),
    [sets]
  );
  const filteredMaterials = useMemo(
    () => materials.filter(item => item.filename.toLowerCase().includes(search.toLowerCase())),
    [materials, search]
  );
  const canContinueSource =
    mode === 'topic'
      ? topic.trim().length >= 3
      : mode === 'materials'
        ? selectedMaterials.length > 0
        : mode === 'study-set'
          ? Boolean(linkedSet)
          : selectedHighlights.length > 0;
  const currentTheme = themeStyle(video?.theme || theme, video?.customBg || customBg, video?.customInk || customInk);
  const [, , posterBackground, posterInk] = currentTheme;
  const videoPoster = useMemo(
    () => makeVideoPoster(video, posterBackground, posterInk),
    [video, posterBackground, posterInk]
  );
  const videoTypeLabel =
    videoType === 'classic'
      ? 'Classic Explainer'
      : videoType === 'animated'
        ? 'Animated Explainer'
        : 'Animated Conversation';
  const previewTitle =
    topic.trim() ||
    (mode === 'study-set'
      ? linkedSet?.title
      : mode === 'materials' && selectedMaterials.length === 1
        ? materials.find(item => selectedMaterials.includes(item._id || item.id))?.filename?.replace(/\.[^.]+$/, '')
        : mode === 'highlights'
          ? highlights.find(item => selectedHighlights.includes(item.key))?.prompt
          : '') ||
    'Your Explainer Video Title';
  const previewDetail = (() => {
    if (step === 4) return `${styles.find(item => item[0] === style)?.[1] || 'Teacher'} · ${length}s · ${language}`;
    if (step === 3) return `${videoTypeLabel} · choose a presentation style`;
    if (step === 2) {
      if (mode === 'topic')
        return topic.trim() ? `Topic selected · ${topic.trim()}` : 'Enter a topic to shape your lesson.';
      if (mode === 'study-set') return linkedSet ? `Using study set · ${linkedSet.title}` : 'Loading your study set…';
      if (mode === 'materials')
        return selectedMaterials.length
          ? `${selectedMaterials.length} source${selectedMaterials.length === 1 ? '' : 's'} selected`
          : 'Choose materials to ground your lesson.';
      return selectedHighlights.length
        ? `${selectedHighlights.length} highlighted card${selectedHighlights.length === 1 ? '' : 's'} selected`
        : 'Choose starred cards to shape your lesson.';
    }
    if (mode === 'topic') return topic.trim() ? `Topic · ${topic.trim()}` : 'Add a topic to shape your lesson.';
    if (mode === 'study-set') return linkedSet ? `Source · ${linkedSet.title}` : 'Loading your study set…';
    if (mode === 'materials')
      return selectedMaterials.length
        ? `${selectedMaterials.length} source${selectedMaterials.length === 1 ? '' : 's'} selected`
        : 'Choose saved materials to ground your lesson.';
    return selectedHighlights.length
      ? `${selectedHighlights.length} highlighted card${selectedHighlights.length === 1 ? '' : 's'} selected`
      : 'Choose starred cards to shape your lesson.';
  })();

  useEffect(() => {
    setVideoPlaybackError('');
    setSceneIndex(0);
    setIsPlayingSlides(false);
    window.speechSynthesis?.cancel();
  }, [video?.id, video?.videoUrl]);

  useEffect(
    () => () => {
      window.speechSynthesis?.cancel();
    },
    []
  );

  useEffect(() => {
    if (!isPlayingSlides || !video?.scenes?.length || video.videoUrl) return undefined;
    const current = video.scenes[sceneIndex];
    if (!current) return undefined;

    let cancelled = false;
    const advance = () => {
      if (cancelled) return;
      if (sceneIndex + 1 < video.scenes.length) {
        setSceneIndex(i => i + 1);
      } else {
        setIsPlayingSlides(false);
      }
    };

    if (voiceOn && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(`${current.heading}. ${current.narration}`);
      utterance.rate = 1.02;
      utterance.onend = () => window.setTimeout(advance, 450);
      utterance.onerror = () => window.setTimeout(advance, 4500);
      window.speechSynthesis.speak(utterance);
      return () => {
        cancelled = true;
        window.speechSynthesis.cancel();
      };
    }

    const timer = window.setTimeout(advance, 5000);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isPlayingSlides, sceneIndex, video, voiceOn]);

  function toggleSelected(id, setItems) {
    setItems(items => (items.includes(id) ? items.filter(item => item !== id) : [...items, id]));
  }
  async function uploadMaterial(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setError('Choose a file smaller than 8 MB.');
      event.target.value = '';
      return;
    }
    setUploadBusy(true);
    setError('');
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = '';
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const content = `data:${file.type || 'application/octet-stream'};base64,${btoa(binary)}`;
      await request('/api/materials', {
        method: 'POST',
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type || 'application/octet-stream',
          content,
          source: 'upload'
        })
      });
      setMaterials(await request('/api/materials'));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadBusy(false);
      event.target.value = '';
    }
  }

  async function getSourceText() {
    if (mode === 'topic') return { sourceText: '', topic: topic.trim() };
    if (mode === 'study-set' && linkedSet) {
      const cleanNotes = String(linkedSet.notes || '')
        .replace(/<(?:br|\/p|\/div|\/h[1-6]|\/li)\s*\/?>/gi, '\n')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&nbsp;/gi, ' ')
        .replace(/\s+\n/g, '\n')
        .trim();
      const cards = (linkedSet.cards || [])
        .map(card => [card.prompt, card.answer].filter(Boolean).join('\n'))
        .filter(Boolean);
      const sourceText = [
        `Study set: ${linkedSet.title || 'Study set'}`,
        linkedSet.course ? `Course: ${linkedSet.course}` : '',
        linkedSet.description || '',
        cleanNotes,
        cards.length ? `Flashcards:\n${cards.join('\n\n')}` : ''
      ]
        .filter(Boolean)
        .join('\n\n')
        .slice(0, 24000);
      return { topic: topic.trim() || linkedSet.title || 'Study set', sourceText };
    }
    if (mode === 'highlights') {
      const selected = highlights.filter(item => selectedHighlights.includes(item.key));
      return {
        topic: topic.trim() || selected[0]?.prompt || 'Key ideas',
        sourceText: selected.map(item => `${item.setTitle}\n${item.prompt}\n${item.answer}`).join('\n\n')
      };
    }
    const chosen = materials.filter(item => selectedMaterials.includes(item._id || item.id));
    const contents = await Promise.all(chosen.map(item => request(`/api/materials/${item._id || item.id}`)));
    return {
      topic: topic.trim() || chosen.map(item => item.filename.replace(/\.[^.]+$/, '')).join(', '),
      sourceText: contents.map(item => `${item.filename}\n${item.content || ''}`).join('\n\n')
    };
  }
  async function createVideo() {
    setBusy(true);
    setStep(6);
    setError('');
    try {
      const source =
        mode === 'materials'
          ? {
              topic:
                topic.trim() ||
                materials
                  .filter(item => selectedMaterials.includes(item._id || item.id))
                  .map(item => item.filename.replace(/\.[^.]+$/, ''))
                  .join(', '),
              materialIds: selectedMaterials
            }
          : await getSourceText();
      const result = await request('/api/explainer-videos/generate', {
        method: 'POST',
        body: JSON.stringify({
          title: topic.trim() || source.topic || 'My Explainer Video',
          topic: source.topic,
          materialIds: source.materialIds,
          sourceText: source.sourceText,
          videoType,
          style: style === 'other' ? customStyle.trim() || 'Friendly and clear' : style,
          duration: length,
          theme,
          customBg,
          customInk,
          language
        })
      });
      setVideo(result.video);
      setStep(5);
      localStorage.setItem(savedVideoKey, JSON.stringify(result.video));
    } catch (err) {
      setStep(4);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  function closeVideo() {
    setVideo(null);
    setStep(1);
    if (linkedSetId) navigate(`/app/sets/${encodeURIComponent(linkedSetId)}?tab=video`);
  }
  async function sendExplainerChat(event) {
    event.preventDefault();
    const question = chatInput.trim();
    if (!question || chatBusy) return;
    setChatInput('');
    setChatMessages(messages => [...messages, { role: 'user', content: question }]);
    setChatBusy(true);
    const videoContext = video
      ? `Video: ${video.title}\nSummary: ${video.summary}\nLesson outline: ${(video.scenes || []).map(scene => `${scene.heading}: ${scene.narration}`).join(' ')}`
      : `Explainer video topic: ${topic || 'the topic I am studying'}`;
    try {
      const result = await request('/api/tutor/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: `Use this explainer video as context. ${videoContext}\n\nStudent question: ${question}`
        })
      });
      setChatMessages(messages => [
        ...messages,
        { role: 'assistant', content: result.reply || 'I could not prepare an answer just now. Please try again.' }
      ]);
    } catch (error) {
      setChatMessages(messages => [
        ...messages,
        { role: 'assistant', content: error.message || 'Chat could not connect. Please try again.' }
      ]);
    } finally {
      setChatBusy(false);
    }
  }
  function downloadLesson() {
    if (!video) return;
    const script = `${video.title}\n${video.summary}\n\n${video.scenes.map((scene, index) => `Scene ${index + 1}: ${scene.heading}\n${scene.narration}\nVisual: ${scene.visual}`).join('\n\n')}`;
    const url = URL.createObjectURL(new Blob([script], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${video.title.replace(/[^a-z0-9-]+/gi, '-').replace(/^-|-$/g, '') || 'ontrack-explainer'}-transcript.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const chatWidget = chatOpen ? (
    <aside className="platform-chat-panel explainer-chat-panel" aria-label="Chat about your explainer video">
      <div className="chat-panel-header">
        <button type="button" className="chat-title">
          Chat⌄
        </button>
        <span />
        <button
          type="button"
          aria-label="New chat"
          onClick={() => {
            setChatMessages([]);
            setChatInput('');
          }}
        >
          ＋
        </button>
        <button type="button" aria-label="Close chat" onClick={() => setChatOpen(false)}>
          ⇥
        </button>
      </div>
      <div className="chat-panel-body">
        <img src="/assets/ontrack/mascot-mark.svg" alt="" />
        <h2>How can I help?</h2>
        <p>Ask about this video, its key ideas, or an example.</p>
        {chatMessages.length ? (
          <div className="explainer-chat-messages" aria-live="polite">
            {chatMessages.map((message, index) => (
              <p className={message.role} key={`${message.role}-${index}`}>
                {message.content}
              </p>
            ))}
            {chatBusy && <p className="assistant">Sparky is thinking…</p>}
          </div>
        ) : (
          <div className="chat-suggestions">
            <button type="button" onClick={() => setChatInput('Explain the main idea in this video')}>
              Explain the main idea
            </button>
            <button type="button" onClick={() => setChatInput('Give me an example from this lesson')}>
              Give me an example
            </button>
            <button type="button" onClick={() => setChatInput('Quiz me on this video')}>
              Quiz me on this video
            </button>
          </div>
        )}
      </div>
      <form className="chat-panel-form" onSubmit={sendExplainerChat}>
        <textarea
          rows="2"
          value={chatInput}
          onChange={event => setChatInput(event.target.value)}
          placeholder="Ask your AI tutor anything…"
        />
        <button type="submit" aria-label="Send message" disabled={chatBusy || !chatInput.trim()}>
          {chatBusy ? '…' : '↑'}
        </button>
        <div>
          <button type="button" onClick={() => setChatInput('Explain the key ideas in this video')}>
            ⌁ Guided
          </button>
        </div>
      </form>
    </aside>
  ) : (
    <button
      type="button"
      className="studyset-chat-rail"
      aria-label="Open Sparky chat"
      onClick={event => {
        event.preventDefault();
        event.stopPropagation();
        setChatOpen(true);
      }}
    >
      <img src="/assets/ontrack/mascot-mark.svg" alt="" />
      <span>Chat</span>
    </button>
  );

  if (step === 6)
    return (
      <div className="platform-shell student-app-shell explainer-shell">
        <Sidebar />
        <main className="platform-main">
          <TopBar context="Create Explainer Video" />
          <section className="explainer-generating">
            <span className="explainer-spinner" />
            <h1>Rendering your video</h1>
            <p>OnTrack is creating the lesson outline and sending the visuals to the video renderer.</p>
            <small>Video rendering can take several minutes. Keep this page open until it finishes.</small>
          </section>
        </main>
      </div>
    );

  if (step === 5 && video) {
    const scenesList = Array.isArray(video.scenes) ? video.scenes : [];
    const activeScene = scenesList[sceneIndex] || scenesList[0];
    const isMp4 = Boolean(video.videoUrl);
    return (
      <div className={`platform-shell student-app-shell explainer-shell ${chatOpen ? 'chat-open' : 'chat-closed'}`}>
        <Sidebar />
        <main className="platform-main">
          <TopBar context={video.title} />
          <section
            className="explainer-result"
            style={{ '--scene-bg': currentTheme[2], '--scene-fg': currentTheme[3] }}
          >
            <div className="explainer-result-layout">
              <div className="explainer-result-main">
                <div className="explainer-result-top">
                  <div>
                    <p className="studio-eyebrow">ONTRACK · EXPLAINER VIDEO</p>
                    <h1>{video.title}</h1>
                    <p>{video.summary}</p>
                  </div>
                  <button type="button" className="quiet-button" onClick={closeVideo}>
                    <Icon name="close" size={16} /> Exit
                  </button>
                </div>
                {isMp4 ? (
                  <div className="explainer-rendered-video">
                    {videoPlaybackError && (
                      <div className="explainer-video-error" role="alert">
                        <b>This video couldn’t play.</b>
                        <span>{videoPlaybackError}</span>
                        <button type="button" onClick={() => setVideoPlaybackError('')}>
                          Try again
                        </button>
                      </div>
                    )}
                    <video
                      controls
                      playsInline
                      preload="metadata"
                      poster={videoPoster}
                      src={video.videoUrl}
                      onError={() =>
                        setVideoPlaybackError(
                          'Check your connection, then try playing the video again. You can still use the lesson outline below.'
                        )
                      }
                    ></video>
                  </div>
                ) : (
                  <div
                    className={`explainer-player theme-${video.theme || theme}`}
                    style={
                      (video.theme || theme) === 'custom'
                        ? { '--scene-bg': video.customBg || customBg, '--scene-fg': video.customInk || customInk }
                        : undefined
                    }
                  >
                    <span className="explainer-scene-count">
                      SCENE {sceneIndex + 1} OF {Math.max(1, scenesList.length)}
                    </span>
                    <div className="explainer-scene-art">
                      <span className="scene-orbit" aria-hidden="true" />
                      <span className="scene-orbit orbit-two" aria-hidden="true" />
                      <div className="scene-card-visual">
                        <Icon
                          name={
                            video.videoType === 'conversation'
                              ? 'chat'
                              : video.videoType === 'animated'
                                ? 'sparkles'
                                : 'play'
                          }
                          size={42}
                        />
                      </div>
                      {activeScene?.visual && <small>{activeScene.visual}</small>}
                    </div>
                    <div className="explainer-scene-copy" key={sceneIndex}>
                      <span>{(video.style || 'TEACHER').toUpperCase()} MODE</span>
                      <h2>{activeScene?.heading || video.title}</h2>
                      <p>{activeScene?.narration}</p>
                    </div>
                    <div className="explainer-timeline">
                      <span
                        style={{ width: `${Math.round(((sceneIndex + 1) / Math.max(1, scenesList.length)) * 100)}%` }}
                      />
                    </div>
                    <div className="explainer-video-controls">
                      <button
                        type="button"
                        aria-label="Previous scene"
                        disabled={sceneIndex === 0}
                        onClick={() => {
                          setIsPlayingSlides(false);
                          window.speechSynthesis?.cancel();
                          setSceneIndex(i => Math.max(0, i - 1));
                        }}
                      >
                        <Icon name="chevronLeft" size={17} />
                      </button>
                      <button
                        type="button"
                        className="explainer-play"
                        onClick={() => {
                          if (isPlayingSlides) {
                            window.speechSynthesis?.cancel();
                            setIsPlayingSlides(false);
                          } else {
                            setIsPlayingSlides(true);
                          }
                        }}
                      >
                        <Icon name={isPlayingSlides ? 'pause' : 'play'} size={16} />{' '}
                        {isPlayingSlides ? 'Pause Lesson' : 'Play Narrated'}
                      </button>
                      <button
                        type="button"
                        aria-label="Next scene"
                        disabled={sceneIndex + 1 >= scenesList.length}
                        onClick={() => {
                          setIsPlayingSlides(false);
                          window.speechSynthesis?.cancel();
                          setSceneIndex(i => Math.min(scenesList.length - 1, i + 1));
                        }}
                      >
                        <Icon name="chevronRight" size={17} />
                      </button>
                      <label>
                        <input type="checkbox" checked={voiceOn} onChange={e => setVoiceOn(e.target.checked)} /> Voice
                        narration
                      </label>
                    </div>
                  </div>
                )}
                {video.providerNotice && (
                  <div className="explainer-note" style={{ marginTop: 12 }}>
                    Interactive narrated storyboard active ({video.providerNotice})
                  </div>
                )}
                <div className="explainer-result-footer">
                  <span>
                    {video.style} · {video.duration}s · {video.language} ·{' '}
                    {isMp4 ? 'Rendered MP4 by fal.ai' : 'Interactive Narrated Explainer'}
                  </span>
                  <button
                    type="button"
                    className="quiet-button"
                    onClick={() => {
                      window.speechSynthesis?.cancel();
                      setVideo(null);
                      setStep(4);
                    }}
                  >
                    Edit settings
                  </button>
                  {isMp4 && (
                    <a className="quiet-button" href={video.videoUrl} target="_blank" rel="noreferrer" download>
                      <Icon name="download" size={15} /> Download MP4
                    </a>
                  )}
                  <button type="button" className="quiet-button" onClick={downloadLesson}>
                    <Icon name="fileText" size={15} /> Transcript
                  </button>
                </div>
                <details className="explainer-transcript">
                  <summary>View lesson outline</summary>
                  {scenesList.map((scene, index) => (
                    <article key={`${video.id}-${index}`}>
                      <h2>{scene.heading}</h2>
                      <p>{scene.narration}</p>
                      <small>{scene.visual}</small>
                    </article>
                  ))}
                </details>
              </div>
              <aside className="explainer-related-tools">
                <h2>Master this topic</h2>
                <p>Keep learning with a study tool made for this lesson.</p>
                {[
                  ['Tutor session', 'Learn with a tutor', 'chat', 'related-lilac', 'chat'],
                  [
                    'Flashcards',
                    'Practice key ideas',
                    'cards',
                    'related-green',
                    linkedSetId
                      ? `/app/sets/${encodeURIComponent(linkedSetId)}?tab=flashcards`
                      : '/app/tools/flashcards'
                  ],
                  [
                    'Practice quiz',
                    'Check what you know',
                    'check',
                    'related-blue',
                    linkedSetId ? `/app/sets/${encodeURIComponent(linkedSetId)}?tab=quiz` : '/app/tools/quiz'
                  ]
                ].map(([title, copy, icon, color, path]) => {
                  const cardContent = (
                    <>
                      <span className={color}>
                        <Icon name={icon} size={31} />
                      </span>
                      <span>
                        <b>{title}</b>
                        <small>{copy}</small>
                      </span>
                      <Icon name="arrowRight" size={16} />
                    </>
                  );
                  return path === 'chat' ? (
                    <button
                      className="explainer-related-card"
                      type="button"
                      key={title}
                      onClick={() => setChatOpen(true)}
                    >
                      {cardContent}
                    </button>
                  ) : (
                    <a className="explainer-related-card" href={path} key={title}>
                      {cardContent}
                    </a>
                  );
                })}
              </aside>
            </div>
          </section>
        </main>
        {chatWidget}
      </div>
    );
  }

  return (
    <div className={`platform-shell student-app-shell explainer-shell ${chatOpen ? 'chat-open' : 'chat-closed'}`}>
      <Sidebar />
      <main className="platform-main">
        <TopBar context="Create Explainer Video" />
        <div className="explainer-wizard">
          <header className="explainer-wizard-header">
            <div className="explainer-title">
              <span>
                <Icon name="play" size={20} />
              </span>
              <div>
                <p className="studio-eyebrow">ONTRACK STUDY TOOLS</p>
                <h1>Create Explainer Video</h1>
              </div>
            </div>
            <button
              type="button"
              className="quiet-button"
              onClick={() =>
                linkedSetId ? navigate(`/app/sets/${encodeURIComponent(linkedSetId)}?tab=video`) : navigate('/app')
              }
            >
              <Icon name="close" size={16} /> Exit
            </button>
          </header>
          <div className="explainer-wizard-body" ref={wizardBodyRef}>
            <section className="explainer-builder">
              {error && (
                <div className="explainer-error" role="alert">
                  {error}
                  <button type="button" onClick={() => setError('')}>
                    Dismiss
                  </button>
                </div>
              )}
              <div className="explainer-step-label">{step <= 4 ? `Step ${step} of 4` : 'Your lesson'}</div>
              {step === 1 && (
                <>
                  <h2>How would you like to create your Explainer Video?</h2>
                  <div className="explainer-create-options">
                    {linkedSet && (
                      <button
                        type="button"
                        className={`explainer-option ${mode === 'study-set' ? 'selected' : ''}`}
                        onClick={() => setMode('study-set')}
                      >
                        <span>
                          <Icon name="bookOpen" size={22} />
                        </span>
                        <b>Use {linkedSet.title}</b>
                        <small>
                          Build a lesson from this set’s notes and {linkedSet.cards?.length || 0} flashcards.
                        </small>
                      </button>
                    )}
                    {[
                      [
                        'materials',
                        'Create from Materials',
                        'Generate a source-based lesson from your saved notes and study files.',
                        'fileText'
                      ],
                      [
                        'topic',
                        'Create from Topic',
                        'Enter a topic you want to learn, then choose your presentation style.',
                        'sparkles'
                      ],
                      [
                        'highlights',
                        'Create from Highlights',
                        'Build a focused explanation from starred flashcards in your study sets.',
                        'edit'
                      ]
                    ].map(([id, label, copy, icon]) => (
                      <button
                        key={id}
                        type="button"
                        className={`explainer-option ${mode === id ? 'selected' : ''}`}
                        onClick={() => setMode(id)}
                      >
                        <span>
                          <Icon name={icon} size={22} />
                        </span>
                        <b>{label}</b>
                        <small>{copy}</small>
                      </button>
                    ))}
                  </div>
                  <label className="explainer-topic-field">
                    Lesson title or topic
                    <input
                      value={topic}
                      onChange={event => setTopic(event.target.value)}
                      placeholder={
                        mode === 'topic' ? 'e.g. How functions work' : 'Optional: focus this video on a topic'
                      }
                      maxLength={240}
                    />
                  </label>
                </>
              )}
              {step === 2 && (
                <>
                  <h2>
                    {mode === 'materials'
                      ? 'Select your materials'
                      : mode === 'highlights'
                        ? 'Choose your highlights'
                        : mode === 'study-set'
                          ? 'Use this study set'
                          : 'Choose a topic'}
                  </h2>
                  <p className="explainer-step-copy">
                    {mode === 'materials'
                      ? 'Select one or more saved materials to ground your explanation.'
                      : mode === 'highlights'
                        ? 'Choose starred cards. You can focus them around a topic.'
                        : mode === 'study-set'
                          ? 'This lesson will be grounded in the set notes and flashcard prompts and answers.'
                          : 'Add a clear topic and OnTrack will build a lesson around it.'}
                  </p>
                  {mode === 'topic' ? (
                    <label className="explainer-topic-field">
                      What would you like to learn?
                      <input
                        autoFocus
                        value={topic}
                        onChange={event => setTopic(event.target.value)}
                        placeholder="e.g. The difference between threads and processes"
                        maxLength={240}
                      />
                    </label>
                  ) : mode === 'study-set' ? (
                    <article className="explainer-linked-set-card">
                      <span>
                        <Icon name="bookOpen" size={26} />
                      </span>
                      <div>
                        <b>{linkedSet?.title || 'Loading study set…'}</b>
                        <small>
                          {linkedSet?.course || 'Study set'} · {linkedSet?.cards?.length || 0} flashcards
                        </small>
                        <p>
                          {String(
                            linkedSet?.notes || linkedSet?.description || 'This set’s flashcards will guide the lesson.'
                          ).slice(0, 420)}
                        </p>
                      </div>
                    </article>
                  ) : mode === 'materials' ? (
                    <>
                      <div className="explainer-material-toolbar">
                        <input
                          type="search"
                          value={search}
                          onChange={event => setSearch(event.target.value)}
                          placeholder="Search materials…"
                        />
                        <label className="quiet-button">
                          ＋ Upload new material
                          <input type="file" hidden accept=".pdf,.pptx,.docx,.txt,.md,.csv" onChange={uploadMaterial} />
                        </label>
                      </div>
                      {uploadBusy && <p className="explainer-step-copy">Adding material…</p>}
                      <div className="explainer-material-grid">
                        {filteredMaterials.map(item => {
                          const id = item._id || item.id;
                          return (
                            <label
                              key={id}
                              className={`explainer-material-card ${selectedMaterials.includes(id) ? 'selected' : ''}`}
                            >
                              <input
                                type="checkbox"
                                checked={selectedMaterials.includes(id)}
                                onChange={() => toggleSelected(id, setSelectedMaterials)}
                              />
                              <span className="material-preview">
                                <Icon name="fileText" size={34} />
                              </span>
                              <b>{item.filename}</b>
                              <small>{item.source === 'notes' ? 'Saved note' : 'Study material'}</small>
                            </label>
                          );
                        })}
                        {!filteredMaterials.length && (
                          <p className="explainer-empty">
                            No saved materials yet. Upload a PDF or add notes to your library.
                          </p>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="explainer-highlight-list">
                      {highlights.map(item => (
                        <label
                          key={item.key}
                          className={`explainer-highlight ${selectedHighlights.includes(item.key) ? 'selected' : ''}`}
                        >
                          <input
                            type="checkbox"
                            checked={selectedHighlights.includes(item.key)}
                            onChange={() => toggleSelected(item.key, setSelectedHighlights)}
                          />
                          <span>
                            <b>{item.prompt}</b>
                            <small>
                              {item.setTitle} · {item.answer}
                            </small>
                          </span>
                        </label>
                      ))}
                      {!highlights.length && (
                        <p className="explainer-empty">
                          No starred flashcards found. Star a few cards in a study set, then return here.
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}
              {step === 3 && (
                <>
                  <h2>Which type of Explainer Video would you like to create?</h2>
                  <div className="explainer-type-grid">
                    {[
                      ['classic', 'Classic Explainer', 'Step-by-step visuals for focused topics', 'bookOpen', 'PRO'],
                      [
                        'animated',
                        'Animated Explainer',
                        'A lively visual lesson with clear transitions',
                        'sparkles',
                        'MAX'
                      ],
                      [
                        'conversation',
                        'Animated Conversation',
                        'Explain one topic through a friendly dialogue',
                        'chat',
                        'MAX'
                      ]
                    ].map(([id, label, copy, icon, badge]) => {
                      const hasTier = hasPlan(user, badge === 'MAX' ? 'max' : 'premium');
                      return (
                        <button
                          type="button"
                          key={id}
                          className={`explainer-type-card ${videoType === id ? 'selected' : ''}`}
                          onClick={() => {
                            if (!hasTier) {
                              window.dispatchEvent(
                                new CustomEvent('ontrack-open-upgrade', {
                                  detail: {
                                    reason:
                                      badge === 'MAX'
                                        ? `${label} requires OnTrack Max.`
                                        : `${label} requires OnTrack Premium or Max.`
                                  }
                                })
                              );
                              return;
                            }
                            setVideoType(id);
                          }}
                        >
                          <div className={`type-illustration type-${id}`}>
                            <Icon name={icon} size={46} />
                            <span />
                            <i />
                          </div>
                          <b>
                            {label}
                            {!hasTier && (
                              <span className={`pro-lock-pill ${badge === 'MAX' ? 'is-max' : ''}`}>{badge}</span>
                            )}
                          </b>
                          <small>{copy}</small>
                        </button>
                      );
                    })}
                  </div>
                  <p className="explainer-note">
                    Your video is rendered as a real MP4. The lesson outline is included below the player.
                  </p>
                </>
              )}
              {step === 4 && (
                <>
                  <h2>Customize your Explainer Video</h2>
                  <label className="explainer-section-label">Describe how you want your material presented</label>
                  <div className="explainer-style-grid">
                    {styles.map(([id, label, copy]) => (
                      <button
                        type="button"
                        key={id}
                        className={style === id ? 'selected' : ''}
                        onClick={() => setStyle(id)}
                      >
                        <b>{label}</b>
                        <small>{copy}</small>
                      </button>
                    ))}
                  </div>
                  {style === 'other' && (
                    <input
                      className="explainer-custom-style"
                      value={customStyle}
                      onChange={event => setCustomStyle(event.target.value)}
                      placeholder="Describe the tone you want…"
                      maxLength={140}
                    />
                  )}
                  <label className="explainer-section-label">Video length</label>
                  <div className="explainer-length-grid">
                    {lengths.map(([seconds, label, copy]) => (
                      <button
                        type="button"
                        key={seconds}
                        className={length === seconds ? 'selected' : ''}
                        onClick={() => setLength(seconds)}
                      >
                        <b>{label}</b>
                        <small>{copy}</small>
                      </button>
                    ))}
                  </div>
                  <label className="explainer-section-label">Visual theme</label>
                  <div className="explainer-theme-grid">
                    {themes.map(([id, label, bg, fg]) => (
                      <button
                        type="button"
                        key={id}
                        className={theme === id ? 'selected' : ''}
                        onClick={() => setTheme(id)}
                      >
                        <i
                          style={{
                            background: id === 'custom' ? customBg : bg,
                            color: id === 'custom' ? customInk : fg
                          }}
                        >
                          Aa
                        </i>
                        {label}
                      </button>
                    ))}
                  </div>
                  {theme === 'custom' && (
                    <div className="explainer-custom-colors">
                      <label>
                        Background
                        <input type="color" value={customBg} onChange={event => setCustomBg(event.target.value)} />
                      </label>
                      <label>
                        Text color
                        <input type="color" value={customInk} onChange={event => setCustomInk(event.target.value)} />
                      </label>
                    </div>
                  )}
                  <div className="explainer-language-row">
                    <label>
                      Language
                      <select value={language} onChange={event => setLanguage(event.target.value)}>
                        {[
                          'English',
                          'Spanish',
                          'French',
                          'German',
                          'Portuguese',
                          'Arabic',
                          'Yoruba',
                          'Hausa',
                          'Igbo'
                        ].map(item => (
                          <option key={item}>{item}</option>
                        ))}
                      </select>
                    </label>
                    <div className="explainer-web-toggle">
                      Audio is generated with the video. This short MP4 uses your lesson outline as source guidance.
                    </div>
                  </div>
                  {!videoReady ? (
                    <div className="explainer-provider-note" role="status">
                      <b>Connect video generation</b>
                      <span>
                        Add <code>FAL_KEY</code> to the project root <code>.env</code> and restart OnTrack. The key
                        stays on the server.
                      </span>
                    </div>
                  ) : (
                    <label className="explainer-cost-consent">
                      <input
                        type="checkbox"
                        checked={acknowledgeCost}
                        onChange={event => setAcknowledgeCost(event.target.checked)}
                      />
                      <span>
                        I understand video rendering uses paid provider credits. I’ve checked the{' '}
                        <a href="https://fal.ai/models/fal-ai/wan/v2.7/text-to-video" target="_blank" rel="noreferrer">
                          current model pricing
                        </a>
                        .
                      </span>
                    </label>
                  )}
                </>
              )}
              <footer className="explainer-builder-footer">
                {step > 1 && (
                  <button type="button" className="quiet-button" onClick={() => setStep(value => value - 1)}>
                    <Icon name="chevronLeft" size={17} /> Back
                  </button>
                )}
                <span />
                {step < 4 ? (
                  <button
                    type="button"
                    className="explainer-primary"
                    disabled={step === 2 && !canContinueSource}
                    onClick={() => setStep(value => value + 1)}
                  >
                    Next <Icon name="arrowRight" size={17} />
                  </button>
                ) : (
                  <button type="button" className="explainer-primary" disabled={busy} onClick={createVideo}>
                    {busy ? (
                      <>
                        <span className="explainer-spinner" /> Generating Video…
                      </>
                    ) : (
                      <>
                        Generate Video <Icon name="arrowRight" size={17} />
                      </>
                    )}
                  </button>
                )}
              </footer>
            </section>
            <aside className="explainer-preview" aria-live="polite">
              <div className="preview-label">VIDEO COVER PREVIEW</div>
              <div
                className={`preview-story theme-${theme}`}
                style={theme === 'custom' ? { background: customBg, color: customInk } : undefined}
              >
                <span className="preview-story-mark">
                  <Icon name="play" size={20} />
                </span>
                <p>{previewTitle}</p>
                <small>{videoTypeLabel}</small>
              </div>
              <p className="preview-detail">{previewDetail}</p>
              <p className="preview-provider">OUTPUT · MP4 · 720P</p>
            </aside>
          </div>
        </div>
      </main>
      {chatWidget}
    </div>
  );
}
