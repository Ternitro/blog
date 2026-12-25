/**
 * 可配置 JSON 字段解析的公共工具。
 * 字段路径支持嵌套与数组下标：'cpu.percent'、'disks[0].used_bytes'、'disks.0.device'；
 * 路径写成数组时按顺序尝试，取第一个非 null / undefined / '' 的值。
 */

/** 单个字段路径，或一组候选路径 */
export type JsonFieldPath = string | readonly string[]

/** 成功条件：path 处的值严格等于 equals 时视为请求成功 */
export interface SuccessRule {
  path: JsonFieldPath
  equals: unknown
}

/** 把路径拆成 ['a', 'b', 0, 'c'] 形式的片段；空字符串得到空数组（表示整个对象） */
function toSegments(path: string): string[] {
  const segments: string[] = []
  for (const part of path.split('.')) {
    // 支持 list[0][1] 与 list[0] 两种写法
    for (const match of part.matchAll(/([^[\]]+)|\[(\d+)\]/g)) {
      if (match[1] != null) segments.push(match[1])
      else if (match[2] != null) segments.push(match[2])
    }
  }
  return segments
}

/** 按路径读值；中间任何一层不存在都返回 undefined */
export function readJsonPath(source: unknown, path: string): unknown {
  let current: unknown = source
  for (const segment of toSegments(path)) {
    if (current == null || typeof current !== 'object') return undefined
    current = (current as Record<string, unknown>)[segment]
  }
  return current
}

/** 读路径值；路径数组时返回第一个有值的 */
export function pickJsonValue(source: unknown, path: JsonFieldPath): unknown {
  if (typeof path === 'string') return readJsonPath(source, path)
  for (const item of path) {
    const value = readJsonPath(source, item)
    if (value !== undefined && value !== null && value !== '') return value
  }
  return undefined
}

/** 读数字：兼容数字与纯数字字符串（如 "42.5"）；取不到返回 null */
export function readNumber(source: unknown, path: JsonFieldPath): number | null {
  const value = pickJsonValue(source, path)
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

/** 读字符串：数字会转成字符串；取不到返回 null */
export function readString(source: unknown, path: JsonFieldPath): string | null {
  const value = pickJsonValue(source, path)
  if (typeof value === 'string') return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return null
}

/** 读布尔：兼容 true/false、1/0、'true'/'false'；取不到返回 null */
export function readBoolean(source: unknown, path: JsonFieldPath): boolean | null {
  const value = pickJsonValue(source, path)
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase()
    if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true
    if (normalized === 'false' || normalized === '0' || normalized === 'no') return false
  }
  return null
}

/** 判断响应是否成功：规则为空不校验；任一规则命中即成功 */
export function isSuccess(json: unknown, rules: readonly SuccessRule[]): boolean {
  if (rules.length === 0) return true
  return rules.some((rule) => pickJsonValue(json, rule.path) === rule.equals)
}
