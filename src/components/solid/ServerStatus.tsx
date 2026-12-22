import { For, Show, createMemo, createSignal, onCleanup, onMount } from 'solid-js'
import { SERVER_STATUS } from '~/config'

export interface ServerDisk {
  device: string
  mountpoint: string
  fstype: string
  total_bytes: number
  used_bytes: number
  free_bytes: number
  percent: number
}

export interface ServerOverview {
  hostname: string
  os: string
  os_version: string
  architecture: string
  boot_time: string
  uptime_seconds: number
  cpu: {
    percent: number
    per_core_percent: number[]
    logical_cores: number
    physical_cores: number
    sample_interval_seconds: number
  }
  load_average: {
    one_minute: number
    five_minutes: number
    fifteen_minutes: number
  }
  memory: {
    total_bytes: number
    available_bytes: number
    used_bytes: number
    free_bytes: number
    percent: number
    swap?: {
      total_bytes: number
      used_bytes: number
      free_bytes: number
      percent: number
    }
  }
  disks: ServerDisk[]
  timestamp: string
}

type Status = 'loading' | 'ok' | 'stale' | 'error'

interface Metric {
  key: string
  label: string
  text: string
  percent: number
  detail: string
  /** 多段明细：桌面用 · 连成一行，手机竖排避免折行 */
  lines?: string[]
}

/** 浏览器端优先走同源代理（dev: Vite、线上: nginx），失败再退回 API 直连 */
const CLIENT_PATHS = [SERVER_STATUS.path, SERVER_STATUS.endpoint]

const RING_RADIUS = 26
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

const clamp = (value: number) => Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0))
const pct = (value: number) => `${clamp(value).toFixed(1)}%`

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  const value = bytes / 1024 ** index
  return `${value.toFixed(index === 0 ? 0 : value >= 100 ? 0 : value >= 10 ? 1 : 2)} ${units[index]}`
}

function formatUsage(used: number, total: number): string {
  const usedText = formatBytes(used)
  const totalText = formatBytes(total)
  const [usedValue, usedUnit] = usedText.split(' ')
  const totalUnit = totalText.split(' ')[1]
  return usedUnit && usedUnit === totalUnit ? `${usedValue}/${totalText}` : `${usedText} / ${totalText}`
}

function formatUptime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const days = Math.floor(total / 86_400)
  const hours = Math.floor((total % 86_400) / 3_600)
  const minutes = Math.floor((total % 3_600) / 60)
  if (days > 0) return `${days} 天 ${hours} 小时`
  if (hours > 0) return `${hours} 小时 ${minutes} 分`
  return `${minutes} 分 ${total % 60} 秒`
}

function formatClock(timestamp: number): string {
  if (!timestamp) return '--:--:--'
  return new Date(timestamp).toLocaleTimeString('zh-CN', { hour12: false })
}

const STATUS_LABEL: Record<Status, string> = {
  loading: '连接中',
  ok: '在线',
  stale: '快照',
  error: '离线',
}

