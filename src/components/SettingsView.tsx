import { useState } from 'react';
import { motion } from 'framer-motion';
import { Bot, CheckCircle2, Globe, ShieldCheck, SlidersHorizontal, Trash2 } from 'lucide-react';
import { LANGUAGE_OPTIONS, type AppLanguage } from '../shared/catalog';
import type { StudentProfileDoc } from '../lib/firebase';

interface SettingsViewProps {
  profile: StudentProfileDoc;
  language: AppLanguage;
  onChangeLanguage: (lang: AppLanguage) => void;
  onUpdatePreferences: (updates: {
    dailyGoalMinutes?: number;
    companionEnabled?: boolean;
  }) => Promise<void>;
  onClearWorkspace: () => void;
}

const GOAL_PRESETS = [15, 30, 45, 60, 90] as const;

export function SettingsView({
  profile,
  language,
  onChangeLanguage,
  onUpdatePreferences,
  onClearWorkspace,
}: SettingsViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const dailyGoal = profile.dailyGoalMinutes ?? 30;
  const companionEnabled = profile.companionEnabled !== false;

  const flashNotice = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(null), 2600);
  };

  return (
    <div className="space-y-6">
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="study-hero-settings rounded-2xl p-6 sm:p-8 text-white shadow-lg shadow-indigo-950/15 space-y-2"
      >
        <p className="text-xs font-medium text-sky-100">Preferences & Privacy</p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold">Settings</h1>
        <p className="text-sm text-indigo-100/90 max-w-xl">
          Tailor your language, daily goal, AI companion visibility, and local browser privacy in
          one calm workspace.
        </p>
      </motion.section>

      {savedNotice && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl border border-emerald-200 bg-emerald-50/90 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {savedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Language */}
        <section className="study-glass-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-indigo-600" />
            <h2 className="font-display text-base font-bold text-slate-900">Subject language</h2>
          </div>
          <p className="text-xs text-slate-500">
            Applies across AI Tutor explanations, quizzes, flashcards, visual diagrams, and notes.
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = language === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => {
                    onChangeLanguage(opt.code);
                    flashNotice(`Language updated to ${opt.label}.`);
                  }}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-900 shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200'
                  }`}
                >
                  <p className="text-sm font-bold">{opt.nativeLabel}</p>
                  <p className="text-[11px] text-slate-500">{opt.label}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Daily Target & AI Companion */}
        <section className="study-glass-card rounded-2xl p-6 space-y-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-5 h-5 text-indigo-600" />
              <h2 className="font-display text-base font-bold text-slate-900">
                Daily learning goal
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              Used to power the progress ring on your dashboard without adding pressure.
            </p>
            <div className="flex flex-wrap gap-2">
              {GOAL_PRESETS.map((minutes) => {
                const active = dailyGoal === minutes;
                return (
                  <button
                    key={minutes}
                    type="button"
                    onClick={() => {
                      void onUpdatePreferences({ dailyGoalMinutes: minutes });
                      flashNotice(`Daily goal set to ${minutes} minutes.`);
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold border tabular-nums transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'study-gradient-bg text-white border-transparent shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-200'
                    }`}
                  >
                    {minutes} min
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200/70 flex items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <p className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Bot className="w-4 h-4 text-indigo-600" />
                Floating AI Companion
              </p>
              <p className="text-xs text-slate-500">
                Show the friendly mascot shortcut button in the bottom-right corner.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={companionEnabled}
              onClick={() => {
                void onUpdatePreferences({ companionEnabled: !companionEnabled });
                flashNotice(
                  !companionEnabled
                    ? 'Floating AI Companion enabled.'
                    : 'Floating AI Companion hidden.',
                );
              }}
              className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer shrink-0 ${
                companionEnabled ? 'bg-indigo-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${
                  companionEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </section>

        {/* Privacy & Data */}
        <section className="lg:col-span-2 study-glass-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1 max-w-2xl">
            <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              Privacy & local browser storage
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Your profile ({profile.displayName}), quizzes, notes, and roadmaps stay privately in
              your browser. If you are using a shared computer, you can clear this workspace anytime.
            </p>
          </div>

          <div className="shrink-0">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-rose-200 bg-rose-50/80 text-rose-700 hover:bg-rose-100 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4" />
                Clear workspace data
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearWorkspace();
                    setConfirmReset(false);
                    flashNotice('Workspace data cleared cleanly.');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Confirm clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      <p className="text-center text-xs text-slate-400">
        StudyAI · Crafted by <span className="font-semibold text-indigo-600">Team Zenith</span>
      </p>
    </div>
  );
}
