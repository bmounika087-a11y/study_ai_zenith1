export interface SubjectDefinition {
  id: string;
  name: string;
  shortName: string;
  description: string;
  topics: string[];
  levelDescriptions?: Record<EducationLevel, string>;
  levelTopics?: Record<EducationLevel, string[]>;
  imageUrl: string | null;
  gradientClass: string;
  accentColor: string;
  secondaryColor: string;
  isCustom?: boolean;
}

export const EXCLUDED_HUB_SUBJECT_IDS = new Set(['science', 'history', 'literature']);

export const SUBJECTS: SubjectDefinition[] = [
  {
    id: 'mathematics',
    name: 'Mathematics',
    shortName: 'Math',
    description: 'Build intuition across calculus, linear algebra, probability, and proof techniques.',
    topics: ['Calculus', 'Linear Algebra', 'Probability & Statistics', 'Differential Equations'],
    levelDescriptions: {
      school: 'Strengthen core arithmetic, algebra, geometry, and real-world problem solving.',
      intermediate: 'Master trigonometry, coordinate geometry, calculus, and probability for board exams.',
      college: 'Build intuition across calculus, linear algebra, probability, and differential equations.',
    },
    levelTopics: {
      school: ['Number Systems & Integers', 'Linear Equations', 'Triangles & Geometry', 'Data Handling & Probability'],
      intermediate: ['Matrices & Determinants', 'Trigonometry & Identities', 'Differential Calculus', 'Probability Distributions'],
      college: ['Calculus', 'Linear Algebra', 'Probability & Statistics', 'Differential Equations'],
    },
    imageUrl: '/src/assets/images/subject_math_visual_1797861920375.jpg',
    gradientClass: 'from-blue-600 to-indigo-700',
    accentColor: '#2563eb',
    secondaryColor: '#6d28d9',
  },
  {
    id: 'science',
    name: 'Science',
    shortName: 'Science',
    description: 'Explore molecular structure, biological systems, chemical reactions, and thermodynamics.',
    topics: ['Organic Chemistry', 'Cell Biology', 'Thermodynamics', 'Molecular Genetics'],
    levelDescriptions: {
      school: 'Discover matter, living cells, chemical reactions, and everyday energy transformations.',
      intermediate: 'Explore chemical bonding, human physiology, genetics, and thermodynamics.',
      college: 'Master organic synthesis, cellular systems, thermodynamics, and molecular genetics.',
    },
    levelTopics: {
      school: ['Matter & Atomic Structure', 'Life Processes & Cells', 'Chemical Reactions', 'Light & Energy'],
      intermediate: ['Chemical Bonding', 'Organic Chemistry Basics', 'Human Physiology', 'Genetics & Heredity'],
      college: ['Organic Chemistry', 'Cell Biology', 'Thermodynamics', 'Molecular Genetics'],
    },
    imageUrl: '/src/assets/images/subject_science_visual_1797861920919.jpg',
    gradientClass: 'from-indigo-600 to-violet-700',
    accentColor: '#4f46e5',
    secondaryColor: '#7c3aed',
  },
  {
    id: 'computer-science',
    name: 'Computer Science',
    shortName: 'CS',
    description: 'Master algorithms, data structures, machine learning foundations, and system design.',
    topics: ['Algorithms & Complexity', 'Data Structures', 'Machine Learning', 'Database Systems'],
    levelDescriptions: {
      school: 'Learn logical thinking, programming basics, web fundamentals, and digital safety.',
      intermediate: 'Build skills in Python, flowcharts, arrays, SQL databases, and Boolean logic.',
      college: 'Master algorithms, data structures, machine learning foundations, and database systems.',
    },
    levelTopics: {
      school: ['Computational Thinking', 'Programming Basics', 'Internet & Digital Safety', 'Intro to Web Pages'],
      intermediate: ['Python Fundamentals', 'Arrays & Sorting', 'SQL & Databases', 'Boolean Logic & Networks'],
      college: ['Algorithms & Complexity', 'Data Structures', 'Machine Learning', 'Database Systems'],
    },
    imageUrl: '/src/assets/images/subject_cs_visual_1797861920328.jpg',
    gradientClass: 'from-blue-700 to-purple-700',
    accentColor: '#1d4ed8',
    secondaryColor: '#7e22ce',
  },
  {
    id: 'physics',
    name: 'Physics',
    shortName: 'Physics',
    description: 'Connect equations to reality through mechanics, electromagnetism, optics, and waves.',
    topics: ['Classical Mechanics', 'Electromagnetism', 'Waves & Optics', 'Quantum Basics'],
    levelDescriptions: {
      school: 'Understand motion, forces, simple machines, electricity, and sound with clear visuals.',
      intermediate: 'Tackle kinematics, laws of motion, electrostatics, ray optics, and modern physics.',
      college: 'Connect equations to reality through mechanics, electromagnetism, optics, and quantum basics.',
    },
    levelTopics: {
      school: ['Motion & Speed', 'Force & Friction', 'Electricity & Circuits', 'Sound & Reflection'],
      intermediate: ['Kinematics & Vectors', 'Electrostatics & Magnetism', 'Ray & Wave Optics', 'Modern Physics'],
      college: ['Classical Mechanics', 'Electromagnetism', 'Waves & Optics', 'Quantum Basics'],
    },
    imageUrl: '/src/assets/images/subject_physics_visual_1798007648457.jpg',
    gradientClass: 'from-sky-700 via-blue-700 to-indigo-800',
    accentColor: '#0284c7',
    secondaryColor: '#4338ca',
  },
  {
    id: 'history',
    name: 'World History',
    shortName: 'History',
    description: 'Analyze turning points, primary sources, economic shifts, and global civilizations.',
    topics: ['Scientific Revolution', 'Industrial Era', 'Modern Geopolitics', 'Renaissance Europe'],
    levelDescriptions: {
      school: 'Journey through ancient civilizations, cultural heritage, and key independence movements.',
      intermediate: 'Examine medieval trade, revolutions, world wars, and constitutional democracy.',
      college: 'Analyze turning points, primary sources, economic shifts, and global civilizations.',
    },
    levelTopics: {
      school: ['Ancient Civilizations', 'Medieval Kingdoms', 'Age of Exploration', 'Freedom Movements'],
      intermediate: ['Industrial Revolution', 'Nationalism in Europe', 'World Wars Era', 'Contemporary World'],
      college: ['Scientific Revolution', 'Industrial Era', 'Modern Geopolitics', 'Renaissance Europe'],
    },
    imageUrl: '/src/assets/images/subject_history_visual_1798007647249.jpg',
    gradientClass: 'from-indigo-800 via-purple-800 to-slate-900',
    accentColor: '#4338ca',
    secondaryColor: '#6d28d9',
  },
  {
    id: 'literature',
    name: 'Literature & Writing',
    shortName: 'Literature',
    description: 'Strengthen close reading, rhetorical analysis, thesis structure, and essay craft.',
    topics: ['Rhetorical Analysis', 'Literary Devices', 'Analytical Essays', 'World Classics'],
    levelDescriptions: {
      school: 'Grow vocabulary, grammar confidence, reading comprehension, and creative storytelling.',
      intermediate: 'Sharpen prose analysis, poetry appreciation, formal letters, and persuasive essays.',
      college: 'Strengthen close reading, rhetorical analysis, thesis structure, and essay craft.',
    },
    levelTopics: {
      school: ['Grammar Essentials', 'Reading Comprehension', 'Story Writing', 'Poetic Imagery'],
      intermediate: ['Prose & Drama Analysis', 'Formal Writing Skills', 'Poetry & Themes', 'Argumentative Essays'],
      college: ['Rhetorical Analysis', 'Literary Devices', 'Analytical Essays', 'World Classics'],
    },
    imageUrl: '/src/assets/images/subject_literature_visual_1798007645880.jpg',
    gradientClass: 'from-violet-700 via-purple-700 to-indigo-900',
    accentColor: '#7c3aed',
    secondaryColor: '#3730a3',
  },
];

