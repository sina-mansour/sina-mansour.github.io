import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// The publications, talks and teaching entries are the Markdown files the
// site has always had, read where they are. An entry's id is the last part
// of its permalink, so its address does not change.
const idFromPermalink = ({ data }: { data: Record<string, unknown> }) =>
  String(data.permalink).split('/').filter(Boolean).pop() as string;

const shared = {
  title: z.string(),
  permalink: z.string(),
  date: z.coerce.date(),
  // Set when only the month is known: `date` is then the first of that
  // month, and the entry's page shows the month and the year.
  day_unknown: z.boolean().optional(),
  venue: z.string(),
  tags: z.array(z.string()).optional(),
  redirect_from: z.array(z.string()).optional(),
};

const publications = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './_publications', generateId: idFromPermalink }),
  schema: z.object({
    ...shared,
    excerpt: z.string().optional(),
    paperurl: z.string().optional(),
    citation: z.string().optional(),
    // Where the site's author stands among a publication's authors; used to
    // choose which publications the home page shows.
    author_position: z.enum(['first', 'second', 'last', 'middle']).optional(),
    author_count: z.number().optional(),
  }),
});

const talks = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './_talks', generateId: idFromPermalink }),
  schema: z.object({
    ...shared,
    type: z.string(),
    location: z.string().optional(),
  }),
});

const teaching = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './_teaching', generateId: idFromPermalink }),
  schema: z.object({
    ...shared,
    type: z.string(),
    location: z.string().optional(),
  }),
});

// The sections of the About page, one Markdown file each.
const about = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/about' }),
  schema: z.object({
    title: z.string(),
    order: z.number(),
  }),
});

export const collections = { publications, talks, teaching, about };
