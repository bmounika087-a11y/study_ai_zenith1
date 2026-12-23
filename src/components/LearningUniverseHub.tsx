import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Compass,
  Layers,
  MessageSquareText,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  EDUCATION_LEVELS,
  LEARNING_UNIVERSE_IMAGE_URL,
  computeSubjectRealProgress,
  getDescriptionForSubjectLevel,
  type EducationLevel,
  type SubjectDefinition,
} from '../shared/catalog';
import type { QuizAttemptDoc, StudentProfileDoc } from '../lib/firebase';
import { SubjectIcon, SubjectVisual } from './SubjectVisual';
import type { NavSection } from './DashboardView';

type HubFilter = 'all' | 'in_progress' | 'needs_focus' | 'not_started' | 'completed';

interface LearningUniverseHubProps {
  profile: StudentProfileDoc;
  subjects: SubjectDefinition[];
  attempts: QuizAttemptDoc[];
  onOpenSubject: (subjectId: string) => void;
  onCustomizeSubjects: () => void;
  onQuickLaunch: (section: NavSection, topic: string, subjectId: string) => void;
}

const FILTER_OPTIONS: ReadonlyArray<{ id: HubFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'needs_focus', label: 'Needs Focus' },
  { id: 'not_started', label: 'Not Started' },
  { id: 'completed', label: 'Completed' },
];

