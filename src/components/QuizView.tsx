import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Eye,
  History,
  Loader2,
  MessageSquareText,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Star,
  Target,
  Trash2,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  QUIZ_TROPHY_IMAGE_URL,
  SUBJECTS,
  computeTopicMastery,
  getLanguageMeta,
  getQuizAchievement,
  getScoreMood,
  getSubjectById,
  getTopicsForSubjectLevel,
  type AppLanguage,
  type DifficultyLevel,
  type GeneratedQuiz,
  type QuizEvaluationResult,
  type SubjectDefinition,
} from '../shared/catalog';
import { getMasteryLabel } from '../shared/i18n';
import { assessQuiz, generateQuiz } from '../lib/api';
import {
  deleteQuizAttempt,
  logStudyProgress,
  saveQuizAttempt,
  type QuizAttemptDoc,
  type StudentProfileDoc,
} from '../lib/firebase';
import type { NavSection } from './DashboardView';

interface QuizViewProps {
  profile: StudentProfileDoc;
  attempts: QuizAttemptDoc[];
  language: AppLanguage;
  initialTopic?: string;
  subjects?: SubjectDefinition[];
  onSelectSubject: (subjectId: string) => Promise<void>;
  onAttemptSaved: (attempt: QuizAttemptDoc, addedMinutes: number) => void;
  onAttemptDeleted?: (attemptId: string) => void;
  onNavigate: (section: NavSection, topic?: string) => void;
}

type SetupTab = 'custom' | 'smart' | 'weak_analysis' | 'history';
type TimeLimitOption = 'auto' | '180' | '300' | '600' | '900';

interface LaunchOptions {
  subjectId: string;
  subjectName?: string;
  topic: string;
  difficulty: DifficultyLevel;
  questionCount: number;
  practiceMode: 'standard' | 'weak_topic_boost';
  excludePrompts?: string[];
  timeLimitOption?: TimeLimitOption;
}

const DIFFICULTY_OPTIONS: Array<{
  value: DifficultyLevel;
  label: string;
  hint: string;
}> = [
  { value: 'beginner', label: 'Easy', hint: '60s / question' },
  { value: 'intermediate', label: 'Medium', hint: '75s / question' },
  { value: 'advanced', label: 'Hard', hint: '90s / question' },
];

const TIME_LIMIT_OPTIONS: Array<{ value: TimeLimitOption; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: '180', label: '3 min' },
  { value: '300', label: '5 min' },
  { value: '600', label: '10 min' },
  { value: '900', label: '15 min' },
];

function formatDifficultyLabel(difficulty: DifficultyLevel): string {
  if (difficulty === 'beginner') return 'Easy';
  if (difficulty === 'advanced') return 'Hard';
  return 'Medium';
}

function getDifficultyBadgeClass(difficulty: DifficultyLevel): string {
  if (difficulty === 'beginner') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (difficulty === 'advanced') {
    return 'bg-rose-50 text-rose-700 border-rose-200';
  }
  return 'bg-amber-50 text-amber-700 border-amber-200';
}

function computeTimeLimitSeconds(
  questionCount: number,
  difficulty: DifficultyLevel,
  option: TimeLimitOption,
): number {
  if (option !== 'auto') {
    const parsed = Number(option);
    if (Number.isFinite(parsed) && parsed >= 60) return parsed;
  }
  const perQuestion =
    difficulty === 'beginner' ? 60 : difficulty === 'advanced' ? 90 : 75;
  return Math.max(120, questionCount * perQuestion);
}

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

function formatAttemptDate(attempt: QuizAttemptDoc): string {
  try {
    const date = attempt.createdAt?.toDate();
    if (!date) return 'Recent';
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Recent';
  }
}

