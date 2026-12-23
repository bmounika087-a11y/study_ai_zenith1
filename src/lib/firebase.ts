import type {
  AppLanguage,
  ContentType,
  DifficultyLevel,
  DocumentAnalysisMode,
  EducationLevel,
  StudyPlanPriority,
  StudyPlanStatus,
  VisualDiagramNode,
} from '../shared/catalog';

export const LOCAL_STUDENT_UID = 'student-local';
const STORAGE_KEY = 'studyai_local_workspace_v1';
const PROFILES_INDEX_KEY = 'studyai_local_profiles_v1';
const ACTIVE_PROFILE_KEY = 'studyai_active_profile_id_v1';

export interface LocalProfileSummary {
  id: string;
  displayName: string;
  updatedAtMs: number;
}

function storageKeyForProfile(profileId: string): string {
  if (!profileId || profileId === LOCAL_STUDENT_UID) return STORAGE_KEY;
  return `studyai_local_workspace_${profileId}`;
}

export function getActiveLocalProfileId(): string {
  if (typeof window === 'undefined') return LOCAL_STUDENT_UID;
  try {
    const saved = window.localStorage.getItem(ACTIVE_PROFILE_KEY);
    if (saved && /^[a-zA-Z0-9_-]{1,64}$/.test(saved)) return saved;
  } catch {
    // Ignore storage read errors in restricted privacy contexts.
  }
  return LOCAL_STUDENT_UID;
}

function readProfilesIndex(): LocalProfileSummary[] {
  if (typeof window === 'undefined') {
    return [{ id: LOCAL_STUDENT_UID, displayName: 'Student', updatedAtMs: Date.now() }];
  }
  try {
    const raw = window.localStorage.getItem(PROFILES_INDEX_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        const clean = parsed
          .filter(
            (item): item is LocalProfileSummary =>
              Boolean(item) &&
              typeof (item as LocalProfileSummary).id === 'string' &&
              /^[a-zA-Z0-9_-]{1,64}$/.test((item as LocalProfileSummary).id),
          )
          .map((item) => ({
            id: item.id,
            displayName: String(item.displayName || 'Student').trim().slice(0, 60) || 'Student',
            updatedAtMs: Number(item.updatedAtMs) || Date.now(),
          }));
        if (clean.length > 0) return clean;
      }
    }
  } catch {
    // Ignore storage errors.
  }
  return [{ id: LOCAL_STUDENT_UID, displayName: 'Student', updatedAtMs: Date.now() }];
}

function writeProfilesIndex(profiles: LocalProfileSummary[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROFILES_INDEX_KEY, JSON.stringify(profiles.slice(0, 12)));
  } catch {
    // Ignore quota errors.
  }
}

export function listLocalProfiles(): LocalProfileSummary[] {
  return readProfilesIndex();
}

export function switchLocalProfile(profileId: string): StudentProfileDoc {
  const safeId = /^[a-zA-Z0-9_-]{1,64}$/.test(profileId) ? profileId : LOCAL_STUDENT_UID;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ACTIVE_PROFILE_KEY, safeId);
    } catch {
      // Ignore storage errors.
    }
  }
  return getOrCreateLocalProfile();
}

export function createLocalProfile(displayName: string): StudentProfileDoc {
  const safeName = displayName.trim().slice(0, 60) || 'Student';
  const id = makeId('stu');
  const now = Date.now();
  const profiles = readProfilesIndex();
  writeProfilesIndex([...profiles, { id, displayName: safeName, updatedAtMs: now }]);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ACTIVE_PROFILE_KEY, id);
    } catch {
      // Ignore storage errors.
    }
  }
  const workspace = createDefaultWorkspace(id, safeName);
  writeWorkspace(workspace);
  return toProfileDoc(workspace.profile);
}

export function deleteLocalProfile(profileId: string): StudentProfileDoc {
  const safeId = profileId.trim();
  const remaining = readProfilesIndex().filter((p) => p.id !== safeId);
  const nextList =
    remaining.length > 0
      ? remaining
      : [{ id: LOCAL_STUDENT_UID, displayName: 'Student', updatedAtMs: Date.now() }];
  writeProfilesIndex(nextList);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(storageKeyForProfile(safeId));
      if (getActiveLocalProfileId() === safeId) {
        window.localStorage.setItem(ACTIVE_PROFILE_KEY, nextList[0].id);
      }
    } catch {
      // Ignore storage errors.
    }
  }
  return getOrCreateLocalProfile();
}

export function clearActiveLocalWorkspace(): StudentProfileDoc {
  const activeId = getActiveLocalProfileId();
  const existingName = readWorkspace().profile.displayName || 'Student';
  const fresh = createDefaultWorkspace(activeId, existingName);
  writeWorkspace(fresh);
  return toProfileDoc(fresh.profile);
}

