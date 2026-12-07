import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

// Projects: one Markdown file per project in src/content/work/.
// The file name is the URL slug: src/content/work/inventory-manager.md -> /work/inventory-manager
const work = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/work" }),
  schema: z.object({
    title: z.string(),
    category: z.enum(["frontend", "desktop", "marketing"]),
    summary: z.string(),
    tags: z.array(z.string()).default([]),
    year: z.number().optional(),
    result: z.string().optional(), // e.g. "+180% engagement"
    featured: z.boolean().default(false), // shown on the home page
    sample: z.boolean().default(false), // shows a "Sample project" badge
    order: z.number().default(100), // lower comes first
    image: z.string().optional(), // e.g. "/work/shop.png" in /public
    links: z
      .object({
        live: z.string().optional(),
        code: z.string().optional(),
      })
      .default({}),
  }),
});

// Blog posts: one .md or .mdx file per post in src/content/blog/.
const blog = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/blog" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    summary: z.string(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { work, blog };
