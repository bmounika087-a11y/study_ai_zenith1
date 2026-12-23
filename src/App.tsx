/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  BookOpen,
  Bot,
  Brain,
  CalendarRange,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Layers,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Presentation,
  Settings,
  Trash2,
  UserCircle2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  addCustomSubject,
  clearActiveLocalWorkspace,
  createLocalProfile,
  deleteLocalProfile,
  getOrCreateLocalProfile,
  listLocalProfiles,
  loadGeneratedContent,
  loadQuizAttempts,
  loadStudyPlans,
  removeCustomSubject,
  setSelectedSubjectIds,
  switchLocalProfile,
  toggleTopicCompleted,
  updateStudentPreferences,
  type LocalProfileSummary,
  type QuizAttemptDoc,
  type StudentProfileDoc,
  type StudyPlanDoc,
} from './lib/firebase';
import {
  checkBackendHealth,
  fetchProgressSummary,
  fetchSubjectsCatalog,
  type ProgressSummaryResponse,
} from './lib/api';
import {
  APP_WALLPAPER_URL,
  AVATAR_PRESETS,
  BTECH_BRANCHES,
  DEFAULT_BTECH_CLASS,
  EDUCATION_LEVELS,
  EXCLUDED_HUB_SUBJECT_IDS,
  MASCOT_IMAGE_URL,
  SUBJECTS,
  buildCustomSubjectDefinition,
  computeGamificationStats,
  computeTopicMastery,
  getSubjectById,
  type AppLanguage,
  type BtechClassPreference,
  type EducationLevel,
  type SubjectDefinition,
} from './shared/catalog';
import { UI_LABELS } from './shared/i18n';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DashboardView, type NavSection } from './components/DashboardView';
import { SubjectsView } from './components/SubjectsView';
import { TutorView } from './components/TutorView';
import { VisualLearningView } from './components/VisualLearningView';
import { QuizView } from './components/QuizView';
import { FlashcardsView } from './components/FlashcardsView';
import { DocumentsView } from './components/DocumentsView';
import { ContentStudioView } from './components/ContentStudioView';
import { RoadmapView } from './components/RoadmapView';
import { AnalyticsView } from './components/AnalyticsView';
import { VoiceAssistantView } from './components/VoiceAssistantView';
import { ProfileView } from './components/ProfileView';
import { SettingsView } from './components/SettingsView';
import { MemoryBoosterView } from './components/MemoryBoosterView';
import { FloatingCompanion } from './components/FloatingCompanion';
import {
  TopNavBar,
  type TopNavNotification,
  type TopNavSearchItem,
} from './components/TopNavBar';

const SECTION_THEME: Record<
  NavSection,
  {
    canvasClass: string;
    activeNavClass: string;
    accentTextClass: string;
    ctaClass: string;
    iconColorClass: string;
  }
