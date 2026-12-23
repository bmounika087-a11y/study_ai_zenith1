import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  MAX_TUTOR_HISTORY_CONTENT_LENGTH,
  MAX_TUTOR_HISTORY_MESSAGES,
  SUBJECTS,
  computeTopicMastery,
  getSubjectById,
  sanitizeTutorHistory,
  type AppLanguage,
} from './src/shared/catalog.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TEXT_MODEL = 'gemini-3.5-flash-lite';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
    timeout: 30000,
  },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
    timeout: 35000,
  },
});

const app = express();
app.disable('x-powered-by');
// Respect reverse-proxy headers (e.g., Cloud Run / Nginx) so rate limiting is per visitor IP, not shared across all students.
app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));

app.use((req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (req.path.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'no-store');
  }
  next();
});

// Lightweight in-memory rate limiter for /api routes (60 req/min per visitor IP)
const apiHits = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 60;
const RATE_LIMIT_MAX_ENTRIES = 10_000;

setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of apiHits.entries()) {
    if (now > entry.resetAt) {
      apiHits.delete(ip);
    }
  }
}, 5 * 60_000).unref();

function rateLimitApi(req: Request, res: Response, next: NextFunction) {
  if (req.path === '/health' || req.path === '/subjects') {
    next();
    return;
  }
  const key = req.ip || 'unknown';
  const now = Date.now();
  const entry = apiHits.get(key);
  if (!entry || now > entry.resetAt) {
    if (apiHits.size >= RATE_LIMIT_MAX_ENTRIES) {
      for (const [ip, existing] of apiHits.entries()) {
        if (now > existing.resetAt) apiHits.delete(ip);
      }
      if (apiHits.size >= RATE_LIMIT_MAX_ENTRIES) {
        apiHits.clear();
      }
    }
    apiHits.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    next();
    return;
  }
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    res.status(429).json({ error: 'Too many requests. Please slow down and try again in a minute.' });
    return;
  }
  entry.count += 1;
  next();
}
app.use('/api', rateLimitApi);

const validSubjectIds = new Set(SUBJECTS.map((s) => s.id));
const languageSchema = z.enum(['en', 'te', 'hi', 'ta']).optional().default('en');

function languageDirective(lang: AppLanguage): string {
  if (lang === 'te') {
    return 'Respond clearly in natural Telugu (తెలుగు script). Keep standard mathematical symbols, formulas, and key technical English terms in parentheses where helpful for college-level clarity.';
  }
  if (lang === 'hi') {
    return 'Respond clearly in natural Hindi (हिन्दी script). Keep standard mathematical symbols, formulas, and key technical English terms in parentheses where helpful for B.Tech clarity.';
  }
  if (lang === 'ta') {
    return 'Respond clearly in natural Tamil (தமிழ் script). Keep standard mathematical symbols, formulas, and key technical English terms in parentheses where helpful for B.Tech clarity.';
  }
  return 'Respond clearly in crisp, accessible English.';
}

function handleGeminiError(error: unknown, res: Response, fallbackMessage: string) {
  const message = error instanceof Error ? error.message : String(error);
  console.error('StudyAI backend error:', message);

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'Gemini API key is not configured yet. Please check Settings > Secrets.',
    });
    return;
  }
  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
    res.status(502).json({
      error: 'Please check your Gemini API key in Settings > Secrets.',
    });
    return;
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    res.status(429).json({
      error: 'AI request limit reached right now. Please wait a moment and try again.',
    });
    return;
  }
  res.status(502).json({ error: fallbackMessage });
}

function safeJsonParse<T>(raw: string | undefined, fallbackError: string): T {
  if (!raw) throw new Error(fallbackError);
  const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
  return JSON.parse(cleaned) as T;
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'StudyAI',
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.get('/api/subjects', (_req: Request, res: Response) => {
  res.json({
    subjects: SUBJECTS.map(({ id, name, shortName, description, topics }) => ({
      id,
      name,
      shortName,
      description,
      topics,
    })),
  });
});

// 0. Deterministic Student Progress & Assessment Summary Endpoint
const progressSummarySchema = z.object({
  attempts: z
    .array(
      z.object({
        subjectId: z.string().min(1).max(64),
        subjectName: z.string().min(1).max(80),
        topic: z.string().min(1).max(120),
        scorePercent: z.number().min(0).max(100),
      }),
    )
    .max(100),
  totalPlans: z.number().int().min(0).max(200).optional().default(0),
  completedPlans: z.number().int().min(0).max(200).optional().default(0),
});

app.post('/api/progress/summary', (req: Request, res: Response) => {
  const parsed = progressSummarySchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid progress summary payload.' });
    return;
  }

  const { attempts, totalPlans, completedPlans } = parsed.data;
  const totalQuizzes = attempts.length;
  const averageScore =
    totalQuizzes > 0
      ? Math.round(attempts.reduce((sum, a) => sum + a.scorePercent, 0) / totalQuizzes)
      : 0;
  const bestScore = totalQuizzes > 0 ? Math.max(...attempts.map((a) => a.scorePercent)) : 0;

  const topicMastery = computeTopicMastery(attempts);
  const weakTopics = topicMastery.filter((t) => t.band === 'weak');
  const averageTopics = topicMastery.filter((t) => t.band === 'average');
  const strongTopics = topicMastery.filter((t) => t.band === 'strong');

  let examReadiness: { score: number; label: string } | null = null;
  if (totalQuizzes > 0) {
    const strongRatio = (strongTopics.length / Math.max(1, topicMastery.length)) * 100;
    const planRatio =
      totalPlans > 0 ? (Math.min(completedPlans, totalPlans) / totalPlans) * 100 : averageScore;
    const score = Math.round(
      Math.min(100, averageScore * 0.6 + strongRatio * 0.25 + planRatio * 0.15),
    );
    examReadiness = {
      score,
      label: score >= 80 ? 'Exam ready' : score >= 60 ? 'Building momentum' : 'Needs focus',
    };
  }

  res.json({
    totalQuizzes,
    averageScore,
    bestScore,
    examReadiness,
    counts: {
      weak: weakTopics.length,
      average: averageTopics.length,
      strong: strongTopics.length,
    },
    topicMastery,
    weakTopics,
  });
});

