import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lightbulb,
  Loader2,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  SUBJECTS,
  getLanguageMeta,
  getSubjectById,
  type AppLanguage,
  type GeneratedVisualLesson,
} from '../shared/catalog';
import { generateVisualLesson, synthesizeVoice } from '../lib/api';
import {
  deleteVisualLesson,
  loadVisualLessons,
  saveVisualLesson,
  type StudentProfileDoc,
  type VisualLessonDoc,
} from '../lib/firebase';

interface VisualLearningViewProps {
  profile: StudentProfileDoc;
  language: AppLanguage;
  initialTopic?: string;
  onSelectSubject: (subjectId: string) => Promise<void>;
}

export function VisualLearningView({
  profile,
  language,
  initialTopic,
  onSelectSubject,
}: VisualLearningViewProps) {
  const subject = getSubjectById(profile.selectedSubjectId);
  const [topic, setTopic] = useState(initialTopic || subject.topics[0] || '');
  const [generating, setGenerating] = useState(false);
  const [loadingSaved, setLoadingSaved] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeLesson, setActiveLesson] = useState<GeneratedVisualLesson | null>(null);
  const [selectedNodeIdx, setSelectedNodeIdx] = useState(0);
  const [showCheckAnswer, setShowCheckAnswer] = useState(false);
  const [savedLessons, setSavedLessons] = useState<VisualLessonDoc[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setTopic(initialTopic || subject.topics[0] || '');
  }, [subject.id, initialTopic]);

  useEffect(() => {
    let active = true;
    setLoadingSaved(true);
    loadVisualLessons(profile.uid)
      .then((rows) => {
        if (!active) return;
        setSavedLessons(rows);
        if (!activeLesson && rows.length > 0) {
          setActiveLesson(rows[0]);
          setSelectedNodeIdx(0);
        }
      })
      .catch(() => {
        if (active) setError('Could not load saved visual lessons.');
      })
      .finally(() => {
        if (active) setLoadingSaved(false);
      });
    return () => {
      active = false;
    };
  }, [profile.uid]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTopic = topic.trim();
    if (!cleanTopic || generating) return;

    setError(null);
    setGenerating(true);
    setShowCheckAnswer(false);
    try {
      const lesson = await generateVisualLesson({
        subjectId: profile.selectedSubjectId,
        topic: cleanTopic,
        language,
      });

      setActiveLesson(lesson);
      setSelectedNodeIdx(0);

      try {
        const saved = await saveVisualLesson(profile.uid, {
          subjectId: lesson.subjectId,
          topic: lesson.topic,
          title: lesson.title,
          language: lesson.language,
          simpleExplanation: lesson.simpleExplanation,
          analogy: lesson.analogy,
          keyFormulaOrRule: lesson.keyFormulaOrRule,
          workedExample: lesson.workedExample,
          nodes: lesson.nodes,
        });
        setSavedLessons((prev) => [saved, ...prev]);
      } catch {
        // Keep the generated lesson visible even if cloud saving fails transiently.
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create visual lesson.');
    } finally {
      setGenerating(false);
    }
  };

  const handleReadAloud = async () => {
    if (!activeLesson) return;
    if (speaking) {
      audioRef.current?.pause();
      audioRef.current = null;
      setSpeaking(false);
      return;
    }

    setSpeaking(true);
    setError(null);
    try {
      const text = `${activeLesson.title}. ${activeLesson.simpleExplanation} Analogy: ${activeLesson.analogy}`;
      const { audioBase64, mimeType } = await synthesizeVoice({
        text,
        language: activeLesson.language,
        voice: 'Kore',
      });
      const audio = new Audio(`data:${mimeType};base64,${audioBase64}`);
      audioRef.current = audio;
      audio.onended = () => setSpeaking(false);
      audio.onerror = () => setSpeaking(false);
      await audio.play();
    } catch (err) {
      setSpeaking(false);
      setError(err instanceof Error ? err.message : 'Voice playback unavailable.');
    }
  };

  const handleDeleteSaved = async (id: string) => {
    try {
      await deleteVisualLesson(profile.uid, id);
      setSavedLessons((prev) => prev.filter((l) => l.id !== id));
    } catch {
      setError('Could not remove saved visual lesson.');
    }
  };

  const selectedNode = activeLesson?.nodes[selectedNodeIdx] ?? activeLesson?.nodes[0];

  return (
    <div className="space-y-6">
      <div className="study-glass-card rounded-3xl overflow-hidden">
        <div className="study-hero-visual px-6 py-6 sm:px-8 sm:py-7 text-white relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-12 w-56 h-56 rounded-full bg-sky-300/25 blur-3xl"
          />
          <p className="relative z-10 text-xs font-semibold text-sky-200 mb-1">
            Interactive Diagram Studio
          </p>
          <h1 className="relative z-10 font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Visual AI Learning Lab
          </h1>
          <p className="relative z-10 text-sm text-sky-50/95 mt-1.5 max-w-2xl leading-relaxed">
            Turn difficult concepts into interactive step-by-step flow diagrams, clear analogies, and worked examples in{' '}
            {getLanguageMeta(language).nativeLabel} ({getLanguageMeta(language).label}).
          </p>
        </div>

        <div className="p-6 sm:p-8">
        <form onSubmit={handleGenerate} className="flex flex-col md:flex-row gap-3">
          <select
            value={profile.selectedSubjectId}
            onChange={(e) => void onSelectSubject(e.target.value)}
            aria-label="Visual lesson subject"
            className="md:w-48 px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-800"
          >
            {SUBJECTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            maxLength={140}
            required
            placeholder="Concept to visualize (e.g., Photosynthesis, Binary Search, Chain Rule)"
            className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-cyan-500/25 focus:border-cyan-600"
          />

          <button
            type="submit"
            disabled={generating}
            className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-teal-700 to-sky-600 study-btn-lift text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Building Diagram...
              </>
            ) : (
              'Generate Visual Lesson'
            )}
          </button>
        </form>

        <div className="mt-4 flex flex-wrap gap-2">
          {subject.topics.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setTopic(preset)}
              className="px-3 py-1 rounded-md border border-slate-200 bg-slate-50 hover:border-indigo-300 text-xs font-medium text-slate-600 cursor-pointer whitespace-nowrap"
            >
              {preset}
            </button>
          ))}
        </div>

        {error && (
          <div role="alert" className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {error}
          </div>
        )}
        </div>
      </div>

      {activeLesson ? (
        <motion.div
          key={activeLesson.title}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          {/* Interactive Flow Diagram Stage */}
          <div className="study-glass-card rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-indigo-600">
                  {getSubjectById(activeLesson.subjectId).name} ·{' '}
                  {getLanguageMeta(activeLesson.language).nativeLabel}
                </p>
                <h2 className="font-display text-2xl font-bold text-slate-900 mt-1">
                  {activeLesson.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => void handleReadAloud()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-indigo-700 hover:bg-indigo-50 cursor-pointer whitespace-nowrap"
              >
                {speaking ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    Stop audio
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" />
                    Read aloud
                  </>
                )}
              </button>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed max-w-3xl">
              {activeLesson.simpleExplanation}
            </p>

            {/* Interactive Connected Concept Diagram */}
            <div className="rounded-xl bg-gradient-to-br from-[#0f1535] via-[#151d48] to-[#241654] p-5 sm:p-6 text-white space-y-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-blue-200">
                  Interactive concept map — select any step to inspect
                </p>
                <span className="text-xs font-mono tabular-nums text-indigo-200">
                  Step {selectedNodeIdx + 1} / {activeLesson.nodes.length}
                </span>
              </div>

              <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5 overflow-x-auto pb-1">
                {activeLesson.nodes.map((node, idx) => {
                  const isActive = idx === selectedNodeIdx;
                  return (
                    <div key={node.id} className="flex items-center gap-2.5 shrink-0 flex-1 min-w-[140px]">
                      <button
                        type="button"
                        onClick={() => setSelectedNodeIdx(idx)}
                        className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                          isActive
                            ? 'bg-white text-slate-900 border-white shadow-lg'
                            : 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                        }`}
                      >
                        <p className={`text-[11px] font-mono tabular-nums ${isActive ? 'text-indigo-600 font-semibold' : 'text-blue-200'}`}>
                          0{node.step}
                        </p>
                        <p className="text-xs font-bold mt-1 line-clamp-2">{node.shortLabel}</p>
                      </button>
                      {idx < activeLesson.nodes.length - 1 && (
                        <ArrowRight className="w-4 h-4 text-blue-300 shrink-0 hidden md:block" />
                      )}
                    </div>
                  );
                })}
              </div>

              {selectedNode && (
                <motion.div
                  key={selectedNode.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white/10 border border-white/20 rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-4"
                >
                  <div className="md:col-span-7 space-y-1.5">
                    <h3 className="font-display text-base font-bold text-white">
                      {selectedNode.step}. {selectedNode.title}
                    </h3>
                    <p className="text-sm text-indigo-100 leading-relaxed">
                      {selectedNode.description}
                    </p>
                  </div>
                  <div className="md:col-span-5 bg-slate-950/35 rounded-lg p-3.5 border border-white/10">
                    <p className="text-[11px] font-semibold text-blue-200 mb-1">Mini example</p>
                    <p className="text-xs text-white/95 leading-relaxed">{selectedNode.example}</p>
                  </div>
                </motion.div>
              )}
            </div>

            {/* Key Rule + Analogy + Worked Example */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="bg-indigo-50/65 border border-indigo-100 rounded-xl p-5 space-y-2">
                <div className="flex items-center gap-2 text-indigo-700">
                  <Lightbulb className="w-4 h-4" />
                  <h3 className="text-sm font-bold">Real-world analogy</h3>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{activeLesson.analogy}</p>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2">
                <h3 className="text-sm font-bold text-slate-900">Key rule or formula</h3>
                <p className="text-sm font-mono text-indigo-800 leading-relaxed break-words">
                  {activeLesson.keyFormulaOrRule || 'See the step-by-step concept flow above.'}
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2">
                <h3 className="text-sm font-bold text-slate-900">Worked example</h3>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {activeLesson.workedExample}
                </p>
              </div>
            </div>

            {activeLesson.checkQuestion && (
              <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-indigo-600 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Quick self-check
                  </p>
                  <p className="text-sm font-medium text-slate-900">{activeLesson.checkQuestion}</p>
                  {showCheckAnswer && activeLesson.checkAnswer && (
                    <p className="text-sm text-emerald-700 pt-1">{activeLesson.checkAnswer}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setShowCheckAnswer((v) => !v)}
                  className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  {showCheckAnswer ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  {showCheckAnswer ? 'Hide answer' : 'Reveal answer'}
                </button>
              </div>
            )}
          </div>
        </motion.div>
      ) : (
        !loadingSaved && (
          <div className="study-glass-card rounded-3xl p-10 sm:p-12 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-50 to-indigo-50 border border-sky-100 text-sky-600 flex items-center justify-center mx-auto">
              <Eye className="w-7 h-7" />
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              No visual lessons generated yet
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
              Enter any tricky topic above to build an interactive concept diagram with analogies, worked examples, and voice narration.
            </p>
          </div>
        )
      )}

      {/* Saved Visual Library */}
      {savedLessons.length > 0 && (
        <section className="study-glass-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Saved visual lessons
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">{savedLessons.length} saved</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedLessons.map((lesson) => (
              <div
                key={lesson.id}
                className="border border-indigo-100 bg-white/90 rounded-2xl p-4 flex flex-col justify-between gap-3 study-card-hover"
              >
                <div>
                  <p className="text-[11px] text-slate-500">
                    {getSubjectById(lesson.subjectId).name} ·{' '}
                    {getLanguageMeta(lesson.language).shortLabel} · {lesson.nodes.length} steps
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveLesson(lesson);
                      setSelectedNodeIdx(0);
                      setShowCheckAnswer(false);
                    }}
                    className="text-left text-sm font-bold text-slate-900 hover:text-indigo-700 mt-1 cursor-pointer"
                  >
                    {lesson.title}
                  </button>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveLesson(lesson);
                      setSelectedNodeIdx(0);
                    }}
                    className="font-semibold text-indigo-600 cursor-pointer"
                  >
                    Open diagram
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteSaved(lesson.id)}
                    aria-label="Delete saved visual lesson"
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