> = {
  dashboard: {
    canvasClass: 'study-canvas-dashboard',
    activeNavClass: 'bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600',
    accentTextClass: 'text-indigo-600',
    ctaClass: 'bg-gradient-to-r from-blue-600 to-indigo-600',
    iconColorClass: 'text-blue-300',
  },
  subjects: {
    canvasClass: 'study-canvas-subjects',
    activeNavClass: 'bg-gradient-to-r from-blue-700 via-sky-600 to-teal-600',
    accentTextClass: 'text-teal-700',
    ctaClass: 'bg-gradient-to-r from-blue-700 to-teal-600',
    iconColorClass: 'text-teal-300',
  },
  tutor: {
    canvasClass: 'study-canvas-tutor',
    activeNavClass: 'bg-gradient-to-r from-violet-700 to-indigo-600',
    accentTextClass: 'text-violet-700',
    ctaClass: 'bg-gradient-to-r from-violet-700 to-indigo-600',
    iconColorClass: 'text-violet-300',
  },
  visual: {
    canvasClass: 'study-canvas-visual',
    activeNavClass: 'bg-gradient-to-r from-teal-700 to-sky-600',
    accentTextClass: 'text-teal-700',
    ctaClass: 'bg-gradient-to-r from-teal-700 to-sky-600',
    iconColorClass: 'text-cyan-300',
  },
  quiz: {
    canvasClass: 'study-canvas-quiz',
    activeNavClass: 'bg-gradient-to-r from-blue-600 to-indigo-600',
    accentTextClass: 'text-indigo-700',
    ctaClass: 'bg-gradient-to-r from-blue-600 to-indigo-600',
    iconColorClass: 'text-indigo-200',
  },
  memory: {
    canvasClass: 'study-canvas-flashcards',
    activeNavClass: 'bg-gradient-to-r from-indigo-600 to-violet-600',
    accentTextClass: 'text-indigo-700',
    ctaClass: 'bg-gradient-to-r from-indigo-600 to-violet-600',
    iconColorClass: 'text-indigo-200',
  },
  flashcards: {
    canvasClass: 'study-canvas-flashcards',
    activeNavClass: 'bg-gradient-to-r from-emerald-600 to-teal-600',
    accentTextClass: 'text-emerald-700',
    ctaClass: 'bg-gradient-to-r from-emerald-600 to-teal-600',
    iconColorClass: 'text-emerald-300',
  },
  documents: {
    canvasClass: 'study-canvas-documents',
    activeNavClass: 'bg-gradient-to-r from-slate-700 to-indigo-600',
    accentTextClass: 'text-slate-700',
    ctaClass: 'bg-gradient-to-r from-slate-700 to-indigo-600',
    iconColorClass: 'text-sky-200',
  },
  content: {
    canvasClass: 'study-canvas-content',
    activeNavClass: 'bg-gradient-to-r from-pink-700 via-fuchsia-700 to-indigo-600',
    accentTextClass: 'text-pink-700',
    ctaClass: 'bg-gradient-to-r from-pink-700 to-violet-700',
    iconColorClass: 'text-pink-300',
  },
  roadmap: {
    canvasClass: 'study-canvas-roadmap',
    activeNavClass: 'bg-gradient-to-r from-emerald-700 via-teal-600 to-indigo-600',
    accentTextClass: 'text-emerald-700',
    ctaClass: 'bg-gradient-to-r from-emerald-700 to-indigo-600',
    iconColorClass: 'text-emerald-300',
  },
  analytics: {
    canvasClass: 'study-canvas-analytics',
    activeNavClass: 'bg-gradient-to-r from-blue-800 to-violet-700',
    accentTextClass: 'text-blue-700',
    ctaClass: 'bg-gradient-to-r from-blue-700 to-violet-700',
    iconColorClass: 'text-indigo-300',
  },
  voice: {
    canvasClass: 'study-canvas-voice',
    activeNavClass: 'bg-gradient-to-r from-fuchsia-700 to-indigo-700',
    accentTextClass: 'text-fuchsia-700',
    ctaClass: 'bg-gradient-to-r from-fuchsia-700 to-indigo-700',
    iconColorClass: 'text-fuchsia-300',
  },
  profile: {
    canvasClass: 'study-canvas-profile',
    activeNavClass: 'bg-gradient-to-r from-sky-600 to-violet-600',
    accentTextClass: 'text-sky-700',
    ctaClass: 'bg-gradient-to-r from-sky-600 to-violet-600',
    iconColorClass: 'text-sky-300',
  },
  settings: {
    canvasClass: 'study-canvas-settings',
    activeNavClass: 'bg-gradient-to-r from-blue-700 to-purple-700',
    accentTextClass: 'text-indigo-700',
    ctaClass: 'bg-gradient-to-r from-blue-700 to-purple-700',
    iconColorClass: 'text-indigo-300',
  },
};

