/**
 * "Day" resets at 4:00 AM local time.
 * Anything logged before 4 AM belongs to the previous day.
 * Returns YYYY-MM-DD string for the logical day.
 */
export function logicalDay(date: Date = new Date()): string {
  const d = new Date(date.getTime());
  if (d.getHours() < 4) {
    d.setDate(d.getDate() - 1);
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Week starts Monday. Returns the Monday of the logical week.
 */
export function weekStart(date: Date = new Date()): string {
  const ld = logicalDay(date);
  const d = new Date(ld + 'T12:00:00');
  const dow = d.getDay(); // 0=Sun
  const shift = dow === 0 ? 6 : dow - 1;
  d.setDate(d.getDate() - shift);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

