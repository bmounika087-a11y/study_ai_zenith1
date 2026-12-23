import type {
  AppLanguage,
  ContentType,
  DifficultyLevel,
  DocumentAnalysisMode,
  DocumentAnalysisResult,
  GeneratedContentResult,
  GeneratedFlashcardDeck,
  GeneratedQuiz,
  GeneratedRecommendation,
  GeneratedRoadmapPhase,
  GeneratedVisualLesson,
  MasteryBand,
  QuizEvaluationResult,
  QuizQuestion,
  TeachingStyle,
  TopicMasteryRow,
} from '../shared/catalog';
import { sanitizeTutorHistory } from '../shared/catalog';

export interface BackendHealthResponse {
  ok: boolean;
  service: string;
  aiConfigured: boolean;
}

export interface SubjectCatalogItem {
  id: string;
  name: string;
  shortName: string;
  description: string;
  topics: string[];
}

export interface ProgressSummaryResponse {
  totalQuizzes: number;
  averageScore: number;
  bestScore: number;
  examReadiness: { score: number; label: string } | null;
  counts: { weak: number; average: number; strong: number };
  topicMastery: TopicMasteryRow[];
  weakTopics: TopicMasteryRow[];
}

export interface ValidatedDocumentRecord {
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
}

export async function checkBackendHealth(): Promise<BackendHealthResponse> {
  const response = await fetch('/api/health');
  const payload = (await response.json().catch(() => ({}))) as { error?: string } & BackendHealthResponse;
  if (!response.ok) {
    throw new Error(payload.error || 'Health check failed.');
  }
  return payload;
}

export async function fetchSubjectsCatalog(): Promise<{ subjects: SubjectCatalogItem[] }> {
  const response = await fetch('/api/subjects');
  const payload = (await response.json().catch(() => ({}))) as { error?: string; subjects: SubjectCatalogItem[] };
  if (!response.ok) {
    throw new Error(payload.error || 'Could not load subjects.');
  }
  return payload;
}

async function apiPost<T>(endpoint: string, body: unknown): Promise<T> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const payload = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(payload.error || 'Something went wrong. Please try again.');
  }
  return payload;
}

export async function askTutor(input: {
  subjectId: string;
  topic?: string;
  learningGoal?: string;
  language?: AppLanguage;
  teachingStyle?: TeachingStyle;
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<{ reply: string }> {
  return apiPost('/api/tutor', {
    ...input,
    history: sanitizeTutorHistory(input.history),
  });
}

export async function generateQuiz(input: {
  subjectId: string;
  subjectName?: string;
  topic: string;
  difficulty: DifficultyLevel;
  questionCount: number;
  educationLevel?: 'school' | 'intermediate' | 'college';
  language?: AppLanguage;
  practiceMode?: 'standard' | 'weak_topic_boost';
  excludePrompts?: string[];
}): Promise<GeneratedQuiz> {
  return apiPost('/api/quiz/generate', input);
}

export async function assessQuiz(input: {
  subjectId: string;
  subjectName?: string;
  topic: string;
  difficulty: DifficultyLevel;
  language?: AppLanguage;
  questions: QuizQuestion[];
  selectedAnswers: number[];
}): Promise<QuizEvaluationResult> {
  return apiPost('/api/quiz/assess', input);
}

export async function fetchStudyRecommendations(input: {
  subjectId: string;
  learningGoal?: string;
  language?: AppLanguage;
  attempts: Array<{
    subjectName: string;
    topic: string;
    difficulty: string;
    scorePercent: number;
    weaknesses: string[];
    strengths: string[];
  }>;
}): Promise<{ overallInsight: string; recommendations: GeneratedRecommendation[] }> {
  return apiPost('/api/recommendations', input);
}

export async function generateVisualLesson(input: {
  subjectId: string;
  topic: string;
  language: AppLanguage;
}): Promise<GeneratedVisualLesson> {
  return apiPost('/api/visual-lesson', input);
}

export async function generateStudyContent(input: {
  subjectId: string;
  topic: string;
  contentType: ContentType;
  difficulty: DifficultyLevel;
  language: AppLanguage;
}): Promise<GeneratedContentResult> {
  return apiPost('/api/content/generate', input);
}

export async function generateLearningRoadmap(input: {
  subjectId: string;
  learningGoal?: string;
  language: AppLanguage;
  topicStats: Array<{
    topic: string;
    avgScore: number;
    band: MasteryBand;
  }>;
}): Promise<{ phases: GeneratedRoadmapPhase[] }> {
  return apiPost('/api/roadmap/generate', input);
}

export async function transcribeVoice(input: {
  audioBase64: string;
  mimeType: string;
  language?: AppLanguage;
}): Promise<{ transcript: string }> {
  return apiPost('/api/voice/transcribe', input);
}

export async function synthesizeVoice(input: {
  text: string;
  voice?: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  language?: AppLanguage;
}): Promise<{ audioBase64: string; mimeType: string }> {
  return apiPost('/api/voice/speak', input);
}

export async function generateFlashcards(input: {
  subjectId: string;
  topic: string;
  count: number;
  language: AppLanguage;
  mode?: 'standard' | 'weak_topic';
}): Promise<GeneratedFlashcardDeck> {
  return apiPost('/api/flashcards', input);
}

export async function analyzeDocument(input: {
  subjectId: string;
  fileName: string;
  mimeType: string;
  fileBase64?: string;
  textContent?: string;
  mode: DocumentAnalysisMode;
  question?: string;
  language: AppLanguage;
}): Promise<DocumentAnalysisResult> {
  return apiPost('/api/documents/analyze', input);
}

export async function fetchProgressSummary(input: {
  attempts: Array<{
    subjectId: string;
    subjectName: string;
    topic: string;
    scorePercent: number;
  }>;
  totalPlans?: number;
  completedPlans?: number;
}): Promise<ProgressSummaryResponse> {
  return apiPost('/api/progress/summary', input);
}

export async function validateDocumentRecord(input: {
  subjectId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  mode: DocumentAnalysisMode;
  title: string;
  output: string;
  language: AppLanguage;
}): Promise<{ record: ValidatedDocumentRecord }> {
  return apiPost('/api/documents/validate', input);
}