export interface LocalTimestamp {
  seconds: number;
  nanoseconds: number;
  toMillis: () => number;
  toDate: () => Date;
}

function makeTimestamp(ms: number = Date.now()): LocalTimestamp {
  const safeMs = Number.isFinite(ms) ? ms : Date.now();
  return {
    seconds: Math.floor(safeMs / 1000),
    nanoseconds: Math.floor((safeMs % 1000) * 1_000_000),
    toMillis: () => safeMs,
    toDate: () => new Date(safeMs),
  };
}

function hydrateTimestamp(value: unknown): LocalTimestamp | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return makeTimestamp(value);
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return makeTimestamp(parsed);
  }
  if (value && typeof value === 'object' && 'seconds' in value) {
    const seconds = Number((value as { seconds?: unknown }).seconds);
    if (Number.isFinite(seconds)) return makeTimestamp(seconds * 1000);
  }
  return null;
}

function makeId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

export interface CustomSubjectRecord {
  id: string;
  name: string;
  shortName: string;
  description: string;
  topics: string[];
  accentColor: string;
  createdAtMs: number;
}

export interface StudentProfileDoc {
  uid: string;
  displayName: string;
  photoURL?: string;
  selectedSubjectId: string;
  selectedSubjectIds?: string[];
  customSubjects?: CustomSubjectRecord[];
  completedTopics?: Record<string, string[]>;
  learningGoal: string;
  preferredLanguage?: AppLanguage;
  educationLevel?: EducationLevel;
  courseLabel?: string;
  avatarEmoji?: string;
  dailyGoalMinutes?: number;
  companionEnabled?: boolean;
  streakDays: number;
  totalStudyMinutes: number;
  createdAt: LocalTimestamp | null;
  updatedAt: LocalTimestamp | null;
}

export interface TutorMessageDoc {
  id: string;
  ownerId: string;
  subjectId: string;
  role: 'user' | 'assistant';
  content: string;
  topic?: string;
  language?: AppLanguage;
  createdAt: LocalTimestamp | null;
}

export interface QuizAttemptDoc {
  id: string;
  ownerId: string;
  subjectId: string;
  subjectName: string;
  topic: string;
  difficulty: DifficultyLevel;
  totalQuestions: number;
  correctCount: number;
  scorePercent: number;
  durationSeconds: number;
  strengths: string[];
  weaknesses: string[];
  aiFeedback: string;
  language?: AppLanguage;
  createdAt: LocalTimestamp | null;
}

export interface StudyPlanDoc {
  id: string;
  ownerId: string;
  subjectId: string;
  title: string;
  focusArea: string;
  summary: string;
  priority: StudyPlanPriority;
  estimatedMinutes: number;
  status: StudyPlanStatus;
  actionSteps: string[];
  createdAt: LocalTimestamp | null;
  updatedAt: LocalTimestamp | null;
}

export interface GeneratedContentDoc {
  id: string;
  ownerId: string;
  subjectId: string;
  subjectName: string;
  contentType: ContentType;
  topic: string;
  title: string;
  difficulty: DifficultyLevel;
  language: AppLanguage;
  body: string;
  createdAt: LocalTimestamp | null;
}

export interface VisualLessonDoc {
  id: string;
  ownerId: string;
  subjectId: string;
  topic: string;
  title: string;
  language: AppLanguage;
  simpleExplanation: string;
  analogy: string;
  keyFormulaOrRule?: string;
  workedExample: string;
  nodes: VisualDiagramNode[];
  createdAt: LocalTimestamp | null;
}

export interface RoadmapMilestoneDoc {
  id: string;
  ownerId: string;
  subjectId: string;
  phaseNumber: number;
  title: string;
  objective: string;
  focusTopics: string[];
  tasks: string[];
  estimatedHours: number;
  targetMastery: number;
  language: AppLanguage;
  status: StudyPlanStatus;
  createdAt: LocalTimestamp | null;
  updatedAt: LocalTimestamp | null;
}

export interface DocumentRecordDoc {
  id: string;
  ownerId: string;
  subjectId: string;
  subjectName: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  mode: DocumentAnalysisMode;
  title: string;
  output: string;
  language: AppLanguage;
  createdAt: LocalTimestamp | null;
}