export const HERO_IMAGE_URL = '/src/assets/images/studyai_hero_learning_1797861921005.jpg';
export const WELCOME_HERO_IMAGE_URL = '/src/assets/images/welcome_btech_ai_hero_1797956711270.jpg';
export const WELCOME_AI_CARD_URL = '/src/assets/images/welcome_ai_assistant_card_1797956714048.jpg';
export const QUIZ_TROPHY_IMAGE_URL = '/src/assets/images/quiz_trophy_achievement_1797956713068.jpg';
export const APP_WALLPAPER_URL = '/src/assets/images/studyai_ambient_wallpaper_1797957143771.jpg';
export const MASCOT_IMAGE_URL = '/src/assets/images/studyai_3d_mascot_1798003616065.jpg';
export const MEMORY_GARDEN_IMAGE_URL = '/src/assets/images/memory_garden_bloom_1798003616830.jpg';
export const LEARNING_UNIVERSE_IMAGE_URL = '/src/assets/images/learning_universe_banner_1798003617519.jpg';

export type EducationLevel = 'school' | 'intermediate' | 'college';

export const EDUCATION_LEVELS: ReadonlyArray<{
  id: EducationLevel;
  label: string;
  shortLabel: string;
  hint: string;
  defaultCoursePlaceholder: string;
}> = [
  {
    id: 'school',
    label: 'School Student',
    shortLabel: 'School',
    hint: 'Classes 6 to 10 · Foundations & concept clarity',
    defaultCoursePlaceholder: 'e.g., Class 10 · CBSE / State Board',
  },
  {
    id: 'intermediate',
    label: 'Intermediate / High School',
    shortLabel: 'Intermediate',
    hint: 'Classes 11 to 12 · Boards & entrance prep',
    defaultCoursePlaceholder: 'e.g., MPC 2nd Year / Class 12 Science',
  },
  {
    id: 'college',
    label: 'College / University',
    shortLabel: 'College',
    hint: 'B.Tech, B.Sc, Degree & semester exams',
    defaultCoursePlaceholder: 'e.g., B.Tech CSE · Year 2 Semester 3',
  },
];

export const AVATAR_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  emoji: string;
  bgClass: string;
}> = [
  { id: 'mascot', label: 'Owl Guide', emoji: 'mascot', bgClass: 'from-sky-500 to-violet-600' },
  { id: 'scholar', label: 'Scholar', emoji: '🎓', bgClass: 'from-blue-600 to-indigo-600' },
  { id: 'rocket', label: 'Explorer', emoji: '🚀', bgClass: 'from-indigo-500 to-purple-600' },
  { id: 'leaf', label: 'Grower', emoji: '🌿', bgClass: 'from-emerald-500 to-teal-600' },
  { id: 'book', label: 'Reader', emoji: '📘', bgClass: 'from-sky-600 to-blue-700' },
  { id: 'atom', label: 'Thinker', emoji: '⚛️', bgClass: 'from-violet-600 to-fuchsia-600' },
];

export function getTimeOfDayGreeting(hour: number = new Date().getHours()): {
  salutation: string;
  tagline: string;
} {
  if (hour >= 5 && hour < 12) {
    return {
      salutation: 'Good morning',
      tagline: 'Fresh focus, clear goals — let us build momentum today.',
    };
  }
  if (hour >= 12 && hour < 17) {
    return {
      salutation: 'Good afternoon',
      tagline: 'Ready to turn curiosity into steady mastery?',
    };
  }
  return {
    salutation: 'Good evening',
    tagline: 'A calm revision session now compounds into lasting recall.',
  };
}

export interface GamificationStats {
  xp: number;
  level: number;
  levelTitle: string;
  xpIntoLevel: number;
  xpForNextLevel: number;
  levelProgressPercent: number;
  gardenScore: number;
  gardenStage: {
    stage: number;
    label: string;
    description: string;
    nextMilestone: string;
    progressPercent: number;
  };
}

export function computeGamificationStats(input: {
  quizCount: number;
  highScoreQuizCount: number;
  completedPlans: number;
  contentCount: number;
  studyMinutes: number;
  streakDays: number;
  dailyChallengesDone: number;
}): GamificationStats {
  const xp =
    input.quizCount * 50 +
    input.highScoreQuizCount * 25 +
    input.completedPlans * 40 +
    input.contentCount * 30 +
    input.studyMinutes * 2 +
    input.dailyChallengesDone * 20;

  const xpPerLevel = 200;
  const level = Math.floor(xp / xpPerLevel) + 1;
  const xpIntoLevel = xp % xpPerLevel;
  const levelProgressPercent = Math.min(100, Math.round((xpIntoLevel / xpPerLevel) * 100));

  const levelTitle =
    level >= 10
      ? 'Grand Scholar'
      : level >= 7
        ? 'Master Learner'
        : level >= 5
          ? 'Focused Builder'
          : level >= 3
            ? 'Rising Explorer'
            : 'Curious Beginner';

  const gardenScore =
    input.quizCount * 2 +
    input.completedPlans * 2 +
    input.contentCount * 2 +
    input.dailyChallengesDone +
    Math.floor(input.studyMinutes / 15);

  const stage =
    gardenScore >= 24
      ? 5
      : gardenScore >= 16
        ? 4
        : gardenScore >= 9
          ? 3
          : gardenScore >= 3
            ? 2
            : 1;

  const stages = [
    {
      stage: 1,
      label: 'Seedbed',
      description: 'Plant your first revision seeds by completing a quiz, flashcard sprint, or note.',
      nextMilestone: 'Reach 3 garden points to sprout',
      target: 3,
      floor: 0,
    },
    {
      stage: 2,
      label: 'Young Sprouts',
      description: 'Your early revision habits are taking root nicely across your subjects.',
      nextMilestone: 'Reach 9 garden points to bud',
      target: 9,
      floor: 3,
    },
    {
      stage: 3,
      label: 'Budding Terrace',
      description: 'Consistent recall is shaping steady growth — keep watering weak concepts.',
      nextMilestone: 'Reach 16 garden points to bloom',
      target: 16,
      floor: 9,
    },
    {
      stage: 4,
      label: 'Blooming Garden',
      description: 'Lavender and ocean-blue blossoms are flourishing from your real revision streak.',
      nextMilestone: 'Reach 24 garden points for Full Sanctuary',
      target: 24,
      floor: 16,
    },
    {
      stage: 5,
      label: 'Full Sanctuary',
      description: 'A thriving learning sanctuary built through real assessments, plans, and active recall.',
      nextMilestone: 'Peak growth reached — keep tending your garden',
      target: 24,
      floor: 24,
    },
  ];

  const currentStage = stages[stage - 1];
  const progressPercent =
    stage === 5
      ? 100
      : Math.min(
          100,
          Math.max(
            0,
            Math.round(((gardenScore - currentStage.floor) / (currentStage.target - currentStage.floor)) * 100),
          ),
        );

  return {
    xp,
    level,
    levelTitle,
    xpIntoLevel,
    xpForNextLevel: xpPerLevel,
    levelProgressPercent,
    gardenScore,
    gardenStage: {
      stage: currentStage.stage,
      label: currentStage.label,
      description: currentStage.description,
      nextMilestone: currentStage.nextMilestone,
      progressPercent,
    },
  };
}

