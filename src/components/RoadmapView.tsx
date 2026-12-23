import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  FileUp,
  Loader2,
  Map as MapIcon,
  MessageSquareText,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  computeTopicMastery,
  getLanguageMeta,
  getSubjectById,
  type AppLanguage,
  type StudyPlanStatus,
} from '../shared/catalog';
import { generateLearningRoadmap, synthesizeVoice } from '../lib/api';
import {
  deleteRoadmapMilestone,
  loadRoadmapMilestones,
  saveRoadmapMilestone,
  updateRoadmapMilestoneStatus,
  type QuizAttemptDoc,
  type RoadmapMilestoneDoc,
  type StudentProfileDoc,
} from '../lib/firebase';
import type { NavSection } from './DashboardView';

interface RoadmapViewProps {
  profile: StudentProfileDoc;
  attempts: QuizAttemptDoc[];
  language: AppLanguage;
  onNavigate: (section: NavSection, topic?: string) => void;
}

export function RoadmapView({
  profile,
  attempts,
  language,
  onNavigate,
}: RoadmapViewProps) {
  const subject = getSubjectById(profile.selectedSubjectId);
  const [milestones, setMilestones] = useState<RoadmapMilestoneDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadRoadmapMilestones(profile.uid)
      .then((rows) => {
        if (active) setMilestones(rows);
      })
      .catch(() => {
        if (active) setError('Could not load your learning roadmap.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile.uid]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, []);

  const stopAudio = () => {
    audioRef.current?.pause();
    audioRef.current = null;
    setSpeakingId(null);
  };

  const topicStats = useMemo(() => computeTopicMastery(attempts), [attempts]);

  const completedCount = milestones.filter((m) => m.status === 'completed').length;
  const completionPercent =
    milestones.length > 0 ? Math.round((completedCount / milestones.length) * 100) : 0;

  const handleGenerate = async () => {
    stopAudio();
    setError(null);
    setGenerating(true);
    try {
      const { phases } = await generateLearningRoadmap({
        subjectId: profile.selectedSubjectId,
        learningGoal: profile.learningGoal,
        language,
        topicStats: topicStats.slice(0, 12).map((t) => ({
          topic: t.topic,
          avgScore: t.avgScore,
          band: t.band,
        })),
      });

      // Immediately show generated phases without waiting for serial cloud writes.
      const tempDocs: RoadmapMilestoneDoc[] = phases.map((phase, idx) => ({
        id: `temp-${Date.now()}-${idx}`,
        ownerId: profile.uid,
        subjectId: profile.selectedSubjectId,
        phaseNumber: phase.phaseNumber,
        title: phase.title,
        objective: phase.objective,
        focusTopics: phase.focusTopics,
        tasks: phase.tasks,
        estimatedHours: phase.estimatedHours,
        targetMastery: phase.targetMastery,
        language,
        status: 'pending',
        createdAt: null,
        updatedAt: null,
      }));

      setMilestones((prev) =>
        [...tempDocs, ...prev].sort((a, b) => a.phaseNumber - b.phaseNumber),
      );

      // Persist all phases in parallel and swap in real Firestore IDs.
      try {
        const savedDocs = await Promise.all(
          phases.map((phase) =>
            saveRoadmapMilestone(profile.uid, {
              subjectId: profile.selectedSubjectId,
              phaseNumber: phase.phaseNumber,
              title: phase.title,
              objective: phase.objective,
              focusTopics: phase.focusTopics,
              tasks: phase.tasks,
              estimatedHours: phase.estimatedHours,
              targetMastery: phase.targetMastery,
              language,
            }),
          ),
        );
        const tempIds = new Set(tempDocs.map((d) => d.id));
        setMilestones((prev) =>
          [...savedDocs, ...prev.filter((item) => !tempIds.has(item.id))].sort(
            (a, b) => a.phaseNumber - b.phaseNumber,
          ),
        );
      } catch {
        setError('Roadmap created above, though saving to cloud history failed temporarily.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not build roadmap.');
    } finally {
      setGenerating(false);
    }
  };

  const handleListenPhase = async (m: RoadmapMilestoneDoc) => {
    if (speakingId === m.id) {
      stopAudio();
      return;
    }
    stopAudio();
    setError(null);
    setSpeakingId(m.id);
    try {
      const text = `Phase ${m.phaseNumber}: ${m.title}. ${m.objective}. Focus topics: ${m.focusTopics.join(', ')}. Tasks: ${m.tasks.slice(0, 4).join('. ')}`;
      const { audioBase64, mimeType } = await synthesizeVoice({
        text: text.slice(0, 1200),
        voice: 'Kore',
        language: m.language,
      });
      const audio = new Audio(`data:${mimeType};base64,${audioBase64}`);
      audioRef.current = audio;
      audio.onended = () => setSpeakingId(null);
      audio.onerror = () => setSpeakingId(null);
      await audio.play();
    } catch (err) {
      setSpeakingId(null);
      setError(err instanceof Error ? err.message : 'Could not play voice readout right now.');
    }
  };

  const handleStatus = async (m: RoadmapMilestoneDoc, status: StudyPlanStatus) => {
    if (m.status === 'completed') return;
    if (m.id.startsWith('temp-')) {
      setMilestones((prev) =>
        prev.map((item) => (item.id === m.id ? { ...item, status } : item)),
      );
      return;
    }
    setBusyId(m.id);
    setError(null);
    try {
      await updateRoadmapMilestoneStatus(profile.uid, m.id, status);
      setMilestones((prev) =>
        prev.map((item) => (item.id === m.id ? { ...item, status } : item)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update milestone.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    stopAudio();
    if (id.startsWith('temp-')) {
      setMilestones((prev) => prev.filter((item) => item.id !== id));
      return;
    }
    setBusyId(id);
    try {
      await deleteRoadmapMilestone(profile.uid, id);
      setMilestones((prev) => prev.filter((item) => item.id !== id));
    } catch {
      setError('Could not remove milestone.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="study-hero-roadmap relative overflow-hidden rounded-3xl p-6 sm:p-8 text-white shadow-lg shadow-indigo-950/15 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-12 w-56 h-56 rounded-full bg-sky-300/20 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-10 w-44 h-44 rounded-full bg-indigo-300/20 blur-2xl"
        />
        <div className="relative z-10 space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-sky-100">
            My Progress & Learning Journey
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Personalized Learning Roadmap
          </h1>
          <p className="text-sm text-indigo-50/95 leading-relaxed">
            A 4-phase adaptive path in {subject.name} built from your quiz scores—with voice walkthroughs and syllabus upload support.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('documents')}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-white/30 bg-white/15 backdrop-blur-md text-white text-sm font-semibold hover:bg-white/25 transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileUp className="w-4 h-4" />
            Upload Syllabus
          </button>

          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={generating}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white text-indigo-900 text-sm font-bold shadow-md hover:bg-indigo-50 study-btn-lift disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Building Roadmap...
              </>
            ) : (
              <>
                <MapIcon className="w-4 h-4" />
                Create 4-Phase Roadmap
              </>
            )}
          </button>
        </div>
      </div>

      {milestones.length > 0 && (
        <div className="study-glass-card rounded-3xl p-6 sm:p-7 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Visual learning journey
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Progress smoothly from Beginner foundations to Advanced exam readiness
              </p>
            </div>
            <span className="font-mono tabular-nums text-sm font-bold text-indigo-700">
              {completedCount}/{milestones.length} phases · {completionPercent}%
            </span>
          </div>

          {/* Connected Animated Journey Track */}
          <div className="relative pt-1">
            <div className="hidden md:block absolute top-7 left-10 right-10 h-1 bg-slate-100 rounded-full overflow-hidden">
              <motion.div
                className="h-full study-gradient-bg rounded-full"
                initial={false}
                animate={{ width: `${completionPercent}%` }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 relative z-10">
              {milestones.slice(0, 4).map((m, idx) => {
                const isDone = m.status === 'completed';
                const isActive = m.status === 'in_progress';
                const stageEmoji = idx === 0 ? '🌱' : idx === 1 ? '🛠️' : idx === 2 ? '⚡' : '🏆';
                const levelLabel =
                  idx === 0
                    ? 'Beginner'
                    : idx === 1
                      ? 'Intermediate'
                      : idx === 2
                        ? 'Advanced'
                        : 'Exam Ready';
                return (
                  <motion.a
                    key={`journey-${m.id}`}
                    href={`#roadmap-phase-${m.id}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.06, duration: 0.3 }}
                    className={`rounded-xl border p-4 flex flex-col gap-2 transition-colors ${
                      isDone
                        ? 'border-emerald-200 bg-emerald-50/70'
                        : isActive
                          ? 'border-indigo-300 bg-indigo-50/70'
                          : 'border-slate-200 bg-white hover:border-indigo-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg shadow-sm ${
                          isDone
                            ? 'bg-emerald-500 text-white'
                            : isActive
                              ? 'study-gradient-bg text-white'
                              : 'bg-slate-100 text-slate-700'
                        }`}
                        aria-hidden="true"
                      >
                        {isDone ? '✓' : stageEmoji}
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          isDone
                            ? 'text-emerald-700'
                            : isActive
                              ? 'text-indigo-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {isDone ? 'Completed' : isActive ? 'In Progress' : 'Pending'}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-indigo-600">
                        Stage {m.phaseNumber} · {levelLabel}
                      </p>
                      <p className="text-xs font-bold text-slate-900 truncate mt-0.5">
                        {m.title}
                      </p>
                    </div>
                  </motion.a>
                );
              })}
            </div>
          </div>

          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <motion.div
              className="h-full study-gradient-bg"
              initial={false}
              animate={{ width: `${completionPercent}%` }}
              transition={{ duration: 0.35 }}
            />
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 flex items-center justify-center text-sm text-slate-500 gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
          Loading roadmap...
        </div>
      ) : milestones.length === 0 ? (
        <div className="study-glass-card rounded-3xl p-10 sm:p-12 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-100 to-indigo-100 text-indigo-600 flex items-center justify-center mx-auto shadow-xs">
            <MapIcon className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-bold text-slate-900">
              No learning roadmap yet
            </h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
              Create a personalized 4-phase study plan tailored to your {subject.name} goal, or upload a syllabus PDF to turn it directly into a roadmap.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={generating}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl study-gradient-bg text-white text-sm font-semibold study-btn-lift disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Building Roadmap...
                </>
              ) : (
                <>
                  <MapIcon className="w-4 h-4" />
                  Create 4-Phase Roadmap
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('documents')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:border-indigo-300 hover:text-indigo-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileUp className="w-4 h-4" />
              Upload Syllabus
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {milestones.map((m, idx) => {
            const isDone = m.status === 'completed';
            const firstTopic = m.focusTopics[0] || subject.topics[0];
            const isSpeaking = speakingId === m.id;
            return (
              <motion.article
                key={m.id}
                id={`roadmap-phase-${m.id}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                className={`study-glass-card study-card-hover rounded-3xl p-6 space-y-4 scroll-mt-24 ${
                  isDone ? 'border-emerald-200 bg-emerald-50/35' : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    <div
                      className={`shrink-0 w-11 h-11 rounded-xl flex items-center justify-center font-display font-bold text-sm tabular-nums ${
                        isDone
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'study-gradient-bg text-white'
                      }`}
                    >
                      P{m.phaseNumber}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500 tabular-nums">
                        {getSubjectById(m.subjectId).name} · {m.estimatedHours} hrs · Target {m.targetMastery}% ·{' '}
                        {getLanguageMeta(m.language).shortLabel}
                      </p>
                      <h3 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                        {m.title}
                      </h3>
                      <p className="text-sm text-slate-600 mt-1 leading-relaxed">{m.objective}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => void handleDelete(m.id)}
                    aria-label="Delete roadmap milestone"
                    className="text-slate-400 hover:text-rose-600 cursor-pointer p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 pt-2">
                  <div className="md:col-span-5">
                    <p className="text-xs font-semibold text-slate-500 mb-1.5">Focus topics</p>
                    <p className="text-sm font-medium text-indigo-700 leading-relaxed">
                      {m.focusTopics.join(' · ')}
                    </p>
                  </div>
                  <div className="md:col-span-7">
                    <p className="text-xs font-semibold text-slate-500 mb-1.5">Action checklist</p>
                    <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                      {m.tasks.map((task, tIdx) => (
                        <li key={tIdx}>{task}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleListenPhase(m)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {isSpeaking ? (
                        <>
                          <Square className="w-3.5 h-3.5 fill-current" />
                          Stop
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          Listen
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('visual', firstTopic)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Learn visually
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('tutor', firstTopic)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <MessageSquareText className="w-3.5 h-3.5" />
                      Ask assistant
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('quiz', firstTopic)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      Practice quiz
                    </button>
                  </div>

                  {isDone ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" />
                      Phase completed
                    </span>
                  ) : (
                    <div className="flex items-center gap-2">
                      {m.status === 'pending' && (
                        <button
                          type="button"
                          disabled={busyId === m.id}
                          onClick={() => void handleStatus(m, 'in_progress')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Clock className="w-3.5 h-3.5" />
                          Start phase
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => void handleStatus(m, 'completed')}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 study-btn-lift cursor-pointer whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Mark complete
                      </button>
                    </div>
                  )}
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
