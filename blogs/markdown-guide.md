---
title: Markdown 写作指南
description: 这座博客支持的 Markdown 写法：文章属性、基础排版、代码与公式、提醒块、折叠块、标签卡、练习题、图表、音视频、卡片墙与数据统计条。
slug: markdown-guide
pubDate: 2026-12-20
category: [技术, 写作]
tags: [主题开发]
cover: /covers/markdown.svg
coverAlt: Markdown 写作指南封面
toc: true
---
这篇文稿既是写作说明，也是语法示例：下面出现的写法都会在文章页和写作台预览里按博客排版渲染。基础语法来自 CommonMark 与 GFM，公式交给 KaTeX，代码高亮交给 Expressive Code，其余扩展语法由 `src/lib/markdown/shoka.ts` 预处理，并且可以在 `src/config.ts` 的 `MARKDOWN_FEATURES` 里逐项关闭。

## 文章放在哪里

每篇文章是 `src/content/blogs/` 下的一个 `.md` 文件，默认用文件路径作为文章网址的 slug（例如 `src/content/blogs/hello-world.md` 对应 `/blogs/hello-world/`），同时在 frontmatter 里写 `slug: hello-world` 可以自定义链接，避免中文或很长的文件路径出现在网址里。构建时还会输出原文端点 `/blogs/<slug>.md`。

文章开头的 frontmatter 会按 `src/content.config.ts` 的 Schema 校验，字段类型写错或缺少必填字段会直接让构建失败。也可以在浏览器打开写作台 `/editor/` 编写与实时预览，再把下载的 `.md` 文件放进 `src/content/blogs/`。

## 文章属性：frontmatter

```yaml
---
title: 文章标题
description: 一句话摘要，显示在列表与 RSS 里
slug: markdown-guide
pubDate: 2026-12-20 09:30
lastModDate: 2026-12-28 18:00
category: [指南, 写作]
tags: [Markdown, 教程, Shoka]
cover: /covers/markdown.svg
coverAlt: 封面图的替代文字
draft: false
toc: true
pinned: 1
---
```

| 字段            |        类型        | 必填 |     默认值     | 说明                                                   |
| :-------------- | :----------------: | :--: | :------------: | :----------------------------------------------------- |
| `title`       |       string       |  是  |       —       | 文章标题                                               |
| `description` |       string       |  否  |     `''`     | 摘要，用于列表、SEO、RSS 与搜索                        |
| `slug`        |       string       |  否  | 文件路径对应 slug | 自定义文章链接 `/blogs/<slug>/`，只能含字母、数字、`-`、`_`、`/` |
| `pubDate`     |        date        |  是  |       —       | 发布时间，`YYYY-MM-DD` 或 `YYYY-MM-DD HH:mm`（北京时间，精确到分钟决定排序） |
| `lastModDate` |        date        |  否  | 同 `pubDate` | 最后修改时间，写法同 `pubDate`                         |
| `category`    | string \| string[] |  否  |    `随笔`    | 分类；`技术/前端` 与 `[技术, 前端]` 等价，支持多级 |
| `tags`        |      string[]      |  否  |     `[]`     | 标签                                                   |
| `cover`       |       string       |  否  |       —       | 封面路径，写 `public/` 下的 `/...` 或完整网址      |
| `coverAlt`    |       string       |  否  |       —       | 封面替代文本                                           |
| `draft`       |      boolean      |  否  |   `false`   | `true` 时不进入列表、RSS、搜索与构建路由             |
| `toc`         |      boolean      |  否  |    `true`    | 是否在文章页显示目录                                   |
| `pinned`      | boolean \| number |  否  |   `false`   | `true` 置顶；数字权重越大越靠前                      |

标题来自 `title`，正文从二级标题 `##` 开始，不要再写一级标题。

## 基础排版

### 标题、段落与强调

```md
## 二级标题
### 三级标题
#### 四级标题

第一段文字。

**加粗**、*斜体*、***粗斜体***、~~删除线~~、`行内代码`
```

实际效果：**加粗**、*斜体*、***粗斜体***、~~删除线~~、`行内代码`。标题会生成锚点，`## 基础排版` 可以直接用 `[基础排版](#基础排版)` 跳转；右侧目录收录 `##` 到 `####`。

### 引用与列表