export type AppLanguage = 'en' | 'te' | 'hi' | 'ta';

export const LANGUAGE_OPTIONS: ReadonlyArray<{
  code: AppLanguage;
  label: string;
  nativeLabel: string;
  shortLabel: string;
  speechCode: string;
}> = [
  { code: 'en', label: 'English', nativeLabel: 'English', shortLabel: 'EN', speechCode: 'en-US' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు', shortLabel: 'తెలుగు', speechCode: 'te-IN' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', shortLabel: 'हिन्दी', speechCode: 'hi-IN' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', shortLabel: 'தமிழ்', speechCode: 'ta-IN' },
];

export function getLanguageMeta(lang: AppLanguage) {
  return LANGUAGE_OPTIONS.find((item) => item.code === lang) ?? LANGUAGE_OPTIONS[0];
}

export type ScoreMoodKey = 'happy' | 'medium' | 'dull' | 'low';

export interface ScoreMoodInfo {
  key: ScoreMoodKey;
  emoji: string;
  label: string;
  summary: string;
  textClass: string;
  bgClass: string;
  borderClass: string;
  strokeColor: string;
  barClass: string;
}

export function getScoreMood(scorePercent: number): ScoreMoodInfo {
  const safe = Math.max(0, Math.min(100, Math.round(scorePercent)));
  if (safe >= 80) {
    return {
      key: 'happy',
      emoji: '😄',
      label: 'Happy · Excellent',
      summary: 'Strong score — keep this momentum going!',
      textClass: 'text-emerald-700',
      bgClass: 'bg-emerald-50',
      borderClass: 'border-emerald-200',
      strokeColor: '#10b981',
      barClass: 'bg-emerald-500',
    };
  }
  if (safe >= 60) {
    return {
      key: 'medium',
      emoji: '🙂',
      label: 'Medium · Good',
      summary: 'Solid progress — a little practice pushes this higher.',
      textClass: 'text-indigo-700',
      bgClass: 'bg-indigo-50',
      borderClass: 'border-indigo-200',
      strokeColor: '#4f46e5',
      barClass: 'bg-indigo-500',
    };
  }
  if (safe >= 40) {
    return {
      key: 'dull',
      emoji: '😐',
      label: 'Dull · Needs Focus',
      summary: 'Room to improve — try a visual walkthrough and flashcards.',
      textClass: 'text-amber-700',
      bgClass: 'bg-amber-50',
      borderClass: 'border-amber-200',
      strokeColor: '#f59e0b',
      barClass: 'bg-amber-500',
    };
  }
  return {
    key: 'low',
    emoji: '😟',
    label: 'Low · Unhappy',
    summary: 'Do not worry — start with simple step-by-step basics.',
    textClass: 'text-rose-700',
    bgClass: 'bg-rose-50',
    borderClass: 'border-rose-200',
    strokeColor: '#e11d48',
    barClass: 'bg-rose-500',
  };
}

export type QuizAchievementTier = 'high' | 'medium' | 'support';

export interface QuizAchievementInfo {
  tier: QuizAchievementTier;
  title: string;
  headline: string;
  message: string;
  badgeText: string;
  textClass: string;
  bgClass: string;
  borderClass: string;
  ringColor: string;
  celebrate: boolean;
}

export function getQuizAchievement(scorePercent: number): QuizAchievementInfo {
  const safe = Math.max(0, Math.min(100, Math.round(scorePercent)));
  if (safe >= 71) {
    return {
      tier: 'high',
      title: 'High Performance',
      headline: 'Excellent Work! Keep Shining!',
      message: 'Outstanding mastery on this assessment. Try advancing a difficulty tier or exploring the next semester module.',
      badgeText: 'Gold Trophy · 71–100%',
      textClass: 'text-amber-800',
      bgClass: 'bg-gradient-to-br from-amber-50 via-yellow-50/70 to-white',
      borderClass: 'border-amber-300',
      ringColor: '#d97706',
      celebrate: true,
    };
  }
  if (safe >= 50) {
    return {
      tier: 'medium',
      title: 'Medium Performance',
      headline: 'Good Progress! You Are Improving!',
      message: 'Solid understanding across core concepts. One quick flashcard pass and a visual recap will lift this into High Performance.',
      badgeText: 'Silver Star · 50–70%',
      textClass: 'text-indigo-700',
      bgClass: 'bg-gradient-to-br from-indigo-50/80 via-slate-50 to-white',
      borderClass: 'border-indigo-200',
      ringColor: '#4f46e5',
      celebrate: false,
    };
  }
  return {
    tier: 'support',
    title: 'Needs Improvement',
    headline: 'Every Expert Was Once a Beginner. Keep Learning!',
    message: 'Take your time with each concept—try a simple visual explanation first, then retry a friendly beginner drill whenever you feel ready.',
    badgeText: 'Supportive Growth · Below 50%',
    textClass: 'text-sky-800',
    bgClass: 'bg-gradient-to-br from-sky-50 via-blue-50/50 to-white',
    borderClass: 'border-sky-200',
    ringColor: '#0284c7',
    celebrate: false,
  };
}

export function getPerformanceMotivation(
  attempts: ReadonlyArray<{ subjectName: string; topic: string; scorePercent: number }>,
  activeSubjectName: string,
): string {
  if (attempts.length === 0) {
    return `Ready when you are! Start a quick ${activeSubjectName} quiz or flip a few flashcards to build your personal progress insight.`;
  }
  const bySubject = new Map<string, number[]>();
  attempts.forEach((a) => {
    const list = bySubject.get(a.subjectName) ?? [];
    list.push(a.scorePercent);
    bySubject.set(a.subjectName, list);
  });
  let bestSubject = activeSubjectName;
  let bestAvg = -1;
  bySubject.forEach((scores, name) => {
    const avg = Math.round(scores.reduce((s, n) => s + n, 0) / scores.length);
    if (avg > bestAvg) {
      bestAvg = avg;
      bestSubject = name;
    }
  });
  const latest = attempts[0];
  if (bestAvg >= 71) {
    return `You are doing well in ${bestSubject} (${bestAvg}% avg). Keep practicing to master the remaining topics!`;
  }
  if (bestAvg >= 50) {
    return `Steady progress in ${bestSubject} (${bestAvg}% avg). A short review on ${latest.topic} will boost your confidence even further.`;
  }
  return `Every study session builds momentum! Try reviewing ${latest.topic} visually first, then practice at your own pace.`;
}

export interface BtechBranch {
  id: 'cse' | 'aiml' | 'ds' | 'ece' | 'eee' | 'mech' | 'civil' | 'other';
  code: string;
  name: string;
  mappedSubjectId: string;
}

export interface BtechSubject {
  code: string;
  name: string;
  credits: number;
  mappedSubjectId: string;
  isCustom?: boolean;
}

export type CustomBtechSyllabusMap = Record<string, BtechSubject[]>;

export interface BtechSemesterMeta {
  year: 1 | 2 | 3 | 4;
  yearLabel: string;
  semester: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  semesterLabel: string;
}

export const BTECH_SECTIONS = ['A', 'B', 'C', 'D'] as const;
export type BtechSection = (typeof BTECH_SECTIONS)[number];

export const BTECH_BRANCHES: ReadonlyArray<BtechBranch> = [
  { id: 'cse', code: 'CSE', name: 'Computer Science & Engg.', mappedSubjectId: 'computer-science' },
  { id: 'aiml', code: 'AI & ML', name: 'Artificial Intelligence & ML', mappedSubjectId: 'computer-science' },
  { id: 'ds', code: 'DS', name: 'Data Science', mappedSubjectId: 'computer-science' },
  { id: 'ece', code: 'ECE', name: 'Electronics & Comm. Engg.', mappedSubjectId: 'physics' },
  { id: 'eee', code: 'EEE', name: 'Electrical & Electronics Engg.', mappedSubjectId: 'physics' },
  { id: 'mech', code: 'MECH', name: 'Mechanical Engineering', mappedSubjectId: 'physics' },
  { id: 'civil', code: 'CIVIL', name: 'Civil Engineering', mappedSubjectId: 'science' },
  { id: 'other', code: 'OTHER', name: 'Other Engineering Branch', mappedSubjectId: 'mathematics' },
];

export const BTECH_SEMESTERS: ReadonlyArray<BtechSemesterMeta> = [
  { year: 1, yearLabel: '1st Year', semester: 1, semesterLabel: 'Semester 1 (1-1)' },
  { year: 1, yearLabel: '1st Year', semester: 2, semesterLabel: 'Semester 2 (1-2)' },
  { year: 2, yearLabel: '2nd Year', semester: 3, semesterLabel: 'Semester 3 (2-1)' },
  { year: 2, yearLabel: '2nd Year', semester: 4, semesterLabel: 'Semester 4 (2-2)' },
  { year: 3, yearLabel: '3rd Year', semester: 5, semesterLabel: 'Semester 5 (3-1)' },
  { year: 3, yearLabel: '3rd Year', semester: 6, semesterLabel: 'Semester 6 (3-2)' },
  { year: 4, yearLabel: 'Final Year (4th)', semester: 7, semesterLabel: 'Semester 7 (4-1)' },
  { year: 4, yearLabel: 'Final Year (4th)', semester: 8, semesterLabel: 'Semester 8 (4-2)' },
];

const BTECH_COMMON_FIRST_YEAR: Record<1 | 2, BtechSubject[]> = {
  1: [
    { code: 'MA101', name: 'Matrices & Calculus', credits: 4, mappedSubjectId: 'mathematics' },
    { code: 'PH102', name: 'Applied Physics', credits: 4, mappedSubjectId: 'physics' },
    { code: 'CS103', name: 'Programming for Problem Solving (C)', credits: 3, mappedSubjectId: 'computer-science' },
    { code: 'ME104', name: 'Engineering Graphics & CAD', credits: 3, mappedSubjectId: 'physics' },
    { code: 'EN105', name: 'Communicative English', credits: 2, mappedSubjectId: 'literature' },
  ],
  2: [
    { code: 'MA201', name: 'Differential Equations & Vector Calculus', credits: 4, mappedSubjectId: 'mathematics' },
    { code: 'CH202', name: 'Engineering Chemistry', credits: 4, mappedSubjectId: 'science' },
    { code: 'CS203', name: 'Python Programming & Basics', credits: 3, mappedSubjectId: 'computer-science' },
    { code: 'EE204', name: 'Basic Electrical Engineering', credits: 3, mappedSubjectId: 'physics' },
    { code: 'ES205', name: 'Environmental Science', credits: 2, mappedSubjectId: 'science' },
  ],
};

const BTECH_BRANCH_SUBJECTS: Record<BtechBranch['id'], Record<3 | 4 | 5 | 6 | 7 | 8, BtechSubject[]>> = {
  cse: {
    3: [
      { code: 'CS301', name: 'Data Structures & Algorithms', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'CS302', name: 'Discrete Mathematics', credits: 3, mappedSubjectId: 'mathematics' },
      { code: 'CS303', name: 'Digital Logic Design', credits: 3, mappedSubjectId: 'physics' },
      { code: 'CS304', name: 'Object-Oriented Programming (Java)', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'CS305', name: 'Computer Organization', credits: 3, mappedSubjectId: 'computer-science' },
    ],
    4: [
      { code: 'CS401', name: 'Operating Systems', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'CS402', name: 'Database Management Systems', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'CS403', name: 'Design & Analysis of Algorithms', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'CS404', name: 'Probability & Statistics', credits: 3, mappedSubjectId: 'mathematics' },
      { code: 'CS405', name: 'Software Engineering', credits: 3, mappedSubjectId: 'computer-science' },
    ],
    5: [
      { code: 'CS501', name: 'Computer Networks', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'CS502', name: 'Formal Languages & Automata Theory', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'CS503', name: 'Web Technologies & Full-Stack', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'CS504', name: 'Artificial Intelligence', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'CS505', name: 'Machine Learning', credits: 3, mappedSubjectId: 'computer-science' },
    ],
    6: [
      { code: 'CS601', name: 'Compiler Design', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'CS602', name: 'Cloud Computing', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'CS603', name: 'Cryptography & Network Security', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'CS604', name: 'Big Data Analytics', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'CS605', name: 'Distributed Systems', credits: 3, mappedSubjectId: 'computer-science' },
    ],
    7: [
      { code: 'CS701', name: 'Deep Learning & Neural Networks', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'CS702', name: 'Internet of Things (IoT)', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'CS703', name: 'DevOps & Microservices', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'CS704', name: 'Natural Language Processing', credits: 3, mappedSubjectId: 'computer-science' },
    ],
    8: [
      { code: 'CS801', name: 'System Design & Scalability', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'CS802', name: 'AI Ethics & Cyber Law', credits: 2, mappedSubjectId: 'history' },
      { code: 'CS803', name: 'Major Capstone Project', credits: 8, mappedSubjectId: 'computer-science' },
    ],
  },
  aiml: {
    3: [
      { code: 'AI301', name: 'Data Structures with Python', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'AI302', name: 'Linear Algebra for AI', credits: 4, mappedSubjectId: 'mathematics' },
      { code: 'AI303', name: 'Probability & Statistical Inference', credits: 3, mappedSubjectId: 'mathematics' },
      { code: 'AI304', name: 'Database Systems & SQL', credits: 3, mappedSubjectId: 'computer-science' },
    ],
    4: [
      { code: 'AI401', name: 'Foundations of Machine Learning', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'AI402', name: 'Operating Systems', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'AI403', name: 'Data Visualization & Mining', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'AI404', name: 'Artificial Intelligence Search & Logic', credits: 3, mappedSubjectId: 'computer-science' },
    ],
    5: [
      { code: 'AI501', name: 'Deep Learning', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'AI502', name: 'Computer Vision', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'AI503', name: 'Big Data & Spark', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'AI504', name: 'Optimization Techniques', credits: 3, mappedSubjectId: 'mathematics' },
    ],
    6: [
      { code: 'AI601', name: 'Natural Language Processing', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'AI602', name: 'Reinforcement Learning', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'AI603', name: 'MLOps & Model Deployment', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'AI604', name: 'Time Series Forecasting', credits: 3, mappedSubjectId: 'mathematics' },
    ],
    7: [
      { code: 'AI701', name: 'Generative AI & Transformers', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'AI702', name: 'Edge AI & Robotics', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'AI703', name: 'Explainable & Responsible AI', credits: 3, mappedSubjectId: 'computer-science' },
    ],
    8: [
      { code: 'AI801', name: 'Applied Data Science Seminar', credits: 2, mappedSubjectId: 'computer-science' },
      { code: 'AI802', name: 'AI Research & Major Project', credits: 8, mappedSubjectId: 'computer-science' },
    ],
  },
  ece: {
    3: [
      { code: 'EC301', name: 'Electronic Devices & Circuits', credits: 4, mappedSubjectId: 'physics' },
      { code: 'EC302', name: 'Signals & Systems', credits: 4, mappedSubjectId: 'mathematics' },
      { code: 'EC303', name: 'Digital System Design', credits: 3, mappedSubjectId: 'physics' },
      { code: 'EC304', name: 'Network Analysis & Synthesis', credits: 3, mappedSubjectId: 'physics' },
    ],
    4: [
      { code: 'EC401', name: 'Analog & Digital Communications', credits: 4, mappedSubjectId: 'physics' },
      { code: 'EC402', name: 'Electromagnetic Waves', credits: 4, mappedSubjectId: 'physics' },
      { code: 'EC403', name: 'Linear IC Applications', credits: 3, mappedSubjectId: 'physics' },
      { code: 'EC404', name: 'Random Variables & Stochastic Processes', credits: 3, mappedSubjectId: 'mathematics' },
    ],
    5: [
      { code: 'EC501', name: 'Microprocessors & Microcontrollers', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'EC502', name: 'Digital Signal Processing', credits: 4, mappedSubjectId: 'mathematics' },
      { code: 'EC503', name: 'Antennas & Wave Propagation', credits: 3, mappedSubjectId: 'physics' },
      { code: 'EC504', name: 'Control Systems', credits: 3, mappedSubjectId: 'mathematics' },
    ],
    6: [
      { code: 'EC601', name: 'VLSI Design', credits: 4, mappedSubjectId: 'physics' },
      { code: 'EC602', name: 'Embedded Systems', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'EC603', name: 'Microwave Engineering', credits: 3, mappedSubjectId: 'physics' },
      { code: 'EC604', name: 'Computer Networks', credits: 3, mappedSubjectId: 'computer-science' },
    ],
    7: [
      { code: 'EC701', name: 'Wireless & 5G Communications', credits: 4, mappedSubjectId: 'physics' },
      { code: 'EC702', name: 'Optical Fiber Communications', credits: 3, mappedSubjectId: 'physics' },
      { code: 'EC703', name: 'Image Processing & Vision', credits: 3, mappedSubjectId: 'computer-science' },
    ],
    8: [
      { code: 'EC801', name: 'Satellite & Radar Systems', credits: 3, mappedSubjectId: 'physics' },
      { code: 'EC802', name: 'Final Year Major Project', credits: 8, mappedSubjectId: 'physics' },
    ],
  },
  eee: {
    3: [
      { code: 'EE301', name: 'Electrical Circuit Analysis', credits: 4, mappedSubjectId: 'physics' },
      { code: 'EE302', name: 'Electrical Machines I', credits: 4, mappedSubjectId: 'physics' },
      { code: 'EE303', name: 'Electromagnetic Fields', credits: 3, mappedSubjectId: 'physics' },
      { code: 'EE304', name: 'Analog Electronics', credits: 3, mappedSubjectId: 'physics' },
    ],
    4: [
      { code: 'EE401', name: 'Electrical Machines II', credits: 4, mappedSubjectId: 'physics' },
      { code: 'EE402', name: 'Power Systems I', credits: 4, mappedSubjectId: 'physics' },
      { code: 'EE403', name: 'Control Systems', credits: 3, mappedSubjectId: 'mathematics' },
      { code: 'EE404', name: 'Electrical Measurements', credits: 3, mappedSubjectId: 'physics' },
    ],
    5: [
      { code: 'EE501', name: 'Power Electronics', credits: 4, mappedSubjectId: 'physics' },
      { code: 'EE502', name: 'Power Systems II', credits: 4, mappedSubjectId: 'physics' },
      { code: 'EE503', name: 'Microcontrollers & PLC', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'EE504', name: 'Signals & Systems', credits: 3, mappedSubjectId: 'mathematics' },
    ],
    6: [
      { code: 'EE601', name: 'Power System Protection', credits: 4, mappedSubjectId: 'physics' },
      { code: 'EE602', name: 'Electric Drives', credits: 3, mappedSubjectId: 'physics' },
      { code: 'EE603', name: 'Renewable Energy Systems', credits: 3, mappedSubjectId: 'science' },
      { code: 'EE604', name: 'High Voltage Engineering', credits: 3, mappedSubjectId: 'physics' },
    ],
    7: [
      { code: 'EE701', name: 'Smart Grids & FACTS', credits: 4, mappedSubjectId: 'physics' },
      { code: 'EE702', name: 'Electric Vehicles & Battery Tech', credits: 3, mappedSubjectId: 'science' },
      { code: 'EE703', name: 'Digital Power Control', credits: 3, mappedSubjectId: 'computer-science' },
    ],
    8: [
      { code: 'EE801', name: 'Power Quality & Energy Audit', credits: 3, mappedSubjectId: 'physics' },
      { code: 'EE802', name: 'Final Year Major Project', credits: 8, mappedSubjectId: 'physics' },
    ],
  },
  mech: {
    3: [
      { code: 'ME301', name: 'Engineering Thermodynamics', credits: 4, mappedSubjectId: 'science' },
      { code: 'ME302', name: 'Strength of Materials', credits: 4, mappedSubjectId: 'physics' },
      { code: 'ME303', name: 'Material Science & Metallurgy', credits: 3, mappedSubjectId: 'science' },
      { code: 'ME304', name: 'Production Technology', credits: 3, mappedSubjectId: 'physics' },
    ],
    4: [
      { code: 'ME401', name: 'Kinematics of Machinery', credits: 4, mappedSubjectId: 'physics' },
      { code: 'ME402', name: 'Fluid Mechanics & Hydraulic Machines', credits: 4, mappedSubjectId: 'physics' },
      { code: 'ME403', name: 'Thermal Engineering I', credits: 3, mappedSubjectId: 'science' },
      { code: 'ME404', name: 'Machine Drawing', credits: 3, mappedSubjectId: 'physics' },
    ],
    5: [
      { code: 'ME501', name: 'Dynamics of Machinery', credits: 4, mappedSubjectId: 'physics' },
      { code: 'ME502', name: 'Design of Machine Members', credits: 4, mappedSubjectId: 'physics' },
      { code: 'ME503', name: 'Heat Transfer', credits: 3, mappedSubjectId: 'science' },
      { code: 'ME504', name: 'Metrology & Machine Tools', credits: 3, mappedSubjectId: 'physics' },
    ],
    6: [
      { code: 'ME601', name: 'CAD / CAM & CNC', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'ME602', name: 'Finite Element Methods', credits: 3, mappedSubjectId: 'mathematics' },
      { code: 'ME603', name: 'Refrigeration & Air Conditioning', credits: 3, mappedSubjectId: 'science' },
      { code: 'ME604', name: 'Industrial Management', credits: 3, mappedSubjectId: 'history' },
    ],
    7: [
      { code: 'ME701', name: 'Robotics & Automation', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'ME702', name: 'Automobile Engineering', credits: 3, mappedSubjectId: 'physics' },
      { code: 'ME703', name: 'Additive Manufacturing (3D Printing)', credits: 3, mappedSubjectId: 'physics' },
    ],
    8: [
      { code: 'ME801', name: 'Operations Research', credits: 3, mappedSubjectId: 'mathematics' },
      { code: 'ME802', name: 'Final Year Major Project', credits: 8, mappedSubjectId: 'physics' },
    ],
  },
  civil: {
    3: [
      { code: 'CE301', name: 'Surveying & Geomatics', credits: 4, mappedSubjectId: 'mathematics' },
      { code: 'CE302', name: 'Strength of Materials I', credits: 4, mappedSubjectId: 'physics' },
      { code: 'CE303', name: 'Building Materials & Construction', credits: 3, mappedSubjectId: 'science' },
      { code: 'CE304', name: 'Engineering Geology', credits: 3, mappedSubjectId: 'science' },
    ],
    4: [
      { code: 'CE401', name: 'Structural Analysis I', credits: 4, mappedSubjectId: 'physics' },
      { code: 'CE402', name: 'Hydraulics & Hydraulic Machinery', credits: 4, mappedSubjectId: 'physics' },
      { code: 'CE403', name: 'Concrete Technology', credits: 3, mappedSubjectId: 'science' },
      { code: 'CE404', name: 'Probability & Statistics', credits: 3, mappedSubjectId: 'mathematics' },
    ],
    5: [
      { code: 'CE501', name: 'Design of Reinforced Concrete Structures', credits: 4, mappedSubjectId: 'physics' },
      { code: 'CE502', name: 'Geotechnical Engineering', credits: 4, mappedSubjectId: 'science' },
      { code: 'CE503', name: 'Hydrology & Water Resources', credits: 3, mappedSubjectId: 'science' },
      { code: 'CE504', name: 'Transportation Engineering', credits: 3, mappedSubjectId: 'physics' },
    ],
    6: [
      { code: 'CE601', name: 'Design of Steel Structures', credits: 4, mappedSubjectId: 'physics' },
      { code: 'CE602', name: 'Environmental Engineering', credits: 3, mappedSubjectId: 'science' },
      { code: 'CE603', name: 'Foundation Engineering', credits: 3, mappedSubjectId: 'science' },
      { code: 'CE604', name: 'Estimation & Costing', credits: 3, mappedSubjectId: 'mathematics' },
    ],
    7: [
      { code: 'CE701', name: 'Remote Sensing & GIS', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'CE702', name: 'Prestressed Concrete', credits: 3, mappedSubjectId: 'physics' },
      { code: 'CE703', name: 'Construction Project Management', credits: 3, mappedSubjectId: 'history' },
    ],
    8: [
      { code: 'CE801', name: 'Earthquake Resistant Design', credits: 3, mappedSubjectId: 'physics' },
      { code: 'CE802', name: 'Final Year Major Project', credits: 8, mappedSubjectId: 'science' },
    ],
  },
  ds: {
    3: [
      { code: 'DS301', name: 'Data Structures & Algorithms', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'DS302', name: 'Probability & Statistics for Data Science', credits: 4, mappedSubjectId: 'mathematics' },
      { code: 'DS303', name: 'Database Management Systems', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'DS304', name: 'Python for Data Analysis', credits: 3, mappedSubjectId: 'computer-science' },
    ],
    4: [
      { code: 'DS401', name: 'Exploratory Data Analysis & Visualization', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'DS402', name: 'Linear Algebra & Matrix Methods', credits: 3, mappedSubjectId: 'mathematics' },
      { code: 'DS403', name: 'Data Warehousing & Mining', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'DS404', name: 'Operating Systems', credits: 3, mappedSubjectId: 'computer-science' },
    ],
    5: [
      { code: 'DS501', name: 'Statistical Machine Learning', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'DS502', name: 'Big Data Processing (Hadoop & Spark)', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'DS503', name: 'Time Series & Forecasting', credits: 3, mappedSubjectId: 'mathematics' },
      { code: 'DS504', name: 'NoSQL & Distributed Databases', credits: 3, mappedSubjectId: 'computer-science' },
    ],
    6: [
      { code: 'DS601', name: 'Deep Learning for Data Science', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'DS602', name: 'Natural Language Analytics', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'DS603', name: 'Cloud Data Engineering', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'DS604', name: 'Business Intelligence & Dashboards', credits: 3, mappedSubjectId: 'computer-science' },
    ],
    7: [
      { code: 'DS701', name: 'Applied Generative AI & LLMs', credits: 4, mappedSubjectId: 'computer-science' },
      { code: 'DS702', name: 'Data Governance, Privacy & Ethics', credits: 3, mappedSubjectId: 'history' },
      { code: 'DS703', name: 'Recommender Systems', credits: 3, mappedSubjectId: 'computer-science' },
    ],
    8: [
      { code: 'DS801', name: 'Decision Analytics Seminar', credits: 2, mappedSubjectId: 'mathematics' },
      { code: 'DS802', name: 'Data Science Capstone Project', credits: 8, mappedSubjectId: 'computer-science' },
    ],
  },
  other: {
    3: [
      { code: 'GE301', name: 'Engineering Mathematics III', credits: 4, mappedSubjectId: 'mathematics' },
      { code: 'GE302', name: 'Core Branch Foundation I', credits: 4, mappedSubjectId: 'science' },
      { code: 'GE303', name: 'Measurement & Instrumentation', credits: 3, mappedSubjectId: 'physics' },
      { code: 'GE304', name: 'Technical Communication', credits: 2, mappedSubjectId: 'literature' },
    ],
    4: [
      { code: 'GE401', name: 'Numerical Methods & Statistics', credits: 4, mappedSubjectId: 'mathematics' },
      { code: 'GE402', name: 'Core Branch Foundation II', credits: 4, mappedSubjectId: 'physics' },
      { code: 'GE403', name: 'Material & Process Fundamentals', credits: 3, mappedSubjectId: 'science' },
      { code: 'GE404', name: 'Programming & Simulation Tools', credits: 3, mappedSubjectId: 'computer-science' },
    ],
    5: [
      { code: 'GE501', name: 'Systems & Control Basics', credits: 4, mappedSubjectId: 'mathematics' },
      { code: 'GE502', name: 'Applied Design & Analysis', credits: 4, mappedSubjectId: 'physics' },
      { code: 'GE503', name: 'Core Elective I', credits: 3, mappedSubjectId: 'science' },
      { code: 'GE504', name: 'Engineering Economics', credits: 3, mappedSubjectId: 'history' },
    ],
    6: [
      { code: 'GE601', name: 'Optimization & Operations', credits: 4, mappedSubjectId: 'mathematics' },
      { code: 'GE602', name: 'Core Elective II', credits: 3, mappedSubjectId: 'science' },
      { code: 'GE603', name: 'Sustainability & Green Tech', credits: 3, mappedSubjectId: 'science' },
      { code: 'GE604', name: 'Data Analytics for Engineers', credits: 3, mappedSubjectId: 'computer-science' },
    ],
    7: [
      { code: 'GE701', name: 'Advanced Seminar & Research', credits: 3, mappedSubjectId: 'literature' },
      { code: 'GE702', name: 'Open Elective / Interdisciplinary', credits: 3, mappedSubjectId: 'computer-science' },
      { code: 'GE703', name: 'Project Management', credits: 3, mappedSubjectId: 'history' },
    ],
    8: [
      { code: 'GE801', name: 'Professional Ethics & Law', credits: 2, mappedSubjectId: 'history' },
      { code: 'GE802', name: 'Final Year Major Project', credits: 8, mappedSubjectId: 'physics' },
    ],
  },
};

export function getSyllabusStorageKey(
  branchId: BtechBranch['id'],
  semester: BtechSemesterMeta['semester'],
): string {
  return `${branchId}::sem-${semester}`;
}

export function getBtechSubjects(
  branchId: BtechBranch['id'],
  semester: BtechSemesterMeta['semester'],
  customMap?: CustomBtechSyllabusMap,
): BtechSubject[] {
  const key = getSyllabusStorageKey(branchId, semester);
  if (customMap && Array.isArray(customMap[key])) {
    return customMap[key];
  }
  if (semester === 1 || semester === 2) {
    return BTECH_COMMON_FIRST_YEAR[semester];
  }
  return BTECH_BRANCH_SUBJECTS[branchId][semester];
}

export interface BtechClassPreference {
  branchId: BtechBranch['id'];
  year: 1 | 2 | 3 | 4;
  semester: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  section: BtechSection;
}

export const DEFAULT_BTECH_CLASS: BtechClassPreference = {
  branchId: 'cse',
  year: 1,
  semester: 1,
  section: 'A',
};
export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';
export type StudyPlanPriority = 'high' | 'medium' | 'low';
export type StudyPlanStatus = 'pending' | 'in_progress' | 'completed';
export type TeachingStyle = 'simple' | 'step_by_step' | 'examples';
export type ContentType =
  | 'notes'
  | 'summary'
  | 'question_paper'
  | 'explanation'
  | 'revision_sheet';
export type MasteryBand = 'weak' | 'average' | 'strong';

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  conceptTag: string;
}

