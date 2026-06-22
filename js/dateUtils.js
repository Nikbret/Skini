// Date helpers. All dates are stored/compared as 'YYYY-MM-DD' local-date strings
// to avoid timezone drift from Date objects crossing midnight.

export function todayStr() {
  return toDateStr(new Date());
}

export function toDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateStr(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function dayNumberFor(dateStr, startDateStr) {
  const start = parseDateStr(startDateStr);
  const date = parseDateStr(dateStr);
  const diffMs = date.setHours(0, 0, 0, 0) - start.setHours(0, 0, 0, 0);
  const diffDays = Math.round(diffMs / 86400000);
  return diffDays + 1;
}

export function formatDisplayDate(dateStr) {
  const date = parseDateStr(dateStr);
  return date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatDisplayDateLong(dateStr) {
  const date = parseDateStr(dateStr);
  return date.toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
}
