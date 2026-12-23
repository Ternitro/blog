/** 日期与文字统计工具（日期统一按北京时间 UTC+8 计算，避免构建机或访客时区把凌晨的文章挪到前一天）。 */

/** 站点时区偏移：Asia/Shanghai（UTC+8，无夏令时） */
const SITE_UTC_OFFSET_MS = 8 * 60 * 60 * 1000
const DAY_MS = 86_400_000

export function pad2(n: number) {
  return String(n).padStart(2, '0')
}

/** 把时刻平移成北京时间的「墙上时间」，之后用 getUTC* 读取年月日时分 */
function toSiteDate(input: Date | string) {
  const d = typeof input === 'string' ? new Date(input) : input
  return new Date(d.getTime() + SITE_UTC_OFFSET_MS)
}

const NAIVE_DATE_RE = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?$/

/**
 * 解析 frontmatter 日期：
 * - `2026-12-22` / `2026-12-22 02:15` / `2026-12-22 02:15:30`（不带时区）按北京时间处理
 * - 带时区（`Z` / `+08:00`）的字符串或 YAML 已解析的 Date 按原时刻处理
 */
export function parseSiteDate(input: unknown): Date {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) throw new Error('无效日期')
    // YAML 会把纯日期 2026-12-22 解析成 UTC 零点；这里按北京时间的当天 00:00 处理
    if (
      input.getUTCHours() === 0 &&
      input.getUTCMinutes() === 0 &&
      input.getUTCSeconds() === 0 &&
      input.getUTCMilliseconds() === 0
    ) {
      return new Date(input.getTime() - SITE_UTC_OFFSET_MS)
    }
    return input
  }
  const raw = String(input ?? '').trim()
  const match = NAIVE_DATE_RE.exec(raw)
  if (match) {
    const [, y, mo, d, h = '0', mi = '0', s = '0'] = match
    const utc = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s))
    return new Date(utc - SITE_UTC_OFFSET_MS)
  }
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) throw new Error(`无效日期：${raw}`)
  return date
}

/** 2026 年 12 月 18 日 */
export function formatCnDate(input: Date | string) {
  const d = toSiteDate(input)
  return `${d.getUTCFullYear()} 年 ${d.getUTCMonth() + 1} 月 ${d.getUTCDate()} 日`
}

/** 是否精确到了时分：只有北京时间的 00:00（只写日期）返回 false */
export function hasSiteTime(input: Date | string) {
  const d = toSiteDate(input)
  return d.getUTCHours() !== 0 || d.getUTCMinutes() !== 0 || d.getUTCSeconds() !== 0
}

/** 2026 年 12 月 18 日 02:15（只写了日期的文章不显示时间） */
export function formatCnDateTime(input: Date | string) {
  const base = formatCnDate(input)
  if (!hasSiteTime(input)) return base
  const d = toSiteDate(input)
  return `${base} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`
}

/** 12.18 */
export function formatShortDate(input: Date | string) {
  const d = toSiteDate(input)
  return `${pad2(d.getUTCMonth() + 1)}.${pad2(d.getUTCDate())}`
}

/** 12-18（归档时间线用） */
export function formatMonthDay(input: Date | string) {
  const d = toSiteDate(input)
  return `${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`
}

/** 2026.12.18 */
export function formatDotDate(input: Date | string) {
  const d = toSiteDate(input)
  return `${d.getUTCFullYear()}.${pad2(d.getUTCMonth() + 1)}.${pad2(d.getUTCDate())}`
}

/** 北京时间的公历年份 */
export function siteYear(input: Date | string) {
  return toSiteDate(input).getUTCFullYear()
}

/** 相对日期：今天 / 昨天 / N 天前 / M 月 D 日（按北京时间的自然日比较） */
export function formatRelativeDate(input: Date | string, now = new Date()) {
  const d = toSiteDate(input)
  const n = toSiteDate(now)
  const a = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
  const b = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate())
  const days = Math.round((b - a) / DAY_MS)
  if (days <= 0) return '今天'
  if (days === 1) return '昨天'
  if (days < 30) return `${days} 天前`
  if (d.getUTCFullYear() === n.getUTCFullYear()) {
    return `${d.getUTCMonth() + 1} 月 ${d.getUTCDate()} 日`
  }
  return `${d.getUTCFullYear()}.${pad2(d.getUTCMonth() + 1)}.${pad2(d.getUTCDate())}`
}

const CJK_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g
const LATIN_RE = /[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g

/** 中文按字、英文按词统计字数 */
export function countWords(text: string) {
  const cjk = text.match(CJK_RE)?.length ?? 0
  const latin = text.match(LATIN_RE)?.length ?? 0
  return cjk + latin
}

/** 按每分钟约 350 字估算阅读时间（不足 1 分钟按 1 分钟） */
export function readingMinutes(words: number) {
  return Math.max(1, Math.round(words / 350))
}

/** 粗略去掉 Markdown 语法，用于搜索索引与摘要 */
export function stripMarkdown(md: string) {
  return md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/[*_~]{1,3}/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
