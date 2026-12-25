// 本地存储：localStorage 单键存全部待办；序列化/反序列化纯函数可测。
import { toMinutes } from './time.js'

export const STORAGE_KEY = 'timeline-todo:v1'

const REMIND = [null, 0, 5, 15]

export function normalizeItem(raw) {
  if (!raw || typeof raw.title !== 'string' || !raw.title.trim()) return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw.date ?? '')) return null
  const start = toMinutes(raw.start) !== null ? raw.start : null
  const end = start && toMinutes(raw.end) !== null ? raw.end : ''
  return {
    id: typeof raw.id === 'string' || typeof raw.id === 'number' ? String(raw.id) : crypto.randomUUID(),
    date: raw.date,
    start,
    end,
    title: raw.title.trim(),
    note: typeof raw.note === 'string' ? raw.note : '',
    done: raw.done === true,
    remind: REMIND.includes(raw.remind) ? raw.remind : null,
  }
}

export const serialize = (items) =>
  JSON.stringify({ app: 'timeline-todo', version: 1, items }, null, 2)

export function deserialize(text) {
  const data = JSON.parse(text)
  const list = Array.isArray(data) ? data : data?.items
  if (!Array.isArray(list)) throw new Error('不是时间线待办的备份文件')
  return list.map(normalizeItem).filter(Boolean)
}

export function loadItems(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(STORAGE_KEY)
    return raw === null || raw === undefined ? null : deserialize(raw)
  } catch {
    return null
  }
}

export function saveItems(items, storage = globalThis.localStorage) {
  try {
    storage?.setItem(STORAGE_KEY, serialize(items))
  } catch {
    // 存储满/隐私模式时静默失败，内存状态仍可用
  }
}
