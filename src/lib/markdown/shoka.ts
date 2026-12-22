/**
 * Shoka 风格 Markdown 扩展（纯字符串预处理，浏览器与构建时共用）。
 *
 * 为什么在 Markdown 解析前做字符串预处理：
 * - +++ 折叠、;;; 标签卡、{% media %} 等写法会与 GFM 的分隔线 / 列表 / 表格冲突；
 * - 生成统一的 HTML 片段后，构建端（remark 重新解析）与写作台（marked）能共用同一份结果。
 *
 * 注意：所有作者输入都会在这里转义；输出只包含本模块生成的安全标签与属性。
 */

export interface MarkdownFeatureOptions {
  gfm?: boolean
  codeHighlight?: boolean
  math?: boolean
  mermaid?: boolean
  infographic?: boolean
  linkCard?: boolean
  note?: boolean
  folding?: boolean
  tabs?: boolean
  textEffects?: boolean
  hidden?: boolean
  ruby?: boolean
  quiz?: boolean
  media?: boolean
  showcase?: boolean
  stats?: boolean
}

export type ResolvedMarkdownFeatures = Required<MarkdownFeatureOptions>

const DEFAULT_FEATURES: ResolvedMarkdownFeatures = {
  gfm: true,
  codeHighlight: true,
  math: true,
  mermaid: true,
  infographic: true,
  linkCard: true,
  note: true,
  folding: true,
  tabs: true,
  textEffects: true,
  hidden: true,
  ruby: true,
  quiz: true,
  media: true,
  showcase: true,
  stats: true,
}

export function resolveMarkdownFeatures(options?: MarkdownFeatureOptions): ResolvedMarkdownFeatures {
  return { ...DEFAULT_FEATURES, ...options }
}

/* ==========================================================================
   基础工具
   ========================================================================== */

