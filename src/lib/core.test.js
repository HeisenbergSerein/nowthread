import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dragStartTime, fmtMinutes, toMinutes } from './time.js'
import { addDays, dateKey, formatHeader } from './dates.js'
import { deserialize, loadItems, saveItems, serialize } from './storage.js'
import { reminderAt, upcomingReminders } from './reminders.js'

test('时间互转与非法值', () => {
  assert.equal(toMinutes('15:30'), 930)
  assert.equal(toMinutes('24:00'), null)
  assert.equal(toMinutes(null), null)
  assert.equal(fmtMinutes(930), '15:30')
})

test('拖动吸附15分钟并钳制', () => {
  assert.equal(dragStartTime('15:00', 40), '15:45')
  assert.equal(dragStartTime('15:00', 37), '15:30')
  assert.equal(dragStartTime('15:00', -70), '13:45')
  assert.equal(dragStartTime('00:15', -600), '00:00')
  assert.equal(dragStartTime('23:30', 600), '23:45')
})

test('日期键与跨月跨年', () => {
  assert.equal(dateKey(new Date(2026, 11, 22)), '2026-12-22')
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(addDays('2026-03-01', -1), '2026-02-28')
  assert.deepEqual(formatHeader('2026-12-22'), { title: '12月22日', week: '星期二' })
})

const item = {
  id: 'a', date: '2026-12-22', start: '15:00', end: '', title: '交作业',
  note: '', done: false, remind: 15,
}

test('存储序列化往返与脏数据过滤', () => {
  const back = deserialize(serialize([item, { title: '', date: 'x' }, null]))
  assert.deepEqual(back, [item])
  assert.throws(() => deserialize('{"nope":1}'))
  const store = new Map()
  const fake = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
  assert.equal(loadItems(fake), null)
  saveItems([item], fake)
  assert.deepEqual(loadItems(fake), [item])
  saveItems([], fake)
  assert.deepEqual(loadItems(fake), [])
})

test('提醒时间计算', () => {
  assert.equal(reminderAt(item), new Date(2026, 11, 22, 14, 45).getTime())
  assert.equal(reminderAt({ ...item, remind: null }), null)
  assert.equal(reminderAt({ ...item, start: null }), null)
  const now = new Date(2026, 11, 22, 14, 0).getTime()
  assert.equal(upcomingReminders([item, { ...item, id: 'b', done: true }], now).length, 1)
  assert.equal(upcomingReminders([item], new Date(2026, 11, 22, 15, 0).getTime()).length, 0)
})
