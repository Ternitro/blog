import { HEALTH_DATA } from '~/config'
import {
  isSuccess,
  pickJsonValue,
  readBoolean,
  readNumber,
  readString,
  type JsonFieldPath,
  type SuccessRule,
} from './json-fields'

/** 归一化后的今日健康数据；字段缺省时为 null，由组件显示占位符 */
export interface HealthTodayData {
  date: string
  activity: {
    steps: number | null
    distance_m: number | null
    active_kcal: number | null
    active_minutes: number | null
    goals: {
      steps: number | null
      active_kcal: number | null
      active_minutes: number | null
    }
  }
  heart: {
    latest_bpm: number | null
    min_bpm: number | null
    max_bpm: number | null
    resting_bpm: number | null
  }
  sleep: {
    minutes: number | null
    score: number | null
  }
  spo2: {
    latest: number | null
    min: number | null
    avg: number | null
  }
  stress: {
    latest: number | null
    avg: number | null
    level: string | null
  }
}

export interface HealthMeta {
  source: string
  stale: boolean
  last_synced_at: string
}

export interface HealthPayload {
  data: HealthTodayData
  meta: HealthMeta
}

/** `HEALTH_DATA.fields` 的类型：语义字段 → 自己 API 响应里的字段路径 */
export interface HealthFields {
  /** 成功条件；任一命中即有效，[] 表示不校验 */
  success: readonly SuccessRule[]
  /** 业务数据所在路径；'' 表示整个响应就是数据 */
  data: JsonFieldPath
  /** 元信息所在路径；'' 表示 meta 字段直接在响应根上查找 */
  meta: JsonFieldPath
  /** 以下三个相对于 meta */
  source: JsonFieldPath
  stale: JsonFieldPath
  lastSyncedAt: JsonFieldPath
  /** 以下路径相对于 data */
  date: JsonFieldPath
  steps: JsonFieldPath
  distanceMeters: JsonFieldPath
  activeKcal: JsonFieldPath
  activeMinutes: JsonFieldPath
  goalSteps: JsonFieldPath
  goalActiveKcal: JsonFieldPath
  goalActiveMinutes: JsonFieldPath
  heartLatestBpm: JsonFieldPath
  heartMinBpm: JsonFieldPath
  heartMaxBpm: JsonFieldPath
  heartRestingBpm: JsonFieldPath
  /** 睡眠总时长（分钟）；大于 1440 时视为秒并换算 */
  sleepMinutes: JsonFieldPath
  /** 睡眠总时长（秒）；仅当 sleepMinutes 取不到时使用 */
  sleepSeconds: JsonFieldPath
  sleepScore: JsonFieldPath
  spo2Latest: JsonFieldPath
  spo2Min: JsonFieldPath
  spo2Avg: JsonFieldPath
  stressLatest: JsonFieldPath
  stressAvg: JsonFieldPath
  stressLevel: JsonFieldPath
}

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null

/** 按 HEALTH_DATA.fields 的映射把任意 API 响应归一化成 HealthPayload；解析失败返回 null */
export function parseHealthPayload(json: unknown): HealthPayload | null {
  const fields = HEALTH_DATA.fields
  if (!isSuccess(json, fields.success)) return null
  const root = asRecord(pickJsonValue(json, fields.data))
  if (!root) return null
  const metaRoot = asRecord(pickJsonValue(json, fields.meta)) ?? {}

  let sleepMinutes = readNumber(root, fields.sleepMinutes)
  if (sleepMinutes != null && sleepMinutes > 24 * 60) sleepMinutes /= 60
  if (sleepMinutes == null) {
    const sleepSeconds = readNumber(root, fields.sleepSeconds)
    if (sleepSeconds != null) sleepMinutes = sleepSeconds / 60
  }

  return {
    data: {
      date: readString(root, fields.date) ?? '',
      activity: {
        steps: readNumber(root, fields.steps),
        distance_m: readNumber(root, fields.distanceMeters),
        active_kcal: readNumber(root, fields.activeKcal),
        active_minutes: readNumber(root, fields.activeMinutes),
        goals: {
          steps: readNumber(root, fields.goalSteps),
          active_kcal: readNumber(root, fields.goalActiveKcal),
          active_minutes: readNumber(root, fields.goalActiveMinutes),
        },
      },
      heart: {
        latest_bpm: readNumber(root, fields.heartLatestBpm),
        min_bpm: readNumber(root, fields.heartMinBpm),
        max_bpm: readNumber(root, fields.heartMaxBpm),
        resting_bpm: readNumber(root, fields.heartRestingBpm),
      },
      sleep: {
        minutes: sleepMinutes,
        score: readNumber(root, fields.sleepScore),
      },
      spo2: {
        latest: readNumber(root, fields.spo2Latest),
        min: readNumber(root, fields.spo2Min),
        avg: readNumber(root, fields.spo2Avg),
      },
      stress: {
        latest: readNumber(root, fields.stressLatest),
        avg: readNumber(root, fields.stressAvg),
        level: readString(root, fields.stressLevel),
      },
    },
    meta: {
      source: readString(metaRoot, fields.source) ?? '',
      stale: readBoolean(metaRoot, fields.stale) ?? false,
      last_synced_at: readString(metaRoot, fields.lastSyncedAt) ?? '',
    },
  }
}
