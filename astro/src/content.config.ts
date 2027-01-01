/** The content is the Hugo site's own files, read in place. */
import { defineCollection } from "astro:content";
import { file, glob } from "astro/loaders";
import { z } from "astro/zod";
import { readFileSync } from "node:fs";

// a file with comments only parses to null, which the loader cannot take
const yaml = (name: string) => {
  const path = `../data/${name}.yml`;
  return /^\s*[^#\s]/m.test(readFileSync(path, "utf8")) ? file(path) : () => [];
};

const slugs = z.array(z.string()).default([]);
const links = z
  .array(z.object({ label: z.string(), url: z.string() }))
  .default([]);

export const collections = {
  pages: defineCollection({
    loader: glob({
      pattern: ["_index.md", "contact.md", "research/_index.md"],
      base: "../content",
      generateId: ({ entry }) => entry.replace(/\.md$/, ""),
    }),
    schema: z.object({
      title: z.string(),
      description: z.string().optional(),
      heroLead: z.string().optional(),
      heroCaption: z.string().optional(),
      heroButtons: links,
    }),
  }),
  research: defineCollection({
    loader: glob({ pattern: "[!_]*.md", base: "../content/research" }),
    schema: z.object({
      title: z.string(),
      weight: z.number(),
      summary: z.string(),
    }),
  }),
  people: defineCollection({
    loader: yaml("people"),
    schema: z.object({
      name: z.string(),
      position: z.string(),
      affiliations: z.array(z.string()).default([]),
      location: z.string().optional(),
      research: slugs,
      interests: z.array(z.string()).default([]),
      links,
    }),
  }),
  publications: defineCollection({
    loader: yaml("publications"),
    schema: z.object({
      title: z.string(),
      authors: z.string(),
      venue: z.string(),
      year: z.number(),
      doi: z.string().optional(),
      research: slugs,
      links,
    }),
  }),
  projects: defineCollection({
    loader: yaml("projects"),
    schema: z.object({
      title: z.string(),
      description: z.string().optional(),
      url: z.string().optional(),
      research: slugs,
    }),
  }),
  resources: defineCollection({
    loader: yaml("resources"),
    schema: z.object({
      name: z.string(),
      category: z.string(),
      description: z.string(),
      url: z.string(),
      research: slugs,
    }),
  }),
  affiliations: defineCollection({
    loader: yaml("affiliations"),
    schema: z.object({ name: z.string(), url: z.string() }),
  }),
};