// 1. Smart AI Assistant / Tutor
const tutorRequestSchema = z.object({
  subjectId: z.string().min(1).max(64).refine((id) => validSubjectIds.has(id), 'Invalid subject'),
  topic: z.string().max(120).optional(),
  learningGoal: z.string().max(160).optional(),
  language: languageSchema,
  teachingStyle: z.enum(['simple', 'step_by_step', 'examples']).optional().default('step_by_step'),
  message: z.string().trim().min(1).max(4000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(100_000),
      }),
    )
    .max(50)
    .optional()
    .transform((turns) =>
      sanitizeTutorHistory(
        turns ?? [],
        MAX_TUTOR_HISTORY_MESSAGES,
        MAX_TUTOR_HISTORY_CONTENT_LENGTH,
      ),
    ),
});

app.post('/api/tutor', async (req: Request, res: Response) => {
  const parsed = tutorRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid question for the assistant.' });
    return;
  }

  const { subjectId, topic, learningGoal, language, teachingStyle, message, history = [] } = parsed.data;
  const subject = getSubjectById(subjectId);

  const styleGuide =
    teachingStyle === 'simple'
      ? 'Explain using very simple everyday language and avoid dense jargon.'
      : teachingStyle === 'examples'
        ? 'Focus heavily on 2 relatable real-world examples and a concrete worked problem.'
        : 'Teach using numbered step-by-step reasoning, clear headings, and concise worked steps.';

  const systemInstruction = [
    `You are StudyAI Assistant, a friendly, patient, and expert tutor specializing in ${subject.name}.`,
    topic ? `Current focus topic: ${topic}.` : '',
    learningGoal ? `Student learning goal: ${learningGoal}.` : '',
    styleGuide,
    languageDirective(language),
    'End with one brief check-for-understanding question to encourage active recall.',
    'Keep formatting clean with markdown headings, bullet lists, and short paragraphs.',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const inputBlocks = [
      ...history.map((turn) => ({
        type: (turn.role === 'user' ? 'user_input' : 'model_output') as 'user_input' | 'model_output',
        content: [{ type: 'text' as const, text: turn.content }],
      })),
      {
        type: 'user_input' as const,
        content: [{ type: 'text' as const, text: message }],
      },
    ];

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: systemInstruction,
      input: inputBlocks,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'The assistant returned an empty reply. Please try again.' });
      return;
    }

    res.json({ reply });
  } catch (error) {
    handleGeminiError(error, res, 'Could not reach the AI assistant right now. Please try again.');
  }
});

const customSubjectIdRegex = /^subj_[a-zA-Z0-9_-]{4,64}$/;
const isSupportedQuizSubjectId = (id: string) =>
  validSubjectIds.has(id) || customSubjectIdRegex.test(id);

function resolveQuizSubjectMeta(subjectId: string, customName?: string): { id: string; name: string } {
  if (validSubjectIds.has(subjectId)) {
    const builtIn = getSubjectById(subjectId);
    return { id: builtIn.id, name: builtIn.name };
  }
  const cleanName = (customName || '').trim().slice(0, 60) || 'Custom Subject';
  return { id: subjectId, name: cleanName };
}

function shuffleOptionsWithAnswer(options: string[], correctIndex: number): {
  options: string[];
  correctIndex: number;
} {
  const indexed = options.map((text, idx) => ({ text, isCorrect: idx === correctIndex }));
  for (let i = indexed.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }
  const nextCorrect = Math.max(0, indexed.findIndex((item) => item.isCorrect));
  return {
    options: indexed.map((item) => item.text),
    correctIndex: nextCorrect,
  };
}

// 2. Quiz & Smart Practice Generator
const quizGenerateSchema = z.object({
  subjectId: z.string().min(1).max(64).refine(isSupportedQuizSubjectId, 'Invalid subject'),
  subjectName: z.string().trim().max(80).optional(),
  topic: z.string().trim().min(1).max(120),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  questionCount: z.number().int().min(3).max(10),
  educationLevel: z.enum(['school', 'intermediate', 'college']).optional().default('college'),
  language: languageSchema,
  practiceMode: z.enum(['standard', 'weak_topic_boost']).optional().default('standard'),
  excludePrompts: z.array(z.string().trim().max(300)).max(15).optional().default([]),
});

