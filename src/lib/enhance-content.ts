/**
 * 正文增强（浏览器端）：按需渲染 Mermaid / Infographic 图表，并给练习题核对答案。
 * 仅在页面（文章页与写作台预览）出现对应元素时才会动态加载图表库。
 */

type InfographicInstance = { destroy?: () => void }

let mermaidLib: typeof import('mermaid').default | null = null
let mermaidTheme: string | null = null
let renderSeq = 0
let globalsInstalled = false
const infographicInstances = new WeakMap<HTMLElement, InfographicInstance>()

function escapeText(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function isDark() {
  return document.documentElement.classList.contains('dark')
}

/* ==========================================================================
   Mermaid
   ========================================================================== */

async function getMermaid() {
  if (!mermaidLib) {
    const mod = await import('mermaid')
    mermaidLib = mod.default
  }
  const theme = isDark() ? 'dark' : 'default'
  if (mermaidTheme !== theme) {
    mermaidLib.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme,
      fontFamily: '"Inter", "PingFang SC", "Microsoft YaHei", sans-serif',
      suppressErrorRendering: true,
    })
    mermaidTheme = theme
  }
  return mermaidLib
}

async function renderMermaid(figure: HTMLElement) {
  const source = figure.querySelector('.shoka-diagram__source')?.textContent?.trim() ?? ''
  const canvas = figure.querySelector<HTMLElement>('.shoka-diagram__canvas')
  if (!canvas || !source) return
  try {
    const mermaid = await getMermaid()
    const { svg } = await mermaid.render(`shoka-mermaid-${++renderSeq}`, source)
    canvas.innerHTML = svg
    figure.classList.add('is-rendered')
    figure.classList.remove('is-error')
  } catch (error) {
    canvas.innerHTML = `<p class="shoka-diagram__error">Mermaid 渲染失败：${escapeText(error instanceof Error ? error.message : String(error))}</p>`
    figure.classList.add('is-error')
    figure.classList.remove('is-rendered')
  }
}

/* ==========================================================================
   Infographic（AntV Infographic）
   ========================================================================== */

async function renderInfographic(figure: HTMLElement) {
  const source = figure.querySelector('.shoka-diagram__source')?.textContent?.trim() ?? ''
  const canvas = figure.querySelector<HTMLElement>('.shoka-diagram__canvas')
  if (!canvas || !source) return
  try {
    const { Infographic } = await import('@antv/infographic')
    const previous = infographicInstances.get(figure)
    try {
      previous?.destroy?.()
    } catch {
      /* 上一次实例已销毁 */
    }
    canvas.innerHTML = ''
    const instance = new Infographic({
      container: canvas,
      width: '100%',
      padding: 0,
      theme: isDark() ? 'dark' : 'default',
    })
    infographicInstances.set(figure, instance as unknown as InfographicInstance)
    instance.render(source)
    // 库内部按帧挂载 SVG，等它出现后再显示
    for (let attempt = 0; attempt < 40 && !canvas.querySelector('svg'); attempt++) {
      await new Promise<void>((resolve) => setTimeout(resolve, 30))
    }
    const svg = canvas.querySelector('svg')
    if (!svg) throw new Error('未生成 SVG，请检查 infographic 语法')
    // 让卡片本身的背景透出来，而不是图表库的纯色底板
    svg.style.removeProperty('background-color')
    svg.querySelector(':scope > [data-element-type="background"]')?.remove()
    figure.classList.add('is-rendered')
    figure.classList.remove('is-error')
  } catch (error) {
    canvas.innerHTML = `<p class="shoka-diagram__error">Infographic 渲染失败：${escapeText(error instanceof Error ? error.message : String(error))}</p>`
    figure.classList.add('is-error')
    figure.classList.remove('is-rendered')
  }
}

function renderDiagram(figure: HTMLElement) {
  const kind = figure.dataset.diagram
  if (kind === 'mermaid') return renderMermaid(figure)
  if (kind === 'infographic') return renderInfographic(figure)
  return Promise.resolve()
}

