// 快速添加解析：一句话拆出时间与标题。无时间返回 time: null（进「未定」区）。
const pad = (n) => String(n).padStart(2, '0')

export function parseQuickAdd(text) {
  const raw = String(text ?? '').trim()
  if (!raw) return { time: null, title: '' }

  // 15:00 交作业 / 15：00交作业
  let m = raw.match(/^(\d{1,2})[:：](\d{2})\s*(.*)$/)
  if (m && +m[1] < 24 && +m[2] < 60) return { time: `${pad(+m[1])}:${m[2]}`, title: m[3].trim() }

  // 下午3点 交作业 / 上午9点半 开会 / 15点交作业 / 晚上8点15 复习
  m = raw.match(/^(上午|下午|晚上|中午)?\s*(\d{1,2})点(半|(\d{1,2})分?)?\s*(.*)$/)
  if (m) {
    let hour = +m[2]
    const minute = m[3] === '半' ? 30 : +(m[4] ?? 0)
    if ((m[1] === '下午' || m[1] === '晚上') && hour < 12) hour += 12
    if (m[1] === '中午' && hour < 12) hour += 12
    if (m[1] === '上午' && hour === 12) hour = 0
    if (hour < 24 && minute < 60) return { time: `${pad(hour)}:${pad(minute)}`, title: m[5].trim() }
    return { time: null, title: raw }
  }

  return { time: null, title: raw }
}