```md
> 一句引用。
>
> —— 出处

- 第一项
- 第二项
  - 缩进两个空格的子项

1. 第一步
2. 第二步
```

实际效果：

> 一句引用。
>
> —— 出处

- 第一项
- 第二项
  - 缩进两个空格的子项

### 任务清单

```md
- [x] 填好文章属性
- [x] 封面放进 public/
- [ ] 构建一次确认没有报错
```

- [X] 填好文章属性
- [X] 封面放进 `public/`
- [ ] 构建一次确认没有报错

### 链接、图片与表格

```md
[链接文字](https://astro.build "可选的悬停说明")
[站内文章](/blogs/blog-features/)
![图片说明](/covers/default.svg)

| 左对齐 | 居中 | 右对齐 |
| :--- | :---: | ---: |
| 内容 | 内容 | 1 |
```

实际效果：

| 左对齐 | 居中 | 右对齐 |
| :----- | :--: | -----: |
| 内容   | 内容 |      1 |

图片支持站内路径（`public/` 下的 `/...`）与完整网址，Alt 文字写在方括号里。

### 分隔线

```md
---
```

单独一行并上下留空行；文档最开头的 `---` 是 frontmatter 边界，不是分隔线。

## 代码与公式

代码块用三个反引号包围，可以写语言名，Expressive Code 会生成标题栏、复制按钮、行高亮与行号等样式：

````md
```ts
interface Post {
  title: string
}

export const hello = (post: Post) => `Hello, ${post.title}`
```
````

```ts
interface Post {
  title: string
}

export const hello = (post: Post) => `Hello, ${post.title}`
```

行内公式写 `$...$`，独立公式写 `$$...$$` 并各占一行，构建时由 KaTeX 渲染：

```md
行内公式 $E = mc^2$。

$$
\int_0^1 x^2\,dx = \frac{1}{3}
$$
```

实际效果：行内公式 $E = mc^2$。

$$
\int_0^1 x^2\,dx = \frac{1}{3}
$$

多行公式内部可以用 `aligned`、`cases`、`matrix` 等环境；过宽的公式会自动横向滚动，不会撑破版心。

## 提醒块、折叠块与标签卡

**提醒块**用 `:::类型` 包住一段 Markdown，支持 `default`、`primary`、`info`、`success`、`warning`、`danger` 六种风格，类型后加 `no-icon` 可隐藏图标：

````md
:::info
这里是提示内容，支持 **加粗**、`行内代码` 与 [链接](/blogs/)。
:::
````

:::info
这里是提示内容，支持 **加粗**、`行内代码` 与 [链接](/blogs/)。
:::

:::warning
修改 `src/config.ts` 后需要重启开发服务器，语法开关才会生效。
:::

:::info no-icon
这是没有图标的提示块。
:::

**折叠块**用 `+++` 包围，默认收起，点击标题展开；风格名写在标题前，可省略（默认 `default`）：

````md
+++primary 点开查看折叠内容
折叠内容照常解析 Markdown：

- 列表项
+++
````

+++primary 点开查看折叠内容
折叠内容照常解析 Markdown：

- 列表项
  +++

**标签卡**把同一组名的多个 `;;;` 块合并成可切换的标签页，写法是 `;;;组名 标签名` 开始、单独一行 `;;;` 结束：

````md
;;;demo 第一张
这里是第一张标签卡。
;;;

;;;demo 第二张
这里是第二张标签卡。
;;;
````

;;;demo 第一张
这里是第一张标签卡。
;;;

;;;demo 第二张
这里是第二张标签卡。
;;;

## 文字特效、隐藏文字与注音

**下划线、高亮与上下标**：

| 写法                      | 效果                  |
| :------------------------ | :-------------------- |
| `++下划线++`            | ++下划线++            |
| `++波浪下划线++{.wavy}` | ++波浪下划线++{.wavy} |
| `++着重点++{.dot}`      | ++着重点++{.dot}      |
| `==高亮文字==`          | ==高亮文字==      |
| `H~2~O`                 | H~2~O                 |
| `E = mc^2^`             | E = mc^2^             |

**彩色文字、标签与按键**用 `[文字]{.class}`：

