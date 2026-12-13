export function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '0001-01-01') return false
  const day = new Date(value)
  return Number.isFinite(day.getTime()) && day.toISOString().startsWith(value)
}

const holidays = [
  { id: 'valentine', name: 'Valentine’s Day', date: '0001-02-14' },
  { id: 'new-year', name: 'New Year’s Day', date: '0001-01-01' },
  { id: 'new-year-eve', name: 'New Year’s Eve', date: '0001-12-31' },
]

export function calendarItems(data) {
  const { anniversary, birthdays = [] } = data.specialDates ?? {}
  const annual = holidays.map(item => ({ ...item, kind: 'holiday' }))
  if (anniversary) annual.push({ id: 'anniversary', date: anniversary, name: 'Our anniversary', kind: 'special' })
  for (const { username, date } of birthdays) {
    annual.push({
      id: 'birthday-' + username, date, kind: 'special',
      name: username ? username + '’s birthday' : 'Partner’s birthday',
    })
  }
  return [
    ...annual.map(item => ({ ...item, yearly: true })),
    ...(data.events ?? []).map(item => ({ ...item, kind: 'event' })),
    ...data.plans.map(item => ({ ...item, kind: 'plan' })),
  ]
}

export function occurrence(item, year) {
  if (!item.yearly) return item.date.startsWith(year + '-') ? item.date : null
  if (year < item.date.slice(0, 4)) return null
  const date = year + item.date.slice(4)
  // Celebrate leap-day anniversaries on the last day of February every year.
  return date.endsWith('-02-29') && !isDate(date) ? year + '-02-28' : date
}

export function mergeSpecialDates(left, right) {
  const own = user => user.data.specialDates?.birthdays.find(entry => entry.username === user.username)?.date
  const other = user => user.data.specialDates?.birthdays.find(entry => !entry.username)?.date
  return {
    anniversary: left.data.specialDates?.anniversary || right.data.specialDates?.anniversary || '',
    birthdays: [
      { username: left.username, date: own(left) || other(right) },
      { username: right.username, date: own(right) || other(left) },
    ].filter(entry => entry.date),
  }
}
