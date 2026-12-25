// 提醒适配层：原生壳走 Capacitor LocalNotifications（系统闹钟，零常驻）；
// Web 端由 App 内定时器 + Notification API 触发（页面关闭后不可靠，如实标注）。
import { upcomingReminders } from './reminders.js'

async function nativePlugin() {
  try {
    const { Capacitor } = await import('@capacitor/core')
    if (!Capacitor.isNativePlatform()) return null
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    return LocalNotifications
  } catch {
    return null
  }
}

const numericId = (id) => {
  let h = 0
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) % 2147483647
  return h || 1
}

// 同步全部未来提醒到系统；返回 'native' | 'web' 表示实际通道。
export async function syncReminders(items) {
  const plugin = await nativePlugin()
  if (!plugin) return 'web'
  const upcoming = upcomingReminders(items)
  const pending = await plugin.getPending()
  if (pending.notifications.length) {
    await plugin.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) })
  }
  if (upcoming.length) {
    await plugin.schedule({
      notifications: upcoming.map(({ item, at }) => ({
        id: numericId(item.id),
        title: '时间线待办',
        body: `${item.start} ${item.title}`,
        schedule: { at: new Date(at), allowWhileIdle: true },
      })),
    })
  }
  return 'native'
}

export async function requestNotifyPermission() {
  const plugin = await nativePlugin()
  if (plugin) {
    const r = await plugin.requestPermissions()
    return r.display === 'granted'
  }
  if (!('Notification' in globalThis)) return false
  if (Notification.permission === 'granted') return true
  return (await Notification.requestPermission()) === 'granted'
}

export function notifyWeb(item) {
  if ('Notification' in globalThis && Notification.permission === 'granted') {
    new Notification('时间线待办', { body: `${item.start} ${item.title}` })
  }
}
