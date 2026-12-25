import { SERVER_STATUS } from '~/config'
import { isSuccess, pickJsonValue, readNumber, readString, type JsonFieldPath, type SuccessRule } from './json-fields'

export interface ServerDisk {
  device: string
  total_bytes: number
  used_bytes: number
}

export interface ServerOverview {
  hostname: string
  os: string
  os_version: string
  architecture: string
  uptime_seconds: number
  cpu: {
    percent: number
    logical_cores: number
  }
  load_average: {
    one_minute: number
    five_minutes: number
    fifteen_minutes: number
  }
  memory: {
    total_bytes: number
    used_bytes: number
    percent: number
    swap?: {
      percent: number
    }
  }
  disks: ServerDisk[]
  timestamp: string
}

/** `SERVER_STATUS.fields` 的类型：语义字段 → 自己 API 响应里的字段路径 */
export interface ServerStatusFields {
  /** 成功条件；任一命中即有效，[] 表示不校验 */
  success: readonly SuccessRule[]
  /** 业务数据所在路径；'' 表示整个响应就是数据 */
  data: JsonFieldPath
  hostname: JsonFieldPath
  os: JsonFieldPath
  osVersion: JsonFieldPath
  architecture: JsonFieldPath
  uptimeSeconds: JsonFieldPath
  cpuPercent: JsonFieldPath
  cpuLogicalCores: JsonFieldPath
  loadOneMinute: JsonFieldPath
  loadFiveMinutes: JsonFieldPath
  loadFifteenMinutes: JsonFieldPath
  memoryPercent: JsonFieldPath
  memoryUsedBytes: JsonFieldPath
  memoryTotalBytes: JsonFieldPath
  swapPercent: JsonFieldPath
  /** 磁盘数组路径 */
  disks: JsonFieldPath
  /** 以下三个相对于单个磁盘对象 */
  diskDevice: JsonFieldPath
  diskTotalBytes: JsonFieldPath
  diskUsedBytes: JsonFieldPath
  timestamp: JsonFieldPath
}

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null

/** 按 SERVER_STATUS.fields 的映射把任意 API 响应归一化成 ServerOverview；解析失败返回 null */
export function parseServerOverview(json: unknown): ServerOverview | null {
  const fields = SERVER_STATUS.fields
  if (!isSuccess(json, fields.success)) return null
  const root = asRecord(pickJsonValue(json, fields.data))
  if (!root) return null

  const usedBytes = readNumber(root, fields.memoryUsedBytes) ?? 0
  const totalBytes = readNumber(root, fields.memoryTotalBytes) ?? 0
  const memoryPercent = readNumber(root, fields.memoryPercent) ?? (totalBytes > 0 ? (usedBytes / totalBytes) * 100 : 0)
  const swapPercent = readNumber(root, fields.swapPercent)

  const disks: ServerDisk[] = []
  const rawDisks = pickJsonValue(root, fields.disks)
  if (Array.isArray(rawDisks)) {
    rawDisks.forEach((item, index) => {
      const disk = asRecord(item)
      if (!disk) return
      disks.push({
        device: readString(disk, fields.diskDevice) ?? `disk-${index + 1}`,
        total_bytes: readNumber(disk, fields.diskTotalBytes) ?? 0,
        used_bytes: readNumber(disk, fields.diskUsedBytes) ?? 0,
      })
    })
  }

  return {
    hostname: readString(root, fields.hostname) ?? '',
    os: readString(root, fields.os) ?? '',
    os_version: readString(root, fields.osVersion) ?? '',
    architecture: readString(root, fields.architecture) ?? '',
    uptime_seconds: readNumber(root, fields.uptimeSeconds) ?? 0,
    cpu: {
      percent: readNumber(root, fields.cpuPercent) ?? 0,
      logical_cores: readNumber(root, fields.cpuLogicalCores) ?? 0,
    },
    load_average: {
      one_minute: readNumber(root, fields.loadOneMinute) ?? 0,
      five_minutes: readNumber(root, fields.loadFiveMinutes) ?? 0,
      fifteen_minutes: readNumber(root, fields.loadFifteenMinutes) ?? 0,
    },
    memory: {
      total_bytes: totalBytes,
      used_bytes: usedBytes,
      percent: memoryPercent,
      ...(swapPercent != null ? { swap: { percent: swapPercent } } : {}),
    },
    disks,
    timestamp: readString(root, fields.timestamp) ?? '',
  }
}