export interface GeneratedQuiz {
  title: string;
  subjectId: string;
  subjectName: string;
  topic: string;
  difficulty: DifficultyLevel;
  questions: QuizQuestion[];
}

export interface QuizEvaluationResult {
  totalQuestions: number;
  correctCount: number;
  incorrectCount?: number;
  answeredCount?: number;
  unansweredCount?: number;
  scorePercent: number;
  accuracyPercent?: number;
  aiFeedback: string;
  strengths: string[];
  weaknesses: string[];
  questionNotes: Array<{
    id: string;
    isCorrect: boolean;
    selectedIndex: number;
    correctIndex: number;
    coachingNote: string;
  }>;
}

export interface GeneratedRecommendation {
  title: string;
  focusArea: string;
  summary: string;
  priority: StudyPlanPriority;
  estimatedMinutes: number;
  actionSteps: string[];
}

export interface VisualDiagramNode {
  id: string;
  step: number;
  title: string;
  shortLabel: string;
  description: string;
  example: string;
}

export interface GeneratedVisualLesson {
  title: string;
  subjectId: string;
  topic: string;
  language: AppLanguage;
  simpleExplanation: string;
  analogy: string;
  keyFormulaOrRule?: string;
  workedExample: string;
  nodes: VisualDiagramNode[];
  checkQuestion?: string;
  checkAnswer?: string;
}