/* ==========================================================================
   练习题批改
   ========================================================================== */

function normalizeAnswer(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

function gradeQuiz(quiz: HTMLElement) {
  const type = quiz.dataset.quiz
  const result = quiz.querySelector<HTMLElement>('.shoka-quiz__result')
  const details = quiz.querySelector<HTMLDetailsElement>('details.shoka-quiz__answer')
  if (details) details.open = true

  const setResult = (ok: boolean, text: string) => {
    if (!result) return
    result.textContent = text
    result.classList.toggle('is-correct', ok)
    result.classList.toggle('is-wrong', !ok)
  }

  if (type === 'fill') {
    const gaps = [...quiz.querySelectorAll<HTMLInputElement>('.shoka-quiz__gap')]
    if (gaps.length === 0) return
    let allOk = true
    for (const gap of gaps) {
      const answers = (gap.dataset.answer ?? '').split('|').map(normalizeAnswer).filter(Boolean)
      const ok = answers.includes(normalizeAnswer(gap.value))
      gap.classList.toggle('is-correct', ok)
      gap.classList.toggle('is-wrong', !ok)
      if (!ok) allOk = false
    }
    setResult(allOk, allOk ? '全部填写正确' : '还没填对，对照解析再试试')
    return
  }

  const labels = [...quiz.querySelectorAll<HTMLElement>('.shoka-quiz__option')]
  const checked = labels.filter((label) => label.querySelector<HTMLInputElement>('input')?.checked)
  if (checked.length === 0) {
    quiz.classList.remove('is-graded')
    setResult(false, '请先选择答案')
    return
  }
  quiz.classList.add('is-graded')
  labels.forEach((label) => label.classList.toggle('is-picked', checked.includes(label)))

  const isCorrectOption = (label: HTMLElement) => label.dataset.correct === 'true'
  let ok: boolean
  if (type === 'multi') {
    const correctLabels = labels.filter(isCorrectOption)
    ok = checked.length === correctLabels.length && checked.every(isCorrectOption)
  } else {
    ok = isCorrectOption(checked[0])
  }
  setResult(ok, ok ? '回答正确' : '回答错误，正确答案已标出')
}

/* ==========================================================================
   音视频：骨架屏收尾 + 未声明比例时按真实尺寸补齐
   ========================================================================== */

const enhancedFrames = new WeakSet<HTMLElement>()

function syncFrameRatio(frame: HTMLElement, video: HTMLVideoElement) {
  if (frame.dataset.ratio === 'fixed') return
  if (!video.videoWidth || !video.videoHeight) return
  frame.style.setProperty('--media-ratio', `${video.videoWidth} / ${video.videoHeight}`)
}

function enhanceMediaFrame(frame: HTMLElement) {
  if (enhancedFrames.has(frame)) return
  const video = frame.querySelector<HTMLVideoElement>('video')
  if (!video) return
  enhancedFrames.add(frame)

  const reveal = () => frame.classList.add('is-ready')
  const fail = () => {
    frame.classList.remove('is-ready')
    frame.classList.add('is-error')
  }

  // 有封面图时，封面加载完就可以撤下骨架，不必等首帧
  const poster = video.getAttribute('poster')
  if (poster) {
    const image = new Image()
    image.onload = reveal
    image.src = poster
  }

  video.addEventListener('loadedmetadata', () => {
    syncFrameRatio(frame, video)
    // 部分浏览器在 preload=metadata 下不解首帧，兜底露出原生播放器，避免骨架一直挡着控件
    window.setTimeout(reveal, 1000)
  })
  video.addEventListener('loadeddata', reveal)
  video.addEventListener('canplay', reveal)
  video.addEventListener('play', reveal)
  video.addEventListener('error', fail)

  // 加载失败时点击骨架重试
  frame.addEventListener('click', () => {
    if (!frame.classList.contains('is-error')) return
    frame.classList.remove('is-error', 'is-ready')
    video.load()
  })

  if (video.readyState >= 1) syncFrameRatio(frame, video)
  if (video.readyState >= 2) reveal()
  if (video.error) fail()
}

/* ==========================================================================
   卡片墙详情弹窗：点击 showcase 卡片打开，支持同组前后切换、方向键与 Esc
   ========================================================================== */

const LB_CHEVRON_LEFT = 'm10.8 12 4.95 4.95-1.41 1.41L7.98 12l6.36-6.36 1.41 1.41z'
const LB_CHEVRON_RIGHT = 'm13.2 12-4.95-4.95 1.41-1.41L16.02 12l-6.36 6.36-1.41-1.41z'
const LB_CLOSE =
  'm12 10.6 4.95-4.95 1.41 1.41L13.41 12l4.95 4.95-1.41 1.41L12 13.41l-4.95 4.95-1.41-1.41L10.59 12 5.64 7.05l1.41-1.41z'

let lightboxEl: HTMLDialogElement | null = null
let lightboxGroup: HTMLElement[] = []
let lightboxIndex = -1
let lightboxTrigger: HTMLElement | null = null

function formatRating(value: string | undefined) {
  const num = Number.parseFloat(value ?? '')
  if (!Number.isFinite(num)) return ''
  return String(Math.round(Math.max(0, Math.min(5, num)) * 10) / 10)
}

function ensureLightbox() {
  if (lightboxEl) return lightboxEl
  const dialog = document.createElement('dialog')
  dialog.className = 'shoka-lightbox'
  dialog.setAttribute('aria-labelledby', 'shoka-lightbox-title')
  dialog.innerHTML = `
    <div class="shoka-lightbox__sheet">
      <div class="shoka-lightbox__ambient" aria-hidden="true"><img data-lb-ambient alt=""></div>
      <figure class="shoka-lightbox__cover" data-lb-cover-wrap><img data-lb-cover alt=""></figure>
      <header class="shoka-lightbox__head">
        <p class="shoka-lightbox__kicker" data-lb-kicker></p>
        <h2 id="shoka-lightbox-title"><a class="shoka-lightbox__title" data-lb-link target="_blank" rel="noopener noreferrer"><span data-lb-title></span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 14 14 2M4.5 2H14v9.5"></path></svg></a></h2>
        <p class="shoka-lightbox__rating" data-lb-rating hidden><span class="shoka-lightbox__stars" data-lb-stars aria-hidden="true"></span><span data-lb-score></span></p>
        <ul class="shoka-lightbox__tags" data-lb-tags aria-label="标签" hidden></ul>
      </header>
      <blockquote class="shoka-lightbox__review" data-lb-review hidden></blockquote>
      <footer class="shoka-lightbox__foot">
        <time class="shoka-lightbox__date" data-lb-date hidden></time>
        <span class="shoka-lightbox__pager" data-lb-pager hidden>
          <button type="button" class="shoka-lightbox__step" data-lb-step="-1" aria-label="上一张"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${LB_CHEVRON_LEFT}"></path></svg></button>
          <span class="shoka-lightbox__pos" data-lb-pos></span>
          <button type="button" class="shoka-lightbox__step" data-lb-step="1" aria-label="下一张"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${LB_CHEVRON_RIGHT}"></path></svg></button>
        </span>
      </footer>
      <button type="button" class="shoka-lightbox__close" data-lb-close aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${LB_CLOSE}"></path></svg></button>
    </div>
  `
  document.body.appendChild(dialog)

  dialog.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null
    if (!target) return
    if (target.closest('[data-lb-close]') || target === dialog) {
      dialog.close()
      return
    }
    const step = target.closest<HTMLElement>('[data-lb-step]')
    if (!step || step.hasAttribute('disabled')) return
    stepLightbox(Number(step.dataset.lbStep))
  })
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      stepLightbox(-1)
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      stepLightbox(1)
    }
  })
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('shoka-lightbox-open')
    const trigger = lightboxTrigger
    lightboxTrigger = null
    if (trigger?.isConnected) trigger.focus()
  })

  lightboxEl = dialog
  return dialog
}

