const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000
const SECRET_KEY_PATTERN = /pass|pwd|secret|token|key/i
const SECRET_MASK = '******'

interface PriceInfo {
  currency?: string
  price?: string
  quantity?: string
  unit?: string
}

// 搜索接口用 <em> 标签高亮关键词, 终端展示时去掉
export function stripHtml(text: string): string {
  return text.replaceAll(/<[^>]*>/g, '')
}

export function truncate(text: string, maxLength: number): string {
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text
}

// priceInfo 是 JSON 字符串, 例如 {"price":"0.01","quantity":"500","unit":"次","currency":"CNY"}
export function formatPriceInfo(priceInfoJson?: string): string {
  if (!priceInfoJson) return '-'
  try {
    const {currency = 'CNY', price, quantity, unit = ''} = JSON.parse(priceInfoJson) as PriceInfo
    return `${price} ${currency}/${quantity ?? ''}${unit}`
  } catch {
    return priceInfoJson
  }
}

export function formatTime(timestamp?: number): string {
  if (!timestamp) return '-'
  return new Date(timestamp).toLocaleString('zh-CN', {hour12: false})
}

export function formatRemainingDays(endTimestamp?: number): string {
  if (!endTimestamp) return '-'
  const remainingMilliseconds = endTimestamp - Date.now()
  if (remainingMilliseconds <= 0) return '已到期'
  // 先做毫秒差, 再换算成天并向下取整
  return `${Math.floor(remainingMilliseconds / MILLISECONDS_PER_DAY)} 天`
}

// 实例信息里的 hostJson / appJson 带有账号密码, 默认按字段名脱敏
export function formatSensitiveJson(jsonText: string, isSecretVisible: boolean): string {
  if (isSecretVisible) return jsonText
  try {
    return JSON.stringify(JSON.parse(jsonText), (key, value) => (value && SECRET_KEY_PATTERN.test(key) ? SECRET_MASK : value))
  } catch {
    return `${SECRET_MASK} (无法解析, 使用 --show-secret 查看原文)`
  }
}
