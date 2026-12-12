import type { DropItem } from './types';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatIcsUtcTimestamp(ms: number): string {
  const d = new Date(ms);
  return (
    `${d.getUTCFullYear()}` +
    `${pad2(d.getUTCMonth() + 1)}` +
    `${pad2(d.getUTCDate())}T` +
    `${pad2(d.getUTCHours())}` +
    `${pad2(d.getUTCMinutes())}` +
    `${pad2(d.getUTCSeconds())}Z`
  );
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function foldIcsLine(line: string): string {
  const maxLen = 72;
  if (line.length <= maxLen) return line;
  const parts: string[] = [];
  let index = 0;
  while (index < line.length) {
    const chunkSize = index === 0 ? maxLen : maxLen - 1;
    parts.push((index === 0 ? '' : ' ') + line.slice(index, index + chunkSize));
    index += chunkSize;
  }
  return parts.join('\r\n');
}

export interface DropCalendarPayload {
  drop: Pick<
    DropItem,
    | 'id'
    | 'title'
    | 'description'
    | 'creatorDisplayName'
    | 'creatorUsername'
    | 'platformId'
    | 'contentType'
    | 'scheduledAtMs'
    | 'expectedDurationMinutes'
  >;
  platformName: string;
  socialHandle: string;
  watchUrl: string;
  contentTypeLabel: string;
}

export function getCalendarEventWindow(drop: {
  scheduledAtMs: number;
}): { startMs: number; endMs: number } {
  const startMs = drop.scheduledAtMs;
  return {
    startMs,
    endMs: startMs,
  };
}

function buildCalendarSummaryAndDetails({
  drop,
  platformName,
  socialHandle,
  watchUrl,
  contentTypeLabel,
}: DropCalendarPayload): { summary: string; details: string } {
  const summary = `${drop.title} — ${drop.creatorDisplayName} (${platformName})`;
  const lines = [
    drop.title,
    `Creator: ${drop.creatorDisplayName} (@${drop.creatorUsername})`,
    `Platform: ${platformName} (${socialHandle})`,
    `Format: ${contentTypeLabel}`,
    `Link: ${watchUrl}`,
  ];
  if (drop.description?.trim()) {
    lines.push('', drop.description.trim());
  }
  return {
    summary,
    details: lines.join('\n'),
  };
}

export function buildDropIcsContent(payload: DropCalendarPayload): string {
  const { drop, watchUrl } = payload;
  const { startMs, endMs } = getCalendarEventWindow(drop);
  const { summary, details } = buildCalendarSummaryAndDetails(payload);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DropCalendar//Creator Release Schedule//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${drop.id}@drop.app`,
    `DTSTAMP:${formatIcsUtcTimestamp(Date.now())}`,
    `DTSTART:${formatIcsUtcTimestamp(startMs)}`,
    `DTEND:${formatIcsUtcTimestamp(endMs)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(details)}`,
    `URL:${watchUrl}`,
    'BEGIN:VALARM',
    'TRIGGER:PT0S',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`${drop.creatorDisplayName} is dropping now: ${drop.title}`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.map(foldIcsLine).join('\r\n') + '\r\n';
}

export function downloadDropIcsFile(payload: DropCalendarPayload): string {
  const slug = payload.drop.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const filename = `${slug || 'drop-event'}.ics`;

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return filename;
  }

  const icsContent = buildDropIcsContent(payload);
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 5000);

  return filename;
}




