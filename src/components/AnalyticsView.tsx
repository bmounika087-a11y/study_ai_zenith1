import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  Loader2,
  Search,
  Trash2,
} from 'lucide-react';
import {
  SUBJECTS,
  computeTopicMastery,
  getLanguageMeta,
  getPerformanceMotivation,
  getScoreMood,
  getSubjectById,
  type AppLanguage,
  type StudyPlanStatus,
} from '../shared/catalog';
import { getMasteryLabel } from '../shared/i18n';
import { fetchStudyRecommendations, type ProgressSummaryResponse } from '../lib/api';
import {
  deleteQuizAttempt,
  deleteStudyPlanItem,
  saveStudyPlanItem,
  updateStudyPlanStatus,
  type QuizAttemptDoc,
  type StudentProfileDoc,
  type StudyPlanDoc,
} from '../lib/firebase';
import type { NavSection } from './DashboardView';

interface AnalyticsViewProps {
  profile: StudentProfileDoc;
  attempts: QuizAttemptDoc[];
  plans: StudyPlanDoc[];
  language: AppLanguage;
  progressSummary?: ProgressSummaryResponse | null;
  onAttemptDeleted: (id: string) => void;
  onPlansChanged: (plans: StudyPlanDoc[]) => void;
  onNavigate: (section: NavSection, topic?: string) => void;
}

