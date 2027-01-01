import { createHash } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import { createClient } from 'microcms-js-sdk';
import { z } from 'zod';
import {
  getValidProjectMarkdown,
  type Library,
  type Project,
  projectSlug,
} from '../src/lib/content';
import { renderMarkdown } from '../src/lib/markdown.server';
import { librarySchema, projectSchema } from '../src/lib/schema.server';
import type { MainServiceSchema } from '../src/microcms-types';

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const REQUEST_TIMEOUT_MS = 90_000;
const SERIAL_INTERVAL_MS = 1_500;
const MAX_TRANSIENT_RETRIES = 4;
const MAX_QUALITY_RETRIES = 1;
const BACKOFF_BASE_MS = 2_000;
const BACKOFF_CAP_MS = 60_000;
const CONSECUTIVE_FAILURE_LIMIT = 3;

type Scope = 'all' | 'libraries' | 'projects';

interface CliOptions {
  dryRun: boolean;
  scope: Scope;
  slug?: string;
  force: boolean;
  overrideLocked: boolean;
}

interface TargetItem {
  endpoint: 'libraries' | 'projects';
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  markdown?: string;
  categoryEn?: string;
  descriptionEn?: string;
  markdownEn?: string;
  translationHash?: string;
  translationStatus?: 'auto' | 'locked';
}

interface ItemResult {
  endpoint: 'libraries' | 'projects';
  slug: string;
  status: 'translated' | 'would-translate' | 'skipped' | 'failed';
  reason: string;
}

class CircuitBreakerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CircuitBreakerError';
  }
}

class SafetySkipError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SafetySkipError';
  }
}

class TransientApiError extends Error {
  readonly retryAfterMs?: number;
  readonly status?: number;

  constructor(
    message: string,
    options?: { retryAfterMs?: number; status?: number },
  ) {
    super(message);
    this.name = 'TransientApiError';
    this.retryAfterMs = options?.retryAfterMs;
    this.status = options?.status;
  }
}

function parseCliArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    dryRun: false,
    scope: 'all',
    force: false,
    overrideLocked: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg) continue;

    if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--force') {
      options.force = true;
    } else if (arg === '--override-locked') {
      options.overrideLocked = true;
    } else if (arg.startsWith('--scope=')) {
      const value = arg.slice('--scope='.length);
      if (value !== 'all' && value !== 'libraries' && value !== 'projects') {
        throw new Error(`Invalid --scope value: ${value}`);
      }
      options.scope = value;
    } else if (arg === '--scope') {
      const value = argv[++i];
      if (value !== 'all' && value !== 'libraries' && value !== 'projects') {
        throw new Error(`Invalid --scope value: ${value ?? '(missing)'}`);
      }
      options.scope = value;
    } else if (arg.startsWith('--slug=')) {
      const value = arg.slice('--slug='.length).trim();
      if (!value) throw new Error('Invalid --slug value');
      options.slug = value;
    } else if (arg === '--slug') {
      const value = argv[++i]?.trim();
      if (!value) throw new Error('Invalid --slug value');
      options.slug = value;
    } else {
      throw new Error(`Unsupported argument: ${arg}`);
    }
  }

  return options;
}

function normalizeNewlines(value: string): string {
  return value.replace(/\r\n?/g, '\n').trim();
}

function computeSourceHash(
  item: Pick<TargetItem, 'category' | 'description' | 'markdown'>,
): string {
  const payload = JSON.stringify({
    category: normalizeNewlines(item.category),
    description: normalizeNewlines(item.description),
    markdown: item.markdown ? normalizeNewlines(item.markdown) : '',
  });
  return createHash('sha256')
    .update(payload, 'utf8')
    .digest('hex')
    .slice(0, 32);
}

function hasCompleteEnglish(item: TargetItem): boolean {
  if (!item.categoryEn?.trim() || !item.descriptionEn?.trim()) {
    return false;
  }
  if (item.markdown && !item.markdownEn?.trim()) {
    return false;
  }
  return true;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function computeBackoffMs(attempt: number, retryAfterMs?: number): number {
  const exp = Math.min(BACKOFF_CAP_MS, BACKOFF_BASE_MS * 2 ** attempt);
  const jittered = Math.floor(Math.random() * exp);
  const candidate = Math.max(500, jittered);
  return retryAfterMs !== undefined
    ? Math.min(BACKOFF_CAP_MS, Math.max(retryAfterMs, candidate))
    : candidate;
}

function parseRetryAfterHeader(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const seconds = Number(headerValue);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.ceil(seconds * 1000);
  }
  const timestamp = Date.parse(headerValue);
  if (!Number.isNaN(timestamp)) {
    return Math.max(0, timestamp - Date.now());
  }
  return undefined;
}

