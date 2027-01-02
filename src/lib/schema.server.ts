import { z } from 'zod';
import type { Libraries, Projects } from '../microcms-types';

const text = z.string().trim().min(1);
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const url = z.url().refine((value) => new URL(value).protocol === 'https:');
const date = z.iso.datetime({ offset: true });
const count = z.number().int().nonnegative();
const user = z.string().regex(/^[a-zA-Z0-9_-]+$/);

const optional = <T extends z.ZodType<string, string>>(schema: T) =>
  z
    .string()
    .nullable()
    .optional()
    .transform((value) => {
      const trimmed = value?.trim();
      return trimmed ? trimmed : undefined;
    })
    .pipe(schema.optional());

const tags = z
  .string()
  .nullable()
  .optional()
  .transform((value) => [
    ...new Set(
      (value ?? '')
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  ]);

const translationStatusValue = z.enum(['auto', 'locked']);
const translationStatus = z
  .union([
    translationStatusValue,
    z.array(translationStatusValue).transform((values) => values[0]),
  ])
  .nullable()
  .optional()
  .transform((value) => value ?? undefined);

const base = z.object({ id: text });

const deriveLibrarySlug = (name: string): string =>
  name
    .trim()
    .replace(/^@[a-z0-9_-]+\//i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const normalizeNpmUrl = (rawUrl: string): string =>
  rawUrl.replace(
    /^https:\/\/(?:www\.)?npmjs\.(?:org|com)\/package\//i,
    'https://www.npmjs.com/package/',
  );

export const librarySchema = base
  .extend({
    slug: optional(slug),
    name: text,
    category: text,
    description: text,
    command: optional(text),
    repoUrl: optional(url),
    npmUrl: optional(url),
    markdown: text,
    order: z.number().int(),
    categoryEn: optional(text),
    descriptionEn: optional(text),
    markdownEn: optional(text),
    translationHash: optional(text),
    translationStatus,
  })
  .transform((lib) => {
    const resolvedSlug = slug.parse(lib.slug ?? deriveLibrarySlug(lib.name));
    const trimmedName = lib.name.trim();
    return {
      ...lib,
      slug: resolvedSlug,
      name: trimmedName,
      command: lib.command ?? `npm install ${trimmedName}`,
      repoUrl: lib.repoUrl ?? `https://github.com/luthpg/${resolvedSlug}`,
      npmUrl: lib.npmUrl ? url.parse(normalizeNpmUrl(lib.npmUrl)) : undefined,
    };
  });

type MicroCMSProjectVisual = Projects['visual'][number];

export const projectVisualValues = [
  'poohma',
  'webapp',
  'browser',
  'mobile',
  'chat',
  'api',
  'terminal',
  'code',
  'dashboard',
  'automation',
  'extension',
  'security',
] as const satisfies readonly MicroCMSProjectVisual[];

type _AssertVisualExhaustive =
  Exclude<
    MicroCMSProjectVisual,
    (typeof projectVisualValues)[number]
  > extends never
    ? true
    : never;
const _visualExhaustive: _AssertVisualExhaustive = true;

const projectVisual = z.enum(projectVisualValues);

export const projectSchema = base
  .extend({
    slug: optional(slug),
    name: text,
    category: text,
    description: text,
    visual: z.union([
      projectVisual,
      z
        .array(projectVisual)
        .min(1)
        .transform(([value]) => value),
    ]),
    featured: z.boolean().default(false),
    tags,
    url: optional(url),
    repoUrl: optional(url),
    librarySlug: optional(slug),
    markdown: optional(text),
    order: z.number().int(),
    categoryEn: optional(text),
    descriptionEn: optional(text),
    markdownEn: optional(text),
    translationHash: optional(text),
    translationStatus,
  })
  .refine((project) => Boolean(project.url || project.librarySlug), {
    message: 'url または librarySlug が必要です',
  });

type _AssertSchemaCompat<
  Raw extends z.input<Schema>,
  Schema extends z.ZodType,
> = Exclude<keyof z.input<Schema>, keyof Raw> extends never ? Schema : never;

const _projectSchemaCheck: _AssertSchemaCompat<Projects, typeof projectSchema> =
  projectSchema;
const _librarySchemaCheck: _AssertSchemaCompat<
  Libraries,
  typeof librarySchema
> = librarySchema;

export const sourceIndexSchema = z.array(
  z
    .object({
      id: slug,
      slug,
      file: text,
      description: text,
      published: z.boolean(),
      publishedAt: date,
      updatedAt: date.optional(),
      zenn: z
        .object({
          user,
          slug: z.string().regex(/^[a-z0-9_-]+$/),
        })
        .nullable()
        .optional(),
      qiita: z
        .object({
          user,
          id: z.string().regex(/^[a-f0-9]{20}$/),
        })
        .nullable()
        .optional(),
    })
    .refine(
      (article) =>
        !article.updatedAt ||
        Date.parse(article.updatedAt) >= Date.parse(article.publishedAt),
      { message: 'updatedAtはpublishedAt以降にしてください' },
    ),
);

export const reactionSchema = z.object({
  url,
  likes: count,
  comments: count,
  stocks: count.optional(),
  fetchedAt: date,
});

export const reactionsSchema = z.object({
  zenn: reactionSchema.optional(),
  qiita: reactionSchema.optional(),
});

export const snapshotSchema = z.object({
  version: z.literal(1),
  items: z.record(z.string(), reactionsSchema),
});

const headingSchema = z.object({
  id: text,
  text: z.string(),
  level: z.number().int(),
});

export const articleSchema = z.object({
  id: slug,
  slug,
  title: text,
  description: text,
  titleEn: text.optional(),
  descriptionEn: text.optional(),
  url: z.string().regex(/^\/articles\/[a-z0-9-]+\/$/),
  tags: z.array(text),
  date,
  updatedAt: date.optional(),
  zennUrl: url.optional(),
  qiitaUrl: url.optional(),
  reactions: reactionsSchema,
});

export const articleDocumentSchema = articleSchema.extend({
  markdown: z.string(),
  html: z.string(),
  headings: z.array(headingSchema),
  hasEmbeds: z.boolean(),
  hasMath: z.boolean(),
  markdownEn: z.string().optional(),
  htmlEn: z.string().optional(),
  headingsEn: z.array(headingSchema).optional(),
  hasEmbedsEn: z.boolean().optional(),
  hasMathEn: z.boolean().optional(),
});

export type TranslationStatus = z.infer<typeof translationStatusValue>;
export type Library = z.infer<typeof librarySchema>;
export type Project = z.infer<typeof projectSchema>;
export type Article = z.infer<typeof articleSchema>;
export type ArticleDocument = z.infer<typeof articleDocumentSchema>;
export type SourceArticle = z.infer<typeof sourceIndexSchema>[number];
export type Reaction = z.infer<typeof reactionSchema>;
export type Reactions = z.infer<typeof reactionsSchema>;
export type ReactionSnapshot = z.infer<typeof snapshotSchema>;

export type SiteContent = {
  projects: Project[];
  articles: Article[];
  libraries: Library[];
};

export type SearchItemType = 'project' | 'docs' | 'article';

export type SearchItem = {
  title: string;
  href: string;
  kind: string;
  type?: SearchItemType;
  keywords: string;
};
