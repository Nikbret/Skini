import { db } from '../db.js';
import { formatDisplayDateLong } from '../dateUtils.js';
import { openEntryForm } from './entryForm.js';
import { confirmDialog } from '../modal.js';

export async function renderEntries(container, navigate, params = {}) {
  const entries = await db.getAllEntries();
  const tags = await db.getAllTags();
  const tagMap = new Map(tags.map((t) => [t.id, t.name]));

  if (params.entryId) {
    return renderDetail(container, navigate, params.entryId, tagMap);
  }

  let activeFilterId = null;

  container.innerHTML = `
    <div class="top-bar"><h2>Einträge</h2></div>
    <div class="chip-row search-bar" id="tag-filter"></div>
    <div id="entries-list"></div>
  `;

  const filterRow = container.querySelector('#tag-filter');
  const allChip = document.createElement('button');
  allChip.className = 'chip selected';
  allChip.textContent = 'Alle';
  allChip.addEventListener('click', () => { activeFilterId = null; applyFilter(); });
  filterRow.appendChild(allChip);

  tags.forEach((t) => {
    const chip = document.createElement('button');
    chip.className = 'chip';
    chip.textContent = t.name;
    chip.addEventListener('click', () => { activeFilterId = t.id; applyFilter(); });
    filterRow.appendChild(chip);
  });

  function applyFilter() {
    filterRow.querySelectorAll('.chip').forEach((c) => c.classList.remove('selected'));
    if (activeFilterId === null) allChip.classList.add('selected');
    else filterRow.querySelectorAll('.chip')[tags.findIndex((t) => t.id === activeFilterId) + 1].classList.add('selected');
    renderList();
  }

  function renderList() {
    const listEl = container.querySelector('#entries-list');
    const filtered = activeFilterId === null
      ? entries
      : entries.filter((e) => (e.tagIds || []).includes(activeFilterId));

    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="empty-state">Keine Einträge gefunden.</div>`;
      return;
    }

    listEl.innerHTML = '';
    filtered.forEach((entry) => {
      const row = document.createElement('div');
      row.className = 'entry-row';
      const thumb = entry.photos?.front ? URL.createObjectURL(entry.photos.front) : null;
      row.innerHTML = `
        ${thumb ? `<img src="${thumb}">` : `<div style="width:56px;height:56px;border-radius:10px;background:var(--border);"></div>`}
        <div class="meta">
          <div class="day">Day ${entry.day}</div>
          <div class="date">${formatDisplayDateLong(entry.date)}</div>
          <div class="tags">${(entry.tagIds || []).map((id) => `<span class="badge">${tagMap.get(id) || ''}</span>`).join('')}</div>
        </div>
      `;
      row.addEventListener('click', () => navigate('entries', { entryId: entry.id }));
      listEl.appendChild(row);
    });
  }

  renderList();
}

async function renderDetail(container, navigate, entryId, tagMap) {
  const entry = await db.getEntry(entryId);
  if (!entry) {
    container.innerHTML = `<div class="empty-state">Eintrag nicht gefunden.</div>`;
    return;
  }
  const products = await db.getAllProducts();
  const productMap = new Map(products.map((p) => [p.id, p.name]));

  container.innerHTML = `
    <div class="top-bar">
      <button class="btn btn-ghost" id="back-btn">‹ Zurück</button>
      <h2>Day ${entry.day}</h2>
    </div>
    <p>${formatDisplayDateLong(entry.date)}</p>
    <div class="gallery" id="gallery"></div>
    <div class="card">
      <h3>Notizen</h3>
      <p style="color: var(--text);">${entry.notes || '–'}</p>
    </div>
    <div class="card">
      <h3>Produkte – AM</h3>
      <div class="chip-row">${(entry.productUsage || [])
        .filter((u) => u.time === 'AM' || u.time === 'BOTH')
        .map((u) => `<span class="chip">${productMap.get(u.productId) || ''}</span>`)
        .join('') || '<p>Keine</p>'}</div>
    </div>
    <div class="card">
      <h3>Produkte – PM</h3>
      <div class="chip-row">${(entry.productUsage || [])
        .filter((u) => u.time === 'PM' || u.time === 'BOTH')
        .map((u) => `<span class="chip">${productMap.get(u.productId) || ''}</span>`)
        .join('') || '<p>Keine</p>'}</div>
    </div>
    <div class="card">
      <h3>Symptome</h3>
      <div class="chip-row">${(entry.tagIds || []).map((id) => `<span class="chip selected">${tagMap.get(id) || ''}</span>`).join('') || '<p>Keine</p>'}</div>
    </div>
    <div style="display:flex; gap:10px; margin-top: 8px;">
      <button class="btn btn-secondary btn-block" id="edit-btn">Bearbeiten</button>
      <button class="btn btn-danger btn-block" id="delete-btn">Löschen</button>
    </div>
  `;

  const gallery = container.querySelector('#gallery');
  ['front', 'left', 'right'].forEach((k) => {
    if (entry.photos?.[k]) {
      const img = document.createElement('img');
      img.src = URL.createObjectURL(entry.photos[k]);
      gallery.appendChild(img);
    }
  });

  container.querySelector('#back-btn').addEventListener('click', () => navigate('entries'));
  container.querySelector('#edit-btn').addEventListener('click', () => {
    openEntryForm(entry.date, () => renderDetail(container, navigate, entryId, tagMap));
  });
  container.querySelector('#delete-btn').addEventListener('click', async () => {
    const ok = await confirmDialog(`Eintrag für Day ${entry.day} (${formatDisplayDateLong(entry.date)}) wirklich löschen?`);
    if (ok) {
      await db.deleteEntry(entry.id);
      navigate('entries');
    }
  });
}