export interface GeneratedContentResult {
  title: string;
  subjectId: string;
  subjectName: string;
  contentType: ContentType;
  topic: string;
  difficulty: DifficultyLevel;
  language: AppLanguage;
  body: string;
}

export interface GeneratedRoadmapPhase {
  phaseNumber: number;
  title: string;
  objective: string;
  focusTopics: string[];
  tasks: string[];
  estimatedHours: number;
  targetMastery: number;
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  hint: string;
}

export interface GeneratedFlashcardDeck {
  title: string;
  subjectId: string;
  subjectName: string;
  topic: string;
  language: AppLanguage;
  cards: FlashcardItem[];
}

export type DocumentAnalysisMode =
  | 'summary'
  | 'notes'
  | 'questions'
  | 'explain'
  | 'roadmap';

export interface DocumentAnalysisResult {
  title: string;
  mode: DocumentAnalysisMode;
  language: AppLanguage;
  output: string;
  phases?: GeneratedRoadmapPhase[];
}

export interface TopicMasteryRow {
  topic: string;
  subjectId: string;
  subjectName: string;
  avgScore: number;
  attempts: number;
  lastScore: number;
  band: MasteryBand;
}

export function getSubjectById(
  subjectId: string,
  allSubjects: SubjectDefinition[] = SUBJECTS,
): SubjectDefinition {
  return (
    allSubjects.find((s) => s.id === subjectId) ??
    SUBJECTS.find((s) => s.id === subjectId) ??
    allSubjects[0] ??
    SUBJECTS[0]
  );
}

