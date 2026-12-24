/**
 * 站点身份、导航、配色与功能开关。
 * 想把这套外观变成自己的博客，先改这里。
 */

export const SITE = {
  /** 站点完整地址（含部署子路径，结尾带 /）：canonical、RSS、sitemap 与分享图都以它为基准 */
  website: 'https://blog.iiieta.cn/',
  /** 部署子路径：GitHub Pages 项目页为 '/<仓库名>/'；用户站或自定义域名根路径填 '/' */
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

/**
 * 给站内根路径加上部署子路径（如 /Melancholy/）。
 * 外链、锚点、相对路径原样返回；已经带前缀的路径不会重复添加。
 */
export function withBase(path: string): string {
  if (!path.startsWith('/') || path.startsWith('//')) return path
  if (!BASE_PATH) return path
  if (path === BASE_PATH) return `${BASE_PATH}/`
  if (path.startsWith(`${BASE_PATH}/`)) return path
  return path === '/' ? `${BASE_PATH}/` : `${BASE_PATH}${path}`
}

/** 去掉路径里的部署子路径，用于导航高亮等按站内路径判断的逻辑 */
export function stripBase(pathname: string): string {
  if (!BASE_PATH) return pathname
  if (pathname === BASE_PATH) return '/'
  if (pathname.startsWith(`${BASE_PATH}/`)) return pathname.slice(BASE_PATH.length)
  return pathname
}

/** 站内路径 → 绝对地址（canonical、RSS、Open Graph 等） */
export function absoluteUrl(path: string): string {
  return new URL(withBase(path), SITE.website).href
}

export const CONTENT_LICENSE = {
  label: 'CC BY-NC-SA 4.0',
  href: 'https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans',
} as const

export type FooterText = {
  /** 纯文本；支持占位符 {year} {name} {title} {author} */
  text: string
  /** 以弱化颜色显示（如 © 年份、Built with） */
  muted?: boolean
}

export type FooterLink = {
  /** 链接文字；同样支持占位符 */
  label: string
  href: string
  /** 默认 http(s) 链接自动新窗口打开，这里可强制指定 */
  external?: boolean
}

export type FooterSegment = FooterText | FooterLink
export type FooterGroup = FooterSegment[]

/**
 * 页脚：items 每项是一个「组」，组内片段以空格连接，组与组之间用 separator 分隔。
 * 默认值即原版页脚；增删组或片段即可自定义，例如：
 *   items: [
 *     [{ text: '© {year}', muted: true }, { label: '{name}', href: '/' }],
 *     [{ label: '备案号', href: 'https://beian.miit.gov.cn/' }, { label: 'RSS', href: '/rss.xml' }],
 *   ]
 * 设为 enabled: false 可隐藏整个页脚。
 */
export const FOOTER: {
  enabled: boolean
  separator: string
  items: FooterGroup[]
} = {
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

export type AuthorLink = {
  label: string
  href: string
  icon: IconName
}

export const AUTHOR_LINKS: AuthorLink[] = [
  { label: 'GitHub', href: 'https://github.com/Ternitro', icon: 'github' },
  { label: '邮箱', href: 'mailto:iiieta@qq.com', icon: 'mail' },
  { label: 'RSS', href: withBase('/rss.xml'), icon: 'rss' },
]

/**
 * 写作台开关（/editor/）：浏览器内的 Markdown 写作与实时预览，纯前端、不写服务器。
 * 设为 false 后不构建 /editor/ 页面，顶栏「更多」与文章页的写作台入口也会一并隐藏。
 */
export const EDITOR = {
  enabled: true,
}

export type MoreLink = {
  title: string
  description: string
  href: string
  icon: IconName
  external?: boolean
}

const MORE_LINKS_BASE: MoreLink[] = [
  { title: '关于', description: '个人介绍与联系', href: withBase('/about/'), icon: 'user' },
  { title: '项目', description: '开源与日常造物', href: withBase('/projects/'), icon: 'code' },
  { title: '友链', description: '推荐与双向友链', href: withBase('/friends/'), icon: 'link' },
]

/** 顶栏「更多」面板入口；写作台入口随 EDITOR.enabled 显示。 */
export const MORE_LINKS: MoreLink[] = EDITOR.enabled
  ? [
      ...MORE_LINKS_BASE,
      { title: '写作台', description: 'Markdown 写作与实时预览', href: withBase('/editor/'), icon: 'pen' },
    ]
  : MORE_LINKS_BASE

/** 顶栏主导航。带下拉的项在 SiteNav 里按 key 装配面板。 */
export const NAV_ITEMS: {
  key: 'blogs' | 'tags' | 'archives' | 'interests' | 'more'
  label: string
  href: string
  dropdown?: 'blogs' | 'interests' | 'more'
}[] = [
  { key: 'blogs', label: '文稿', href: withBase('/blogs/'), dropdown: 'blogs' },
  { key: 'tags', label: '标签', href: withBase('/tags/') },
  { key: 'archives', label: '归档', href: withBase('/archives/') },
  { key: 'interests', label: '拾趣', href: withBase('/interests/'), dropdown: 'interests' },
  { key: 'more', label: '更多', href: withBase('/friends/'), dropdown: 'more' },
]

export type AccentId = 'rose' | 'violet' | 'purple' | 'blue' | 'green'

/** 五套点缀配色：色板值与 CSS 中的 [data-accent-palette] 一一对应 */
export const ACCENT_PALETTES: {
  id: AccentId
  name: string
  /** 选择器里展示的色点（跟随浅色主题） */
  color: string
}[] = [
  { id: 'purple', name: '深紫', color: '#3a1b74' },
  { id: 'violet', name: '紫罗兰', color: '#665477' },
  { id: 'green', name: '松绿', color: '#52735c' },
]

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

export const SITE_FEATURES = {
  /** 文稿列表每页篇数 */
  pageSize: 8,
  /** 首页「近期笔墨」条数 */
  recentWriting: 5,
  /** 首页点阵背景：false 时首页也不显示背景 */
  homeBackground: true,
  /** 首页顶栏的点阵背景开关按钮：只在背景开启时有意义；设为 false 则隐藏按钮、背景固定显示 */
  homeBackgroundToggle: true,
  /** 鼠标滚轮阻尼滚动（原生实现，无依赖）；设为 false 恢复浏览器原生滚动 */
  smoothScroll: true,
}

/**
 * 首页「站点服务器」状态卡片：数据来自自建 API。
 * 浏览器直连需要 API 返回 Access-Control-Allow-Origin；本地开发由 Vite 代理转发。
 * 设为 enabled: false 可隐藏整张卡片。
 */
export const SERVER_STATUS = {
  enabled: true,
  /** 浏览器端同源请求路径：本地开发由 Vite 代理，线上由博客站点 nginx 反代到 API（127.0.0.1:7777） */
  path: '/api/v1/system/overview',
  /** 构建时快照与同源代理不可用时的兜底地址 */
  endpoint: 'https://api.iiieta.cn/api/v1/system/overview',
  /** 自动刷新间隔（毫秒） */
  refreshMs: 10_000,
}

/**
 * 首页「今日健康」卡片：数据来自自建的小米运动健康接口（mihealth-api）。
 * path 为浏览器同源请求路径：线上由博客 nginx 反代到健康服务，本地开发由 Vite 代理转发。
 * endpoint 是可选兜底地址（直连完整 URL，留空则只用 path）；两者都支持时先请求 path。
 * 设为 enabled: false 可隐藏整张卡片。
 */
export const HEALTH_DATA: {
  enabled: boolean
  /** 同源反代路径：改成你 nginx 里实际配置的小米健康接口路径 */
  path: string
  /** 可选直连地址（如 https://health.example.com/api/...），留空表示只走同源 path */
  endpoint: string
  /** 自动刷新间隔（毫秒）：健康数据更新不频繁，默认 5 分钟 */
  refreshMs: number
} = {
  enabled: true,
  path: '/mihealth/overview',
  endpoint: '',
  refreshMs: 5 * 60_000,
}

/**
 * 正文语法开关：每个特性都可单独关闭。
 * - gfm：表格、任务清单、删除线、自动链接（Astro 内置 remark-gfm）
 * - codeHighlight：代码块高亮（astro-expressive-code）
 * - math：数学公式（remark-math + rehype-katex）
 * - mermaid / infographic：代码块图表，浏览器端按需动态加载渲染库
 * - linkCard：独行链接的预览卡片；{% links %} 友链卡片
 * - note / folding / tabs：Shoka 提醒块（:::type）、折叠块（+++）、标签卡（;;;）
 * - textEffects：++下划线++、==高亮==、~下标~、^上标^、[文字]{.class}
 * - hidden：!!隐藏文字!!（点击显示，加 {.blur} 为模糊悬停）
 * - ruby：{汉字^注音} 与 {着重点^*}
 * - quiz：练习题（单选 / 多选 / 判断 / 填空）
 * - media：{% media audio/video %} 音视频
 * - showcase：{% showcase %} 封面卡片墙 / 横排卡片（点击打开详情弹窗）
 * - stats：{% stats %} 数据统计条
 * 修改后需重启 dev 或重新构建；写作台预览会同步生效。
 */
export const MARKDOWN_FEATURES = {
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

/** 站点公告：展示在所有页面顶部，可按 id 关闭并记在浏览器本地 */
export const ANNOUNCEMENT: {
  enabled: boolean
  id: string
  title: string
  content: string
  link?: { label: string; href: string }
  dismissible: boolean
} = {
  enabled: true,
  id: 'welcome-template',
  title: '欢迎！',
  content: '很高兴访问我的赛博小屋，希望这里有你想要探索得到的东西。',
  // link: { label: '查看功能一览', href: withBase('/blogs/blog-features/') },
  /** 读者点关闭后不再显示同一条公告 true 开启 / false 关闭*/
  dismissible: true,
}

/**
 * GitHub 评论（Giscus）：在 https://giscus.app/zh-CN 授权仓库后，
 * 把生成的 repo / repoId / category / categoryId 填进来并设 enabled: true。
 */
export const COMMENTS = {
  enabled: true,
  /** 启用了 Giscus 的仓库；还需填写 repoId、categoryId 后才能开启 */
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

/** Umami 统计：填 scriptUrl 与 websiteId 后开启（支持 Umami Cloud 与自建实例） */
export const ANALYTICS = {
  umami: {
    enabled: true,
    scriptUrl: 'https://cloud.umami.is/script.js',
    websiteId: '082f16b0-57c1-4a23-b9a4-a8bcfb4381af',
    /** 自建实例的 tracker 地址（cloud 用户留空） */
    hostUrl: '',
    /** 只在这些域名统计，逗号分隔（留空不限制） */
    domains: 'blog.iiieta.cn',
  },
}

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