interface StoredWorkspace {
  profile: Omit<StudentProfileDoc, 'createdAt' | 'updatedAt'> & {
    createdAtMs: number;
    updatedAtMs: number;
  };
  tutorMessages: Array<Omit<TutorMessageDoc, 'createdAt'> & { createdAtMs: number }>;
  quizAttempts: Array<Omit<QuizAttemptDoc, 'createdAt'> & { createdAtMs: number }>;
  studyPlans: Array<
    Omit<StudyPlanDoc, 'createdAt' | 'updatedAt'> & {
      createdAtMs: number;
      updatedAtMs: number;
    }
  >;
  generatedContent: Array<Omit<GeneratedContentDoc, 'createdAt'> & { createdAtMs: number }>;
  visualLessons: Array<Omit<VisualLessonDoc, 'createdAt'> & { createdAtMs: number }>;
  roadmaps: Array<
    Omit<RoadmapMilestoneDoc, 'createdAt' | 'updatedAt'> & {
      createdAtMs: number;
      updatedAtMs: number;
    }
  >;
  documents: Array<Omit<DocumentRecordDoc, 'createdAt'> & { createdAtMs: number }>;
}

function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function createDefaultWorkspace(
  profileId: string = LOCAL_STUDENT_UID,
  displayName: string = 'Student',
): StoredWorkspace {
  const now = Date.now();
  return {
    profile: {
      uid: profileId || LOCAL_STUDENT_UID,
      displayName: clampString(displayName, 60) || 'Student',
      selectedSubjectId: 'mathematics',
      customSubjects: [],
      completedTopics: {},
      learningGoal: 'Build strong conceptual mastery through daily practice.',
      preferredLanguage: 'en',
      educationLevel: 'college',
      courseLabel: '',
      avatarEmoji: 'mascot',
      dailyGoalMinutes: 30,
      companionEnabled: true,
      streakDays: 1,
      totalStudyMinutes: 0,
      createdAtMs: now,
      updatedAtMs: now,
    },
    tutorMessages: [],
    quizAttempts: [],
    studyPlans: [],
    generatedContent: [],
    visualLessons: [],
    roadmaps: [],
    documents: [],
  };
}

function readWorkspace(): StoredWorkspace {
  const activeId = getActiveLocalProfileId();
  if (typeof window === 'undefined') return createDefaultWorkspace(activeId);
  try {
    const raw = window.localStorage.getItem(storageKeyForProfile(activeId));
    if (!raw) {
      const indexEntry = readProfilesIndex().find((p) => p.id === activeId);
      return createDefaultWorkspace(activeId, indexEntry?.displayName || 'Student');
    }
    const parsed = JSON.parse(raw) as Partial<StoredWorkspace>;
    const defaults = createDefaultWorkspace(activeId);
    return {
      profile: parsed.profile
        ? {
            ...defaults.profile,
            ...parsed.profile,
            uid: activeId,
            createdAtMs: Number(parsed.profile.createdAtMs) || defaults.profile.createdAtMs,
            updatedAtMs: Number(parsed.profile.updatedAtMs) || defaults.profile.updatedAtMs,
          }
        : defaults.profile,
      tutorMessages: Array.isArray(parsed.tutorMessages) ? parsed.tutorMessages : [],
      quizAttempts: Array.isArray(parsed.quizAttempts) ? parsed.quizAttempts : [],
      studyPlans: Array.isArray(parsed.studyPlans) ? parsed.studyPlans : [],
      generatedContent: Array.isArray(parsed.generatedContent) ? parsed.generatedContent : [],
      visualLessons: Array.isArray(parsed.visualLessons) ? parsed.visualLessons : [],
      roadmaps: Array.isArray(parsed.roadmaps) ? parsed.roadmaps : [],
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
    };
  } catch {
    return createDefaultWorkspace(activeId);
  }
}

function writeWorkspace(workspace: StoredWorkspace): void {
  if (typeof window === 'undefined') return;
  const activeId = getActiveLocalProfileId();
  try {
    window.localStorage.setItem(storageKeyForProfile(activeId), JSON.stringify(workspace));
  } catch {
    // Gracefully ignore storage quota issues so the app remains interactive.
  }
}

function toProfileDoc(stored: StoredWorkspace['profile']): StudentProfileDoc {
  const { createdAtMs, updatedAtMs, ...rest } = stored;
  return {
    ...rest,
    createdAt: hydrateTimestamp(createdAtMs) ?? makeTimestamp(),
    updatedAt: hydrateTimestamp(updatedAtMs) ?? makeTimestamp(),
  };
}

export function getOrCreateLocalProfile(): StudentProfileDoc {
  const workspace = readWorkspace();
  writeWorkspace(workspace);
  return toProfileDoc(workspace.profile);
}

export async function loadExistingStudentProfile(
  _userId: string = LOCAL_STUDENT_UID,
): Promise<StudentProfileDoc | null> {
  return getOrCreateLocalProfile();
}

