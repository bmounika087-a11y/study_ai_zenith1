import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookmarkPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  Lightbulb,
  Loader2,
  RotateCcw,
  Shuffle,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  SUBJECTS,
  computeTopicMastery,
  getLanguageMeta,
  getSubjectById,
  type AppLanguage,
  type FlashcardItem,
  type GeneratedFlashcardDeck,
} from '../shared/catalog';
import { generateFlashcards, synthesizeVoice } from '../lib/api';
import {
  saveGeneratedContent,
  type QuizAttemptDoc,
  type StudentProfileDoc,
} from '../lib/firebase';

interface FlashcardsViewProps {
  profile: StudentProfileDoc;
  attempts: QuizAttemptDoc[];
  language: AppLanguage;
  initialTopic?: string;
  onSelectSubject: (subjectId: string) => void;
  onContentCreated: () => void;
}

type CardConfidence = 'unseen' | 'review' | 'mastered';

export function FlashcardsView({
  profile,
  attempts,
  language,
  initialTopic,
  onSelectSubject,
  onContentCreated,
}: FlashcardsViewProps) {
  const activeSubject = getSubjectById(profile.selectedSubjectId);
  const [topic, setTopic] = useState(initialTopic || activeSubject.topics[0] || '');
  const [cardCount, setCardCount] = useState(6);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [deck, setDeck] = useState<GeneratedFlashcardDeck | null>(null);
  const [order, setOrder] = useState<FlashcardItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [confidence, setConfidence] = useState<Record<string, CardConfidence>>({});

  const [speaking, setSpeaking] = useState(false);
  const [savingSheet, setSavingSheet] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (initialTopic) {
      setTopic(initialTopic);
    } else if (!activeSubject.topics.includes(topic)) {
      setTopic(activeSubject.topics[0] || '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.selectedSubjectId, initialTopic]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (order.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.key === 'ArrowRight') {
        handleMove(1);
      } else if (e.key === 'ArrowLeft') {
        handleMove(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.length]);

  const weakTopics = useMemo(
    () =>
      computeTopicMastery(attempts)
        .filter((row) => row.band === 'weak' || row.band === 'average')
        .slice(0, 4),
    [attempts],
  );

  const activeCard = order[currentIndex] ?? null;

  const stats = useMemo(() => {
    const total = order.length;
    const mastered = order.filter((c) => confidence[c.id] === 'mastered').length;
    const review = order.filter((c) => confidence[c.id] === 'review').length;
    return { total, mastered, review };
  }, [order, confidence]);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setSpeaking(false);
  };

  const handleGenerate = async (targetTopic?: string, mode: 'standard' | 'weak_topic' = 'standard') => {
    const chosenTopic = (targetTopic ?? topic).trim();
    if (!chosenTopic) {
      setError('Please enter or choose a topic for your flashcard deck.');
      return;
    }
    stopAudio();
    setTopic(chosenTopic);
    setGenerating(true);
    setError(null);
    setSavedNotice(false);

    try {
      const result = await generateFlashcards({
        subjectId: activeSubject.id,
        topic: chosenTopic,
        count: cardCount,
        language,
        mode,
      });
      setDeck(result);
      setOrder(result.cards);
      setCurrentIndex(0);
      setIsFlipped(false);
      setShowHint(false);
      setConfidence({});
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not generate flashcards. Please try again.',
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleMark = (status: 'mastered' | 'review') => {
    if (!activeCard) return;
    stopAudio();
    setConfidence((prev) => ({ ...prev, [activeCard.id]: status }));
    setIsFlipped(false);
    setShowHint(false);
    if (currentIndex < order.length - 1) {
      setCurrentIndex((i) => i + 1);
    }
  };

  const handleMove = (delta: number) => {
    if (order.length === 0) return;
    stopAudio();
    setIsFlipped(false);
    setShowHint(false);
    setCurrentIndex((prev) => (prev + delta + order.length) % order.length);
  };

  const handleShuffle = () => {
    if (order.length < 2) return;
    stopAudio();
    const copy = [...order];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setOrder(copy);
    setCurrentIndex(0);
    setIsFlipped(false);
    setShowHint(false);
  };

  const handleReset = () => {
    stopAudio();
    if (deck) {
      setOrder(deck.cards);
    }
    setCurrentIndex(0);
    setIsFlipped(false);
    setShowHint(false);
    setConfidence({});
  };

  const handleListen = async () => {
    if (!activeCard) return;
    if (speaking) {
      stopAudio();
      return;
    }
    const text = isFlipped ? activeCard.back : activeCard.front;
    setSpeaking(true);
    setError(null);
    try {
      const audio = await synthesizeVoice({
        text,
        language: deck?.language ?? language,
        voice: 'Kore',
      });
      const el = new Audio(`data:${audio.mimeType};base64,${audio.audioBase64}`);
      audioRef.current = el;
      el.onended = () => setSpeaking(false);
      el.onerror = () => setSpeaking(false);
      await el.play();
    } catch (err) {
      setSpeaking(false);
      setError(
        err instanceof Error ? err.message : 'Could not read card aloud right now.',
      );
    }
  };

  const handleSaveAsRevisionSheet = async () => {
    if (!deck || order.length === 0 || savingSheet) return;
    setSavingSheet(true);
    setError(null);
    const markdown = [
      `# ${deck.title}`,
      '',
      ...order.map(
        (card, idx) =>
          `### ${idx + 1}. ${card.front}\n\n**Answer:** ${card.back}\n\n*Hint:* ${card.hint}`,
      ),
    ].join('\n\n');

    try {
      await saveGeneratedContent(profile.uid, {
        subjectId: deck.subjectId,
        subjectName: deck.subjectName,
        contentType: 'revision_sheet',
        topic: deck.topic,
        title: deck.title,
        difficulty: 'intermediate',
        language: deck.language,
        body: markdown,
      });
      setSavedNotice(true);
      onContentCreated();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not save revision sheet.',
      );
    } finally {
      setSavingSheet(false);
    }
  };

  const masteryPercent = stats.total > 0 ? Math.round((stats.mastered / stats.total) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="study-glass-card rounded-3xl overflow-hidden">
        <div className="study-hero-flashcards px-6 py-6 sm:px-8 text-white relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-12 w-52 h-52 rounded-full bg-sky-300/20 blur-3xl"
          />
          <div className="relative z-10">
            <p className="text-xs font-semibold text-emerald-100 mb-1">
              Memory & Spaced Recall
            </p>
            <h1 className="font-display text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <Layers className="w-6 h-6 text-emerald-100" />
              Active Recall Flashcards
            </h1>
            <p className="text-sm text-emerald-50/95 mt-1">
              Flip interactive cards, test memory with hints, listen aloud, and track mastery in{' '}
              {getLanguageMeta(language).nativeLabel} ({getLanguageMeta(language).label}).
            </p>
          </div>

          <select
            value={activeSubject.id}
            onChange={(e) => onSelectSubject(e.target.value)}
            aria-label="Select subject for flashcards"
            className="relative z-10 px-3.5 py-2 rounded-xl border border-white/30 bg-white/95 text-sm font-medium text-slate-900 cursor-pointer shrink-0"
          >
            {SUBJECTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="p-6 space-y-5">

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-6 space-y-1.5">
            <label htmlFor="fc-topic" className="text-xs font-semibold text-slate-700">
              Topic or concept
            </label>
            <input
              id="fc-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={`e.g. ${activeSubject.topics[0]}`}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>

          <div className="md:col-span-3 space-y-1.5">
            <label htmlFor="fc-count" className="text-xs font-semibold text-slate-700">
              Deck size
            </label>
            <select
              id="fc-count"
              value={cardCount}
              onChange={(e) => setCardCount(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-800 cursor-pointer"
            >
              <option value={4}>4 cards</option>
              <option value={6}>6 cards</option>
              <option value={8}>8 cards</option>
              <option value={10}>10 cards</option>
              <option value={12}>12 cards</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={generating}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 study-btn-lift text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Building deck...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Generate Deck
                </>
              )}
            </button>
          </div>
        </div>

        {/* One-click weak/average topic recall triggers */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-medium text-slate-500 mr-1">
            {weakTopics.length > 0 ? 'Quick-boost weak topics:' : 'Suggested topics:'}
          </span>
          {weakTopics.length > 0
            ? weakTopics.map((row) => (
                <button
                  key={`${row.subjectId}-${row.topic}`}
                  type="button"
                  disabled={generating}
                  onClick={() => void handleGenerate(row.topic, 'weak_topic')}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {row.topic} ({row.avgScore}%)
                </button>
              ))
            : activeSubject.topics.map((item) => (
                <button
                  key={item}
                  type="button"
                  disabled={generating}
                  onClick={() => void handleGenerate(item, 'standard')}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {item}
                </button>
              ))}
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}
        </div>
      </div>

      {/* Empty State or Interactive Deck */}
      {!deck || !activeCard ? (
        <div className="study-glass-card rounded-3xl p-10 sm:p-12 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-teal-50 to-sky-50 border border-teal-100 text-teal-600 flex items-center justify-center mx-auto">
            <Layers className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-xl font-bold text-slate-900">
              Ready for fast active recall
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
              Choose any topic above to generate an interactive flip-card deck with hints, voice playback, and mastery tracking.
            </p>
          </div>
          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGenerate(activeSubject.topics[0], 'standard')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-blue-600 text-white text-xs font-semibold study-btn-lift cursor-pointer disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            Try {activeSubject.topics[0]} Deck
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Deck Header & Progress */}
          <div className="study-glass-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <h2 className="font-display text-lg font-bold text-slate-900 truncate">
                {deck.title}
              </h2>
              <p className="text-xs text-slate-500 tabular-nums">
                Card {currentIndex + 1} of {stats.total} · {stats.mastered} mastered ·{' '}
                {stats.review} need review
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleShuffle}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Shuffle
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={() => void handleSaveAsRevisionSheet()}
                disabled={savingSheet || savedNotice}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-70 cursor-pointer"
              >
                {savedNotice ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Saved to Studio
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    {savingSheet ? 'Saving...' : 'Save Revision Sheet'}
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Mastery Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">Deck mastery</span>
              <span className="font-bold text-indigo-700 tabular-nums">{masteryPercent}%</span>
            </div>
            <div className="h-2.5 bg-slate-200/80 rounded-full overflow-hidden">
              <div
                className="h-full study-gradient-bg rounded-full transition-all duration-300"
                style={{ width: `${masteryPercent}%` }}
              />
            </div>
          </div>

          {/* 3D Flip Card Stage */}
          <div className="max-w-2xl mx-auto">
            <div
              role="button"
              tabIndex={0}
              onClick={() => setIsFlipped((f) => !f)}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  setIsFlipped((f) => !f);
                }
              }}
              aria-label={isFlipped ? 'Show question side' : 'Reveal answer side'}
              style={{ perspective: 1200 }}
              className="cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-2xl"
            >
              <motion.div
                animate={{ rotateY: isFlipped ? 180 : 0 }}
                transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                style={{ transformStyle: 'preserve-3d' }}
                className="relative min-h-[280px] sm:min-h-[320px] w-full"
              >
                {/* Front Face */}
                <div
                  style={{ backfaceVisibility: 'hidden' }}
                  className="absolute inset-0 bg-white/90 backdrop-blur-md border border-indigo-100/80 shadow-sm shadow-indigo-950/5 rounded-2xl p-8 flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-indigo-600">
                    <span>Question · {deck.topic}</span>
                    <span className="text-slate-400">Click card to flip</span>
                  </div>
                  <p className="font-display text-xl sm:text-2xl font-bold text-slate-900 leading-snug text-center my-6">
                    {activeCard.front}
                  </p>
                  <div className="flex items-center justify-center">
                    <span className="text-xs font-medium text-slate-500">
                      {showHint ? `Hint: ${activeCard.hint}` : 'Think of your answer before flipping'}
                    </span>
                  </div>
                </div>

                {/* Back Face */}
                <div
                  style={{
                    backfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                  }}
                  className="absolute inset-0 study-sidebar-bg rounded-2xl p-8 flex flex-col justify-between text-white shadow-lg"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-blue-200">
                    <span>Answer</span>
                    <span className="text-indigo-200/80">Click to flip back</span>
                  </div>
                  <p className="text-base sm:text-lg leading-relaxed text-center my-6 text-indigo-50">
                    {activeCard.back}
                  </p>
                  <p className="text-xs text-center text-blue-200/90">
                    Memory cue: {activeCard.hint}
                  </p>
                </div>
              </motion.div>
            </div>

            {/* Card Controls */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleMove(-1)}
                  aria-label="Previous card"
                  className="p-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMove(1)}
                  aria-label="Next card"
                  className="p-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowHint((h) => !h)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-amber-300 hover:text-amber-700 cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  {showHint ? 'Hide Hint' : 'Hint'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleListen()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  {speaking ? 'Stop' : 'Listen'}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleMark('review')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Review Again
                </button>
                <button
                  type="button"
                  onClick={() => handleMark('mastered')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Got It
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