function StudyAIApp() {
  const [profile, setProfile] = useState<StudentProfileDoc>(() => getOrCreateLocalProfile());
  const [localProfiles, setLocalProfiles] = useState<LocalProfileSummary[]>(() =>
    listLocalProfiles(),
  );
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [attempts, setAttempts] = useState<QuizAttemptDoc[]>([]);
  const [plans, setPlans] = useState<StudyPlanDoc[]>([]);
  const [contentCount, setContentCount] = useState(0);
  const [language, setLanguage] = useState<AppLanguage>(
    () => getOrCreateLocalProfile().preferredLanguage ?? 'en',
  );
  const [btechClass, setBtechClass] = useState<BtechClassPreference>(() => {
    try {
      const saved = window.localStorage.getItem('studyai_btech_class_v1');
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<BtechClassPreference>;
        if (parsed.branchId && parsed.year && parsed.semester && parsed.section) {
          return parsed as BtechClassPreference;
        }
      }
    } catch {
      // Ignore storage read errors and fall back to default.
    }
    return DEFAULT_BTECH_CLASS;
  });
  const [catalogSubjects, setCatalogSubjects] = useState<SubjectDefinition[]>(SUBJECTS);
  const [progressSummary, setProgressSummary] = useState<ProgressSummaryResponse | null>(null);

  const handleChangeBtechClass = (next: BtechClassPreference) => {
    setBtechClass(next);
    try {
      window.localStorage.setItem('studyai_btech_class_v1', JSON.stringify(next));
    } catch {
      // Ignore storage quota errors.
    }
  };

  const [section, setSection] = useState<NavSection>('dashboard');
  const [focusedSubjectId, setFocusedSubjectId] = useState<string | null>(null);
  const [topicHint, setTopicHint] = useState<string | undefined>(undefined);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('studyai_sidebar_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });
  const [hoveredTooltip, setHoveredTooltip] = useState<{ label: string; top: number } | null>(null);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      setHoveredTooltip(null);
      if (next) setWorkspaceMenuOpen(false);
      try {
        window.localStorage.setItem('studyai_sidebar_collapsed_v1', next ? '1' : '0');
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  };

  // Verify backend availability and hydrate the authoritative subject catalog on startup.
  useEffect(() => {
    let active = true;
    void checkBackendHealth().catch(() => null);
    void fetchSubjectsCatalog()
      .then(({ subjects }) => {
        if (!active || !Array.isArray(subjects) || subjects.length === 0) return;
        const merged = subjects.map((item) => {
          const base = getSubjectById(item.id);
          return {
            ...base,
            id: item.id,
            name: item.name,
            shortName: item.shortName,
            description: item.description,
            topics: item.topics,
          };
        });
        setCatalogSubjects(merged);
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, []);

  // Load local student study history directly on startup.
  useEffect(() => {
    let active = true;
    const uid = profile.uid;
    Promise.all([
      loadQuizAttempts(uid).catch(() => [] as QuizAttemptDoc[]),
      loadStudyPlans(uid).catch(() => [] as StudyPlanDoc[]),
      loadGeneratedContent(uid).catch(() => []),
    ]).then(([loadedAttempts, loadedPlans, loadedContent]) => {
      if (!active) return;
      setAttempts(loadedAttempts);
      setPlans(loadedPlans);
      setContentCount(loadedContent.length);
    });
    return () => {
      active = false;
    };
  }, [profile.uid]);

  // Keep server-computed student progress summary synced with quizzes & study plans.
  useEffect(() => {
    let active = true;
    const totalPlans = plans.length;
    const completedPlans = plans.filter((p) => p.status === 'completed').length;

    fetchProgressSummary({
      attempts: attempts.slice(0, 100).map((a) => ({
        subjectId: a.subjectId,
        subjectName: a.subjectName,
        topic: a.topic,
        scorePercent: a.scorePercent,
      })),
      totalPlans,
      completedPlans,
    })
      .then((summary) => {
        if (active) setProgressSummary(summary);
      })
      .catch(() => {
        // Fallback to local computation inside views if temporarily offline.
      });

    return () => {
      active = false;
    };
  }, [attempts, plans]);

  const allSubjects = useMemo(() => {
    const customDefs = (profile.customSubjects ?? []).map(buildCustomSubjectDefinition);
    return [...catalogSubjects, ...customDefs];
  }, [catalogSubjects, profile.customSubjects]);

  const hubSubjects = useMemo(() => {
    return allSubjects.filter((s) => !EXCLUDED_HUB_SUBJECT_IDS.has(s.id));
  }, [allSubjects]);

  const visibleSubjects = useMemo(() => {
    if (!profile.selectedSubjectIds || profile.selectedSubjectIds.length === 0) {
      return hubSubjects;
    }
    const allowed = new Set(profile.selectedSubjectIds);
    const filtered = hubSubjects.filter((s) => allowed.has(s.id));
    return filtered.length > 0 ? filtered : hubSubjects;
  }, [hubSubjects, profile.selectedSubjectIds]);

  const handleNavigate = (next: NavSection, topic?: string) => {
    if (next !== 'subjects') {
      setFocusedSubjectId(null);
    } else if (!topic) {
      setFocusedSubjectId(null);
    }
    setSection(next);
    setTopicHint(topic);
    setMobileMenuOpen(false);
  };

  const handleOpenSubject = (subjectId: string) => {
    setFocusedSubjectId(subjectId);
    setSection('subjects');
    setTopicHint(undefined);
    setMobileMenuOpen(false);
    void handleSelectSubject(subjectId);
  };

  const handleSelectSubject = async (subjectId: string) => {
    setProfile((prev) => ({ ...prev, selectedSubjectId: subjectId }));
    try {
      await updateStudentPreferences(profile.uid, { selectedSubjectId: subjectId });
    } catch {
      // Keep UI responsive if local storage write is temporarily unavailable.
    }
  };

  const handleToggleTopicComplete = async (subjectId: string, topic: string) => {
    const nextMap = await toggleTopicCompleted(profile.uid, subjectId, topic);
    setProfile((prev) => ({ ...prev, completedTopics: nextMap }));
  };

  const handleUpdateSelectedSubjects = async (subjectIds: string[]) => {
    const clean = await setSelectedSubjectIds(profile.uid, subjectIds);
    setProfile((prev) => ({
      ...prev,
      selectedSubjectIds: clean,
      selectedSubjectId: clean.includes(prev.selectedSubjectId)
        ? prev.selectedSubjectId
        : clean[0] ?? prev.selectedSubjectId,
    }));
  };

  const handleAddCustomSubject = async (input: {
    name: string;
    description?: string;
    topics: string[];
    accentColor?: string;
  }) => {
    const res = await addCustomSubject(profile.uid, input);
    setProfile((prev) => ({
      ...prev,
      customSubjects: res.customSubjects,
      selectedSubjectIds: res.selectedSubjectIds ?? prev.selectedSubjectIds,
    }));
  };

  const handleRemoveCustomSubject = async (subjectId: string) => {
    const res = await removeCustomSubject(profile.uid, subjectId);
    setProfile((prev) => ({
      ...prev,
      customSubjects: res.customSubjects,
      selectedSubjectIds: res.selectedSubjectIds ?? prev.selectedSubjectIds,
      selectedSubjectId:
        prev.selectedSubjectId === subjectId ? 'mathematics' : prev.selectedSubjectId,
    }));
  };

  const handleUpdateGoal = async (learningGoal: string) => {
    setProfile((prev) => ({ ...prev, learningGoal }));
    try {
      await updateStudentPreferences(profile.uid, { learningGoal });
    } catch {
      // Keep UI responsive if local storage write is temporarily unavailable.
    }
  };

  const handleChangeLanguage = async (nextLang: AppLanguage) => {
    setLanguage(nextLang);
    setProfile((prev) => ({ ...prev, preferredLanguage: nextLang }));
    try {
      await updateStudentPreferences(profile.uid, { preferredLanguage: nextLang });
    } catch {
      // Keep UI responsive if local storage write is temporarily unavailable.
    }
  };

  const applySwitchedProfile = (next: StudentProfileDoc) => {
    setProfile(next);
    setLanguage(next.preferredLanguage ?? 'en');
    setLocalProfiles(listLocalProfiles());
    setFocusedSubjectId(null);
    setConfirmClear(false);
    setTopicHint(undefined);
  };

  const handleSwitchProfile = (profileId: string) => {
    if (profileId === profile.uid) {
      setWorkspaceMenuOpen(false);
      return;
    }
    applySwitchedProfile(switchLocalProfile(profileId));
    setWorkspaceMenuOpen(false);
  };

  const handleCreateProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newProfileName.trim();
    if (!trimmed) return;
    applySwitchedProfile(createLocalProfile(trimmed));
    setNewProfileName('');
    setWorkspaceMenuOpen(false);
  };

  const handleDeleteProfile = (profileId: string) => {
    applySwitchedProfile(deleteLocalProfile(profileId));
  };

  const handleClearWorkspace = () => {
    const fresh = clearActiveLocalWorkspace();
    setProfile(fresh);
    setAttempts([]);
    setPlans([]);
    setContentCount(0);
    setProgressSummary(null);
    setFocusedSubjectId(null);
    setConfirmClear(false);
    setWorkspaceMenuOpen(false);
  };

  const handleUpdateProfileDetails = async (updates: {
    displayName?: string;
    educationLevel?: EducationLevel;
    courseLabel?: string;
    learningGoal?: string;
    avatarEmoji?: string;
    dailyGoalMinutes?: number;
    companionEnabled?: boolean;
  }) => {
    setProfile((prev) => ({ ...prev, ...updates }));
    await updateStudentPreferences(profile.uid, updates);
    setLocalProfiles(listLocalProfiles());
  };

  const t = UI_LABELS[language];

  const navGroups: Array<{
    id: string;
    title: string;
    items: Array<{
      id: NavSection;
      label: string;
      icon: typeof LayoutDashboard;
    }>;
  }> = [
    {
      id: 'main',
      title: t.navGroupMain,
      items: [
        { id: 'dashboard', label: t.navDashboard, icon: LayoutDashboard },
        { id: 'subjects', label: t.navSubjects, icon: BookOpen },
        { id: 'tutor', label: t.navAssistant, icon: Bot },
        { id: 'roadmap', label: t.navRoadmap, icon: CalendarRange },
      ],
    },
    {
      id: 'assessment',
      title: t.navGroupAssessment,
      items: [
        { id: 'quiz', label: t.navQuiz, icon: ClipboardCheck },
        { id: 'analytics', label: t.navAnalytics, icon: BarChart3 },
      ],
    },
    {
      id: 'tools',
      title: t.navGroupTools,
      items: [
        { id: 'memory', label: t.navMemoryBooster, icon: Brain },
        { id: 'flashcards', label: t.navFlashcards, icon: Layers },
        { id: 'visual', label: t.navVisual, icon: Presentation },
        { id: 'documents', label: t.navDocuments, icon: FileText },
      ],
    },
    {
      id: 'account',
      title: t.navGroupAccount,
      items: [
        { id: 'profile', label: t.navProfile, icon: UserCircle2 },
        { id: 'settings', label: t.navSettings, icon: Settings },
      ],
    },
  ];

  const allNavItems = navGroups.flatMap((group) =>
    group.items.map((item) => ({ ...item, groupTitle: group.title })),
  );

  const searchItems: TopNavSearchItem[] = [
    ...allNavItems.map((item) => ({
      id: `nav-${item.id}`,
      label: item.label,
      group: item.groupTitle,
      section: item.id,
    })),
    {
      id: 'nav-content',
      label: t.navContent,
      group: t.navGroupTools,
      section: 'content',
    },
    {
      id: 'nav-voice',
      label: t.navVoice,
      group: t.navGroupTools,
      section: 'voice',
    },
  ];

  const activeSubject = getSubjectById(profile.selectedSubjectId, allSubjects);
  const activeNavMeta =
    allNavItems.find((item) => item.id === section) ??
    (section === 'content'
      ? { label: t.navContent, groupTitle: t.navGroupTools }
      : section === 'voice'
        ? { label: t.navVoice, groupTitle: t.navGroupTools }
        : { label: t.navDashboard, groupTitle: t.navGroupMain });
  const activeTheme = SECTION_THEME[section];
  const educationLevel = profile.educationLevel ?? 'college';
  const educationMeta =
    EDUCATION_LEVELS.find((lvl) => lvl.id === educationLevel) ?? EDUCATION_LEVELS[2];
  const headerContextLabel =
    profile.courseLabel?.trim() ||
    (educationLevel === 'college'
      ? `${(BTECH_BRANCHES.find((b) => b.id === btechClass.branchId) ?? BTECH_BRANCHES[0]).code} · Y${btechClass.year} Sem ${btechClass.semester}`
      : educationMeta.label);
  const gamification = computeGamificationStats({
    quizCount: attempts.length,
    highScoreQuizCount: attempts.filter((a) => a.scorePercent >= 80).length,
    completedPlans: plans.filter((p) => p.status === 'completed').length,
    contentCount,
    studyMinutes: profile.totalStudyMinutes,
    streakDays: profile.streakDays,
    dailyChallengesDone: 0,
  });
  const topicMasteryRows = computeTopicMastery(attempts);
  const weakTopics = topicMasteryRows.filter((row) => row.band === 'weak');
  const weakTopicHint = weakTopics[0]?.topic;

  const notifications: TopNavNotification[] = [];
  if (attempts.length === 0) {
    notifications.push({
      id: 'first-quiz',
      title: `Take your first assessment in ${activeSubject.shortName}`,
      detail: 'Unlock personalized exam readiness and weak-topic tracking.',
      section: 'quiz',
      topic: activeSubject.topics[0],
      tone: 'info',
    });
  }
  weakTopics.slice(0, 2).forEach((item) => {
    notifications.push({
      id: `weak-${item.subjectId}-${item.topic}`,
      title: `Review ${item.topic} (${item.avgScore}%)`,
      detail: `${item.subjectName} · Try Memory Booster or flashcards.`,
      section: 'memory',
      topic: item.topic,
      tone: 'warning',
    });
  });
  plans
    .filter((p) => p.status !== 'completed')
    .slice(0, 2)
    .forEach((plan) => {
      notifications.push({
        id: `plan-${plan.id}`,
        title: plan.title,
        detail: `${plan.focusArea} · Est. ${plan.estimatedMinutes} min`,
        section: 'roadmap',
        tone: 'goal',
      });
    });

  const avatarPreset =
    AVATAR_PRESETS.find((av) => av.id === (profile.avatarEmoji ?? 'mascot')) ?? AVATAR_PRESETS[0];
  const profileInitials =
    profile.displayName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'S';

  const renderSidebar = (isMobile = false) => {
    const collapsed = !isMobile && sidebarCollapsed;

    const showTooltip = (e: React.MouseEvent<HTMLElement> | React.FocusEvent<HTMLElement>, label: string) => {
      if (!collapsed) return;
      const rect = e.currentTarget.getBoundingClientRect();
      setHoveredTooltip({ label, top: rect.top + rect.height / 2 });
    };

    const hideTooltip = () => setHoveredTooltip(null);

    return (
      <div className="flex flex-col h-full text-indigo-100 select-none">
        {/* 1. Brand Header */}
        <div
          className={`shrink-0 h-16 flex items-center border-b border-white/10 ${
            collapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {collapsed ? (
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              onMouseEnter={(e) => showTooltip(e, 'Expand sidebar')}
              onMouseLeave={hideTooltip}
              onFocus={(e) => showTooltip(e, 'Expand sidebar')}
              onBlur={hideTooltip}
              aria-label="Expand navigation sidebar"
              className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-400 via-blue-500 to-violet-500 text-white flex items-center justify-center shadow-lg shadow-indigo-950/35 hover:scale-105 transition-transform cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleNavigate('dashboard')}
                className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer group"
              >
                <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 via-blue-500 to-violet-500 text-white flex items-center justify-center shadow-md shadow-indigo-950/30 shrink-0">
                  <GraduationCap className="w-5 h-5" />
                </span>
                <span className="min-w-0 leading-none">
                  <span className="block font-display text-[17px] font-bold tracking-tight text-white whitespace-nowrap">
                    Study<span className="text-sky-300"> AI</span>
                  </span>
                  <span className="block text-[9.5px] font-semibold tracking-[0.14em] text-indigo-200/75 uppercase mt-1 whitespace-nowrap">
                    TEAM ZENITH
                  </span>
                </span>
              </button>

              {isMobile ? (
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-1.5 rounded-lg text-indigo-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={toggleSidebarCollapsed}
                  aria-label="Collapse navigation sidebar"
                  title="Collapse sidebar"
                  className="p-1.5 rounded-lg text-indigo-200/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                >
                  <PanelLeftClose className="w-4 h-4" />
                </button>
              )}
            </>
          )}
        </div>

        {/* 2. Organized 4-Group Navigation (Exact 12-item Order) */}
        <nav
          aria-label="Primary navigation"
          className={`flex-1 overflow-y-auto study-sidebar-scroll py-3 ${
            collapsed ? 'px-2 space-y-2' : 'px-3 space-y-3'
          }`}
        >
          {navGroups.map((group, groupIndex) => (
            <div
              key={group.id}
              className={
                groupIndex > 0 && collapsed ? 'pt-2 border-t border-white/10' : ''
              }
            >
              {!collapsed && (
                <p className="px-2.5 pb-1.5 text-[10px] font-semibold tracking-[0.12em] text-indigo-200/55 uppercase">
                  {group.title}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      onMouseEnter={(e) => showTooltip(e, item.label)}
                      onMouseLeave={hideTooltip}
                      onFocus={(e) => showTooltip(e, item.label)}
                      onBlur={hideTooltip}
                      aria-current={active ? 'page' : undefined}
                      aria-label={collapsed ? item.label : undefined}
                      className={`group relative w-full flex items-center rounded-xl text-[13px] font-medium transition-all duration-150 cursor-pointer whitespace-nowrap ${
                        collapsed ? 'justify-center h-9 w-full' : 'gap-2.5 px-2.5 py-[7px]'
                      } ${
                        active
                          ? 'bg-gradient-to-r from-indigo-400/30 via-blue-400/22 to-violet-400/25 text-white ring-1 ring-inset ring-white/15 shadow-sm'
                          : 'text-indigo-100/78 hover:text-white hover:bg-white/8'
                      }`}
                    >
                      <Icon
                        className={`w-[17px] h-[17px] shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                          active ? 'text-sky-200' : 'text-indigo-200/75 group-hover:text-white'
                        }`}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* 3. Visually Separate Bottom Student Profile Section */}
        <div className={`shrink-0 border-t border-white/10 ${collapsed ? 'p-2' : 'p-3'} space-y-2`}>
          {collapsed ? (
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleNavigate('profile')}
                onMouseEnter={(e) => showTooltip(e, `${profile.displayName} · Profile`)}
                onMouseLeave={hideTooltip}
                onFocus={(e) => showTooltip(e, `${profile.displayName} · Profile`)}
                onBlur={hideTooltip}
                aria-label="Open Student Profile"
                className="w-10 h-10 rounded-xl overflow-hidden bg-gradient-to-br from-sky-500 to-violet-500 text-white text-xs font-bold flex items-center justify-center ring-1 ring-white/20 hover:ring-sky-300/60 transition-all cursor-pointer"
              >
                {avatarPreset.emoji === 'mascot' ? (
                  <img
                    src={MASCOT_IMAGE_URL}
                    alt={profile.displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : avatarPreset.emoji ? (
                  <span aria-hidden="true" className="text-base">
                    {avatarPreset.emoji}
                  </span>
                ) : (
                  profileInitials
                )}
              </button>
              <button
                type="button"
                onClick={() => handleNavigate('settings')}
                onMouseEnter={(e) => showTooltip(e, t.navSettings)}
                onMouseLeave={hideTooltip}
                onFocus={(e) => showTooltip(e, t.navSettings)}
                onBlur={hideTooltip}
                aria-label="Open Settings"
                className="w-9 h-9 rounded-lg text-indigo-200/80 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 p-2 rounded-xl bg-white/6 border border-white/10">
                <button
                  type="button"
                  onClick={() => handleNavigate('profile')}
                  className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer group"
                >
                  <span className="w-9 h-9 rounded-xl overflow-hidden bg-gradient-to-br from-sky-500 to-violet-500 text-white text-xs font-bold flex items-center justify-center shrink-0 ring-1 ring-white/20">
                    {avatarPreset.emoji === 'mascot' ? (
                      <img
                        src={MASCOT_IMAGE_URL}
                        alt={profile.displayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : avatarPreset.emoji ? (
                      <span aria-hidden="true" className="text-base">
                        {avatarPreset.emoji}
                      </span>
                    ) : (
                      profileInitials
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold text-white truncate group-hover:text-sky-200 transition-colors">
                      {profile.displayName}
                    </span>
                    <span className="block text-[11px] text-indigo-200/75 truncate">
                      {headerContextLabel}
                    </span>
                  </span>
                </button>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setWorkspaceMenuOpen((open) => !open);
                      setConfirmClear(false);
                    }}
                    aria-label="Switch or manage local profiles"
                    title="Manage shared-device profiles"
                    className="p-1.5 rounded-lg text-indigo-200/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate('settings')}
                    aria-label="Open Settings"
                    title="Settings"
                    className="p-1.5 rounded-lg text-indigo-200/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {workspaceMenuOpen && (
                <div className="p-2.5 rounded-xl bg-slate-950/45 border border-white/10 space-y-2">
                  <p className="text-[10px] text-indigo-200/80 leading-snug">
                    Switch local student profiles on shared devices.
                  </p>
                  <div className="space-y-1 max-h-24 overflow-y-auto study-sidebar-scroll">
                    {localProfiles.map((item) => {
                      const isActive = item.id === profile.uid;
                      return (
                        <div key={item.id} className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleSwitchProfile(item.id)}
                            className={`flex-1 text-left px-2 py-1 rounded-lg text-xs font-medium truncate cursor-pointer transition-colors ${
                              isActive
                                ? 'bg-white text-indigo-950 font-semibold'
                                : 'text-indigo-100 hover:bg-white/10'
                            }`}
                          >
                            {item.displayName}
                          </button>
                          {localProfiles.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteProfile(item.id)}
                              aria-label={`Remove profile ${item.displayName}`}
                              className="p-1 rounded text-indigo-300/75 hover:text-rose-300 hover:bg-white/10 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <form onSubmit={handleCreateProfile} className="flex items-center gap-1">
                    <input
                      type="text"
                      value={newProfileName}
                      onChange={(e) => setNewProfileName(e.target.value)}
                      maxLength={40}
                      placeholder="New student name"
                      aria-label="New student profile name"
                      className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-white/10 text-xs text-white placeholder:text-indigo-300/60 border border-white/10 focus:outline-none focus:border-sky-400"
                    />
                    <button
                      type="submit"
                      aria-label="Add local student profile"
                      className="p-1.5 rounded-lg bg-blue-500/90 hover:bg-blue-500 text-white cursor-pointer shrink-0"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                    </button>
                  </form>

                  {!confirmClear ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="w-full py-1 rounded-lg text-[11px] font-medium text-indigo-200 hover:text-rose-200 hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      Clear this profile&apos;s data
                    </button>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handleClearWorkspace}
                        className="flex-1 py-1 rounded-lg text-[11px] font-semibold bg-rose-500/90 hover:bg-rose-500 text-white cursor-pointer"
                      >
                        Confirm clear
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        className="px-2 py-1 rounded-lg text-[11px] text-indigo-200 hover:bg-white/10 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen study-wallpaper-canvas flex relative overflow-x-hidden">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 study-sidebar-bg sticky top-0 h-screen print:hidden z-20 shadow-xl shadow-indigo-950/20 transition-[width] duration-200 ease-out ${
          sidebarCollapsed ? 'w-[74px]' : 'w-[248px]'
        }`}
      >
        {renderSidebar(false)}
      </aside>

      {/* Zero-clipping Tooltip for Collapsed Desktop Sidebar */}
      {sidebarCollapsed && hoveredTooltip && (
        <div
          role="tooltip"
          style={{ top: hoveredTooltip.top }}
          className="hidden lg:block fixed left-[84px] -translate-y-1/2 z-50 px-2.5 py-1.5 rounded-lg bg-[#0b1437] text-white text-xs font-semibold shadow-xl border border-white/15 whitespace-nowrap pointer-events-none"
        >
          {hoveredTooltip.label}
        </div>
      )}

      {/* Mobile Slide-Out Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-slate-950/55 backdrop-blur-[2px] z-40 lg:hidden"
            />
            <motion.aside
              initial={{ x: -272 }}
              animate={{ x: 0 }}
              exit={{ x: -272 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-y-0 left-0 w-[264px] z-50 study-sidebar-bg lg:hidden shadow-2xl"
            >
              {renderSidebar(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed inset-0 z-0 overflow-hidden print:hidden transition-[left] duration-200 ease-out ${
            sidebarCollapsed ? 'lg:left-[74px]' : 'lg:left-[248px]'
          }`}
        >
          <img
            src={APP_WALLPAPER_URL}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-50"
          />
          <div className={`absolute inset-0 transition-colors duration-500 ${activeTheme.canvasClass}`} />
        </div>

        <TopNavBar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          currentGroupLabel={activeNavMeta.groupTitle}
          currentPageLabel={activeNavMeta.label}
          activeAccentTextClass={activeTheme.accentTextClass}
          activeUnderlineClass={activeTheme.activeNavClass}
          language={language}
          onChangeLanguage={(nextLang) => void handleChangeLanguage(nextLang)}
          studentName={profile.displayName}
          avatarEmoji={profile.avatarEmoji}
          courseLabel={headerContextLabel}
          searchItems={searchItems}
          subjects={visibleSubjects}
          notifications={notifications}
          onNavigate={handleNavigate}
          onSelectSubject={(id) => handleOpenSubject(id)}
        />

        <main className="relative z-10 flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${section}-${profile.uid}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {section === 'dashboard' && (
                <DashboardView
                  profile={profile}
                  attempts={attempts}
                  plans={plans}
                  contentCount={contentCount}
                  language={language}
                  progressSummary={progressSummary}
                  subjects={visibleSubjects}
                  btechClass={btechClass}
                  onChangeBtechClass={handleChangeBtechClass}
                  onNavigate={handleNavigate}
                  onOpenSubject={handleOpenSubject}
                  onSelectSubject={(id) => void handleSelectSubject(id)}
                  onMinutesLogged={(addedMinutes) =>
                    setProfile((prev) => ({
                      ...prev,
                      totalStudyMinutes: prev.totalStudyMinutes + addedMinutes,
                    }))
                  }
                />
              )}

              {section === 'subjects' && (
                <SubjectsView
                  profile={profile}
                  attempts={attempts}
                  allSubjects={hubSubjects}
                  subjects={visibleSubjects}
                  focusedSubjectId={focusedSubjectId}
                  onFocusSubject={setFocusedSubjectId}
                  btechClass={btechClass}
                  onChangeBtechClass={handleChangeBtechClass}
                  onSelectSubject={handleSelectSubject}
                  onUpdateGoal={handleUpdateGoal}
                  onUpdateEducationLevel={async (educationLevel) => {
                    await handleUpdateProfileDetails({ educationLevel });
                  }}
                  onToggleTopicComplete={handleToggleTopicComplete}
                  onUpdateSelectedSubjects={handleUpdateSelectedSubjects}
                  onAddCustomSubject={handleAddCustomSubject}
                  onRemoveCustomSubject={handleRemoveCustomSubject}
                  onNavigate={handleNavigate}
                />
              )}

              {section === 'tutor' && (
                <TutorView
                  profile={profile}
                  language={language}
                  initialTopic={topicHint}
                  onSelectSubject={handleSelectSubject}
                />
              )}

              {section === 'visual' && (
                <VisualLearningView
                  profile={profile}
                  language={language}
                  initialTopic={topicHint}
                  onSelectSubject={handleSelectSubject}
                />
              )}

              {section === 'quiz' && (
                <QuizView
                  profile={profile}
                  attempts={attempts}
                  language={language}
                  subjects={allSubjects}
                  initialTopic={topicHint}
                  onSelectSubject={handleSelectSubject}
                  onAttemptSaved={(saved, addedMinutes) => {
                    setAttempts((prev) => [saved, ...prev]);
                    setProfile((prev) => ({
                      ...prev,
                      totalStudyMinutes: prev.totalStudyMinutes + addedMinutes,
                    }));
                  }}
                  onAttemptDeleted={(id) =>
                    setAttempts((prev) => prev.filter((a) => a.id !== id))
                  }
                  onNavigate={handleNavigate}
                />
              )}

              {section === 'memory' && (
                <MemoryBoosterView
                  profile={profile}
                  attempts={attempts}
                  plans={plans}
                  contentCount={contentCount}
                  language={language}
                  gamification={gamification}
                  onSelectSubject={(id) => void handleSelectSubject(id)}
                  onNavigate={handleNavigate}
                />
              )}

              {section === 'flashcards' && (
                <FlashcardsView
                  profile={profile}
                  attempts={attempts}
                  language={language}
                  initialTopic={topicHint}
                  onSelectSubject={handleSelectSubject}
                  onContentCreated={() => setContentCount((c) => c + 1)}
                />
              )}

              {section === 'documents' && (
                <DocumentsView
                  profile={profile}
                  language={language}
                  onSelectSubject={handleSelectSubject}
                  onContentCreated={() => setContentCount((c) => c + 1)}
                  onNavigate={handleNavigate}
                />
              )}

              {section === 'content' && (
                <ContentStudioView
                  profile={profile}
                  language={language}
                  onSelectSubject={handleSelectSubject}
                  onContentCreated={() => setContentCount((c) => c + 1)}
                />
              )}

              {section === 'roadmap' && (
                <RoadmapView
                  profile={profile}
                  attempts={attempts}
                  language={language}
                  onNavigate={handleNavigate}
                />
              )}

              {section === 'analytics' && (
                <AnalyticsView
                  profile={profile}
                  attempts={attempts}
                  plans={plans}
                  language={language}
                  progressSummary={progressSummary}
                  onAttemptDeleted={(id) =>
                    setAttempts((prev) => prev.filter((a) => a.id !== id))
                  }
                  onPlansChanged={setPlans}
                  onNavigate={handleNavigate}
                />
              )}

              {section === 'voice' && (
                <VoiceAssistantView
                  profile={profile}
                  language={language}
                  onSelectSubject={handleSelectSubject}
                />
              )}

              {section === 'profile' && (
                <ProfileView
                  profile={profile}
                  localProfiles={localProfiles}
                  gamification={gamification}
                  quizCount={attempts.length}
                  completedPlans={plans.filter((p) => p.status === 'completed').length}
                  onSaveProfile={handleUpdateProfileDetails}
                  onSwitchProfile={handleSwitchProfile}
                  onCreateProfile={(name) => {
                    applySwitchedProfile(createLocalProfile(name));
                  }}
                  onDeleteProfile={handleDeleteProfile}
                />
              )}

              {section === 'settings' && (
                <SettingsView
                  profile={profile}
                  language={language}
                  onChangeLanguage={(nextLang) => void handleChangeLanguage(nextLang)}
                  onUpdatePreferences={handleUpdateProfileDetails}
                  onClearWorkspace={handleClearWorkspace}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {profile.companionEnabled !== false && section !== 'tutor' && (
        <FloatingCompanion
          studentName={profile.displayName}
          activeSubjectName={activeSubject.name}
          weakTopic={weakTopicHint}
          onNavigate={handleNavigate}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudyAIApp />
    </ErrorBoundary>
  );
}