- 颜色：`[红色]{.red}` 渲染为 [红色]{.red}，可用 `red`、`pink`、`orange`、`yellow`、`green`、`aqua`、`blue`、`purple`、`grey`、`rainbow`
- 标签：`[信息]{.label .info}` 渲染为 [信息]{.label .info}，风格有 `.default`、`.primary`、`.info`、`.success`、`.warning`、`.danger`
- 按键：`[Ctrl]{.kbd}` + `[K]{.kbd}` 渲染为 [Ctrl]{.kbd} + [K]{.kbd}

**隐藏文字**用 `!!...!!` 包围，读者点击或键盘聚焦后才显示；加 `{.blur}` 改成鼠标悬停才清晰：

这里有一段!!点击或键盘聚焦后才显示的隐藏文字!!，还有!!鼠标悬停才清晰的模糊文字!!{.blur}。

**注音**写作 `{汉字^注音}`，`{文字^*}` 会渲染为着重点：{漢字^かんじ}、{取り返す^とりかえす}、{着重点^*}。

## 练习题

用带有 `{.quiz}` 的列表项出题，选项后缀 `{.correct}` 表示正确项，其余写 `{.options}`；紧跟的 `>` 引用作为解析：

- 下列哪个是 JavaScript 的基本数据类型？{.quiz}
  - Object{.options}
  - Array{.options}
  - Symbol{.correct}
  - Function{.options}

> 解析：Symbol 是 ES6 引入的基本数据类型，Object、Array、Function 都是引用类型。

- 以下哪些是 CSS 布局方式？{.quiz .multi}
  - Flexbox{.correct}
  - jQuery{.options}
  - Grid{.correct}
  - Float{.correct}

> 解析：Flexbox、Grid 与 Float 都是 CSS 布局方式。

- HTML 是一种编程语言。{.quiz}

> 解析：HTML 是标记语言，没有逻辑控制能力。

- `const` 声明的变量不能重新赋值，但可以修改它指向对象的属性。{.quiz .true}

> 解析：`const` 只保证绑定不可变，对象内部属性仍然可以修改。

- 在 JavaScript 中，`typeof null` 的结果是 [object]{.gap}。{.quiz .fill}

> 解析：这是历史遗留问题，`typeof null` 返回 `"object"`；常见错误答案是 [null]{.mistake}。

出题后缀小结：单选只写 `{.quiz}`；多选加 `.multi`；判断加 `.true` 表示「正确」（不写则题干默认错误）；填空加 `.fill`，用 `[答案]{.gap}` 挖空，常见错误答案写 `[文字]{.mistake}`。

## 图表与卡片

**Mermaid** 用 `mermaid` 代码块，打开文章后按需动态加载渲染库，并跟随亮暗主题：

````md
```mermaid
flowchart LR
  A[编写 Markdown] --> B[实时预览]
  B --> C{排版满意吗}
  C -->|是| D[构建静态站点]
  C -->|否| A
```
````

```mermaid
flowchart LR
  A[编写 Markdown] --> B[实时预览]
  B --> C{排版满意吗}
  C -->|是| D[构建静态站点]
  C -->|否| A
```

**Infographic 信息图**用 `infographic` 代码块，第一行指定模板，随后用 `data` / `items` 组织数据：

````md
```infographic
infographic sequence-zigzag-steps-underline-text
data
  title 正文渲染流程
  items
    - label 预处理
      desc 把 Shoka 写法转成安全 HTML
    - label 解析
      desc GFM、公式与代码高亮
    - label 发布
      desc 输出纯静态页面
```
````

```infographic
infographic sequence-zigzag-steps-underline-text
data
  title 正文渲染流程
  items
    - label 预处理
      desc 把 Shoka 写法转成安全 HTML
    - label 解析
      desc GFM、公式与代码高亮
    - label 发布
      desc 输出纯静态页面
```

**链接卡片**：独占一段的网址会在构建时抓取 Open Graph 信息生成预览卡片，抓取失败时自动降级为普通卡片，不影响构建：

https://astro.build

**友链卡片**：用 `{% links %}` 一次写一组站点卡片，每条包含 `site` 与 `url`，可选 `desc`、`owner`、`image`：

```md
{% links %}
- site: Astro
  url: https://astro.build
  desc: 面向内容驱动网站的 Web 框架
  owner: Astro
{% endlinks %}
```

{% links %}

- site: Astro
  url: https://astro.build
  desc: 面向内容驱动网站的 Web 框架
  owner: Astro
