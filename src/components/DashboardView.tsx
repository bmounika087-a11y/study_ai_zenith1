import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Bot,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Clock,
  Compass,
  Eye,
  Flame,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Target,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  AVATAR_PRESETS,
  BTECH_BRANCHES,
  DEFAULT_BTECH_CLASS,
  EDUCATION_LEVELS,
  MASCOT_IMAGE_URL,
  SUBJECTS,
  computeGamificationStats,
  computeTopicMastery,
  getLanguageMeta,
  getPerformanceMotivation,
  getQuizAchievement,
  getScoreMood,
  getSubjectById,
  getTimeOfDayGreeting,
  type AppLanguage,
  type BtechClassPreference,
  type BtechSubject,
  type SubjectDefinition,
} from '../shared/catalog';
import { getMasteryLabel } from '../shared/i18n';
import {
  logStudyProgress,
  type QuizAttemptDoc,
  type StudentProfileDoc,
  type StudyPlanDoc,
} from '../lib/firebase';
import type { ProgressSummaryResponse } from '../lib/api';
import { BtechClassBrowser } from './BtechClassBrowser';
import { LearningUniverseHub } from './LearningUniverseHub';
import { MemoryGardenSection } from './MemoryGardenSection';

export type NavSection =
  | 'dashboard'
  | 'subjects'
  | 'tutor'
  | 'visual'
  | 'quiz'
  | 'memory'
  | 'flashcards'
  | 'documents'
  | 'content'
  | 'roadmap'
  | 'analytics'
  | 'voice'
  | 'profile'
  | 'settings';

interface DashboardViewProps {
  profile: StudentProfileDoc;
  attempts: QuizAttemptDoc[];
  plans: StudyPlanDoc[];
  contentCount: number;
  language: AppLanguage;
  progressSummary?: ProgressSummaryResponse | null;
  subjects?: SubjectDefinition[];
  btechClass?: BtechClassPreference;
  onChangeBtechClass?: (next: BtechClassPreference) => void;
  onNavigate: (section: NavSection, topic?: string) => void;
  onOpenSubject?: (subjectId: string) => void;
  onSelectSubject: (subjectId: string) => void;
  onMinutesLogged: (addedMinutes: number) => void;
}

const TIMER_PRESETS = [
  { id: 'focus', label: '25m Focus', minutes: 25 },
  { id: 'sprint', label: '15m Sprint', minutes: 15 },
  { id: 'break', label: '5m Break', minutes: 5 },
] as const;