export function getTopicsForSubjectLevel(
  subject: SubjectDefinition,
  level: EducationLevel = 'college',
): string[] {
  if (subject.levelTopics && subject.levelTopics[level]?.length) {
    return subject.levelTopics[level];
  }
  return subject.topics;
}

export function getDescriptionForSubjectLevel(
  subject: SubjectDefinition,
  level: EducationLevel = 'college',
): string {
  if (subject.levelDescriptions && subject.levelDescriptions[level]) {
    return subject.levelDescriptions[level];
  }
  return subject.description;
}

export interface CustomSubjectInput {
  id: string;
  name: string;
  shortName?: string;
  description?: string;
  topics: string[];
  accentColor?: string;
}

export function buildCustomSubjectDefinition(item: CustomSubjectInput): SubjectDefinition {
  const accent = item.accentColor || '#4f46e5';
  return {
    id: item.id,
    name: item.name,
    shortName: (item.shortName || item.name).slice(0, 14),
    description:
      item.description?.trim() ||
      `Custom learning path covering ${item.topics.slice(0, 3).join(', ')}.`,
    topics: item.topics.length > 0 ? item.topics : ['Foundations', 'Core Concepts', 'Practice Review'],
    imageUrl: null,
    gradientClass: 'from-blue-600 via-indigo-600 to-violet-700',
    accentColor: accent,
    secondaryColor: '#7c3aed',
    isCustom: true,
  };
}

