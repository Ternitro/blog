import { For, Show, createMemo, createSignal, onCleanup, onMount } from 'solid-js'
import { HEALTH_DATA } from '~/config'

export interface HealthTodayData {
  date?: string
  activity?: {
    steps?: number
    distance_m?: number
    active_kcal?: number
    active_minutes?: number | null
    goals?: {
      steps?: number
      active_kcal?: number
      active_minutes?: number
      sleep_minutes?: number
    }
    rings?: {
      steps?: number
      active_kcal?: number
      active_minutes?: number
    }
  }
  heart?: {
    latest_bpm?: number | null
    latest_at?: string | null
    resting_bpm?: number | null
    min_bpm?: number | null
    max_bpm?: number | null
    samples?: number
  }
  sleep?: unknown
  spo2?: {
    latest?: number | null
    min?: number | null
    avg?: number | null
    samples?: number
  } | null
  stress?: {
    latest?: number | null
    avg?: number | null
    level?: string | null
    samples?: number
  } | null
  body?: Record<string, unknown> | null
  workouts?: unknown[]
}

export interface HealthMeta {
  source?: string
  timezone?: string
  data_as_of?: string
  last_synced_at?: string
  stale?: boolean
}

export interface HealthPayload {
  data: HealthTodayData
  meta?: HealthMeta
}

type Status = 'loading' | 'ok' | 'stale' | 'error'

interface RingMetric {
  key: string
  label: string
  percent: number
  detail: string
}

interface Vital {
  key: string
  label: string
  value: string
  unit: string
  detail: string
}

const RING_RADIUS = 26
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

const STATUS_LABEL: Record<Status, string> = {
  loading: '读取中',
  ok: '已同步',
  stale: '快照',
  error: '离线',
}

const SOURCE_LABEL: Record<string, string> = {
  mi_fitness_cloud: '小米运动健康',
}

/** 浏览器端优先走同源代理（dev: Vite、线上: nginx），配置了直连地址时作为兜底 */
const CLIENT_PATHS = [HEALTH_DATA.path, ...(HEALTH_DATA.endpoint ? [HEALTH_DATA.endpoint] : [])]

const num = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null

const asObject = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null

/** 从对象里按候选字段名取第一个有效数字 */
function pickNumber(source: unknown, keys: string[]): number | null {
  const record = asObject(source)
  if (!record) return null
  for (const key of keys) {
    const value = num(record[key])
    if (value != null) return value
  }
  return null
}

/** 睡眠总时长（分钟）；字段命名不确定，兼容常见别名 */
function sleepMinutes(sleep: unknown): number | null {
  const minutes = pickNumber(sleep, [
    'total_minutes',
    'duration_minutes',
    'sleep_minutes',
    'minutes',
    'total',
    'duration',
  ])
  if (minutes != null) return minutes > 24 * 60 ? minutes / 60 : minutes
  const seconds = pickNumber(sleep, ['duration_seconds', 'total_seconds'])
  return seconds != null ? seconds / 60 : null
}

function formatClock(iso?: string | null): string {
  if (!iso) return ''
  const time = Date.parse(iso)
  if (!Number.isFinite(time)) return ''
  return new Date(time).toLocaleTimeString('zh-CN', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Shanghai',
  })
}

function refreshLabel(): string {
  const ms = HEALTH_DATA.refreshMs
  if (ms >= 60_000) return `每 ${Math.max(1, Math.round(ms / 60_000))} 分钟刷新`
  return `每 ${Math.max(1, Math.round(ms / 1000))} 秒刷新`
}

function validPayload(json: unknown): HealthPayload | null {
  const record = asObject(json)
  if (!record) return null
  const data = asObject(record.data)
  if (!data) return null
  const ok = record.status === 'ok' || record.code === 0
  if (!ok) return null
  return { data: data as HealthTodayData, meta: asObject(record.meta) as HealthMeta | undefined }
}

