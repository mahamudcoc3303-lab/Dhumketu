import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MAX_RAW_CHARS = 45000;
const GEMINI_MODEL = 'gemini-4-hydrogen';
const GEMINI_FALLBACK_MODEL = 'gemini-3.5-flash-lite';

function getGeminiClient() {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isAllowedGoogleDocUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (parsed.hostname !== 'docs.google.com') return null;
    if (
      !parsed.pathname.startsWith('/forms/') &&
      !parsed.pathname.startsWith('/document/')
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function htmlToReadableText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|div|li|tr|h[1-6]|br)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function fetchPublicGoogleContent(docUrl: URL): Promise<string> {
  let fetchTarget = docUrl.toString();
  if (docUrl.pathname.startsWith('/document/d/')) {
    const match = docUrl.pathname.match(/\/document\/d\/([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
      fetchTarget = `https://docs.google.com/document/d/${match[1]}/export?format=txt`;
    }
  }
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(fetchTarget, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; RDSLibraryBot/1.0)',
      },
    });
    if (!res.ok) {
      throw new Error(`Could not access Google link (HTTP ${res.status}). Make sure sharing is public.`);
    }
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const raw = await res.text();
    const text = contentType.includes('text/plain') ? raw.trim() : htmlToReadableText(raw);
    if (!text) {
      throw new Error('No readable text found at that Google link. Please paste the text directly.');
    }
    return text.slice(0, MAX_RAW_CHARS);
  } finally {
    clearTimeout(timeoutId);
  }
}

