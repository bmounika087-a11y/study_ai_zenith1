import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Check,
  GraduationCap,
  Plus,
  Save,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_BTECH_CLASS,
  EDUCATION_LEVELS,
  SUBJECTS,
  computeSubjectRealProgress,
  getDescriptionForSubjectLevel,
  type BtechClassPreference,
  type BtechSubject,
  type EducationLevel,
  type SubjectDefinition,
} from '../shared/catalog';
import type { QuizAttemptDoc, StudentProfileDoc } from '../lib/firebase';
import { SubjectIcon, SubjectVisual } from './SubjectVisual';
import { SubjectDetailView } from './SubjectDetailView';
import { BtechClassBrowser } from './BtechClassBrowser';
import type { NavSection } from './DashboardView';

type HubFilter = 'all' | 'in_progress' | 'needs_focus' | 'not_started' | 'completed';

interface SubjectsViewProps {
  profile: StudentProfileDoc;
  attempts: QuizAttemptDoc[];
  allSubjects?: SubjectDefinition[];
  subjects?: SubjectDefinition[];
  focusedSubjectId?: string | null;
  onFocusSubject?: (subjectId: string | null) => void;
  btechClass?: BtechClassPreference;
  onChangeBtechClass?: (next: BtechClassPreference) => void;
  onSelectSubject: (subjectId: string) => Promise<void>;
  onUpdateGoal: (goal: string) => Promise<void>;
  onUpdateEducationLevel?: (level: EducationLevel) => Promise<void>;
  onToggleTopicComplete?: (subjectId: string, topic: string) => Promise<void>;
  onUpdateSelectedSubjects?: (subjectIds: string[]) => Promise<void>;
  onAddCustomSubject?: (input: {
    name: string;
    description?: string;
    topics: string[];
    accentColor?: string;
  }) => Promise<void>;
  onRemoveCustomSubject?: (subjectId: string) => Promise<void>;
  onNavigate: (section: NavSection, topic?: string) => void;
}

const CUSTOM_COLORS = ['#2563eb', '#4f46e5', '#7c3aed', '#0284c7', '#0d9488'];

const FILTER_OPTIONS: ReadonlyArray<{ id: HubFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'needs_focus', label: 'Needs Focus' },
  { id: 'not_started', label: 'Not Started' },
  { id: 'completed', label: 'Completed' },
];