app.post('/api/quiz/generate', async (req: Request, res: Response) => {
  const parsed = quizGenerateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid quiz settings. Choose 3–10 questions and a valid topic.' });
    return;
  }

  const {
    subjectId,
    subjectName,
    topic,
    difficulty,
    questionCount,
    educationLevel,
    language,
    practiceMode,
    excludePrompts,
  } = parsed.data;
  const subject = resolveQuizSubjectMeta(subjectId, subjectName);

  const difficultyGuide =
    difficulty === 'beginner'
      ? 'Easy (foundational recall, core definitions, and straightforward examples)'
      : difficulty === 'advanced'
        ? 'Hard (analytical reasoning, multi-step problem solving, edge cases, and synthesis)'
        : 'Medium (conceptual understanding, application, and comparing key principles)';

  const levelGuide =
    educationLevel === 'school'
      ? 'Target level: School student (Classes 6–10). Keep wording approachable and clear.'
      : educationLevel === 'intermediate'
        ? 'Target level: Intermediate / High School (Classes 11–12). Match board & entrance exam rigor.'
        : 'Target level: College / University student. Match undergraduate course depth.';

  const modeNote =
    practiceMode === 'weak_topic_boost'
      ? 'This is a remedial Smart Practice session for a weak topic. Build confidence gradually from foundational concepts to applied reasoning, and make every explanation extra clear.'
      : 'Make questions varied, conceptually meaningful, and accurately keyed.';

  const avoidNote =
    excludePrompts.length > 0
      ? `\nDo NOT repeat or closely paraphrase any of these previously asked questions:\n${excludePrompts
          .slice(0, 10)
          .map((p) => `- ${p}`)
          .join('\n')}`
      : '';

  try {
    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: [
        'You are an expert curriculum designer. Create clear, unambiguous multiple-choice questions with exactly 4 distinct options, 1 unambiguously correct answer, a helpful educational explanation that clarifies why the answer is right, and a short concept tag.',
        'Vary the position of the correct answer naturally across option indices 0, 1, 2, and 3.',
        languageDirective(language),
      ].join('\n'),
      input: `Generate a ${difficultyGuide} quiz for ${subject.name} on the topic "${topic}" with exactly ${questionCount} unique questions. ${levelGuide} ${modeNote}${avoidNote}`,
      store: false,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  prompt: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  correctIndex: { type: 'integer' },
                  explanation: { type: 'string' },
                  conceptTag: { type: 'string' },
                },
                required: ['id', 'prompt', 'options', 'correctIndex', 'explanation', 'conceptTag'],
              },
            },
          },
          required: ['title', 'questions'],
        },
      },
    });

    const data = safeJsonParse<{
      title: string;
      questions: Array<{
        id: string;
        prompt: string;
        options: string[];
        correctIndex: number;
        explanation: string;
        conceptTag: string;
      }>;
    }>(interaction.output_text, 'Quiz generation returned empty JSON.');

    const normalizedQuestions = (data.questions ?? [])
      .slice(0, questionCount)
      .map((q, idx) => {
        const rawOptions = Array.isArray(q.options)
          ? q.options.slice(0, 4).map((opt) => String(opt || '').trim().slice(0, 300))
          : [];
        const rawCorrect =
          typeof q.correctIndex === 'number' &&
          Number.isInteger(q.correctIndex) &&
          q.correctIndex >= 0 &&
          q.correctIndex < rawOptions.length
            ? q.correctIndex
            : 0;
        const shuffled =
          rawOptions.length === 4
            ? shuffleOptionsWithAnswer(rawOptions, rawCorrect)
            : { options: rawOptions, correctIndex: rawCorrect };
        const cleanExplanation =
          String(q.explanation || '').trim().slice(0, 600) ||
          `The correct answer is "${shuffled.options[shuffled.correctIndex] ?? ''}".`;
        return {
          id: `q${idx + 1}`,
          prompt: String(q.prompt || '').trim().slice(0, 600),
          options: shuffled.options,
          correctIndex: shuffled.correctIndex,
          explanation: cleanExplanation,
          conceptTag: String(q.conceptTag || topic).trim().slice(0, 60) || topic.slice(0, 60),
        };
      })
      .filter((q) => q.prompt && q.options.length === 4 && q.options.every((opt) => opt.length > 0));

    if (normalizedQuestions.length === 0) {
      res.status(502).json({ error: 'Generated quiz format was incomplete. Please try again.' });
      return;
    }

    res.json({
      title: String(data.title || `${subject.name}: ${topic}`).trim().slice(0, 120),
      subjectId: subject.id,
      subjectName: subject.name,
      topic,
      difficulty,
      questions: normalizedQuestions,
    });
  } catch (error) {
    handleGeminiError(error, res, 'Could not generate the quiz right now. Please try again.');
  }
});

// 3. Automatic Quiz Assessment
const quizAssessSchema = z.object({
  subjectId: z.string().min(1).max(64).refine(isSupportedQuizSubjectId, 'Invalid subject'),
  subjectName: z.string().trim().max(80).optional(),
  topic: z.string().trim().min(1).max(120),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  language: languageSchema,
  questions: z
    .array(
      z.object({
        id: z.string().min(1).max(32),
        prompt: z.string().min(1).max(600),
        options: z.array(z.string().min(1).max(300)).length(4),
        correctIndex: z.number().int().min(0).max(3),
        explanation: z.string().max(600),
        conceptTag: z.string().min(1).max(60),
      }),
    )
    .min(1)
    .max(20),
  selectedAnswers: z.array(z.number().int().min(-1).max(3)).min(1).max(20),
});