export default function HealthToday(props: { initial?: HealthPayload | null }) {
  const initial = props.initial ?? null
  let fetchedAt = initial?.meta?.last_synced_at ? Date.parse(initial.meta.last_synced_at) || Date.now() : Date.now()

  const [payload, setPayload] = createSignal<HealthPayload | null>(initial)
  const [status, setStatus] = createSignal<Status>(initial ? 'ok' : 'loading')
  const [updatedAt, setUpdatedAt] = createSignal(fetchedAt)

  let inflight = false
  let disposed = false

  async function fetchHealth(signal: AbortSignal): Promise<HealthPayload> {
    let lastError: unknown
    for (const url of CLIENT_PATHS) {
      try {
        const response = await fetch(url, {
          signal,
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const payload = validPayload(await response.json())
        if (!payload) throw new Error('invalid payload')
        return payload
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
      const next = await fetchHealth(controller.signal)
      if (disposed) return
      fetchedAt = Date.now()
      setPayload(next)
      setUpdatedAt(fetchedAt)
      setStatus('ok')
    } catch {
      if (disposed) return
      setStatus(payload() ? 'stale' : 'error')
    } finally {
      window.clearTimeout(timer)
      inflight = false
    }
  }

  onMount(() => {
    void load()
    const pollTimer = window.setInterval(() => void load(), HEALTH_DATA.refreshMs)
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && Date.now() - fetchedAt > HEALTH_DATA.refreshMs) {
        void load()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    onCleanup(() => {
      disposed = true
      window.clearInterval(pollTimer)
      document.removeEventListener('visibilitychange', onVisibility)
    })
  })

  const displayStatus = (): Status => (status() === 'ok' && payload()?.meta?.stale ? 'stale' : status())

  const sourceLabel = () => {
    const source = payload()?.meta?.source
    if (!source) return '小米运动健康'
    return SOURCE_LABEL[source] ?? source
  }

  const updatedText = () => {
    const fromMeta = formatClock(payload()?.meta?.last_synced_at)
    if (fromMeta) return fromMeta
    return formatClock(new Date(updatedAt()).toISOString())
  }

  const distanceText = () => {
    const distance = num(payload()?.data.activity?.distance_m)
    if (distance == null) return '—'
    if (distance >= 1000) return `${(distance / 1000).toFixed(2)} km`
    return `${Math.round(distance)} m`
  }

  const rings = createMemo<RingMetric[]>(() => {
    const activity = payload()?.data.activity
    if (!activity) return []
    const goals = activity.goals ?? {}
    const stepGoal = num(goals.steps) ?? 8000
    const kcalGoal = num(goals.active_kcal) ?? 500
    const minuteGoal = num(goals.active_minutes) ?? 30
    const steps = num(activity.steps) ?? 0
    const kcal = num(activity.active_kcal) ?? 0
    const minutes = num(activity.active_minutes)
    const percentOf = (value: number | null, goal: number) =>
      value != null && goal > 0 ? Math.min(100, Math.floor((value / goal) * 100)) : 0
    return [
      {
        key: 'steps',
        label: '步数',
        percent: percentOf(steps, stepGoal),
        detail: `${Math.round(steps).toLocaleString('zh-CN')} / ${stepGoal.toLocaleString('zh-CN')} 步`,
      },
      {
        key: 'kcal',
        label: '活动热量',
        percent: percentOf(kcal, kcalGoal),
        detail: `${Math.round(kcal)} / ${Math.round(kcalGoal)} kcal`,
      },
      {
        key: 'minutes',
        label: '活动时长',
        percent: percentOf(minutes, minuteGoal),
        detail: `${minutes == null ? '—' : Math.round(minutes)} / ${Math.round(minuteGoal)} 分`,
      },
    ]
  })

  const vitals = createMemo<Vital[]>(() => {
    const data = payload()?.data
    if (!data) return []

    const heart = data.heart ?? {}
    const bpm = num(heart.latest_bpm)
    const minBpm = num(heart.min_bpm)
    const maxBpm = num(heart.max_bpm)
    const resting = num(heart.resting_bpm)
    const heartParts: string[] = []
    if (minBpm != null && maxBpm != null) heartParts.push(minBpm === maxBpm ? `今日 ${minBpm}` : `今日 ${minBpm}–${maxBpm}`)
    if (resting != null) heartParts.push(`静息 ${resting}`)

    const sleepTotal = sleepMinutes(data.sleep)
    let sleepValue = '—'
    if (sleepTotal != null) {
      const hours = Math.floor(sleepTotal / 60)
      const minutes = Math.round(sleepTotal % 60)
      sleepValue = hours > 0 ? `${hours}h${minutes > 0 ? `${minutes}m` : ''}` : `${minutes}m`
    }
    const sleepScore = pickNumber(data.sleep, ['score', 'sleep_score'])
    const sleepDetail = sleepScore != null ? `评分 ${sleepScore}` : ''

    const spo2Latest = num(data.spo2?.latest)
    const spo2Avg = num(data.spo2?.avg)
    const spo2Min = num(data.spo2?.min)
    const spo2Detail = spo2Avg != null ? `均值 ${Math.round(spo2Avg)}%` : spo2Min != null ? `最低 ${Math.round(spo2Min)}%` : ''

    const stressLatest = num(data.stress?.latest)
    const stressAvg = num(data.stress?.avg)
    const stressLevel = data.stress?.level ?? ''
    const stressDetail = stressLevel || (stressAvg != null ? `均值 ${Math.round(stressAvg)}` : '')

    return [
      {
        key: 'heart',
        label: '心率',
        value: bpm != null ? `${Math.round(bpm)}` : '—',
        unit: bpm != null ? 'bpm' : '',
        detail: heartParts.join(' · '),
      },
      {
        key: 'sleep',
        label: '睡眠',
        value: sleepValue,
        unit: '',
        detail: sleepDetail,
      },
      {
        key: 'spo2',
        label: '血氧',
        value: spo2Latest != null ? `${Math.round(spo2Latest)}` : '—',
        unit: spo2Latest != null ? '%' : '',
        detail: spo2Detail,
      },
      {
        key: 'stress',
        label: '压力',
        value: stressLatest != null ? `${Math.round(stressLatest)}` : '—',
        unit: '',
        detail: stressDetail,
      },
    ]
  })

  return (
    <section class="health-today" aria-labelledby="health-today-title" aria-busy={status() === 'loading'}>
      <header class="home-section-header">
        <h2 id="health-today-title">今日健康</h2>
        <div class="home-section-header__aside">
          <span class={`health-today__state health-today__state--${displayStatus()}`}>
            <span class="health-today__dot" aria-hidden="true" />
            {STATUS_LABEL[displayStatus()]}
          </span>
        </div>
      </header>

      <Show
        when={payload()}
        fallback={
          <Show when={status() !== 'error'}>
            <p class="health-today__hint">正在读取今日健康数据…</p>
          </Show>
        }
      >
        {(current) => (
          <>
            <p class="health-today__meta">
              {current().data.date ?? '—'}
              <span aria-hidden="true"> · </span>
              {sourceLabel()}
            </p>

            <div class="health-today__board">
              <div class="health-today__rings">
                <For each={rings()}>
                  {(ring) => (
                    <div class="health-ring">
                      <div class="health-ring__ring">
                        <svg viewBox="0 0 64 64" aria-hidden="true">
                          <circle class="health-ring__track" cx="32" cy="32" r={RING_RADIUS} />
                          <circle
                            class="health-ring__progress"
                            cx="32"
                            cy="32"
                            r={RING_RADIUS}
                            stroke-dasharray={RING_CIRCUMFERENCE.toFixed(2)}
                            stroke-dashoffset={(RING_CIRCUMFERENCE * (1 - ring.percent / 100)).toFixed(2)}
                          />
                        </svg>
                        <strong class="health-ring__value">{ring.percent}%</strong>
                      </div>
                      <span class="health-ring__label">{ring.label}</span>
                      <p class="health-ring__detail">{ring.detail}</p>
                    </div>
                  )}
                </For>
              </div>

              <dl class="health-vitals">
                <For each={vitals()}>
                  {(vital) => (
                    <div class="health-vital">
                      <dt>{vital.label}</dt>
                      <dd>
                        <strong>{vital.value}</strong>
                        <Show when={vital.unit}>
                          <span class="health-vital__unit">{vital.unit}</span>
                        </Show>
                        <Show when={vital.detail}>
                          <small class="health-vital__detail">{vital.detail}</small>
                        </Show>
                      </dd>
                    </div>
                  )}
                </For>
              </dl>
            </div>

            <div class="health-today__foot">
              <span>活动距离 {distanceText()}</span>
              <span>
                更新于 {updatedText()} · {refreshLabel()}
              </span>
            </div>
          </>
        )}
      </Show>

      <Show when={status() === 'error' && !payload()}>
        <p class="health-today__hint health-today__hint--error">
          暂时无法获取健康数据。
          <button type="button" class="health-today__retry" onClick={() => void load()}>
            重试
          </button>
        </p>
      </Show>
    </section>
  )
}
