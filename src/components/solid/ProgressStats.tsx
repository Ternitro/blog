import { createSignal, onCleanup, onMount } from 'solid-js'

interface Stats {
  dayOfYear: number
  year: number
  today: number
  yearRaw: number
  todayRaw: number
}

/** 站点时区偏移：Asia/Shanghai（UTC+8，无夏令时） */
const SITE_UTC_OFFSET_MS = 8 * 60 * 60 * 1000
const DAY_MS = 86_400_000

function getStats(): Stats {
  // 统一按北京时间的墙上时间计算：构建机（常见为 UTC）与访客浏览器时区不同也不会算错
  const siteNow = new Date(Date.now() + SITE_UTC_OFFSET_MS)
  const year = siteNow.getUTCFullYear()
  const month = siteNow.getUTCMonth()
  const date = siteNow.getUTCDate()
  const yearStart = Date.UTC(year, 0, 1)
  const nextYear = Date.UTC(year + 1, 0, 1)
  const dayStart = Date.UTC(year, month, date)
  const nowMs = siteNow.getTime()
  const yearRaw = ((nowMs - yearStart) / (nextYear - yearStart)) * 100
  const todayRaw = ((nowMs - dayStart) / DAY_MS) * 100
  return {
    dayOfYear: Math.floor((dayStart - yearStart) / DAY_MS) + 1,
    year: Math.round(yearRaw),
    today: Math.round(todayRaw),
    yearRaw,
    todayRaw,
  }
}

const clamp = (value: number) => Math.max(0, Math.min(100, value))

export default function ProgressStats() {
  const [stats, setStats] = createSignal<Stats>(getStats())

  onMount(() => {
    const timer = window.setInterval(() => setStats(getStats()), 30_000)
    onCleanup(() => window.clearInterval(timer))
  })

  return (
    <div class="progress-stats" role="group" aria-label="时间进度">
      <div class="progress-stat progress-stat--day">
        <div>
          <strong>{stats().dayOfYear}</strong>
          <span>今年第几天</span>
        </div>
        <span class="progress-stat__bar" style={{ '--progress': `${clamp(stats().yearRaw).toFixed(1)}%` }} />
      </div>
      <div class="progress-stat">
        <div>
          <strong>{stats().year}%</strong>
          <span>年度</span>
        </div>
        <span class="progress-stat__bar" style={{ '--progress': `${clamp(stats().yearRaw).toFixed(1)}%` }} />
      </div>
      <div class="progress-stat">
        <div>
          <strong>{stats().today}%</strong>
          <span>今日</span>
        </div>
        <span class="progress-stat__bar" style={{ '--progress': `${clamp(stats().todayRaw).toFixed(1)}%` }} />
      </div>
    </div>
  )
}