app.post('/api/quiz/assess', async (req: Request, res: Response) => {
  const parsed = quizAssessSchema.safeParse(req.body);
  if (!parsed.success || parsed.data.questions.length !== parsed.data.selectedAnswers.length) {
    res.status(400).json({ error: 'Invalid quiz submission payload.' });
    return;
  }

  const { subjectId, subjectName, topic, difficulty, language, questions, selectedAnswers } =
    parsed.data;
  const subject = resolveQuizSubjectMeta(subjectId, subjectName);

  let correctCount = 0;
  let answeredCount = 0;
  const conceptStats = new Map<string, { correct: number; total: number }>();
  const questionNotes = questions.map((q, idx) => {
    const selectedIndex = selectedAnswers[idx];
    if (selectedIndex >= 0) answeredCount += 1;
    const isCorrect = selectedIndex === q.correctIndex;
    if (isCorrect) correctCount += 1;

    const current = conceptStats.get(q.conceptTag) ?? { correct: 0, total: 0 };
    conceptStats.set(q.conceptTag, {
      correct: current.correct + (isCorrect ? 1 : 0),
      total: current.total + 1,
    });

    return {
      id: q.id,
      isCorrect,
      selectedIndex,
      correctIndex: q.correctIndex,
      coachingNote: q.explanation,
    };
  });

  const totalQuestions = questions.length;
  const unansweredCount = Math.max(0, totalQuestions - answeredCount);
  const incorrectCount = Math.max(0, answeredCount - correctCount);
  const scorePercent = Math.round((correctCount / totalQuestions) * 100);
  const accuracyPercent = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;

  const strengths: string[] = [];
  const weaknesses: string[] = [];
  conceptStats.forEach((stat, tag) => {
    const ratio = stat.correct / stat.total;
    if (ratio >= 0.7 && strengths.length < 10) {
      strengths.push(tag.slice(0, 100));
    } else if (ratio < 0.7 && weaknesses.length < 10) {
      weaknesses.push(tag.slice(0, 100));
    }
  });

  const missedPrompts = questions
    .filter((q, idx) => selectedAnswers[idx] !== q.correctIndex)
    .map((q) => `- [${q.conceptTag}] ${q.prompt}`)
    .slice(0, 8)
    .join('\n');

  let aiFeedback = `You scored ${scorePercent}% (${correctCount}/${totalQuestions}) on ${topic}.`;
  try {
    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: [
        'You are an encouraging academic coach writing concise post-quiz diagnostic feedback. Be specific, constructive, and practical.',
        languageDirective(language),
      ].join('\n'),
      input: [
        `Subject: ${subject.name} | Topic: ${topic} | Difficulty: ${difficulty}`,
        `Score: ${correctCount}/${totalQuestions} (${scorePercent}%) | Accuracy on answered: ${accuracyPercent}% (${answeredCount} answered, ${unansweredCount} skipped)`,
        `Strong concepts: ${strengths.join(', ') || 'Still building foundation'}`,
        `Concepts needing review: ${weaknesses.join(', ') || 'None — strong mastery across tested items'}`,
        missedPrompts ? `Missed or skipped questions:\n${missedPrompts}` : 'The student answered every question correctly.',
        'Write a crisp 2–4 sentence diagnostic assessment explaining what went well and the single most impactful next study step.',
      ].join('\n\n'),
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    if (interaction.output_text?.trim()) {
      aiFeedback = interaction.output_text.trim().slice(0, 3500);
    }
  } catch (error) {
    console.error('Quiz assessment AI feedback fallback triggered:', error instanceof Error ? error.message : String(error));
    aiFeedback =
      language === 'te'
        ? `మీ స్కోరు: ${scorePercent}% (${correctCount}/${totalQuestions}). ${weaknesses.length > 0 ? `మరోసారి రివిజన్ చేయాల్సిన అంశాలు: ${weaknesses.join(', ')}.` : 'అద్భుతమైన ప్రదర్శన!'}`
        : language === 'hi'
          ? `आपका स्कोर: ${scorePercent}% (${correctCount}/${totalQuestions}). ${weaknesses.length > 0 ? `आगे दोहराएँ: ${weaknesses.join(', ')}.` : 'शानदार प्रदर्शन!'}`
          : language === 'ta'
            ? `உங்கள் மதிப்பெண்: ${scorePercent}% (${correctCount}/${totalQuestions}). ${weaknesses.length > 0 ? `மீண்டும் படிக்க வேண்டியவை: ${weaknesses.join(', ')}.` : 'சிறப்பான செயல்திறன்!'}`
            : `You scored ${scorePercent}% (${correctCount}/${totalQuestions}) on ${topic}. ${weaknesses.length > 0 ? `Review next: ${weaknesses.join(', ')}.` : 'Great accuracy across all tested concepts.'}`;
  }

  res.json({
    totalQuestions,
    correctCount,
    incorrectCount,
    answeredCount,
    unansweredCount,
    scorePercent,
    accuracyPercent,
    aiFeedback,
    strengths,
    weaknesses,
    questionNotes,
  });
});

// 4. Personalized Study Recommendations
const recommendationsSchema = z.object({
  subjectId: z.string().min(1).max(64).refine((id) => validSubjectIds.has(id), 'Invalid subject'),
  learningGoal: z.string().max(160).optional(),
  language: languageSchema,
  attempts: z
    .array(
      z.object({
        subjectName: z.string().max(80),
        topic: z.string().max(120),
        difficulty: z.string().max(32),
        scorePercent: z.number().min(0).max(100),
        weaknesses: z.array(z.string().max(120)).max(10),
        strengths: z.array(z.string().max(120)).max(10),
      }),
    )
    .max(25),
});

app.post('/api/recommendations', async (req: Request, res: Response) => {
  const parsed = recommendationsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid study analysis request.' });
    return;
  }

  const { subjectId, learningGoal, language, attempts } = parsed.data;
  const subject = getSubjectById(subjectId);

  const performanceDigest =
    attempts.length > 0
      ? attempts
          .map(
            (a) =>
              `- ${a.subjectName} (${a.topic}, ${a.difficulty}): ${a.scorePercent}% | Weak: ${a.weaknesses.join(', ') || 'none'} | Strong: ${a.strengths.join(', ') || 'none'}`,
          )
          .join('\n')
      : 'No quiz attempts completed yet. Recommend foundational high-impact starting modules.';

  try {
    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: [
        'You are a personalized learning strategist. Produce exactly 3 practical, high-impact study recommendations grounded in the student performance summary, plus a concise overallInsight sentence.',
        languageDirective(language),
      ].join('\n'),
      input: [
        `Active Subject: ${subject.name} (topics: ${subject.topics.join(', ')})`,
        learningGoal ? `Student Goal: ${learningGoal}` : '',
        `Recent Performance:\n${performanceDigest}`,
      ]
        .filter(Boolean)
        .join('\n\n'),
      store: false,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            overallInsight: { type: 'string' },
            recommendations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  focusArea: { type: 'string' },
                  summary: { type: 'string' },
                  priority: { type: 'string', enum: ['high', 'medium', 'low'] },
                  estimatedMinutes: { type: 'integer' },
                  actionSteps: { type: 'array', items: { type: 'string' } },
                },
                required: ['title', 'focusArea', 'summary', 'priority', 'estimatedMinutes', 'actionSteps'],
              },
            },
          },
          required: ['overallInsight', 'recommendations'],
        },
      },
    });

    const data = safeJsonParse<{
      overallInsight: string;
      recommendations: Array<{
        title: string;
        focusArea: string;
        summary: string;
        priority: 'high' | 'medium' | 'low';
        estimatedMinutes: number;
        actionSteps: string[];
      }>;
    }>(interaction.output_text, 'Recommendations response was empty.');

    const recommendations = (data.recommendations ?? []).slice(0, 3).map((rec) => ({
      title: String(rec.title || 'Focused Review').slice(0, 150),
      focusArea: String(rec.focusArea || subject.name).slice(0, 150),
      summary: String(rec.summary || '').slice(0, 1800),
      priority: ['high', 'medium', 'low'].includes(rec.priority) ? rec.priority : 'medium',
      estimatedMinutes: Math.min(300, Math.max(5, Math.round(Number(rec.estimatedMinutes) || 25))),
      actionSteps: Array.isArray(rec.actionSteps)
        ? rec.actionSteps.slice(0, 6).map((s) => String(s).slice(0, 240))
        : [],
    }));

    res.json({
      overallInsight: String(data.overallInsight || '').slice(0, 600),
      recommendations,
    });
  } catch (error) {
    handleGeminiError(error, res, 'Could not generate personalized study recommendations.');
  }
});