function parseGeminiErrorDetails(bodyText: string): {
  isDailyQuota: boolean;
  retryDelayMs?: number;
  summary: string;
} {
  let isDailyQuota = false;
  let retryDelayMs: number | undefined;
  let summary = bodyText.slice(0, 200);

  try {
    const parsed = JSON.parse(bodyText) as {
      error?: {
        message?: string;
        status?: string;
        details?: Array<{
          '@type'?: string;
          retryDelay?: string;
          violations?: Array<{ quotaId?: string; quotaMetric?: string }>;
        }>;
      };
    };

    const err = parsed.error;
    if (err?.message) {
      summary = err.message.slice(0, 200);
    }

    for (const detail of err?.details ?? []) {
      if (detail.retryDelay) {
        const match = /^(\d+(?:\.\d+)?)s$/i.exec(detail.retryDelay.trim());
        if (match?.[1]) {
          retryDelayMs = Math.ceil(Number(match[1]) * 1000);
        }
      }
      for (const violation of detail.violations ?? []) {
        const id = `${violation.quotaId ?? ''} ${violation.quotaMetric ?? ''}`;
        if (/PerDay|Daily/i.test(id)) {
          isDailyQuota = true;
        }
      }
    }

    if (
      err?.status === 'RESOURCE_EXHAUSTED' &&
      /per\s*day|daily\s*quota/i.test(err.message ?? '')
    ) {
      isDailyQuota = true;
    }
  } catch {
    // Non-JSON error body
  }

  return { isDailyQuota, retryDelayMs, summary };
}

function buildTranslationPrompt(
  item: TargetItem,
  retryFeedback?: string,
): string {
  const sections = [
    'You are a senior software engineer and technical writer translating Japanese developer documentation and portfolio metadata into natural, idiomatic English.',
    '',
    'Strict rules:',
    '- Translate ONLY natural Japanese text into clear, concise English.',
    '- Keep proper nouns, package names, CLI commands, API identifiers, file paths, URLs, and code blocks completely unchanged.',
    '- Preserve all Markdown structure, headings, lists, tables, links, and Zenn-specific syntax (`:::message`, `:::message alert`, `:::details ...`, `@[card](...)`, fenced code blocks with `:filename`) verbatim.',
    '- Do NOT translate code inside fenced code blocks or inline code spans, except natural Japanese comments inside code only if needed for clarity (prefer keeping identifiers and strings untouched).',
    '- For `categoryEn`, provide a concise 1–3 word English category label (e.g. "GAS / Build Tool", "Web App", "CLI / Testing").',
    '- For `descriptionEn`, keep the same tone and line-break structure as the Japanese description.',
  ];

  if (retryFeedback) {
    sections.push(
      '',
      `Previous attempt failed validation: ${retryFeedback}`,
      'Fix the issue and return valid JSON matching the schema.',
    );
  }

  sections.push(
    '',
    'Source content (JSON):',
    JSON.stringify(
      {
        type: item.endpoint === 'libraries' ? 'OSS Library' : 'Project',
        name: item.name,
        category: item.category,
        description: item.description,
        ...(item.markdown ? { markdown: item.markdown } : {}),
      },
      null,
      2,
    ),
  );

  return sections.join('\n');
}

const translationOutputBaseSchema = z.object({
  categoryEn: z.string().trim().min(1),
  descriptionEn: z.string().trim().min(1),
  markdownEn: z.string().trim().optional(),
});

