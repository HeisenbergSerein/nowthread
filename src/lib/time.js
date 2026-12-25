// 时间纯函数：分钟数与 HH:MM 互转、拖动吸附。
export const pad = (n) => String(n).padStart(2, '0')

export function toMinutes(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm ?? '')
  if (!m) return null
  const v = +m[1] * 60 + +m[2]
  return +m[1] < 24 && +m[2] < 60 ? v : null
}

export const fmtMinutes = (v) => `${pad(Math.floor(v / 60))}:${pad(v % 60)}`

// 拖动改时间：纵向位移 1px = 1 分钟，吸附到 15 分钟刻度，钳制在当天内。
export function dragStartTime(startHHMM, dyPx) {
  const base = toMinutes(startHHMM)
  if (base === null) return startHHMM
  const snapped = Math.round((base + dyPx) / 15) * 15
  return fmtMinutes(Math.min(23 * 60 + 45, Math.max(0, snapped)))
}