export function SubjectsView({
  profile,
  attempts,
  allSubjects = SUBJECTS,
  subjects = SUBJECTS,
  focusedSubjectId = null,
  onFocusSubject,
  btechClass = DEFAULT_BTECH_CLASS,
  onChangeBtechClass,
  onSelectSubject,
  onUpdateGoal,
  onUpdateEducationLevel,
  onToggleTopicComplete,
  onUpdateSelectedSubjects,
  onAddCustomSubject,
  onRemoveCustomSubject,
  onNavigate,
}: SubjectsViewProps) {
  const [goalDraft, setGoalDraft] = useState(profile.learningGoal);
  const [savingGoal, setSavingGoal] = useState(false);
  const [goalSaved, setGoalSaved] = useState(false);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<HubFilter>('all');
  const [showCustomizer, setShowCustomizer] = useState(false);

  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newTopicsText, setNewTopicsText] = useState('');
  const [newColor, setNewColor] = useState(CUSTOM_COLORS[0]);
  const [addingSubject, setAddingSubject] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);

  const educationLevel: EducationLevel = profile.educationLevel ?? 'college';
  const activeSubjectIds = useMemo(() => {
    if (profile.selectedSubjectIds && profile.selectedSubjectIds.length > 0) {
      return new Set(profile.selectedSubjectIds);
    }
    return new Set(allSubjects.map((s) => s.id));
  }, [profile.selectedSubjectIds, allSubjects]);

  const focusedSubject = useMemo(() => {
    if (!focusedSubjectId) return null;
    return allSubjects.find((s) => s.id === focusedSubjectId) ?? null;
  }, [focusedSubjectId, allSubjects]);

  const enrichedSubjects = useMemo(() => {
    const completedMap = profile.completedTopics ?? {};
    return subjects.map((subject) => ({
      subject,
      description: getDescriptionForSubjectLevel(subject, educationLevel),
      progress: computeSubjectRealProgress({
        subject,
        level: educationLevel,
        completedTopics: completedMap[subject.id] ?? [],
        attempts,
      }),
    }));
  }, [subjects, educationLevel, profile.completedTopics, attempts]);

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

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = goalDraft.trim();
    if (!trimmed) return;
    setSavingGoal(true);
    setGoalSaved(false);
    try {
      await onUpdateGoal(trimmed);
      setGoalSaved(true);
      setTimeout(() => setGoalSaved(false), 2500);
    } finally {
      setSavingGoal(false);
    }
  };

  const handleToggleSubjectVisibility = async (subjectId: string) => {
    if (!onUpdateSelectedSubjects) return;
    const next = new Set(activeSubjectIds);
    if (next.has(subjectId)) {
      if (next.size <= 1) return; // Always keep at least 1 active subject
      next.delete(subjectId);
    } else {
      next.add(subjectId);
    }
    await onUpdateSelectedSubjects(Array.from(next));
  };

  const handleCreateCustomSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddCustomSubject) return;
    const cleanName = newName.trim();
    if (!cleanName) {
      setCustomError('Please enter a subject name.');
      return;
    }
    const parsedTopics = newTopicsText
      .split(/[,\n]/)
      .map((t) => t.trim())
      .filter(Boolean);
    setCustomError(null);
    setAddingSubject(true);
    try {
      await onAddCustomSubject({
        name: cleanName,
        description: newDesc.trim() || undefined,
        topics: parsedTopics.length > 0 ? parsedTopics : ['Foundations', 'Core Concepts', 'Revision'],
        accentColor: newColor,
      });
      setNewName('');
      setNewDesc('');
      setNewTopicsText('');
    } finally {
      setAddingSubject(false);
    }
  };

  const handleNavigateWithTopic = async (section: NavSection, topic: string, subjectId: string) => {
    if (profile.selectedSubjectId !== subjectId) {
      await onSelectSubject(subjectId);
    }
    onNavigate(section, topic);
  };

  // Dedicated Subject Learning Page view when a subject is selected
  if (focusedSubject) {
    return (
      <SubjectDetailView
        subject={focusedSubject}
        profile={profile}
        attempts={attempts}
        onBack={() => onFocusSubject?.(null)}
        onSetActiveSubject={onSelectSubject}
        onToggleTopicComplete={async (subjectId, topic) => {
          if (onToggleTopicComplete) {
            await onToggleTopicComplete(subjectId, topic);
          }
        }}
        onDeleteCustomSubject={
          onRemoveCustomSubject
            ? async (subjectId) => {
                await onRemoveCustomSubject(subjectId);
                onFocusSubject?.(null);
              }
            : undefined
        }
        onNavigateWithTopic={(section, topic, subjectId) => {
          void handleNavigateWithTopic(section, topic, subjectId);
        }}
      />
    );
  }

  return (
    <div className="space-y-7 pb-10">
      {/* Header Banner */}
      <div className="study-ocean-hero relative overflow-hidden rounded-3xl p-6 sm:p-8 text-white shadow-lg shadow-indigo-950/15 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-10 w-56 h-56 rounded-full bg-violet-300/25 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-12 w-44 h-44 rounded-full bg-sky-300/20 blur-2xl"
        />
        <div className="relative z-10 space-y-2 max-w-2xl">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-100">
            <GraduationCap className="w-4 h-4 text-sky-200" />
            My Learning · Interactive Subject Hub
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Explore Your Learning Universe
          </h1>
          <p className="text-sm text-indigo-100/95 leading-relaxed">
            Pick your education level, customize your subjects, and open any subject to follow its chapter path, practice with AI Tutor, and track real progress.
          </p>
        </div>

        <form onSubmit={handleSaveGoal} className="relative z-10 w-full lg:w-[430px] flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={goalDraft}
            onChange={(e) => setGoalDraft(e.target.value)}
            maxLength={160}
            aria-label="Personal learning goal"
            placeholder="Your learning goal (e.g., Master Calculus)"
            className="flex-1 px-4 py-2.5 rounded-xl border border-white/30 bg-white/95 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-300/60"
          />
          <button
            type="submit"
            disabled={savingGoal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-950/85 hover:bg-slate-950 text-white text-sm font-semibold study-btn-lift disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            {goalSaved ? <Check className="w-4 h-4 text-emerald-400" /> : <Save className="w-4 h-4" />}
            {goalSaved ? 'Saved' : savingGoal ? 'Saving...' : 'Save Goal'}
          </button>
        </form>
      </div>

      {/* Education Level Switcher + Search + Customize Bar */}
      <div className="study-glass-card rounded-3xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Select education level">
            <span className="text-xs font-semibold text-slate-500 mr-1">Education Level:</span>
            {EDUCATION_LEVELS.map((lvl) => {
              const active = educationLevel === lvl.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => void onUpdateEducationLevel?.(lvl.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'study-gradient-bg text-white shadow-sm'
                      : 'bg-white border border-indigo-100 text-slate-600 hover:border-indigo-300 hover:text-indigo-700'
                  }`}
                >
                  {lvl.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search subjects or topics..."
                aria-label="Search subjects or topics"
                className="pl-9 pr-8 py-2 rounded-xl border border-indigo-200/80 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-400 w-full sm:w-56"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowCustomizer((v) => !v)}
              className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                showCustomizer
                  ? 'bg-indigo-600 text-white'
                  : 'border border-indigo-200 bg-indigo-50/75 text-indigo-700 hover:bg-indigo-100'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Customize Subjects
            </button>
          </div>
        </div>

        {/* Status Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-indigo-100/70">
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTER_OPTIONS.map((opt) => {
              const active = filter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilter(opt.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                      : 'text-slate-600 hover:bg-indigo-50/60 hover:text-indigo-700'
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

        {/* Collapsible Subject Customizer & Custom Subject Creator */}
        <AnimatePresence initial={false}>
          {showCustomizer && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden"
            >
              <div className="pt-4 mt-2 border-t border-indigo-100 space-y-5">
                <div className="space-y-2.5">
                  <p className="text-xs font-bold text-slate-800">
                    Choose subjects in your Learning Universe ({allSubjects.filter((s) => activeSubjectIds.has(s.id)).length} selected)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {allSubjects.map((s) => {
                      const checked = activeSubjectIds.has(s.id);
                      return (
                        <div key={s.id} className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleToggleSubjectVisibility(s.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                              checked
                                ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                                : 'bg-white border-slate-200 text-slate-500 hover:border-indigo-200'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                            {s.name}
                          </button>
                          {s.isCustom && onRemoveCustomSubject && (
                            <button
                              type="button"
                              onClick={() => void onRemoveCustomSubject(s.id)}
                              aria-label={`Delete custom subject ${s.name}`}
                              className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {onAddCustomSubject && (
                  <form
                    onSubmit={handleCreateCustomSubject}
                    className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-3"
                  >
                    <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Plus className="w-4 h-4 text-indigo-600" />
                      Add a Custom Subject
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        maxLength={60}
                        placeholder="Subject name (e.g., Economics)"
                        className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                      />
                      <input
                        type="text"
                        value={newDesc}
                        onChange={(e) => setNewDesc(e.target.value)}
                        maxLength={180}
                        placeholder="Short description (optional)"
                        className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                      />
                      <input
                        type="text"
                        value={newTopicsText}
                        onChange={(e) => setNewTopicsText(e.target.value)}
                        maxLength={240}
                        placeholder="Topics (comma separated)"
                        className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-medium text-slate-500">Accent:</span>
                        {CUSTOM_COLORS.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setNewColor(hex)}
                            aria-label={`Select color ${hex}`}
                            className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                              newColor === hex ? 'scale-110 ring-2 ring-offset-1 ring-slate-400' : ''
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      <button
                        type="submit"
                        disabled={addingSubject}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl study-gradient-bg text-white text-xs font-semibold study-btn-lift disabled:opacity-60 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {addingSubject ? 'Adding...' : 'Add Subject'}
                      </button>
                    </div>
                    {customError && (
                      <p className="text-xs text-rose-600">{customError}</p>
                    )}
                  </form>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Subject Cards Grid */}
      {filteredSubjects.length === 0 ? (
        <div className="study-glass-card rounded-3xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-100 to-violet-100 text-indigo-600 flex items-center justify-center mx-auto">
            <BookOpen className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-slate-900">No subjects match your filters</p>
          <p className="text-xs text-slate-500">Reset search or filters to see all active subjects.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setFilter('all');
            }}
            className="px-4 py-2 rounded-xl study-gradient-bg text-white text-xs font-semibold study-btn-lift cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredSubjects.map(({ subject, description, progress }, idx) => {
            const isSelected = profile.selectedSubjectId === subject.id;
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
                  isSelected ? 'ring-2 ring-indigo-500/40 border-indigo-300' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => onFocusSubject?.(subject.id)}
                  className="relative w-full text-left overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <SubjectVisual
                    subject={subject}
                    className="h-40 transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2 text-white">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center shrink-0"
                        style={{ boxShadow: `0 6px 18px -6px ${subject.accentColor}` }}
                      >
                        <SubjectIcon subjectId={subject.id} className="w-4.5 h-4.5 text-white" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="font-display text-lg font-bold leading-tight truncate text-white drop-shadow-sm">
                          {subject.name}
                        </h2>
                        <p className="text-[11px] text-sky-100 tabular-nums">
                          {progress.totalTopics} topics
                          {subject.isCustom ? ' · Custom' : ''}
                        </p>
                      </div>
                    </div>
                    {isSelected && (
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/25 backdrop-blur-md border border-white/30 shrink-0">
                        Active
                      </span>
                    )}
                  </div>
                </button>

                <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                  <div className="space-y-3">
                    <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">
                      {description}
                    </p>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      {progress.topics.join(' · ')}
                    </p>
                    <div className="flex items-center gap-2 text-[11px] text-slate-600 bg-indigo-50/55 border border-indigo-100/75 rounded-xl px-3 py-2">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span className="truncate">
                        Recommended: <strong className="text-slate-900">{progress.recommendedTopic}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
                        <span className="font-semibold text-slate-800">
                          {progress.completedCount}/{progress.totalTopics} topics done
                        </span>
                        <span className="font-bold text-indigo-700">
                          {progress.avgScore !== null
                            ? `${progress.avgScore}% quiz avg`
                            : `${progress.completionPercent}%`}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-indigo-50 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                          style={{ width: `${progress.completionPercent}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onFocusSubject?.(subject.id)}
                      className="w-full py-2.5 px-4 rounded-xl study-gradient-bg text-white text-xs font-semibold study-btn-lift inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      Open Subject Learning Path
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* B.Tech Curriculum Browser (for College students) */}
      {educationLevel === 'college' && onChangeBtechClass && (
        <BtechClassBrowser
          value={btechClass}
          onChange={onChangeBtechClass}
          onLaunchSubject={async (section, subj: BtechSubject) => {
            if (profile.selectedSubjectId !== subj.mappedSubjectId) {
              await onSelectSubject(subj.mappedSubjectId);
            }
            onNavigate(section, subj.name);
          }}
        />
      )}
    </div>
  );
}
