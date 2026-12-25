import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseQuickAdd } from './parse.js'

test('冒号时间', () => {
  assert.deepEqual(parseQuickAdd('15:00 交作业'), { time: '15:00', title: '交作业' })
  assert.deepEqual(parseQuickAdd('9：05晨跑'), { time: '09:05', title: '晨跑' })
})

test('点钟形式', () => {
  assert.deepEqual(parseQuickAdd('15点交作业'), { time: '15:00', title: '交作业' })
  assert.deepEqual(parseQuickAdd('下午3点 交作业'), { time: '15:00', title: '交作业' })
  assert.deepEqual(parseQuickAdd('上午9点半 开会'), { time: '09:30', title: '开会' })
  assert.deepEqual(parseQuickAdd('晚上8点15 复习'), { time: '20:15', title: '复习' })
})

test('无时间进未定', () => {
  assert.deepEqual(parseQuickAdd('买牛奶'), { time: null, title: '买牛奶' })
  assert.deepEqual(parseQuickAdd('  '), { time: null, title: '' })
  assert.deepEqual(parseQuickAdd('25:00 买菜'), { time: null, title: '25:00 买菜' })
})
