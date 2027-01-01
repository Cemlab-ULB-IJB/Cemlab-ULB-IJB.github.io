/** The words are in content/ and data/, beside this folder. */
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
      pattern: ["*.md", "research/_index.md"],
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
      /** File name in assets/images of a logo that stands in for the title. */
      logo: z.string().optional(),
    }),
  }),
  people: defineCollection({
    loader: yaml("people"),
    schema: z.object({
      name: z.string(),
      position: z.string(),
      email: z.string().optional(),
      affiliations: z.array(z.string()).default([]),
      location: z.string().optional(),
      /** File name in assets/images/people of a picture, shown as a square. */
      photo: z.string().optional(),
      bio: z.string().optional(),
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
      type: z.string().optional(),
      summary: z.string().optional(),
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
    schema: z.object({
      name: z.string(),
      url: z.string(),
      address: z.string(),
      note: z.string(),
    }),
  }),
};
