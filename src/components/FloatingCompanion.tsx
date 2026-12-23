import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  ClipboardCheck,
  Compass,
  Eye,
  Layers,
  Send,
  X,
} from 'lucide-react';
import { MASCOT_IMAGE_URL, getTimeOfDayGreeting } from '../shared/catalog';
import type { NavSection } from './DashboardView';

interface FloatingCompanionProps {
  studentName: string;
  activeSubjectName: string;
  weakTopic?: string;
  onNavigate: (section: NavSection, topic?: string) => void;
}

export function FloatingCompanion({
  studentName,
  activeSubjectName,
  weakTopic,
  onNavigate,
}: FloatingCompanionProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [imgFailed, setImgFailed] = useState(false);
  const greeting = getTimeOfDayGreeting();
  const firstName = studentName.split(' ')[0] || 'Student';

  const handleAsk = (e: React.FormEvent) => {
    e.preventDefault();
    const topic = draft.trim();
    setDraft('');
    setOpen(false);
    onNavigate('tutor', topic || weakTopic || activeSubjectName);
  };

  const quickActions: Array<{
    label: string;
    detail: string;
    section: NavSection;
    topic?: string;
    icon: typeof ClipboardCheck;
  }> = [
    {
      label: 'Take Assessment',
      detail: weakTopic ? `Practice ${weakTopic}` : `Quiz in ${activeSubjectName}`,
      section: 'quiz',
      topic: weakTopic,
      icon: ClipboardCheck,
    },
    {
      label: 'Memory Booster',
      detail: 'Active recall flashcards',
      section: 'flashcards',
      topic: weakTopic,
      icon: Layers,
    },
    {
      label: 'Visual Lab',
      detail: 'Step-by-step diagrams',
      section: 'visual',
      topic: weakTopic,
      icon: Eye,
    },
    {
      label: 'Study Planner',
      detail: 'Update your learning roadmap',
      section: 'roadmap',
      icon: Compass,
    },
  ];

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 print:hidden flex flex-col items-end gap-3">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-label="StudyAI Companion"
            className="w-[calc(100vw-2rem)] max-w-[330px] rounded-2xl study-glass-card overflow-hidden shadow-2xl shadow-indigo-950/20"
          >
            <div className="study-ocean-hero p-4 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl overflow-hidden bg-white/15 border border-white/25 shrink-0 flex items-center justify-center">
                  {!imgFailed ? (
                    <img
                      src={MASCOT_IMAGE_URL}
                      alt="StudyAI companion mascot"
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Bot className="w-5 h-5 text-white" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold leading-tight truncate">
                    StudyAI Companion
                  </p>
                  <p className="text-[11px] text-sky-100/90 truncate">
                    {greeting.salutation}, {firstName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close companion"
                className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                {weakTopic
                  ? `Want to revisit ${weakTopic} together? Pick a quick path below or jump straight into AI Tutor.`
                  : `Currently exploring ${activeSubjectName}. Ask any doubt or launch a focused session below.`}
              </p>

              <form onSubmit={handleAsk} className="flex items-center gap-2">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={100}
                  placeholder="Enter a topic for AI Tutor..."
                  aria-label="Topic to ask AI Tutor"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-indigo-100 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400"
                />
                <button
                  type="submit"
                  aria-label="Open topic in AI Tutor"
                  className="p-2 rounded-xl study-gradient-bg text-white hover:opacity-95 transition-opacity cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>

              <div className="grid grid-cols-1 gap-1.5">
                {quickActions.map((action) => {
                  const Icon = action.icon;
                  return (
                    <button
                      key={action.label}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onNavigate(action.section, action.topic);
                      }}
                      className="w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-left hover:bg-indigo-50/75 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 text-indigo-600 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-800 truncate">
                            {action.label}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">{action.detail}</p>
                        </div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 transition-colors shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? 'Hide AI Companion' : 'Open AI Companion'}
        className="group relative w-14 h-14 rounded-full p-0.5 bg-gradient-to-br from-sky-500 via-blue-600 to-violet-600 shadow-lg shadow-indigo-900/25 hover:shadow-xl hover:scale-105 transition-transform duration-200 cursor-pointer shrink-0"
      >
        <span className="w-full h-full rounded-full overflow-hidden bg-white flex items-center justify-center">
          {open ? (
            <X className="w-5 h-5 text-indigo-700" />
          ) : !imgFailed ? (
            <img
              src={MASCOT_IMAGE_URL}
              alt="Ask StudyAI Companion"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <Bot className="w-6 h-6 text-indigo-700" />
          )}
        </span>
      </button>
    </div>
  );
}
