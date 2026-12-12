export interface ViewerTimeZoneInfo {
  timeZoneId: string;
  shortName: string;
  longName: string;
  offsetLabel: string;
}

export function parseLocalDateTimeInput(value: string): number {
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const second = match[6] ? Number(match[6]) : 0;
    const localDate = new Date(year, month - 1, day, hour, minute, second, 0);
    if (
      localDate.getFullYear() === year &&
      localDate.getMonth() === month - 1 &&
      localDate.getDate() === day
    ) {
      return localDate.getTime();
    }
    return Number.NaN;
  }
  return new Date(trimmed).getTime();
}

export function formatUtcOffsetLabel(dateMs: number): string {
  const date = new Date(dateMs);
  if (Number.isNaN(date.getTime())) return 'UTC';
  const offsetMinutes = -date.getTimezoneOffset();
  if (offsetMinutes === 0) return 'UTC';
  const sign = offsetMinutes > 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const hours = Math.floor(abs / 60);
  const mins = abs % 60;
  return mins === 0
    ? `UTC${sign}${hours}`
    : `UTC${sign}${hours}:${String(mins).padStart(2, '0')}`;
}

export function getViewerTimeZoneInfo(dateMs: number = Date.now()): ViewerTimeZoneInfo {
  const safeMs = Number.isFinite(dateMs) ? dateMs : Date.now();
  const date = new Date(safeMs);
  const offsetLabel = formatUtcOffsetLabel(safeMs);

  let timeZoneId = '';
  try {
    timeZoneId = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    timeZoneId = '';
  }

  let shortName = offsetLabel;
  let longName = offsetLabel;

  try {
    const shortParts = new Intl.DateTimeFormat(undefined, {
      ...(timeZoneId ? { timeZone: timeZoneId } : {}),
      timeZoneName: 'short',
    }).formatToParts(date);
    const foundShort = shortParts.find((p) => p.type === 'timeZoneName')?.value?.trim();
    if (foundShort) shortName = foundShort;

    const longParts = new Intl.DateTimeFormat(undefined, {
      ...(timeZoneId ? { timeZone: timeZoneId } : {}),
      timeZoneName: 'long',
    }).formatToParts(date);
    const foundLong = longParts.find((p) => p.type === 'timeZoneName')?.value?.trim();
    if (foundLong) longName = foundLong;
  } catch {
    // Fallback cleanly to offsetLabel
  }

  return {
    timeZoneId,
    shortName,
    longName,
    offsetLabel,
  };
}

function getCalendarDayParts(
  date: Date,
  timeZoneId?: string
): { year: number; month: number; day: number } {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      ...(timeZoneId ? { timeZone: timeZoneId } : {}),
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(date);
    const year = Number(parts.find((p) => p.type === 'year')?.value);
    const month = Number(parts.find((p) => p.type === 'month')?.value);
    const day = Number(parts.find((p) => p.type === 'day')?.value);
    if (Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day)) {
      return { year, month, day };
    }
  } catch {
    // Fallback to Date local getters
  }
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
  };
}

function formatRegionalClockTime(date: Date, timeZoneId?: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      ...(timeZoneId ? { timeZone: timeZoneId } : {}),
      timeStyle: 'short',
    }).format(date);
  } catch {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }
}

export function formatDropDateTime(scheduledAtMs: number, nowMs: number): string {
  const target = new Date(scheduledAtMs);
  const now = new Date(nowMs);
  const tz = getViewerTimeZoneInfo(scheduledAtMs);
  const timeStr = formatRegionalClockTime(target, tz.timeZoneId);

  const targetCal = getCalendarDayParts(target, tz.timeZoneId);
  const nowCal = getCalendarDayParts(now, tz.timeZoneId);
  const startOfTarget = Date.UTC(targetCal.year, targetCal.month - 1, targetCal.day);
  const startOfNow = Date.UTC(nowCal.year, nowCal.month - 1, nowCal.day);
  const dayDiff = Math.round((startOfTarget - startOfNow) / (24 * 60 * 60 * 1000));

  if (dayDiff === 0) {
    return `Today, ${timeStr}`;
  }
  if (dayDiff === 1) {
    return `Tomorrow, ${timeStr}`;
  }
  if (dayDiff >= 2 && dayDiff <= 6) {
    const weekday = new Intl.DateTimeFormat('en-US', {
      ...(tz.timeZoneId ? { timeZone: tz.timeZoneId } : {}),
      weekday: 'short',
    }).format(target);
    return `${weekday}, ${timeStr}`;
  }

  const day = String(targetCal.day).padStart(2, '0');
  const month = new Intl.DateTimeFormat('en-US', {
    ...(tz.timeZoneId ? { timeZone: tz.timeZoneId } : {}),
    month: 'short',
  }).format(target);
  return `${day} ${month}, ${timeStr}`;
}

export function formatDropTooltip(scheduledAtMs: number): string {
  const date = new Date(scheduledAtMs);
  const tz = getViewerTimeZoneInfo(scheduledAtMs);

  try {
    return new Intl.DateTimeFormat(undefined, {
      ...(tz.timeZoneId ? { timeZone: tz.timeZoneId } : {}),
      dateStyle: 'full',
      timeStyle: 'short',
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}
