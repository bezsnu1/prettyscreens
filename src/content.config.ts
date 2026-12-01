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

export const collections = { wallpapers };
