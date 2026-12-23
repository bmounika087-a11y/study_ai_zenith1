import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  Brain,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  FileText,
  Layers,
  MessageSquareText,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  EDUCATION_LEVELS,
  computeSubjectRealProgress,
  getDescriptionForSubjectLevel,
  getScoreMood,
  type EducationLevel,
  type SubjectDefinition,
} from '../shared/catalog';
import type { QuizAttemptDoc, StudentProfileDoc } from '../lib/firebase';
import { SubjectIcon, SubjectVisual } from './SubjectVisual';
import type { NavSection } from './DashboardView';

interface SubjectDetailViewProps {
  subject: SubjectDefinition;
  profile: StudentProfileDoc;
  attempts: QuizAttemptDoc[];
  onBack: () => void;
  onSetActiveSubject: (subjectId: string) => Promise<void>;
  onToggleTopicComplete: (subjectId: string, topic: string) => Promise<void>;
  onDeleteCustomSubject?: (subjectId: string) => Promise<void>;
  onNavigateWithTopic: (section: NavSection, topic: string, subjectId: string) => void;
}

export function SubjectDetailView({
  subject,
  profile,
  attempts,
  onBack,
  onSetActiveSubject,
  onToggleTopicComplete,
  onDeleteCustomSubject,
  onNavigateWithTopic,
}: SubjectDetailViewProps) {
  const educationLevel: EducationLevel = profile.educationLevel ?? 'college';
  const educationMeta =
    EDUCATION_LEVELS.find((lvl) => lvl.id === educationLevel) ?? EDUCATION_LEVELS[2];
  const isActiveSubject = profile.selectedSubjectId === subject.id;

  const completedList = useMemo(
    () => profile.completedTopics?.[subject.id] ?? [],
    [profile.completedTopics, subject.id],
  );
  const completedSet = useMemo(
    () => new Set(completedList.map((t) => t.trim().toLowerCase())),
    [completedList],
  );

  const progress = useMemo(
    () =>
      computeSubjectRealProgress({
        subject,
        level: educationLevel,
        completedTopics: completedList,
        attempts,
      }),
    [subject, educationLevel, completedList, attempts],
  );

  const description = getDescriptionForSubjectLevel(subject, educationLevel);
  const unlockedMilestones = progress.milestones.filter((m) => m.unlocked).length;

  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progress.completionPercent / 100);

  return (
    <div className="space-y-7 pb-10">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/90 border border-indigo-100 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Subject Hub
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigateWithTopic('analytics', subject.name, subject.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/90 border border-indigo-100 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors cursor-pointer"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Analytics
          </button>

          <button
            type="button"
            disabled={isActiveSubject}
            onClick={() => void onSetActiveSubject(subject.id)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
              isActiveSubject
                ? 'bg-indigo-50 border border-indigo-200 text-indigo-700 cursor-default'
                : 'study-gradient-bg text-white study-btn-lift cursor-pointer'
            }`}
          >
            {isActiveSubject ? 'Active Subject' : 'Set as Active Subject'}
          </button>

          {subject.isCustom && onDeleteCustomSubject && (
            <button
              type="button"
              onClick={() => void onDeleteCustomSubject(subject.id)}
              className="p-2 rounded-xl border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer"
              aria-label={`Remove custom subject ${subject.name}`}
              title="Remove custom subject"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Subject Hero Banner with Studio Illustration & Real Progress Ring */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="study-glass-card rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
      >
        <div className="lg:col-span-5 relative min-h-[210px] overflow-hidden">
          <SubjectVisual subject={subject} className="h-full min-h-[210px]" />
          <div className="absolute bottom-4 left-5 right-5 flex items-center gap-3 text-white">
            <span
              className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center shrink-0"
              style={{ boxShadow: `0 8px 20px -6px ${subject.accentColor}` }}
            >
              <SubjectIcon subjectId={subject.id} className="w-5 h-5 text-white" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-sky-100">
                {educationMeta.label}
                {subject.isCustom ? ' · Custom Subject' : ''}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white truncate drop-shadow-sm">
                {subject.name}
              </h1>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-2">
            <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
            <p className="text-xs text-slate-500">
              Isolated progress for <strong className="text-slate-700">{profile.displayName}</strong>{' '}
              · {progress.totalTopics} structured chapters
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            {/* Actual Topic Completion Ring */}
            <div className="flex items-center gap-4">
              <div className="relative w-24 h-24 flex items-center justify-center shrink-0">
                <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
                  <circle cx="48" cy="48" r={ringRadius} fill="none" stroke="#e2e8f0" strokeWidth="8" />
                  <circle
                    cx="48"
                    cy="48"
                    r={ringRadius}
                    fill="none"
                    stroke={subject.accentColor}
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-500"
                  />
                </svg>
                <span className="absolute font-mono text-sm font-bold text-slate-900 tabular-nums">
                  {progress.completionPercent}%
                </span>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">Path Progress</p>
                <p className="font-display text-lg font-bold text-slate-900 tabular-nums">
                  {progress.completedCount} / {progress.totalTopics} topics
                </p>
                <p className="text-[11px] text-slate-500">
                  {progress.completionPercent === 100
                    ? 'All chapters completed!'
                    : 'Check off topics as you finish'}
                </p>
              </div>
            </div>

            {/* Real Quiz Stats */}
            <div className="grid grid-cols-3 gap-4 border-l border-indigo-100 pl-6 max-sm:border-l-0 max-sm:pl-0">
              <div>
                <p className="text-[11px] font-medium text-slate-500">Quizzes</p>
                <p className="font-display text-xl font-bold text-slate-900 tabular-nums">
                  {progress.quizCount}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">Avg Score</p>
                <p className="font-display text-xl font-bold text-indigo-700 tabular-nums">
                  {progress.avgScore !== null ? `${progress.avgScore}%` : '—'}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">Best Score</p>
                <p className="font-display text-xl font-bold text-emerald-700 tabular-nums">
                  {progress.bestScore !== null ? `${progress.bestScore}%` : '—'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Recommended Next Topic Banner (strictly real data) */}
      <section className="study-ocean-hero rounded-3xl p-6 text-white shadow-lg shadow-indigo-950/15 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-200">
            <Sparkles className="w-4 h-4" />
            Recommended Next Topic
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
            {progress.recommendedTopic}
          </h2>
          <p className="text-xs sm:text-sm text-indigo-100/95 leading-relaxed">
            {progress.recommendedReason}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateWithTopic('tutor', progress.recommendedTopic, subject.id)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-indigo-900 text-xs sm:text-sm font-bold hover:bg-sky-50 study-btn-lift cursor-pointer whitespace-nowrap"
          >
            <MessageSquareText className="w-4 h-4" />
            Learn with AI Tutor
          </button>
          <button
            type="button"
            onClick={() => onNavigateWithTopic('quiz', progress.recommendedTopic, subject.id)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            Take Topic Quiz
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Organized Topics & Chapters Learning Path */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Topics & Chapters Learning Path
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Track completion and launch AI Tutor, practice questions, quizzes, flashcards, or revision for any chapter.
            </p>
          </div>
          <span className="text-xs font-semibold text-indigo-700 tabular-nums">
            {progress.completedCount}/{progress.totalTopics} completed
          </span>
        </div>

        <div className="space-y-4">
          {progress.topics.map((topic, idx) => {
            const isDone = completedSet.has(topic.trim().toLowerCase());
            const quizStats = progress.topicQuizMap[topic];
            const isRecommended = topic === progress.recommendedTopic;

            return (
              <motion.article
                key={topic}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.04 }}
                className={`study-glass-card study-card-hover rounded-3xl p-5 sm:p-6 space-y-4 transition-all ${
                  isDone
                    ? 'border-emerald-200 bg-emerald-50/35'
                    : isRecommended
                      ? 'ring-2 ring-indigo-500/30 border-indigo-300'
                      : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    <button
                      type="button"
                      onClick={() => void onToggleTopicComplete(subject.id, topic)}
                      aria-label={isDone ? `Mark ${topic} incomplete` : `Mark ${topic} complete`}
                      className={`mt-0.5 w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        isDone
                          ? 'bg-emerald-500 text-white shadow-sm'
                          : 'bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        <span className="font-mono text-sm font-bold tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                      )}
                    </button>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-lg font-bold text-slate-900">
                          {topic}
                        </h3>
                        {isRecommended && !isDone && (
                          <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">
                            Recommended Next
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 tabular-nums">
                        <span className={isDone ? 'font-semibold text-emerald-700' : ''}>
                          {isDone ? 'Completed' : 'In learning path'}
                        </span>
                        {quizStats ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-semibold inline-flex items-center gap-1 ${
                                getScoreMood(quizStats.avgScore).textClass
                              }`}
                            >
                              <span aria-hidden="true">{getScoreMood(quizStats.avgScore).emoji}</span>
                              {quizStats.avgScore}% avg ({quizStats.attempts}{' '}
                              {quizStats.attempts === 1 ? 'quiz' : 'quizzes'})
                            </span>
                          </>
                        ) : (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Not quizzed yet</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void onToggleTopicComplete(subject.id, topic)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isDone
                        ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200/70'
                        : 'bg-white border border-slate-200 text-slate-700 hover:border-indigo-300 hover:text-indigo-700'
                    }`}
                  >
                    {isDone ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Completed
                      </>
                    ) : (
                      <>
                        <Circle className="w-3.5 h-3.5" />
                        Mark Complete
                      </>
                    )}
                  </button>
                </div>

                {/* 5 Required Per-Topic Learning Actions */}
                <div className="pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigateWithTopic('tutor', topic, subject.id)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl study-gradient-bg text-white text-xs font-semibold study-btn-lift cursor-pointer whitespace-nowrap"
                  >
                    <MessageSquareText className="w-3.5 h-3.5 shrink-0" />
                    AI Tutor
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigateWithTopic('content', topic, subject.id)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50/70 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    Practice Q&amp;A
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigateWithTopic('quiz', topic, subject.id)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:border-indigo-300 hover:text-indigo-700 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                    Topic Quiz
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigateWithTopic('flashcards', topic, subject.id)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:border-indigo-300 hover:text-indigo-700 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Layers className="w-3.5 h-3.5 shrink-0" />
                    Flashcards
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigateWithTopic('memory', topic, subject.id)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:border-indigo-300 hover:text-indigo-700 transition-colors cursor-pointer whitespace-nowrap col-span-2 sm:col-span-1"
                  >
                    <Brain className="w-3.5 h-3.5 shrink-0" />
                    Revision
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* Subject-wise Achievements & Milestones (real data only) */}
      <section className="study-glass-card rounded-3xl p-6 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-5 h-5 text-indigo-600" />
              {subject.name} Achievements & Milestones
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Unlocked strictly by your real chapter completions and assessment results.
            </p>
          </div>
          <span className="text-xs font-bold text-indigo-700 tabular-nums">
            {unlockedMilestones}/{progress.milestones.length} unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {progress.milestones.map((m) => (
            <div
              key={m.id}
              className={`rounded-2xl border p-4 transition-colors ${
                m.unlocked
                  ? 'border-indigo-200 bg-gradient-to-br from-sky-50/90 via-white to-violet-50/85 shadow-xs'
                  : 'border-slate-200/80 bg-slate-50/60 opacity-70'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-sm font-bold text-slate-900">{m.title}</span>
                {m.unlocked ? (
                  <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
                ) : (
                  <Circle className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                )}
              </div>
              <p className="text-xs text-slate-600">{m.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
