/**
 * Pure local-date utilities.
 * All date keys use local calendar YYYY-MM-DD formatting to prevent
 * UTC offset shifts late at night or across timezones.
 */

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Formats a JS Date into a local calendar YYYY-MM-DD key.
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses a YYYY-MM-DD string into a local Date (at 00:00:00 local time),
 * returning null if the format or calendar date is invalid (e.g., 2026-02-30).
 */
export function parseLocalDateKey(key: string): Date | null {
  if (typeof key !== 'string') return null;
  const match = DATE_KEY_PATTERN.exec(key.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const constructed = new Date(year, month - 1, day);
  if (
    constructed.getFullYear() !== year ||
    constructed.getMonth() !== month - 1 ||
    constructed.getDate() !== day
  ) {
    return null;
  }
  return constructed;
}

/**
 * Returns a local YYYY-MM-DD key shifted by deltaDays from baseKey.
 */
export function offsetLocalDateKey(baseKey: string, deltaDays: number): string {
  const parsed = parseLocalDateKey(baseKey);
  if (!parsed) return baseKey;
  const shifted = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate() + deltaDays
  );
  return getLocalDateKey(shifted);
}

/**
 * Computes exact calendar day difference (toKey - fromKey).
 * Uses UTC timestamps of the parsed year/month/day so DST transitions never cause 23h/25h rounding errors.
 */
export function diffDaysLocal(fromKey: string, toKey: string): number {
  const from = parseLocalDateKey(fromKey);
  const to = parseLocalDateKey(toKey);
  if (!from || !to) return 0;
  const utcFrom = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const utcTo = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((utcTo - utcFrom) / 86_400_000);
}

/**
 * Returns an ordered array of local date keys for a rolling window ending on endKey (inclusive).
 * Example: days = 7 returns [endKey - 6 days, ..., endKey].
 */
export function getRollingWindowKeys(endKey: string, days: number): string[] {
  const keys: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    keys.push(offsetLocalDateKey(endKey, -i));
  }
  return keys;
}

/**
 * Formats integer minutes into compact human-readable form like "2h 30m", "2h", or "45m".
 */
export function formatDuration(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

/**
 * Formats integer minutes into decimal hours (e.g., 90 -> "1.5h").
 */
export function formatDecimalHours(totalMinutes: number): string {
  const hours = Math.max(0, totalMinutes) / 60;
  return `${hours.toFixed(1)}h`;
}

/**
 * Formats a YYYY-MM-DD key into a friendly short date (e.g., "Dec 10").
 */
export function formatShortDate(key: string): string {
  const date = parseLocalDateKey(key);
  if (!date) return key;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/**
 * Formats a YYYY-MM-DD key into weekday + date (e.g., "Thu, Dec 10").
 */
export function formatDayAndDate(key: string): string {
  const date = parseLocalDateKey(key);
  if (!date) return key;
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Returns short single-letter or 3-letter weekday label for a date key.
 */
export function getShortWeekday(key: string): string {
  const date = parseLocalDateKey(key);
  if (!date) return '';
  return date.toLocaleDateString(undefined, { weekday: 'short' });
}

/**
 * Calculates days remaining in the current Monday-to-Sunday calendar week (including today).
 * Returns 1 on Sunday, 7 on Monday.
 */
export function getDaysLeftInCalendarWeek(todayKey: string): number {
  const date = parseLocalDateKey(todayKey);
  if (!date) return 1;
  const jsDay = date.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const mondayBased = jsDay === 0 ? 7 : jsDay; // 1 = Mon .. 7 = Sun
  return Math.max(1, 8 - mondayBased);
}

/**
 * Formats milliseconds into MM:SS for the Pomodoro timer display.
 */
export function formatTimerClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Returns a local-time greeting prefix ("Good morning", "Good afternoon", or "Good evening").
 */
export function getTimeOfDayGreeting(hour: number = new Date().getHours()): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/**
 * Builds the dashboard greeting using the user's local time and optional saved name.
 */
export function formatDashboardGreeting(
  userName: string | null,
  date: Date = new Date()
): string {
  const prefix = getTimeOfDayGreeting(date.getHours());
  const clean = typeof userName === 'string' ? userName.trim() : '';
  return clean ? `${prefix}, ${clean}!` : `${prefix}!`;
}

