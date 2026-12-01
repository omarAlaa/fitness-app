export type ProgressDateRange = '7d' | '30d' | '90d' | 'all';

type DateParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

function getDateParts(date: Date, timezone: string): DateParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    second: Number(values.second),
  };
}

function shiftCalendarDate(parts: DateParts, days: number): DateParts {
  const shifted = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return {
    ...parts,
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

function localMidnightToUtc(parts: DateParts, timezone: string): Date {
  const targetAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day);
  let timestamp = targetAsUtc;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const localParts = getDateParts(new Date(timestamp), timezone);
    const representedAsUtc = Date.UTC(
      localParts.year,
      localParts.month - 1,
      localParts.day,
      localParts.hour,
      localParts.minute,
      localParts.second,
    );
    const adjustment = targetAsUtc - representedAsUtc;
    timestamp += adjustment;
    if (adjustment === 0) break;
  }

  return new Date(timestamp);
}

export function getProgressDateRange(
  range: ProgressDateRange,
  timezone: string,
  now = new Date(),
): { from: string | null; to: string | null } {
  if (range === 'all') return { from: null, to: null };
  if (!Number.isFinite(now.getTime())) throw new RangeError('A valid current date is required.');

  const dayCount = Number(range.slice(0, -1));
  const today = getDateParts(now, timezone);
  const firstDay = shiftCalendarDate(today, -(dayCount - 1));
  return {
    from: localMidnightToUtc(firstDay, timezone).toISOString(),
    to: now.toISOString(),
  };
}
