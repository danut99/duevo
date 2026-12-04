import type {Doc} from './supabase';
import {normalizeReminders} from './reminder-utils';

export type ReminderChannel = 'email' | 'push';
export type ReminderSchedule = {channel: ReminderChannel; timezone: string; hours: number[]};
export type ReminderItem = Pick<Doc,'name'|'expires'|'days'|'reminderDays'|'completedAt'|'entryType'|'eventTime'|'eventTimezone'|'eventReminderMinutes'>;
const dayMs = 86_400_000;

function localTime(date: string, time: string, timezone: string): number {
 const wallTime = Date.parse(`${date}T${time}:00Z`);
 const formatter = new Intl.DateTimeFormat('en', {timeZone: timezone, timeZoneName: 'longOffset'});
 // Try the offsets on either side of a possible clock change. PostgreSQL uses
 // the later instant when a repeating or skipped local time is ambiguous.
 function offsetAt(instant: number) {
  const label = formatter.formatToParts(instant).find(part => part.type === 'timeZoneName')?.value;
  const match = label?.match(/^GMT([+-])(\d{2}):(\d{2})$/);
  return match ? (match[1] === '-' ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3])) * 60_000 : 0;
 }
 const offsets = [offsetAt(wallTime - dayMs), offsetAt(wallTime + dayMs)];
 const candidates = offsets.map(offset => wallTime - offset);
 const matching = candidates.filter(instant => instant + offsetAt(instant) === wallTime);
 return Math.max(...(matching.length ? matching : candidates));
}

export function nextReminder(doc: ReminderItem, schedules: ReminderSchedule[], now = Date.now()) {
 const candidates: {at: number; channel: ReminderChannel; timezone: string}[] = [];
 const expiry = Date.parse(doc.expires + 'T00:00:00Z');
 if (!Number.isFinite(expiry) || doc.completedAt) return null;
 for (const {channel, timezone, hours} of schedules) {
  const today = new Intl.DateTimeFormat('sv-SE', {timeZone: timezone, dateStyle: 'short'}).format(now);
  for (const lead of normalizeReminders(doc.reminderDays, doc.days)) {
   const day = new Date(expiry - lead * dayMs).toISOString().slice(0, 10);
   if (day < today) continue;
   for (const hour of hours) {
    const at = localTime(day, `${String(hour).padStart(2, '0')}:00`, timezone);
    // Same-day alerts remain eligible after their configured hour.
    candidates.push({at: Math.max(now, at), channel, timezone});
   }
  }
  if (doc.entryType === 'other' && doc.eventTime && doc.eventTimezone && doc.eventReminderMinutes?.length) {
   const event = localTime(doc.expires, doc.eventTime, doc.eventTimezone);
   if (event > now) for (const minutes of doc.eventReminderMinutes) {
    candidates.push({at: Math.max(now, event - minutes * 60_000), channel, timezone: doc.eventTimezone});
   }
  }
 }
 candidates.sort((a, b) => a.at - b.at);
 const first = candidates[0];
 if (!first) return null;
 return {...first, channels: new Set(candidates.filter(candidate => candidate.at === first.at).map(candidate => candidate.channel))};
}
