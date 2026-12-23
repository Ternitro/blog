import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'
import { parseSiteDate } from './lib/format'

/** 日期字段：不带时区的 `YYYY-MM-DD` / `YYYY-MM-DD HH:mm` 按北京时间解析 */
const siteDate = z.union([z.string(), z.date()]).transform((value) => parseSiteDate(value))

const blogs = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blogs' }),
  schema: z.object({
    title: z.string(),
    description: z.string().default(''),
    // 自定义文章链接：/blogs/<slug>/；不写时使用文件路径作为 slug
    slug: z
      .string()
      .regex(/^[A-Za-z0-9][A-Za-z0-9_-]*(?:\/[A-Za-z0-9][A-Za-z0-9_-]*)*$/, 'slug 只能包含字母、数字、-、_、/')
      .optional(),
    pubDate: siteDate,
    lastModDate: siteDate.optional(),
    // 多级分类：category: 技术/前端 或 category: [技术, 前端]
    category: z.union([z.string(), z.array(z.string())]).default('随笔'),
    tags: z.array(z.string()).default([]),
    cover: z.string().optional(),
    coverAlt: z.string().optional(),
    draft: z.boolean().default(false),
    toc: z.boolean().default(true),
    // 置顶：true / 数字权重（越大越靠前）
    pinned: z.union([z.boolean(), z.number()]).default(false),
  }),
})

const interests = defineCollection({
  loader: glob({ pattern: '*.{md,mdx}', base: './src/content/interests' }),
  schema: z.object({
    title: z.string(),
    description: z.string().default(''),
    order: z.number().default(99),
  }),
})

const pages = defineCollection({
  loader: glob({ pattern: '*.{md,mdx}', base: './src/content/pages' }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string().default(''),
  }),
})

export const collections = { blogs, interests, pages }