export function DashboardView({
  profile,
  attempts,
  plans,
  contentCount,
  language,
  progressSummary,
  subjects = SUBJECTS,
  btechClass = DEFAULT_BTECH_CLASS,
  onChangeBtechClass,
  onNavigate,
  onOpenSubject,
  onSelectSubject,
  onMinutesLogged,
}: DashboardViewProps) {
  const activeSubject: SubjectDefinition = getSubjectById(profile.selectedSubjectId, subjects);
  const [mascotFailed, setMascotFailed] = useState(false);

  // Focus Study Timer state
  const [presetMinutes, setPresetMinutes] = useState<number>(25);
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [loggingMinutes, setLoggingMinutes] = useState<boolean>(false);
  const [timerNotice, setTimerNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          setTimerNotice('Session complete. Click Log Session to save your study minutes.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const elapsedMinutes = Math.max(1, Math.round((presetMinutes * 60 - secondsLeft) / 60));
  const canLogSession = secondsLeft < presetMinutes * 60 || secondsLeft === 0;

  const selectPreset = (minutes: number) => {
    setTimerRunning(false);
    setPresetMinutes(minutes);
    setSecondsLeft(minutes * 60);
    setTimerNotice(null);
  };

  const handleLogFocusSession = async () => {
    if (!canLogSession || loggingMinutes) return;
    const minutesToSave = secondsLeft === 0 ? presetMinutes : elapsedMinutes;
    setLoggingMinutes(true);
    setTimerNotice(null);
    try {
      await logStudyProgress(
        profile.uid,
        profile.totalStudyMinutes,
        profile.streakDays,
        minutesToSave,
      );
      onMinutesLogged(minutesToSave);
      setTimerRunning(false);
      setSecondsLeft(presetMinutes * 60);
      setTimerNotice(
        `Logged ${minutesToSave} study minute${minutesToSave === 1 ? '' : 's'} to your workspace.`,
      );
    } catch {
      setTimerNotice('Could not save study time right now. Please try again.');
    } finally {
      setLoggingMinutes(false);
    }
  };

  const timerDisplay = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(
    secondsLeft % 60,
  ).padStart(2, '0')}`;

  const metrics = useMemo(() => {
    const activeGoals = plans.filter((p) => p.status !== 'completed').length;
    const completedGoals = plans.filter((p) => p.status === 'completed').length;
    const highScoreQuizCount = attempts.filter((a) => a.scorePercent >= 80).length;
    if (progressSummary && progressSummary.totalQuizzes === Math.min(attempts.length, 100)) {
      return {
        totalQuizzes: attempts.length,
        averageScore: progressSummary.averageScore,
        bestScore: progressSummary.bestScore,
        activeGoals,
        completedGoals,
        highScoreQuizCount,
      };
    }
    const totalQuizzes = attempts.length;
    const averageScore =
      totalQuizzes > 0
        ? Math.round(attempts.reduce((sum, a) => sum + a.scorePercent, 0) / totalQuizzes)
        : 0;
    const bestScore =
      totalQuizzes > 0 ? Math.max(...attempts.map((a) => a.scorePercent)) : 0;
    return {
      totalQuizzes,
      averageScore,
      bestScore,
      activeGoals,
      completedGoals,
      highScoreQuizCount,
    };
  }, [attempts, plans, progressSummary]);

  const summaryMatchesAttempts =
    Boolean(progressSummary) && progressSummary!.totalQuizzes === Math.min(attempts.length, 100);
  const topicRows = useMemo(
    () => (summaryMatchesAttempts ? progressSummary!.topicMastery : computeTopicMastery(attempts)),
    [summaryMatchesAttempts, progressSummary, attempts],
  );
  const weakTopics = summaryMatchesAttempts
    ? progressSummary!.weakTopics
    : topicRows.filter((t) => t.band === 'weak');
  const strongTopics = topicRows.filter((t) => t.band === 'strong');

  // Exam Readiness ring (real data only)
  const readiness = useMemo(() => {
    if (metrics.totalQuizzes === 0) return null;
    if (summaryMatchesAttempts && progressSummary?.examReadiness) {
      const { score, label } = progressSummary.examReadiness;
      const strokeColor = score >= 80 ? '#10b981' : score >= 60 ? '#4f46e5' : '#e11d48';
      return { score, label, strokeColor };
    }
    const topicTotal = Math.max(1, topicRows.length);
    const strongRatio = (strongTopics.length / topicTotal) * 100;
    const planTotal = plans.length;
    const planRatio =
      planTotal > 0 ? (metrics.completedGoals / planTotal) * 100 : metrics.averageScore;
    const score = Math.round(
      Math.min(100, metrics.averageScore * 0.6 + strongRatio * 0.25 + planRatio * 0.15),
    );
    const label = score >= 80 ? 'Exam ready' : score >= 60 ? 'Building momentum' : 'Needs focus';
    const strokeColor = score >= 80 ? '#10b981' : score >= 60 ? '#4f46e5' : '#e11d48';
    return { score, label, strokeColor };
  }, [
    metrics,
    summaryMatchesAttempts,
    progressSummary,
    topicRows.length,
    strongTopics.length,
    plans.length,
  ]);

  // Daily Learning Challenges (persisted per calendar day & profile in localStorage)
  const todayKey = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const challengeStorageKey = `studyai_daily_challenges_${profile.uid}_${todayKey}`;
  const [completedChallenges, setCompletedChallenges] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(challengeStorageKey);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });

  const toggleChallenge = (id: string) => {
    setCompletedChallenges((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        window.localStorage.setItem(challengeStorageKey, JSON.stringify(next));
      } catch {
        // Non-fatal
      }
      return next;
    });
  };

  const dailyChallenges = useMemo(
    () => [
      {
        id: 'quick_quiz',
        title: `Complete 1 quick quiz in ${activeSubject.shortName}`,
        cta: 'Quiz',
        section: 'quiz' as NavSection,
        topic: weakTopics[0]?.topic || activeSubject.topics[0],
        xp: '+50 XP',
      },
      {
        id: 'flashcard_sprint',
        title: 'Flip 5 active-recall flashcards',
        cta: 'Flashcards',
        section: 'flashcards' as NavSection,
        topic: activeSubject.topics[0],
        xp: '+20 XP',
      },
      {
        id: 'visual_concept',
        title: 'Explore 1 concept visually with diagrams',
        cta: 'Visual Lab',
        section: 'visual' as NavSection,
        topic: weakTopics[0]?.topic || activeSubject.topics[0],
        xp: '+20 XP',
      },
      {
        id: 'ask_tutor',
        title: 'Ask the AI Tutor one tricky doubt',
        cta: 'Ask AI',
        section: 'tutor' as NavSection,
        topic: activeSubject.topics[0],
        xp: '+20 XP',
      },
    ],
    [activeSubject.shortName, activeSubject.topics, weakTopics],
  );
  const dailyDoneCount = dailyChallenges.filter((c) => completedChallenges.includes(c.id)).length;
  const dailyPercent = Math.round((dailyDoneCount / dailyChallenges.length) * 100);

  // Real XP, Level & Memory Garden metrics
  const gamification = useMemo(
    () =>
      computeGamificationStats({
        quizCount: metrics.totalQuizzes,
        highScoreQuizCount: metrics.highScoreQuizCount,
        completedPlans: metrics.completedGoals,
        contentCount,
        studyMinutes: profile.totalStudyMinutes,
        streakDays: profile.streakDays,
        dailyChallengesDone: dailyDoneCount,
      }),
    [
      metrics.totalQuizzes,
      metrics.highScoreQuizCount,
      metrics.completedGoals,
      contentCount,
      profile.totalStudyMinutes,
      profile.streakDays,
      dailyDoneCount,
    ],
  );

  // Dynamic Next Best Action & AI Insights
  const nextBestAction = useMemo<{
    title: string;
    detail: string;
    cta: string;
    section: NavSection;
    topic?: string;
    subjectId?: string;
    secondaryCta?: string;
    secondarySection?: NavSection;
  }>(() => {
    if (metrics.totalQuizzes === 0) {
      return {
        title: `Start a quick check-in in ${activeSubject.name}`,
        detail:
          'One short quiz unlocks personalized exam readiness, topic strengths, and tailored revision steps.',
        cta: 'Continue Learning',
        section: 'quiz',
        topic: activeSubject.topics[0],
        subjectId: activeSubject.id,
        secondaryCta: 'Try Memory Booster',
        secondarySection: 'memory',
      };
    }
    if (weakTopics.length > 0) {
      const target = weakTopics[0];
      return {
        title: `Revisit ${target.topic} (${target.avgScore}% avg)`,
        detail: `${target.subjectName} · Strengthening this topic lifts your overall readiness fastest.`,
        cta: 'Boost with Flashcards',
        section: 'flashcards',
        topic: target.topic,
        subjectId: target.subjectId,
        secondaryCta: 'Open Visual Lab',
        secondarySection: 'visual',
      };
    }
    const pendingPlan = plans.find((p) => p.status !== 'completed');
    if (pendingPlan) {
      return {
        title: `Complete plan: ${pendingPlan.title}`,
        detail: `Focus area: ${pendingPlan.focusArea} · Est. ${pendingPlan.estimatedMinutes} min.`,
        cta: 'Open Study Planner',
        section: 'roadmap',
        secondaryCta: 'Review Analytics',
        secondarySection: 'analytics',
      };
    }
    return {
      title: `Explore deeper in ${activeSubject.name}`,
      detail:
        'All tracked topics are performing steadily. Try an advanced assessment or build a summary sheet.',
      cta: 'Generate Study Sheet',
      section: 'content',
      subjectId: activeSubject.id,
      secondaryCta: 'Take Assessment',
      secondarySection: 'quiz',
    };
  }, [metrics.totalQuizzes, activeSubject, weakTopics, plans]);

  const navigateWithSubject = (section: NavSection, topic?: string, subjectId?: string) => {
    if (subjectId && subjectId !== activeSubject.id) {
      onSelectSubject(subjectId);
    }
    onNavigate(section, topic);
  };

  // Achievements
  const achievements = useMemo(
    () => [
      { title: 'First Assessment', desc: 'Complete 1 graded quiz', unlocked: metrics.totalQuizzes >= 1 },
      { title: 'Sharp Scorer', desc: 'Score 80%+ on a quiz', unlocked: metrics.bestScore >= 80 },
      { title: 'Perfect Recall', desc: 'Achieve 100% accuracy', unlocked: metrics.bestScore === 100 },
      { title: 'Note Builder', desc: 'Create 1 study material', unlocked: contentCount >= 1 },
      { title: 'Action Oriented', desc: 'Finish a study plan item', unlocked: metrics.completedGoals >= 1 },
      { title: 'Multilingual Learner', desc: 'Study in TE, HI, or TA', unlocked: language !== 'en' },
    ],
    [metrics, contentCount, language],
  );
  const unlockedBadges = achievements.filter((a) => a.unlocked).length;

  // Subject mastery list & chart data
  const subjectStats = useMemo(() => {
    return subjects.map((subj) => {
      const relevant = attempts.filter((a) => a.subjectId === subj.id);
      const avg =
        relevant.length > 0
          ? Math.round(relevant.reduce((sum, a) => sum + a.scorePercent, 0) / relevant.length)
          : 0;
      return {
        ...subj,
        attemptCount: relevant.length,
        avgScore: avg,
      };
    });
  }, [attempts, subjects]);

  const trendData = useMemo(() => {
    return [...attempts]
      .reverse()
      .slice(-8)
      .map((a, idx) => ({
        label: `#${idx + 1}`,
        topic: a.topic,
        score: a.scorePercent,
      }));
  }, [attempts]);

  const recentActivity = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      meta: string;
      timestamp: number;
      score?: number;
      section: NavSection;
    }> = [];

    attempts.slice(0, 5).forEach((a) => {
      items.push({
        id: `quiz-${a.id}`,
        title: `Assessment: ${a.topic}`,
        meta: `${a.subjectName} · ${a.correctCount}/${a.totalQuestions} correct`,
        timestamp: a.createdAt?.toMillis() ?? 0,
        score: a.scorePercent,
        section: 'analytics',
      });
    });
    plans.slice(0, 4).forEach((p) => {
      items.push({
        id: `plan-${p.id}`,
        title: p.title,
        meta: `${p.status === 'completed' ? 'Completed' : 'Planned'} · ${p.focusArea}`,
        timestamp: p.createdAt?.toMillis() ?? 0,
        section: 'analytics',
      });
    });
    return items.sort((a, b) => b.timestamp - a.timestamp).slice(0, 5);
  }, [attempts, plans]);

  const firstName = profile.displayName.trim().split(' ')[0] || 'Student';
  const greeting = getTimeOfDayGreeting();
  const languageMeta = getLanguageMeta(language);
  const educationLevel = profile.educationLevel ?? 'college';
  const educationMeta =
    EDUCATION_LEVELS.find((lvl) => lvl.id === educationLevel) ?? EDUCATION_LEVELS[2];
  const activeBranch =
    BTECH_BRANCHES.find((b) => b.id === btechClass.branchId) ?? BTECH_BRANCHES[0];
  const avatarPreset =
    AVATAR_PRESETS.find((av) => av.id === (profile.avatarEmoji ?? 'mascot')) ?? AVATAR_PRESETS[0];
  const courseDisplay =
    profile.courseLabel?.trim() ||
    (educationLevel === 'college'
      ? `${activeBranch.code} · Year ${btechClass.year} · Sem ${btechClass.semester}`
      : educationMeta.label);

  const overallMood = metrics.totalQuizzes > 0 ? getScoreMood(metrics.averageScore) : null;
  const overallAchievement =
    metrics.totalQuizzes > 0 ? getQuizAchievement(metrics.averageScore) : null;
  const motivationLine = useMemo(
    () => getPerformanceMotivation(attempts, activeSubject.name),
    [attempts, activeSubject.name],
  );

  const dailyGoalMinutes = profile.dailyGoalMinutes ?? 30;
  const dailyGoalPercent = Math.min(
    100,
    Math.round((profile.totalStudyMinutes / Math.max(10, dailyGoalMinutes)) * 100),
  );

  // Small ring math
  const ringRadius = 34;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const readinessOffset = readiness
    ? ringCircumference * (1 - readiness.score / 100)
    : ringCircumference;
  const goalOffset = ringCircumference * (1 - dailyGoalPercent / 100);

  const handleLaunchBtechSubject = (targetSection: NavSection, subj: BtechSubject) => {
    navigateWithSubject(targetSection, subj.name, subj.mappedSubjectId);
  };

  return (
    <div className="space-y-7 pb-14">
      {/* 1. Extraordinary Single Welcome Hero with 3D AI Educational Mascot */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
        className="study-ocean-hero relative overflow-hidden rounded-3xl p-6 sm:p-8 lg:p-9 text-white shadow-xl shadow-indigo-950/15"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-16 w-72 h-72 rounded-full bg-violet-300/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-12 w-72 h-72 rounded-full bg-sky-300/25 blur-3xl"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="w-11 h-11 rounded-2xl overflow-hidden bg-white/20 border border-white/35 flex items-center justify-center shrink-0 hover:scale-105 transition-transform cursor-pointer"
                aria-label="Open Student Profile"
              >
                {avatarPreset.emoji === 'mascot' ? (
                  <img
                    src={MASCOT_IMAGE_URL}
                    alt={`${profile.displayName} avatar`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-xl" aria-hidden="true">
                    {avatarPreset.emoji}
                  </span>
                )}
              </button>
              <div className="text-xs font-medium text-sky-100 leading-snug">
                <span>{greeting.salutation}</span>
                <span aria-hidden="true"> · </span>
                <span>{courseDisplay}</span>
                <span aria-hidden="true"> · </span>
                <span>{languageMeta.nativeLabel}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight text-white [text-wrap:balance]">
                Welcome back, {firstName}! 👋
              </h1>
              <p className="text-base sm:text-lg font-medium text-sky-100">
                Ready to make today amazing?
              </p>
              <p className="text-xs sm:text-sm text-indigo-100/90 max-w-2xl leading-relaxed pt-1">
                {profile.learningGoal || greeting.tagline}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-sky-100/95 tabular-nums pt-0.5">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Flame className="w-4 h-4 text-amber-300" />
                Day {profile.streakDays} streak
              </span>
              <span aria-hidden="true" className="text-white/35">
                /
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Zap className="w-4 h-4 text-sky-200" />
                Level {gamification.level} · {gamification.xp} XP
              </span>
              {overallAchievement && (
                <>
                  <span aria-hidden="true" className="text-white/35">
                    /
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-amber-200">
                    <Trophy className="w-4 h-4" />
                    {overallAchievement.title}
                  </span>
                </>
              )}
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  navigateWithSubject(
                    nextBestAction.section,
                    nextBestAction.topic,
                    nextBestAction.subjectId,
                  )
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-indigo-900 text-sm font-bold shadow-lg shadow-slate-950/20 hover:bg-sky-50 study-btn-lift cursor-pointer whitespace-nowrap"
              >
                Continue Learning
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('tutor')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Bot className="w-4 h-4" />
                Ask AI Tutor
              </button>
            </div>
          </div>

          {/* 3D AI Educational Mascot Showcase */}
          <div className="lg:col-span-4 flex flex-col items-center lg:items-end justify-center gap-3">
            <div className="relative w-44 h-44 sm:w-52 sm:h-52 rounded-3xl overflow-hidden bg-white/15 border border-white/30 shadow-2xl shadow-indigo-950/30 study-float-gentle flex items-center justify-center">
              {!mascotFailed ? (
                <img
                  src={MASCOT_IMAGE_URL}
                  alt="StudyAI 3D owl companion mascot"
                  referrerPolicy="no-referrer"
                  onError={() => setMascotFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Bot className="w-20 h-20 text-white/90" />
              )}
            </div>
            <button
              type="button"
              onClick={() =>
                navigateWithSubject(
                  nextBestAction.section,
                  nextBestAction.topic,
                  nextBestAction.subjectId,
                )
              }
              className="text-[11px] text-sky-100/90 hover:text-white text-center lg:text-right max-w-[230px] leading-snug transition-colors cursor-pointer"
            >
              Today&apos;s pick: <strong className="text-white underline-offset-2 hover:underline">{nextBestAction.title}</strong>
            </button>
          </div>
        </div>
      </motion.section>

      {/* 2. Primary Interactive Learning Cards (4 harmonious cards) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch">
        {/* Continue Learning */}
        <motion.button
          type="button"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.03 }}
          onClick={() => onNavigate('subjects')}
          className="text-left study-glass-card rounded-2xl p-5 flex flex-col justify-between gap-4 study-card-hover cursor-pointer group"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-sky-700">Continue Learning</span>
              <BookOpen className="w-4 h-4 text-sky-600" />
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900 leading-snug">
              {activeSubject.name}
            </h2>
            <p className="text-xs text-slate-500 line-clamp-2">
              {activeSubject.topics.slice(0, 2).join(' · ')}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 group-hover:text-violet-700">
            Explore lessons
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </motion.button>

        {/* Today's Learning Goal Ring */}
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="text-left study-glass-card rounded-2xl p-5 flex items-center justify-between gap-4 study-card-hover cursor-pointer"
        >
          <div className="space-y-1.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700">
              <Target className="w-3.5 h-3.5" />
              Today&apos;s Goal
            </span>
            <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
              {profile.totalStudyMinutes}
              <span className="text-sm font-medium text-slate-400"> / {dailyGoalMinutes}m</span>
            </p>
            <p className="text-[11px] text-slate-500 leading-snug">
              {dailyGoalPercent >= 100
                ? 'Target reached — great rhythm.'
                : `${dailyGoalPercent}% of your goal`}
            </p>
          </div>
          <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
              <circle cx="40" cy="40" r={ringRadius} fill="none" stroke="#e2e8f0" strokeWidth="7" />
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                fill="none"
                stroke="#7c3aed"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={goalOffset}
                className="transition-all duration-500"
              />
            </svg>
            <span className="absolute font-mono text-xs font-bold text-slate-800 tabular-nums">
              {dailyGoalPercent}%
            </span>
          </div>
        </button>

        {/* Learning Progress / Exam Readiness Ring */}
        <button
          type="button"
          onClick={() => onNavigate('analytics')}
          className="text-left study-glass-card rounded-2xl p-5 flex items-center justify-between gap-4 study-card-hover cursor-pointer"
        >
          <div className="space-y-1.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
              <TrendingUp className="w-3.5 h-3.5" />
              Learning Progress
            </span>
            <p className="font-display text-lg font-bold text-slate-900 leading-snug">
              {readiness ? readiness.label : 'Start first quiz'}
            </p>
            <p className="text-[11px] text-slate-500 leading-snug">
              {readiness
                ? `${strongTopics.length}/${topicRows.length} strong topics`
                : 'Unlocks after 1 assessment'}
            </p>
          </div>
          <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
              <circle cx="40" cy="40" r={ringRadius} fill="none" stroke="#e2e8f0" strokeWidth="7" />
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                fill="none"
                stroke={readiness?.strokeColor ?? '#cbd5e1'}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={readinessOffset}
                className="transition-all duration-500"
              />
            </svg>
            <span className="absolute font-mono text-xs font-bold text-slate-800 tabular-nums">
              {readiness ? `${readiness.score}%` : '—'}
            </span>
          </div>
        </button>

        {/* Study Streak & XP */}
        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="text-left study-glass-card rounded-2xl p-5 flex flex-col justify-between gap-4 study-card-hover cursor-pointer"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-amber-700">Streak & XP Level</span>
              <Flame className="w-4 h-4 text-amber-500" />
            </div>
            <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
              Level {gamification.level}
              <span className="text-sm font-medium text-indigo-600"> · {gamification.xp} XP</span>
            </p>
            <p className="text-[11px] text-slate-500">
              {gamification.levelTitle} · Day {profile.streakDays} streak
            </p>
          </div>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 via-indigo-500 to-violet-500 transition-all duration-500"
              style={{ width: `${gamification.levelProgressPercent}%` }}
            />
          </div>
        </button>
      </div>

      {/* 3. Secondary KPI Strip (Completed Lessons, Assessment Performance, Study Time, Badges) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('content')}
          className="text-left bg-white/90 border border-indigo-100/80 rounded-2xl p-4 sm:p-5 study-card-hover cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">Completed Notes & Plans</p>
          <p className="font-display text-3xl font-bold text-slate-900 tabular-nums mt-1.5">
            {contentCount + metrics.completedGoals}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {contentCount} notes · {metrics.completedGoals} plans done
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('analytics')}
          className="text-left bg-white/90 border border-indigo-100/80 rounded-2xl p-4 sm:p-5 study-card-hover cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">Assessment Performance</p>
          <p className="font-display text-3xl font-bold text-slate-900 tabular-nums mt-1.5 flex items-center gap-2">
            <span>{metrics.totalQuizzes > 0 ? `${metrics.averageScore}%` : '—'}</span>
            {overallMood && (
              <span className="text-2xl" role="img" aria-label={overallMood.label}>
                {overallMood.emoji}
              </span>
            )}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {metrics.totalQuizzes > 0
              ? `${metrics.totalQuizzes} assessments · best ${metrics.bestScore}%`
              : 'No assessments yet'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('roadmap')}
          className="text-left bg-white/90 border border-indigo-100/80 rounded-2xl p-4 sm:p-5 study-card-hover cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">Total Study Time</p>
          <p className="font-display text-3xl font-bold text-slate-900 tabular-nums mt-1.5">
            {profile.totalStudyMinutes}
            <span className="text-sm font-semibold text-slate-400"> min</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Logged via timer & quizzes</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="text-left bg-white/90 border border-indigo-100/80 rounded-2xl p-4 sm:p-5 study-card-hover cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">Achievement Badges</p>
          <p className="font-display text-3xl font-bold text-indigo-700 tabular-nums mt-1.5">
            {unlockedBadges}
            <span className="text-sm font-semibold text-slate-400"> / {achievements.length}</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {unlockedBadges > 0 ? 'Keep unlocking milestones' : 'Complete 1 quiz to earn first'}
          </p>
        </button>
      </div>

      {/* 4. AI Insights + Today's Challenge (action-first right below KPIs) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* AI Insights */}
        <section className="lg:col-span-5 study-ocean-hero text-white rounded-2xl p-6 flex flex-col justify-between gap-5 shadow-lg shadow-indigo-950/15">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-200">
              <Compass className="w-4 h-4" />
              <span>AI Insights · Live Activity</span>
            </div>
            <h2 className="font-display text-xl font-bold leading-snug">{nextBestAction.title}</h2>
            <p className="text-xs sm:text-sm text-indigo-100/90 leading-relaxed">
              {nextBestAction.detail}
            </p>
            <p className="text-xs text-sky-100/85 pt-1 leading-relaxed">{motivationLine}</p>

            {weakTopics.length > 0 && (
              <div className="pt-2 space-y-1.5 border-t border-white/15">
                <p className="text-[11px] font-semibold text-amber-200 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Topics needing revision
                </p>
                <p className="text-xs text-white/90">
                  {weakTopics
                    .slice(0, 3)
                    .map((t) => `${t.topic} (${t.avgScore}%)`)
                    .join(' · ')}
                </p>
              </div>
            )}

            {strongTopics.length > 0 && (
              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-emerald-200">Your strengths</p>
                <p className="text-xs text-white/90">
                  {strongTopics
                    .slice(0, 3)
                    .map((t) => `${t.topic} (${t.avgScore}%)`)
                    .join(' · ')}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                navigateWithSubject(
                  nextBestAction.section,
                  nextBestAction.topic,
                  nextBestAction.subjectId,
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-indigo-900 text-xs font-bold hover:bg-sky-50 cursor-pointer whitespace-nowrap"
            >
              {nextBestAction.cta}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            {nextBestAction.secondaryCta && nextBestAction.secondarySection && (
              <button
                type="button"
                onClick={() =>
                  navigateWithSubject(
                    nextBestAction.secondarySection!,
                    nextBestAction.topic,
                    nextBestAction.subjectId,
                  )
                }
                className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                {nextBestAction.secondaryCta}
              </button>
            )}
          </div>
        </section>

        {/* Today's Challenge */}
        <section className="lg:col-span-7 study-glass-card rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
                <Flame className="w-5 h-5 text-amber-500" />
                Today&apos;s Challenge
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Gentle daily wins to grow your Memory Garden · Day {profile.streakDays} streak
              </p>
            </div>
            <span className="text-xs font-bold text-indigo-700 tabular-nums whitespace-nowrap">
              {dailyDoneCount}/{dailyChallenges.length} done ({dailyPercent}%)
            </span>
          </div>

          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <motion.div
              initial={false}
              animate={{ width: `${dailyPercent}%` }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="h-full bg-gradient-to-r from-sky-500 via-indigo-500 to-violet-600 rounded-full"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {dailyChallenges.map((challenge) => {
              const done = completedChallenges.includes(challenge.id);
              return (
                <div
                  key={challenge.id}
                  className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 transition-colors ${
                    done
                      ? 'border-emerald-200 bg-emerald-50/60'
                      : 'border-slate-200/80 bg-white/80 hover:border-indigo-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleChallenge(challenge.id)}
                    className="flex items-start gap-2.5 text-left cursor-pointer"
                  >
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-300 shrink-0 mt-0.5" />
                    )}
                    <span
                      className={`text-xs font-semibold leading-snug ${
                        done ? 'text-emerald-800 line-through' : 'text-slate-800'
                      }`}
                    >
                      {challenge.title}
                    </span>
                  </button>
                  <div className="flex items-center justify-between text-[11px] pl-6">
                    <span className="text-slate-500 font-medium tabular-nums">{challenge.xp}</span>
                    <button
                      type="button"
                      onClick={() => onNavigate(challenge.section, challenge.topic)}
                      className="font-semibold text-indigo-600 hover:text-violet-700 cursor-pointer whitespace-nowrap"
                    >
                      {challenge.cta}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {dailyDoneCount === dailyChallenges.length && (
            <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
              All daily challenges complete today, {firstName}. Your Memory Garden loves the care!
            </p>
          )}
        </section>
      </div>

      {/* 5. Explore Your Learning Universe — Interactive Subject Hub */}
      <LearningUniverseHub
        profile={profile}
        subjects={subjects}
        attempts={attempts}
        onOpenSubject={(subjectId) => {
          if (onOpenSubject) {
            onOpenSubject(subjectId);
          } else {
            onSelectSubject(subjectId);
            onNavigate('subjects');
          }
        }}
        onCustomizeSubjects={() => onNavigate('subjects')}
        onQuickLaunch={(targetSection, topic, subjectId) =>
          navigateWithSubject(targetSection, topic, subjectId)
        }
      />

      {/* 6. Score Trend Chart & Subject Mastery + Focus Timer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 study-glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">Recent score trend</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Last {trendData.length} assessed quizzes
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer whitespace-nowrap"
            >
              Full analytics
            </button>
          </div>

          {trendData.length === 0 ? (
            <div className="h-52 flex flex-col items-center justify-center text-center border border-dashed border-indigo-200 rounded-xl bg-sky-50/40 p-6">
              <BarChart3 className="w-8 h-8 text-indigo-400 mb-3" />
              <p className="text-sm font-semibold text-slate-800">No assessment history yet</p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Take your first quiz to see real score progression and weak-topic detection here.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('quiz')}
                className="mt-4 px-4 py-2 rounded-lg study-gradient-bg text-white text-xs font-semibold cursor-pointer"
              >
                Start First Quiz
              </button>
            </div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#7c3aed" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f1535',
                      border: 'none',
                      borderRadius: '10px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                    formatter={(value: unknown) => [`${String(value)}%`, 'Score']}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#2563eb"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#scoreFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 study-glass-card rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-indigo-600" />
              Focus timer
            </h2>
            <div className="flex items-center gap-1">
              {TIMER_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => selectPreset(preset.minutes)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    presetMinutes === preset.minutes
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  {preset.label.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>

          <div className="my-2 flex items-center justify-between gap-3">
            <span className="font-mono text-4xl font-bold text-slate-900 tabular-nums tracking-tight">
              {timerDisplay}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                aria-label={timerRunning ? 'Pause timer' : 'Start timer'}
                className="p-3 rounded-xl study-gradient-bg text-white hover:opacity-95 cursor-pointer"
              >
                {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => selectPreset(presetMinutes)}
                aria-label="Reset timer"
                className="p-3 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <span className="text-[11px] text-slate-500 truncate">
              {timerNotice || 'Saves directly to your study time & XP.'}
            </span>
            <button
              type="button"
              disabled={!canLogSession || loggingMinutes}
              onClick={() => void handleLogFocusSession()}
              className="shrink-0 px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              {loggingMinutes ? 'Saving...' : 'Log Session'}
            </button>
          </div>
        </div>
      </div>

      {/* 7. Memory Garden */}
      <MemoryGardenSection
        gamification={gamification}
        quizCount={metrics.totalQuizzes}
        completedPlans={metrics.completedGoals}
        contentCount={contentCount}
        dailyDoneCount={dailyDoneCount}
        onNavigate={onNavigate}
        focusTopic={weakTopics[0]?.topic || activeSubject.topics[0]}
        primaryActionSection="memory"
        primaryActionLabel="Open Memory Booster"
      />

      {/* 8. Topic Mastery Status & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 study-glass-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900">Topic mastery status</h2>
            <button
              type="button"
              onClick={() => onNavigate('quiz')}
              className="text-xs font-semibold text-indigo-600 cursor-pointer"
            >
              Assessments
            </button>
          </div>

          {topicRows.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm text-slate-500">
                Complete a quiz to classify topics into weak, average, and strong mastery bands.
              </p>
              <button
                type="button"
                onClick={() => {
                  onSelectSubject(activeSubject.id);
                  onNavigate('quiz');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 cursor-pointer"
              >
                <ClipboardCheck className="w-4 h-4" />
                Start Assessment
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {topicRows.slice(0, 5).map((row) => {
                const barClass =
                  row.band === 'weak'
                    ? 'bg-rose-500'
                    : row.band === 'average'
                      ? 'bg-amber-500'
                      : 'bg-emerald-500';
                const labelClass =
                  row.band === 'weak'
                    ? 'text-rose-700'
                    : row.band === 'average'
                      ? 'text-amber-700'
                      : 'text-emerald-700';

                return (
                  <div key={`${row.subjectId}-${row.topic}`} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-semibold text-slate-800 truncate">{row.topic}</span>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          className={`font-semibold tabular-nums whitespace-nowrap inline-flex items-center gap-1 ${labelClass}`}
                        >
                          <span aria-hidden="true">{getScoreMood(row.avgScore).emoji}</span>
                          {getMasteryLabel(row.band, language)} · {row.avgScore}%
                        </span>
                        <button
                          type="button"
                          onClick={() => navigateWithSubject('quiz', row.topic, row.subjectId)}
                          className="text-indigo-600 hover:text-violet-700 font-semibold cursor-pointer whitespace-nowrap"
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
          )}
        </div>

        <div className="lg:col-span-6 study-glass-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900">Recent activity</h2>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-semibold text-indigo-600 cursor-pointer"
            >
              View all
            </button>
          </div>
          {recentActivity.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Layers className="w-7 h-7 text-indigo-300 mx-auto" />
              <p className="text-xs text-slate-500">
                Your quizzes and study plan updates will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentActivity.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.section)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-indigo-50/40 rounded-lg px-2 -mx-2 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{item.title}</p>
                    <p className="text-xs text-slate-500 truncate">{item.meta}</p>
                  </div>
                  {item.score !== undefined ? (
                    <span
                      className={`text-xs font-bold tabular-nums shrink-0 inline-flex items-center gap-1 ${
                        getScoreMood(item.score).textClass
                      }`}
                    >
                      <span aria-hidden="true">{getScoreMood(item.score).emoji}</span>
                      {item.score}%
                    </span>
                  ) : (
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 9. Subject Mastery Chart & Achievement Badges */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 study-glass-card rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">Subject mastery</h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-5">Average accuracy across subjects</p>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={subjectStats.map((s) => ({ name: s.shortName, score: s.avgScore }))}
                margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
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
                <Bar dataKey="score" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 study-glass-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-5 h-5 text-indigo-600" />
              Achievement Badges
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {unlockedBadges}/{achievements.length} unlocked
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {achievements.map((badge) => (
              <div
                key={badge.title}
                className={`p-3.5 rounded-xl border transition-colors ${
                  badge.unlocked
                    ? 'border-indigo-200 bg-gradient-to-br from-sky-50/80 to-violet-50/80'
                    : 'border-slate-200/80 bg-slate-50/50 opacity-70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-900">{badge.title}</p>
                  {badge.unlocked && (
                    <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">{badge.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 10. B.Tech Classes & Semester Curriculum (adapted to education level) */}
      {educationLevel === 'college' && onChangeBtechClass && (
        <BtechClassBrowser
          value={btechClass}
          onChange={onChangeBtechClass}
          onLaunchSubject={handleLaunchBtechSubject}
          compact
        />
      )}

      {/* Subtle Team Credit */}
      <div className="pt-1 text-center text-xs text-slate-400">
        StudyAI · Crafted by <span className="font-semibold text-indigo-600">Team Zenith</span>
      </div>
    </div>
  );
}
