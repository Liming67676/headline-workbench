const DAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const DAY_SHORT = ['日', '一', '二', '三', '四', '五', '六']

export function pad(value: number) {
  return String(value).padStart(2, '0')
}

export function toYmd(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function fromYmd(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day, 12, 0, 0, 0)
}

export function addDays(date: Date, amount: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + amount)
  return next
}

export function startOfWeek(date: Date) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12)
  const day = next.getDay()
  next.setDate(next.getDate() - (day === 0 ? 6 : day - 1))
  return next
}

export function endOfWeek(date: Date) {
  return addDays(startOfWeek(date), 6)
}

export function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1, 12)
}

export function endOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 12)
}

export function diffDays(from: string | Date, to: string | Date) {
  const a = typeof from === 'string' ? fromYmd(from) : from
  const b = typeof to === 'string' ? fromYmd(to) : to
  return Math.round((b.getTime() - a.getTime()) / 86400000)
}

export function isSameDay(a: Date, b: Date) {
  return toYmd(a) === toYmd(b)
}

export function formatMD(date: Date | string, withWeekday = false) {
  const value = typeof date === 'string' ? fromYmd(date) : date
  const base = `${value.getMonth() + 1}月${value.getDate()}日`
  return withWeekday ? `${base} ${DAY_NAMES[value.getDay()]}` : base
}

export function formatYMD(date: Date | string) {
  const value = typeof date === 'string' ? fromYmd(date) : date
  return `${value.getFullYear()}年${value.getMonth() + 1}月${value.getDate()}日`
}

export function weekdayName(date: Date) {
  return DAY_NAMES[date.getDay()]
}

export function weekdayShort(date: Date) {
  return DAY_SHORT[date.getDay()]
}

export function weekRangeLabel(monday: Date) {
  const sunday = addDays(monday, 6)
  if (monday.getMonth() === sunday.getMonth()) {
    return `${monday.getFullYear()}年${monday.getMonth() + 1}月${monday.getDate()}日 — ${sunday.getDate()}日`
  }
  return `${monday.getMonth() + 1}月${monday.getDate()}日 — ${sunday.getMonth() + 1}月${sunday.getDate()}日`
}

export function getWeekNumber(date: Date) {
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNumber = target.getUTCDay() || 7
  target.setUTCDate(target.getUTCDate() + 4 - dayNumber)
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1))
  return Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
}

export function relativeDayLabel(date: string, today: Date) {
  if (!date) return '时间待定'
  const days = diffDays(today, date)
  if (!Number.isFinite(days)) return '时间待定'
  if (days === 0) return '今天'
  if (days === 1) return '明天'
  if (days === 2) return '后天'
  if (days > 2) return `${days} 天后`
  if (days === -1) return '昨天'
  return `${Math.abs(days)} 天前`
}

export function formatTimeAgo(value: string, today: Date) {
  const days = diffDays(value, today)
  if (days <= 0) return '今天'
  if (days === 1) return '昨天'
  if (days < 7) return `${days} 天前`
  return formatMD(value)
}

export function greetingForHour(hour: number) {
  if (hour < 6) return '夜深了'
  if (hour < 11) return '早上好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}