async function callGeminiOnce(params: {
  apiKey: string;
  model: string;
  prompt: string;
  requireMarkdown: boolean;
}): Promise<string> {
  const { apiKey, model, prompt, requireMarkdown } = params;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const responseSchema = {
    type: 'object',
    properties: {
      categoryEn: {
        type: 'string',
        description: 'Concise English category label',
      },
      descriptionEn: {
        type: 'string',
        description: 'English translation of description',
      },
      ...(requireMarkdown
        ? {
            markdownEn: {
              type: 'string',
              description:
                'English translation of markdown preserving all Markdown/Zenn syntax and code blocks',
            },
          }
        : {}),
    },
    required: requireMarkdown
      ? ['categoryEn', 'descriptionEn', 'markdownEn']
      : ['categoryEn', 'descriptionEn'],
  };

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseJsonSchema: responseSchema,
        },
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Network error';
    throw new TransientApiError(`Gemini request failed: ${reason}`);
  }

  const bodyText = await response.text();

  if (!response.ok) {
    const details = parseGeminiErrorDetails(bodyText);
    if (
      response.status === 401 ||
      response.status === 403 ||
      response.status === 404
    ) {
      throw new CircuitBreakerError(
        `Gemini API auth/config error (HTTP ${response.status}): ${details.summary}`,
      );
    }
    if (details.isDailyQuota) {
      throw new CircuitBreakerError(
        `Gemini API daily quota exhausted (HTTP ${response.status}): ${details.summary}`,
      );
    }
    if (response.status === 429 || response.status >= 500) {
      const headerMs = parseRetryAfterHeader(
        response.headers.get('retry-after'),
      );
      throw new TransientApiError(
        `Gemini API transient error (HTTP ${response.status}): ${details.summary}`,
        {
          status: response.status,
          retryAfterMs: details.retryDelayMs ?? headerMs,
        },
      );
    }
    throw new Error(
      `Gemini API error (HTTP ${response.status}): ${details.summary}`,
    );
  }

  let parsedBody: {
    candidates?: Array<{
      finishReason?: string;
      content?: { parts?: Array<{ text?: string }> };
    }>;
    promptFeedback?: { blockReason?: string };
  };

  try {
    parsedBody = JSON.parse(bodyText);
  } catch {
    throw new Error('Gemini API returned non-JSON envelope');
  }

  const blockReason = parsedBody.promptFeedback?.blockReason;
  if (blockReason) {
    throw new SafetySkipError(`Prompt blocked: ${blockReason}`);
  }

  const candidate = parsedBody.candidates?.[0];
  const finishReason = candidate?.finishReason;
  if (
    finishReason === 'SAFETY' ||
    finishReason === 'PROHIBITED_CONTENT' ||
    finishReason === 'RECITATION'
  ) {
    throw new SafetySkipError(`Candidate blocked: ${finishReason}`);
  }

  const text = candidate?.content?.parts
    ?.map((part) => part.text ?? '')
    .join('')
    .trim();

  if (!text) {
    throw new Error(
      `Gemini API returned empty content (finishReason=${finishReason ?? 'unknown'})`,
    );
  }

  return text;
}

async function callGeminiWithRetry(params: {
  apiKey: string;
  model: string;
  prompt: string;
  requireMarkdown: boolean;
}): Promise<string> {
  for (let attempt = 0; attempt <= MAX_TRANSIENT_RETRIES; attempt += 1) {
    try {
      return await callGeminiOnce(params);
    } catch (error) {
      if (
        error instanceof TransientApiError &&
        attempt < MAX_TRANSIENT_RETRIES
      ) {
        const waitMs = computeBackoffMs(attempt, error.retryAfterMs);
        console.warn(
          `  [retry ${attempt + 1}/${MAX_TRANSIENT_RETRIES}] ${error.message} — waiting ${waitMs}ms`,
        );
        await sleep(waitMs);
        continue;
      }
      throw error;
    }
  }
  throw new TransientApiError('Exhausted retries');
}

async function translateItem(params: {
  item: TargetItem;
  apiKey: string;
  model: string;
}): Promise<{
  categoryEn: string;
  descriptionEn: string;
  markdownEn?: string;
}> {
  const { item, apiKey, model } = params;
  const requireMarkdown = Boolean(item.markdown);
  let lastValidationError: string | undefined;

  for (let attempt = 0; attempt <= MAX_QUALITY_RETRIES; attempt += 1) {
    const prompt = buildTranslationPrompt(item, lastValidationError);
    const rawJson = await callGeminiWithRetry({
      apiKey,
      model,
      prompt,
      requireMarkdown,
    });

    try {
      const parsed = translationOutputBaseSchema.parse(JSON.parse(rawJson));
      if (requireMarkdown) {
        const md = parsed.markdownEn?.trim();
        if (!md) {
          throw new Error('markdownEn is empty');
        }
        await renderMarkdown(md, { locale: 'en' });
        return {
          categoryEn: parsed.categoryEn,
          descriptionEn: parsed.descriptionEn,
          markdownEn: md,
        };
      }

      return {
        categoryEn: parsed.categoryEn,
        descriptionEn: parsed.descriptionEn,
      };
    } catch (error) {
      lastValidationError =
        error instanceof Error ? error.message : 'Invalid JSON or Markdown';
      if (attempt < MAX_QUALITY_RETRIES) {
        console.warn(
          `  [quality retry ${attempt + 1}/${MAX_QUALITY_RETRIES}] ${lastValidationError}`,
        );
        continue;
      }
      throw new Error(`Quality gate failed: ${lastValidationError}`);
    }
  }

  throw new Error('Translation failed');
}