export interface SubjectMilestone {
  id: string;
  title: string;
  desc: string;
  unlocked: boolean;
}

export interface SubjectRealProgress {
  topics: string[];
  totalTopics: number;
  completedCount: number;
  completionPercent: number;
  quizCount: number;
  avgScore: number | null;
  bestScore: number | null;
  topicQuizMap: Record<string, { attempts: number; avgScore: number; bestScore: number }>;
  recommendedTopic: string;
  recommendedReason: string;
  status: 'not_started' | 'in_progress' | 'needs_focus' | 'completed';
  milestones: SubjectMilestone[];
}

export function computeSubjectRealProgress(params: {
  subject: SubjectDefinition;
  level: EducationLevel;
  completedTopics: string[];
  attempts: Array<{ subjectId: string; topic: string; scorePercent: number }>;
}): SubjectRealProgress {
  const { subject, level, completedTopics, attempts } = params;
  const topics = getTopicsForSubjectLevel(subject, level);
  const completedSet = new Set(completedTopics.map((t) => t.trim().toLowerCase()));
  const completedCount = topics.filter((t) => completedSet.has(t.trim().toLowerCase())).length;
  const totalTopics = topics.length;
  const completionPercent =
    totalTopics > 0 ? Math.round((completedCount / totalTopics) * 100) : 0;

  const subjectAttempts = attempts.filter((a) => a.subjectId === subject.id);
  const quizCount = subjectAttempts.length;
  const avgScore =
    quizCount > 0
      ? Math.round(subjectAttempts.reduce((sum, a) => sum + a.scorePercent, 0) / quizCount)
      : null;
  const bestScore =
    quizCount > 0 ? Math.max(...subjectAttempts.map((a) => a.scorePercent)) : null;

  const topicQuizMap: Record<string, { attempts: number; avgScore: number; bestScore: number }> = {};
  for (const topic of topics) {
    const key = topic.trim().toLowerCase();
    const matches = subjectAttempts.filter((a) => {
      const att = a.topic.trim().toLowerCase();
      return att === key || att.includes(key) || key.includes(att);
    });
    if (matches.length > 0) {
      topicQuizMap[topic] = {
        attempts: matches.length,
        avgScore: Math.round(matches.reduce((s, m) => s + m.scorePercent, 0) / matches.length),
        bestScore: Math.max(...matches.map((m) => m.scorePercent)),
      };
    }
  }

  // Real-data recommended next topic:
  // 1. Lowest scoring weak topic (<60%), 2. Lowest scoring <80%, 3. First incomplete topic, 4. First topic for review
  const scoredTopics = topics
    .filter((t) => Boolean(topicQuizMap[t]))
    .sort((a, b) => topicQuizMap[a].avgScore - topicQuizMap[b].avgScore);
  const weakest = scoredTopics[0];
  const firstIncomplete = topics.find((t) => !completedSet.has(t.trim().toLowerCase()));

  let recommendedTopic = topics[0] ?? subject.name;
  let recommendedReason = 'Start here to begin your learning path and unlock progress tracking.';

  if (weakest && topicQuizMap[weakest].avgScore < 60) {
    recommendedTopic = weakest;
    recommendedReason = `Based on your ${topicQuizMap[weakest].avgScore}% quiz average — revisiting this topic boosts mastery fastest.`;
  } else if (weakest && topicQuizMap[weakest].avgScore < 80) {
    recommendedTopic = weakest;
    recommendedReason = `You are at ${topicQuizMap[weakest].avgScore}% here — one focused revision can lift it into strong mastery.`;
  } else if (firstIncomplete) {
    recommendedTopic = firstIncomplete;
    recommendedReason =
      completedCount > 0 || quizCount > 0
        ? 'Next chapter in your learning path based on your current progress.'
        : 'Recommended starting chapter for your selected education level.';
  } else if (totalTopics > 0) {
    recommendedTopic = topics[0];
    recommendedReason = 'All chapters completed! Revisit any topic or take a mastery quiz to stay sharp.';
  }

  let status: SubjectRealProgress['status'] = 'not_started';
  if (totalTopics > 0 && completedCount === totalTopics) {
    status = 'completed';
  } else if (avgScore !== null && avgScore < 60) {
    status = 'needs_focus';
  } else if (completedCount > 0 || quizCount > 0) {
    status = 'in_progress';
  }

  const milestones: SubjectMilestone[] = [
    {
      id: 'first-step',
      title: 'First Step',
      desc: 'Complete 1 topic in this subject',
      unlocked: completedCount >= 1,
    },
    {
      id: 'halfway',
      title: 'Halfway Explorer',
      desc: 'Complete at least 50% of topics',
      unlocked: totalTopics > 0 && completedCount >= Math.ceil(totalTopics / 2),
    },
    {
      id: 'chapter-master',
      title: 'Path Finisher',
      desc: 'Complete all topics in this subject',
      unlocked: totalTopics > 0 && completedCount === totalTopics,
    },
    {
      id: 'first-quiz',
      title: 'Quiz Starter',
      desc: 'Complete 1 assessment in this subject',
      unlocked: quizCount >= 1,
    },
    {
      id: 'sharp-scorer',
      title: 'Sharp Scorer',
      desc: 'Score 80%+ on a subject quiz',
      unlocked: bestScore !== null && bestScore >= 80,
    },
    {
      id: 'perfect-recall',
      title: 'Perfect Recall',
      desc: 'Achieve 100% in a subject quiz',
      unlocked: bestScore === 100,
    },
  ];

  return {
    topics,
    totalTopics,
    completedCount,
    completionPercent,
    quizCount,
    avgScore,
    bestScore,
    topicQuizMap,
    recommendedTopic,
    recommendedReason,
    status,
    milestones,
  };
}

