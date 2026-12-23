import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  AudioWaveform,
  Brain,
  ClipboardCheck,
  PenTool,
  Presentation,
  RotateCcw,
  Target,
  WalletCards,
} from 'lucide-react';
import {
  computeTopicMastery,
  getScoreMood,
  getSubjectById,
  type AppLanguage,
  type GamificationStats,
} from '../shared/catalog';
import { getMasteryLabel } from '../shared/i18n';
import type { QuizAttemptDoc, StudentProfileDoc, StudyPlanDoc } from '../lib/firebase';
import type { NavSection } from './DashboardView';
import { MemoryGardenSection } from './MemoryGardenSection';

interface MemoryBoosterViewProps {
  profile: StudentProfileDoc;
  attempts: QuizAttemptDoc[];
  plans: StudyPlanDoc[];
  contentCount: number;
  language: AppLanguage;
  gamification: GamificationStats;
  onSelectSubject: (subjectId: string) => void;
  onNavigate: (section: NavSection, topic?: string) => void;
}

export function MemoryBoosterView({
  profile,
  attempts,
  plans,
  contentCount,
  language,
  gamification,
  onSelectSubject,
  onNavigate,
}: MemoryBoosterViewProps) {
  const activeSubject = getSubjectById(profile.selectedSubjectId);
  const completedPlans = useMemo(
    () => plans.filter((p) => p.status === 'completed').length,
    [plans],
  );
  const topicRows = useMemo(() => computeTopicMastery(attempts), [attempts]);
  const weakRows = useMemo(
    () => topicRows.filter((row) => row.band === 'weak' || row.band === 'average'),
    [topicRows],
  );
  const strongRows = useMemo(() => topicRows.filter((row) => row.band === 'strong'), [topicRows]);

  const launchTopic = (section: NavSection, topic: string, subjectId: string) => {
    if (subjectId && subjectId !== activeSubject.id) {
      onSelectSubject(subjectId);
    }
    onNavigate(section, topic);
  };

  const quickTools: Array<{
    title: string;
    description: string;
    action: string;
    section: NavSection;
    icon: typeof Brain;
    tintClass: string;
  }> = [
    {
      title: 'Flashcard Decks',
      description: 'Flip-card recall drills generated in your chosen language.',
      action: 'Open Flashcards',
      section: 'flashcards',
      icon: WalletCards,
      tintClass: 'text-emerald-700 bg-emerald-50 border-emerald-100',
    },
    {
      title: 'Quick Assessment',
      description: 'Check retention with short timed quizzes and instant feedback.',
      action: 'Start Quiz',
      section: 'quiz',
      icon: ClipboardCheck,
      tintClass: 'text-indigo-700 bg-indigo-50 border-indigo-100',
    },
    {
      title: 'Visual Lab',
      description: 'Anchor difficult concepts using diagrams and spatial analogies.',
      action: 'Explore Visuals',
      section: 'visual',
      icon: Presentation,
      tintClass: 'text-sky-700 bg-sky-50 border-sky-100',
    },
    {
      title: 'Content Studio',
      description: 'Create crisp revision sheets, summaries, and model papers.',
      action: 'Open Studio',
      section: 'content',
      icon: PenTool,
      tintClass: 'text-violet-700 bg-violet-50 border-violet-100',
    },
    {
      title: 'Voice Studio',
      description: 'Revise aloud and practice spoken recall with audio explanations.',
      action: 'Open Voice',
      section: 'voice',
      icon: AudioWaveform,
      tintClass: 'text-fuchsia-700 bg-fuchsia-50 border-fuchsia-100',
    },
  ];

  return (
    <div className="space-y-7 pb-12">
      {/* Header Banner */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="study-ocean-hero rounded-3xl p-6 sm:p-8 text-white shadow-lg shadow-indigo-950/15"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-200">
              <Brain className="w-4 h-4" />
              Active Recall & Spaced Revision
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Memory Booster
            </h1>
            <p className="text-sm text-indigo-100/90 leading-relaxed">
              Prioritize topics that need reinforcement, track your real revision growth, and launch
              targeted active-recall practice in one click.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                onNavigate('flashcards', weakRows[0]?.topic || activeSubject.topics[0])
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-indigo-900 text-xs font-bold hover:bg-sky-50 study-btn-lift cursor-pointer whitespace-nowrap"
            >
              Start Recall Sprint
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </motion.section>

      {/* Real Memory Garden Progress */}
      <MemoryGardenSection
        gamification={gamification}
        quizCount={attempts.length}
        completedPlans={completedPlans}
        contentCount={contentCount}
        dailyDoneCount={0}
        onNavigate={onNavigate}
        focusTopic={weakRows[0]?.topic || activeSubject.topics[0]}
        primaryActionSection="flashcards"
        primaryActionLabel="Practice Flashcards"
      />

      {/* Revision Queue + Strengths */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 study-glass-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-indigo-600" />
                Smart Revision Queue
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Topics ranked by your real quiz accuracy below 80%.
              </p>
            </div>
            <span className="text-xs font-semibold text-indigo-700 tabular-nums whitespace-nowrap">
              {weakRows.length} queued
            </span>
          </div>

          {weakRows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-indigo-200 bg-sky-50/40 p-6 text-center space-y-2">
              <Target className="w-7 h-7 text-indigo-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-800">
                {attempts.length === 0
                  ? 'No topics queued yet'
                  : 'Every assessed topic is currently strong'}
              </p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {attempts.length === 0
                  ? 'Take an assessment or jump straight into a flashcard sprint to build your personalized revision queue.'
                  : 'Keep your recall sharp by exploring new topics or trying a higher-difficulty assessment.'}
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('quiz', activeSubject.topics[0])}
                  className="px-4 py-2 rounded-lg study-gradient-bg text-white text-xs font-semibold cursor-pointer"
                >
                  Take Quick Quiz
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('flashcards', activeSubject.topics[0])}
                  className="px-4 py-2 rounded-lg border border-indigo-200 bg-white text-indigo-700 text-xs font-semibold hover:bg-indigo-50 cursor-pointer"
                >
                  Open Flashcards
                </button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {weakRows.map((row) => {
                const mood = getScoreMood(row.avgScore);
                const bandColor =
                  row.band === 'weak' ? 'text-rose-700' : 'text-amber-700';
                return (
                  <div
                    key={`${row.subjectId}-${row.topic}`}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{row.topic}</p>
                      <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5 tabular-nums">
                        <span>{row.subjectName}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-semibold ${bandColor}`}>
                          {mood.emoji} {getMasteryLabel(row.band, language)} · {row.avgScore}%
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => launchTopic('flashcards', row.topic, row.subjectId)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Flashcards
                      </button>
                      <button
                        type="button"
                        onClick={() => launchTopic('quiz', row.topic, row.subjectId)}
                        className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Retest
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 study-glass-card rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">Strong Recall Topics</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Topics where your average accuracy is 80% or higher.
            </p>
          </div>
          {strongRows.length === 0 ? (
            <p className="text-xs text-slate-500 py-6">
              Score 80% or above on an assessment to lock a topic into your strong recall list.
            </p>
          ) : (
            <div className="space-y-3">
              {strongRows.slice(0, 6).map((row) => (
                <div
                  key={`${row.subjectId}-${row.topic}`}
                  className="p-3 rounded-xl border border-emerald-100 bg-emerald-50/50 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{row.topic}</p>
                    <p className="text-[11px] text-slate-500 truncate">{row.subjectName}</p>
                  </div>
                  <span className="text-xs font-bold text-emerald-700 tabular-nums shrink-0">
                    {row.avgScore}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Revision Toolkit (surfaces Flashcards, Studio, Voice cleanly) */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-slate-900">Revision Toolkit</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {quickTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.section}
                type="button"
                onClick={() => onNavigate(tool.section, activeSubject.topics[0])}
                className="text-left study-glass-card rounded-2xl p-4 flex flex-col justify-between gap-3 study-card-hover cursor-pointer"
              >
                <div className="space-y-2.5">
                  <span
                    className={`w-9 h-9 rounded-xl border inline-flex items-center justify-center ${tool.tintClass}`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{tool.title}</h3>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      {tool.description}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600">
                  {tool.action}
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
