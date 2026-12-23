import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen,
  Check,
  GraduationCap,
  Pencil,
  PencilLine,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  BTECH_BRANCHES,
  BTECH_SEMESTERS,
  SUBJECTS,
  getBtechSubjects,
  getSyllabusStorageKey,
  type BtechBranch,
  type BtechClassPreference,
  type BtechSemesterMeta,
  type BtechSubject,
  type CustomBtechSyllabusMap,
} from '../shared/catalog';
import type { NavSection } from './DashboardView';

const CUSTOM_SYLLABUS_KEY = 'studyai_custom_btech_syllabus_v1';

interface BtechClassBrowserProps {
  value: BtechClassPreference;
  onChange: (next: BtechClassPreference) => void;
  onLaunchSubject: (section: NavSection, subject: BtechSubject) => void;
  compact?: boolean;
}

const YEAR_OPTIONS: ReadonlyArray<{ year: 1 | 2 | 3 | 4; label: string }> = [
  { year: 1, label: '1st Year' },
  { year: 2, label: '2nd Year' },
  { year: 3, label: '3rd Year' },
  { year: 4, label: 'Final Year' },
];

function loadCustomSyllabus(): CustomBtechSyllabusMap {
  try {
    const raw = window.localStorage.getItem(CUSTOM_SYLLABUS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as CustomBtechSyllabusMap) : {};
  } catch {
    return {};
  }
}