export async function ensureStudentProfile(
  _user?: unknown,
  profileTemplate?: {
    displayName?: string;
    selectedSubjectId?: string;
    learningGoal?: string;
    preferredLanguage?: AppLanguage;
  },
): Promise<StudentProfileDoc> {
  const workspace = readWorkspace();
  if (profileTemplate) {
    if (profileTemplate.displayName) {
      workspace.profile.displayName = clampString(profileTemplate.displayName, 100) || 'Student';
    }
    if (profileTemplate.selectedSubjectId) {
      workspace.profile.selectedSubjectId = clampString(profileTemplate.selectedSubjectId, 64);
    }
    if (profileTemplate.learningGoal) {
      workspace.profile.learningGoal = clampString(profileTemplate.learningGoal, 160);
    }
    if (profileTemplate.preferredLanguage) {
      workspace.profile.preferredLanguage = profileTemplate.preferredLanguage;
    }
    workspace.profile.updatedAtMs = Date.now();
  }
  writeWorkspace(workspace);
  return toProfileDoc(workspace.profile);
}

export async function updateStudentPreferences(
  _userId: string,
  updates: {
    selectedSubjectId?: string;
    learningGoal?: string;
    displayName?: string;
    preferredLanguage?: AppLanguage;
    educationLevel?: EducationLevel;
    courseLabel?: string;
    avatarEmoji?: string;
    dailyGoalMinutes?: number;
    companionEnabled?: boolean;
  },
): Promise<void> {
  const workspace = readWorkspace();
  if (updates.selectedSubjectId !== undefined) {
    workspace.profile.selectedSubjectId = clampString(updates.selectedSubjectId, 64);
  }
  if (updates.learningGoal !== undefined) {
    workspace.profile.learningGoal = clampString(updates.learningGoal, 160);
  }
  if (updates.displayName !== undefined) {
    const trimmed = clampString(updates.displayName, 60);
    if (trimmed) {
      workspace.profile.displayName = trimmed;
      const activeId = getActiveLocalProfileId();
      const index = readProfilesIndex();
      const exists = index.some((p) => p.id === activeId);
      const nextIndex = exists
        ? index.map((p) =>
            p.id === activeId ? { ...p, displayName: trimmed, updatedAtMs: Date.now() } : p,
          )
        : [...index, { id: activeId, displayName: trimmed, updatedAtMs: Date.now() }];
      writeProfilesIndex(nextIndex);
    }
  }
  if (updates.preferredLanguage !== undefined) {
    workspace.profile.preferredLanguage = updates.preferredLanguage;
  }
  if (updates.educationLevel !== undefined) {
    workspace.profile.educationLevel = updates.educationLevel;
  }
  if (updates.courseLabel !== undefined) {
    workspace.profile.courseLabel = clampString(updates.courseLabel, 80);
  }
  if (updates.avatarEmoji !== undefined) {
    workspace.profile.avatarEmoji = clampString(updates.avatarEmoji, 16) || 'mascot';
  }
  if (updates.dailyGoalMinutes !== undefined) {
    workspace.profile.dailyGoalMinutes = Math.min(240, Math.max(10, Math.round(updates.dailyGoalMinutes)));
  }
  if (updates.companionEnabled !== undefined) {
    workspace.profile.companionEnabled = Boolean(updates.companionEnabled);
  }
  workspace.profile.updatedAtMs = Date.now();
  writeWorkspace(workspace);
}

export async function logStudyProgress(
  _userId: string,
  currentMinutes: number,
  currentStreak: number,
  addedMinutes: number,
): Promise<void> {
  const workspace = readWorkspace();
  const safeAdded = Math.max(1, Math.min(240, Math.round(addedMinutes)));
  workspace.profile.totalStudyMinutes = Math.min(
    1_000_000,
    Math.max(0, currentMinutes + safeAdded),
  );
  workspace.profile.streakDays = Math.min(3650, Math.max(1, currentStreak));
  workspace.profile.updatedAtMs = Date.now();
  writeWorkspace(workspace);
}

export async function toggleTopicCompleted(
  _userId: string,
  subjectId: string,
  topic: string,
): Promise<Record<string, string[]>> {
  const workspace = readWorkspace();
  const currentMap: Record<string, string[]> = { ...(workspace.profile.completedTopics ?? {}) };
  const safeSubject = clampString(subjectId, 64);
  const safeTopic = clampString(topic, 120);
  if (!safeSubject || !safeTopic) return currentMap;

  const list = Array.isArray(currentMap[safeSubject]) ? [...currentMap[safeSubject]] : [];
  const existingIdx = list.findIndex((t) => t.trim().toLowerCase() === safeTopic.toLowerCase());
  if (existingIdx >= 0) {
    list.splice(existingIdx, 1);
  } else {
    list.push(safeTopic);
  }
  currentMap[safeSubject] = list.slice(0, 80);
  workspace.profile.completedTopics = currentMap;
  workspace.profile.updatedAtMs = Date.now();
  writeWorkspace(workspace);
  return currentMap;
}

