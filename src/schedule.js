export const dayLength = 24 * 60
export const hourHeight = 76
export const pixelsPerMinute = hourHeight / 60

const pad = number => String(number).padStart(2, '0')

export function dateKey(date) {
  return [String(date.getFullYear()).padStart(4, '0'), pad(date.getMonth() + 1), pad(date.getDate())].join('-')
}

export function changeDay(key, amount) {
  const date = new Date(key + 'T12:00')
  date.setDate(date.getDate() + amount)
  return dateKey(date)
}

export function changeMonth(key, amount) {
  const date = new Date(key + 'T12:00')
  const day = date.getDate()
  date.setMonth(date.getMonth() + amount + 1, 0)
  date.setDate(Math.min(day, date.getDate()))
  return dateKey(date)
}

export function time(minutes) {
  return pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60)
}

export function toMinutes(value) {
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

export function slot(offset) {
  const rounded = Math.round(offset / pixelsPerMinute / 15) * 15
  return Math.max(0, Math.min(rounded, dayLength))
}

export function selection(anchor, current) {
  if (anchor !== current) return { start: Math.min(anchor, current), end: Math.max(anchor, current) }
  const start = Math.min(anchor, dayLength - 15)
  return { start, end: Math.min(start + 60, dayLength) }
}

// Each connected group shares its peak column count. Abutting events reuse a lane.
export function layoutPlans(plans) {
  const sorted = [...plans].sort((a, b) => a.start - b.start || b.end - a.end)
  const blocks = []
  let group = []
  let ends = []
  let groupEnd = 0

  function finishGroup() {
    for (const block of group) blocks.push({ ...block, columns: ends.length })
    group = []
    ends = []
  }

  for (const plan of sorted) {
    if (plan.start >= groupEnd) finishGroup()
    let column = ends.findIndex(end => end <= plan.start)
    if (column === -1) column = ends.length
    ends[column] = plan.end
    groupEnd = Math.max(groupEnd, plan.end)
    group.push({ plan, column })
  }
  finishGroup()
  return blocks
}
