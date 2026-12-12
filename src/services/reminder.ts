// The 9 pm reminder without a push server (C1): a repeating calendar event.
// The phone's calendar app does the notifying, offline, for free.

function parseTime(hhmm: string): [number, number] {
  const [h, m] = hhmm.split(':').map(Number);
  return [Math.min(23, Math.max(0, h ?? 21)), Math.min(59, Math.max(0, m ?? 0))];
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Local "floating" time, e.g. 20261212T210000: the event follows the phone's time zone. */
function localStamp(date: Date, h: number, m: number): string {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(h)}${pad(m)}00`;
}

/** Escape text for an iCalendar field. */
const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

export function buildIcs(time: string, appUrl: string, title: string, now = new Date()): string {
  const [h, m] = parseTime(time);
  const utc = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Closet Zero//Evening reminder//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    'UID:evening-reminder@closet-zero.app',
    `DTSTAMP:${utc}`,
    `DTSTART:${localStamp(now, h, m)}`,
    'DURATION:PT5M',
    'RRULE:FREQ=DAILY',
    `SUMMARY:${icsText(title)}`,
    `DESCRIPTION:${icsText(appUrl)}`,
    `URL:${appUrl}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsText(title)}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function googleCalendarUrl(time: string, appUrl: string, title: string, now = new Date()): string {
  const [h, m] = parseTime(time);
  const start = localStamp(now, h, m);
  const endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m + 5);
  const end = localStamp(endDate, endDate.getHours(), endDate.getMinutes());
  const p = new URLSearchParams({ action: 'TEMPLATE', text: title, details: appUrl, dates: `${start}/${end}`, recur: 'RRULE:FREQ=DAILY' });
  return `https://calendar.google.com/calendar/render?${p}`;
}
