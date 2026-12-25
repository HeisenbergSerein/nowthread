// 提醒时间计算纯函数。
import { toMinutes } from './time.js'

// 返回提醒触发时刻的毫秒时间戳；不提醒/未定时间返回 null。
export function reminderAt(item) {
  if (!item || item.remind === null || item.remind === undefined) return null
  const mins = toMinutes(item.start)
  if (mins === null) return null
  const [y, m, d] = item.date.split('-').map(Number)
  return new Date(y, m - 1, d, 0, mins - item.remind).getTime()
}

// 未来待提醒列表（未完成、触发时刻在 now 之后），按触发时刻升序。
export function upcomingReminders(items, now = Date.now()) {
  return items
    .filter((it) => !it.done)
    .map((it) => ({ item: it, at: reminderAt(it) }))
    .filter((r) => r.at !== null && r.at > now)
    .sort((a, b) => a.at - b.at)
}