function populateLightbox(card: HTMLElement) {
  const dialog = ensureLightbox()
  const data = card.dataset
  dialog.dataset.layout = data.layout || 'square'

  const cover = card.querySelector<HTMLImageElement>('img.shoka-showcase__cover')
  const coverUrl = cover?.currentSrc || cover?.src || ''
  const coverWrap = dialog.querySelector<HTMLElement>('[data-lb-cover-wrap]')
  const ambient = dialog.querySelector<HTMLImageElement>('[data-lb-ambient]')
  const coverImg = dialog.querySelector<HTMLImageElement>('[data-lb-cover]')
  if (coverUrl && coverWrap && ambient && coverImg) {
    coverImg.src = coverUrl
    ambient.src = coverUrl
    coverWrap.hidden = false
  } else if (coverWrap) {
    coverWrap.hidden = true
    ambient?.removeAttribute('src')
  }

  // 顶部小字：分类（或 meta）· 状态，待办类状态前带点缀色圆点
  const kicker = dialog.querySelector<HTMLElement>('[data-lb-kicker]')
  const status = data.status || ''
  const kickerParts = [data.kind || data.meta || '', status].filter(Boolean)
  if (kicker) {
    kicker.textContent = kickerParts.join(' · ')
    kicker.hidden = kickerParts.length === 0
    if (status && /^(待|想|计|todo)/i.test(status)) kicker.dataset.status = 'todo'
    else delete kicker.dataset.status
  }

  const link = dialog.querySelector<HTMLAnchorElement>('[data-lb-link]')
  const title = dialog.querySelector<HTMLElement>('[data-lb-title]')
  if (title) title.textContent = data.title || ''
  if (link) {
    if (data.url) link.setAttribute('href', data.url)
    else link.removeAttribute('href')
  }

  const ratingWrap = dialog.querySelector<HTMLElement>('[data-lb-rating]')
  const rating = formatRating(data.rating)
  if (ratingWrap) {
    ratingWrap.hidden = !rating
    if (rating) {
      dialog.querySelector<HTMLElement>('[data-lb-stars]')?.style.setProperty('--score', rating)
      const score = dialog.querySelector<HTMLElement>('[data-lb-score]')
      if (score) score.textContent = `${rating} / 5`
    }
  }

  const tagsEl = dialog.querySelector<HTMLElement>('[data-lb-tags]')
  const tags = (data.tags || '')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
  if (tagsEl) {
    tagsEl.replaceChildren(
      ...tags.map((tag, index) => {
        const li = document.createElement('li')
        li.textContent = tag
        li.dataset.tone = String(index % 6)
        return li
      }),
    )
    tagsEl.hidden = tags.length === 0
  }

  const review = dialog.querySelector<HTMLElement>('[data-lb-review]')
  const texts = [data.desc || '', data.note || ''].filter(
    (value, index, list) => value && list.indexOf(value) === index,
  )
  if (review) {
    review.textContent = texts.join('\n\n')
    review.hidden = texts.length === 0
  }

  const dateEl = dialog.querySelector<HTMLElement>('[data-lb-date]')
  const footerParts = [data.kind && data.meta ? data.meta : '', data.date || ''].filter(Boolean)
  if (dateEl) {
    dateEl.textContent = footerParts.join(' · ')
    dateEl.hidden = footerParts.length === 0
  }

  const total = lightboxGroup.length
  const pager = dialog.querySelector<HTMLElement>('[data-lb-pager]')
  if (pager) pager.hidden = total <= 1
  const pos = dialog.querySelector<HTMLElement>('[data-lb-pos]')
  if (pos) pos.textContent = `${lightboxIndex + 1} / ${total}`
  const prev = dialog.querySelector<HTMLButtonElement>('[data-lb-step="-1"]')
  const next = dialog.querySelector<HTMLButtonElement>('[data-lb-step="1"]')
  if (prev) prev.disabled = lightboxIndex <= 0
  if (next) next.disabled = lightboxIndex >= total - 1
}