export function classifyMastery(scorePercent: number): MasteryBand {
  if (scorePercent < 60) return 'weak';
  if (scorePercent < 80) return 'average';
  return 'strong';
}

export function computeTopicMastery(
  attempts: Array<{
    subjectId: string;
    subjectName: string;
    topic: string;
    scorePercent: number;
    weaknesses?: string[];
    strengths?: string[];
  }>,
): TopicMasteryRow[] {
  const map = new Map<
    string,
    {
      topic: string;
      subjectId: string;
      subjectName: string;
      scores: number[];
    }
  >();

  attempts.forEach((a) => {
    const key = `${a.subjectId}::${a.topic.trim().toLowerCase()}`;
    const existing = map.get(key) ?? {
      topic: a.topic.trim(),
      subjectId: a.subjectId,
      subjectName: a.subjectName,
      scores: [],
    };
    existing.scores.push(a.scorePercent);
    map.set(key, existing);
  });

  return Array.from(map.values())
    .map((entry) => {
      const avgScore = Math.round(
        entry.scores.reduce((s, v) => s + v, 0) / entry.scores.length,
      );
      return {
        topic: entry.topic,
        subjectId: entry.subjectId,
        subjectName: entry.subjectName,
        avgScore,
        attempts: entry.scores.length,
        lastScore: entry.scores[0],
        band: classifyMastery(avgScore),
      };
    })
    .sort((a, b) => a.avgScore - b.avgScore);
}

export const MAX_TUTOR_HISTORY_MESSAGES = 12;
export const MAX_TUTOR_HISTORY_CONTENT_LENGTH = 6000;

export interface TutorHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export function sanitizeTutorHistory(
  turns: TutorHistoryTurn[],
  maxTurns: number = MAX_TUTOR_HISTORY_MESSAGES,
  maxContentLength: number = MAX_TUTOR_HISTORY_CONTENT_LENGTH,
): TutorHistoryTurn[] {
  const safeMaxTurns = Math.max(0, Math.min(maxTurns, MAX_TUTOR_HISTORY_MESSAGES));
  const safeMaxLen = Math.max(100, Math.min(maxContentLength, MAX_TUTOR_HISTORY_CONTENT_LENGTH));
  if (safeMaxTurns === 0 || !Array.isArray(turns)) return [];

  return turns
    .map((turn) => ({
      role: turn.role,
      content: typeof turn.content === 'string' ? turn.content.trim() : '',
    }))
    .filter((turn) => turn.content.length > 0)
    .slice(-safeMaxTurns)
    .map((turn) => {
      const cleaned = turn.content;
      if (cleaned.length <= safeMaxLen) {
        return { role: turn.role, content: cleaned };
      }
      // Keep both the opening framing and the trailing conclusion/question of long messages.
      const marker = '\n…\n';
      const remaining = safeMaxLen - marker.length;
      const headLen = Math.floor(remaining * 0.4);
      const tailLen = remaining - headLen;
      const truncated = `${cleaned.slice(0, headLen).trimEnd()}${marker}${cleaned.slice(cleaned.length - tailLen).trimStart()}`;
      return {
        role: turn.role,
        content: truncated.slice(0, safeMaxLen),
      };
    });
}
