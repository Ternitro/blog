/**
 * 站点配置：按用途分区排列，换成自己的博客时从上到下改即可。
 * 分区：站点基础 → 页脚版权 → 个人资料 → 导航入口 → 外观交互 → 首页卡片 → 内容与服务 → 类型。
 */

import type { HealthFields } from './lib/health-data'
import type { ServerStatusFields } from './lib/server-status'

// ──────────────────────────── 站点基础 ────────────────────────────

export const SITE = {
  /** 站点完整地址（含部署子路径，结尾带 /）：canonical、RSS、sitemap、分享图都以它为基准 */
  website: 'https://blog.iiieta.cn/',
  /** 部署子路径：项目页填 '/仓库名/'，根路径填 '/' */
  base: '/',
  title: 'Ternitro',
  brand: 'Ternitro',
  description: 'Ternitro的个人博客',
  author: 'Ternitro',
  /** 中文展示名：名片、版权卡、页脚使用 */
  displayName: 'Ternitro',
  lang: 'zh-CN',
  ogImage: '/covers/default.svg',
} as const

const BASE_PATH = SITE.base.replace(/\/+$/, '')

/** 给站内根路径补上部署子路径；外链、锚点、相对路径原样返回 */
export function withBase(path: string): string {
  if (!path.startsWith('/') || path.startsWith('//')) return path
  if (!BASE_PATH) return path
  if (path === BASE_PATH) return `${BASE_PATH}/`
  if (path.startsWith(`${BASE_PATH}/`)) return path
  return path === '/' ? `${BASE_PATH}/` : `${BASE_PATH}${path}`
}

/** 去掉路径里的部署子路径 */
export function stripBase(pathname: string): string {
  if (!BASE_PATH) return pathname
  if (pathname === BASE_PATH) return '/'
  if (pathname.startsWith(`${BASE_PATH}/`)) return pathname.slice(BASE_PATH.length)
  return pathname
}

/** 站内路径 → 绝对地址 */
export function absoluteUrl(path: string): string {
  return new URL(withBase(path), SITE.website).href
}

// ──────────────────────────── 页脚版权 ────────────────────────────

export const CONTENT_LICENSE = {
  label: 'CC BY-NC-SA 4.0',
  href: 'https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans',
} as const

/** 页脚：items 每项是一组，组内空格拼接、组间用 separator 分隔；enabled: false 隐藏 */
export const FOOTER: { enabled: boolean; separator: string; items: FooterGroup[] } = {
  enabled: true,
  separator: '·',
  items: [
    [
      { text: '© {year}', muted: true },
      { label: '{name}', href: withBase('/') },
    ],
    [
      { text: 'Built with', muted: true },
      { label: 'Astro', href: 'https://astro.build', external: true },
      { text: '&' },
      { label: 'SolidJS', href: 'https://www.solidjs.com', external: true },
    ],
    [{ label: 'RSS', href: withBase('/rss.xml') }],
  ],
}

// ──────────────────────────── 个人资料 ────────────────────────────

export const PROFILE = {
  motto: '「安静的做，成功了说」',
  mbti: 'INTJ',
  avatar: '/Avatar.webp',
  /** 拾趣分类图标（按文件名 id 映射） */
  interestIcons: {
    gear: 'cpu',
    media: 'film',
    music: 'music',
    game: 'gamepad',
  } as Record<string, IconName>,
}

export const AUTHOR_LINKS: AuthorLink[] = [
  { label: 'GitHub', href: 'https://github.com/Ternitro', icon: 'github' },
  { label: '邮箱', href: 'mailto:iiieta@qq.com', icon: 'mail' },
  { label: 'RSS', href: withBase('/rss.xml'), icon: 'rss' },
]

// ──────────────────────────── 导航入口 ────────────────────────────

/** 写作台（/editor/）：浏览器内 Markdown 写作与实时预览；false 时隐藏入口与页面 */
export const EDITOR = {
  enabled: true,
}

const MORE_LINKS_BASE: MoreLink[] = [
  { title: '关于', description: '个人介绍与联系', href: withBase('/about/'), icon: 'user' },
  { title: '项目', description: '开源与日常造物', href: withBase('/projects/'), icon: 'code' },
  { title: '友链', description: '推荐与双向友链', href: withBase('/friends/'), icon: 'link' },
]

/** 顶栏「更多」面板入口；写作台入口随 EDITOR.enabled 显示 */
export const MORE_LINKS: MoreLink[] = EDITOR.enabled
  ? [
      ...MORE_LINKS_BASE,
      { title: '写作台', description: 'Markdown 写作与实时预览', href: withBase('/editor/'), icon: 'pen' },
    ]
  : MORE_LINKS_BASE

