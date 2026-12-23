import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Flower2, Leaf, Sprout, Sun, Trees } from 'lucide-react';
import { MEMORY_GARDEN_IMAGE_URL, type GamificationStats } from '../shared/catalog';
import type { NavSection } from './DashboardView';

interface MemoryGardenSectionProps {
  gamification: GamificationStats;
  quizCount: number;
  completedPlans: number;
  contentCount: number;
  dailyDoneCount: number;
  onNavigate: (section: NavSection, topic?: string) => void;
  focusTopic?: string;
  primaryActionSection?: NavSection;
  primaryActionLabel?: string;
}

const GARDEN_STAGES = [
  { stage: 1, label: 'Seedbed', icon: Sprout },
  { stage: 2, label: 'Sprouts', icon: Leaf },
  { stage: 3, label: 'Budding', icon: Sun },
  { stage: 4, label: 'Blooming', icon: Flower2 },
  { stage: 5, label: 'Sanctuary', icon: Trees },
] as const;

export function MemoryGardenSection({
  gamification,
  quizCount,
  completedPlans,
  contentCount,
  dailyDoneCount,
  onNavigate,
  focusTopic,
  primaryActionSection = 'memory',
  primaryActionLabel = 'Open Memory Booster',
}: MemoryGardenSectionProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const { gardenStage, gardenScore } = gamification;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="study-garden-surface rounded-2xl border border-indigo-100/80 shadow-sm shadow-indigo-950/5 overflow-hidden"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 relative min-h-[210px] lg:min-h-[260px] bg-gradient-to-br from-sky-100 via-emerald-50 to-violet-100 overflow-hidden">
          {!imgFailed ? (
            <img
              src={MEMORY_GARDEN_IMAGE_URL}
              alt="Isometric botanical Memory Garden showing blooming plants representing revision progress"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-emerald-800">
              <Flower2 className="w-12 h-12 mb-2 text-emerald-600" />
              <p className="font-display text-base font-bold">Memory Garden</p>
            </div>
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/55 via-slate-950/20 to-transparent"
          />
          <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between text-white">
            <div>
              <p className="text-[11px] font-medium text-emerald-100">
                Stage {gardenStage.stage} of 5 · {gardenScore} pts
              </p>
              <p className="font-display text-lg font-bold leading-tight">{gardenStage.label}</p>
            </div>
            <span className="text-xs font-semibold tabular-nums">
              {gardenStage.progressPercent}%
            </span>
          </div>
        </div>

        <div className="lg:col-span-7 p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-emerald-700">
              Memory Garden · Real revision progress
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
              Grow your knowledge through gentle recall
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {gardenStage.description}
            </p>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-5 gap-2">
              {GARDEN_STAGES.map((item) => {
                const Icon = item.icon;
                const reached = gardenStage.stage >= item.stage;
                const current = gardenStage.stage === item.stage;
                return (
                  <div
                    key={item.stage}
                    className={`py-2 px-1 rounded-xl text-center transition-colors ${
                      current
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : reached
                          ? 'bg-emerald-100/80 text-emerald-800'
                          : 'bg-slate-100/90 text-slate-400'
                    }`}
                  >
                    <Icon className="w-4 h-4 mx-auto mb-1" />
                    <span className="block text-[10px] font-semibold truncate">{item.label}</span>
                  </div>
                );
              })}
            </div>

            <div className="space-y-1">
              <div className="h-2 rounded-full bg-slate-200/80 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500 transition-all duration-500"
                  style={{ width: `${gardenStage.progressPercent}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
                <span>
                  {quizCount} quizzes · {contentCount} notes · {completedPlans} plans · {dailyDoneCount} daily tasks
                </span>
                <span className="font-medium text-emerald-700">{gardenStage.nextMilestone}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate(primaryActionSection, focusTopic)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold study-btn-lift cursor-pointer whitespace-nowrap"
            >
              {primaryActionLabel}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('quiz', focusTopic)}
              className="px-4 py-2 rounded-lg border border-indigo-200 bg-white/90 text-indigo-700 hover:bg-indigo-50 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Practice Quiz
            </button>
            <button
              type="button"
              onClick={() => onNavigate('visual', focusTopic)}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white/90 text-slate-700 hover:border-indigo-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Visual Review
            </button>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
