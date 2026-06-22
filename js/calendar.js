// Calendar grid logic — pure functions, no DOM, no DB access.

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export function getWeekdayLabels() {
  return WEEKDAYS;
}

// Returns array of cells for a given month: { date: 'YYYY-MM-DD'|null, dayOfMonth }
export function buildMonthGrid(year, month) {
  const firstOfMonth = new Date(year, month, 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < startOffset; i++) {
    cells.push({ date: null, dayOfMonth: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month, d);
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    cells.push({ date: `${y}-${m}-${dd}`, dayOfMonth: d });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ date: null, dayOfMonth: null });
  }
  return cells;
}

export function monthLabel(year, month) {
  return new Date(year, month, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
}