async function parseMcqWithRetry(ai: GoogleGenAI, rawText: string, defaultSubject: string, marksPerQuestion: number) {
  const prompt = [
    'Extract ALL Multiple Choice Questions (MCQs) from the pasted document text below.',
    'Often the document lists questions first (numbered in Bangla like ১, ২, ৩ or English like 1, 2, 3, with options labeled A/B/C/D or ক/খ/গ/ঘ), and lists the answer key at the bottom (e.g., "Answers: 1. B, 2. ক..." or inline with checkmarks).',
    'Carefully match EVERY question to its correct answer index (0 for option A/ক, 1 for B/খ, 2 for C/গ, 3 for D/ঘ).',
    'Rules:',
    '1. Preserve the original language (Bangla, English, or mixed) accurately.',
    '2. Strip option prefixes like "A)", "ক.", "(1)" cleanly from the option text.',
    '3. Each question MUST have 2 to 4 concise non-empty options (pad up to 4 options if fewer only when needed, or keep exact 4 options when 4 are given; never invent fake answers when answers exist).',
    '4. If an answer key exists anywhere in the text (bottom, inline, bolded, or labeled "উত্তর" / "Answer"), strictly use that answer for correctIndex (0-based integer). If a question has no answer key provided, infer the best factual answer and note it in explanation.',
    '5. Keep explanations very short (1 sentence).',
    defaultSubject ? `Context Subject: ${defaultSubject}` : '',
    `Default Marks Per Question: ${marksPerQuestion}`,
    '',
    '--- DOCUMENT TEXT ---',
    rawText,
  ]
    .filter(Boolean)
    .join('\n');

  const modelsToTry = [GEMINI_MODEL, GEMINI_FALLBACK_MODEL];
  let lastErr: unknown;
  for (let attempt = 0; attempt < modelsToTry.length; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: modelsToTry[attempt],
        contents: prompt,
        config: {
          systemInstruction:
            'You are a precision academic exam parser for Bangla and English MCQ papers. Return valid JSON strictly matching the schema.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestedTitle: {
                type: Type.STRING,
                description: 'Suggested concise exam title if present in the text, otherwise empty string.',
              },
              suggestedSubject: {
                type: Type.STRING,
                description: 'Detected subject name if present in the text, otherwise empty string.',
              },
              questions: {
                type: Type.ARRAY,
                description: 'Parsed list of MCQ questions with matched answer keys.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: {
                      type: Type.STRING,
                      description: 'The full question text without the question number prefix.',
                    },
                    options: {
                      type: Type.ARRAY,
                      description: 'Array of 2 to 4 option strings without A/B/C/D or ক/খ/গ/ঘ prefixes.',
                      items: { type: Type.STRING },
                    },
                    correctIndex: {
                      type: Type.INTEGER,
                      description: '0-based index of the correct option in the options array.',
                    },
                    explanation: {
                      type: Type.STRING,
                      description: 'Brief 1-sentence reason or answer key note.',
                    },
                  },
                  required: ['question', 'options', 'correctIndex'],
                },
              },
            },
            required: ['questions'],
          },
        },
      });

      const rawJson = (response.text || '').trim();
      if (!rawJson) {
        throw new Error('Empty response from Gemini AI.');
      }
      return JSON.parse(rawJson);
    } catch (err) {
      lastErr = err;
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 800));
      }
    }
  }
  throw lastErr;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const CAPACITOR_ORIGINS = new Set([
    'https://localhost',
    'capacitor://localhost',
    'http://localhost',
  ]);
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && CAPACITOR_ORIGINS.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    const ai = getGeminiClient();
    res.json({ ok: true, geminiConfigured: Boolean(ai) });
  });

  app.post('/api/mcq/parse', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const sourceUrlRaw = typeof body.sourceUrl === 'string' ? body.sourceUrl.trim() : '';
      let rawText = typeof body.rawText === 'string' ? body.rawText.trim() : '';
      const defaultSubject = typeof body.defaultSubject === 'string' ? body.defaultSubject.trim().slice(0, 120) : '';
      const marksNum = Number(body.marksPerQuestion);
      const marksPerQuestion = Number.isFinite(marksNum) && marksNum > 0 ? marksNum : 1;

      if (!rawText && sourceUrlRaw) {
        const safeDocUrl = isAllowedGoogleDocUrl(sourceUrlRaw);
        if (!safeDocUrl) {
          res.status(400).json({
            ok: false,
            error: 'Please enter a valid public https://docs.google.com/forms or /document URL, or paste the questions directly.',
          });
          return;
        }
        rawText = await fetchPublicGoogleContent(safeDocUrl);
      }

      if (!rawText || rawText.length < 10) {
        res.status(400).json({
          ok: false,
          error: 'Please paste your MCQ questions and answer key in the document area first.',
        });
        return;
      }

      if (rawText.length > MAX_RAW_CHARS) {
        res.status(400).json({
          ok: false,
          error: `Document text is too long (${rawText.length} chars). Please keep under ${MAX_RAW_CHARS} characters.`,
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          ok: false,
          error: 'Gemini API key is not configured on the server. Please set GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const parsed = await parseMcqWithRetry(ai, rawText, defaultSubject, marksPerQuestion);
      const rawQuestions = Array.isArray(parsed?.questions) ? parsed.questions : [];
      const sanitizedQuestions = rawQuestions
        .map((q: Record<string, unknown>, idx: number) => {
          const text = typeof q.question === 'string' ? q.question.trim() : '';
          const optsRaw = Array.isArray(q.options) ? q.options : [];
          const options = optsRaw
            .map((o) => (typeof o === 'string' ? o.trim() : ''))
            .filter(Boolean)
            .slice(0, 6);
          if (!text || options.length < 2) return null;
          let correctIdx = Number(q.correctIndex);
          if (!Number.isInteger(correctIdx) || correctIdx < 0 || correctIdx >= options.length) {
            correctIdx = 0;
          }
          const explanation = typeof q.explanation === 'string' ? q.explanation.trim().slice(0, 300) : '';
          return {
            id: `q_${idx + 1}`,
            text,
            options,
            correctIndex: correctIdx,
            explanation,
          };
        })
        .filter(Boolean);

      if (sanitizedQuestions.length === 0) {
        res.status(422).json({
          ok: false,
          error: 'AI could not find valid MCQ questions in the pasted text. Please make sure questions have at least 2 options.',
        });
        return;
      }

      res.json({
        ok: true,
        suggestedTitle: typeof parsed?.suggestedTitle === 'string' ? parsed.suggestedTitle.trim() : '',
        suggestedSubject: typeof parsed?.suggestedSubject === 'string' ? parsed.suggestedSubject.trim() : '',
        questions: sanitizedQuestions,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to parse MCQ questions with Gemini AI.';
      console.error('POST /api/mcq/parse error:', msg);
      res.status(500).json({
        ok: false,
        error: msg,
      });
    }
  });

  app.post('/api/mcq/select-special', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 200) : '';
      const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 120) : '';
      const rawDifficulty = typeof body.difficultyMode === 'string' ? body.difficultyMode.trim() : 'balanced';
      const difficultyMode = ['random', 'easy', 'medium', 'hard', 'balanced'].includes(rawDifficulty)
        ? rawDifficulty
        : 'balanced';

      interface CleanPoolItem {
        poolIndex: number;
        examTitle: string;
        question: string;
        options: string[];
      }

      const rawPool: unknown[] = Array.isArray(body.pool) ? body.pool : [];
      if (rawPool.length === 0) {
        res.status(400).json({
          ok: false,
          error: 'Please select at least one exam containing MCQ questions.',
        });
        return;
      }
      if (rawPool.length > 300) {
        res.status(400).json({
          ok: false,
          error: 'Question pool exceeds 300 questions. Please select fewer exams at a time.',
        });
        return;
      }

      const cleanPool: CleanPoolItem[] = rawPool
        .map((raw): CleanPoolItem | null => {
          if (!raw || typeof raw !== 'object') return null;
          const item = raw as Record<string, unknown>;
          const poolIndex = Number(item.poolIndex);
          const question = typeof item.question === 'string' ? item.question.trim().slice(0, 600) : '';
          const examTitle = typeof item.examTitle === 'string' ? item.examTitle.trim().slice(0, 100) : '';
          const options = Array.isArray(item.options)
            ? item.options
                .map((o: unknown) => (typeof o === 'string' ? o.trim().slice(0, 160) : ''))
                .filter(Boolean)
                .slice(0, 6)
            : [];
          if (!Number.isInteger(poolIndex) || poolIndex < 0 || !question || options.length < 2) return null;
          return { poolIndex, examTitle, question, options };
        })
        .filter((x): x is CleanPoolItem => Boolean(x));

      if (cleanPool.length === 0) {
        res.status(400).json({ ok: false, error: 'No valid questions in selected exams.' });
        return;
      }

      const validPoolIndices = new Set<number>(cleanPool.map((p) => p.poolIndex));
      const reqCount = Number(body.targetCount);
      const targetCount = Math.min(cleanPool.length, 200, Math.max(1, Number.isFinite(reqCount) ? Math.floor(reqCount) : 10));

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          ok: false,
          error: 'Gemini API key is not configured on the server. Please set GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const difficultyGuide =
        difficultyMode === 'easy'
          ? 'Prioritize foundational, direct-recall, and straightforward questions (easy).'
          : difficultyMode === 'medium'
            ? 'Prioritize conceptual, application-based, and moderate-difficulty questions (medium).'
            : difficultyMode === 'hard'
              ? 'Prioritize tricky, analytical, multi-concept, or challenging questions (hard).'
              : difficultyMode === 'random'
                ? 'Select a diverse, well-spread mix across all source exams.'
                : 'Select a balanced model-test distribution (~30% easy, ~45% medium, ~25% hard) covering different source exams.';

      const catalogText = cleanPool
        .map(
          (item) =>
            `[${item.poolIndex}] (${item.examTitle || 'Exam'}) ${item.question} | Options: ${item.options.join(' / ')}`
        )
        .join('\n');

      const prompt = [
        `Select EXACTLY ${targetCount} DISTINCT questions from the question bank below.`,
        title ? `Target Exam Title: ${title}` : '',
        subject ? `Target Subject: ${subject}` : '',
        `Selection Goal: ${difficultyGuide}`,
        'Rules:',
        `1. Return strictly ${targetCount} unique poolIndex integers that exist in the brackets [poolIndex] below.`,
        '2. Spread picks nicely across different source exams when multiple exams are supplied.',
        '3. Tag each pick difficulty ("easy", "medium", or "hard") and provide a 1-sentence reason in Bangla or English matching the question language.',
        '',
        '--- QUESTION POOL ---',
        catalogText,
      ]
        .filter(Boolean)
        .join('\n');

      const modelsToTry = [GEMINI_MODEL, GEMINI_FALLBACK_MODEL];
      let rawJson = '';
      let lastAiErr: unknown;
      for (let attempt = 0; attempt < modelsToTry.length; attempt++) {
        try {
          const response = await ai.models.generateContent({
            model: modelsToTry[attempt],
            contents: prompt,
            config: {
              systemInstruction:
                'You are an expert exam setter selecting questions for a Model Test from an existing MCQ bank. Return strictly valid JSON matching the schema.',
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  selections: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        poolIndex: {
                          type: Type.INTEGER,
                          description: 'Exact poolIndex integer from the supplied pool.',
                        },
                        difficulty: {
                          type: Type.STRING,
                          description: 'Estimated difficulty: easy, medium, or hard.',
                        },
                        reason: {
                          type: Type.STRING,
                          description: 'Short 1-sentence note why this question fits the selection.',
                        },
                      },
                      required: ['poolIndex', 'difficulty'],
                    },
                  },
                },
                required: ['selections'],
              },
            },
          });
          rawJson = (response.text || '').trim();
          if (rawJson) break;
        } catch (aiErr) {
          lastAiErr = aiErr;
          if (attempt === 0) {
            await new Promise((r) => setTimeout(r, 700));
          }
        }
      }

      if (!rawJson) {
        throw lastAiErr instanceof Error ? lastAiErr : new Error('Empty response from Gemini AI.');
      }
      const parsed = JSON.parse(rawJson);
      const rawSelections = Array.isArray(parsed?.selections) ? parsed.selections : [];
      const seen = new Set<number>();
      const validSelections: Array<{ poolIndex: number; difficulty: string; reason: string }> = [];

      for (const item of rawSelections) {
        const idx = Number(item?.poolIndex);
        if (!Number.isInteger(idx) || !validPoolIndices.has(idx) || seen.has(idx)) continue;
        seen.add(idx);
        const diff = typeof item?.difficulty === 'string' ? item.difficulty.trim().toLowerCase() : 'medium';
        const reason = typeof item?.reason === 'string' ? item.reason.trim().slice(0, 180) : '';
        validSelections.push({
          poolIndex: idx,
          difficulty: ['easy', 'medium', 'hard'].includes(diff) ? diff : 'medium',
          reason,
        });
        if (validSelections.length >= targetCount) break;
      }

      if (validSelections.length === 0) {
        res.status(422).json({
          ok: false,
          error: 'AI could not select valid questions from the pool. Please try again.',
        });
        return;
      }

      res.json({
        ok: true,
        selections: validSelections,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to select questions with Gemini AI.';
      console.error('POST /api/mcq/select-special error:', msg);
      res.status(500).json({
        ok: false,
        error: msg,
      });
    }
  });

  const ALLOWED_APPS_SCRIPT_FILES = new Map<string, string>([
    ['SimulationCode.gs', path.resolve(__dirname, 'apps-script/SimulationCode.gs')],
    ['ExamCode.gs', path.resolve(__dirname, 'apps-script/ExamCode.gs')],
    ['FileCode.gs', path.resolve(__dirname, 'apps-script/FileCode.gs')],
  ]);

  app.get('/apps-script/:filename', (req, res, next) => {
    // Allow Vite middleware to transform ES module imports like `?raw`, `?import`, `?url`
    if (
      req.query.download !== '1' &&
      ('raw' in req.query ||
        'import' in req.query ||
        'url' in req.query ||
        'inline' in req.query)
    ) {
      next();
      return;
    }
    const fileName = String(req.params.filename || '');
    const targetPath = ALLOWED_APPS_SCRIPT_FILES.get(fileName);
    if (!targetPath || !fs.existsSync(targetPath)) {
      res.status(404).type('text/plain; charset=utf-8').send('Script file not found.');
      return;
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    if (req.query.download === '1') {
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    }
    res.sendFile(targetPath);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const apkPath = path.resolve(__dirname, 'downloads/RDS-Library.apk');
    app.get(['/RDS-Library.apk', '/RDS-Library-v1.4.apk', '/RDS-Library-v1.5.apk', '/RDS-Library-v1.6.apk'], (_req, res, next) => {
      if (fs.existsSync(apkPath)) {
        res.setHeader('Content-Type', 'application/vnd.android.package-archive');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Content-Disposition', 'attachment; filename="RDS-Library-v1.6.apk"');
        res.sendFile(apkPath);
        return;
      }
      next();
    });
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RDS Library server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
