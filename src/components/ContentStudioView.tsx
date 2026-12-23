import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { motion } from 'framer-motion';
import {
  Check,
  Copy,
  FileText,
  Loader2,
  Printer,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  SUBJECTS,
  getLanguageMeta,
  getSubjectById,
  type AppLanguage,
  type ContentType,
  type DifficultyLevel,
} from '../shared/catalog';
import { CONTENT_TYPE_LABELS } from '../shared/i18n';
import { generateStudyContent, synthesizeVoice } from '../lib/api';
import {
  deleteGeneratedContent,
  loadGeneratedContent,
  saveGeneratedContent,
  type GeneratedContentDoc,
  type StudentProfileDoc,
} from '../lib/firebase';

interface ContentStudioViewProps {
  profile: StudentProfileDoc;
  language: AppLanguage;
  onSelectSubject: (subjectId: string) => Promise<void>;
  onContentCreated?: () => void;
}

const FORMATS: ContentType[] = [
  'notes',
  'summary',
  'question_paper',
  'explanation',
  'revision_sheet',
];

export function ContentStudioView({
  profile,
  language,
  onSelectSubject,
  onContentCreated,
}: ContentStudioViewProps) {
  const subject = getSubjectById(profile.selectedSubjectId);
  const [contentType, setContentType] = useState<ContentType>('notes');
  const [topic, setTopic] = useState(subject.topics[0] || '');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('intermediate');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<GeneratedContentDoc[]>([]);
  const [activeDoc, setActiveDoc] = useState<GeneratedContentDoc | null>(null);
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setTopic(subject.topics[0] || '');
  }, [subject.id]);

  useEffect(() => {
    let active = true;
    loadGeneratedContent(profile.uid)
      .then((rows) => {
        if (!active) return;
        setItems(rows);
        if (!activeDoc && rows.length > 0) setActiveDoc(rows[0]);
      })
      .catch(() => {
        if (active) setError('Could not load saved study materials.');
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
    try {
      const result = await generateStudyContent({
        subjectId: profile.selectedSubjectId,
        topic: cleanTopic,
        contentType,
        difficulty,
        language,
      });

      const saved = await saveGeneratedContent(profile.uid, result);
      setItems((prev) => [saved, ...prev]);
      setActiveDoc(saved);
      onContentCreated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate study content.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!activeDoc) return;
    try {
      await navigator.clipboard.writeText(activeDoc.body);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Could not copy text to clipboard.');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleSpeak = async () => {
    if (!activeDoc) return;
    if (speaking) {
      audioRef.current?.pause();
      audioRef.current = null;
      setSpeaking(false);
      return;
    }

    setSpeaking(true);
    setError(null);
    try {
      const { audioBase64, mimeType } = await synthesizeVoice({
        text: activeDoc.body.slice(0, 1100),
        language: activeDoc.language,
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

  const handleDelete = async (id: string) => {
    try {
      await deleteGeneratedContent(profile.uid, id);
      const next = items.filter((i) => i.id !== id);
      setItems(next);
      if (activeDoc?.id === id) setActiveDoc(next[0] ?? null);
    } catch {
      setError('Could not delete document.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white/90 backdrop-blur-md border border-pink-100/90 shadow-sm shadow-fuchsia-950/5 rounded-2xl overflow-hidden print:hidden">
        <div className="study-hero-content px-6 py-6 sm:px-8 sm:py-7 text-white relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-12 w-48 h-48 rounded-full bg-pink-200/20 blur-2xl"
          />
          <p className="relative z-10 text-xs font-semibold text-pink-100 mb-1">
            Notes, Question Papers & Revision Sheets
          </p>
          <h1 className="relative z-10 font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Generative AI Content Studio
          </h1>
          <p className="relative z-10 text-sm text-pink-50/95 mt-1.5">
            Create tailored notes, quick summaries, model question papers, explanations, and revision sheets in{' '}
            {getLanguageMeta(language).nativeLabel} ({getLanguageMeta(language).label}).
          </p>
        </div>

        <div className="p-6 sm:p-8">
        <form onSubmit={handleGenerate} className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {FORMATS.map((fmt) => {
              const active = contentType === fmt;
              return (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setContentType(fmt)}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-r from-pink-700 to-violet-700 text-white border-transparent shadow-sm'
                      : 'bg-pink-50/40 border-pink-100 text-slate-700 hover:border-pink-300'
                  }`}
                >
                  {CONTENT_TYPE_LABELS[fmt][language]}
                </button>
              );
            })}
          </div>

          <p className="text-xs text-slate-500">{CONTENT_TYPE_LABELS[contentType].desc}</p>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <select
              value={profile.selectedSubjectId}
              onChange={(e) => void onSelectSubject(e.target.value)}
              aria-label="Content subject"
              className="md:col-span-3 px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-800"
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
              placeholder="Topic (e.g., Normalization in DBMS, Newton's Laws)"
              className="md:col-span-5 px-4 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/25"
            />

            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
              aria-label="Content level"
              className="md:col-span-2 px-3 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-800 capitalize"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>

            <button
              type="submit"
              disabled={generating}
              className="md:col-span-2 px-4 py-2.5 rounded-lg bg-gradient-to-r from-pink-700 to-violet-700 study-btn-lift text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Generate'}
            </button>
          </div>
        </form>

        {error && (
          <div role="alert" className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {error}
          </div>
        )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Saved Library Sidebar */}
        <aside className="lg:col-span-4 bg-white/90 backdrop-blur-md border border-indigo-100/80 shadow-sm shadow-indigo-950/5 rounded-2xl p-5 space-y-3 print:hidden">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900">Your library</h2>
            <span className="text-xs text-slate-500 tabular-nums">{items.length}</span>
          </div>

          {items.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Generated study notes, question papers, and revision sheets will appear here.
            </p>
          ) : (
            <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
              {items.map((item) => {
                const selected = activeDoc?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={`p-3.5 rounded-xl border transition-colors ${
                      selected
                        ? 'border-indigo-500 bg-indigo-50/60'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveDoc(item)}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <p className="text-[11px] text-slate-500 truncate">
                          {CONTENT_TYPE_LABELS[item.contentType].en} ·{' '}
                          {getLanguageMeta(item.language).shortLabel}
                        </p>
                        <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                          {item.title}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(item.id)}
                        aria-label="Delete material"
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        {/* Active Generated Document Viewer */}
        <div className="lg:col-span-8 bg-white/90 backdrop-blur-md border border-indigo-100/80 shadow-sm shadow-indigo-950/5 rounded-2xl p-6 sm:p-8 min-h-[420px]">
          {!activeDoc ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16 text-slate-500 gap-2">
              <FileText className="w-8 h-8 text-indigo-300" />
              <p className="text-sm font-semibold text-slate-800">No document selected</p>
              <p className="text-xs max-w-sm">
                Generate notes, a summary, a model question paper, or a revision sheet above.
              </p>
            </div>
          ) : (
            <motion.article
              key={activeDoc.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-xs text-indigo-600 font-semibold">
                    {activeDoc.subjectName} · {CONTENT_TYPE_LABELS[activeDoc.contentType][activeDoc.language]} ·{' '}
                    <span className="capitalize">{activeDoc.difficulty}</span>
                  </p>
                  <h2 className="font-display text-2xl font-bold text-slate-900 mt-1">
                    {activeDoc.title}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  <button
                    type="button"
                    onClick={() => void handleSpeak()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 cursor-pointer whitespace-nowrap"
                  >
                    {speaking ? <Square className="w-3 h-3 fill-current" /> : <Volume2 className="w-3.5 h-3.5" />}
                    {speaking ? 'Stop' : 'Listen'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print / PDF
                  </button>
                </div>
              </div>

              <div className="prose prose-sm prose-slate max-w-none [&_h1]:font-display [&_h1]:text-xl [&_h2]:font-display [&_h2]:text-lg [&_h2]:mt-6 [&_h3]:text-base [&_h3]:font-bold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_code]:font-mono [&_code]:text-xs [&_code]:bg-indigo-50 [&_code]:text-indigo-800 [&_code]:px-1 [&_code]:py-0.5 [&_code]:rounded [&_pre]:bg-slate-900 [&_pre]:text-slate-100 [&_pre]:p-4 [&_pre]:rounded-xl [&_pre]:overflow-x-auto leading-relaxed">
                <ReactMarkdown>{activeDoc.body}</ReactMarkdown>
              </div>
            </motion.article>
          )}
        </div>
      </div>
    </div>
  );
}
