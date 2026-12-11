import { addDays } from './prescription'
import type { Medicine } from './logic'

/**
 * Phone alarms: a calendar file (iCalendar, .ics) with one daily event and alarm for each dose time of each
 * current medicine. The phone's own calendar rings them, even when BiLuna is closed or there is no internet.
 * A course with an end date stops on its last day. Bangladesh has no daylight saving, so times are written in UTC.
 */

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

/** Lines longer than 75 bytes are folded, as the calendar format requires (never splitting a character). */
function fold(line: string): string {
  const enc = new TextEncoder()
  if (enc.encode(line).length <= 75) return line
  const out: string[] = []
  let cur = ''
  for (const ch of line) {
    const limit = out.length ? 74 : 75
    if (enc.encode(cur + ch).length > limit) {
      out.push(cur)
      cur = ch
    } else cur += ch
  }
  out.push(cur)
  return out.join('\r\n ')
}

/** A Dhaka date and HH:MM time as a UTC calendar time, e.g. 2026-12-11 08:00 → 20261211T020000Z. */
function utc(day: string, hm: string): string {
  const d = new Date(`${day}T${hm}:00+06:00`)
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

export type CalendarText = { title: (name: string) => string; note: string }

export function medicineCalendar(medicines: Medicine[], today: string, nowUtc: Date, text: CalendarText): string {
  const stamp = nowUtc.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BiLuna//Medicine reminders//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:BiLuna medicines']
  for (const m of medicines) {
    if (m.stoppedOn !== null && m.stoppedOn <= today) continue
    const first = m.startedOn > today ? m.startedOn : today
    const name = [m.name, m.strength].filter(Boolean).join(' ')
    const desc = [m.instructions, text.note].filter(Boolean).join('\n')
    for (const slot of m.times) {
      const rule = m.stoppedOn ? `RRULE:FREQ=DAILY;UNTIL=${utc(addDays(m.stoppedOn, -1), slot)}` : 'RRULE:FREQ=DAILY'
      lines.push(
        'BEGIN:VEVENT',
        `UID:${m.id}-${slot.replace(':', '')}@biluna.vercel.app`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${utc(first, slot)}`,
        'DURATION:PT15M',
        rule,
        fold(`SUMMARY:${esc(text.title(name))}`),
        fold(`DESCRIPTION:${esc(desc)}`),
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        fold(`DESCRIPTION:${esc(text.title(name))}`),
        'TRIGGER:PT0M',
        'END:VALARM',
        'END:VEVENT',
      )
    }
  }
  lines.push('END:VCALENDAR')
  return lines.join('\r\n') + '\r\n'
}

/** How many alarms a calendar file would set: one per dose time of each current medicine. */
export const alarmCount = (medicines: Medicine[], today: string) =>
  medicines.filter((m) => m.stoppedOn === null || m.stoppedOn > today).reduce((n, m) => n + m.times.length, 0)