function openLightbox(card: HTMLElement, trigger: HTMLElement) {
  const group = card.closest('.shoka-showcase')
  lightboxGroup = group ? Array.from(group.querySelectorAll<HTMLElement>('[data-showcase-item]')) : [card]
  lightboxIndex = lightboxGroup.indexOf(card)
  if (lightboxIndex < 0) {
    lightboxGroup = [card]
    lightboxIndex = 0
  }
  lightboxTrigger = trigger
  const dialog = ensureLightbox()
  populateLightbox(card)
  if (!dialog.open) {
    dialog.showModal()
    document.documentElement.classList.add('shoka-lightbox-open')
  }
}

function stepLightbox(delta: number) {
  if (lightboxGroup.length === 0 || !Number.isFinite(delta)) return
  const next = lightboxIndex + delta
  if (next < 0 || next >= lightboxGroup.length) return
  lightboxIndex = next
  populateLightbox(lightboxGroup[lightboxIndex])
}

/* ==========================================================================
   全局事件与主题切换（只安装一次）
   ========================================================================== */

function installGlobals() {
  if (globalsInstalled || typeof document === 'undefined') return
  globalsInstalled = true

  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null
    if (!target) return

    const button = target.closest<HTMLElement>('[data-quiz-check]')
    if (button) {
      const quiz = button.closest<HTMLElement>('.shoka-quiz')
      if (quiz) gradeQuiz(quiz)
      return
    }

    const opener = target.closest<HTMLElement>('[data-showcase-open]')
    if (!opener) return
    const card = opener.closest<HTMLElement>('[data-showcase-item]')
    if (!card) return
    // 有链接的标题渲染成 a：按住修饰键或中键时保留新标签页打开
    const anchor = opener.closest<HTMLAnchorElement>('a[href]')
    if (anchor && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)) return
    event.preventDefault()
    openLightbox(card, opener)
  })

  let lastDark = isDark()
  const observer = new MutationObserver(() => {
    const dark = isDark()
    if (dark === lastDark) return
    lastDark = dark
    document.querySelectorAll<HTMLElement>('.shoka-diagram[data-diagram][data-enhanced="1"]').forEach((figure) => {
      void renderDiagram(figure)
    })
  })
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
}

