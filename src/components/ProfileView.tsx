import { useState } from 'react';
import { motion } from 'framer-motion';
import { Award, CheckCircle2, GraduationCap, Save, Trash2, UserPlus, Users } from 'lucide-react';
import {
  AVATAR_PRESETS,
  EDUCATION_LEVELS,
  MASCOT_IMAGE_URL,
  type EducationLevel,
  type GamificationStats,
} from '../shared/catalog';
import type { LocalProfileSummary, StudentProfileDoc } from '../lib/firebase';

interface ProfileViewProps {
  profile: StudentProfileDoc;
  localProfiles: LocalProfileSummary[];
  gamification: GamificationStats;
  quizCount: number;
  completedPlans: number;
  onSaveProfile: (updates: {
    displayName: string;
    educationLevel: EducationLevel;
    courseLabel: string;
    learningGoal: string;
    avatarEmoji: string;
    dailyGoalMinutes: number;
  }) => Promise<void>;
  onSwitchProfile: (profileId: string) => void;
  onCreateProfile: (name: string) => void;
  onDeleteProfile: (profileId: string) => void;
}

export function ProfileView({
  profile,
  localProfiles,
  gamification,
  quizCount,
  completedPlans,
  onSaveProfile,
  onSwitchProfile,
  onCreateProfile,
  onDeleteProfile,
}: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [educationLevel, setEducationLevel] = useState<EducationLevel>(
    profile.educationLevel ?? 'college',
  );
  const [courseLabel, setCourseLabel] = useState(profile.courseLabel ?? '');
  const [learningGoal, setLearningGoal] = useState(profile.learningGoal ?? '');
  const [avatarEmoji, setAvatarEmoji] = useState(profile.avatarEmoji ?? 'mascot');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(profile.dailyGoalMinutes ?? 30);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [newName, setNewName] = useState('');

  const selectedLevelMeta =
    EDUCATION_LEVELS.find((lvl) => lvl.id === educationLevel) ?? EDUCATION_LEVELS[2];
  const selectedAvatar =
    AVATAR_PRESETS.find((av) => av.id === avatarEmoji) ?? AVATAR_PRESETS[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      await onSaveProfile({
        displayName: displayName.trim() || 'Student',
        educationLevel,
        courseLabel: courseLabel.trim(),
        learningGoal: learningGoal.trim() || 'Build strong conceptual mastery through daily practice.',
        avatarEmoji,
        dailyGoalMinutes,
      });
      setNotice('Profile saved cleanly in this browser.');
    } catch {
      setNotice('Could not save changes right now. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddWorkspace = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreateProfile(trimmed);
    setNewName('');
  };

  return (
    <div className="space-y-6">
      {/* Hero */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="study-hero-profile rounded-2xl p-6 sm:p-8 text-white shadow-lg shadow-indigo-950/15 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
      >
        <div className="flex items-center gap-4 min-w-0">
          <div
            className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-gradient-to-br ${selectedAvatar.bgClass} border-2 border-white/40 shadow-md flex items-center justify-center shrink-0`}
          >
            {selectedAvatar.emoji === 'mascot' ? (
              <img
                src={MASCOT_IMAGE_URL}
                alt="Selected mascot avatar"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-3xl sm:text-4xl" aria-hidden="true">
                {selectedAvatar.emoji}
              </span>
            )}
          </div>
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-sky-100">
              {selectedLevelMeta.label}
              {courseLabel.trim() ? ` · ${courseLabel.trim()}` : ''}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold truncate">
              {displayName.trim() || 'Student'}
            </h1>
            <p className="text-xs text-indigo-100/90 tabular-nums">
              Level {gamification.level} · {gamification.levelTitle} · {gamification.xp} XP · Day{' '}
              {profile.streakDays} streak
            </p>
          </div>
        </div>

        <div className="flex items-center gap-5 shrink-0 text-center tabular-nums">
          <div>
            <p className="font-display text-2xl font-bold">{quizCount}</p>
            <p className="text-[11px] text-sky-100">Quizzes</p>
          </div>
          <div className="w-px h-9 bg-white/25" aria-hidden="true" />
          <div>
            <p className="font-display text-2xl font-bold">{profile.totalStudyMinutes}</p>
            <p className="text-[11px] text-sky-100">Study min</p>
          </div>
          <div className="w-px h-9 bg-white/25" aria-hidden="true" />
          <div>
            <p className="font-display text-2xl font-bold">{completedPlans}</p>
            <p className="text-[11px] text-sky-100">Plans done</p>
          </div>
        </div>
      </motion.section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Editable Profile Form */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="lg:col-span-8 study-glass-card rounded-2xl p-6 space-y-6"
        >
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-indigo-600" />
              Personalize your learning profile
            </h2>
            <p className="text-xs text-slate-500">
              StudyAI adapts greetings, goals, and recommendations using these details.
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">Choose avatar</label>
            <div className="flex flex-wrap gap-2.5">
              {AVATAR_PRESETS.map((preset) => {
                const active = avatarEmoji === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setAvatarEmoji(preset.id)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-800 shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200'
                    }`}
                  >
                    <span className="w-6 h-6 rounded-lg overflow-hidden flex items-center justify-center shrink-0">
                      {preset.emoji === 'mascot' ? (
                        <img
                          src={MASCOT_IMAGE_URL}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-base" aria-hidden="true">
                          {preset.emoji}
                        </span>
                      )}
                    </span>
                    <span className="whitespace-nowrap">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="profile-display-name"
                className="block text-xs font-semibold text-slate-700"
              >
                Display name
              </label>
              <input
                id="profile-display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={60}
                placeholder="Enter your name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-daily-goal"
                className="block text-xs font-semibold text-slate-700"
              >
                Daily study target (minutes)
              </label>
              <input
                id="profile-daily-goal"
                type="number"
                min={10}
                max={240}
                step={5}
                value={dailyGoalMinutes}
                onChange={(e) => setDailyGoalMinutes(Number(e.target.value) || 30)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 tabular-nums focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">Education level</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {EDUCATION_LEVELS.map((lvl) => {
                const active = educationLevel === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setEducationLevel(lvl.id)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'border-indigo-500 bg-indigo-50/80 shadow-sm'
                        : 'border-slate-200 bg-white hover:border-indigo-200'
                    }`}
                  >
                    <p
                      className={`text-xs font-bold ${
                        active ? 'text-indigo-800' : 'text-slate-800'
                      }`}
                    >
                      {lvl.shortLabel}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{lvl.hint}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-course" className="block text-xs font-semibold text-slate-700">
              Class, course, or branch
            </label>
            <input
              id="profile-course"
              type="text"
              value={courseLabel}
              onChange={(e) => setCourseLabel(e.target.value)}
              maxLength={80}
              placeholder={selectedLevelMeta.defaultCoursePlaceholder}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-goal" className="block text-xs font-semibold text-slate-700">
              Current learning goal
            </label>
            <textarea
              id="profile-goal"
              rows={2}
              value={learningGoal}
              onChange={(e) => setLearningGoal(e.target.value)}
              maxLength={160}
              placeholder="e.g., Master Data Structures and score 90%+ in my semester exams"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-indigo-500 resize-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-emerald-700 font-medium inline-flex items-center gap-1.5">
              {notice && (
                <>
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {notice}
                </>
              )}
            </span>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl study-gradient-bg text-white text-sm font-semibold study-btn-lift disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>

        {/* Local Profiles & Progress Summary */}
        <div className="lg:col-span-4 space-y-6">
          <div className="study-glass-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-5 h-5 text-indigo-600" />
              Level & Memory Garden
            </h2>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="font-semibold text-slate-800">
                  Level {gamification.level} · {gamification.levelTitle}
                </span>
                <span className="text-indigo-700 font-bold">
                  {gamification.xpIntoLevel}/{gamification.xpForNextLevel} XP
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full study-gradient-bg transition-all duration-500"
                  style={{ width: `${gamification.levelProgressPercent}%` }}
                />
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Garden status: <strong className="text-emerald-700">{gamification.gardenStage.label}</strong>{' '}
              (Stage {gamification.gardenStage.stage}/5). Complete quizzes, flashcards, notes, and
              study plans to earn XP automatically.
            </p>
          </div>

          <div className="study-glass-card rounded-2xl p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-indigo-600" />
                Shared-device workspaces
              </h2>
              <p className="text-xs text-slate-500">
                Keep separate private spaces for students using the same browser.
              </p>
            </div>

            <div className="space-y-2">
              {localProfiles.map((item) => {
                const active = item.id === profile.uid;
                return (
                  <div key={item.id} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSwitchProfile(item.id)}
                      className={`flex-1 text-left px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer truncate ${
                        active
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200'
                      }`}
                    >
                      {item.displayName} {active ? '(active)' : ''}
                    </button>
                    {localProfiles.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteProfile(item.id)}
                        aria-label={`Remove ${item.displayName}`}
                        className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddWorkspace} className="flex items-center gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                maxLength={40}
                placeholder="Add another student"
                aria-label="New student workspace name"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                aria-label="Create student workspace"
                className="px-3 py-2 rounded-xl study-gradient-bg text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Add
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