export function QuizView({
  profile,
  attempts,
  language,
  initialTopic,
  subjects = SUBJECTS,
  onSelectSubject,
  onAttemptSaved,
  onAttemptDeleted,
  onNavigate,
}: QuizViewProps) {
  const educationLevel = profile.educationLevel ?? 'college';
  const subject = getSubjectById(profile.selectedSubjectId, subjects);
  const levelTopics = useMemo(
    () => getTopicsForSubjectLevel(subject, educationLevel),
    [subject, educationLevel],
  );

  const [topic, setTopic] = useState(initialTopic || levelTopics[0] || '');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('intermediate');
  const [questionCount, setQuestionCount] = useState(5);
  const [timeLimitOption, setTimeLimitOption] = useState<TimeLimitOption>('auto');
  const [setupTab, setSetupTab] = useState<SetupTab>('custom');

  const [phase, setPhase] = useState<'setup' | 'active' | 'results'>('setup');
  const [generating, setGenerating] = useState(false);
  const [grading, setGrading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [lastLaunchOpts, setLastLaunchOpts] = useState<LaunchOptions | null>(null);

  const [quiz, setQuiz] = useState<GeneratedQuiz | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [startedAt, setStartedAt] = useState<number>(0);
  const [totalTimeSeconds, setTotalTimeSeconds] = useState<number>(300);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(300);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [timeUpNotice, setTimeUpNotice] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [confirmIncompleteSubmit, setConfirmIncompleteSubmit] = useState(false);
  const [evaluation, setEvaluation] = useState<QuizEvaluationResult | null>(null);
  const [trophyFailed, setTrophyFailed] = useState(false);

  const [expandedAttemptId, setExpandedAttemptId] = useState<string | null>(null);
  const [deletingAttemptId, setDeletingAttemptId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const autoSubmittedRef = useRef(false);
  const handleSubmitRef = useRef<(isAuto?: boolean) => Promise<void>>(async () => {});

  useEffect(() => {
    setTopic(initialTopic || levelTopics[0] || '');
  }, [subject.id, educationLevel, initialTopic, levelTopics]);

  const startSessionWithQuiz = (
    generated: GeneratedQuiz,
    chosenTimeOption: TimeLimitOption = timeLimitOption,
  ) => {
    const limit = computeTimeLimitSeconds(
      generated.questions.length,
      generated.difficulty,
      chosenTimeOption,
    );
    autoSubmittedRef.current = false;
    setQuiz(generated);
    setAnswers(new Array(generated.questions.length).fill(-1));
    setCurrentIdx(0);
    setEvaluation(null);
    setSaveStatus('idle');
    setError(null);
    setTimeUpNotice(false);
    setConfirmExit(false);
    setConfirmIncompleteSubmit(false);
    setTotalTimeSeconds(limit);
    setRemainingSeconds(limit);
    setElapsedSeconds(0);
    setStartedAt(Date.now());
    setPhase('active');
  };

  const launchQuiz = async (opts: LaunchOptions) => {
    const targetSubject = getSubjectById(opts.subjectId, subjects);
    const resolvedSubjectName = opts.subjectName || targetSubject.name;
    const chosenTime = opts.timeLimitOption ?? timeLimitOption;
    const enrichedOpts: LaunchOptions = {
      ...opts,
      subjectName: resolvedSubjectName,
      timeLimitOption: chosenTime,
    };

    setLastLaunchOpts(enrichedOpts);
    setError(null);
    setGenerating(true);

    try {
      const generated = await generateQuiz({
        subjectId: opts.subjectId,
        subjectName: resolvedSubjectName,
        topic: opts.topic,
        difficulty: opts.difficulty,
        questionCount: opts.questionCount,
        educationLevel,
        language,
        practiceMode: opts.practiceMode,
        ...(opts.excludePrompts && opts.excludePrompts.length > 0
          ? { excludePrompts: opts.excludePrompts.slice(0, 15) }
          : {}),
      });
      startSessionWithQuiz(generated, chosenTime);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not generate quiz questions. Please check your connection and try again.',
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTopic = topic.trim() || levelTopics[0] || subject.name;
    await launchQuiz({
      subjectId: subject.id,
      subjectName: subject.name,
      topic: cleanTopic,
      difficulty,
      questionCount,
      practiceMode: 'standard',
      timeLimitOption,
    });
  };

  const handleRetakeSameQuiz = () => {
    if (!quiz) return;
    startSessionWithQuiz(quiz, timeLimitOption);
  };

  const handleGenerateNewQuestions = async () => {
    if (!quiz) return;
    await launchQuiz({
      subjectId: quiz.subjectId,
      subjectName: quiz.subjectName,
      topic: quiz.topic,
      difficulty: quiz.difficulty,
      questionCount: quiz.questions.length,
      practiceMode: lastLaunchOpts?.practiceMode ?? 'standard',
      excludePrompts: quiz.questions.map((q) => q.prompt),
      timeLimitOption,
    });
  };

  const handleSelectOption = (optionIdx: number) => {
    setConfirmIncompleteSubmit(false);
    setAnswers((prev) => {
      const next = [...prev];
      next[currentIdx] = optionIdx;
      return next;
    });
  };

  const handleClearSelection = () => {
    setAnswers((prev) => {
      const next = [...prev];
      next[currentIdx] = -1;
      return next;
    });
  };

  const handleSubmit = async (isAuto: boolean = false) => {
    if (!quiz || grading) return;
    setError(null);
    setConfirmIncompleteSubmit(false);
    setConfirmExit(false);
    setGrading(true);

    const rawElapsed = Math.floor((Date.now() - startedAt) / 1000);
    const duration = Math.max(1, Math.min(totalTimeSeconds, rawElapsed));
    if (isAuto) {
      setTimeUpNotice(true);
    }

    try {
      const result = await assessQuiz({
        subjectId: quiz.subjectId,
        subjectName: quiz.subjectName,
        topic: quiz.topic,
        difficulty: quiz.difficulty,
        language,
        questions: quiz.questions,
        selectedAnswers: answers,
      });

      setEvaluation(result);
      setElapsedSeconds(duration);
      setPhase('results');
      setSaveStatus('saving');

      const addedMinutes = Math.max(1, Math.ceil(duration / 60));
      try {
        const saved = await saveQuizAttempt(profile.uid, {
          subjectId: quiz.subjectId,
          subjectName: quiz.subjectName,
          topic: quiz.topic,
          difficulty: quiz.difficulty,
          totalQuestions: result.totalQuestions,
          correctCount: result.correctCount,
          scorePercent: result.scorePercent,
          durationSeconds: duration,
          strengths: result.strengths,
          weaknesses: result.weaknesses,
          aiFeedback: result.aiFeedback,
          language,
        });
        await logStudyProgress(
          profile.uid,
          profile.totalStudyMinutes,
          profile.streakDays,
          addedMinutes,
        );
        onAttemptSaved(saved, addedMinutes);
        setSaveStatus('saved');
      } catch {
        setSaveStatus('error');
        setError('Score shown above, but saving to your quiz history failed temporarily.');
      }
    } catch (err) {
      if (isAuto) {
        autoSubmittedRef.current = false;
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Could not evaluate your answers. Please click Submit to try again.',
      );
    } finally {
      setGrading(false);
    }
  };

  handleSubmitRef.current = handleSubmit;

  useEffect(() => {
    if (phase !== 'active' || startedAt <= 0 || grading) return;

    const tick = () => {
      const elapsed = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
      const rem = Math.max(0, totalTimeSeconds - elapsed);
      setElapsedSeconds(elapsed);
      setRemainingSeconds(rem);

      if (rem === 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        void handleSubmitRef.current(true);
      }
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [phase, startedAt, totalTimeSeconds, grading]);

  const handleRequestSubmit = () => {
    if (!quiz || grading) return;
    const unanswered = answers.filter((a) => a < 0).length;
    if (unanswered > 0 && !confirmIncompleteSubmit) {
      setConfirmIncompleteSubmit(true);
      return;
    }
    void handleSubmit(false);
  };

  const handleDeleteAttempt = async (attemptId: string) => {
    setDeletingAttemptId(attemptId);
    try {
      await deleteQuizAttempt(profile.uid, attemptId);
      onAttemptDeleted?.(attemptId);
      setConfirmDeleteId(null);
      if (expandedAttemptId === attemptId) {
        setExpandedAttemptId(null);
      }
    } catch {
      setError('Could not remove that quiz attempt right now.');
    } finally {
      setDeletingAttemptId(null);
    }
  };

  const topicRows = useMemo(() => computeTopicMastery(attempts), [attempts]);
  const weakTopics = topicRows.filter((t) => t.band === 'weak');
  const averageTopics = topicRows.filter((t) => t.band === 'average');
  const strongTopics = topicRows.filter((t) => t.band === 'strong');

  const answeredCount = answers.filter((a) => a >= 0).length;
  const unansweredActiveCount = quiz ? Math.max(0, quiz.questions.length - answeredCount) : 0;
  const avgHistoryScore =
    attempts.length > 0
      ? Math.round(attempts.reduce((sum, a) => sum + a.scorePercent, 0) / attempts.length)
      : 0;
  const bestHistoryScore =
    attempts.length > 0 ? Math.max(...attempts.map((a) => a.scorePercent)) : 0;

  const isTimerLow = remainingSeconds <= 60 && remainingSeconds > 20;
  const isTimerCritical = remainingSeconds <= 20;
  const previewLimitSeconds = computeTimeLimitSeconds(
    questionCount,
    difficulty,
    timeLimitOption,
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {phase === 'setup' && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="study-glass-card rounded-3xl overflow-hidden"
        >
          <div className="study-hero-quiz px-6 py-6 sm:px-8 sm:py-7 text-white relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 -right-12 w-56 h-56 rounded-full bg-sky-300/25 blur-3xl"
            />
            <p className="relative z-10 text-xs font-semibold text-sky-200 mb-1">
              Smart Assessment & Achievements
            </p>
            <h1 className="relative z-10 font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Smart Practice & Quiz Studio
            </h1>
            <p className="relative z-10 text-sm text-indigo-100/95 mt-1.5 max-w-2xl leading-relaxed">
              Generate AI-powered multiple-choice quizzes with a countdown timer, instant explanations, and full score history in{' '}
              {getLanguageMeta(language).nativeLabel} ({getLanguageMeta(language).label}).
            </p>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {/* Mode Selector Tabs */}
            <div className="flex flex-wrap gap-1 p-1 bg-indigo-50/75 border border-indigo-100 rounded-xl w-fit">
              {(
                [
                  { id: 'custom', label: 'Custom Quiz' },
                  { id: 'smart', label: 'Smart Practice Zone' },
                  { id: 'weak_analysis', label: 'Weak Topic Detection' },
                  {
                    id: 'history',
                    label:
                      attempts.length > 0
                        ? `Quiz History (${attempts.length})`
                        : 'Quiz History',
                  },
                ] as Array<{ id: SetupTab; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSetupTab(tab.id);
                    setError(null);
                  }}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    setupTab === tab.id
                      ? 'study-gradient-bg text-white shadow-sm'
                      : 'text-indigo-900/75 hover:text-indigo-950 hover:bg-white/60'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {error && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 flex-1 min-w-[200px]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{error}</span>
                </div>
                {lastLaunchOpts && !generating && (
                  <button
                    type="button"
                    onClick={() => void launchQuiz(lastLaunchOpts)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Retry
                  </button>
                )}
              </div>
            )}

            {generating && (
              <div className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50/90 via-white to-sky-50/90 p-5 flex items-center gap-4">
                <div className="w-11 h-11 rounded-xl study-gradient-bg text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Loader2 className="w-5 h-5 animate-spin" />
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-slate-900">
                    Generating your {formatDifficultyLabel(lastLaunchOpts?.difficulty ?? difficulty)} quiz...
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Writing fresh 4-option multiple-choice questions with step-by-step explanations for{' '}
                    <span className="font-semibold text-indigo-700">
                      {lastLaunchOpts?.topic ?? topic}
                    </span>
                    .
                  </p>
                </div>
              </div>
            )}

            {setupTab === 'custom' && (
              <div className="space-y-8">
                <form onSubmit={handleGenerate} className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <label className="block space-y-2">
                      <span className="text-sm font-semibold text-slate-800">Subject</span>
                      <select
                        value={subject.id}
                        onChange={(e) => void onSelectSubject(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all"
                      >
                        {subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-2">
                      <span className="text-sm font-semibold text-slate-800">Topic</span>
                      <input
                        type="text"
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        maxLength={120}
                        required
                        placeholder="Enter a topic or pick one below"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all"
                      />
                    </label>
                  </div>

                  {levelTopics.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {levelTopics.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setTopic(preset)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                            topic === preset
                              ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
                    <div className="space-y-2">
                      <span className="text-sm font-semibold text-slate-800 block">
                        Difficulty Level
                      </span>
                      <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
                        {DIFFICULTY_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setDifficulty(opt.value)}
                            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                              difficulty === opt.value
                                ? 'bg-white text-indigo-700 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {DIFFICULTY_OPTIONS.find((o) => o.value === difficulty)?.hint}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-800">Questions</span>
                        <span className="text-sm font-mono tabular-nums font-semibold text-indigo-700">
                          {questionCount}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={3}
                        max={10}
                        step={1}
                        value={questionCount}
                        onChange={(e) => setQuestionCount(Number(e.target.value))}
                        className="w-full accent-indigo-600 cursor-pointer"
                      />
                      <div className="flex justify-between text-[11px] text-slate-400 tabular-nums">
                        <span>3 quick</span>
                        <span>5 standard</span>
                        <span>10 deep</span>
                      </div>
                    </div>
                  </div>

                  {/* Countdown Time Limit */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-800 inline-flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-indigo-600" />
                        Time Limit
                      </span>
                      <span className="text-xs font-mono tabular-nums font-semibold text-indigo-700">
                        {formatDuration(previewLimitSeconds)} countdown
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5 p-1 bg-slate-100 rounded-xl">
                      {TIME_LIMIT_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setTimeLimitOption(opt.value)}
                          className={`py-2 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                            timeLimitOption === opt.value
                              ? 'bg-white text-indigo-700 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="submit"
                      disabled={generating}
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl study-gradient-bg text-white text-sm font-semibold shadow-md shadow-indigo-600/20 hover:opacity-95 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                    >
                      {generating ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Generating Quiz...
                        </>
                      ) : (
                        <>
                          <ClipboardCheck className="w-4 h-4" />
                          Generate Quiz
                        </>
                      )}
                    </button>
                    <span className="text-xs text-slate-500">
                      {questionCount} MCQs · {formatDifficultyLabel(difficulty)} ·{' '}
                      {formatDuration(previewLimitSeconds)} timer
                    </span>
                  </div>
                </form>

                {/* Compact Recent Quiz History preview */}
                {attempts.length > 0 && (
                  <div className="pt-6 border-t border-indigo-100 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-sm font-bold text-slate-900 inline-flex items-center gap-2">
                        <History className="w-4 h-4 text-indigo-600" />
                        Recent Quiz History
                      </h2>
                      <button
                        type="button"
                        onClick={() => setSetupTab('history')}
                        className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                      >
                        View all ({attempts.length})
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {attempts.slice(0, 3).map((att) => (
                        <button
                          key={att.id}
                          type="button"
                          onClick={() => {
                            setExpandedAttemptId(att.id);
                            setSetupTab('history');
                          }}
                          className="text-left rounded-xl border border-indigo-100 bg-white/90 hover:border-indigo-300 p-3.5 transition-all cursor-pointer space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${getDifficultyBadgeClass(att.difficulty)}`}
                            >
                              {formatDifficultyLabel(att.difficulty)}
                            </span>
                            <span
                              className={`font-display text-sm font-bold tabular-nums ${
                                att.scorePercent >= 80
                                  ? 'text-emerald-700'
                                  : att.scorePercent >= 60
                                    ? 'text-amber-700'
                                    : 'text-rose-700'
                              }`}
                            >
                              {att.scorePercent}%
                            </span>
                          </div>
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {att.topic}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {att.subjectName} · {att.correctCount}/{att.totalQuestions}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {setupTab === 'smart' && (
              <div className="space-y-5">
                <p className="text-sm text-slate-600">
                  Smart Practice automatically builds confidence-boosting extra drills for topics scoring below 80% in your real quiz history.
                </p>

                {topicRows.filter((t) => t.band !== 'strong').length === 0 ? (
                  <div className="p-10 rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/25 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-500 flex items-center justify-center mx-auto">
                      <Target className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-bold text-slate-900">
                      {attempts.length === 0
                        ? 'Take your first quiz to unlock Smart Practice'
                        : 'All assessed topics are currently strong (80%+)'}
                    </p>
                    <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                      You can launch a foundational practice session in {subject.name} right now.
                    </p>
                    <button
                      type="button"
                      disabled={generating}
                      onClick={() =>
                        void launchQuiz({
                          subjectId: subject.id,
                          subjectName: subject.name,
                          topic: levelTopics[0] || subject.name,
                          difficulty: 'beginner',
                          questionCount: 5,
                          practiceMode: 'weak_topic_boost',
                        })
                      }
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl study-gradient-bg text-white text-xs font-semibold study-btn-lift cursor-pointer"
                    >
                      {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                      Practice {levelTopics[0] || subject.name}
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {topicRows
                      .filter((t) => t.band !== 'strong')
                      .map((row) => (
                        <div
                          key={`${row.subjectId}-${row.topic}`}
                          className="border border-indigo-100 bg-white/95 rounded-2xl p-5 flex flex-col justify-between gap-4 study-card-hover"
                        >
                          <div>
                            <p
                              className={`text-xs font-semibold ${
                                row.band === 'weak' ? 'text-rose-700' : 'text-amber-700'
                              }`}
                            >
                              {getMasteryLabel(row.band, language)} · {row.avgScore}% avg
                            </p>
                            <h3 className="font-display text-base font-bold text-slate-900 mt-1">
                              {row.topic}
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">{row.subjectName}</p>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={generating}
                              onClick={() =>
                                void launchQuiz({
                                  subjectId: row.subjectId,
                                  subjectName: row.subjectName,
                                  topic: row.topic,
                                  difficulty: row.band === 'weak' ? 'beginner' : 'intermediate',
                                  questionCount: 5,
                                  practiceMode: 'weak_topic_boost',
                                })
                              }
                              className="flex-1 px-3 py-2 rounded-xl study-gradient-bg text-white text-xs font-semibold study-btn-lift cursor-pointer whitespace-nowrap disabled:opacity-60"
                            >
                              {generating ? 'Building...' : 'Start Booster Drill'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onNavigate('visual', row.topic)}
                              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors cursor-pointer"
                              title="Explain Visually"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}

            {setupTab === 'weak_analysis' && (
              <div className="space-y-6">
                <div className="grid grid-cols-3 gap-4">
                  <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4">
                    <p className="text-xs font-semibold text-rose-700">
                      {getMasteryLabel('weak', language)} (&lt;60%)
                    </p>
                    <p className="font-display text-2xl font-bold text-rose-700 tabular-nums mt-1">
                      {weakTopics.length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                    <p className="text-xs font-semibold text-amber-700">
                      {getMasteryLabel('average', language)} (60–79%)
                    </p>
                    <p className="font-display text-2xl font-bold text-amber-700 tabular-nums mt-1">
                      {averageTopics.length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                    <p className="text-xs font-semibold text-emerald-700">
                      {getMasteryLabel('strong', language)} (80%+)
                    </p>
                    <p className="font-display text-2xl font-bold text-emerald-700 tabular-nums mt-1">
                      {strongTopics.length}
                    </p>
                  </div>
                </div>

                {topicRows.length === 0 ? (
                  <div className="p-8 rounded-xl border border-dashed border-slate-300 text-center text-sm text-slate-500">
                    Complete at least one quiz so StudyAI can analyze your weak, average, and strong topics.
                  </div>
                ) : (
                  <>
                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={topicRows}
                          margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                          <XAxis
                            dataKey="topic"
                            tick={{ fill: '#64748b', fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            domain={[0, 100]}
                            tick={{ fill: '#64748b', fontSize: 12 }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0f1535',
                              border: 'none',
                              borderRadius: '10px',
                              color: '#f8fafc',
                              fontSize: '12px',
                            }}
                            formatter={(value: unknown) => [`${String(value)}%`, 'Avg Score']}
                          />
                          <Bar dataKey="avgScore" radius={[6, 6, 0, 0]} maxBarSize={42}>
                            {topicRows.map((entry) => (
                              <Cell
                                key={`${entry.subjectId}-${entry.topic}`}
                                fill={
                                  entry.band === 'weak'
                                    ? '#e11d48'
                                    : entry.band === 'average'
                                      ? '#d97706'
                                      : '#059669'
                                }
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="space-y-3">
                      {topicRows.map((row) => {
                        const barClass =
                          row.band === 'weak'
                            ? 'bg-rose-500'
                            : row.band === 'average'
                              ? 'bg-amber-500'
                              : 'bg-emerald-500';
                        const textClass =
                          row.band === 'weak'
                            ? 'text-rose-700'
                            : row.band === 'average'
                              ? 'text-amber-700'
                              : 'text-emerald-700';

                        return (
                          <div key={`${row.subjectId}-${row.topic}`} className="space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-slate-800">
                                {row.topic} ·{' '}
                                <span className="font-normal text-slate-500">
                                  {row.subjectName}
                                </span>
                              </span>
                              <div className="flex items-center gap-3">
                                <span
                                  className={`font-semibold inline-flex items-center gap-1 tabular-nums ${textClass}`}
                                >
                                  {row.band === 'weak' && (
                                    <AlertTriangle className="w-3.5 h-3.5" />
                                  )}
                                  {row.band === 'strong' && (
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                  )}
                                  {getMasteryLabel(row.band, language)} · {row.avgScore}%
                                </span>
                                <button
                                  type="button"
                                  disabled={generating}
                                  onClick={() =>
                                    void launchQuiz({
                                      subjectId: row.subjectId,
                                      subjectName: row.subjectName,
                                      topic: row.topic,
                                      difficulty:
                                        row.band === 'weak' ? 'beginner' : 'intermediate',
                                      questionCount: 5,
                                      practiceMode:
                                        row.band === 'weak' ? 'weak_topic_boost' : 'standard',
                                    })
                                  }
                                  className="font-semibold text-indigo-600 hover:underline cursor-pointer disabled:opacity-50"
                                >
                                  Practice
                                </button>
                              </div>
                            </div>
                            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${barClass}`}
                                style={{ width: `${row.avgScore}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {setupTab === 'history' && (
              <div className="space-y-5">
                {attempts.length === 0 ? (
                  <div className="p-10 rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/25 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-500 flex items-center justify-center mx-auto">
                      <History className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-bold text-slate-900">No quiz attempts saved yet</p>
                    <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                      Every completed quiz is automatically saved here with your score, timing, strengths, weaknesses, and feedback.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSetupTab('custom')}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl study-gradient-bg text-white text-xs font-semibold cursor-pointer"
                    >
                      Take Your First Quiz
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3.5">
                        <p className="text-[11px] font-medium text-indigo-700">Attempts</p>
                        <p className="font-display text-xl font-bold text-slate-900 tabular-nums mt-0.5">
                          {attempts.length}
                        </p>
                      </div>
                      <div className="rounded-xl border border-sky-100 bg-sky-50/60 p-3.5">
                        <p className="text-[11px] font-medium text-sky-700">Avg Score</p>
                        <p className="font-display text-xl font-bold text-slate-900 tabular-nums mt-0.5">
                          {avgHistoryScore}%
                        </p>
                      </div>
                      <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3.5">
                        <p className="text-[11px] font-medium text-emerald-700">Best Score</p>
                        <p className="font-display text-xl font-bold text-emerald-700 tabular-nums mt-0.5">
                          {bestHistoryScore}%
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {attempts.map((att) => {
                        const isExpanded = expandedAttemptId === att.id;
                        const isConfirmingDelete = confirmDeleteId === att.id;
                        const scoreColor =
                          att.scorePercent >= 80
                            ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                            : att.scorePercent >= 60
                              ? 'text-amber-700 bg-amber-50 border-amber-200'
                              : 'text-rose-700 bg-rose-50 border-rose-200';

                        return (
                          <div
                            key={att.id}
                            className="rounded-2xl border border-indigo-100 bg-white/95 overflow-hidden transition-shadow hover:shadow-sm"
                          >
                            <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${getDifficultyBadgeClass(att.difficulty)}`}
                                  >
                                    {formatDifficultyLabel(att.difficulty)}
                                  </span>
                                  <span className="text-xs font-medium text-slate-500">
                                    {att.subjectName}
                                  </span>
                                  <span className="text-[11px] text-slate-400">
                                    {formatAttemptDate(att)}
                                  </span>
                                </div>
                                <h3 className="font-display text-sm font-bold text-slate-900 truncate">
                                  {att.topic}
                                </h3>
                                <p className="text-xs text-slate-500 tabular-nums">
                                  {att.correctCount}/{att.totalQuestions} marks ·{' '}
                                  {formatDuration(att.durationSeconds)} taken
                                </p>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <span
                                  className={`font-display text-base font-bold tabular-nums px-3 py-1 rounded-xl border ${scoreColor}`}
                                >
                                  {att.scorePercent}%
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedAttemptId(isExpanded ? null : att.id)
                                  }
                                  className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                                  aria-label={isExpanded ? 'Hide details' : 'Show details'}
                                >
                                  {isExpanded ? (
                                    <ChevronUp className="w-4 h-4" />
                                  ) : (
                                    <ChevronDown className="w-4 h-4" />
                                  )}
                                </button>
                              </div>
                            </div>

                            {isExpanded && (
                              <div className="px-4 pb-4 pt-2 border-t border-slate-100 bg-slate-50/60 space-y-3">
                                <p className="text-xs text-slate-700 leading-relaxed">
                                  {att.aiFeedback}
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                  <div>
                                    <p className="font-semibold text-emerald-700 mb-0.5">
                                      Strengths
                                    </p>
                                    <p className="text-slate-600">
                                      {att.strengths.length > 0
                                        ? att.strengths.join(' · ')
                                        : 'Keep building momentum on this topic.'}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="font-semibold text-amber-700 mb-0.5">
                                      Focus areas
                                    </p>
                                    <p className="text-slate-600">
                                      {att.weaknesses.length > 0
                                        ? att.weaknesses.join(' · ')
                                        : 'Strong mastery across tested concepts.'}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                                  <button
                                    type="button"
                                    disabled={generating}
                                    onClick={() =>
                                      void launchQuiz({
                                        subjectId: att.subjectId,
                                        subjectName: att.subjectName,
                                        topic: att.topic,
                                        difficulty: att.difficulty,
                                        questionCount: Math.min(10, Math.max(3, att.totalQuestions)),
                                        practiceMode: 'standard',
                                      })
                                    }
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg study-gradient-bg text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    Practice Again
                                  </button>

                                  {isConfirmingDelete ? (
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs text-rose-700 font-medium">
                                        Remove?
                                      </span>
                                      <button
                                        type="button"
                                        disabled={deletingAttemptId === att.id}
                                        onClick={() => void handleDeleteAttempt(att.id)}
                                        className="px-2.5 py-1 rounded-md bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer"
                                      >
                                        {deletingAttemptId === att.id ? 'Removing...' : 'Yes'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteId(null)}
                                        className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-slate-600 text-xs font-semibold cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(att.id)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      Delete
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </motion.div>
      )}

      {phase === 'active' && quiz && (
        <div className="study-glass-card rounded-3xl overflow-hidden">
          <div className="px-5 py-4 sm:px-6 border-b border-indigo-100/80 bg-gradient-to-r from-sky-50/70 via-white/90 to-indigo-50/70 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-0.5">
                <span className="text-xs font-medium text-indigo-600">
                  {quiz.subjectName}
                </span>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${getDifficultyBadgeClass(quiz.difficulty)}`}
                >
                  {formatDifficultyLabel(quiz.difficulty)}
                </span>
              </div>
              <h2 className="font-display text-lg font-bold text-slate-900 truncate">
                {quiz.title}
              </h2>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div
                aria-label="Countdown timer"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-mono font-bold tabular-nums transition-colors ${
                  isTimerCritical
                    ? 'bg-rose-50 border-rose-300 text-rose-700 animate-pulse'
                    : isTimerLow
                      ? 'bg-amber-50 border-amber-300 text-amber-700'
                      : 'bg-white border-indigo-200 text-indigo-700'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                {formatDuration(remainingSeconds)}
              </div>

              <button
                type="button"
                onClick={() => setConfirmExit(true)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:border-rose-200 hover:text-rose-700 cursor-pointer whitespace-nowrap"
              >
                Exit
              </button>
            </div>
          </div>

          {/* Slim countdown progress bar */}
          <div className="h-1.5 bg-indigo-100/70 w-full overflow-hidden">
            <motion.div
              className={`h-full w-full origin-left ${
                isTimerCritical
                  ? 'bg-rose-500'
                  : isTimerLow
                    ? 'bg-amber-500'
                    : 'study-gradient-bg'
              }`}
              initial={false}
              animate={{
                scaleX:
                  totalTimeSeconds > 0
                    ? Math.max(0, Math.min(1, remainingSeconds / totalTimeSeconds))
                    : 0,
              }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
            />
          </div>

          {confirmExit && (
            <div className="mx-5 sm:mx-8 mt-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-amber-900 font-medium">
                Leave this quiz? Your current answers will not be saved.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmExit(false);
                    setPhase('setup');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 cursor-pointer"
                >
                  Exit Quiz
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmExit(false)}
                  className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-amber-900 font-semibold cursor-pointer"
                >
                  Keep Going
                </button>
              </div>
            </div>
          )}

          {/* Question Jump Navigator */}
          <div className="px-5 sm:px-8 pt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5" aria-label="Question navigator">
              {quiz.questions.map((q, idx) => {
                const isCurrent = idx === currentIdx;
                const isAnswered = answers[idx] >= 0;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setCurrentIdx(idx);
                      setConfirmIncompleteSubmit(false);
                    }}
                    aria-label={`Go to question ${idx + 1}${isAnswered ? ' (answered)' : ''}`}
                    className={`w-8 h-8 rounded-lg text-xs font-bold tabular-nums transition-all cursor-pointer border ${
                      isCurrent
                        ? 'study-gradient-bg text-white border-transparent shadow-sm'
                        : isAnswered
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {answeredCount} of {quiz.questions.length} answered
            </span>
          </div>

          <div className="p-5 sm:p-8 pt-5">
            {grading ? (
              <div className="py-14 flex flex-col items-center justify-center text-center gap-3">
                <div className="w-12 h-12 rounded-2xl study-gradient-bg text-white flex items-center justify-center shadow-md">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
                <p className="font-display text-lg font-bold text-slate-900">
                  {timeUpNotice ? "Time's up — grading your answers..." : 'Evaluating your quiz...'}
                </p>
                <p className="text-xs text-slate-500 max-w-sm">
                  Calculating marks, accuracy, strengths, focus areas, and question explanations.
                </p>
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={quiz.questions[currentIdx].id}
                  initial={{ opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -14 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <p className="text-xs font-semibold text-indigo-600">
                        Question {currentIdx + 1} of {quiz.questions.length} ·{' '}
                        {quiz.questions[currentIdx].conceptTag}
                      </p>
                      {answers[currentIdx] >= 0 && (
                        <button
                          type="button"
                          onClick={handleClearSelection}
                          className="text-xs font-medium text-slate-500 hover:text-slate-800 underline cursor-pointer"
                        >
                          Clear selection
                        </button>
                      )}
                    </div>
                    <h3 className="font-display text-xl font-bold text-slate-900 leading-snug">
                      {quiz.questions[currentIdx].prompt}
                    </h3>
                  </div>

                  <div className="space-y-3">
                    {quiz.questions[currentIdx].options.map((opt, idx) => {
                      const selected = answers[currentIdx] === idx;
                      const letter = String.fromCharCode(65 + idx);
                      return (
                        <button
                          key={`${quiz.questions[currentIdx].id}-${idx}`}
                          type="button"
                          onClick={() => handleSelectOption(idx)}
                          className={`w-full flex items-start gap-4 p-4 rounded-xl border text-left transition-all cursor-pointer ${
                            selected
                              ? 'border-indigo-600 bg-indigo-50/70 text-slate-900 ring-2 ring-indigo-500/20'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className={`shrink-0 w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center ${
                              selected
                                ? 'study-gradient-bg text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {letter}
                          </span>
                          <span className="text-sm leading-relaxed pt-0.5">{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              </AnimatePresence>
            )}

            {error && (
              <div
                role="alert"
                className="mt-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700 flex items-center gap-2.5"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            {confirmIncompleteSubmit && !grading && (
              <div className="mt-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="text-amber-900 font-medium">
                  You have {unansweredActiveCount} unanswered{' '}
                  {unansweredActiveCount === 1 ? 'question' : 'questions'}. Submit anyway?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSubmit(false)}
                    className="px-3.5 py-1.5 rounded-lg study-gradient-bg text-white font-semibold cursor-pointer"
                  >
                    Submit Anyway
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmIncompleteSubmit(false)}
                    className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-amber-900 font-semibold cursor-pointer"
                  >
                    Keep Answering
                  </button>
                </div>
              </div>
            )}

            {!grading && (
              <div className="mt-8 pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                    disabled={currentIdx === 0}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Previous
                  </button>
                  {answeredCount === quiz.questions.length &&
                    currentIdx < quiz.questions.length - 1 && (
                      <button
                        type="button"
                        onClick={handleRequestSubmit}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 text-sm font-semibold hover:bg-indigo-100 cursor-pointer whitespace-nowrap"
                      >
                        Submit Now
                      </button>
                    )}
                </div>

                {currentIdx < quiz.questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentIdx((i) => Math.min(quiz.questions.length - 1, i + 1))
                    }
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    Next
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleRequestSubmit}
                    disabled={grading}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg study-gradient-bg text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    Submit Quiz
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {phase === 'results' &&
        quiz &&
        evaluation &&
        (() => {
          const mood = getScoreMood(evaluation.scorePercent);
          const achievement = getQuizAchievement(evaluation.scorePercent);
          const totalQ = evaluation.totalQuestions;
          const correctCount = evaluation.correctCount;
          const computedAnswered = answers.filter((a) => a >= 0).length;
          const resultAnswered = evaluation.answeredCount ?? computedAnswered;
          const resultUnanswered =
            evaluation.unansweredCount ?? Math.max(0, totalQ - resultAnswered);
          const incorrectCount =
            evaluation.incorrectCount ?? Math.max(0, resultAnswered - correctCount);
          const accuracyPercent =
            evaluation.accuracyPercent ??
            (resultAnswered > 0 ? Math.round((correctCount / resultAnswered) * 100) : 0);

          const celebrationParticles = [
            { x: -72, y: -42, delay: 0.05, color: '#f59e0b' },
            { x: 76, y: -38, delay: 0.1, color: '#4f46e5' },
            { x: -58, y: 44, delay: 0.14, color: '#10b981' },
            { x: 64, y: 42, delay: 0.08, color: '#eab308' },
            { x: -18, y: -68, delay: 0.12, color: '#7c3aed' },
            { x: 26, y: -64, delay: 0.16, color: '#f59e0b' },
          ];

          return (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-6"
            >
              {timeUpNotice && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900 flex items-center gap-2">
                  <Clock className="w-4 h-4 shrink-0 text-amber-600" />
                  <span>
                    Time expired — your quiz was automatically submitted with the answers you had selected.
                  </span>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700 flex items-center gap-2"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{error}</span>
                </div>
              )}

              {/* Achievement Celebration Card */}
              <div
                className={`relative overflow-hidden border rounded-2xl p-6 sm:p-8 ${achievement.bgClass} ${achievement.borderClass}`}
              >
                <div className="flex flex-col md:flex-row items-center gap-7 sm:gap-9">
                  {/* Visual Trophy / Star / Supportive Ring */}
                  <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
                    {achievement.celebrate &&
                      celebrationParticles.map((p, idx) => (
                        <motion.span
                          key={idx}
                          aria-hidden="true"
                          initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
                          animate={{
                            opacity: [0, 1, 0],
                            scale: [0.4, 1.15, 0.5],
                            x: p.x,
                            y: p.y,
                          }}
                          transition={{
                            duration: 1.4,
                            delay: p.delay,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          style={{ backgroundColor: p.color }}
                          className="pointer-events-none absolute w-2.5 h-2.5 rounded-full"
                        />
                      ))}

                    {achievement.tier === 'high' && !trophyFailed ? (
                      <motion.div
                        initial={{ scale: 0.85, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                        className="relative w-40 h-40 rounded-full overflow-hidden border-4 border-amber-300 shadow-lg bg-[#0f1535]"
                      >
                        <img
                          src={QUIZ_TROPHY_IMAGE_URL}
                          alt="Gold achievement trophy"
                          referrerPolicy="no-referrer"
                          onError={() => setTrophyFailed(true)}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0f1535]/95 via-[#0f1535]/60 to-transparent pt-6 pb-2 text-center">
                          <span className="font-display text-lg font-bold text-amber-200 tabular-nums">
                            {evaluation.scorePercent}%
                          </span>
                        </div>
                      </motion.div>
                    ) : (
                      <div className="relative w-40 h-40 flex items-center justify-center">
                        <svg
                          className="w-40 h-40 -rotate-90"
                          viewBox="0 0 120 120"
                          aria-hidden="true"
                        >
                          <circle
                            cx="60"
                            cy="60"
                            r="52"
                            stroke="#e2e8f0"
                            strokeWidth="10"
                            fill="none"
                          />
                          <circle
                            cx="60"
                            cy="60"
                            r="52"
                            stroke={achievement.ringColor}
                            strokeWidth="10"
                            strokeLinecap="round"
                            fill="none"
                            strokeDasharray={`${(evaluation.scorePercent / 100) * 326.7} 326.7`}
                          />
                        </svg>
                        <motion.div
                          initial={{ scale: 0.85, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ duration: 0.35 }}
                          className="absolute inset-0 flex flex-col items-center justify-center"
                        >
                          {achievement.tier === 'high' ? (
                            <Trophy className="w-7 h-7 text-amber-600 mb-1" />
                          ) : achievement.tier === 'medium' ? (
                            <Star className="w-7 h-7 text-indigo-600 fill-indigo-100 mb-1" />
                          ) : (
                            <BookOpenCheck className="w-7 h-7 text-sky-600 mb-1" />
                          )}
                          <span className="font-display text-2xl font-bold text-slate-900 tabular-nums leading-none">
                            {evaluation.scorePercent}%
                          </span>
                          <span className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                            {mood.emoji} {mood.key}
                          </span>
                        </motion.div>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-4 text-center md:text-left">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-xs font-semibold text-slate-600">
                        <span>{achievement.badgeText}</span>
                        <span>·</span>
                        <span>{quiz.subjectName}</span>
                        <span>·</span>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] ${getDifficultyBadgeClass(quiz.difficulty)}`}
                        >
                          {formatDifficultyLabel(quiz.difficulty)}
                        </span>
                        <span>·</span>
                        <span className="tabular-nums">
                          {formatDuration(elapsedSeconds)} / {formatDuration(totalTimeSeconds)}
                        </span>
                        {saveStatus === 'saved' && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md text-[10px]">
                            <CheckCircle2 className="w-3 h-3" />
                            Saved to history
                          </span>
                        )}
                      </div>
                      <h2
                        className={`font-display text-2xl sm:text-3xl font-bold tracking-tight ${achievement.textClass}`}
                      >
                        {achievement.headline}
                      </h2>
                      <p className="text-sm font-medium text-slate-700">
                        {achievement.title} — {achievement.message}
                      </p>
                    </div>

                    {/* Explicit 5-Metric Score Breakdown */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
                      <div className="rounded-xl bg-white/90 border border-slate-200/80 p-3 text-left">
                        <p className="text-[11px] font-medium text-slate-500">Total Marks</p>
                        <p className="font-display text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                          {correctCount}/{totalQ}
                        </p>
                      </div>
                      <div className="rounded-xl bg-white/90 border border-indigo-200/80 p-3 text-left">
                        <p className="text-[11px] font-medium text-indigo-700">Percentage</p>
                        <p className="font-display text-lg font-bold text-indigo-700 tabular-nums mt-0.5">
                          {evaluation.scorePercent}%
                        </p>
                      </div>
                      <div className="rounded-xl bg-white/90 border border-sky-200/80 p-3 text-left">
                        <p className="text-[11px] font-medium text-sky-700">Accuracy</p>
                        <p className="font-display text-lg font-bold text-sky-700 tabular-nums mt-0.5">
                          {accuracyPercent}%
                        </p>
                        <p className="text-[10px] text-slate-500 tabular-nums">
                          {resultAnswered}/{totalQ} answered
                        </p>
                      </div>
                      <div className="rounded-xl bg-white/90 border border-emerald-200/80 p-3 text-left">
                        <p className="text-[11px] font-medium text-emerald-700">Correct</p>
                        <p className="font-display text-lg font-bold text-emerald-700 tabular-nums mt-0.5">
                          {correctCount}
                        </p>
                      </div>
                      <div className="rounded-xl bg-white/90 border border-rose-200/80 p-3 text-left col-span-2 sm:col-span-1">
                        <p className="text-[11px] font-medium text-rose-700">Incorrect</p>
                        <p className="font-display text-lg font-bold text-rose-700 tabular-nums mt-0.5">
                          {incorrectCount}
                        </p>
                        {resultUnanswered > 0 && (
                          <p className="text-[10px] text-slate-500 tabular-nums">
                            {resultUnanswered} skipped
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Improvement Suggestions & Coaching */}
                    <div className="pt-1 space-y-2 text-left">
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {evaluation.aiFeedback}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                        <div>
                          <p className="text-xs font-semibold text-emerald-700 mb-0.5">
                            Strengths
                          </p>
                          <p className="text-xs text-slate-600">
                            {evaluation.strengths.length > 0
                              ? evaluation.strengths.join(' · ')
                              : 'Great effort getting started—every attempt builds recall.'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-amber-700 mb-0.5">
                            Improvement suggestions
                          </p>
                          <p className="text-xs text-slate-600">
                            {evaluation.weaknesses.length > 0
                              ? `Review ${evaluation.weaknesses.join(', ')} with the Visual Lab or Flashcards before your next attempt.`
                              : 'Keep challenging yourself with higher difficulty or a new topic!'}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap justify-center md:justify-start gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={handleRetakeSameQuiz}
                        disabled={generating}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg study-gradient-bg text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Retake Quiz
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleGenerateNewQuestions()}
                        disabled={generating}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-indigo-300 bg-indigo-50 text-indigo-700 text-sm font-semibold hover:bg-indigo-100 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                      >
                        {generating ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Sparkles className="w-4 h-4" />
                        )}
                        {generating ? 'Generating...' : 'New Questions'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setPhase('setup');
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:border-indigo-300 cursor-pointer whitespace-nowrap"
                      >
                        Change Settings
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('visual', quiz.topic)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:border-indigo-300 cursor-pointer whitespace-nowrap"
                      >
                        <Eye className="w-4 h-4" />
                        Visual Lab
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('flashcards', quiz.topic)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:border-indigo-300 cursor-pointer whitespace-nowrap"
                      >
                        Flashcards
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('tutor', quiz.topic)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:border-indigo-300 cursor-pointer whitespace-nowrap"
                      >
                        <MessageSquareText className="w-4 h-4" />
                        Review with AI
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white/90 backdrop-blur-md border border-indigo-100/80 shadow-sm shadow-indigo-950/5 rounded-2xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    Question-by-question review
                  </h3>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {correctCount} correct · {incorrectCount} incorrect
                    {resultUnanswered > 0 ? ` · ${resultUnanswered} skipped` : ''}
                  </span>
                </div>

                <div className="divide-y divide-slate-100">
                  {quiz.questions.map((q, idx) => {
                    const note = evaluation.questionNotes[idx];
                    const selectedIdx = answers[idx] ?? -1;
                    const isSkipped = selectedIdx < 0;
                    const isCorrect = note?.isCorrect ?? selectedIdx === q.correctIndex;
                    const explanationText =
                      note?.coachingNote && note.coachingNote.trim().length > 0
                        ? note.coachingNote
                        : q.explanation;

                    return (
                      <div key={q.id} className="py-5 first:pt-2 last:pb-2 space-y-3">
                        <div className="flex items-start gap-3">
                          {isCorrect ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                          )}
                          <div className="space-y-3 flex-1 min-w-0">
                            <div>
                              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                                <span>
                                  Question {idx + 1} · {q.conceptTag}
                                </span>
                                {isCorrect ? (
                                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                                    Correct
                                  </span>
                                ) : isSkipped ? (
                                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-semibold">
                                    Skipped
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-semibold">
                                    Incorrect
                                  </span>
                                )}
                              </div>
                              <p className="text-sm font-semibold text-slate-900 mt-1">
                                {q.prompt}
                              </p>
                            </div>

                            {/* All 4 options clearly marked */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {q.options.map((opt, optIdx) => {
                                const isRightOpt = optIdx === q.correctIndex;
                                const isUserPick = optIdx === selectedIdx;
                                const letter = String.fromCharCode(65 + optIdx);

                                let optClass =
                                  'border-slate-200 bg-slate-50/70 text-slate-600';
                                if (isRightOpt) {
                                  optClass =
                                    'border-emerald-300 bg-emerald-50 text-emerald-900 font-medium';
                                } else if (isUserPick && !isCorrect) {
                                  optClass =
                                    'border-rose-300 bg-rose-50 text-rose-900 font-medium';
                                }

                                return (
                                  <div
                                    key={`${q.id}-rev-${optIdx}`}
                                    className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs ${optClass}`}
                                  >
                                    <span className="font-bold shrink-0">{letter}.</span>
                                    <span className="flex-1 leading-relaxed">{opt}</span>
                                    {isRightOpt && (
                                      <span className="shrink-0 text-[10px] font-bold text-emerald-700">
                                        {isUserPick ? 'Your pick' : 'Correct'}
                                      </span>
                                    )}
                                    {isUserPick && !isRightOpt && (
                                      <span className="shrink-0 text-[10px] font-bold text-rose-700">
                                        Your pick
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>

                            {/* Explanation box */}
                            <div className="rounded-xl bg-indigo-50/60 border border-indigo-100 p-3 text-xs text-slate-700 leading-relaxed">
                              <span className="font-semibold text-indigo-700">Explanation: </span>
                              {explanationText}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          );
        })()}
    </div>
  );
}