/** 顶栏主导航；带 dropdown 的项在 SiteNav 里按 key 装配面板 */
export const NAV_ITEMS: NavItem[] = [
  { key: 'blogs', label: '文稿', href: withBase('/blogs/'), dropdown: 'blogs' },
  { key: 'tags', label: '标签', href: withBase('/tags/') },
  { key: 'archives', label: '归档', href: withBase('/archives/') },
  { key: 'interests', label: '拾趣', href: withBase('/interests/'), dropdown: 'interests' },
  { key: 'more', label: '更多', href: withBase('/friends/'), dropdown: 'more' },
]

// ──────────────────────────── 外观交互 ────────────────────────────

/** 点缀配色：与 CSS 的 [data-accent-palette] 对应，第一项为默认 */
export const ACCENT_PALETTES: { id: AccentId; name: string; color: string }[] = [
  { id: 'purple', name: '深紫', color: '#3a1b74' },
  { id: 'violet', name: '紫罗兰', color: '#665477' },
  { id: 'green', name: '松绿', color: '#52735c' },
]

export const SITE_FEATURES = {
  /** 文稿列表每页篇数 */
  pageSize: 10,
  /** 首页「近期笔墨」条数 */
  recentWriting: 7,
  /** 首页点阵背景 */
  homeBackground: true,
  /** 顶栏的背景开关按钮（仅背景开启时有意义） */
  homeBackgroundToggle: true,
  /** 鼠标滚轮阻尼滚动；false 恢复浏览器原生滚动 */
  smoothScroll: true,
}

// ──────────────────────────── 首页卡片 ────────────────────────────

/**
 * 首页「站点服务器」卡片（enabled: false 隐藏）。
 * path 为同源请求（本地 Vite 代理 / 线上 nginx 反代），endpoint 为兜底直连地址。
 * fields 填自己 API 的字段路径：'a.b'、'disks[0].x'，数组表示依次尝试；除 data 外均相对 data。
 */
export const SERVER_STATUS = {
  enabled: true,
  path: '/api/v1/system/overview',
  endpoint: 'https://api.iiieta.cn/api/v1/system/overview',
  refreshMs: 10_000,
  fields: {
    /** 成功条件：任一命中才解析；填 [] 不校验 */
    success: [{ path: 'code', equals: 0 }],
    /** 数据根路径；'' 表示整个响应就是数据 */
    data: 'data',
    hostname: 'hostname',
    os: 'os',
    osVersion: 'os_version',
    architecture: 'architecture',
    uptimeSeconds: 'uptime_seconds',
    cpuPercent: 'cpu.percent',
    cpuLogicalCores: 'cpu.logical_cores',
    loadOneMinute: 'load_average.one_minute',
    loadFiveMinutes: 'load_average.five_minutes',
    loadFifteenMinutes: 'load_average.fifteen_minutes',
    /** 缺失时按 used / total 计算 */
    memoryPercent: 'memory.percent',
    memoryUsedBytes: 'memory.used_bytes',
    memoryTotalBytes: 'memory.total_bytes',
    /** 缺失则不显示交换分区 */
    swapPercent: 'memory.swap.percent',
    /** 磁盘数组；后三个路径相对每个磁盘对象 */
    disks: 'disks',
    diskDevice: 'device',
    diskTotalBytes: 'total_bytes',
    diskUsedBytes: 'used_bytes',
    timestamp: 'timestamp',
  } satisfies ServerStatusFields,
}

/**
 * 首页「今日健康」卡片（enabled: false 隐藏）：小米运动健康或任意同结构 JSON。
 * 请求路径规则同 SERVER_STATUS；fields 路径相对 data，meta 下三项相对 meta。
 */
export const HEALTH_DATA = {
  enabled: true,
  path: '/mihealth/api/overview',
  endpoint: '',
  refreshMs: 5 * 60_000,
  fields: {
    /** 成功条件（默认兼容 status:'ok' 与 code:0）；填 [] 不校验 */
    success: [
      { path: 'status', equals: 'ok' },
      { path: 'code', equals: 0 },
    ],
    /** 数据根路径；'' 表示整个响应就是数据 */
    data: 'data',
    /** 元信息根路径；'' 表示在响应根上查找 */
    meta: 'meta',
    source: 'source',
    stale: 'stale',
    lastSyncedAt: 'last_synced_at',
    date: 'date',
    steps: 'activity.steps',
    distanceMeters: 'activity.distance_m',
    activeKcal: 'activity.active_kcal',
    activeMinutes: 'activity.active_minutes',
    goalSteps: 'activity.goals.steps',
    goalActiveKcal: 'activity.goals.active_kcal',
    goalActiveMinutes: 'activity.goals.active_minutes',
    heartLatestBpm: 'heart.latest_bpm',
    heartMinBpm: 'heart.min_bpm',
    heartMaxBpm: 'heart.max_bpm',
    heartRestingBpm: 'heart.resting_bpm',
    /** 睡眠时长（分钟）；缺失时再用 sleepSeconds 换算；数值 > 1440 视为秒 */
    sleepMinutes: [
      'sleep.total_minutes',
      'sleep.duration_minutes',
      'sleep.sleep_minutes',
      'sleep.minutes',
      'sleep.total',
      'sleep.duration',
    ],
    sleepSeconds: ['sleep.duration_seconds', 'sleep.total_seconds'],
    sleepScore: ['sleep.score', 'sleep.sleep_score'],
    spo2Latest: 'spo2.latest',
    spo2Min: 'spo2.min',
    spo2Avg: 'spo2.avg',
    stressLatest: 'stress.latest',
    stressAvg: 'stress.avg',
    stressLevel: 'stress.level',
  } satisfies HealthFields,
}