export async function setSelectedSubjectIds(
  _userId: string,
  subjectIds: string[],
): Promise<string[]> {
  const workspace = readWorkspace();
  const clean = Array.from(
    new Set(
      subjectIds
        .map((id) => clampString(id, 64))
        .filter(Boolean),
    ),
  ).slice(0, 24);
  workspace.profile.selectedSubjectIds = clean;
  if (clean.length > 0 && !clean.includes(workspace.profile.selectedSubjectId)) {
    workspace.profile.selectedSubjectId = clean[0];
  }
  workspace.profile.updatedAtMs = Date.now();
  writeWorkspace(workspace);
  return clean;
}

export async function addCustomSubject(
  _userId: string,
  input: {
    name: string;
    shortName?: string;
    description?: string;
    topics: string[];
    accentColor?: string;
  },
): Promise<{ customSubjects: CustomSubjectRecord[]; selectedSubjectIds?: string[]; created: CustomSubjectRecord }> {
  const workspace = readWorkspace();
  const cleanName = clampString(input.name, 60);
  const cleanTopics = Array.from(
    new Set(
      input.topics
        .map((t) => clampString(t, 80))
        .filter(Boolean),
    ),
  ).slice(0, 12);
  const created: CustomSubjectRecord = {
    id: makeId('subj'),
    name: cleanName,
    shortName: clampString(input.shortName || cleanName, 14) || cleanName.slice(0, 14),
    description: clampString(
      input.description || `Custom learning path covering ${cleanTopics.slice(0, 3).join(', ')}.`,
      200,
    ),
    topics: cleanTopics.length > 0 ? cleanTopics : ['Foundations', 'Core Concepts', 'Revision'],
    accentColor: /^#[0-9a-fA-F]{6}$/.test(input.accentColor || '') ? input.accentColor! : '#4f46e5',
    createdAtMs: Date.now(),
  };
  const nextCustom = [...(workspace.profile.customSubjects ?? []), created].slice(0, 16);
  workspace.profile.customSubjects = nextCustom;
  if (workspace.profile.selectedSubjectIds) {
    workspace.profile.selectedSubjectIds = Array.from(
      new Set([...workspace.profile.selectedSubjectIds, created.id]),
    );
  }
  workspace.profile.updatedAtMs = Date.now();
  writeWorkspace(workspace);
  return {
    customSubjects: nextCustom,
    selectedSubjectIds: workspace.profile.selectedSubjectIds,
    created,
  };
}

export async function removeCustomSubject(
  _userId: string,
  subjectId: string,
): Promise<{ customSubjects: CustomSubjectRecord[]; selectedSubjectIds?: string[] }> {
  const workspace = readWorkspace();
  const nextCustom = (workspace.profile.customSubjects ?? []).filter((s) => s.id !== subjectId);
  workspace.profile.customSubjects = nextCustom;
  if (workspace.profile.selectedSubjectIds) {
    workspace.profile.selectedSubjectIds = workspace.profile.selectedSubjectIds.filter(
      (id) => id !== subjectId,
    );
  }
  if (workspace.profile.selectedSubjectId === subjectId) {
    workspace.profile.selectedSubjectId = 'mathematics';
  }
  workspace.profile.updatedAtMs = Date.now();
  writeWorkspace(workspace);
  return {
    customSubjects: nextCustom,
    selectedSubjectIds: workspace.profile.selectedSubjectIds,
  };
}

// Tutor Messages CRUD
export async function loadTutorMessages(
  _userId: string,
  subjectId: string,
): Promise<TutorMessageDoc[]> {
  const workspace = readWorkspace();
  return workspace.tutorMessages
    .filter((m) => m.subjectId === subjectId)
    .sort((a, b) => a.createdAtMs - b.createdAtMs)
    .slice(-60)
    .map(({ createdAtMs, ...rest }) => ({
      ...rest,
      createdAt: makeTimestamp(createdAtMs),
    }));
}