/* ==========================================================================
   懒渲染：图表进入视口附近才加载 Mermaid / Infographic 及其资源
   ========================================================================== */

let diagramObserver: IntersectionObserver | null = null
const observingDiagrams = new WeakSet<HTMLElement>()

function startRender(figure: HTMLElement) {
  if (figure.dataset.enhanced === '1') return
  figure.dataset.enhanced = '1'
  void renderDiagram(figure)
}

function queueDiagram(figure: HTMLElement) {
  if (figure.dataset.enhanced === '1' || observingDiagrams.has(figure)) return
  if (typeof IntersectionObserver === 'undefined') {
    startRender(figure)
    return
  }
  if (!diagramObserver) {
    diagramObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const target = entry.target as HTMLElement
          diagramObserver?.unobserve(target)
          observingDiagrams.delete(target)
          startRender(target)
        }
      },
      { rootMargin: '240px 0px' },
    )
  }
  observingDiagrams.add(figure)
  diagramObserver.observe(figure)
}

/** 扫描并增强一个容器内的图表、练习题与音视频；重复调用只会处理新出现的元素 */
export function enhanceContent(root: HTMLElement | null | undefined) {
  if (!root || typeof document === 'undefined') return
  installGlobals()
  root.querySelectorAll<HTMLElement>('.shoka-diagram[data-diagram]').forEach(queueDiagram)
  root.querySelectorAll<HTMLElement>('.shoka-media__frame').forEach(enhanceMediaFrame)
}