function toLibraryTargets(libraries: Library[]): TargetItem[] {
  return libraries.map((lib) => ({
    endpoint: 'libraries',
    id: lib.id,
    slug: lib.slug,
    name: lib.name,
    category: lib.category,
    description: lib.description,
    markdown: lib.markdown,
    categoryEn: lib.categoryEn,
    descriptionEn: lib.descriptionEn,
    markdownEn: lib.markdownEn,
    translationHash: lib.translationHash,
    translationStatus: lib.translationStatus,
  }));
}

function toProjectTargets(projects: Project[]): TargetItem[] {
  return projects.map((proj) => ({
    endpoint: 'projects',
    id: proj.id,
    slug: projectSlug(proj),
    name: proj.name,
    category: proj.category,
    description: proj.description,
    markdown: getValidProjectMarkdown(proj.markdown),
    categoryEn: proj.categoryEn,
    descriptionEn: proj.descriptionEn,
    markdownEn: getValidProjectMarkdown(proj.markdownEn),
    translationHash: proj.translationHash,
    translationStatus: proj.translationStatus,
  }));
}

function writeStepSummary(
  model: string,
  dryRun: boolean,
  results: ItemResult[],
) {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (!summaryPath) return;

  const lines = [
    `## Translation Summary (${dryRun ? 'dry-run' : 'live'}, model: \`${model}\`)`,
    '',
    '| Endpoint | Slug | Status | Reason |',
    '| :--- | :--- | :--- | :--- |',
    ...results.map(
      (r) =>
        `| \`${r.endpoint}\` | \`${r.slug}\` | ${r.status} | ${r.reason} |`,
    ),
    '',
  ];
  appendFileSync(summaryPath, `${lines.join('\n')}\n`, 'utf8');
}