export async function saveTutorMessage(
  userId: string,
  input: {
    subjectId: string;
    role: 'user' | 'assistant';
    content: string;
    topic?: string;
    language?: AppLanguage;
  },
): Promise<TutorMessageDoc> {
  const workspace = readWorkspace();
  const now = Date.now();
  const record = {
    id: makeId('msg'),
    ownerId: userId || LOCAL_STUDENT_UID,
    subjectId: clampString(input.subjectId, 64),
    role: input.role,
    content: clampString(input.content, 12000),
    ...(input.topic && input.topic.trim() ? { topic: clampString(input.topic, 120) } : {}),
    ...(input.language ? { language: input.language } : {}),
    createdAtMs: now,
  };
  workspace.tutorMessages = [...workspace.tutorMessages, record].slice(-300);
  writeWorkspace(workspace);
  const { createdAtMs, ...rest } = record;
  return { ...rest, createdAt: makeTimestamp(createdAtMs) };
}

export async function clearSubjectTutorMessages(
  _userId: string,
  subjectId: string,
): Promise<void> {
  const workspace = readWorkspace();
  workspace.tutorMessages = workspace.tutorMessages.filter((m) => m.subjectId !== subjectId);
  writeWorkspace(workspace);
}

// Quiz Attempts CRUD
export async function loadQuizAttempts(_userId: string): Promise<QuizAttemptDoc[]> {
  const workspace = readWorkspace();
  return workspace.quizAttempts
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, 50)
    .map(({ createdAtMs, ...rest }) => ({
      ...rest,
      createdAt: makeTimestamp(createdAtMs),
    }));
}

export async function saveQuizAttempt(
  userId: string,
  input: {
    subjectId: string;
    subjectName: string;
    topic: string;
    difficulty: DifficultyLevel;
    totalQuestions: number;
    correctCount: number;
    scorePercent: number;
    durationSeconds: number;
    strengths: string[];
    weaknesses: string[];
    aiFeedback: string;
    language?: AppLanguage;
  },
): Promise<QuizAttemptDoc> {
  const workspace = readWorkspace();
  const now = Date.now();
  const totalQuestions = Math.min(20, Math.max(1, Math.round(input.totalQuestions)));
  const correctCount = Math.min(totalQuestions, Math.max(0, Math.round(input.correctCount)));
  const record = {
    id: makeId('quiz'),
    ownerId: userId || LOCAL_STUDENT_UID,
    subjectId: clampString(input.subjectId, 64),
    subjectName: clampString(input.subjectName, 80),
    topic: clampString(input.topic, 120),
    difficulty: input.difficulty,
    totalQuestions,
    correctCount,
    scorePercent: Math.min(100, Math.max(0, Math.round(input.scorePercent))),
    durationSeconds: Math.min(7200, Math.max(0, Math.round(input.durationSeconds))),
    strengths: input.strengths.slice(0, 10).map((s) => clampString(s, 300)).filter(Boolean),
    weaknesses: input.weaknesses.slice(0, 10).map((s) => clampString(s, 300)).filter(Boolean),
    aiFeedback: clampString(input.aiFeedback, 4000),
    ...(input.language ? { language: input.language } : {}),
    createdAtMs: now,
  };
  workspace.quizAttempts = [record, ...workspace.quizAttempts].slice(0, 100);
  writeWorkspace(workspace);
  const { createdAtMs, ...rest } = record;
  return { ...rest, createdAt: makeTimestamp(createdAtMs) };
}

export async function deleteQuizAttempt(_userId: string, attemptId: string): Promise<void> {
  const workspace = readWorkspace();
  workspace.quizAttempts = workspace.quizAttempts.filter((a) => a.id !== attemptId);
  writeWorkspace(workspace);
}

// Study Plans CRUD
export async function loadStudyPlans(_userId: string): Promise<StudyPlanDoc[]> {
  const workspace = readWorkspace();
  return workspace.studyPlans
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, 30)
    .map(({ createdAtMs, updatedAtMs, ...rest }) => ({
      ...rest,
      createdAt: makeTimestamp(createdAtMs),
      updatedAt: makeTimestamp(updatedAtMs),
    }));
}

export async function saveStudyPlanItem(
  userId: string,
  input: {
    subjectId: string;
    title: string;
    focusArea: string;
    summary: string;
    priority: StudyPlanPriority;
    estimatedMinutes: number;
    actionSteps: string[];
  },
): Promise<StudyPlanDoc> {
  const workspace = readWorkspace();
  const now = Date.now();
  const record = {
    id: makeId('plan'),
    ownerId: userId || LOCAL_STUDENT_UID,
    subjectId: clampString(input.subjectId, 64),
    title: clampString(input.title, 160),
    focusArea: clampString(input.focusArea, 160),
    summary: clampString(input.summary, 2000),
    priority: input.priority,
    estimatedMinutes: Math.min(300, Math.max(5, Math.round(input.estimatedMinutes))),
    status: 'pending' as StudyPlanStatus,
    actionSteps: input.actionSteps.slice(0, 8).map((s) => clampString(s, 300)).filter(Boolean),
    createdAtMs: now,
    updatedAtMs: now,
  };
  workspace.studyPlans = [record, ...workspace.studyPlans].slice(0, 50);
  writeWorkspace(workspace);
  const { createdAtMs, updatedAtMs, ...rest } = record;
  return {
    ...rest,
    createdAt: makeTimestamp(createdAtMs),
    updatedAt: makeTimestamp(updatedAtMs),
  };
}

