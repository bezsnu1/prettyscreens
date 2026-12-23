import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const wallpapers = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/wallpapers' }),
  schema: z.object({
    title: z.string().max(70),
    description: z.string(),
    story: z.string().optional(),
    category: z.string(),
    tags: z.array(z.string()).default([]),
    color: z.string(), // dominant color, hex
    family: z.enum(['black', 'gray', 'white', 'red', 'orange', 'green', 'blue', 'purple', 'pink']).optional(), // named colour (scripts/color-family.mjs)
    palette: z.array(z.string()).optional(),
    orientation: z.enum(['landscape', 'portrait', 'square']),
    width: z.number(),
    height: z.number(),
    thumb: z.string(),
    preview: z.string(),
    downloads: z.array(z.object({ label: z.string(), width: z.number(), height: z.number(), file: z.string() })).min(1),
    added: z.coerce.date(),
    excludeFromHome: z.boolean().default(false),
  }),
});

// Premium wallpapers sold through Lemon Squeezy. Only watermarked previews live in the repo
// (public/premium/<slug>/); originals are uploaded to Lemon Squeezy and never committed.
const premium = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/premium' }),
  schema: z.object({
    title: z.string().max(70),
    description: z.string(),
    price: z.string(), // display price, e.g. "$4" — the real price is set in Lemon Squeezy
    buyUrl: z.union([z.string().url(), z.literal('')]).default(''), // Lemon Squeezy checkout link (empty while unpublished)
    preview: z.string(), // watermarked preview (<= 1600 px)
    thumb: z.string(),
    phonePreview: z.object({ src: z.string(), width: z.number(), height: z.number() }).optional(), // matching phone version
    series: z.string().optional(), // e.g. "Light on Water"
    width: z.number(), // resolution of the original the buyer gets
    height: z.number(),
    orientation: z.enum(['landscape', 'portrait', 'square']),
    color: z.string().default('#111111'),
    files: z.array(z.string()).default([]), // human-readable list of what is included
    tags: z.array(z.string()).default([]),
    added: z.coerce.date(),
  }),
});

const guidePickQuerySchema = z.object({
  pool: z.enum(['picks', 'browse']).default('browse'),
  curated: z.boolean().optional(),
  orientation: z.enum(['landscape', 'portrait']).optional(),
  minWidth: z.number().optional(),
  minHeight: z.number().optional(),
  minRatio: z.number().optional(),
  maxRatio: z.number().optional(),
  minPortraitRatio: z.number().optional(),
  categories: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  categoriesOrTags: z.boolean().optional(),
  offset: z.number().int().min(0).default(0),
  limit: z.number().int().min(1).default(6),
});

const guides = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/guides' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    h1: z.string(),
    lead: z.string(),
    breadcrumb: z.string(),
    group: z.enum(['Phone', 'Desktop', 'Tips']),
    badge: z.string(),
    indexTitle: z.string(),
    summary: z.string(),
    order: z.number().int(),
    articleClass: z.enum(['prose guide-article', 'prose']).default('prose guide-article'),
    article: z
      .object({
        headline: z.string(),
        description: z.string().optional(),
      })
      .optional(),
    datePublished: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    dateModified: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    quickAnswer: z.string().optional(),
    screenDetector: z.boolean().optional(),
    faqs: z
      .array(
        z.object({
          q: z.string(),
          a: z.string(),
        }),
      )
      .optional(),
    faqId: z.string().optional(),
    faqHeading: z.string().optional(),
    gear: z
      .array(
        z.object({
          label: z.string(),
          query: z.string(),
          note: z.string().optional(),
        }),
      )
      .optional(),
    picks: z
      .discriminatedUnion('mode', [
        z.object({
          mode: z.literal('preset'),
          device: z.enum(['phone', 'desktop']),
          tone: z.enum(['amoled', 'dark']).optional(),
          heading: z.string().optional(),
          href: z.string().optional(),
          linkText: z.string().optional(),
          count: z.number().int().min(1).optional(),
        }),
        z.object({
          mode: z.literal('grid'),
          heading: z.string(),
          href: z.string(),
          linkText: z.string(),
          sectionId: z.string().optional(),
          queries: z.array(guidePickQuerySchema).min(1),
          limit: z.number().int().min(1).optional(),
        }),
        z.object({
          mode: z.literal('matching-pairs'),
          count: z.number().int().min(1).default(3),
        }),
      ])
      .optional(),
    llmsTitle: z.string().optional(),
    llmsSummary: z.string().optional(),
    llmsOrder: z.number().int().optional(),
  }),
});

const toolCopy = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/tool-copy' }),
  schema: z.object({
    route: z.string(),
    title: z.string(),
    description: z.string(),
    h1: z.string(),
    lead: z.string(),
    faqs: z
      .array(
        z.object({
          q: z.string(),
          a: z.string(),
        }),
      )
      .default([]),
  }),
});

export const collections = { wallpapers, premium, guides, toolCopy };