- site: SolidJS
  url: https://www.solidjs.com
  desc: 细粒度响应式的声明式 UI 库
  owner: SolidJS
  {% endlinks %}

## 音视频

`{% media audio %}` 与 `{% media video %}` 支持多条音视频，每条写 `name` 与 `url`，视频还可以写 `poster`（封面图）与 `ratio`（宽高比，如 `4 / 3`、`16:9`、`9/16`；不写则在加载后按视频实际比例占位）：

```md
{% media audio %}
- name: 示例音频
  url: https://example.com/demo.mp3
{% endmedia %}
```

{% media audio %}

- name: 示例音频（MDN 素材）
  url: https://mdn.github.io/shared-assets/audio/t-rex-roar.mp3
  {% endmedia %}

{% media video %}

- name: 示例视频（MDN 素材）
  url: https://mdn.github.io/shared-assets/videos/flower.mp4
  {% endmedia %}

## 卡片墙、横排卡片与数据统计

### 封面卡片墙

用 `{% showcase %}` 把专辑、游戏、电影、书籍排成带封面的卡片墙。每条支持以下字段：

| 字段           | 说明                                                                   |
| :------------- | :--------------------------------------------------------------------- |
| `name`       | 名称（必填）                                                           |
| `meta`       | 副标题：作者 / 导演 / 平台 / 分类等                                    |
| `kind`       | 分类，详情弹窗顶部显示（如 `动漫`）                                  |
| `status`     | 状态（如 `待看`、`已看`），待办类状态前会带强调色圆点              |
| `note`       | 一行短评，海报墙悬停封面时显示                                         |
| `desc`       | 详情弹窗里的长评                                                       |
| `cover`      | 封面地址，缺省显示占位图                                               |
| `badge`      | 封面右上角角标（评分 / 年份 / 状态）                                   |
| `rating`     | 评分，0–5，详情弹窗显示星级与分数                                      |
| `tags`       | 标签，逗号或顿号分隔（如 `科幻, 治愈`）                              |
| `date`       | 日期，显示在详情弹窗底部                                               |
| `url`        | 链接，详情弹窗标题会带跳转箭头                                         |

```md
{% showcase poster %}
- name: 星海拾荒者
  meta: 原创动画
  note: 设定很浪漫，配乐也好听
  cover: /covers/default.svg
  status: 待看
  rating: 4.5
  tags: 科幻, 治愈
  date: 2026-12-22
  url: https://example.com
- name: 长夜将明
  meta: 悬疑剧集
  cover: /covers/markdown.svg
  rating: 4
  tags: 悬疑, 剧情
{% endshowcase %}
```

{% showcase poster %}

- name: 星海拾荒者
  meta: 原创动画
  note: 设定很浪漫，配乐也好听
  cover: /covers/default.svg
  status: 待看
  rating: 4.5
  tags: 科幻, 治愈
  date: 2026-12-22
  url: https://example.com

- name: 长夜将明
  meta: 悬疑剧集
  cover: /covers/markdown.svg
  rating: 4
  tags: 悬疑, 剧情

- name: 山与雾
  meta: 纪录片
  cover: /covers/colors.svg
  rating: 5
  tags: 自然, 纪录片
  note: 每一帧都能当壁纸

- name: 纸上飞行
  meta: 随笔集
  cover: /covers/islands.svg
  status: 已读
  rating: 4.5
  tags: 文学, 随笔

{% endshowcase %}

块标记有四种版式：`{% showcase %}`（默认方形卡片）、`{% showcase poster %}`（2:3 海报墙，适合书影游）、`{% showcase wide %}`（16:9 横图，适合游戏）、`{% showcase row %}`（横排卡片，见下）。

**所有卡片都可以点击打开详情弹窗**：显示封面、分类与状态、星级评分、标签、长评与链接；同组卡片可用底部 ‹ › 或键盘左右方向键切换，`Esc` 或点击遮罩关闭。海报墙悬停封面时会露出 `note` 短评。

### 横排卡片（歌单样式）

用 `{% showcase row %}`（也可写 `{% showcase playlist %}`）排成两列横排卡片：左侧封面渐隐到卡片底色，右侧是元信息、标题与操作按钮，适合歌单、项目、书单等。除上面的通用字段外，额外支持：