export function escapeHtml(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export function escapeAttr(text: string) {
  return escapeHtml(text).replace(/'/g, '&#39;')
}

function unquote(raw: string) {
  const text = raw.trim()
  if (text.length >= 2 && text.startsWith('"') && text.endsWith('"')) {
    return text.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\')
  }
  if (text.length >= 2 && text.startsWith("'") && text.endsWith("'")) {
    return text.slice(1, -1).replace(/''/g, "'")
  }
  return text
}

/** 只允许 http(s) 与站内绝对路径，挡住 javascript: / data: 等危险协议 */
export function safeUrl(raw: string) {
  const value = raw.trim()
  if (/^https?:\/\//i.test(value)) return value
  if (/^\/(?!\/)/.test(value)) return value
  return ''
}

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url.replace(/^https?:\/\//i, '').split('/')[0]
  }
}

function parseClasses(attr: string | undefined): string[] {
  if (!attr) return []
  const classes: string[] = []
  for (const token of attr.split(/\s+/)) {
    if (!token.startsWith('.')) continue
    const name = token.slice(1)
    if (/^[A-Za-z][\w-]*$/.test(name) && !classes.includes(name)) classes.push(name)
  }
  return classes
}

/* ==========================================================================
   行内语法
   ========================================================================== */

/** 行内需原样保留的区域：反斜杠转义、行内代码、行内 / 独立公式 */
const INLINE_PROTECTED_RE = /\\[\s\S]|`[^`\n]*`|\$\$[^$\n]+\$\$|\$[^$\n]+\$/g
const CODE_SPAN_RE = /(`+)([^`\n]*?)\1/g

function transformSegment(segment: string, f: ResolvedMarkdownFeatures): string {
  let text = segment

  // 注音：{汉字^かんじ}、{文字^=全词注音}、{文字^*}(着重点)
  if (f.ruby) {
    text = text.replace(/\{([^{}^.\n][^{}^\n]*?)\^([^{}\n]+?)\}/g, (_, base: string, annotation: string) => {
      if (annotation === '*') return `<span class="shoka-emphasis">${escapeHtml(base)}</span>`
      const reading = annotation.startsWith('=') ? annotation.slice(1) : annotation
      return `<ruby>${escapeHtml(base)}<rp>(</rp><rt>${escapeHtml(reading)}</rt><rp>)</rp></ruby>`
    })
  }

  // 隐藏文字：!!内容!! 与 !!内容!!{.blur}
  if (f.hidden) {
    text = text.replace(/(?<!!)!!([^\s!][^!\n]*?)!!(?:\{([^{}\n]+)\})?/g, (_, content: string, attr?: string) => {
      const classes = parseClasses(attr)
      if (classes.includes('blur')) {
        return `<span class="shoka-spoiler shoka-spoiler--blur" tabindex="0">${escapeHtml(content)}</span>`
      }
      return `<span class="shoka-spoiler" role="button" tabindex="0">${escapeHtml(content)}</span>`
    })
  }

  if (f.textEffects) {
    // 下划线：++文字++{.wavy .primary}
    text = text.replace(
      /(?<![\\+])\+\+([^\s+](?:[^+\n]*[^\s+])?)\+\+(?:\{([^{}\n]+)\})?/g,
      (_, content: string, attr?: string) => {
        const classes = parseClasses(attr).filter((name) => name !== 'kbd')
        const cls = ['shoka-ins', ...classes].join(' ')
        return `<ins class="${cls}">${escapeHtml(content)}</ins>`
      },
    )
    // 高亮：==文字==
    text = text.replace(/(?<![=\\])(?<![\\])==([^\s=](?:[^=\n]*[^\s=])?)==(?!=)/g, (_, content: string) => {
      return `<mark class="shoka-mark">${escapeHtml(content)}</mark>`
    })
    // 行内属性：[文字]{.class #id} / [Ctrl]{.kbd}
    text = text.replace(/(?<!!)\[([^\]\n]+)\]\{([^{}\n]+)\}/g, (match, content: string, attr: string) => {
      const classes = parseClasses(attr)
      if (classes.length === 0) return match
      if (classes.includes('kbd')) return `<kbd class="${classes.join(' ')}">${escapeHtml(content)}</kbd>`
      return `<span class="${classes.join(' ')}">${escapeHtml(content)}</span>`
    })
    // 下标 / 上标（单波浪线 / 单脱字符，不能碰到 ~~删除线~~）
    text = text.replace(/(?<![~\\])~([^\s~\n]+)~(?!~)/g, (_, content: string) => `<sub>${escapeHtml(content)}</sub>`)
    text = text.replace(/(?<![\\^])\^([^\s^\n]+)\^(?!\^)/g, (_, content: string) => `<sup>${escapeHtml(content)}</sup>`)
  }

  return text
}

/** 处理一行普通 Markdown 文本里的 Shoka 行内语法；代码与公式片段原样保留 */
export function transformInline(text: string, features: ResolvedMarkdownFeatures): string {
  if (!text) return text
  if (!features.textEffects && !features.hidden && !features.ruby) return text
  let out = ''
  let last = 0
  INLINE_PROTECTED_RE.lastIndex = 0
  for (let match = INLINE_PROTECTED_RE.exec(text); match !== null; match = INLINE_PROTECTED_RE.exec(text)) {
    if (match.index > last) out += transformSegment(text.slice(last, match.index), features)
    out += match[0]
    last = match.index + match[0].length
  }
  if (last < text.length) out += transformSegment(text.slice(last), features)
  return out
}

/** 给不能走 Markdown 二次解析的片段（标题、题干、解析）用：支持行内代码与全部行内语法 */
function renderRich(text: string, f: ResolvedMarkdownFeatures): string {
  let out = ''
  let last = 0
  CODE_SPAN_RE.lastIndex = 0
  for (let match = CODE_SPAN_RE.exec(text); match !== null; match = CODE_SPAN_RE.exec(text)) {
    if (match.index > last) out += transformInline(text.slice(last, match.index), f)
    out += `<code>${escapeHtml(match[2])}</code>`
    last = match.index + match[0].length
  }
  if (last < text.length) out += transformInline(text.slice(last), f)
  return out
}

/* ==========================================================================
   块级渲染器
   ========================================================================== */

interface RenderContext {
  counters: { tab: number; quiz: number }
}

function renderDiagram(kind: 'mermaid' | 'infographic', source: string) {
  const label = kind === 'mermaid' ? 'Mermaid' : 'Infographic'
  return [
    `<figure class="shoka-diagram shoka-diagram--${kind}" data-diagram="${kind}">`,
    `<div class="shoka-diagram__canvas" aria-label="${label} 图表"></div>`,
    `<pre class="shoka-diagram__source"><code>${escapeHtml(source)}</code></pre>`,
    '</figure>',
  ].join('\n')
}

function renderNote(type: string, noIcon: boolean, inner: string) {
  return [
    `<div class="shoka-note shoka-note--${type}${noIcon ? ' shoka-note--no-icon' : ''}" role="note">`,
    '<div class="shoka-note__body">',
    '',
    inner,
    '',
    '</div>',
    '</div>',
  ].join('\n')
}

function renderCollapse(style: string, title: string, inner: string, f: ResolvedMarkdownFeatures) {
  return [
    `<details class="shoka-collapse shoka-collapse--${style}">`,
    `<summary class="shoka-collapse__summary">${renderRich(title, f)}</summary>`,
    '<div class="shoka-collapse__body">',
    '',
    inner,
    '',
    '</div>',
    '</details>',
  ].join('\n')
}

function renderTabs(
  groupId: string,
  panels: { name: string; inner: string }[],
  f: ResolvedMarkdownFeatures,
  ctx: RenderContext,
) {
  const uid = `shoka-tabs-${ctx.counters.tab++}`
  const lines: string[] = ['', `<div class="shoka-tabs" data-tab-group="${escapeAttr(groupId)}">`]
  panels.forEach((_, index) => {
    lines.push(
      `<input class="shoka-tabs__radio" type="radio" name="${uid}" id="${uid}-${index}"${index === 0 ? ' checked' : ''}>`,
    )
  })
  panels.forEach((panel, index) => {
    lines.push(`<label class="shoka-tabs__label" for="${uid}-${index}">${renderRich(panel.name, f)}</label>`)
  })
  lines.push('<div class="shoka-tabs__panels">')
  panels.forEach((panel) => {
    lines.push('<div class="shoka-tabs__panel" role="tabpanel">', '', panel.inner, '', '</div>')
  })
  lines.push('</div>', '</div>', '')
  return lines.join('\n')
}

/** 轻量解析 YAML 风格的列表（只支持 `- key: value` 与紧随其后的缩进 key: value） */
function parseKeyValueList(inner: string): Record<string, string>[] {
  const items: Record<string, string>[] = []
  let current: Record<string, string> | null = null
  for (const rawLine of inner.split('\n')) {
    const line = rawLine.replace(/\t/g, '  ')
    if (!line.trim()) continue
    const dash = /^\s*-\s+(.*)$/.exec(line)
    if (dash) {
      current = {}
      items.push(current)
      const content = dash[1].trim()
      const kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(content)
      if (kv) current[kv[1]] = unquote(kv[2])
      else current.url = unquote(content)
      continue
    }
    const kv = /^\s+([A-Za-z_][\w-]*):\s*(.*)$/.exec(line)
    if (kv && current) current[kv[1]] = unquote(kv[2])
  }
  return items
}

interface MediaItem {
  name: string
  url: string
  poster: string
  /** 已规范化的 CSS aspect-ratio 值（如 `4 / 3`），留空表示等元数据到达后自动读取 */
  ratio: string
}

/** 把 4/3、4:3、1440x1080、1.333 之类的写法规范化为 CSS aspect-ratio 值 */
function normalizeRatio(raw: string): string {
  const text = raw.trim().replace(/：/g, ':')
  if (!text) return ''
  const pair = /^(\d+(?:\.\d+)?)\s*[:/xX×]\s*(\d+(?:\.\d+)?)$/.exec(text)
  if (pair) {
    const w = Number(pair[1])
    const h = Number(pair[2])
    return w > 0 && h > 0 ? `${w} / ${h}` : ''
  }
  const single = Number(text)
  return Number.isFinite(single) && single > 0 ? `${single} / 1` : ''
}

function toMediaItems(rows: Record<string, string>[]): MediaItem[] {
  return rows
    .map((row) => ({
      name: row.name || row.title || '',
      url: safeUrl(row.url || row.src || ''),
      poster: safeUrl(row.poster || row.cover || ''),
      ratio: normalizeRatio(row.ratio || row.aspect || (row.width && row.height ? `${row.width}/${row.height}` : '')),
    }))
    .filter((item) => item.url !== '')
}

function renderMedia(kind: 'audio' | 'video', items: MediaItem[]) {
  if (items.length === 0) return ''
  const body = items
    .map((item) => {
      const name = item.name ? `<span class="shoka-media__name">${escapeHtml(item.name)}</span>` : ''
      if (kind === 'audio') {
        return [
          '<div class="shoka-media__item">',
          name,
          `<audio controls preload="metadata" src="${escapeAttr(item.url)}"></audio>`,
          '</div>',
        ].join('')
      }
      const poster = item.poster ? ` poster="${escapeAttr(item.poster)}"` : ''
      // 有 ratio 时用内联变量锁死比例，骨架与成片尺寸完全一致；没有则由脚本读元数据补齐
      const frameAttrs = [
        'class="shoka-media__frame"',
        item.ratio ? ` style="--media-ratio:${item.ratio}" data-ratio="fixed"` : '',
        item.poster ? ' data-poster="1"' : '',
      ].join('')
      return [
        '<div class="shoka-media__item">',
        `<div ${frameAttrs}>`,
        `<video controls preload="metadata" playsinline src="${escapeAttr(item.url)}"${poster}></video>`,
        '<div class="shoka-media__skeleton" aria-hidden="true">',
        '<span class="shoka-media__ring"></span>',
        '<span class="shoka-media__error">视频加载失败，点击重试</span>',
        '</div>',
        '</div>',
        name,
        '</div>',
      ].join('')
    })
    .join('')
  return `<figure class="shoka-media shoka-media--${kind}">${body}</figure>`
}

const SHOWCASE_PLACEHOLDER =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<rect x="3" y="4" width="18" height="16" rx="2"></rect>' +
  '<circle cx="8.5" cy="9.5" r="1.5"></circle>' +
  '<path d="M21 15l-4.5-4.5L7 20"></path>' +
  '</svg>'

const SHOWCASE_STAR =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path></svg>'

const SHOWCASE_PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"></path></svg>'
const SHOWCASE_DOWNLOAD_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v11m0 0 4-4m-4 4-4-4M5 17v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>'

type ShowcaseLayout = 'square' | 'poster' | 'wide' | 'row'

function normalizeShowcaseLayout(raw: string): ShowcaseLayout {
  const value = raw.trim().toLowerCase()
  if (value === 'poster') return 'poster'
  if (value === 'wide') return 'wide'
  if (value === 'row' || value === 'playlist' || value === 'list') return 'row'
  return 'square'
}

interface ShowcaseItem {
  name: string
  meta: string
  kind: string
  status: string
  note: string
  desc: string
  cover: string
  badge: string
  rating: string
  tags: string[]
  date: string
  url: string
  url2: string
  action: string
  action2: string
}

function parseShowcaseItem(row: Record<string, string>): ShowcaseItem | null {
  const name = (row.name || row.title || '').trim()
  if (!name) return null
  const cover = safeUrl(row.cover || row.poster || row.image || '')
  const meta = (row.meta || row.artist || row.director || row.author || '').trim()
  const kind = (row.kind || row.category || '').trim()
  const status = (row.status || '').trim()
  const note = (row.note || '').trim()
  const desc = (row.desc || row.description || row.review || '').trim()
  let badge = (row.badge || '').trim()
  const ratingRaw = (row.rating || row.score || '').trim()
  let rating = ''
  if (ratingRaw) {
    const num = Number.parseFloat(ratingRaw)
    // 0–5 当作星级评分；更大的数字沿用旧写法当角标（如 9.2 分）
    if (Number.isFinite(num) && num >= 0 && num <= 5) rating = String(Math.round(num * 10) / 10)
    else if (!badge) badge = ratingRaw
  }
  const tags = (row.tags || row.tag || '')
    .split(/[,，、/|]+/)
    .map((tag) => tag.trim())
    .filter(Boolean)
  const date = (row.date || '').trim() || (/^\d{4}[-./]\d{1,2}/.test(badge) ? badge : '')
  const url = safeUrl(row.url || row.link || '')
  const url2 = safeUrl(row.url2 || row.link2 || row.moreUrl || '')
  const action = (row.action || row.button || '').trim()
  const action2 = (row.action2 || row.button2 || '').trim()
  return { name, meta, kind, status, note, desc, cover, badge, rating, tags, date, url, url2, action, action2 }
}

function showcaseDataAttrs(item: ShowcaseItem): string {
  const attrs: [string, string][] = [
    ['data-title', item.name],
    ['data-meta', item.meta],
    ['data-kind', item.kind],
    ['data-status', item.status],
    ['data-rating', item.rating],
    ['data-tags', item.tags.join(',')],
    ['data-desc', item.desc],
    ['data-note', item.note],
    ['data-url', item.url],
    ['data-date', item.date],
    ['data-badge', item.badge],
  ]
  return attrs
    .filter(([, value]) => value !== '')
    .map(([key, value]) => ` ${key}="${escapeAttr(value)}"`)
    .join('')
}

function renderShowcaseCover(item: ShowcaseItem) {
  if (item.cover) {
    return `<img class="shoka-showcase__cover" src="${escapeAttr(item.cover)}" alt="" loading="lazy" decoding="async">`
  }
  return `<span class="shoka-showcase__cover shoka-showcase__cover--empty">${SHOWCASE_PLACEHOLDER}</span>`
}

/** 标题同时是打开详情弹窗的控件：有链接时渲染为 a（无脚本仍可跳转），否则为 button */
function renderShowcaseOpen(item: ShowcaseItem, className: string) {
  if (item.url) {
    return `<a class="${className} shoka-showcase__open" href="${escapeAttr(item.url)}" target="_blank" rel="noopener noreferrer" data-showcase-open>${escapeHtml(item.name)}</a>`
  }
  return `<button type="button" class="${className} shoka-showcase__open" data-showcase-open>${escapeHtml(item.name)}</button>`
}

/** 横排卡片的 meta 行：`网易云音乐 · Ternitro · 128 首` → 首段加亮、数字单位缩小 */
function renderRowMeta(meta: string) {
  const parts = meta
    .split(/\s*[·|]\s*/)
    .map((part) => part.trim())
    .filter(Boolean)
  return parts
    .map((part, index) => {
      const count = /^([-+]?\d[\d,.]*)\s*(\S{1,3})$/.exec(part)
      const inner = count
        ? `${escapeHtml(count[1])}<span class="shoka-showcase__unit">${escapeHtml(count[2])}</span>`
        : escapeHtml(part)
      return `<span class="${index === 0 ? 'shoka-showcase__source' : 'shoka-showcase__meta-item'}">${inner}</span>`
    })
    .join('<span class="shoka-showcase__sep" aria-hidden="true">·</span>')
}

function renderShowcaseScore(rating: string) {
  return `<span class="shoka-showcase__score">${SHOWCASE_STAR}${escapeHtml(rating)}</span>`
}

function renderShowcaseRow(item: ShowcaseItem, attrs: string) {
  const metaLine = item.meta ? `<span class="shoka-showcase__meta-line">${renderRowMeta(item.meta)}</span>` : ''
  const descText = item.desc || item.note
  const desc = descText ? `<span class="shoka-showcase__desc">${escapeHtml(descText)}</span>` : ''
  const actions: string[] = []
  if (item.url) {
    actions.push(
      `<a class="shoka-showcase__action shoka-showcase__action--primary" href="${escapeAttr(item.url)}" target="_blank" rel="noopener noreferrer">${SHOWCASE_PLAY_ICON}${escapeHtml(item.action || '查看')}</a>`,
    )
  }
  if (item.url2) {
    actions.push(
      `<a class="shoka-showcase__action" href="${escapeAttr(item.url2)}" target="_blank" rel="noopener noreferrer">${SHOWCASE_DOWNLOAD_ICON}${escapeHtml(item.action2 || '查看')}</a>`,
    )
  }
  const actionsHtml = actions.length > 0 ? `<span class="shoka-showcase__actions">${actions.join('')}</span>` : ''
  return [
    `<article class="shoka-showcase__card shoka-showcase__card--row" data-showcase-item data-layout="row"${attrs}>`,
    `<span class="shoka-showcase__media">${renderShowcaseCover(item)}<span class="shoka-showcase__blend" aria-hidden="true"></span></span>`,
    '<span class="shoka-showcase__panel">',
    metaLine,
    renderShowcaseOpen(item, 'shoka-showcase__name'),
    desc,
    actionsHtml,
    '</span>',
    '</article>',
  ].join('')
}

function renderShowcaseCard(item: ShowcaseItem, layout: ShowcaseLayout) {
  const attrs = showcaseDataAttrs(item)
  if (layout === 'row') return renderShowcaseRow(item, attrs)

  const badge = item.badge ? `<span class="shoka-showcase__badge">${escapeHtml(item.badge)}</span>` : ''
  const peek =
    layout === 'poster' && item.note
      ? `<span class="shoka-showcase__peek" aria-hidden="true"><span>${escapeHtml(item.note)}</span></span>`
      : ''

  let body: string
  if (layout === 'poster') {
    const sub = [
      item.meta ? `<small class="shoka-showcase__meta">${escapeHtml(item.meta)}</small>` : '',
      item.rating ? renderShowcaseScore(item.rating) : '',
    ].join('')
    body = [
      '<span class="shoka-showcase__body">',
      renderShowcaseOpen(item, 'shoka-showcase__name'),
      sub ? `<span class="shoka-showcase__sub">${sub}</span>` : '',
      '</span>',
    ].join('')
  } else {
    body = [
      '<span class="shoka-showcase__body">',
      renderShowcaseOpen(item, 'shoka-showcase__name'),
      item.meta ? `<small class="shoka-showcase__meta">${escapeHtml(item.meta)}</small>` : '',
      item.note ? `<em class="shoka-showcase__note">${escapeHtml(item.note)}</em>` : '',
      '</span>',
    ].join('')
  }

  return [
    `<article class="shoka-showcase__card" data-showcase-item data-layout="${layout}"${attrs}>`,
    `<span class="shoka-showcase__media">${renderShowcaseCover(item)}${badge}${peek}</span>`,
    body,
    '</article>',
  ].join('')
}

/**
 * 通用封面卡片墙：音乐 / 游戏 / 电影 / 书籍共用。
 * 版式：square（默认方形）、poster（2:3 海报墙）、wide（16:9 横图）、row（横排歌单卡片）。
 * 字段：name（必填）、meta、kind、status、note、desc、cover、badge、rating、tags、date、
 * url、url2、action、action2，并兼容 artist / director / author、poster / image、link 等别名。
 * 卡片带有 data-* 详情数据，浏览器端由 enhance-content.ts 接管为点击弹窗。
 */
function renderShowcase(rows: Record<string, string>[], layout: ShowcaseLayout) {
  const cards = rows
    .map(parseShowcaseItem)
    .filter((item): item is ShowcaseItem => item !== null)
    .map((item) => renderShowcaseCard(item, layout))
    .join('')
  if (!cards) return ''
  const layoutClass = layout === 'square' ? '' : ` shoka-showcase--${layout}`
  return `<div class="shoka-showcase${layoutClass}">${cards}</div>`
}

/* ==========================================================================
   数据统计条
   ========================================================================== */

interface StatItem {
  label: string
  value: string
  unit: string
  accent: boolean
}

/**
 * 解析统计条内容，支持两种写法：
 * - 简写：`- 待看: 12 部`
 * - 完整：`- label: 待看` 后接缩进的 `value: 12`、`unit: 部`、`accent: true`
 */
function parseStats(inner: string): StatItem[] {
  const items: StatItem[] = []
  let current: StatItem | null = null
  for (const rawLine of inner.split('\n')) {
    const line = rawLine.replace(/\t/g, '  ')
    if (!line.trim()) continue
    const dash = /^\s*-\s+(.*)$/.exec(line)
    if (dash) {
      const content = dash[1].trim()
      const kv = /^([^:：]+?)\s*[:：]\s*(.*)$/.exec(content)
      if (!kv) {
        current = null
        continue
      }
      const key = unquote(kv[1]).trim()
      const value = unquote(kv[2]).trim()
      current = /^(label|name|title)$/i.test(key)
        ? { label: value, value: '', unit: '', accent: false }
        : { label: key, value, unit: '', accent: false }
      items.push(current)
      continue
    }
    const kv = /^\s+([^:：]+?)\s*[:：]\s*(.*)$/.exec(line)
    if (!kv || !current) continue
    const key = kv[1].trim().toLowerCase()
    const value = unquote(kv[2]).trim()
    if (key === 'value' || key === 'count' || key === 'num' || key === 'number') current.value = value
    else if (key === 'unit') current.unit = value
    else if (key === 'label' || key === 'name' || key === 'title') current.label = value
    else if (key === 'accent' || key === 'highlight') current.accent = /^(true|yes|1|on)$/i.test(value)
  }

  const parsed: StatItem[] = []
  for (const item of items) {
    let value = item.value.trim()
    let unit = item.unit.trim()
    if (!unit) {
      const count = /^([-+]?\d[\d,.]*)\s*(.*)$/.exec(value)
      if (count) {
        value = count[1]
        unit = count[2].trim()
      }
    }
    if (!item.label || (!value && !unit)) continue
    parsed.push({ label: item.label, value, unit, accent: item.accent })
  }
  if (parsed.length > 0 && !parsed.some((item) => item.accent)) parsed[0].accent = true
  return parsed
}

function renderStats(inner: string) {
  const items = parseStats(inner)
  if (items.length === 0) return ''
  const cells = items
    .map((item) => {
      const zero = /^[-+]?0+(\.0+)?$/.test(item.value.replace(/,/g, ''))
      const cls = [
        'shoka-stats__item',
        item.accent ? 'shoka-stats__item--accent' : '',
        zero ? 'shoka-stats__item--zero' : '',
      ]
        .filter(Boolean)
        .join(' ')
      const unit = item.unit ? `<span class="shoka-stats__unit">${escapeHtml(item.unit)}</span>` : ''
      return (
        `<div class="${cls}">` +
        `<dt class="shoka-stats__label">${escapeHtml(item.label)}</dt>` +
        `<dd class="shoka-stats__value">${escapeHtml(item.value)}${unit}</dd>` +
        '</div>'
      )
    })
    .join('')
  return `<dl class="shoka-stats">${cells}</dl>`
}

function renderFriendLinks(rows: Record<string, string>[]) {
  const cards = rows
    .map((row) => {
      const url = safeUrl(row.url || '')
      if (!url) return ''
      const site = row.site || row.name || hostOf(url)
      const desc = row.desc || row.description || ''
      const owner = row.owner || ''
      const image = safeUrl(row.image || row.avatar || '')
      const avatar = image
        ? `<img class="shoka-link-card__avatar" src="${escapeAttr(image)}" alt="" loading="lazy" decoding="async">`
        : ''
      return [
        `<a class="shoka-link-card" href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer">`,
        avatar,
        '<span class="shoka-link-card__body">',
        `<strong>${escapeHtml(site)}</strong>`,
        desc ? `<small>${escapeHtml(desc)}</small>` : '',
        owner ? `<em>${escapeHtml(owner)}</em>` : '',
        '</span>',
        '</a>',
      ].join('')
    })
    .join('')
  if (!cards) return ''
  return `<div class="shoka-links">${cards}</div>`
}