export async function updateStudyPlanStatus(
  _userId: string,
  planId: string,
  status: StudyPlanStatus,
): Promise<void> {
  const workspace = readWorkspace();
  const now = Date.now();
  workspace.studyPlans = workspace.studyPlans.map((p) =>
    p.id === planId ? { ...p, status, updatedAtMs: now } : p,
  );
  writeWorkspace(workspace);
}

export async function deleteStudyPlanItem(_userId: string, planId: string): Promise<void> {
  const workspace = readWorkspace();
  workspace.studyPlans = workspace.studyPlans.filter((p) => p.id !== planId);
  writeWorkspace(workspace);
}

// Generative Content Library CRUD
export async function loadGeneratedContent(_userId: string): Promise<GeneratedContentDoc[]> {
  const workspace = readWorkspace();
  return workspace.generatedContent
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, 30)
    .map(({ createdAtMs, ...rest }) => ({
      ...rest,
      createdAt: makeTimestamp(createdAtMs),
    }));
}

export async function saveGeneratedContent(
  userId: string,
  input: {
    subjectId: string;
    subjectName: string;
    contentType: ContentType;
    topic: string;
    title: string;
    difficulty: DifficultyLevel;
    language: AppLanguage;
    body: string;
  },
): Promise<GeneratedContentDoc> {
  const workspace = readWorkspace();
  const now = Date.now();
  const record = {
    id: makeId('content'),
    ownerId: userId || LOCAL_STUDENT_UID,
    subjectId: clampString(input.subjectId, 64),
    subjectName: clampString(input.subjectName, 80),
    contentType: input.contentType,
    topic: clampString(input.topic, 140),
    title: clampString(input.title, 180),
    difficulty: input.difficulty,
    language: input.language,
    body: clampString(input.body, 24000),
    createdAtMs: now,
  };
  workspace.generatedContent = [record, ...workspace.generatedContent].slice(0, 40);
  writeWorkspace(workspace);
  const { createdAtMs, ...rest } = record;
  return { ...rest, createdAt: makeTimestamp(createdAtMs) };
}

export async function deleteGeneratedContent(_userId: string, contentId: string): Promise<void> {
  const workspace = readWorkspace();
  workspace.generatedContent = workspace.generatedContent.filter((c) => c.id !== contentId);
  writeWorkspace(workspace);
}

// Visual AI Lessons CRUD
export async function loadVisualLessons(_userId: string): Promise<VisualLessonDoc[]> {
  const workspace = readWorkspace();
  return workspace.visualLessons
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, 25)
    .map(({ createdAtMs, ...rest }) => ({
      ...rest,
      createdAt: makeTimestamp(createdAtMs),
    }));
}

export async function saveVisualLesson(
  userId: string,
  input: {
    subjectId: string;
    topic: string;
    title: string;
    language: AppLanguage;
    simpleExplanation: string;
    analogy: string;
    keyFormulaOrRule?: string;
    workedExample: string;
    nodes: VisualDiagramNode[];
  },
): Promise<VisualLessonDoc> {
  const workspace = readWorkspace();
  const now = Date.now();
  const record = {
    id: makeId('visual'),
    ownerId: userId || LOCAL_STUDENT_UID,
    subjectId: clampString(input.subjectId, 64),
    topic: clampString(input.topic, 140),
    title: clampString(input.title, 180),
    language: input.language,
    simpleExplanation: clampString(input.simpleExplanation, 4000),
    analogy: clampString(input.analogy, 1500),
    ...(input.keyFormulaOrRule && input.keyFormulaOrRule.trim()
      ? { keyFormulaOrRule: clampString(input.keyFormulaOrRule, 500) }
      : {}),
    workedExample: clampString(input.workedExample, 3000),
    nodes: input.nodes.slice(0, 8),
    createdAtMs: now,
  };
  workspace.visualLessons = [record, ...workspace.visualLessons].slice(0, 30);
  writeWorkspace(workspace);
  const { createdAtMs, ...rest } = record;
  return { ...rest, createdAt: makeTimestamp(createdAtMs) };
}

export async function deleteVisualLesson(_userId: string, lessonId: string): Promise<void> {
  const workspace = readWorkspace();
  workspace.visualLessons = workspace.visualLessons.filter((l) => l.id !== lessonId);
  writeWorkspace(workspace);
}