export function BtechClassBrowser({
  value,
  onChange,
  onLaunchSubject,
  compact = false,
}: BtechClassBrowserProps) {
  const [customMap, setCustomMap] = useState<CustomBtechSyllabusMap>({});
  const [editing, setEditing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newCredits, setNewCredits] = useState(3);
  const [newMappedSubject, setNewMappedSubject] = useState('computer-science');
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<{
    name: string;
    code: string;
    credits: number;
    mappedSubjectId: string;
  } | null>(null);

  useEffect(() => {
    setCustomMap(loadCustomSyllabus());
  }, []);

  const persistCustomMap = (next: CustomBtechSyllabusMap) => {
    setCustomMap(next);
    try {
      window.localStorage.setItem(CUSTOM_SYLLABUS_KEY, JSON.stringify(next));
    } catch {
      // Non-fatal if storage is full or disabled.
    }
  };

  const branch =
    BTECH_BRANCHES.find((b) => b.id === value.branchId) ?? BTECH_BRANCHES[0];
  const semestersForYear = BTECH_SEMESTERS.filter((s) => s.year === value.year);
  const currentSemesterMeta =
    BTECH_SEMESTERS.find((s) => s.semester === value.semester) ?? semestersForYear[0];
  const syllabusKey = getSyllabusStorageKey(branch.id, currentSemesterMeta.semester);
  const isCustomized = Array.isArray(customMap[syllabusKey]);
  const subjects = useMemo(
    () => getBtechSubjects(branch.id, currentSemesterMeta.semester, customMap),
    [branch.id, currentSemesterMeta.semester, customMap],
  );

  const filteredSubjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return subjects;
    return subjects.filter(
      (s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q),
    );
  }, [subjects, searchQuery]);

  const handleYearChange = (year: 1 | 2 | 3 | 4) => {
    setEditingIdx(null);
    setEditDraft(null);
    const firstSem = BTECH_SEMESTERS.find((s) => s.year === year)?.semester ?? 1;
    onChange({ ...value, year, semester: firstSem });
  };

  const handleSemesterChange = (semester: BtechSemesterMeta['semester']) => {
    setEditingIdx(null);
    setEditDraft(null);
    const meta = BTECH_SEMESTERS.find((s) => s.semester === semester);
    onChange({ ...value, year: meta?.year ?? value.year, semester });
  };

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newName.trim();
    if (!cleanName) return;
    const cleanCode =
      newCode.trim().toUpperCase() ||
      `${branch.code.replace(/[^A-Z]/g, '').slice(0, 2) || 'GE'}${currentSemesterMeta.semester}0${subjects.length + 1}`;
    const entry: BtechSubject = {
      code: cleanCode,
      name: cleanName,
      credits: Math.max(1, Math.min(12, Number(newCredits) || 3)),
      mappedSubjectId: newMappedSubject,
      isCustom: true,
    };
    persistCustomMap({
      ...customMap,
      [syllabusKey]: [...subjects, entry],
    });
    setNewName('');
    setNewCode('');
  };

  const handleRemoveSubject = (code: string, name: string) => {
    setEditingIdx(null);
    setEditDraft(null);
    const updated = subjects.filter((s) => !(s.code === code && s.name === name));
    persistCustomMap({
      ...customMap,
      [syllabusKey]: updated,
    });
  };

  const startEditSubject = (subject: BtechSubject, idx: number) => {
    setEditingIdx(idx);
    setEditDraft({
      name: subject.name,
      code: subject.code,
      credits: subject.credits,
      mappedSubjectId: subject.mappedSubjectId,
    });
  };

  const cancelEditSubject = () => {
    setEditingIdx(null);
    setEditDraft(null);
  };

  const saveEditSubject = (e: React.FormEvent, idx: number) => {
    e.preventDefault();
    if (!editDraft) return;
    const cleanName = editDraft.name.trim();
    if (!cleanName) return;
    const fallbackCode =
      subjects[idx]?.code ||
      `${branch.code.replace(/[^A-Z]/g, '').slice(0, 2) || 'GE'}${currentSemesterMeta.semester}0${idx + 1}`;
    const updated = subjects.map((item, i) =>
      i === idx
        ? {
            ...item,
            name: cleanName,
            code: editDraft.code.trim().toUpperCase() || fallbackCode,
            credits: Math.max(1, Math.min(12, Number(editDraft.credits) || 3)),
            mappedSubjectId: editDraft.mappedSubjectId,
            isCustom: true,
          }
        : item,
    );
    persistCustomMap({
      ...customMap,
      [syllabusKey]: updated,
    });
    setEditingIdx(null);
    setEditDraft(null);
  };

  const handleResetSemester = () => {
    setEditingIdx(null);
    setEditDraft(null);
    const next = { ...customMap };
    delete next[syllabusKey];
    persistCustomMap(next);
  };

  return (
    <section className="bg-white/90 backdrop-blur-md border border-teal-100/90 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm shadow-sky-950/5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-teal-600 text-white flex items-center justify-center shadow-sm shadow-teal-600/20 shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 leading-tight">
                B.Tech Academic Curriculum
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                {branch.code} · {currentSemesterMeta.yearLabel} · {currentSemesterMeta.semesterLabel}
                {' · '}Configurable to match your university syllabus
              </p>
            </div>
          </div>
        </div>

        {/* Branch Select + Customize Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={value.branchId}
            onChange={(e) => {
              const nextBranch = e.target.value as BtechBranch['id'];
              const meta = BTECH_BRANCHES.find((b) => b.id === nextBranch);
              if (meta) setNewMappedSubject(meta.mappedSubjectId);
              setEditingIdx(null);
              setEditDraft(null);
              onChange({ ...value, branchId: nextBranch });
            }}
            aria-label="Select B.Tech branch"
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 cursor-pointer max-w-full"
          >
            {BTECH_BRANCHES.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} — {b.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setEditing((prev) => {
                if (prev) {
                  setEditingIdx(null);
                  setEditDraft(null);
                }
                return !prev;
              });
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              editing
                ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-700'
            }`}
          >
            {editing ? <X className="w-3.5 h-3.5" /> : <PencilLine className="w-3.5 h-3.5" />}
            {editing ? 'Done' : 'Customize Syllabus'}
          </button>
        </div>
      </div>

      {/* Year & Semester Segmented Selectors + Search */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-1">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-wrap">
          <div className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-slate-100">
            {YEAR_OPTIONS.map((opt) => (
              <button
                key={opt.year}
                type="button"
                onClick={() => handleYearChange(opt.year)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  value.year === opt.year
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-teal-50/80 border border-teal-100">
            {semestersForYear.map((sem) => (
              <button
                key={sem.semester}
                type="button"
                onClick={() => handleSemesterChange(sem.semester)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  value.semester === sem.semester
                    ? 'bg-gradient-to-r from-blue-700 to-teal-600 text-white shadow-sm'
                    : 'text-teal-800 hover:bg-white/80'
                }`}
              >
                {sem.semesterLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full sm:w-56">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter subjects or codes..."
            className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/25"
          />
        </div>
      </div>

      {/* Inline Configurable Syllabus Editor */}
      <AnimatePresence initial={false}>
        {editing && (
          <motion.form
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            onSubmit={handleAddSubject}
            className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-800">
                Customize subjects for {branch.code} · {currentSemesterMeta.semesterLabel}
              </p>
              {isCustomized && (
                <button
                  type="button"
                  onClick={handleResetSemester}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-indigo-700 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset defaults
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
                maxLength={80}
                placeholder="Subject name (e.g., Operating Systems)"
                className="sm:col-span-5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-900"
              />
              <input
                type="text"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                maxLength={12}
                placeholder="Code (opt.)"
                className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-900"
              />
              <input
                type="number"
                min={1}
                max={12}
                value={newCredits}
                onChange={(e) => setNewCredits(Number(e.target.value))}
                aria-label="Credits"
                className="sm:col-span-1 px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 tabular-nums"
              />
              <select
                value={newMappedSubject}
                onChange={(e) => setNewMappedSubject(e.target.value)}
                aria-label="Study category"
                className="sm:col-span-2 px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-800"
              >
                {SUBJECTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shortName}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg study-gradient-bg text-white text-xs font-semibold hover:opacity-95 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Changes are saved locally in your browser so your curriculum matches your university syllabus.
            </p>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Separated Semester Subjects List */}
      <div
        className={`divide-y divide-slate-100 border-t border-slate-100 ${
          compact ? 'max-h-[340px] overflow-y-auto pr-1' : ''
        }`}
      >
        {filteredSubjects.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No subjects match your filter. Click Customize Syllabus to add one.
          </div>
        ) : (
          filteredSubjects.map((subj) => {
            const sourceIdx = subjects.findIndex(
              (item) => item.code === subj.code && item.name === subj.name,
            );
            const isRowEditing = editing && sourceIdx !== -1 && editingIdx === sourceIdx && editDraft !== null;
            return (
              <div
                key={`${branch.id}-${value.semester}-${subj.code}-${subj.name}-${sourceIdx}`}
                className="py-3.5"
              >
                {isRowEditing ? (
                  <form
                    onSubmit={(e) => saveEditSubject(e, sourceIdx)}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-indigo-50/50 border border-indigo-200/80 rounded-xl p-3"
                  >
                    <input
                      type="text"
                      value={editDraft.name}
                      onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                      required
                      maxLength={80}
                      aria-label="Edit subject name"
                      className="sm:col-span-5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                    />
                    <input
                      type="text"
                      value={editDraft.code}
                      onChange={(e) => setEditDraft({ ...editDraft, code: e.target.value })}
                      maxLength={12}
                      aria-label="Edit subject code"
                      className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                    />
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={editDraft.credits}
                      onChange={(e) => setEditDraft({ ...editDraft, credits: Number(e.target.value) })}
                      aria-label="Edit credits"
                      className="sm:col-span-1 px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                    />
                    <select
                      value={editDraft.mappedSubjectId}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, mappedSubjectId: e.target.value })
                      }
                      aria-label="Edit study category"
                      className="sm:col-span-2 px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                    >
                      {SUBJECTS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.shortName}
                        </option>
                      ))}
                    </select>
                    <div className="sm:col-span-2 flex items-center justify-end gap-1.5">
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg study-gradient-bg text-white text-xs font-semibold hover:opacity-95 cursor-pointer whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={cancelEditSubject}
                        aria-label="Cancel edit"
                        className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <BookOpen className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {subj.name}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {subj.code} · {subj.credits} credits · {branch.code}
                          {subj.isCustom ? ' · Custom' : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs font-semibold shrink-0 pl-11 sm:pl-0">
                      <button
                        type="button"
                        onClick={() => onLaunchSubject('flashcards', subj)}
                        className="text-slate-600 hover:text-indigo-600 cursor-pointer whitespace-nowrap"
                      >
                        Cards
                      </button>
                      <button
                        type="button"
                        onClick={() => onLaunchSubject('visual', subj)}
                        className="text-slate-600 hover:text-indigo-600 cursor-pointer whitespace-nowrap"
                      >
                        Visual
                      </button>
                      <button
                        type="button"
                        onClick={() => onLaunchSubject('content', subj)}
                        className="text-slate-600 hover:text-indigo-600 cursor-pointer whitespace-nowrap"
                      >
                        Notes
                      </button>
                      <button
                        type="button"
                        onClick={() => onLaunchSubject('tutor', subj)}
                        className="text-slate-600 hover:text-indigo-600 cursor-pointer whitespace-nowrap"
                      >
                        Ask AI
                      </button>
                      <button
                        type="button"
                        onClick={() => onLaunchSubject('quiz', subj)}
                        className="text-indigo-600 hover:text-violet-700 cursor-pointer whitespace-nowrap"
                      >
                        Quiz
                      </button>
                      {editing && sourceIdx !== -1 && (
                        <>
                          <button
                            type="button"
                            onClick={() => startEditSubject(subj, sourceIdx)}
                            aria-label={`Edit ${subj.name}`}
                            className="p-1 text-slate-400 hover:text-indigo-600 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveSubject(subj.code, subj.name)}
                            aria-label={`Remove ${subj.name}`}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