/* ==========================================================================
   练习题
   ========================================================================== */

const QUIZ_LABELS = { single: '单选题', multi: '多选题', judge: '判断题', fill: '填空题' } as const

function renderFillQuestion(text: string, f: ResolvedMarkdownFeatures) {
  const gapRe = /\[([^\]\n]+)\]\{([^{}\n]*\bgap\b[^{}\n]*)\}/g
  let out = ''
  let last = 0
  for (let match = gapRe.exec(text); match !== null; match = gapRe.exec(text)) {
    if (match.index > last) out += renderRich(text.slice(last, match.index), f)
    const answer = match[1]
    const size = Math.min(18, Math.max(3, answer.length + 2))
    out += `<input class="shoka-quiz__gap" type="text" size="${size}" data-answer="${escapeAttr(answer)}" aria-label="填空" autocomplete="off" spellcheck="false">`
    last = match.index + match[0].length
  }
  if (last < text.length) out += renderRich(text.slice(last), f)
  return out
}

function renderQuiz(
  question: string,
  classes: string[],
  parsedOptions: { text: string; correct: boolean }[],
  explanation: string[],
  f: ResolvedMarkdownFeatures,
  ctx: RenderContext,
) {
  const uid = `shoka-quiz-${ctx.counters.quiz++}`
  let type: keyof typeof QUIZ_LABELS
  let options = parsedOptions
  if (classes.includes('fill')) {
    type = 'fill'
  } else if (parsedOptions.length > 0) {
    type = classes.includes('multi') ? 'multi' : 'single'
  } else {
    type = 'judge'
    const expectedTrue = classes.includes('true')
    options = [
      { text: '正确', correct: expectedTrue },
      { text: '错误', correct: !expectedTrue },
    ]
  }

  const questionHtml = type === 'fill' ? renderFillQuestion(question, f) : renderRich(question, f)
  let optionsHtml = ''
  if (type !== 'fill') {
    const inputType = type === 'multi' ? 'checkbox' : 'radio'
    optionsHtml =
      '<div class="shoka-quiz__options">' +
      options
        .map(
          (option, index) =>
            `<label class="shoka-quiz__option" data-correct="${option.correct ? 'true' : 'false'}">` +
            `<input type="${inputType}" name="${uid}" value="${index}">` +
            `<span class="shoka-quiz__option-text">${renderRich(option.text, f)}</span>` +
            '</label>',
        )
        .join('') +
      '</div>'
  }

  const explanationHtml =
    explanation.length > 0
      ? '<details class="shoka-quiz__answer"><summary>查看解析</summary><div class="shoka-quiz__answer-body">' +
        explanation.map((line) => renderRich(line, f)).join('<br>') +
        '</div></details>'
      : ''

  return [
    `<div class="shoka-quiz" data-quiz="${type}" role="group" aria-label="${QUIZ_LABELS[type]}">`,
    `<div class="shoka-quiz__head"><span class="shoka-quiz__badge">${QUIZ_LABELS[type]}</span></div>`,
    `<p class="shoka-quiz__question">${questionHtml}</p>`,
    optionsHtml,
    '<div class="shoka-quiz__actions">',
    '<button type="button" class="shoka-quiz__check" data-quiz-check>核对答案</button>',
    '<span class="shoka-quiz__result" role="status" aria-live="polite"></span>',
    '</div>',
    explanationHtml,
    '</div>',
  ].join('\n')
}

