/**
 * 全站滚轮阻尼（原生实现，不依赖任何库）
 *
 * 只接管鼠标滚轮 / 触控板的垂直滚动：把每次 delta 累加到目标位置 target，
 * 每帧用指数衰减逼近 target，形成跟手又带惯性的阻尼感。
 * 触屏、键盘、滚动条拖动、锚点跳转、页面内可滚动区域（弹窗 / 目录 / 编辑器等）
 * 以及系统「减少动态效果」偏好，全部保持浏览器原生行为。
 */

/** 阻尼时间常数（毫秒）：越大越迟滞、惯性越久，越小越跟手 */
const TAU = 100
/** 单帧最多推进的时间（毫秒）：切走标签页再回来时不至于瞬移 */
const MAX_FRAME_MS = 48
/** 剩余距离小于该值（px）时直接落位并结束动画 */
const SETTLE_PX = 0.4
/** 实际滚动位置与上次写入位置相差超过该值（px），视为外部滚动接管 */
const EXTERNAL_EPS = 1

export function initSmoothScroll(): void {
  if (typeof window === 'undefined') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const root = document.documentElement
  const body = document.body

  let target = window.scrollY
  /** 自行维护的浮点位置：浏览器会把 scrollY 取整，直接回读会导致末尾几像素永远走不完 */
  let current = target
  let rafId = 0
  let lastTime = 0
  /** 我们最后一次写入后的实际 scrollY，用来识别外部滚动 */
  let lastApplied = window.scrollY
  let animating = false
  let savedScrollBehavior = ''

  const maxScroll = () => Math.max(0, root.scrollHeight - window.innerHeight)
  const clamp = (y: number) => Math.min(maxScroll(), Math.max(0, y))

  const sync = () => {
    target = window.scrollY
    current = target
    lastApplied = target
  }

  const apply = (y: number) => {
    window.scrollTo(0, y)
    lastApplied = window.scrollY
  }

  const stop = () => {
    if (!animating) return
    animating = false
    cancelAnimationFrame(rafId)
    // 恢复页面原本的 scroll-behavior，避免影响目录跳转等平滑滚动
    root.style.scrollBehavior = savedScrollBehavior
    delete root.dataset.smoothScrolling
  }

  const tick = (now: number) => {
    if (!animating) return

    // 弹窗 / 编辑器锁定了页面滚动，立即让出控制权
    if (body.classList.contains('no-scroll')) {
      sync()
      stop()
      return
    }

    const dt = Math.min(MAX_FRAME_MS, Math.max(1, now - lastTime))
    lastTime = now

    const diff = target - current
    if (Math.abs(diff) < SETTLE_PX) {
      current = target
      apply(target)
      stop()
      return
    }

    // 指数逼近：alpha 只取决于经过的时间，与刷新率无关（60 / 120 / 144Hz 手感一致）
    const alpha = 1 - Math.exp(-dt / TAU)
    current += diff * alpha
    apply(current)
    rafId = requestAnimationFrame(tick)
  }

  const start = () => {
    if (animating) return
    animating = true
    // 标记滚动中：首页点阵等常驻主线程动画可据此让出帧时间，避免与阻尼滚动互抢导致掉帧
    root.dataset.smoothScrolling = ''
    savedScrollBehavior = root.style.scrollBehavior
    // 逐帧写入必须避开全局的 scroll-behavior: smooth，否则每次写入都会互相打架
    root.style.scrollBehavior = 'auto'
    lastTime = performance.now()
    rafId = requestAnimationFrame(tick)
  }

  const onScroll = () => {
    if (!animating) {
      sync()
      return
    }
    // 动画期间位置不是我们写进去的 → 外部滚动（目录跳转、键盘、锚点等）接管，停止阻尼
    if (Math.abs(window.scrollY - lastApplied) > EXTERNAL_EPS) {
      sync()
      stop()
    }
  }

  /** 事件目标是否位于某个真正可垂直滚动的容器内（放行，交给它自己滚） */
  const isInsideScrollable = (el: EventTarget | null): boolean => {
    let node = el instanceof Element ? el : null
    while (node && node !== body && node !== root) {
      if (node.scrollHeight > node.clientHeight + 1) {
        const { overflowY } = getComputedStyle(node)
        if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') return true
      }
      node = node.parentElement
    }
    return false
  }

  const onWheel = (event: WheelEvent) => {
    // 手势缩放、按住 Shift 的横向滚动（代码块 / 表格等）、已被其他逻辑处理的事件：放行
    if (event.ctrlKey || event.shiftKey || event.defaultPrevented) return
    // 横向为主的滚动：不介入
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
    // 页面被锁定滚动（搜索弹窗 / 写作台打开）或本身不可滚动：放行
    if (body.classList.contains('no-scroll') || maxScroll() <= 0) return
    // 内部可滚动区域：放行
    if (isInsideScrollable(event.target)) return

    // 归一化不同 deltaMode：0 像素、1 行、2 页
    let delta = event.deltaY
    if (event.deltaMode === 1) delta *= 16
    else if (event.deltaMode === 2) delta *= window.innerHeight
    if (!delta) return

    event.preventDefault()

    // 从空闲进入滚动前，先对齐真实位置（防止外部滚动残留目标）
    if (!animating) sync()
    target = clamp(target + delta)
    start()
  }

  const onResize = () => {
    if (animating) target = clamp(target)
    else sync()
  }

  window.addEventListener('wheel', onWheel, { passive: false })
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onResize)
  window.addEventListener('pageshow', onScroll)
}