// 5. Visual AI Learning — Interactive Concept Flow Diagram & Breakdown
const visualLessonSchema = z.object({
  subjectId: z.string().min(1).max(64).refine((id) => validSubjectIds.has(id), 'Invalid subject'),
  topic: z.string().trim().min(1).max(140),
  language: languageSchema,
});

app.post('/api/visual-lesson', async (req: Request, res: Response) => {
  const parsed = visualLessonSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid topic to visualize.' });
    return;
  }

  const { subjectId, topic, language } = parsed.data;
  const subject = getSubjectById(subjectId);

  try {
    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: [
        'You are a master visual educator who breaks down hard concepts into intuitive visual mental models, step-by-step concept flow diagrams (4 to 6 sequential connected nodes), everyday analogies, and clear worked examples.',
        languageDirective(language),
      ].join('\n'),
      input: `Create an interactive visual learning lesson for ${subject.name} on the topic "${topic}". Include 5 logical diagram flow nodes showing how the concept unfolds step by step, a simple explanation, a memorable analogy, one key formula or core rule, a concrete worked example, and one quick self-check question with answer.`,
      store: false,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            simpleExplanation: { type: 'string' },
            analogy: { type: 'string' },
            keyFormulaOrRule: { type: 'string' },
            workedExample: { type: 'string' },
            checkQuestion: { type: 'string' },
            checkAnswer: { type: 'string' },
            nodes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  step: { type: 'integer' },
                  title: { type: 'string' },
                  shortLabel: { type: 'string' },
                  description: { type: 'string' },
                  example: { type: 'string' },
                },
                required: ['id', 'step', 'title', 'shortLabel', 'description', 'example'],
              },
            },
          },
          required: [
            'title',
            'simpleExplanation',
            'analogy',
            'keyFormulaOrRule',
            'workedExample',
            'nodes',
            'checkQuestion',
            'checkAnswer',
          ],
        },
      },
    });

    const raw = safeJsonParse<{
      title: string;
      simpleExplanation: string;
      analogy: string;
      keyFormulaOrRule?: string;
      workedExample: string;
      checkQuestion?: string;
      checkAnswer?: string;
      nodes: Array<{
        id: string;
        step: number;
        title: string;
        shortLabel: string;
        description: string;
        example: string;
      }>;
    }>(interaction.output_text, 'Visual lesson returned empty JSON.');

    const nodes = (raw.nodes ?? []).slice(0, 6).map((n, idx) => ({
      id: `node-${idx + 1}`,
      step: idx + 1,
      title: String(n.title || `Step ${idx + 1}`).slice(0, 80),
      shortLabel: String(n.shortLabel || `Step ${idx + 1}`).slice(0, 32),
      description: String(n.description || '').slice(0, 600),
      example: String(n.example || '').slice(0, 400),
    }));

    if (nodes.length === 0) {
      res.status(502).json({ error: 'Visual diagram could not be structured. Please try again.' });
      return;
    }

    res.json({
      title: String(raw.title || topic).slice(0, 170),
      subjectId: subject.id,
      topic,
      language,
      simpleExplanation: String(raw.simpleExplanation || '').slice(0, 3800),
      analogy: String(raw.analogy || '').slice(0, 1400),
      keyFormulaOrRule: String(raw.keyFormulaOrRule || '').slice(0, 480),
      workedExample: String(raw.workedExample || '').slice(0, 2800),
      checkQuestion: String(raw.checkQuestion || '').slice(0, 500),
      checkAnswer: String(raw.checkAnswer || '').slice(0, 700),
      nodes,
    });
  } catch (error) {
    handleGeminiError(error, res, 'Could not generate the visual lesson right now.');
  }
});

// 6. Generative AI Content Studio (Notes, Summaries, Question Papers, Explanations, Revision Sheets)
const contentGenerateSchema = z.object({
  subjectId: z.string().min(1).max(64).refine((id) => validSubjectIds.has(id), 'Invalid subject'),
  topic: z.string().trim().min(1).max(140),
  contentType: z.enum(['notes', 'summary', 'question_paper', 'explanation', 'revision_sheet']),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  language: languageSchema,
});

app.post('/api/content/generate', async (req: Request, res: Response) => {
  const parsed = contentGenerateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please select a valid subject, topic, and format.' });
    return;
  }

  const { subjectId, topic, contentType, difficulty, language } = parsed.data;
  const subject = getSubjectById(subjectId);

  const formatPrompt: Record<typeof contentType, string> = {
    notes:
      'Create comprehensive, well-structured college study notes with clear markdown headings, key definitions, formulas/principles, worked example, and key takeaways.',
    summary:
      'Create a crisp, high-yield summary with bulleted core ideas, must-know terms, and a 3-point rapid recap box.',
    question_paper:
      'Create a balanced model question paper with marks allocation: Section A (5 Multiple Choice Questions), Section B (3 Short Answer Questions), Section C (2 Analytical/Long Answer Questions), followed by a concise Answer Key & Marking Hints section.',
    explanation:
      'Write a crystal-clear concept explanation from first principles using simple intuition, everyday analogies, step-by-step logic, and common misconceptions to avoid.',
    revision_sheet:
      'Create an exam-eve revision sheet with a Key Terms table/list, Core Formulas or Rules, and 6 rapid-fire Flashcard Q&A recall pairs.',
  };

  try {
    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: [
        'You are an accomplished university textbook author and exam coach creating crisp, accurate Markdown study materials.',
        languageDirective(language),
      ].join('\n'),
      input: [
        `Subject: ${subject.name}`,
        `Topic: ${topic}`,
        `Level: ${difficulty}`,
        formatPrompt[contentType],
      ].join('\n'),
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const body = interaction.output_text?.trim();
    if (!body) {
      res.status(502).json({ error: 'Generated material was empty. Please try again.' });
      return;
    }

    const titleMap: Record<typeof contentType, string> = {
      notes: `${topic} — Study Notes`,
      summary: `${topic} — Quick Summary`,
      question_paper: `${topic} — Model Question Paper`,
      explanation: `${topic} — Concept Explanation`,
      revision_sheet: `${topic} — Revision Sheet`,
    };

    res.json({
      title: titleMap[contentType].slice(0, 170),
      subjectId: subject.id,
      subjectName: subject.name,
      contentType,
      topic,
      difficulty,
      language,
      body: body.slice(0, 23000),
    });
  } catch (error) {
    handleGeminiError(error, res, 'Could not generate study content right now.');
  }
});