/* ==========================================================================
   块级预处理
   ========================================================================== */

const NOTE_TYPES = '(?:default|primary|info|success|warning|danger)'
const NOTE_OPEN_RE = new RegExp(`^:::(${NOTE_TYPES})(?:\\s+(no-icon))?\\s*$`)
const COLLAPSE_OPEN_RE = /^\+\+\+(\S*)\s*(.*?)\s*$/
const TAB_OPEN_RE = /^;;;(\S+)\s+(.+?)\s*$/

function processBlocks(source: string, f: ResolvedMarkdownFeatures, ctx: RenderContext, depth: number): string {
  if (depth > 8) return source
  const lines = source.split('\n')
  const out: string[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    /* ---------- 代码围栏：普通代码原样保留，mermaid / infographic 转图表容器 ---------- */
    const fence = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line)
    if (fence) {
      const marker = fence[1]
      const closeRe = new RegExp(`^ {0,3}${marker[0] === '`' ? '`' : '~'}{${marker.length},}\\s*$`)
      let j = i + 1
      while (j < lines.length && !closeRe.test(lines[j])) j++
      const hasClose = j < lines.length
      const info = fence[2].trim()
      const lang = info.split(/\s+/)[0]?.toLowerCase() ?? ''
      if ((lang === 'mermaid' && f.mermaid) || (lang === 'infographic' && f.infographic)) {
        const inner = lines.slice(i + 1, j).join('\n')
        out.push('', renderDiagram(lang as 'mermaid' | 'infographic', inner), '')
      } else {
        out.push(...lines.slice(i, hasClose ? j + 1 : j))
      }
      i = hasClose ? j + 1 : j
      continue
    }

    /* ---------- 独立公式块原样保留 ---------- */
    if (/^\s*\$\$/.test(line)) {
      const trimmed = line.trim()
      if (trimmed.length > 2 && trimmed.endsWith('$$')) {
        out.push(line)
        i++
        continue
      }
      let j = i + 1
      while (j < lines.length && !lines[j].trim().endsWith('$$')) j++
      out.push(...lines.slice(i, j < lines.length ? j + 1 : j))
      i = j < lines.length ? j + 1 : j
      continue
    }

    /* ---------- 提醒块：:::type [no-icon] ... ::: ---------- */
    if (f.note) {
      const note = NOTE_OPEN_RE.exec(line)
      if (note) {
        let j = i + 1
        let nest = 1
        while (j < lines.length && nest > 0) {
          if (/^:::\s*$/.test(lines[j])) nest--
          else if (NOTE_OPEN_RE.test(lines[j])) nest++
          if (nest === 0) break
          j++
        }
        if (j < lines.length) {
          const inner = processBlocks(lines.slice(i + 1, j).join('\n'), f, ctx, depth + 1)
          out.push('', renderNote(note[1], note[2] === 'no-icon', inner), '')
          i = j + 1
          continue
        }
      }
    }

    /* ---------- 折叠块：+++style 标题 ... +++ ---------- */
    if (f.folding) {
      const head = COLLAPSE_OPEN_RE.exec(line)
      if (head && !/^\+\+\+\s*$/.test(line)) {
        let style = 'default'
        let title = head[2]
        if (/^(default|primary|info|success|warning|danger)$/.test(head[1])) {
          style = head[1]
        } else {
          title = `${head[1]} ${head[2]}`.trim()
        }
        let j = i + 1
        let nest = 1
        while (j < lines.length && nest > 0) {
          if (/^\+\+\+\s*$/.test(lines[j])) nest--
          else if (COLLAPSE_OPEN_RE.test(lines[j]) && !/^\+\+\+\s*$/.test(lines[j])) nest++
          if (nest === 0) break
          j++
        }
        if (j < lines.length) {
          const inner = processBlocks(lines.slice(i + 1, j).join('\n'), f, ctx, depth + 1)
          out.push('', renderCollapse(style, title, inner, f), '')
          i = j + 1
          continue
        }
      }
    }

    /* ---------- 标签卡：;;;组名 标签名 ... ;;;（同组连续多个合并） ---------- */
    if (f.tabs) {
      const tab = TAB_OPEN_RE.exec(line)
      if (tab) {
        const groupId = tab[1]
        const panels: { name: string; inner: string }[] = []
        let cursor = i
        let closed = false
        while (cursor < lines.length) {
          const open = TAB_OPEN_RE.exec(lines[cursor])
          if (!open || open[1] !== groupId) break
          let j = cursor + 1
          let nest = 1
          while (j < lines.length && nest > 0) {
            if (/^;;;\s*$/.test(lines[j])) nest--
            else if (TAB_OPEN_RE.test(lines[j])) nest++
            if (nest === 0) break
            j++
          }
          if (j >= lines.length) break
          panels.push({
            name: open[2],
            inner: processBlocks(lines.slice(cursor + 1, j).join('\n'), f, ctx, depth + 1),
          })
          closed = true
          cursor = j + 1
          let probe = cursor
          while (probe < lines.length && lines[probe].trim() === '') probe++
          if (
            probe < lines.length &&
            TAB_OPEN_RE.test(lines[probe]) &&
            TAB_OPEN_RE.exec(lines[probe])?.[1] === groupId
          ) {
            cursor = probe
          } else {
            break
          }
        }
        if (closed && panels.length > 0) {
          out.push(renderTabs(groupId, panels, f, ctx))
          i = cursor
          continue
        }
      }
    }

    /* ---------- 媒体：{% media audio|video %} ... {% endmedia %} ---------- */
    if (f.media) {
      const mediaBlock = /^\{%\s*media\s+(audio|video)\s*%\}$/.exec(line.trim())
      if (mediaBlock) {
        let j = i + 1
        while (j < lines.length && lines[j].trim() !== '{% endmedia %}') j++
        if (j < lines.length) {
          const html = renderMedia(
            mediaBlock[1] as 'audio' | 'video',
            toMediaItems(parseKeyValueList(lines.slice(i + 1, j).join('\n'))),
          )
          if (html) out.push('', html, '')
          i = j + 1
          continue
        }
      }
      const singleMedia = /^\{%\s*(audio|video)\s+(\S+)(?:\s+(.+?))?\s*%\}$/.exec(line.trim())
      if (singleMedia) {
        const url = safeUrl(unquote(singleMedia[2]))
        const html = url
          ? renderMedia(singleMedia[1] as 'audio' | 'video', [
              { name: singleMedia[3] ? unquote(singleMedia[3]) : '', url, poster: '', ratio: '' },
            ])
          : ''
        if (html) {
          out.push('', html, '')
          i++
          continue
        }
      }
    }

    /* ---------- 封面卡片墙：{% showcase [square|poster|wide|row|playlist] %} ... {% endshowcase %} ---------- */
    if (f.showcase) {
      const showcase = /^\{%\s*showcase(?:\s+(\S+))?\s*%\}$/.exec(line.trim())
      if (showcase) {
        const layout = normalizeShowcaseLayout(showcase[1] ?? 'square')
        let j = i + 1
        while (j < lines.length && lines[j].trim() !== '{% endshowcase %}') j++
        if (j < lines.length) {
          const html = renderShowcase(parseKeyValueList(lines.slice(i + 1, j).join('\n')), layout)
          if (html) out.push('', html, '')
          i = j + 1
          continue
        }
      }
    }

    /* ---------- 数据统计条：{% stats %} ... {% endstats %} ---------- */
    if (f.stats && line.trim() === '{% stats %}') {
      let j = i + 1
      while (j < lines.length && lines[j].trim() !== '{% endstats %}') j++
      if (j < lines.length) {
        const html = renderStats(lines.slice(i + 1, j).join('\n'))
        if (html) out.push('', html, '')
        i = j + 1
        continue
      }
    }

    /* ---------- 友链卡片：{% links %} ... {% endlinks %} ---------- */
    if (f.linkCard && line.trim() === '{% links %}') {
      let j = i + 1
      while (j < lines.length && lines[j].trim() !== '{% endlinks %}') j++
      if (j < lines.length) {
        const html = renderFriendLinks(parseKeyValueList(lines.slice(i + 1, j).join('\n')))
        out.push('', html || '<!-- links: empty -->', '')
        i = j + 1
        continue
      }
    }

    /* ---------- 练习题：- 题干{.quiz} + 缩进选项 + 可选引用解析 ---------- */
    if (f.quiz) {
      const quizLine = /^[-*]\s+(.+?)\s*\{([^{}]*)\}\s*$/.exec(line)
      if (quizLine && parseClasses(quizLine[2]).includes('quiz')) {
        const optionLines: string[] = []
        let j = i + 1
        while (j < lines.length) {
          const current = lines[j]
          if (current.trim() === '') {
            let probe = j + 1
            while (probe < lines.length && lines[probe].trim() === '') probe++
            if (probe < lines.length && /^\s+/.test(lines[probe]) && !/^\s*>/.test(lines[probe])) {
              j = probe
              continue
            }
            break
          }
          if (/^\s+/.test(current)) {
            optionLines.push(current)
            j++
            continue
          }
          break
        }
        const parsedOptions: { text: string; correct: boolean }[] = []
        for (const optionLine of optionLines) {
          const option = /^\s+[-*]\s+(.+?)\s*(?:\{([^{}]*)\})?\s*$/.exec(optionLine)
          if (!option) continue
          const classes = parseClasses(option[2])
          parsedOptions.push({ text: option[1], correct: classes.includes('correct') })
        }
        const explanation: string[] = []
        let k = j
        while (k < lines.length && lines[k].trim() === '') k++
        let hasExplanation = false
        while (k < lines.length && /^\s*>/.test(lines[k])) {
          explanation.push(lines[k].replace(/^\s*>\s?/, ''))
          hasExplanation = true
          k++
        }
        if (hasExplanation) j = k
        out.push('', renderQuiz(quizLine[1], parseClasses(quizLine[2]), parsedOptions, explanation, f, ctx), '')
        i = j
        continue
      }
    }

    /* ---------- 普通文本行：只做行内语法转换 ---------- */
    out.push(transformInline(line, f))
    i++
  }

  return out.join('\n')
}

/**
 * 预处理整篇 Markdown 正文（不含 frontmatter）。
 * 返回可直接交给 remark / marked 解析的 Markdown + HTML 混合文本。
 */
export function preprocessMarkdown(source: string, options?: MarkdownFeatureOptions): string {
  const features = resolveMarkdownFeatures(options)
  const normalized = source.replace(/\r\n?/g, '\n')
  return processBlocks(normalized, features, { counters: { tab: 0, quiz: 0 } }, 0)
}
