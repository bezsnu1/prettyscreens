import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const resolutionSchema = z.object({
  id: z.string(),
  label: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  path: z.string(),
  size: z.string(),
});

const wallpapers = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/wallpapers' }),
  schema: z.object({
    slug: z.string(),
    title: z.string(),
    description: z.string(),
    tags: z.array(z.string()).min(1),
    category: z.enum(['natura', 'architektura', 'minimalizm', 'kosmos']),
    dominantColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    files: z.object({
      thumbnail: z.string(),
      preview: z.string(),
      og: z.string(),
      resolutions: z.array(resolutionSchema).min(1),
    }),
  }),
});

export const collections = { wallpapers };