async function main() {
  const options = parseCliArgs(process.argv.slice(2));
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

  const serviceDomain = process.env.MICROCMS_SERVICE_DOMAIN?.trim();
  const readApiKey = process.env.MICROCMS_API_KEY?.trim();
  const writeApiKey = process.env.MICROCMS_WRITE_API_KEY?.trim();
  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();

  if (!serviceDomain || !readApiKey) {
    throw new Error(
      'MICROCMS_SERVICE_DOMAIN and MICROCMS_API_KEY environment variables are required.',
    );
  }

  if (!options.dryRun) {
    if (!geminiApiKey) {
      throw new Error('GEMINI_API_KEY environment variable is required.');
    }
    if (!writeApiKey) {
      throw new Error(
        'MICROCMS_WRITE_API_KEY environment variable is required.',
      );
    }
  }

  const readClient = createClient<MainServiceSchema>({
    serviceDomain,
    apiKey: readApiKey,
  });

  const writeClient =
    !options.dryRun && writeApiKey
      ? createClient<MainServiceSchema>({
          serviceDomain,
          apiKey: writeApiKey,
        })
      : null;

  const targets: TargetItem[] = [];

  if (options.scope === 'all' || options.scope === 'libraries') {
    const rawLibraries = await readClient.getAllContents({
      endpoint: 'libraries',
      queries: { orders: 'order' },
    });
    const libraries = z.array(librarySchema).parse(rawLibraries);
    targets.push(...toLibraryTargets(libraries));
  }

  if (options.scope === 'all' || options.scope === 'projects') {
    const rawProjects = await readClient.getAllContents({
      endpoint: 'projects',
      queries: { orders: 'order' },
    });
    const projects = z.array(projectSchema).parse(rawProjects);
    targets.push(...toProjectTargets(projects));
  }

  const filteredTargets = options.slug
    ? targets.filter((item) => item.slug === options.slug)
    : targets;

  if (options.slug && filteredTargets.length === 0) {
    throw new Error(`No item found matching slug: ${options.slug}`);
  }

  console.log(
    `[translate] scope=${options.scope} dryRun=${options.dryRun} model=${model} items=${filteredTargets.length}`,
  );

  const results: ItemResult[] = [];
  let consecutiveTransientFailures = 0;
  let calledGeminiCount = 0;

  for (const item of filteredTargets) {
    const sourceHash = computeSourceHash(item);

    if (item.translationStatus === 'locked' && !options.overrideLocked) {
      results.push({
        endpoint: item.endpoint,
        slug: item.slug,
        status: 'skipped',
        reason: 'locked',
      });
      console.log(`- [skip:locked] ${item.endpoint}/${item.slug}`);
      continue;
    }

    if (
      !options.force &&
      item.translationHash === sourceHash &&
      hasCompleteEnglish(item)
    ) {
      results.push({
        endpoint: item.endpoint,
        slug: item.slug,
        status: 'skipped',
        reason: 'up-to-date',
      });
      console.log(`- [skip:up-to-date] ${item.endpoint}/${item.slug}`);
      continue;
    }

    if (options.dryRun) {
      const reason = !hasCompleteEnglish(item)
        ? 'missing-en'
        : options.force
          ? 'force'
          : 'hash-changed';
      results.push({
        endpoint: item.endpoint,
        slug: item.slug,
        status: 'would-translate',
        reason,
      });
      console.log(`- [dry-run:${reason}] ${item.endpoint}/${item.slug}`);
      continue;
    }

    if (calledGeminiCount > 0) {
      await sleep(SERIAL_INTERVAL_MS);
    }
    calledGeminiCount += 1;

    try {
      console.log(`- [translating] ${item.endpoint}/${item.slug}...`);
      const translated = await translateItem({
        item,
        apiKey: geminiApiKey as string,
        model,
      });

      const patchContent = {
        categoryEn: translated.categoryEn,
        descriptionEn: translated.descriptionEn,
        translationHash: sourceHash,
        translationStatus: ['auto'] as ('auto' | 'locked')[],
        ...(translated.markdownEn ? { markdownEn: translated.markdownEn } : {}),
      };

      if (writeClient) {
        if (item.endpoint === 'libraries') {
          await writeClient.update({
            endpoint: 'libraries',
            contentId: item.id,
            content: patchContent,
          });
        } else {
          await writeClient.update({
            endpoint: 'projects',
            contentId: item.id,
            content: patchContent,
          });
        }
      }

      consecutiveTransientFailures = 0;
      results.push({
        endpoint: item.endpoint,
        slug: item.slug,
        status: 'translated',
        reason: `hash=${sourceHash.slice(0, 8)}`,
      });
      console.log(`  [saved] ${item.endpoint}/${item.slug}`);
    } catch (error) {
      if (error instanceof SafetySkipError) {
        results.push({
          endpoint: item.endpoint,
          slug: item.slug,
          status: 'skipped',
          reason: error.message,
        });
        console.warn(
          `  [skip:safety] ${item.endpoint}/${item.slug}: ${error.message}`,
        );
        continue;
      }

      if (error instanceof CircuitBreakerError) {
        results.push({
          endpoint: item.endpoint,
          slug: item.slug,
          status: 'failed',
          reason: error.message,
        });
        console.error(`  [circuit-breaker] ${error.message}`);
        break;
      }

      const message = error instanceof Error ? error.message : 'Unknown error';
      results.push({
        endpoint: item.endpoint,
        slug: item.slug,
        status: 'failed',
        reason: message,
      });
      console.error(`  [failed] ${item.endpoint}/${item.slug}: ${message}`);

      if (error instanceof TransientApiError) {
        consecutiveTransientFailures += 1;
        if (consecutiveTransientFailures >= CONSECUTIVE_FAILURE_LIMIT) {
          console.error(
            `[circuit-breaker] Aborting after ${CONSECUTIVE_FAILURE_LIMIT} consecutive transient failures.`,
          );
          break;
        }
      }
    }
  }

  writeStepSummary(model, options.dryRun, results);

  const translatedCount = results.filter(
    (r) => r.status === 'translated',
  ).length;
  const wouldCount = results.filter(
    (r) => r.status === 'would-translate',
  ).length;
  const skippedCount = results.filter((r) => r.status === 'skipped').length;
  const failedCount = results.filter((r) => r.status === 'failed').length;

  console.log(
    `[translate] done: translated=${translatedCount} wouldTranslate=${wouldCount} skipped=${skippedCount} failed=${failedCount}`,
  );

  if (failedCount > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(
    `[translate] fatal: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
});
