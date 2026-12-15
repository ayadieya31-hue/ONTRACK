import React, { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import Sidebar from '../components/Sidebar.jsx';
import TopBar from '../components/TopBar.jsx';
import UploadModal from '../components/UploadModal.jsx';
import StudySetSettingsModal from '../components/StudySetSettingsModal.jsx';
import '../styles/studyset-layout.css';
import '../styles/studyset-tools.css';

import { apiFetch } from '../api/client.js';
import { hasPlan } from '../utils/plans.js';
import OverviewTab from './studio/OverviewTab.jsx';
import VideoTab from './studio/VideoTab.jsx';
import FlashcardsTab from './studio/FlashcardsTab.jsx';
import NotesTab from './studio/NotesTab.jsx';
import LiveLectureTab from './studio/LiveLectureTab.jsx';
import QuizTab from './studio/QuizTab.jsx';
import TutorTab from './studio/TutorTab.jsx';
import AudioTab from './studio/AudioTab.jsx';
import PracticeTestTab from './studio/PracticeTestTab.jsx';
import ArcadeTab from './studio/ArcadeTab.jsx';
import CalendarTab from './studio/CalendarTab.jsx';
import StudioHeader from './studio/StudioHeader.jsx';
import StudyPlanDrawer from './studio/StudyPlanDrawer.jsx';
import SparkyChatPanel from './studio/SparkyChatPanel.jsx';
import { useLatest } from '../utils/useLatest.js';
export default function StudySetStudio() {
  const { user, loading: authLoading } = useAuth();
  const { t } = useI18n();
  const { setId, slug } = useParams();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const guidedPlanStorageKey = `ontrack-guided-plan:${user?.id || user?._id || user?.email || 'account'}:${setId || 'study-set'}`;

  const [studySet, setStudySet] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [, setAllSets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadInitialTab] = useState('upload');
  const [chatOpen, setChatOpen] = useState(() => {
    const saved = window.localStorage.getItem('ontrack-calendar-chat-open');
    return saved === null ? window.innerWidth > 1220 : saved === 'true';
  });
  const [guidedMode, setGuidedMode] = useState(true);
  const [planDrawerOpen, setPlanDrawerOpen] = useState(false);
  const [activeUnitIndex, setActiveUnitIndex] = useState(0);
  const [selectedPlanTopic, setSelectedPlanTopic] = useState(0);
  const [studyPlanMode, setStudyPlanMode] = useState('Material');
  const [studyPlanFilter, setStudyPlanFilter] = useState('All topics');
  const [studyPlanMenu, setStudyPlanMenu] = useState('');
  const [showMoreRecommended, setShowMoreRecommended] = useState(false);

  function toggleChat(open) {
    setChatOpen(open);
    window.localStorage.setItem('ontrack-calendar-chat-open', String(open));
  }

  // Active Tab: overview, flashcards, notes, live, quiz, tutor, audio, video, tests, arcade, calendar
  const isTutorPath = location.pathname === '/app/tutor';
  const rawTab =
    params.get('tab') ||
    (isTutorPath
      ? 'tutor'
      : slug
        ? slug === 'tutor' || slug === 'visuals'
          ? 'tutor'
          : slug === 'study-plan'
            ? 'calendar'
            : slug === 'record-lecture' || slug === 'live-lecture'
              ? 'live'
              : slug
        : 'overview');
  const activeTab = [
    'overview',
    'flashcards',
    'notes',
    'live',
    'quiz',
    'tutor',
    'audio',
    'video',
    'tests',
    'arcade',
    'calendar'
  ].includes(rawTab)
    ? rawTab
    : 'overview';
  const setTab = tabName => {
    setParams({ tab: tabName });
  };

  // --- FLASHCARDS STATE ---
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [, setIsShuffled] = useState(false);
  const [cardsDeck, setCardsDeck] = useState([]);

  // --- QUIZ STATE ---
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [quizTextAnswer, setQuizTextAnswer] = useState('');
  const [isAnswerSubmitted, setIsAnswerSubmitted] = useState(false);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);
  const [userAnswers, setUserAnswers] = useState([]);
  const [quizBuilderOpen, setQuizBuilderOpen] = useState(false);
  const [quizBuilderStep, setQuizBuilderStep] = useState(1);
  const [quizSourceMode, setQuizSourceMode] = useState('materials');
  const [quizIncludeNotes, setQuizIncludeNotes] = useState(true);
  const [quizSelectedCards, setQuizSelectedCards] = useState([]);
  const [quizCounts, setQuizCounts] = useState({ multipleChoice: 5, trueFalse: 0, shortAnswer: 0 });
  const [quizName, setQuizName] = useState('');
  const [quizBuilderBusy, setQuizBuilderBusy] = useState(false);
  const [quizBuilderError, setQuizBuilderError] = useState('');
  const quizStartedAtRef = useRef(0);

  // --- PRACTICE TEST STATE ---
  const [testTimeLeft, setTestTimeLeft] = useState(15 * 60);
  const [testAnswers, setTestAnswers] = useState({});
  const [testSubmitted, setTestSubmitted] = useState(false);
  const [testScore, setTestScore] = useState(0);

  // --- SPARKY CHAT STATE ---
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [guidedPlan, setGuidedPlan] = useState(null);
  const [savedGuidedPlan, setSavedGuidedPlan] = useState(null);
  const [guidedChooserOpen, setGuidedChooserOpen] = useState(false);
  const [guidedPlanBusy, setGuidedPlanBusy] = useState(false);
  const [guidedPlanEditing, setGuidedPlanEditing] = useState(false);
  const [guidedPlanEdit, setGuidedPlanEdit] = useState('');
  const [guidedPlanError, setGuidedPlanError] = useState('');
  const chatBottomRef = useRef(null);
  const progressQueueRef = useRef(Promise.resolve());

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(guidedPlanStorageKey) || 'null');
      if (saved?.steps?.length) setSavedGuidedPlan(saved);
    } catch {
      setSavedGuidedPlan(null);
    }
  }, [guidedPlanStorageKey]);

  // --- AUDIO RECAP STATE ---
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const utteranceRef = useRef(null);

  // --- ARCADE MATCH GAME STATE ---
  const [arcadeTiles, setArcadeTiles] = useState([]);
  const [selectedTile, setSelectedTile] = useState(null);
  const [matchedIds, setMatchedIds] = useState(new Set());
  const [arcadeMoves, setArcadeMoves] = useState(0);
  const [arcadeScore, setArcadeScore] = useState(0);
  const [arcadeTime, setArcadeTime] = useState(0);
  const [arcadeActive, setArcadeActive] = useState(false);
  const arcadeTimerRef = useRef(null);
  useEffect(
    () => () => {
      if (arcadeTimerRef.current) window.clearInterval(arcadeTimerRef.current);
    },
    []
  );

  // Load study set data
  // The tool slug only matters for the first load (to create a starter set), so it is read from a ref.
  const slugRef = useLatest(slug);
  useEffect(() => {
    if (authLoading || !user) return undefined;
    let active = true;
    async function loadData() {
      setLoading(true);
      setError('');
      setCardIndex(0);
      setIsFlipped(false);
      setIsShuffled(false);
      setQuizIndex(0);
      setSelectedOption(null);
      setQuizTextAnswer('');
      setIsAnswerSubmitted(false);
      setQuizScore(0);
      setQuizFinished(false);
      setUserAnswers([]);
      setTestTimeLeft(15 * 60);
      setTestAnswers({});
      setTestSubmitted(false);
      setTestScore(0);
      setGuidedPlan(null);
      setArcadeTiles([]);
      setMatchedIds(new Set());
      setSelectedTile(null);
      setArcadeActive(false);
      setArcadeScore(0);
      setArcadeMoves(0);
      setArcadeTime(0);
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      setIsPlayingAudio(false);
      try {
        const res = await apiFetch('/api/study-sets', { credentials: 'same-origin' });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || 'Failed to load study set.');
        if (active && Array.isArray(data) && data.length > 0) {
          setAllSets(data);
          let target = null;
          if (setId) {
            target = data.find(s => s._id === setId || s.id === setId);
          }
          if (!target) target = data[0];
          setStudySet(target);
          setCardsDeck(target.cards || []);
          if (target.chatHistory && target.chatHistory.length > 0) {
            setMessages(target.chatHistory);
          } else {
            setMessages([
              {
                role: 'assistant',
                content: `Hi there! I am Sparky, your AI tutor for "${target.title}". What would you like to explore today? Ask me to explain a concept, quiz you, or create a mnemonic!`
              }
            ]);
          }
        } else if (
          active &&
          Array.isArray(data) &&
          data.length === 0 &&
          (slugRef.current === 'record-lecture' || slugRef.current === 'live-lecture')
        ) {
          const createRes = await apiFetch('/api/study-sets', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: 'My First Study Set',
              course: 'General Studies',
              description: 'Live lecture notes and recordings.'
            })
          });
          if (createRes.ok) {
            const created = await createRes.json();
            if (active) {
              setAllSets([created]);
              setStudySet(created);
              setCardsDeck(created.cards || []);
              setMessages([
                {
                  role: 'assistant',
                  content: `Hi there! I am Sparky, your AI tutor for "${created.title}". Ask me anything about your live lecture!`
                }
              ]);
            }
          }
        }
      } catch (err) {
        if (active) setError(err?.message || 'Failed to load study set.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, [setId, authLoading, user, slugRef]);

  function persistProgress(changes) {
    const id = studySet?._id || studySet?.id;
    if (!id) return Promise.resolve(null);
    progressQueueRef.current = progressQueueRef.current
      .catch(() => {})
      .then(async () => {
        const response = await apiFetch(`/api/study-sets/${id}`, {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(changes)
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not save study progress.');
        setStudySet(data);
        if (Array.isArray(data.cards)) setCardsDeck(data.cards);
        return data;
      })
      .catch(error => {
        setError(error.message || 'Could not save study progress.');
        return null;
      });
    return progressQueueRef.current;
  }

  // Flashcards navigation
  const currentCard = cardsDeck[cardIndex] || null;

  function nextCard() {
    setIsFlipped(false);
    setCardIndex(i => (i + 1) % cardsDeck.length);
  }

  function prevCard() {
    setIsFlipped(false);
    setCardIndex(i => (i - 1 + cardsDeck.length) % cardsDeck.length);
  }

  function shuffleDeck() {
    const shuffled = [...cardsDeck].sort(() => Math.random() - 0.5);
    setCardsDeck(shuffled);
    setCardIndex(0);
    setIsFlipped(false);
    setIsShuffled(true);
    setNotice('Deck shuffled!');
  }

  function toggleStarCard() {
    if (!currentCard) return;
    const updated = [...cardsDeck];
    updated[cardIndex] = { ...currentCard, starred: !currentCard.starred };
    setCardsDeck(updated);
    persistProgress({ cards: updated });
  }

  function speakText(text) {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = playbackSpeed;
    window.speechSynthesis.speak(u);
  }

  function handleRateCard(stage) {
    if (!currentCard) return;
    const updated = [...cardsDeck];
    updated[cardIndex] = { ...currentCard, covered: true, mastered: stage >= 2, repetitionStage: stage };
    setCardsDeck(updated);
    persistProgress({ cards: updated, stats: { cardsLearned: updated.filter(card => card.mastered).length } });
    apiFetch('/api/study-activity', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'flashcard', setId: studySet?._id || studySet?.id })
    }).catch(() => {});
    nextCard();
  }

  // --- QUIZ ACTIONS ---
  const currentQuizItem = studySet?.quiz?.[quizIndex] || null;
  useEffect(() => {
    if (activeTab === 'quiz' && !quizFinished && quizIndex === 0 && !quizStartedAtRef.current)
      quizStartedAtRef.current = Date.now();
  }, [activeTab, quizFinished, quizIndex]);

  function submitQuizAnswer() {
    const currentAnswer = currentQuizItem?.questionType === 'short-answer' ? quizTextAnswer.trim() : selectedOption;
    if (currentAnswer === null || currentAnswer === '') return;
    setIsAnswerSubmitted(true);
    const isCorrect =
      currentQuizItem?.questionType === 'short-answer'
        ? currentAnswer.localeCompare(String(currentQuizItem.answer || '').trim(), undefined, {
            sensitivity: 'accent'
          }) === 0
        : Number(currentAnswer) === Number(currentQuizItem.answer);
    if (isCorrect) setQuizScore(s => s + 1);
    setUserAnswers(prev => [...prev, { questionIndex: quizIndex, selected: currentAnswer, correct: isCorrect }]);
  }

  function nextQuizQuestion() {
    setSelectedOption(null);
    setQuizTextAnswer('');
    setIsAnswerSubmitted(false);
    if (quizIndex + 1 < (studySet?.quiz?.length || 0)) {
      setQuizIndex(i => i + 1);
    } else {
      setQuizFinished(true);
      const finalCorrect = userAnswers.filter(answer => answer.correct).length;
      const score = Math.round((finalCorrect / (studySet?.quiz?.length || 1)) * 100);
      persistProgress({ stats: { quizHighScore: Math.max(Number(studySet?.stats?.quizHighScore || 0), score) } });
      apiFetch('/api/study-activity', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'quiz',
          score,
          minutes: Math.max(1, Math.ceil((Date.now() - quizStartedAtRef.current) / 60000)),
          setId: studySet?._id || studySet?.id
        })
      }).catch(() => {});
    }
  }

  function resetQuiz() {
    setQuizIndex(0);
    setSelectedOption(null);
    setQuizTextAnswer('');
    setIsAnswerSubmitted(false);
    setQuizScore(0);
    setQuizFinished(false);
    setUserAnswers([]);
    quizStartedAtRef.current = Date.now();
  }

  function openQuizBuilder() {
    const candidates =
      quizSourceMode === 'highlights'
        ? cardsDeck.map((card, index) => (card.starred ? index : -1)).filter(index => index >= 0)
        : cardsDeck.map((_, index) => index);
    setQuizSelectedCards(candidates);
    setQuizName(`${studySet?.title || 'Study Set'} Quiz`);
    setQuizBuilderError('');
    setQuizBuilderStep(1);
    setQuizBuilderOpen(true);
  }

  async function createConfiguredQuiz() {
    const countTotal = Object.values(quizCounts).reduce((sum, value) => sum + Number(value || 0), 0);
    if (countTotal < 1) {
      setQuizBuilderError('Choose at least one question.');
      return;
    }
    if (countTotal > 100) {
      setQuizBuilderError('Choose up to 100 questions per quiz.');
      return;
    }
    const selectedCards = quizSelectedCards.map(index => cardsDeck[index]).filter(Boolean);
    const sourceText = `${quizIncludeNotes && quizSourceMode === 'materials' ? String(studySet?.notes || '') : ''}\n${selectedCards.map(card => `${card.prompt}: ${card.answer}`).join('\n')}`;
    if (quizSourceMode === 'highlights' && !selectedCards.length) {
      setQuizBuilderError('Star at least one flashcard to create a quiz from highlights.');
      return;
    }
    if (sourceText.trim().length < 30) {
      setQuizBuilderError('This study set needs more notes or flashcards before a quiz can be created.');
      return;
    }
    setQuizBuilderBusy(true);
    setQuizBuilderError('');
    try {
      const response = await apiFetch(`/api/study-sets/${studySet._id || studySet.id}/generate-quiz`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: quizName.trim() || `${studySet.title} Quiz`,
          sourceText,
          cards: selectedCards,
          counts: quizCounts
        })
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 403 && data.code === 'PLAN_REQUIRED')
          window.dispatchEvent(new CustomEvent('ontrack-open-upgrade', { detail: { reason: data.error } }));
        throw new Error(data.error || 'Could not create this quiz.');
      }
      setStudySet(previous => ({ ...previous, quiz: data.quiz, quizTitle: data.title, stats: previous.stats || {} }));
      setQuizBuilderOpen(false);
      setQuizIndex(0);
      setQuizScore(0);
      setQuizFinished(false);
      setSelectedOption(null);
      setIsAnswerSubmitted(false);
      setUserAnswers([]);
      quizStartedAtRef.current = Date.now();
    } catch (error) {
      setQuizBuilderError(error.message || 'Could not create this quiz.');
    } finally {
      setQuizBuilderBusy(false);
    }
  }

  // --- PRACTICE TEST ACTIONS ---
  useEffect(() => {
    if (activeTab === 'tests' && !testSubmitted && testTimeLeft > 0) {
      const timer = setInterval(() => setTestTimeLeft(t => t - 1), 1000);
      return () => clearInterval(timer);
    }
  }, [activeTab, testSubmitted, testTimeLeft]);

  // Auto-submit when the timer reaches zero (the latest submit handler is read from a ref).
  const submitPracticeTestRef = useLatest(submitPracticeTest);
  useEffect(() => {
    if (activeTab === 'tests' && !testSubmitted && testTimeLeft === 0) submitPracticeTestRef.current();
  }, [activeTab, testSubmitted, testTimeLeft, submitPracticeTestRef]);

  function submitPracticeTest() {
    const questions = studySet?.practiceTest || studySet?.quiz || [];
    let correct = 0;
    questions.forEach((q, idx) => {
      if (testAnswers[idx] === q.answer) correct++;
    });
    setTestScore(Math.round((correct / (questions.length || 1)) * 100));
    setTestSubmitted(true);
    const score = Math.round((correct / (questions.length || 1)) * 100);
    persistProgress({ stats: { testScore: score } });
    apiFetch('/api/study-activity', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'practice-test',
        score,
        minutes: Math.max(0, Math.ceil((15 * 60 - testTimeLeft) / 60)),
        setId: studySet?._id || studySet?.id
      })
    }).catch(() => {});
  }

  // --- SPARKY CHAT ACTIONS ---
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function sendSparkyMessage(userText, { plan = null } = {}) {
    if (!userText.trim() || chatBusy) return;
    setMessages(prev => [...prev, { role: 'user', content: userText }]);
    setChatBusy(true);

    try {
      const res = await apiFetch('/api/tutor/chat', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userText,
          setId: studySet?._id || studySet?.id,
          guidedMode: Boolean(plan),
          guidedPlan: plan
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sparky was unavailable.');
      setMessages(prev => [...prev, { role: 'assistant', content: data.reply }]);
    } catch (err) {
      setMessages(prev => [...prev, { role: 'assistant', content: `I couldn’t connect just now. ${err.message}` }]);
    } finally {
      setChatBusy(false);
    }
  }

  async function handleSendSparky(e) {
    e.preventDefault();
    const userText = inputMessage.trim();
    if (!userText || chatBusy) return;
    setInputMessage('');
    if (guidedMode && guidedPlan?.status !== 'accepted') {
      beginGuidedSession(userText);
      return;
    }
    await sendSparkyMessage(userText, { plan: guidedPlan?.status === 'accepted' && guidedMode ? guidedPlan : null });
  }

  // --- AUDIO RECAP ACTIONS ---
  function toggleAudioPlayback() {
    if (!('speechSynthesis' in window)) {
      setError('Text-to-speech is not supported in this browser.');
      return;
    }
    if (isPlayingAudio) {
      window.speechSynthesis.cancel();
      setIsPlayingAudio(false);
    } else {
      const textToSpeak = studySet?.audioScript || studySet?.notes || 'No audio script available for this set.';
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      utterance.rate = playbackSpeed;
      utterance.onend = () => setIsPlayingAudio(false);
      utterance.onerror = () => setIsPlayingAudio(false);
      utteranceRef.current = utterance;
      window.speechSynthesis.speak(utterance);
      setIsPlayingAudio(true);
    }
  }

  // --- ARCADE MATCH GAME ACTIONS ---
  function startArcadeGame() {
    if (!cardsDeck.length) return;
    const cardsSlice = cardsDeck.slice(0, 6);
    const tiles = [];

    cardsSlice.forEach((c, idx) => {
      tiles.push({ id: `p_${idx}`, pairId: idx, text: c.prompt, type: 'prompt' });
      tiles.push({ id: `a_${idx}`, pairId: idx, text: c.answer, type: 'answer' });
    });

    tiles.sort(() => Math.random() - 0.5);
    setArcadeTiles(tiles);
    setMatchedIds(new Set());
    setSelectedTile(null);
    setArcadeMoves(0);
    setArcadeScore(0);
    setArcadeTime(0);
    setArcadeActive(true);

    if (arcadeTimerRef.current) clearInterval(arcadeTimerRef.current);
    arcadeTimerRef.current = setInterval(() => {
      setArcadeTime(t => t + 1);
    }, 1000);
  }

  function handleTileClick(tile) {
    if (!arcadeActive || matchedIds.has(tile.id)) return;
    if (!selectedTile) {
      setSelectedTile(tile);
    } else {
      if (selectedTile.id === tile.id) {
        setSelectedTile(null);
        return;
      }
      setArcadeMoves(m => m + 1);
      if (selectedTile.pairId === tile.pairId && selectedTile.type !== tile.type) {
        // Matched!
        setMatchedIds(prev => new Set([...prev, selectedTile.id, tile.id]));
        const completedScore = arcadeScore + 250;
        setArcadeScore(completedScore);
        setSelectedTile(null);

        if (matchedIds.size + 2 >= arcadeTiles.length) {
          clearInterval(arcadeTimerRef.current);
          setArcadeActive(false);
          const setId = studySet?._id || studySet?.id;
          apiFetch('/api/arcade/score', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              game: 'match',
              setId,
              score: completedScore,
              moves: arcadeMoves + 1,
              timeSeconds: arcadeTime
            })
          }).catch(() => {});
          apiFetch('/api/study-activity', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ kind: 'arcade', minutes: Math.ceil(arcadeTime / 60), setId })
          }).catch(() => {});
        }
      } else {
        // Mismatch
        setTimeout(() => setSelectedTile(null), 500);
      }
    }
  }

  // Sign-in is guarded by <ProtectedRoute> in App.jsx.
  if (slug === 'roleplay' || slug === 'mini-apps') return <Navigate to="/app" replace />;
  if (activeTab === 'calendar') return <Navigate to="/app/tools/calendar" replace />;
  if (loading) return <div className="studio-loading">Loading OnTrack Study Studio…</div>;
  if (!studySet)
    return (
      <div className="studio-loading" role="alert">
        {error || 'Study set not found.'} <Link to="/app">Back to Dashboard</Link>
      </div>
    );

  const rawNotesText = String(studySet.notes || '');
  const htmlHeadings = [...rawNotesText.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)]
    .map(m =>
      m[1]
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&nbsp;/g, ' ')
        .trim()
    )
    .filter(Boolean);
  const mdHeadings = rawNotesText
    .split('\n')
    .map(line => line.match(/^#{1,3}\s+(.+)/)?.[1]?.trim())
    .filter(Boolean);
  const noteHeadings = htmlHeadings.length ? htmlHeadings : mdHeadings;
  const meaningfulHeadings = [
    ...new Set(
      noteHeadings.filter(
        title =>
          !/^(source notes|notes|overview|introduction|overview & learning summary|exam review checklist)$/i.test(
            title
          ) && title.toLowerCase() !== String(studySet.title || '').toLowerCase()
      )
    )
  ].slice(0, 12);
  const planUnitCount = Math.max(
    1,
    Math.min(12, meaningfulHeadings.length || Math.ceil(Math.max(cardsDeck.length, 1) / 3))
  );
  const cardsPerUnit = Math.max(1, Math.ceil(cardsDeck.length / planUnitCount));
  const planUnits = Array.from({ length: planUnitCount }, (_, index) => ({
    title:
      meaningfulHeadings[index] ||
      (planUnitCount === 1
        ? studySet.course || 'Study Material'
        : `${studySet.course || 'Study Material'} · Part ${index + 1}`),
    topics: cardsDeck.slice(index * cardsPerUnit, (index + 1) * cardsPerUnit).map((card, localIndex) => ({
      title: card.prompt || `Topic ${index * cardsPerUnit + localIndex + 1}`,
      index: index * cardsPerUnit + localIndex,
      card
    }))
  }));
  const plainNotesBody = rawNotesText
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const allPlanTopics = planUnits.flatMap((unit, unitIndex) => unit.topics.map(topic => ({ ...topic, unitIndex })));
  const topicCovered = card => Boolean(card?.covered || card?.mastered || Number(card?.repetitionStage) > 0);
  const topicMastered = card => Boolean(card?.mastered || Number(card?.repetitionStage) >= 2);
  const coveredPlanCount = allPlanTopics.filter(topic => topicCovered(topic.card)).length;
  const masteredPlanCount = allPlanTopics.filter(topic => topicMastered(topic.card)).length;
  const currentUnit = planUnits[activeUnitIndex] || planUnits[0];
  const recommendedTopics = currentUnit.topics.length
    ? currentUnit.topics
    : [{ title: studySet.title, index: 0, card: {} }];
  const currentPlanTopic =
    recommendedTopics[Math.min(selectedPlanTopic, recommendedTopics.length - 1)] || recommendedTopics[0];
  const materialCards =
    Array.isArray(studySet.materials) && studySet.materials.length
      ? studySet.materials
      : meaningfulHeadings.slice(0, 5).map((title, index) => ({
          title,
          body: plainNotesBody.slice(index * 180, index * 180 + 220) || studySet.description
        }));
  const quizSourceCards = cardsDeck
    .map((card, index) => ({ card, index }))
    .filter(({ card }) => quizSourceMode !== 'highlights' || card.starred);
  const hasDefaultChat = messages.length <= 1 && messages[0]?.role === 'assistant';

  async function requestGuidedPlan(goal, editRequest = '') {
    if (!hasPlan(user, 'premium')) {
      window.dispatchEvent(
        new CustomEvent('ontrack-open-upgrade', {
          detail: { reason: 'Guided AI Tutor study plans require OnTrack Premium.' }
        })
      );
      return;
    }
    setGuidedPlanBusy(true);
    setGuidedPlanError('');
    setGuidedPlanEditing(false);
    try {
      const response = await apiFetch('/api/tutor/plan', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          setId: studySet?._id || studySet?.id,
          goal,
          editRequest,
          currentPlan: guidedPlan || null
        })
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 403 && data.code === 'PLAN_REQUIRED')
          window.dispatchEvent(new CustomEvent('ontrack-open-upgrade', { detail: { reason: data.error } }));
        throw new Error(data.error || 'Could not prepare your study plan.');
      }
      setGuidedPlan({ ...data.plan, status: 'proposed', goal });
      setGuidedMode(true);
    } catch (err) {
      setGuidedPlanError(err.message || 'Could not prepare your study plan.');
    } finally {
      setGuidedPlanBusy(false);
    }
  }

  function beginGuidedSession(goal = '') {
    if (!hasPlan(user, 'premium')) {
      window.dispatchEvent(
        new CustomEvent('ontrack-open-upgrade', {
          detail: { reason: 'Guided AI Tutor sessions require OnTrack Premium.' }
        })
      );
      return;
    }
    const requestedGoal = goal.trim() || currentPlanTopic?.title || studySet.title;
    setInputMessage('');
    setGuidedPlan(null);
    setGuidedPlanError('');
    setGuidedPlanEdit('');
    setGuidedMode(true);
    toggleChat(true);
    requestGuidedPlan(requestedGoal);
  }

  async function reviseGuidedPlan() {
    if (!guidedPlanEdit.trim() || guidedPlanBusy) return;
    await requestGuidedPlan(guidedPlan?.goal || currentPlanTopic?.title || studySet.title, guidedPlanEdit.trim());
    setGuidedPlanEdit('');
  }

  function acceptGuidedPlan() {
    if (!guidedPlan || chatBusy || guidedPlanBusy) return;
    const acceptedPlan = { ...guidedPlan, status: 'accepted' };
    setGuidedPlan(acceptedPlan);
    setSavedGuidedPlan(acceptedPlan);
    try {
      window.localStorage.setItem(guidedPlanStorageKey, JSON.stringify(acceptedPlan));
    } catch {
      /* storage may be unavailable */
    }
    setGuidedMode(true);
    const firstStep = acceptedPlan.steps?.[0];
    const openingPrompt = firstStep
      ? `Let’s begin my study plan with: ${firstStep.label}. Guide me through this step.`
      : `Let’s begin studying ${acceptedPlan.goal || studySet.title}.`;
    sendSparkyMessage(openingPrompt, { plan: acceptedPlan });
  }

  function resumeSavedGuidedSession() {
    if (!savedGuidedPlan) return;
    setGuidedPlan({ ...savedGuidedPlan, status: 'accepted' });
    setGuidedMode(true);
    setGuidedChooserOpen(false);
    toggleChat(true);
  }

  function startFreshGuidedSession() {
    setGuidedChooserOpen(false);
    if (savedGuidedPlan) {
      try {
        window.localStorage.removeItem(guidedPlanStorageKey);
      } catch {
        /* storage may be unavailable */
      }
      setSavedGuidedPlan(null);
    }
    beginGuidedSession(currentPlanTopic?.title || studySet.title);
  }

  async function shareSet() {
    if (studySet.access !== 'link') {
      setNotice('Enable “Anyone with the share link” in Study Set settings before sharing.');
      window.setTimeout(() => setNotice(''), 3500);
      return;
    }
    const url = `${window.location.origin}/shared/sets/${studySet.shareToken}`;
    try {
      if (navigator.share)
        await navigator.share({ title: studySet.title, text: `Study with me: ${studySet.title}`, url });
      else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setNotice('Study set link copied.');
        window.setTimeout(() => setNotice(''), 2500);
      }
    } catch (shareError) {
      if (shareError.name !== 'AbortError') setNotice('Could not share this study set.');
    }
  }

  async function saveStudySetSettings(changes) {
    const response = await apiFetch(`/api/study-sets/${studySet._id || studySet.id}`, {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(changes)
    });
    const updated = await response.json();
    if (!response.ok) throw new Error(updated.error || 'Could not save study set settings.');
    setStudySet(updated);
    setAllSets(items => items.map(item => ((item._id || item.id) === (updated._id || updated.id) ? updated : item)));
  }

  async function deleteCurrentStudySet() {
    const response = await apiFetch(`/api/study-sets/${studySet._id || studySet.id}`, {
      method: 'DELETE',
      credentials: 'same-origin'
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Could not delete this study set.');
    navigate('/app', { replace: true });
  }

  return (
    <div className={`platform-shell student-app-shell studyset-app-shell ${chatOpen ? 'chat-open' : 'chat-closed'}`}>
      <Sidebar onOpenUpload={() => setUploadModalOpen(true)} />

      <main className="platform-main">
        <TopBar context={studySet.title} onShare={shareSet} onOpenUpload={() => setUploadModalOpen(true)} />

        <div className="studio-scrollable-content">
          {/* Studio Breadcrumb & Header */}
          <StudioHeader
            activeTab={activeTab}
            cardsDeck={cardsDeck}
            coveredPlanCount={coveredPlanCount}
            masteredPlanCount={masteredPlanCount}
            planDrawerOpen={planDrawerOpen}
            setPlanDrawerOpen={setPlanDrawerOpen}
            setSettingsOpen={setSettingsOpen}
            setTab={setTab}
            studySet={studySet}
            t={t}
          />

          {activeTab === 'overview' && (
            <OverviewTab
              activeUnitIndex={activeUnitIndex}
              beginGuidedSession={beginGuidedSession}
              currentPlanTopic={currentPlanTopic}
              currentUnit={currentUnit}
              materialCards={materialCards}
              navigate={navigate}
              plainNotesBody={plainNotesBody}
              planUnits={planUnits}
              recommendedTopics={recommendedTopics}
              selectedPlanTopic={selectedPlanTopic}
              setActiveUnitIndex={setActiveUnitIndex}
              setCardIndex={setCardIndex}
              setInputMessage={setInputMessage}
              setIsFlipped={setIsFlipped}
              setNotice={setNotice}
              setPlanDrawerOpen={setPlanDrawerOpen}
              setQuizIndex={setQuizIndex}
              setSelectedPlanTopic={setSelectedPlanTopic}
              setShowMoreRecommended={setShowMoreRecommended}
              setTab={setTab}
              setUploadModalOpen={setUploadModalOpen}
              showMoreRecommended={showMoreRecommended}
              studySet={studySet}
              t={t}
              toggleChat={toggleChat}
            />
          )}

          {notice && (
            <div className="studio-flash-notice">
              {notice} <button onClick={() => setNotice('')}>×</button>
            </div>
          )}

          {activeTab === 'video' && <VideoTab navigate={navigate} studySet={studySet} />}

          {/* ========================================================
              TAB 1: 3D FLASHCARDS (Leitner Spaced Repetition)
              ======================================================== */}
          {activeTab === 'flashcards' && (
            <FlashcardsTab
              cardIndex={cardIndex}
              cardsDeck={cardsDeck}
              currentCard={currentCard}
              handleRateCard={handleRateCard}
              isFlipped={isFlipped}
              nextCard={nextCard}
              prevCard={prevCard}
              setCardIndex={setCardIndex}
              setIsFlipped={setIsFlipped}
              shuffleDeck={shuffleDeck}
              speakText={speakText}
              toggleStarCard={toggleStarCard}
            />
          )}

          {/* ========================================================
              TAB 2: NOTES AI (Comprehensive Study Guide)
              ======================================================== */}
          {activeTab === 'notes' && (
            <NotesTab persistProgress={persistProgress} setNotice={setNotice} studySet={studySet} />
          )}

          {/* ========================================================
              TAB 2B: LIVE LECTURE STUDIO (Live Speech Transcript + Notes + Audio)
              ======================================================== */}
          {activeTab === 'live' && (
            <LiveLectureTab
              persistProgress={persistProgress}
              setNotice={setNotice}
              setTab={setTab}
              studySet={studySet}
            />
          )}

          {/* ========================================================
              TAB 3: QUIZFETCH (Interactive Practice Quizzes)
              ======================================================== */}
          {activeTab === 'quiz' && (
            <QuizTab
              cardsDeck={cardsDeck}
              createConfiguredQuiz={createConfiguredQuiz}
              currentQuizItem={currentQuizItem}
              isAnswerSubmitted={isAnswerSubmitted}
              nextQuizQuestion={nextQuizQuestion}
              openQuizBuilder={openQuizBuilder}
              quizBuilderBusy={quizBuilderBusy}
              quizBuilderError={quizBuilderError}
              quizBuilderOpen={quizBuilderOpen}
              quizBuilderStep={quizBuilderStep}
              quizCounts={quizCounts}
              quizFinished={quizFinished}
              quizIncludeNotes={quizIncludeNotes}
              quizIndex={quizIndex}
              quizName={quizName}
              quizScore={quizScore}
              quizSelectedCards={quizSelectedCards}
              quizSourceCards={quizSourceCards}
              quizSourceMode={quizSourceMode}
              quizTextAnswer={quizTextAnswer}
              resetQuiz={resetQuiz}
              selectedOption={selectedOption}
              setQuizBuilderError={setQuizBuilderError}
              setQuizBuilderOpen={setQuizBuilderOpen}
              setQuizBuilderStep={setQuizBuilderStep}
              setQuizCounts={setQuizCounts}
              setQuizIncludeNotes={setQuizIncludeNotes}
              setQuizName={setQuizName}
              setQuizSelectedCards={setQuizSelectedCards}
              setQuizSourceMode={setQuizSourceMode}
              setQuizTextAnswer={setQuizTextAnswer}
              setSelectedOption={setSelectedOption}
              setTab={setTab}
              studySet={studySet}
              submitQuizAnswer={submitQuizAnswer}
              user={user}
              userAnswers={userAnswers}
            />
          )}

          {/* ========================================================
              TAB 4: SPARKY AI TUTOR (24/7 Contextual Assistant)
              ======================================================== */}
          {activeTab === 'tutor' && (
            <TutorTab
              chatBottomRef={chatBottomRef}
              chatBusy={chatBusy}
              handleSendSparky={handleSendSparky}
              inputMessage={inputMessage}
              messages={messages}
              setInputMessage={setInputMessage}
            />
          )}

          {/* ========================================================
              TAB 5: AUDIO RECAP (AI Podcast Player & Waveform)
              ======================================================== */}
          {activeTab === 'audio' && (
            <AudioTab
              isPlayingAudio={isPlayingAudio}
              playbackSpeed={playbackSpeed}
              setPlaybackSpeed={setPlaybackSpeed}
              studySet={studySet}
              toggleAudioPlayback={toggleAudioPlayback}
              user={user}
            />
          )}

          {/* ========================================================
              TAB 6: PRACTICE TESTS (Simulated Exam Environment)
              ======================================================== */}
          {activeTab === 'tests' && (
            <PracticeTestTab
              setTab={setTab}
              setTestAnswers={setTestAnswers}
              setTestSubmitted={setTestSubmitted}
              setTestTimeLeft={setTestTimeLeft}
              studySet={studySet}
              submitPracticeTest={submitPracticeTest}
              testAnswers={testAnswers}
              testScore={testScore}
              testSubmitted={testSubmitted}
              testTimeLeft={testTimeLeft}
            />
          )}

          {/* ========================================================
              TAB 7: ARCADE GAMES (Tile Match Game)
              ======================================================== */}
          {activeTab === 'arcade' && (
            <ArcadeTab
              arcadeActive={arcadeActive}
              arcadeMoves={arcadeMoves}
              arcadeScore={arcadeScore}
              arcadeTiles={arcadeTiles}
              arcadeTime={arcadeTime}
              handleTileClick={handleTileClick}
              matchedIds={matchedIds}
              selectedTile={selectedTile}
              startArcadeGame={startArcadeGame}
            />
          )}

          {/* ========================================================
              TAB 8: CALENDAR
              ======================================================== */}
          {activeTab === 'calendar' && <CalendarTab studySet={studySet} />}
        </div>
      </main>

      {planDrawerOpen && (
        <StudyPlanDrawer
          activeUnitIndex={activeUnitIndex}
          allPlanTopics={allPlanTopics}
          coveredPlanCount={coveredPlanCount}
          masteredPlanCount={masteredPlanCount}
          planUnits={planUnits}
          selectedPlanTopic={selectedPlanTopic}
          setActiveUnitIndex={setActiveUnitIndex}
          setCardIndex={setCardIndex}
          setIsFlipped={setIsFlipped}
          setPlanDrawerOpen={setPlanDrawerOpen}
          setSelectedPlanTopic={setSelectedPlanTopic}
          setStudyPlanFilter={setStudyPlanFilter}
          setStudyPlanMenu={setStudyPlanMenu}
          setStudyPlanMode={setStudyPlanMode}
          setTab={setTab}
          studyPlanFilter={studyPlanFilter}
          studyPlanMenu={studyPlanMenu}
          studyPlanMode={studyPlanMode}
          studySet={studySet}
        />
      )}

      {chatOpen ? (
        <SparkyChatPanel
          acceptGuidedPlan={acceptGuidedPlan}
          beginGuidedSession={beginGuidedSession}
          chatBottomRef={chatBottomRef}
          chatBusy={chatBusy}
          currentPlanTopic={currentPlanTopic}
          guidedChooserOpen={guidedChooserOpen}
          guidedMode={guidedMode}
          guidedPlan={guidedPlan}
          guidedPlanBusy={guidedPlanBusy}
          guidedPlanEdit={guidedPlanEdit}
          guidedPlanEditing={guidedPlanEditing}
          guidedPlanError={guidedPlanError}
          handleSendSparky={handleSendSparky}
          hasDefaultChat={hasDefaultChat}
          inputMessage={inputMessage}
          messages={messages}
          requestGuidedPlan={requestGuidedPlan}
          resumeSavedGuidedSession={resumeSavedGuidedSession}
          reviseGuidedPlan={reviseGuidedPlan}
          savedGuidedPlan={savedGuidedPlan}
          setGuidedChooserOpen={setGuidedChooserOpen}
          setGuidedMode={setGuidedMode}
          setGuidedPlan={setGuidedPlan}
          setGuidedPlanEdit={setGuidedPlanEdit}
          setGuidedPlanEditing={setGuidedPlanEditing}
          setGuidedPlanError={setGuidedPlanError}
          setInputMessage={setInputMessage}
          setMessages={setMessages}
          setNotice={setNotice}
          setUploadModalOpen={setUploadModalOpen}
          startFreshGuidedSession={startFreshGuidedSession}
          studySet={studySet}
          toggleChat={toggleChat}
          user={user}
        />
      ) : (
        <button
          type="button"
          className="studyset-chat-rail"
          aria-label="Open Sparky chat"
          onClick={() => toggleChat(true)}
        >
          <img src="/assets/ontrack/mascot-mark.svg" alt="" />
          <span>Chat</span>
        </button>
      )}

      <UploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        initialTab={uploadInitialTab}
        onCreated={newSet => navigate(`/app/sets/${newSet._id || newSet.id}`)}
      />
      {settingsOpen && (
        <StudySetSettingsModal
          studySet={studySet}
          onClose={() => setSettingsOpen(false)}
          onSave={saveStudySetSettings}
          onDelete={deleteCurrentStudySet}
        />
      )}
    </div>
  );
}