| 字段               | 说明                                                                 |
| :----------------- | :------------------------------------------------------------------- |
| `meta`           | 顶栏元信息，用 `·` 分隔时第一段加亮，数字 + 单位（如 `128 首`）会缩小单位 |
| `desc`           | 卡片说明文字，同时作为弹窗长评；不写时使用 `note`                  |
| `url` + `action` | 主按钮链接与文字（`action` 缺省为 `查看`，歌单可写 `播放`）      |
| `url2` + `action2` | 次按钮链接与文字（如 `导出歌单`）                                  |

```md
{% showcase row %}
- name: 雨夜写代码时的背景音
  meta: 网易云音乐 · Ternitro · 128 首
  cover: /covers/default.svg
  url: https://music.163.com/
  action: 播放
  url2: https://example.com/export.txt
  action2: 导出歌单
  desc: 键盘声和雨声混在一起，适合赶稿的晚上
  tags: 纯音乐, 深夜
- name: 通勤地铁里的节拍
  meta: 网易云音乐 · Ternitro · 86 首
  cover: /covers/markdown.svg
  url: https://music.163.com/
  action: 播放
  desc: 早高峰需要一点鼓点把困意赶走
{% endshowcase %}
```

{% showcase row %}

- name: 雨夜写代码时的背景音
  meta: 网易云音乐 · Ternitro · 128 首
  cover: /covers/default.svg
  url: https://music.163.com/
  action: 播放
  url2: https://example.com/export.txt
  action2: 导出歌单
  desc: 键盘声和雨声混在一起，适合赶稿的晚上
  tags: 纯音乐, 深夜

- name: 通勤地铁里的节拍
  meta: 网易云音乐 · Ternitro · 86 首
  cover: /covers/markdown.svg
  url: https://music.163.com/
  action: 播放
  desc: 早高峰需要一点鼓点把困意赶走

- name: 周末午后 · 慵懒爵士
  meta: 网易云音乐 · Ternitro · 64 首
  cover: /covers/colors.svg
  url: https://music.163.com/
  action: 播放
  url2: https://example.com/export.txt
  action2: 导出歌单

- name: 独立摇滚 · 公路与晚风
  meta: 网易云音乐 · Ternitro · 52 首
  cover: /covers/search.svg
  url: https://music.163.com/
  action: 播放

{% endshowcase %}

按钮会直接打开对应链接；点击卡片其他区域同样会打开详情弹窗。

### 数据统计条

用 `{% stats %}` 展示一组「数值 + 单位 + 标签」统计数字，默认第一项高亮（强调色 + 圆点）：

```md
{% stats %}
- 待看: 12 部
- 本月已看: 1 部
- 今年已看: 3 部
- 总数: 70 部
{% endstats %}
```

{% stats %}

- 待看: 12 部
- 本月已看: 1 部
- 今年已看: 3 部
- 总数: 70 部

{% endstats %}

也可以写完整字段，并用 `accent: true` 指定高亮项（数值为 `0` 时自动变淡）：

```md
{% stats %}
- label: 待看
  value: 12
  unit: 部
  accent: true
- label: 本月已看
  value: 0
  unit: 部
{% endstats %}
```

## 写作台使用提示

- 顶栏「更多 → 写作台」或直接访问 `/editor/`，桌面端左右分栏，中间拖拽调整宽度
- 「文章属性」面板修改标题、摘要、日期、分类、标签、封面、草稿与目录，写回源码时保留未知字段
- 语法手册支持搜索与分类筛选，点击条目即可把模板插入正文光标处
- 草稿保存在当前浏览器的 `localStorage`，清理浏览器数据会丢失，请用「下载」备份
- 文章页右上角可以「复制 Markdown」或「写作台打开」，后者会以原文副本导入成新草稿
- 写作台不会写入项目文件；写完后把下载的 `.md` 放进 `src/content/blogs/`

## 排版与校验建议

1. 每篇文章先填好 `title`、`pubDate` 与 `description`，再写正文
2. 正文标题从 `##` 开始、逐级往下，不跳级
3. 大段代码、公式与表格善用折叠块或标签卡，避免正文过长
4. 图片放进 `public/` 后用 `/...` 引用，并写好 Alt 文字
5. 不确定某个语法是否开启时，以 `src/config.ts` 的 `MARKDOWN_FEATURES` 为准；改完记得重启开发服务器
6. 发布前运行 `pnpm check` 与 `pnpm build`，确认 frontmatter 与扩展语法没有报错
