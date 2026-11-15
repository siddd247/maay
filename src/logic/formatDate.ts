import { logicalDay } from './dates';

const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYS_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Safely parse date from string (YYYY-MM-DD or ISO) or Date object.
 */
export function parseDateSafe(input: string | Date): Date {
  if (input instanceof Date) return input;
  if (!input) return new Date();

  // If YYYY-MM-DD only, parse as local date at noon to avoid timezone shift
  if (/^\d{4}-\d{2}-\d{2}$/.test(input)) {
    const [y, m, d] = input.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0);
  }

  const parsed = new Date(input);
  return isNaN(parsed.getTime()) ? new Date() : parsed;
}

/**
 * Format relative date string:
 * - "Today"
 * - "Tomorrow"
 * - "Yesterday"
 * - "Sun, 15 Nov" (if within current calendar year)
 * - "15 Nov 2026" (if different year)
 */
export function formatDateRelative(input: string | Date, baseDate: Date = new Date()): string {
  const d = parseDateSafe(input);
  const targetDay = logicalDay(d);
  const todayDay = logicalDay(baseDate);

  // Parse YYYY-MM-DD to compare calendar days
  const [ty, tm, td] = targetDay.split('-').map(Number);
  const [by, bm, bd] = todayDay.split('-').map(Number);
  const targetMidnight = new Date(ty, tm - 1, td).getTime();
  const baseMidnight = new Date(by, bm - 1, bd).getTime();

  const diffDays = Math.round((targetMidnight - baseMidnight) / (24 * 60 * 60 * 1000));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays === -1) return 'Yesterday';

  const dayName = DAYS_SHORT[d.getDay()];
  const dateNum = d.getDate();
  const monthName = MONTHS_SHORT[d.getMonth()];
  const year = d.getFullYear();
  const currentYear = baseDate.getFullYear();

  if (year === currentYear) {
    return `${dayName}, ${dateNum} ${monthName}`;
  }

  return `${dateNum} ${monthName} ${year}`;
}

/**
 * Full formatted date, e.g. "Sunday, 15 Nov" or "Sunday, 15 Nov 2026"
 */
export function formatDateFull(input: string | Date, includeYear = false): string {
  const d = parseDateSafe(input);
  const dayName = DAYS_FULL[d.getDay()];
  const dateNum = d.getDate();
  const monthName = MONTHS_SHORT[d.getMonth()];
  const year = d.getFullYear();

  if (includeYear) {
    return `${dayName}, ${dateNum} ${monthName} ${year}`;
  }
  return `${dayName}, ${dateNum} ${monthName}`;
}

/**
 * Short formatted date, e.g. "Sun, 15 Nov" or "15 Nov 2026"
 */
export function formatDateShort(input: string | Date): string {
  const d = parseDateSafe(input);
  const dayName = DAYS_SHORT[d.getDay()];
  const dateNum = d.getDate();
  const monthName = MONTHS_SHORT[d.getMonth()];
  return `${dayName}, ${dateNum} ${monthName}`;
}

/**
 * Date with year, e.g. "15 Nov 2026"
 */
export function formatDateStandard(input: string | Date): string {
  const d = parseDateSafe(input);
  const dateNum = d.getDate();
  const monthName = MONTHS_SHORT[d.getMonth()];
  const year = d.getFullYear();
  return `${dateNum} ${monthName} ${year}`;
}

/**
 * Format time, e.g. "10:30 AM" or "4:00 PM"
 * Accepts Date or "HH:mm" / "HH:mm:ss"
 */
export function formatTime(input: string | Date): string {
  if (typeof input === 'string' && /^\d{1,2}:\d{2}/.test(input)) {
    const [hStr, mStr] = input.split(':');
    let h = parseInt(hStr, 10);
    const m = mStr.slice(0, 2);
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12;
    if (h === 0) h = 12;
    return `${h}:${m} ${ampm}`;
  }

  const d = parseDateSafe(input);
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${m} ${ampm}`;
}