// 7. Personalized Learning Roadmap
const roadmapGenerateSchema = z.object({
  subjectId: z.string().min(1).max(64).refine((id) => validSubjectIds.has(id), 'Invalid subject'),
  learningGoal: z.string().max(160).optional(),
  language: languageSchema,
  topicStats: z
    .array(
      z.object({
        topic: z.string().max(120),
        avgScore: z.number().min(0).max(100),
        band: z.enum(['weak', 'average', 'strong']),
      }),
    )
    .max(20),
});

app.post('/api/roadmap/generate', async (req: Request, res: Response) => {
  const parsed = roadmapGenerateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid roadmap request.' });
    return;
  }

  const { subjectId, learningGoal, language, topicStats } = parsed.data;
  const subject = getSubjectById(subjectId);

  const statsText =
    topicStats.length > 0
      ? topicStats
          .map((t) => `- ${t.topic}: ${t.avgScore}% (${t.band})`)
          .join('\n')
      : `No quiz attempts yet. Design a foundational 4-phase progression covering: ${subject.topics.join(', ')}.`;

  try {
    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: [
        'You are an academic curriculum architect creating a concrete 4-phase personalized learning roadmap. Prioritize weak topics first, reinforce average topics next, and advance strong topics last.',
        languageDirective(language),
      ].join('\n'),
      input: [
        `Active Subject: ${subject.name}`,
        learningGoal ? `Student Goal: ${learningGoal}` : '',
        `Current Topic Performance:\n${statsText}`,
        'Generate exactly 4 sequential roadmap phases (Phase 1 to Phase 4).',
      ]
        .filter(Boolean)
        .join('\n\n'),
      store: false,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            phases: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  phaseNumber: { type: 'integer' },
                  title: { type: 'string' },
                  objective: { type: 'string' },
                  focusTopics: { type: 'array', items: { type: 'string' } },
                  tasks: { type: 'array', items: { type: 'string' } },
                  estimatedHours: { type: 'integer' },
                  targetMastery: { type: 'integer' },
                },
                required: [
                  'phaseNumber',
                  'title',
                  'objective',
                  'focusTopics',
                  'tasks',
                  'estimatedHours',
                  'targetMastery',
                ],
              },
            },
          },
          required: ['phases'],
        },
      },
    });

    const data = safeJsonParse<{
      phases: Array<{
        phaseNumber: number;
        title: string;
        objective: string;
        focusTopics: string[];
        tasks: string[];
        estimatedHours: number;
        targetMastery: number;
      }>;
    }>(interaction.output_text, 'Roadmap generation returned empty JSON.');

    const phases = (data.phases ?? []).slice(0, 4).map((p, idx) => ({
      phaseNumber: idx + 1,
      title: String(p.title || `Phase ${idx + 1}`).slice(0, 150),
      objective: String(p.objective || '').slice(0, 750),
      focusTopics: Array.isArray(p.focusTopics)
        ? p.focusTopics.slice(0, 6).map((t) => String(t).slice(0, 120))
        : [],
      tasks: Array.isArray(p.tasks)
        ? p.tasks.slice(0, 6).map((t) => String(t).slice(0, 240))
        : [],
      estimatedHours: Math.min(40, Math.max(1, Math.round(Number(p.estimatedHours) || 3))),
      targetMastery: Math.min(100, Math.max(50, Math.round(Number(p.targetMastery) || 80))),
    }));

    res.json({ phases });
  } catch (error) {
    handleGeminiError(error, res, 'Could not generate your learning roadmap right now.');
  }
});

// 8. Voice Assistance — Audio Transcription
const allowedAudioMimes = new Set([
  'audio/webm',
  'audio/wav',
  'audio/mp3',
  'audio/mpeg',
  'audio/ogg',
  'audio/mp4',
  'audio/aac',
]);

const transcribeSchema = z.object({
  audioBase64: z.string().min(16).max(8_000_000),
  mimeType: z.string().min(1).max(64),
  language: languageSchema,
});

app.post('/api/voice/transcribe', async (req: Request, res: Response) => {
  const parsed = transcribeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid audio recording payload.' });
    return;
  }

  const baseMime = parsed.data.mimeType.split(';')[0].trim().toLowerCase();
  if (!allowedAudioMimes.has(baseMime)) {
    res.status(400).json({ error: 'Unsupported audio format.' });
    return;
  }

  const hint =
    parsed.data.language === 'te'
      ? 'Transcribe the spoken Telugu or English student question verbatim. Output only the spoken words.'
      : parsed.data.language === 'hi'
        ? 'Transcribe the spoken Hindi or English student question verbatim. Output only the spoken words.'
        : parsed.data.language === 'ta'
          ? 'Transcribe the spoken Tamil or English student question verbatim. Output only the spoken words.'
          : 'Transcribe the student question verbatim. Output only the spoken words.';

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: parsed.data.audioBase64,
          mime_type: baseMime,
        },
        {
          type: 'text',
          text: hint,
        },
      ],
      store: false,
    });

    const transcript = interaction.output_text?.trim() ?? '';
    res.json({ transcript });
  } catch (error) {
    handleGeminiError(error, res, 'Could not transcribe voice recording. Please try speaking again.');
  }
});

