import { db } from '../db.js';
import { formatDisplayDateLong } from '../dateUtils.js';
import { mountCompareSlider } from '../compareSlider.js';

const PERSPECTIVES = [
  { key: 'front', label: 'Front' },
  { key: 'left', label: 'Links' },
  { key: 'right', label: 'Rechts' }
];

export async function renderCompare(container) {
  const entries = await db.getAllEntries();
  const tags = await db.getAllTags();
  const products = await db.getAllProducts();
  const tagMap = new Map(tags.map((t) => [t.id, t.name]));
  const productMap = new Map(products.map((p) => [p.id, p.name]));

  if (entries.length < 2) {
    container.innerHTML = `
      <div class="top-bar"><h2>Vergleichen</h2></div>
      <div class="empty-state">Du brauchst mindestens zwei Einträge, um zu vergleichen.</div>
    `;
    return;
  }

  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));

  container.innerHTML = `
    <div class="top-bar"><h2>Vergleichen</h2></div>
    <div class="compare-selectors">
      <select id="select-before"></select>
      <select id="select-after"></select>
    </div>
    <div class="perspective-tabs" id="perspective-tabs"></div>
    <div id="slider-mount"></div>
    <div class="compare-labels"><span id="label-before"></span><span id="label-after"></span></div>
    <div class="compare-notes-row">
      <div class="card" id="notes-before"></div>
      <div class="card" id="notes-after"></div>
    </div>
  `;

  const selectBefore = container.querySelector('#select-before');
  const selectAfter = container.querySelector('#select-after');
  [selectBefore, selectAfter].forEach((sel) => {
    sorted.forEach((e) => {
      const opt = document.createElement('option');
      opt.value = e.id;
      opt.textContent = `Day ${e.day} – ${formatDisplayDateLong(e.date)}`;
      sel.appendChild(opt);
    });
  });
  selectBefore.value = sorted[0].id;
  selectAfter.value = sorted[sorted.length - 1].id;

  let perspective = 'front';
  const tabsEl = container.querySelector('#perspective-tabs');
  PERSPECTIVES.forEach((p) => {
    const btn = document.createElement('button');
    btn.textContent = p.label;
    btn.className = p.key === perspective ? 'active' : '';
    btn.addEventListener('click', () => {
      perspective = p.key;
      tabsEl.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      update();
    });
    tabsEl.appendChild(btn);
  });

  const sliderMount = container.querySelector('#slider-mount');
  let slider = mountCompareSlider(sliderMount, null, null);

  function entryById(id) {
    return sorted.find((e) => e.id === id);
  }

  function renderNotes(slot, entry) {
    const tagNames = (entry.tagIds || []).map((id) => tagMap.get(id)).filter(Boolean);
    const productNames = (entry.productUsage || []).map((u) => productMap.get(u.productId)).filter(Boolean);
    slot.innerHTML = `
      <div style="font-weight:600; margin-bottom:4px;">Day ${entry.day}</div>
      <div style="font-size:12px; color: var(--text-muted); margin-bottom:6px;">${formatDisplayDateLong(entry.date)}</div>
      <div style="font-size:13px; margin-bottom:6px;">${entry.notes || '–'}</div>
      <div class="chip-row">${tagNames.map((n) => `<span class="badge">${n}</span>`).join('')}</div>
      <div style="font-size:12px; color: var(--text-muted); margin-top:6px;">${productNames.join(', ')}</div>
    `;
  }

  function update() {
    const before = entryById(selectBefore.value);
    const after = entryById(selectAfter.value);
    if (!before || !after) return;
    const beforeUrl = before.photos?.[perspective] ? URL.createObjectURL(before.photos[perspective]) : null;
    const afterUrl = after.photos?.[perspective] ? URL.createObjectURL(after.photos[perspective]) : null;
    slider.setImages(beforeUrl, afterUrl);
    container.querySelector('#label-before').textContent = `Day ${before.day}`;
    container.querySelector('#label-after').textContent = `Day ${after.day}`;
    renderNotes(container.querySelector('#notes-before'), before);
    renderNotes(container.querySelector('#notes-after'), after);
  }

  selectBefore.addEventListener('change', update);
  selectAfter.addEventListener('change', update);
  update();
}
