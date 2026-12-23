import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BookmarkPlus,
  BookOpen,
  Check,
  FileText,
  FileUp,
  HelpCircle,
  History,
  Lightbulb,
  ListChecks,
  Loader2,
  Map as MapIcon,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  SUBJECTS,
  getLanguageMeta,
  getSubjectById,
  type AppLanguage,
  type DocumentAnalysisMode,
  type DocumentAnalysisResult,
} from '../shared/catalog';
import { analyzeDocument, synthesizeVoice, validateDocumentRecord } from '../lib/api';
import {
  deleteDocumentRecord,
  loadDocumentHistory,
  saveDocumentRecord,
  saveGeneratedContent,
  saveRoadmapMilestone,
  type DocumentRecordDoc,
  type StudentProfileDoc,
} from '../lib/firebase';
import type { NavSection } from './DashboardView';

interface DocumentsViewProps {
  profile: StudentProfileDoc;
  language: AppLanguage;
  onSelectSubject: (subjectId: string) => Promise<void>;
  onContentCreated: () => void;
  onNavigate: (section: NavSection, topic?: string) => void;
}

interface UploadedFileState {
  name: string;
  sizeBytes: number;
  mimeType: string;
  fileBase64?: string;
  textContent?: string;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const TEXT_EXTENSIONS = new Set(['txt', 'md', 'markdown', 'csv', 'json']);
const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp']);

const ACTION_MODES: Array<{
  id: DocumentAnalysisMode;
  labels: Record<AppLanguage, string>;
  desc: string;
  icon: typeof Sparkles;
}> = [
  {
    id: 'summary',
    labels: { en: 'Quick Summary', te: 'త్వరిత సారాంశం', hi: 'त्वरित सारांश', ta: 'சுருக்கமான பார்வை' },
    desc: 'Crisp recap & bullets',
    icon: Sparkles,
  },
  {
    id: 'notes',
    labels: { en: 'Study Notes', te: 'స్టడీ నోట్స్', hi: 'अध्ययन नोट्स', ta: 'படிப்புக் குறிப்புகள்' },
    desc: 'Exam-ready Markdown',
    icon: BookOpen,
  },
  {
    id: 'questions',
    labels: { en: 'Practice Q&A', te: 'ప్రాక్టీస్ ప్రశ్నలు', hi: 'अभ्यास प्रश्न', ta: 'பயிற்சி வினாக்கள்' },
    desc: 'MCQs + answer key',
    icon: ListChecks,
  },
  {
    id: 'explain',
    labels: { en: 'Explain Simply', te: 'సులభ వివరణ', hi: 'सरल व्याख्या', ta: 'எளிய விளக்கம்' },
    desc: 'Easy analogies & steps',
    icon: Lightbulb,
  },
  {
    id: 'roadmap',
    labels: { en: 'Create Roadmap', te: 'రోడ్‌మ్యాప్ సృష్టించు', hi: 'रोडमैप बनाएं', ta: 'வழிகாட்டி உருவாக்கு' },
    desc: '4-phase study path',
    icon: MapIcon,
  },
];

function inferMime(file: File): string {
  if (file.type) return file.type;
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'png') return 'image/png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'md' || ext === 'markdown') return 'text/markdown';
  if (ext === 'csv') return 'text/csv';
  if (ext === 'json') return 'application/json';
  return 'text/plain';
}

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentsView({
  profile,
  language,
  onSelectSubject,
  onContentCreated,
  onNavigate,
}: DocumentsViewProps) {
  const subject = getSubjectById(profile.selectedSubjectId);
  const [uploaded, setUploaded] = useState<UploadedFileState | null>(null);
  const [question, setQuestion] = useState('');
  const [dragging, setDragging] = useState(false);
  const [busyMode, setBusyMode] = useState<DocumentAnalysisMode | null>(null);
  const [result, setResult] = useState<DocumentAnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);
  const [savingRoadmap, setSavingRoadmap] = useState(false);
  const [roadmapSaved, setRoadmapSaved] = useState(false);

  const [speaking, setSpeaking] = useState(false);
  const [history, setHistory] = useState<DocumentRecordDoc[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingHistory(true);
    loadDocumentHistory(profile.uid)
      .then((rows) => {
        if (active) setHistory(rows);
      })
      .catch(() => {
        // Keep upload analyzer usable even if history list fails transiently.
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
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
    setSpeaking(false);
  };

  const handleFile = async (file: File | null | undefined) => {
    if (!file) return;
    setError(null);
    setResult(null);
    setNotesSaved(false);
    setRoadmapSaved(false);
    stopAudio();

    if (file.size > MAX_FILE_BYTES) {
      setError('File is larger than 5 MB. Please upload a smaller PDF, image, or text note.');
      return;
    }

    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const mimeType = inferMime(file);
    const isPdf = mimeType === 'application/pdf' || ext === 'pdf';
    const isImage = mimeType.startsWith('image/') || IMAGE_EXTENSIONS.has(ext);
    const isText = mimeType.startsWith('text/') || mimeType === 'application/json' || TEXT_EXTENSIONS.has(ext);

    if (!isPdf && !isImage && !isText) {
      setError('Unsupported file type. Please choose a PDF, PNG/JPG/WEBP image, or TXT/MD/CSV file.');
      return;
    }

    try {
      if (isText) {
        const textContent = (await file.text()).slice(0, 28000);
        if (!textContent.trim()) {
          setError('The uploaded text file appears to be empty.');
          return;
        }
        setUploaded({
          name: file.name,
          sizeBytes: file.size,
          mimeType,
          textContent,
        });
      } else {
        const fileBase64 = await readAsBase64(file);
        setUploaded({
          name: file.name,
          sizeBytes: file.size,
          mimeType,
          fileBase64,
        });
      }
    } catch {
      setError('Could not read the selected file. Please try again.');
    }
  };

  const handleAnalyze = async (mode: DocumentAnalysisMode) => {
    if (!uploaded || busyMode) return;
    stopAudio();
    setError(null);
    setNotesSaved(false);
    setRoadmapSaved(false);
    setBusyMode(mode);

    try {
      const response = await analyzeDocument({
        subjectId: profile.selectedSubjectId,
        fileName: uploaded.name,
        mimeType: uploaded.mimeType,
        fileBase64: uploaded.fileBase64,
        textContent: uploaded.textContent,
        mode,
        question: question.trim() || undefined,
        language,
      });
      setResult(response);

      // Validate metadata through backend and save the sanitized record to Firestore history.
      try {
        const { record } = await validateDocumentRecord({
          subjectId: subject.id,
          fileName: uploaded.name,
          mimeType: uploaded.mimeType,
          sizeBytes: uploaded.sizeBytes,
          mode: response.mode,
          title: response.title,
          output: response.output,
          language: response.language,
        });
        const savedDoc = await saveDocumentRecord(profile.uid, {
          subjectId: record.subjectId,
          subjectName: record.subjectName,
          fileName: record.fileName,
          mimeType: record.mimeType,
          sizeBytes: record.sizeBytes,
          mode: record.mode,
          title: record.title,
          output: record.output,
          language: record.language,
        });
        setHistory((prev) => [savedDoc, ...prev]);
      } catch {
        // Keep the live analysis result displayed even if cloud history fails transiently.
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not analyze this document. Please try again.',
      );
    } finally {
      setBusyMode(null);
    }
  };

  const handleDeleteHistory = async (id: string) => {
    try {
      await deleteDocumentRecord(profile.uid, id);
      setHistory((prev) => prev.filter((item) => item.id !== id));
    } catch {
      setError('Could not remove document history entry right now.');
    }
  };

  const handleListen = async () => {
    if (!result) return;
    if (speaking) {
      stopAudio();
      return;
    }
    setError(null);
    setSpeaking(true);
    try {
      const spokenText =
        result.mode === 'roadmap' && result.phases?.length
          ? `${result.output} ${result.phases
              .map((p) => `Phase ${p.phaseNumber}: ${p.title}. ${p.objective}`)
              .join(' ')}`
          : result.output;

      const { audioBase64, mimeType } = await synthesizeVoice({
        text: spokenText.slice(0, 1200),
        voice: 'Kore',
        language: result.language,
      });
      const audio = new Audio(`data:${mimeType};base64,${audioBase64}`);
      audioRef.current = audio;
      audio.onended = () => setSpeaking(false);
      audio.onerror = () => setSpeaking(false);
      await audio.play();
    } catch (err) {
      setSpeaking(false);
      setError(err instanceof Error ? err.message : 'Voice readout is unavailable right now.');
    }
  };

  const handleSaveNotes = async () => {
    if (!result || !uploaded || savingNotes || notesSaved) return;
    setSavingNotes(true);
    setError(null);
    try {
      const typeMap = {
        summary: 'summary',
        notes: 'notes',
        questions: 'question_paper',
        explain: 'explanation',
        roadmap: 'revision_sheet',
      } as const;

      await saveGeneratedContent(profile.uid, {
        subjectId: subject.id,
        subjectName: subject.name,
        contentType: typeMap[result.mode],
        topic: uploaded.name.slice(0, 120),
        title: result.title,
        difficulty: 'intermediate',
        language: result.language,
        body: result.output,
      });
      setNotesSaved(true);
      onContentCreated();
    } catch {
      setError('Could not save to Content Studio right now.');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleSaveRoadmap = async () => {
    if (!result?.phases?.length || savingRoadmap || roadmapSaved) return;
    setSavingRoadmap(true);
    setError(null);
    try {
      await Promise.all(
        result.phases.map((phase) =>
          saveRoadmapMilestone(profile.uid, {
            subjectId: profile.selectedSubjectId,
            phaseNumber: phase.phaseNumber,
            title: phase.title,
            objective: phase.objective,
            focusTopics: phase.focusTopics,
            tasks: phase.tasks,
            estimatedHours: phase.estimatedHours,
            targetMastery: phase.targetMastery,
            language: result.language,
          }),
        ),
      );
      setRoadmapSaved(true);
    } catch {
      setError('Could not save roadmap phases to your profile right now.');
    } finally {
      setSavingRoadmap(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="study-glass-card rounded-3xl overflow-hidden">
        <div className="study-hero-documents px-6 py-6 sm:px-8 sm:py-7 text-white relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-12 w-56 h-56 rounded-full bg-sky-300/20 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 left-10 w-44 h-44 rounded-full bg-violet-300/15 blur-2xl"
          />
          <div className="relative z-10">
            <p className="text-xs font-semibold text-indigo-100 mb-1">
              Upload Notes & Syllabus Analyzer
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <FileUp className="w-6 h-6 text-sky-200" />
              Document Upload & AI Studio
            </h1>
            <p className="text-sm text-indigo-50/95 mt-1 max-w-2xl leading-relaxed">
              Upload PDFs, syllabus files, note photos, or text notes to generate quick summaries, study notes, practice questions, a 4-phase roadmap, and voice readouts in{' '}
              {getLanguageMeta(language).nativeLabel} ({getLanguageMeta(language).label}).
            </p>
          </div>

          <select
            value={profile.selectedSubjectId}
            onChange={(e) => void onSelectSubject(e.target.value)}
            aria-label="Select subject for uploaded document"
            className="relative z-10 px-3.5 py-2.5 rounded-xl border border-white/30 bg-white/95 text-sm font-medium text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-300/60 cursor-pointer shrink-0"
          >
            {SUBJECTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="p-6 sm:p-8 space-y-6">

        {/* Upload Dropzone */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.txt,.md,.markdown,.csv,.json,.png,.jpg,.jpeg,.webp,application/pdf,text/plain,text/markdown,image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            void handleFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        {!uploaded ? (
          <motion.div
            role="button"
            tabIndex={0}
            animate={{ scale: dragging ? 1.01 : 1 }}
            whileHover={{ scale: 1.005 }}
            whileTap={{ scale: 0.995 }}
            transition={{ duration: 0.18 }}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`border-2 border-dashed rounded-2xl p-10 text-center transition-colors cursor-pointer ${
              dragging
                ? 'border-indigo-500 bg-indigo-50/75 shadow-sm shadow-indigo-500/15'
                : 'border-indigo-200/90 bg-indigo-50/25 hover:border-indigo-400 hover:bg-indigo-50/45'
            }`}
          >
            <motion.div
              animate={{ y: dragging ? -4 : 0 }}
              transition={{ duration: 0.18 }}
              className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mx-auto mb-3 shadow-xs"
            >
              <FileUp className="w-7 h-7" />
            </motion.div>
            <p className="text-sm font-bold text-slate-900">
              {dragging ? 'Drop your document to analyze' : 'Click to upload or drag and drop a document'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Supports PDF, PNG / JPG / WEBP note photos, TXT, Markdown, and CSV (max 5 MB)
            </p>
          </motion.div>
        ) : (
          <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/55 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-lg study-gradient-bg text-white flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">{uploaded.name}</p>
                <p className="text-xs text-slate-600 tabular-nums">
                  {formatBytes(uploaded.sizeBytes)} · Ready for AI analysis
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-indigo-300 cursor-pointer"
              >
                Replace
              </button>
              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  setUploaded(null);
                  setResult(null);
                  setError(null);
                }}
                aria-label="Remove uploaded file"
                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-white cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Optional Question Input */}
        <div className="space-y-1.5">
          <label htmlFor="doc-question" className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <HelpCircle className="w-3.5 h-3.5 text-indigo-600" />
            Optional question or focus area
          </label>
          <input
            id="doc-question"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={400}
            placeholder={
              language === 'te'
                ? 'ఉదా: ముఖ్య సూత్రాలను లేదా యూనిట్ 2 పై దృష్టి పెట్టండి...'
                : language === 'hi'
                  ? 'उदा: यूनिट 2 की परिभाषाओं या मुख्य सूत्रों पर ध्यान दें...'
                  : language === 'ta'
                    ? 'எ.கா: அலகு 2 வரையறைகள் அல்லது முக்கிய சூத்திரங்களில் கவனம் செலுத்து...'
                    : 'e.g. Focus on Unit 2 definitions or exam-important formulas...'
            }
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500"
          />
        </div>

        {/* One-Click Analysis Modes */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {ACTION_MODES.map((m) => {
            const isLoading = busyMode === m.id;
            const disabled = !uploaded || busyMode !== null;
            const ModeIcon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                disabled={disabled}
                onClick={() => void handleAnalyze(m.id)}
                className={`group p-3.5 rounded-2xl border text-left transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  m.id === 'roadmap'
                    ? 'border-indigo-200/90 bg-gradient-to-br from-indigo-50/90 to-sky-50/80 hover:border-indigo-300 hover:shadow-sm'
                    : 'border-slate-200/90 bg-white/90 hover:border-indigo-300 hover:bg-indigo-50/35 hover:shadow-sm'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span
                    className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors ${
                      m.id === 'roadmap'
                        ? 'study-gradient-bg text-white shadow-xs'
                        : 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100'
                    }`}
                  >
                    <ModeIcon className="w-4 h-4" />
                  </span>
                  {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600 shrink-0" />}
                </div>
                <span className="block text-xs font-bold text-slate-900">
                  {m.labels[language]}
                </span>
                <p className="text-[11px] text-slate-500 mt-0.5">{m.desc}</p>
              </button>
            );
          })}
        </div>

        <AnimatePresence initial={false}>
          {busyMode && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="rounded-xl border border-indigo-200/80 bg-indigo-50/75 p-4 space-y-2.5 overflow-hidden"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
                  <p className="text-xs font-semibold text-indigo-900 truncate">
                    Preparing{' '}
                    {ACTION_MODES.find((m) => m.id === busyMode)?.labels[language] ?? 'analysis'}{' '}
                    in {getLanguageMeta(language).nativeLabel}
                  </p>
                </div>
                <Loader2 className="w-4 h-4 text-indigo-600 animate-spin shrink-0" />
              </div>
              <div className="h-1.5 w-full rounded-full bg-indigo-200/60 overflow-hidden">
                <motion.div
                  className="h-full w-full study-gradient-bg origin-left"
                  initial={{ scaleX: 0.15, opacity: 0.85 }}
                  animate={{ scaleX: [0.2, 0.78, 0.45, 0.92], opacity: [0.85, 1, 0.9, 1] }}
                  transition={{ duration: 2.2, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {error && (
          <div role="alert" className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}
        </div>
      </div>

      {/* Analysis Result Panel */}
      {result && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="study-glass-card rounded-3xl p-6 sm:p-8 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold text-slate-900">{result.title}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {subject.name} · {getLanguageMeta(result.language).nativeLabel}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleListen()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl study-gradient-bg text-white text-xs font-semibold study-btn-lift cursor-pointer whitespace-nowrap"
              >
                {speaking ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    Stop Voice
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5" />
                    Listen (Voice)
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleSaveNotes()}
                disabled={savingNotes || notesSaved}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 disabled:opacity-65 cursor-pointer whitespace-nowrap transition-colors"
              >
                {notesSaved ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Saved
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    {savingNotes ? 'Saving...' : 'Save to Studio'}
                  </>
                )}
              </button>

              {result.phases && result.phases.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (roadmapSaved) {
                      onNavigate('roadmap');
                    } else {
                      void handleSaveRoadmap();
                    }
                  }}
                  disabled={savingRoadmap}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 study-btn-lift disabled:opacity-65 cursor-pointer whitespace-nowrap"
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  {roadmapSaved
                    ? 'Open Roadmap'
                    : savingRoadmap
                      ? 'Saving...'
                      : 'Save to Roadmap'}
                </button>
              )}
            </div>
          </div>

          {/* Markdown body or summary */}
          <div className="prose prose-sm max-w-none text-slate-700 leading-relaxed">
            <ReactMarkdown>{result.output}</ReactMarkdown>
          </div>

          {/* Document-derived 4-phase Roadmap Cards */}
          {result.phases && result.phases.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {result.phases.map((phase) => (
                <div
                  key={phase.phaseNumber}
                  className="p-5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-lg study-gradient-bg text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                      P{phase.phaseNumber}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 truncate">{phase.title}</h3>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {phase.estimatedHours} hrs · Target {phase.targetMastery}%
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{phase.objective}</p>
                  <p className="text-xs font-medium text-indigo-700">
                    {phase.focusTopics.join(' · ')}
                  </p>
                  <ul className="text-xs text-slate-700 list-disc pl-4 space-y-1">
                    {phase.tasks.map((task, idx) => (
                      <li key={idx}>{task}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      )}

      {/* Saved Document History */}
      <div className="study-glass-card rounded-3xl p-6 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
              <History className="w-5 h-5 text-indigo-600" />
              Document History
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {history.length} saved
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('content')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            Content Studio
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {loadingHistory ? (
          <div className="py-6 flex items-center justify-center text-xs text-slate-500 gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
            Loading document history...
          </div>
        ) : history.length === 0 ? (
          <div className="py-10 px-4 rounded-2xl border border-dashed border-indigo-200/80 bg-indigo-50/25 text-center space-y-2.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-100 to-sky-100 text-indigo-600 flex items-center justify-center mx-auto shadow-xs">
              <FileText className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-slate-900">No analyzed documents yet</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              Analyzed PDFs, note photos, and text files are saved here automatically for quick review and voice playback.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {history.map((item) => (
              <div
                key={item.id}
                className="py-3 px-2 -mx-2 rounded-xl hover:bg-indigo-50/40 transition-colors flex flex-wrap items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => {
                    stopAudio();
                    setNotesSaved(false);
                    setRoadmapSaved(false);
                    setResult({
                      title: item.title,
                      mode: item.mode,
                      language: item.language,
                      output: item.output,
                    });
                  }}
                  className="text-left min-w-0 flex-1 cursor-pointer hover:text-indigo-700 transition-colors"
                >
                  <p className="text-sm font-semibold text-slate-900 truncate">{item.title}</p>
                  <p className="text-xs text-slate-500 truncate tabular-nums">
                    {item.subjectName} · {item.fileName} · {formatBytes(item.sizeBytes)} ·{' '}
                    {getLanguageMeta(item.language).shortLabel}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteHistory(item.id)}
                  aria-label="Delete document record"
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