// 9. Voice Assistance — Text-to-Speech (supports en-US and te-IN)
const speakSchema = z.object({
  text: z.string().trim().min(1).max(1600),
  voice: z.enum(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']).optional(),
  language: languageSchema,
});

app.post('/api/voice/speak', async (req: Request, res: Response) => {
  const parsed = speakSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide text to read aloud.' });
    return;
  }

  const cleanText = parsed.data.text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_`>~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1200);

  if (!cleanText) {
    res.status(400).json({ error: 'No readable text found.' });
    return;
  }

  const speechLang =
    parsed.data.language === 'te'
      ? 'te-IN'
      : parsed.data.language === 'hi'
        ? 'hi-IN'
        : parsed.data.language === 'ta'
          ? 'ta-IN'
          : 'en-US';

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: cleanText,
          annotations: [
            {
              type: 'speech_metadata',
              style: 'Warm, clear, articulate personal tutor',
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: speechLang,
            voice: parsed.data.voice ?? 'Kore',
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: 'Voice synthesis returned no audio.' });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
    });
  } catch (error) {
    handleGeminiError(error, res, 'Could not synthesize voice audio right now.');
  }
});

// 10. Active Recall Flashcard Deck Generator
const flashcardsSchema = z.object({
  subjectId: z.string().min(1).max(64).refine((id) => validSubjectIds.has(id), 'Invalid subject'),
  topic: z.string().trim().min(1).max(120),
  count: z.number().int().min(4).max(12).default(6),
  language: languageSchema,
  mode: z.enum(['standard', 'weak_topic']).optional().default('standard'),
});

app.post('/api/flashcards', async (req: Request, res: Response) => {
  const parsed = flashcardsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid flashcard settings. Choose 4–12 cards and a valid topic.' });
    return;
  }

  const { subjectId, topic, count, language, mode } = parsed.data;
  const subject = getSubjectById(subjectId);

  const modeNote =
    mode === 'weak_topic'
      ? 'This student struggled with this topic on recent quizzes. Focus on foundational definitions, common misconceptions, and memorable cues.'
      : 'Cover core definitions, formulas/principles, applications, and key distinctions for exam recall.';

  try {
    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: [
        'You are an expert cognitive science tutor crafting high-retention active-recall flashcards.',
        'Each card has a concise question/prompt on the front, a crystal-clear answer on the back (2–4 crisp sentences max), and a short one-line memory hint.',
        languageDirective(language),
      ].join('\n'),
      input: `Create a deck of exactly ${count} flashcards for ${subject.name} on "${topic}". ${modeNote}`,
      store: false,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            cards: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  front: { type: 'string' },
                  back: { type: 'string' },
                  hint: { type: 'string' },
                },
                required: ['id', 'front', 'back', 'hint'],
              },
            },
          },
          required: ['title', 'cards'],
        },
      },
    });

    const data = safeJsonParse<{
      title: string;
      cards: Array<{ id: string; front: string; back: string; hint: string }>;
    }>(interaction.output_text, 'Invalid flashcard response.');

    const cards = (data.cards ?? []).slice(0, count).map((card, index) => ({
      id: card.id || `card-${index + 1}`,
      front: card.front,
      back: card.back,
      hint: card.hint,
    }));

    if (cards.length === 0) {
      res.status(502).json({ error: 'Could not generate flashcards for this topic. Please retry.' });
      return;
    }

    res.json({
      title: data.title || `${topic} Flashcards`,
      subjectId: subject.id,
      subjectName: subject.name,
      topic,
      language,
      cards,
    });
  } catch (error) {
    handleGeminiError(error, res, 'Could not generate flashcards right now. Please try again.');
  }
});

// 11. Multimodal Study Document Analyzer (PDF, Images, TXT/MD/CSV)
const allowedDocImageMimes = new Set(['image/png', 'image/jpeg', 'image/webp']);
const allowedDocTextMimes = new Set([
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
]);

const documentAnalyzeSchema = z.object({
  subjectId: z.string().min(1).max(64).refine((id) => validSubjectIds.has(id), 'Invalid subject'),
  fileName: z.string().trim().min(1).max(160),
  mimeType: z.string().trim().min(1).max(100),
  fileBase64: z.string().min(4).max(8_000_000).optional(),
  textContent: z.string().min(1).max(28_000).optional(),
  mode: z.enum(['summary', 'notes', 'questions', 'explain', 'roadmap']).default('summary'),
  question: z.string().trim().max(500).optional(),
  language: languageSchema,
});

app.post('/api/documents/analyze', async (req: Request, res: Response) => {
  const parsed = documentAnalyzeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please upload a valid PDF, image, or text document (max 5 MB).' });
    return;
  }

  const { subjectId, fileName, mimeType, fileBase64, textContent, mode, question, language } =
    parsed.data;
  const subject = getSubjectById(subjectId);
  const baseMime = mimeType.split(';')[0].trim().toLowerCase();

  const contentBlocks: Array<
    | { type: 'text'; text: string }
    | { type: 'document'; mime_type: string; data: string }
    | { type: 'image'; mime_type: string; data: string }
  > = [];

  if (textContent && (allowedDocTextMimes.has(baseMime) || !fileBase64)) {
    contentBlocks.push({
      type: 'text',
      text: `Document filename: ${fileName}\n\nDocument contents:\n${textContent.slice(0, 24000)}`,
    });
  } else if (fileBase64 && baseMime === 'application/pdf') {
    contentBlocks.push({
      type: 'document',
      mime_type: 'application/pdf',
      data: fileBase64,
    });
  } else if (fileBase64 && allowedDocImageMimes.has(baseMime)) {
    contentBlocks.push({
      type: 'image',
      mime_type: baseMime,
      data: fileBase64,
    });
  } else {
    res.status(400).json({
      error: 'Unsupported file format. Please upload a PDF, PNG/JPG/WEBP image, or TXT/MD/CSV file.',
    });
    return;
  }

  if (mode === 'roadmap') {
    contentBlocks.push({
      type: 'text',
      text: `Analyze this ${subject.name} document ("${fileName}") and create a practical 4-phase study roadmap covering all its core topics from foundation to exam mastery.${question ? ` Extra focus: ${question}` : ''}`,
    });

    try {
      const interaction = await ai.interactions.create({
        model: TEXT_MODEL,
        system_instruction: [
          'You are an academic curriculum architect. Build exactly 4 sequential roadmap phases (Phase 1 to Phase 4) directly from the uploaded study document, plus a short overview summary.',
          languageDirective(language),
        ].join('\n'),
        input: contentBlocks,
        store: false,
        generation_config: { thinking_level: 'minimal' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              phases: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    phaseNumber: { type: 'integer' },
                    title: { type: 'string' },
                    objective: { type: 'string' },
                    focusTopics: { type: 'array', items: { type: 'string' } },
                    tasks: { type: 'array', items: { type: 'string' } },
                    estimatedHours: { type: 'integer' },
                    targetMastery: { type: 'integer' },
                  },
                  required: [
                    'phaseNumber',
                    'title',
                    'objective',
                    'focusTopics',
                    'tasks',
                    'estimatedHours',
                    'targetMastery',
                  ],
                },
              },
            },
            required: ['summary', 'phases'],
          },
        },
      });

      const data = safeJsonParse<{
        summary: string;
        phases: Array<{
          phaseNumber: number;
          title: string;
          objective: string;
          focusTopics: string[];
          tasks: string[];
          estimatedHours: number;
          targetMastery: number;
        }>;
      }>(interaction.output_text, 'Document roadmap response was empty.');

      const phases = (data.phases ?? []).slice(0, 4).map((p, idx) => ({
        phaseNumber: idx + 1,
        title: String(p.title || `Phase ${idx + 1}`).slice(0, 150),
        objective: String(p.objective || '').slice(0, 750),
        focusTopics: Array.isArray(p.focusTopics)
          ? p.focusTopics.slice(0, 6).map((t) => String(t).slice(0, 120))
          : [],
        tasks: Array.isArray(p.tasks)
          ? p.tasks.slice(0, 6).map((t) => String(t).slice(0, 240))
          : [],
        estimatedHours: Math.min(40, Math.max(1, Math.round(Number(p.estimatedHours) || 3))),
        targetMastery: Math.min(100, Math.max(50, Math.round(Number(p.targetMastery) || 80))),
      }));

      res.json({
        title: `${fileName} — 4-Phase Roadmap`,
        mode,
        language,
        output: String(data.summary || `Generated a 4-phase study roadmap from ${fileName}.`).slice(
          0,
          4000,
        ),
        phases,
      });
      return;
    } catch (error) {
      handleGeminiError(error, res, 'Could not build a roadmap from this document right now.');
      return;
    }
  }

  const modeInstructions: Record<'summary' | 'notes' | 'questions' | 'explain', string> = {
    summary:
      'Write a crisp, high-yield Quick Summary with bulleted key points and a 3-sentence voice-friendly recap at the top.',
    notes:
      'Convert this document into clean, exam-ready Markdown study notes with headings, definitions, key rules/formulas, and takeaways.',
    questions:
      'Generate 5 multiple-choice questions and 3 short-answer questions directly from this document, followed by a concise Answer Key.',
    explain:
      'Explain the core concepts from this document in very simple, friendly language with everyday examples and clear step-by-step reasoning.',
  };

  contentBlocks.push({
    type: 'text',
    text: `${modeInstructions[mode]}${question ? `\n\nAlso specifically answer this student question: ${question}` : ''}`,
  });

  try {
    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: [
        `You are StudyAI's expert document tutor for ${subject.name}. Ground every point strictly in the uploaded document.`,
        languageDirective(language),
      ].join('\n'),
      input: contentBlocks,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const output = interaction.output_text?.trim();
    if (!output) {
      res.status(502).json({ error: 'Could not extract readable study content from this file.' });
      return;
    }

    const labels = {
      summary: 'Quick Summary',
      notes: 'Study Notes',
      questions: 'Practice Questions',
      explain: 'Simple Explanation',
    };

    res.json({
      title: `${fileName} — ${labels[mode]}`,
      mode,
      language,
      output: output.slice(0, 22000),
    });
  } catch (error) {
    handleGeminiError(error, res, 'Could not analyze this document right now. Please try again.');
  }
});

