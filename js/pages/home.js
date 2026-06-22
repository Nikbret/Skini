import { db } from '../db.js';
import { todayStr, dayNumberFor, formatDisplayDateLong } from '../dateUtils.js';
import { openEntryForm } from './entryForm.js';

export async function renderHome(container, navigate) {
  const startDate = await db.getStartDate();
  const today = todayStr();
  const day = dayNumberFor(today, startDate);
  const entries = await db.getAllEntries();
  const lastEntry = entries[0];

  container.innerHTML = `
    <div class="day-hero">
      <div class="day-number">${day}</div>
      <div class="day-label">Day</div>
      <div class="today-date">${formatDisplayDateLong(today)}</div>
    </div>
    <button class="btn btn-primary btn-block btn-large" id="new-entry-btn">+ Neuer Eintrag</button>
    <div id="last-entry-preview" style="margin-top: 24px;"></div>
  `;

  const previewSlot = container.querySelector('#last-entry-preview');
  if (lastEntry) {
    previewSlot.innerHTML = `
      <h3 style="font-size:14px; color: var(--text-muted); text-transform:uppercase; letter-spacing:.05em;">Letzter Eintrag</h3>
      <div class="card" id="last-entry-card" style="cursor:pointer;">
        <div class="entry-row" style="box-shadow:none; padding:0; margin:0; background:none;">
          <div class="meta">
            <div class="day">Day ${lastEntry.day}</div>
            <div class="date">${formatDisplayDateLong(lastEntry.date)}</div>
          </div>
        </div>
        <div class="preview-thumbs">
          ${['front', 'left', 'right'].map((k) => lastEntry.photos?.[k]
            ? `<img src="${URL.createObjectURL(lastEntry.photos[k])}">`
            : `<div style="width:64px;height:64px;border-radius:10px;background:var(--border);"></div>`
          ).join('')}
        </div>
      </div>
    `;
    previewSlot.querySelector('#last-entry-card').addEventListener('click', () => {
      navigate('entries', { entryId: lastEntry.id });
    });
  }

  container.querySelector('#new-entry-btn').addEventListener('click', () => {
    openEntryForm(today, () => renderHome(container, navigate));
  });
}