export function LearningUniverseHub({
  profile,
  subjects,
  attempts,
  onOpenSubject,
  onCustomizeSubjects,
  onQuickLaunch,
}: LearningUniverseHubProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<HubFilter>('all');
  const [bannerImgFailed, setBannerImgFailed] = useState(false);

  const educationLevel: EducationLevel = profile.educationLevel ?? 'college';
  const educationMeta =
    EDUCATION_LEVELS.find((lvl) => lvl.id === educationLevel) ?? EDUCATION_LEVELS[2];

  const enrichedSubjects = useMemo(() => {
    const completedMap = profile.completedTopics ?? {};
    return subjects.map((subject) => {
      const progress = computeSubjectRealProgress({
        subject,
        level: educationLevel,
        completedTopics: completedMap[subject.id] ?? [],
        attempts,
      });
      return {
        subject,
        description: getDescriptionForSubjectLevel(subject, educationLevel),
        progress,
      };
    });
  }, [subjects, educationLevel, profile.completedTopics, attempts]);

  const universeTotals = useMemo(() => {
    const totalTopics = enrichedSubjects.reduce((s, item) => s + item.progress.totalTopics, 0);
    const completedTopics = enrichedSubjects.reduce((s, item) => s + item.progress.completedCount, 0);
    const completionPct = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;
    const totalQuizzes = enrichedSubjects.reduce((s, item) => s + item.progress.quizCount, 0);
    return { totalTopics, completedTopics, completionPct, totalQuizzes };
  }, [enrichedSubjects]);

  const filteredSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedSubjects.filter((item) => {
      if (filter !== 'all' && item.progress.status !== filter) return false;
      if (!q) return true;
      return (
        item.subject.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.progress.topics.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [enrichedSubjects, search, filter]);

  return (
    <section className="space-y-5" aria-label="Explore Your Learning Universe">
      {/* Interactive Subject Hub Header Card */}
      <div className="study-glass-card rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8 p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-indigo-600">
              <Compass className="w-4 h-4" />
              <span>Interactive Subject Hub</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="text-slate-500">{educationMeta.label}</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Explore Your Learning Universe
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
              Select any subject to open its structured chapter path, practice with AI Tutor,
              take topic quizzes, flip flashcards, and track real mastery.
            </p>
          </div>

          {/* Real Universe Progress Strip */}
          <div className="grid grid-cols-3 gap-3 max-w-lg">
            <div className="rounded-2xl bg-gradient-to-br from-sky-50/90 to-indigo-50/70 border border-indigo-100/80 px-3.5 py-2.5">
              <p className="text-[11px] font-medium text-slate-500">Subjects</p>
              <p className="font-display text-xl font-bold text-slate-900 tabular-nums">
                {subjects.length}
              </p>
            </div>
            <div className="rounded-2xl bg-gradient-to-br from-indigo-50/90 to-violet-50/80 border border-indigo-100/80 px-3.5 py-2.5">
              <p className="text-[11px] font-medium text-slate-500">Topics Done</p>
              <p className="font-display text-xl font-bold text-indigo-700 tabular-nums">
                {universeTotals.completedTopics}
                <span className="text-xs font-semibold text-slate-400">
                  /{universeTotals.totalTopics}
                </span>
              </p>
            </div>
            <div className="rounded-2xl bg-gradient-to-br from-violet-50/80 to-white border border-indigo-100/80 px-3.5 py-2.5">
              <p className="text-[11px] font-medium text-slate-500">Completion</p>
              <p className="font-display text-xl font-bold text-slate-900 tabular-nums">
                {universeTotals.completionPct}%
              </p>
            </div>
          </div>

          {/* Search, Filter & Customize Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search subjects or topics..."
                aria-label="Search subjects or topics"
                className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-indigo-200/80 bg-white/95 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-400"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear subject search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onCustomizeSubjects}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50/75 text-indigo-700 text-xs font-semibold hover:bg-indigo-100/80 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Customize Subjects
            </button>
          </div>
        </div>

        {/* Right Side Visual Illustration */}
        <div className="lg:col-span-4 relative min-h-[190px] bg-gradient-to-br from-sky-100 via-indigo-50 to-violet-100 overflow-hidden">
          {!bannerImgFailed ? (
            <img
              src={LEARNING_UNIVERSE_IMAGE_URL}
              alt="3D Learning Universe illustration with books, telescope, and geometric models"
              referrerPolicy="no-referrer"
              onError={() => setBannerImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-indigo-600">
              <Compass className="w-12 h-12" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-indigo-950/35 via-transparent to-transparent pointer-events-none" />
        </div>
      </div>

      {/* Compact Status Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter subjects by progress">
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'study-gradient-bg text-white shadow-sm'
                    : 'bg-white/85 border border-indigo-100 text-slate-600 hover:border-indigo-300 hover:text-indigo-700'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <span className="text-xs text-slate-500 tabular-nums">
          Showing {filteredSubjects.length} of {subjects.length} subjects
        </span>
      </div>

      {/* Subject Cards Grid */}
      {filteredSubjects.length === 0 ? (
        <div className="study-glass-card rounded-3xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-100 to-violet-100 text-indigo-600 flex items-center justify-center mx-auto">
            <BookOpen className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-slate-900">No subjects match this view</p>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Try another search keyword, switch filters, or customize your subject list.
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setFilter('all');
              }}
              className="px-4 py-2 rounded-xl border border-indigo-200 bg-white text-xs font-semibold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
            >
              Reset Filters
            </button>
            <button
              type="button"
              onClick={onCustomizeSubjects}
              className="px-4 py-2 rounded-xl study-gradient-bg text-white text-xs font-semibold study-btn-lift cursor-pointer"
            >
              Manage Subjects
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredSubjects.map(({ subject, description, progress }, idx) => {
            const isCurrent = subject.id === profile.selectedSubjectId;
            const barColor =
              progress.status === 'completed'
                ? 'bg-emerald-500'
                : progress.status === 'needs_focus'
                  ? 'bg-rose-500'
                  : 'bg-gradient-to-r from-sky-500 via-indigo-500 to-violet-600';

            return (
              <motion.article
                key={subject.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
                className={`group study-glass-card study-card-hover rounded-3xl overflow-hidden flex flex-col transition-all ${
                  isCurrent ? 'ring-2 ring-indigo-500/45 border-indigo-300' : ''
                }`}
              >
                {/* Clickable Subject Header Illustration */}
                <button
                  type="button"
                  onClick={() => onOpenSubject(subject.id)}
                  className="relative w-full text-left overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  aria-label={`Open ${subject.name} learning page`}
                >
                  <SubjectVisual subject={subject} className="h-36" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2 text-white">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center shrink-0"
                        style={{ boxShadow: `0 6px 18px -6px ${subject.accentColor}` }}
                      >
                        <SubjectIcon subjectId={subject.id} className="w-4.5 h-4.5 text-white" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-display text-base font-bold leading-tight truncate text-white drop-shadow-sm">
                          {subject.name}
                        </h3>
                        <p className="text-[11px] text-sky-100/95 tabular-nums">
                          {progress.totalTopics} {progress.totalTopics === 1 ? 'topic' : 'topics'}
                          {subject.isCustom ? ' · Custom' : ''}
                        </p>
                      </div>
                    </div>
                    {isCurrent && (
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/25 backdrop-blur-md border border-white/30 shrink-0">
                        Active
                      </span>
                    )}
                  </div>
                </button>

                {/* Subject Body & Real Progress */}
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                      {description}
                    </p>

                    {/* Actual Topic Completion Bar */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs gap-2 tabular-nums">
                        <span className="font-semibold text-slate-800">
                          {progress.completedCount}/{progress.totalTopics} topics done
                        </span>
                        <span className="font-bold text-indigo-700">
                          {progress.avgScore !== null
                            ? `${progress.avgScore}% quiz avg`
                            : `${progress.completionPercent}%`}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-indigo-50 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                          style={{ width: `${progress.completionPercent}%` }}
                        />
                      </div>
                    </div>

                    {/* Next Recommended Topic */}
                    <div className="flex items-center gap-2 text-[11px] text-slate-600 bg-indigo-50/55 border border-indigo-100/75 rounded-xl px-3 py-2">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span className="truncate">
                        Next: <strong className="text-slate-900">{progress.recommendedTopic}</strong>
                      </span>
                    </div>
                  </div>

                  {/* Quick Links & Open Subject Button */}
                  <div className="pt-3 border-t border-indigo-100/70 space-y-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenSubject(subject.id)}
                      className="w-full py-2.5 px-4 rounded-xl study-gradient-bg text-white text-xs font-semibold study-btn-lift inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      Open Subject Path
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    <div className="grid grid-cols-3 gap-1.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() =>
                          onQuickLaunch('tutor', progress.recommendedTopic, subject.id)
                        }
                        className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg border border-slate-200/80 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700 transition-colors cursor-pointer"
                      >
                        <MessageSquareText className="w-3 h-3" />
                        Tutor
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onQuickLaunch('quiz', progress.recommendedTopic, subject.id)
                        }
                        className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg border border-slate-200/80 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700 transition-colors cursor-pointer"
                      >
                        <ClipboardCheck className="w-3 h-3" />
                        Quiz
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onQuickLaunch('flashcards', progress.recommendedTopic, subject.id)
                        }
                        className="inline-flex items-center justify-center gap-1 py-1.5 rounded-lg border border-slate-200/80 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700 transition-colors cursor-pointer"
                      >
                        <Layers className="w-3 h-3" />
                        Cards
                      </button>
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </section>
  );
}