// Personalized Learning Roadmap CRUD
export async function loadRoadmapMilestones(_userId: string): Promise<RoadmapMilestoneDoc[]> {
  const workspace = readWorkspace();
  return workspace.roadmaps
    .sort((a, b) => a.phaseNumber - b.phaseNumber)
    .slice(0, 30)
    .map(({ createdAtMs, updatedAtMs, ...rest }) => ({
      ...rest,
      createdAt: makeTimestamp(createdAtMs),
      updatedAt: makeTimestamp(updatedAtMs),
    }));
}

export async function saveRoadmapMilestone(
  userId: string,
  input: {
    subjectId: string;
    phaseNumber: number;
    title: string;
    objective: string;
    focusTopics: string[];
    tasks: string[];
    estimatedHours: number;
    targetMastery: number;
    language: AppLanguage;
  },
): Promise<RoadmapMilestoneDoc> {
  const workspace = readWorkspace();
  const now = Date.now();
  const record = {
    id: makeId('roadmap'),
    ownerId: userId || LOCAL_STUDENT_UID,
    subjectId: clampString(input.subjectId, 64),
    phaseNumber: Math.min(12, Math.max(1, Math.round(input.phaseNumber))),
    title: clampString(input.title, 160),
    objective: clampString(input.objective, 800),
    focusTopics: input.focusTopics.slice(0, 8).map((s) => clampString(s, 300)).filter(Boolean),
    tasks: input.tasks.slice(0, 8).map((s) => clampString(s, 300)).filter(Boolean),
    estimatedHours: Math.min(100, Math.max(1, Math.round(input.estimatedHours))),
    targetMastery: Math.min(100, Math.max(50, Math.round(input.targetMastery))),
    language: input.language,
    status: 'pending' as StudyPlanStatus,
    createdAtMs: now,
    updatedAtMs: now,
  };
  workspace.roadmaps = [...workspace.roadmaps, record].slice(-40);
  writeWorkspace(workspace);
  const { createdAtMs, updatedAtMs, ...rest } = record;
  return {
    ...rest,
    createdAt: makeTimestamp(createdAtMs),
    updatedAt: makeTimestamp(updatedAtMs),
  };
}

export async function updateRoadmapMilestoneStatus(
  _userId: string,
  roadmapId: string,
  status: StudyPlanStatus,
): Promise<void> {
  const workspace = readWorkspace();
  const now = Date.now();
  workspace.roadmaps = workspace.roadmaps.map((m) =>
    m.id === roadmapId ? { ...m, status, updatedAtMs: now } : m,
  );
  writeWorkspace(workspace);
}

export async function deleteRoadmapMilestone(_userId: string, roadmapId: string): Promise<void> {
  const workspace = readWorkspace();
  workspace.roadmaps = workspace.roadmaps.filter((m) => m.id !== roadmapId);
  writeWorkspace(workspace);
}

// Uploaded Document Metadata & Analysis History CRUD
export async function loadDocumentHistory(_userId: string): Promise<DocumentRecordDoc[]> {
  const workspace = readWorkspace();
  return workspace.documents
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, 30)
    .map(({ createdAtMs, ...rest }) => ({
      ...rest,
      createdAt: makeTimestamp(createdAtMs),
    }));
}

export async function saveDocumentRecord(
  userId: string,
  input: {
    subjectId: string;
    subjectName: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    mode: DocumentAnalysisMode;
    title: string;
    output: string;
    language: AppLanguage;
  },
): Promise<DocumentRecordDoc> {
  const workspace = readWorkspace();
  const now = Date.now();
  const record = {
    id: makeId('doc'),
    ownerId: userId || LOCAL_STUDENT_UID,
    subjectId: clampString(input.subjectId, 64),
    subjectName: clampString(input.subjectName, 80),
    fileName: clampString(input.fileName, 160),
    mimeType: clampString(input.mimeType, 100),
    sizeBytes: Math.min(5_242_880, Math.max(1, Math.round(input.sizeBytes))),
    mode: input.mode,
    title: clampString(input.title, 180),
    output: clampString(input.output, 24000),
    language: input.language,
    createdAtMs: now,
  };
  workspace.documents = [record, ...workspace.documents].slice(0, 30);
  writeWorkspace(workspace);
  const { createdAtMs, ...rest } = record;
  return { ...rest, createdAt: makeTimestamp(createdAtMs) };
}

export async function deleteDocumentRecord(_userId: string, documentId: string): Promise<void> {
  const workspace = readWorkspace();
  workspace.documents = workspace.documents.filter((d) => d.id !== documentId);
  writeWorkspace(workspace);
}
