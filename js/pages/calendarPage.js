import { db } from '../db.js';
import { buildMonthGrid, monthLabel, getWeekdayLabels } from '../calendar.js';
import { todayStr } from '../dateUtils.js';

export async function renderCalendar(container, navigate, params = {}) {
  const now = new Date();
  let year = params.year ?? now.getFullYear();
  let month = params.month ?? now.getMonth();

  const entries = await db.getAllEntries();
  const entryByDate = new Map(entries.map((e) => [e.date, e]));
  const today = todayStr();

  container.innerHTML = `
    <div class="calendar-header">
      <button class="btn btn-ghost" id="prev-month">‹</button>
      <h2 id="month-label"></h2>
      <button class="btn btn-ghost" id="next-month">›</button>
    </div>
    <div class="calendar-grid" id="weekday-row"></div>
    <div class="calendar-grid" id="calendar-grid" style="margin-top:4px;"></div>
  `;

  const weekdayRow = container.querySelector('#weekday-row');
  getWeekdayLabels().forEach((w) => {
    const el = document.createElement('div');
    el.className = 'weekday';
    el.textContent = w;
    weekdayRow.appendChild(el);
  });

  function draw() {
    container.querySelector('#month-label').textContent = monthLabel(year, month);
    const grid = container.querySelector('#calendar-grid');
    grid.innerHTML = '';
    const cells = buildMonthGrid(year, month);
    cells.forEach((cell) => {
      const el = document.createElement('div');
      if (!cell.date) {
        el.className = 'calendar-cell empty';
      } else {
        const hasEntry = entryByDate.has(cell.date);
        el.className = 'calendar-cell' + (hasEntry ? ' has-entry' : '') + (cell.date === today ? ' today' : '');
        el.textContent = cell.dayOfMonth;
        if (hasEntry) {
          el.addEventListener('click', () => navigate('entries', { entryId: cell.date }));
        }
      }
      grid.appendChild(el);
    });
  }

  draw();

  container.querySelector('#prev-month').addEventListener('click', () => {
    month -= 1;
    if (month < 0) { month = 11; year -= 1; }
    draw();
  });
  container.querySelector('#next-month').addEventListener('click', () => {
    month += 1;
    if (month > 11) { month = 0; year += 1; }
    draw();
  });
}
