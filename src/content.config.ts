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
    downloads: z.array(z.object({ label: z.string(), width: z.number(), height: z.number(), file: z.string() })),
    added: z.coerce.date(),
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

export const collections = { wallpapers, premium };
