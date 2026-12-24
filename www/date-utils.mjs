export const START_DATE = new Date(2026, 8, 1);
const DAY_MS = 86_400_000;

export function localDate(year, month, day) {
  return new Date(year, month - 1, day);
}

export function addDays(date, amount) {
  const result = localDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
  result.setDate(result.getDate() + amount);
  return result;
}

export function dayKey(date) {
  const y = String(date.getFullYear()).padStart(4, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function dayOrdinal(date) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

export function daysBetweenInclusive(start, end) {
  return Math.max(0, dayOrdinal(end) - dayOrdinal(start) + 1);
}

export function sameDay(a, b) {
  return dayKey(a) === dayKey(b);
}

export function isBeforeDay(a, b) {
  return dayOrdinal(a) < dayOrdinal(b);
}

export function isAfterDay(a, b) {
  return dayOrdinal(a) > dayOrdinal(b);
}

export function isCheckedIn(date, today, start = START_DATE) {
  return !isBeforeDay(date, start) && !isAfterDay(date, today);
}

function stableHash(date) {
  let hash = 2166136261;
  for (const char of dayKey(date)) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function minutesForDay(date) {
  return 18 + (stableHash(date) % 18);
}

export function dubsForDay(date) {
  return 1 + (stableHash(date) % 5);
}

export function dateSeries(today, days, metric = minutesForDay) {
  return Array.from({ length: days }, (_, index) => {
    const date = addDays(today, index - days + 1);
    const month = date.getMonth() + 1;
    const day = date.getDate();
    return {
      date,
      v: metric(date),
      m: month,
      d: day,
      label: `${month}/${day}`,
      full: `${month}月${day}日`,
    };
  });
}
