import { Temporal } from '@js-temporal/polyfill'
import { calendarItems, occurrence } from '../src/calendar.js'
import { time } from '../src/schedule.js'

export const day = 86_400_000

export const messages = [
  'I miss you. Can I have a hug when I see you?',
  'I just caught myself smiling about you. Miss you!',
  'I wish you were sitting next to me right now.',
  'I miss the sound of your laugh.',
  'I’d love five more minutes of our last date.',
  'I miss you. Let’s find a little time for us soon.',
  'I keep thinking about the next time I get to hold your hand.',
  'I wish I could steal a kiss right now.',
  'I miss doing absolutely nothing with you.',
  'I saw something funny and wanted to turn around and tell you.',
  'I could really use one of your hugs today.',
  'My favorite part of the day is still seeing you.',
  'I miss you a little extra today.',
  'I wish we were taking a long walk together.',
  'Saving a big hug for you. I miss you!',
  'I miss hearing you tell me about your day.',
  'You’ve been on my mind all morning, afternoon and evening.',
  'I’d trade this view for the one across the table from you.',
  'I miss your sleepy smile.',
  'Counting down to our next hello. I miss you.',
]

export function reminders(data, timeZone, now) {
  const local = Temporal.Instant.fromEpochMilliseconds(now).toZonedDateTimeISO(timeZone)
  const today = local.toPlainDate()
  const due = []
  // A 24-hour window can cross two local midnights during a spring clock change.
  const days = [today, today.add({ days: 1 }), today.add({ days: 2 })]
  for (const item of calendarItems(data)) {
    if (item.done) continue
    for (const date of days) {
      const key = date.toString()
      if (occurrence(item, key.slice(0, 4)) !== key) continue
      const plan = item.kind === 'plan'
      const starts = date.toZonedDateTime({ timeZone, plainTime: plan ? time(item.start) : '00:00' }).epochMilliseconds
      if (starts <= now || starts > now + day) continue
      due.push({
        key: [item.kind, item.id, key, item.start].join('/'),
        title: plan ? 'Upcoming plan' : 'Coming up on your calendar',
        body: item.name + ' · ' + key + (plan ? ' at ' + time(item.start) : ''),
        expires: starts,
      })
    }
  }
  return due
}