// 12. Document Storage Metadata Validator
const documentValidateSchema = z.object({
  subjectId: z.string().min(1).max(64).refine((id) => validSubjectIds.has(id), 'Invalid subject'),
  fileName: z.string().trim().min(1).max(160),
  mimeType: z.string().trim().min(1).max(100),
  sizeBytes: z.number().int().min(1).max(5_242_880),
  mode: z.enum(['summary', 'notes', 'questions', 'explain', 'roadmap']),
  title: z.string().trim().min(1).max(180),
  output: z.string().trim().min(1).max(24_000),
  language: languageSchema,
});

app.post('/api/documents/validate', (req: Request, res: Response) => {
  const parsed = documentValidateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Document record exceeds allowed bounds or has invalid fields.' });
    return;
  }
  const subject = getSubjectById(parsed.data.subjectId);
  res.json({
    record: {
      ownerId: 'student-local',
      subjectId: subject.id,
      subjectName: subject.name,
      fileName: parsed.data.fileName,
      mimeType: parsed.data.mimeType,
      sizeBytes: parsed.data.sizeBytes,
      mode: parsed.data.mode,
      title: parsed.data.title,
      output: parsed.data.output,
      language: parsed.data.language,
    },
  });
});

app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, next: NextFunction) => {
  if (err.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Invalid JSON request body.' });
    return;
  }
  if (err.type === 'entity.too.large') {
    res.status(413).json({ error: 'Uploaded payload is too large (max 5 MB file).' });
    return;
  }
  console.error('Unhandled server error:', err.message);
  if (res.headersSent) {
    next(err);
    return;
  }
  res.status(500).json({ error: 'Internal server error. Please try again.' });
});

app.get('/healthz', (_req: Request, res: Response) => {
  res.status(200).json({ ok: true });
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    const distDir = path.join(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '7d',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`StudyAI server listening on port ${port} (${isProd ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start StudyAI server:', err);
  process.exit(1);
});