export default function ServerStatus(props: { initial?: ServerOverview | null }) {
  const initial = props.initial ?? null
  let fetchedAt = initial ? Date.parse(initial.timestamp) || Date.now() : 0

  const [data, setData] = createSignal<ServerOverview | null>(initial)
  const [status, setStatus] = createSignal<Status>(initial ? 'ok' : 'loading')
  const [updatedAt, setUpdatedAt] = createSignal(fetchedAt)
  const [now, setNow] = createSignal(Date.now())

  let inflight = false
  let disposed = false

  async function fetchOverview(signal: AbortSignal): Promise<ServerOverview> {
    let lastError: unknown
    for (const url of CLIENT_PATHS) {
      try {
        const response = await fetch(url, {
          signal,
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const json = await response.json()
        if (json?.code !== 0 || !json.data) throw new Error(json?.message || 'invalid payload')
        return json.data as ServerOverview
      } catch (error) {
        lastError = error
      }
    }
    throw lastError instanceof Error ? lastError : new Error('unavailable')
  }

  async function load() {
    if (inflight) return
    inflight = true
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 8000)
    try {
      const overview = await fetchOverview(controller.signal)
      if (disposed) return
      fetchedAt = Date.now()
      setData(overview)
      setUpdatedAt(fetchedAt)
      setNow(fetchedAt)
      setStatus('ok')
    } catch {
      if (disposed) return
      setStatus(data() ? 'stale' : 'error')
    } finally {
      window.clearTimeout(timer)
      inflight = false
    }
  }

  function handleVisibility() {
    if (document.visibilityState === 'visible' && Date.now() - fetchedAt > SERVER_STATUS.refreshMs) {
      void load()
    }
  }

  onMount(() => {
    void load()
    const pollTimer = window.setInterval(() => void load(), SERVER_STATUS.refreshMs)
    const tickTimer = window.setInterval(() => setNow(Date.now()), 1000)
    document.addEventListener('visibilitychange', handleVisibility)
    onCleanup(() => {
      disposed = true
      window.clearInterval(pollTimer)
      window.clearInterval(tickTimer)
      document.removeEventListener('visibilitychange', handleVisibility)
    })
  })

  const uptime = () => {
    const current = data()
    if (!current) return 0
    const elapsed = fetchedAt ? Math.max(0, (now() - fetchedAt) / 1000) : 0
    return current.uptime_seconds + elapsed
  }

  const memoryPercent = () => {
    const memory = data()?.memory
    if (!memory) return 0
    if (Number.isFinite(memory.percent)) return memory.percent
    return memory.total_bytes > 0 ? (memory.used_bytes / memory.total_bytes) * 100 : 0
  }

  // 接口会把同一块磁盘按多个挂载点重复返回，这里按 device 去重后再汇总
  const disks = createMemo(() => {
    const unique = new Map<string, ServerDisk>()
    for (const disk of data()?.disks ?? []) {
      if (!unique.has(disk.device)) unique.set(disk.device, disk)
    }
    return [...unique.values()]
  })
  const diskUsed = () => disks().reduce((sum, disk) => sum + disk.used_bytes, 0)
  const diskTotal = () => disks().reduce((sum, disk) => sum + disk.total_bytes, 0)
  const diskPercent = () => (diskTotal() > 0 ? (diskUsed() / diskTotal()) * 100 : 0)

  const metrics = (): Metric[] => {
    const current = data()
    if (!current) return []
    return [
      {
        key: 'cpu',
        label: 'CPU',
        text: pct(current.cpu.percent),
        percent: clamp(current.cpu.percent),
        detail: `${current.cpu.logical_cores} 核`,
      },
      {
        // 负载按核数折算成占用比例画环，中心显示 1 分钟均值，明细补 5 / 15 分钟
        key: 'load',
        label: '负载',
        text: current.load_average.one_minute.toFixed(2),
        percent: clamp((current.load_average.one_minute / Math.max(1, current.cpu.logical_cores)) * 100),
        detail: '',
        lines: [
          `5分 ${current.load_average.five_minutes.toFixed(2)}`,
          `15分 ${current.load_average.fifteen_minutes.toFixed(2)}`,
        ],
      },
      {
        key: 'memory',
        label: '内存',
        text: pct(memoryPercent()),
        percent: clamp(memoryPercent()),
        detail: formatUsage(current.memory.used_bytes, current.memory.total_bytes),
      },
      {
        key: 'disk',
        label: '磁盘',
        text: pct(diskPercent()),
        percent: clamp(diskPercent()),
        detail: diskTotal() > 0 ? formatUsage(diskUsed(), diskTotal()) : '—',
      },
    ]
  }

  const swap = () => data()?.memory.swap

  return (
    <section class="server-status" aria-labelledby="server-status-title" aria-busy={status() === 'loading'}>
      <header class="home-section-header">
        <h2 id="server-status-title">站点服务器</h2>
        <div class="home-section-header__aside">
          <span class={`server-status__state server-status__state--${status()}`}>
            <span class="server-status__dot" aria-hidden="true" />
            {STATUS_LABEL[status()]}
          </span>
        </div>
      </header>

        <Show
          when={data()}
          fallback={
            <Show when={status() !== 'error'}>
              <p class="server-status__hint">正在读取服务器状态…</p>
            </Show>
          }
        >
          {(current) => (
            <>
              <p class="server-status__meta">
                {current().hostname} · {current().os} {current().os_version} · {current().architecture} · 已运行{' '}
                {formatUptime(uptime())}
              </p>

              <div class="server-status__gauges">
                <For each={metrics()}>
                  {(metric) => (
                    <div class={`server-gauge server-gauge--${metric.key}`}>
                      <div class="server-gauge__ring">
                        <svg viewBox="0 0 64 64" aria-hidden="true">
                          <circle class="server-gauge__track" cx="32" cy="32" r={RING_RADIUS} />
                          <circle
                            class="server-gauge__progress"
                            cx="32"
                            cy="32"
                            r={RING_RADIUS}
                            stroke-dasharray={RING_CIRCUMFERENCE.toFixed(2)}
                            stroke-dashoffset={(RING_CIRCUMFERENCE * (1 - metric.percent / 100)).toFixed(2)}
                          />
                        </svg>
                        <strong class="server-gauge__value">{metric.text}</strong>
                      </div>
                      <div class="server-gauge__body">
                        <span class="server-gauge__label">{metric.label}</span>
                        <p class="server-gauge__detail">
                          <Show when={metric.lines} fallback={metric.detail}>
                            {(lines) => (
                              <For each={lines()}>
                                {(line) => <span class="server-gauge__detail-line">{line}</span>}
                              </For>
                            )}
                          </Show>
                        </p>
                      </div>
                    </div>
                  )}
                </For>
              </div>

              <div class="server-status__foot">
                <span>
                  <Show when={swap()} fallback="无交换分区">
                    {(info) => <>交换 {pct(info().percent)}</>}
                  </Show>
                </span>
                <span>
                  更新于 {formatClock(updatedAt())} · 每 {Math.round(SERVER_STATUS.refreshMs / 1000)} 秒刷新
                </span>
              </div>
            </>
          )}
        </Show>

        <Show when={status() === 'error' && !data()}>
          <p class="server-status__hint server-status__hint--error">
            暂时无法获取服务器状态。
            <button type="button" class="server-status__retry" onClick={() => void load()}>
              重试
            </button>
          </p>
        </Show>
    </section>
  )
}