export function AnalyticsView({
  profile,
  attempts,
  plans,
  language,
  progressSummary,
  onAttemptDeleted,
  onPlansChanged,
  onNavigate,
}: AnalyticsViewProps) {
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [overallInsight, setOverallInsight] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredAttempts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return attempts.filter((a) => {
      if (subjectFilter !== 'all' && a.subjectId !== subjectFilter) return false;
      if (q && !a.topic.toLowerCase().includes(q) && !a.subjectName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [attempts, search, subjectFilter]);

  const isUnfiltered = subjectFilter === 'all' && !search.trim();
  const topicRows = useMemo(() => {
    if (
      isUnfiltered &&
      progressSummary &&
      progressSummary.totalQuizzes === Math.min(attempts.length, 100)
    ) {
      return progressSummary.topicMastery;
    }
    return computeTopicMastery(filteredAttempts);
  }, [isUnfiltered, progressSummary, attempts.length, filteredAttempts]);

  const trajectoryData = useMemo(() => {
    return [...filteredAttempts]
      .reverse()
      .map((a, idx) => ({
        name: `Q${idx + 1}`,
        score: a.scorePercent,
        topic: a.topic,
      }));
  }, [filteredAttempts]);

  const difficultyData = useMemo(() => {
    const levels: Array<'beginner' | 'intermediate' | 'advanced'> = [
      'beginner',
      'intermediate',
      'advanced',
    ];
    return levels.map((level) => {
      const subset = attempts.filter((a) => a.difficulty === level);
      const avg =
        subset.length > 0
          ? Math.round(subset.reduce((s, a) => s + a.scorePercent, 0) / subset.length)
          : 0;
      return {
        level: level.charAt(0).toUpperCase() + level.slice(1),
        avg,
      };
    });
  }, [attempts]);

  const handleGenerateRecommendations = async () => {
    setError(null);
    setGeneratingPlan(true);
    try {
      const response = await fetchStudyRecommendations({
        subjectId: profile.selectedSubjectId,
        learningGoal: profile.learningGoal,
        language,
        attempts: attempts.slice(0, 15).map((a) => ({
          subjectName: a.subjectName,
          topic: a.topic,
          difficulty: a.difficulty,
          scorePercent: a.scorePercent,
          weaknesses: a.weaknesses,
          strengths: a.strengths,
        })),
      });

      setOverallInsight(response.overallInsight || null);

      const created: StudyPlanDoc[] = [];
      for (const rec of response.recommendations) {
        const saved = await saveStudyPlanItem(profile.uid, {
          subjectId: profile.selectedSubjectId,
          title: rec.title,
          focusArea: rec.focusArea,
          summary: rec.summary,
          priority: rec.priority,
          estimatedMinutes: rec.estimatedMinutes,
          actionSteps: rec.actionSteps,
        });
        created.push(saved);
      }

      onPlansChanged([...created, ...plans]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not generate personalized recommendations.',
      );
    } finally {
      setGeneratingPlan(false);
    }
  };

  const handleAdvanceStatus = async (plan: StudyPlanDoc, nextStatus: StudyPlanStatus) => {
    if (plan.status === 'completed') return;
    setBusyId(plan.id);
    setError(null);
    try {
      await updateStudyPlanStatus(profile.uid, plan.id, nextStatus);
      onPlansChanged(
        plans.map((p) => (p.id === plan.id ? { ...p, status: nextStatus } : p)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update study plan status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeletePlan = async (planId: string) => {
    setBusyId(planId);
    setError(null);
    try {
      await deleteStudyPlanItem(profile.uid, planId);
      onPlansChanged(plans.filter((p) => p.id !== planId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete recommendation.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteAttempt = async (attemptId: string) => {
    setBusyId(attemptId);
    setError(null);
    try {
      await deleteQuizAttempt(profile.uid, attemptId);
      onAttemptDeleted(attemptId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete attempt.');
    } finally {
      setBusyId(null);
    }
  };

  const activeSubject = getSubjectById(profile.selectedSubjectId);
  const strongTopics = topicRows.filter((t) => t.band === 'strong');
  const averageTopics = topicRows.filter((t) => t.band === 'average');
  const practiceTopics = topicRows.filter((t) => t.band === 'weak');
  const motivationLine = useMemo(
    () => getPerformanceMotivation(attempts, activeSubject.name),
    [attempts, activeSubject.name],
  );

  return (
    <div className="space-y-8">
      <div className="study-hero-analytics relative overflow-hidden rounded-3xl p-6 sm:p-8 text-white shadow-lg shadow-blue-950/15 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-12 w-56 h-56 rounded-full bg-indigo-300/20 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-10 w-44 h-44 rounded-full bg-sky-300/20 blur-2xl"
        />
        <div className="relative z-10">
          <p className="text-xs font-semibold text-blue-100 mb-1">
            Performance Insights & Mastery
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Performance & Study Plan
          </h1>
          <p className="text-sm text-blue-50/95 mt-1.5">
            Track topic mastery across weak, average, and strong bands and generate targeted study plans in{' '}
            {getLanguageMeta(language).nativeLabel}.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleGenerateRecommendations()}
          disabled={generatingPlan}
          className="relative z-10 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white text-blue-900 text-sm font-bold shadow-md hover:bg-blue-50 study-btn-lift disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
        >
          {generatingPlan ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <Compass className="w-4 h-4" />
              Generate Study Plan
            </>
          )}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {overallInsight && (
        <div className="bg-indigo-50/80 border border-indigo-200 rounded-2xl p-5">
          <p className="text-xs font-semibold text-indigo-700 mb-1">
            Performance summary · {activeSubject.name}
          </p>
          <p className="text-sm text-slate-800 leading-relaxed">{overallInsight}</p>
        </div>
      )}

      {/* Real-Data Motivational Insight Banner */}
      <div className="study-glass-card rounded-3xl p-5 sm:p-6 bg-gradient-to-r from-indigo-50/85 via-white/95 to-sky-50/75 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-indigo-700">
            Personalized learning insight · {activeSubject.name}
          </p>
          <p className="text-sm font-medium text-slate-900 leading-relaxed">
            {motivationLine}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('quiz')}
          className="px-4 py-2.5 rounded-xl study-gradient-bg text-white text-xs font-semibold study-btn-lift shrink-0 cursor-pointer whitespace-nowrap"
        >
          Practice Next
        </button>
      </div>

      {/* Strong / Average / Needs More Practice Summary */}
      {topicRows.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/75 p-5 study-card-hover">
            <p className="text-xs font-semibold text-emerald-700">Strong Topics (80%+)</p>
            <p className="font-display text-3xl font-bold text-emerald-800 tabular-nums mt-1.5">
              {strongTopics.length}
            </p>
            <p className="text-xs text-emerald-700/85 mt-1 truncate">
              {strongTopics.length > 0 ? strongTopics.slice(0, 2).map((t) => t.topic).join(', ') : 'Keep practicing to unlock'}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/75 p-5 study-card-hover">
            <p className="text-xs font-semibold text-amber-700">Average Topics (60–79%)</p>
            <p className="font-display text-3xl font-bold text-amber-800 tabular-nums mt-1.5">
              {averageTopics.length}
            </p>
            <p className="text-xs text-amber-700/85 mt-1 truncate">
              {averageTopics.length > 0 ? averageTopics.slice(0, 2).map((t) => t.topic).join(', ') : 'Almost ready to shine'}
            </p>
          </div>
          <div className="rounded-2xl border border-sky-200 bg-sky-50/75 p-5 study-card-hover">
            <p className="text-xs font-semibold text-sky-700">Needs More Practice (&lt;60%)</p>
            <p className="font-display text-3xl font-bold text-sky-800 tabular-nums mt-1.5">
              {practiceTopics.length}
            </p>
            <p className="text-xs text-sky-700/85 mt-1 truncate">
              {practiceTopics.length > 0 ? practiceTopics.slice(0, 2).map((t) => t.topic).join(', ') : 'No topics lagging right now'}
            </p>
          </div>
        </div>
      )}

      {/* Weak / Average / Strong Topic Analysis */}
      {topicRows.length > 0 && (
        <section className="study-glass-card rounded-3xl p-6 sm:p-7 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Topic-wise mastery breakdown
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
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
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-semibold text-slate-800 truncate">
                      {row.topic} ({row.subjectName})
                    </span>
                    <span className={`font-semibold whitespace-nowrap inline-flex items-center gap-1 tabular-nums ${textClass}`}>
                      <span aria-hidden="true">{getScoreMood(row.avgScore).emoji}</span>
                      {row.band === 'weak' && <AlertTriangle className="w-3.5 h-3.5" />}
                      {row.band === 'strong' && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {getMasteryLabel(row.band, language)} · {row.avgScore}%
                    </span>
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
        </section>
      )}

      {/* Personalized Study Recommendations */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900">
            Personalized recommendations
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            {plans.length} saved
          </span>
        </div>

        {plans.length === 0 ? (
          <div className="study-glass-card rounded-3xl p-10 text-center space-y-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-100 to-sky-100 text-indigo-600 flex items-center justify-center mx-auto shadow-xs">
              <Compass className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-900">
                No study recommendations yet
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                Click Generate Study Plan to create tailored focus modules based on your {activeSubject.name} goal and quiz results.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleGenerateRecommendations()}
              disabled={generatingPlan}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl study-gradient-bg text-white text-xs font-semibold study-btn-lift disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {generatingPlan ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Compass className="w-3.5 h-3.5" />
                  Generate Study Plan
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {plans.map((plan, idx) => {
              const isDone = plan.status === 'completed';
              const isBusy = busyId === plan.id;

              return (
                <motion.article
                  key={plan.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: idx * 0.04 }}
                  className={`study-glass-card study-card-hover rounded-2xl p-6 flex flex-col justify-between gap-5 ${
                    isDone ? 'border-emerald-200 bg-emerald-50/35' : ''
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-500 capitalize">
                        {plan.priority} priority · {plan.estimatedMinutes} min
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleDeletePlan(plan.id)}
                        disabled={isBusy}
                        aria-label="Delete study recommendation"
                        className="text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div>
                      <h3 className="font-display text-base font-bold text-slate-900 leading-snug">
                        {plan.title}
                      </h3>
                      <p className="text-xs font-medium text-indigo-600 mt-0.5">
                        {plan.focusArea}
                      </p>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">{plan.summary}</p>

                    {plan.actionSteps.length > 0 && (
                      <ol className="space-y-1.5 pt-1 text-xs text-slate-700 list-decimal pl-4">
                        {plan.actionSteps.map((step, sIdx) => (
                          <li key={sIdx} className="leading-relaxed">
                            {step}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                    {isDone ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" />
                        Completed
                      </span>
                    ) : (
                      <div className="flex items-center gap-2">
                        {plan.status === 'pending' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleAdvanceStatus(plan, 'in_progress')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Clock className="w-3.5 h-3.5" />
                            Start
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleAdvanceStatus(plan, 'completed')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 study-btn-lift cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Complete
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => onNavigate('tutor', plan.focusArea)}
                      className="text-xs font-semibold text-indigo-600 hover:text-violet-700 cursor-pointer whitespace-nowrap"
                    >
                      Study now
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </section>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 study-glass-card rounded-3xl p-6">
          <h2 className="font-display text-lg font-bold text-slate-900 mb-1">
            Score progression
          </h2>
          <p className="text-xs text-slate-500 mb-5">
            Chronological quiz scores matching current filter
          </p>
          {trajectoryData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
              Complete quizzes to visualize your progression.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trajectoryData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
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
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="#6d28d9"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#2563eb', strokeWidth: 2, stroke: '#ffffff' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 study-glass-card rounded-3xl p-6">
          <h2 className="font-display text-lg font-bold text-slate-900 mb-1">
            Accuracy by difficulty
          </h2>
          <p className="text-xs text-slate-500 mb-5">
            Average score across all subjects
          </p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={difficultyData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="level" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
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
                <Bar dataKey="avg" fill="#6d28d9" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Filterable Attempt History Table */}
      <section className="study-glass-card rounded-3xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Assessment history
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search topic..."
                className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white/90 text-xs text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-400 w-44"
              />
            </div>

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              aria-label="Filter by subject"
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white/90 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-400 cursor-pointer"
            >
              <option value="all">All subjects</option>
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredAttempts.length === 0 ? (
          <div className="py-10 px-4 rounded-2xl border border-dashed border-indigo-200/80 bg-indigo-50/25 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-100 to-sky-100 text-indigo-600 flex items-center justify-center mx-auto shadow-xs">
              <ClipboardCheck className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-slate-900">
              {attempts.length === 0 ? 'No quiz attempts yet' : 'No matching assessments found'}
            </p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {attempts.length === 0
                ? 'Take your first adaptive quiz to unlock score trends, mastery bands, and personalized insights.'
                : 'Try adjusting your search or subject filter to view more quiz history.'}
            </p>
            {attempts.length === 0 && (
              <button
                type="button"
                onClick={() => onNavigate('quiz')}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl study-gradient-bg text-white text-xs font-semibold study-btn-lift cursor-pointer whitespace-nowrap"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                Start First Quiz
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-4">Topic</th>
                  <th className="py-2.5 px-3">Subject</th>
                  <th className="py-2.5 px-3">Level</th>
                  <th className="py-2.5 px-3 text-right">Correct</th>
                  <th className="py-2.5 px-3 text-right">Score</th>
                  <th className="py-2.5 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredAttempts.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 pr-4 font-medium text-slate-900 max-w-[240px] truncate">
                      {a.topic}
                    </td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                      {a.subjectName}
                    </td>
                    <td className="py-3 px-3 text-slate-500 capitalize whitespace-nowrap">
                      {a.difficulty}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {a.correctCount}/{a.totalQuestions}
                    </td>
                    <td className={`py-3 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${getScoreMood(a.scorePercent).textClass}`}>
                      <span className="inline-flex items-center gap-1">
                        <span aria-hidden="true">{getScoreMood(a.scorePercent).emoji}</span>
                        {a.scorePercent}%
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={busyId === a.id}
                        onClick={() => void handleDeleteAttempt(a.id)}
                        aria-label="Delete quiz attempt"
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
