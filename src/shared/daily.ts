// Thread numbering. Thread #1 is Monday 2026-11-23 (UTC). A new thread every UTC midnight.
// Difficulty follows the week: Monday is short and gentle, Sunday is long and mean.
export const EPOCH = Date.UTC(2026, 10, 23);
export const DAY_MS = 86_400_000;
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const WEEKDAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export const threadNumber = (now: number) =>
  Math.floor((now - EPOCH) / DAY_MS) + 1;
export const weekdayOf = (n: number) => (((n - 1) % 7) + 7) % 7;
export const startOf = (n: number) => EPOCH + (n - 1) * DAY_MS;
