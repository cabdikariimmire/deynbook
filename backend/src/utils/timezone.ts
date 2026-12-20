export type AgingBucketKey =
  | 'NOT_YET_DUE'
  | 'DAYS_1_7'
  | 'DAYS_8_30'
  | 'DAYS_31_60'
  | 'DAYS_61_90'
  | 'DAYS_OVER_90'
  | 'NO_DUE_DATE';

export const AGING_BUCKET_LABELS: Record<AgingBucketKey, string> = {
  NOT_YET_DUE: 'Not yet due',
  DAYS_1_7: '1-7 days overdue',
  DAYS_8_30: '8-30 days overdue',
  DAYS_31_60: '31-60 days overdue',
  DAYS_61_90: '61-90 days overdue',
  DAYS_OVER_90: 'More than 90 days overdue',
  NO_DUE_DATE: 'No due date',
};

export const AGING_BUCKET_ORDER: AgingBucketKey[] = [
  'NOT_YET_DUE',
  'DAYS_1_7',
  'DAYS_8_30',
  'DAYS_31_60',
  'DAYS_61_90',
  'DAYS_OVER_90',
  'NO_DUE_DATE',
];

export function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Returns YYYY-MM-DD in the specified IANA timezone.
 */
export function getLocalDateString(date: Date, timeZone = 'Africa/Mogadishu'): string {
  const safeTz = isValidTimeZone(timeZone) ? timeZone : 'Africa/Mogadishu';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Parses a YYYY-MM-DD date string to UTC epoch day number.
 */
export function dateStringToDayNumber(dateStr: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    throw new Error(`Invalid local date string: ${dateStr}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

export function addDaysToLocalDate(dateStr: string, days: number): string {
  const dayNum = dateStringToDayNumber(dateStr) + days;
  const d = new Date(dayNum * 86_400_000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Computes UTC Date corresponding to start of local YYYY-MM-DD (00:00:00.000) in `timeZone`.
 */
export function startOfLocalDayUtc(dateStr: string, timeZone = 'Africa/Mogadishu'): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) throw new Error(`Invalid local date string: ${dateStr}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  // Iteratively resolve offset for timezone accuracy including DST
  const approxUtc = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const safeTz = isValidTimeZone(timeZone) ? timeZone : 'Africa/Mogadishu';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(approxUtc);
  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = Number(p.value);
  }
  const hour = map.hour === 24 ? 0 : map.hour;
  const tzAsUtcMs = Date.UTC(map.year, map.month - 1, map.day, hour, map.minute, map.second);
  const offsetMs = tzAsUtcMs - approxUtc.getTime();
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0) - offsetMs);
}

export function endOfLocalDayUtc(dateStr: string, timeZone = 'Africa/Mogadishu'): Date {
  const nextStart = startOfLocalDayUtc(addDaysToLocalDate(dateStr, 1), timeZone);
  return new Date(nextStart.getTime() - 1);
}

/**
 * Exact calendar day difference: asOfLocalDate - dueDateLocal.
 * Positive (>= 1) means overdue.
 */
export function computeDaysOverdue(
  dueDateLocal: string | null | undefined,
  asOfLocalDate: string
): number {
  if (!dueDateLocal) return 0;
  return dateStringToDayNumber(asOfLocalDate) - dateStringToDayNumber(dueDateLocal);
}

export function isDebtOverdue(
  debt: { isReversed: boolean; remainingAmountMinor: number; dueDateLocal?: string | null },
  asOfLocalDate: string
): boolean {
  if (debt.isReversed || debt.remainingAmountMinor <= 0 || !debt.dueDateLocal) return false;
  return computeDaysOverdue(debt.dueDateLocal, asOfLocalDate) >= 1;
}

export function getAgingBucket(
  dueDateLocal: string | null | undefined,
  asOfLocalDate: string
): AgingBucketKey {
  if (!dueDateLocal) return 'NO_DUE_DATE';
  const days = computeDaysOverdue(dueDateLocal, asOfLocalDate);
  if (days <= 0) return 'NOT_YET_DUE';
  if (days <= 7) return 'DAYS_1_7';
  if (days <= 30) return 'DAYS_8_30';
  if (days <= 60) return 'DAYS_31_60';
  if (days <= 90) return 'DAYS_61_90';
  return 'DAYS_OVER_90';
}

export function getIsoWeekKey(localDateStr: string): string {
  const dayNum = dateStringToDayNumber(localDateStr);
  const d = new Date(dayNum * 86_400_000);
  const dayOfWeek = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayOfWeek);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}