// ──────────────────────────── 内容与服务 ────────────────────────────

/** 正文语法开关；修改后需重启 dev 或重新构建 */
export const MARKDOWN_FEATURES = {
  gfm: true, // 表格、任务清单、删除线、自动链接
  codeHighlight: true, // 代码块高亮
  math: true, // 数学公式
  mermaid: true, // Mermaid 图表
  infographic: true, // Infographic 图表
  linkCard: true, // 独行链接预览卡片
  note: true, // ::: 提醒块
  folding: true, // +++ 折叠块
  tabs: true, // ;;; 标签卡
  textEffects: true, // 下划线、高亮、上下标、行内样式
  hidden: true, // !!隐藏文字!!
  ruby: true, // 注音与着重点
  quiz: true, // 练习题
  media: true, // 音视频
  showcase: true, // 封面卡片墙
  stats: true, // 数据统计条
}

/** 顶部公告；dismissible 为 true 时读者可关闭并记在本地 */
export const ANNOUNCEMENT: AnnouncementConfig = {
  enabled: true,
  id: 'welcome-template',
  title: '欢迎！',
  content: '很高兴访问我的赛博小屋，希望这里有你想要探索得到的东西。',
  // link: { label: '查看功能一览', href: withBase('/blogs/blog-features/') },
  dismissible: true,
}

/** GitHub 评论（Giscus）：在 giscus.app 授权仓库后填入生成的配置 */
export const COMMENTS = {
  enabled: true,
  repo: 'Ternitro/blog',
  repoId: 'R_kgDOWcurPg',
  category: 'Announcements',
  categoryId: 'DIC_kwDOWcurPs4DOEA6',
  /** pathname | title | og:title | url | specific */
  mapping: 'pathname',
  strict: '0',
  reactionsEnabled: '1',
  inputPosition: 'top',
  lang: 'zh-CN',
  themeLight: 'light',
  themeDark: 'dark',
}

/** Umami 统计：支持 Cloud 与自建实例 */
export const ANALYTICS = {
  umami: {
    enabled: true,
    scriptUrl: 'https://cloud.umami.is/script.js',
    websiteId: '082f16b0-57c1-4a23-b9a4-a8bcfb4381af',
    /** 自建实例的 tracker 地址；Cloud 留空 */
    hostUrl: '',
    /** 只在这些域名统计，逗号分隔；留空不限制 */
    domains: 'blog.iiieta.cn',
  },
}

// ──────────────────────────── 类型 ────────────────────────────

/** 纯文本片段；text 支持 {year} {name} {title} {author} 占位符 */
export type FooterText = { text: string; muted?: boolean }
/** 链接片段；http(s) 链接默认新窗口打开，external 可强制指定 */
export type FooterLink = { label: string; href: string; external?: boolean }
export type FooterSegment = FooterText | FooterLink
export type FooterGroup = FooterSegment[]

export type AnnouncementConfig = {
  enabled: boolean
  id: string
  title: string
  content: string
  link?: { label: string; href: string }
  dismissible: boolean
}

export type AuthorLink = { label: string; href: string; icon: IconName }
export type MoreLink = { title: string; description: string; href: string; icon: IconName; external?: boolean }

export type NavKey = 'blogs' | 'tags' | 'archives' | 'interests' | 'more'
export type NavDropdown = 'blogs' | 'interests' | 'more'
export type NavItem = { key: NavKey; label: string; href: string; dropdown?: NavDropdown }

export type AccentId = 'purple' | 'violet' | 'green'

/** 全站可用图标名（与 src/lib/icons.ts 对应） */
export type IconName =
  | 'github'
  | 'mail'
  | 'rss'
  | 'bilibili'
  | 'search'
  | 'palette'
  | 'sun'
  | 'moon'
  | 'user'
  | 'code'
  | 'link'
  | 'archive'
  | 'cpu'
  | 'film'
  | 'gamepad'
  | 'music'
  | 'book'
  | 'arrowUpRight'
  | 'calendar'
  | 'history'
  | 'pen'
  | 'timer'
  | 'tag'
  | 'list'
  | 'arrowUp'
  | 'arrowDown'
  | 'arrowLeft'
  | 'arrowRight'
  | 'close'
  | 'bgDots'
