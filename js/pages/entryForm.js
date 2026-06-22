import { db } from '../db.js';
import { todayStr, dayNumberFor, formatDisplayDateLong } from '../dateUtils.js';
import { openModal, confirmDialog } from '../modal.js';
import { compressImage } from '../imageCompression.js';

const SLOTS = [
  { key: 'front', label: 'Front' },
  { key: 'left', label: 'Links' },
  { key: 'right', label: 'Rechts' }
];

// Opens the new/edit entry modal. dateStr defaults to today.
export async function openEntryForm(dateStr, onSaved) {
  dateStr = dateStr || todayStr();
  const startDate = await db.getStartDate();
  const day = dayNumberFor(dateStr, startDate);
  const existing = await db.getEntry(dateStr);

  if (existing && dateStr === todayStr()) {
    const overwrite = await confirmDialog(
      `Für heute (Day ${day}) existiert bereits ein Eintrag. Möchtest du ihn bearbeiten/überschreiben?`
    );
    if (!overwrite) return;
  }

  const products = await db.getAllProducts();
  const tags = await db.getAllTags();
  const allEntries = await db.getAllEntries();
  const lastEntry = allEntries.find((e) => e.id !== dateStr);

  const photos = { front: existing?.photos?.front || null, left: existing?.photos?.left || null, right: existing?.photos?.right || null };
  const selectedTagIds = new Set(existing?.tagIds || []);

  // productUsage: productId -> { am: boolean, pm: boolean }. A product with
  // timeOfDay 'BOTH' can be ticked independently for AM and PM on a given day.
  const productUsage = new Map();
  (existing?.productUsage || []).forEach(({ productId, time }) => {
    productUsage.set(productId, {
      am: time === 'AM' || time === 'BOTH',
      pm: time === 'PM' || time === 'BOTH'
    });
  });
  function usageFor(productId) {
    if (!productUsage.has(productId)) productUsage.set(productId, { am: false, pm: false });
    return productUsage.get(productId);
  }

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="field">
      <label>Datum</label>
      <div class="readonly-field">${formatDisplayDateLong(dateStr)}</div>
    </div>
    <div class="field">
      <label>Day</label>
      <div class="readonly-field">Day ${day}</div>
    </div>
    <div class="field">
      <label>Fotos</label>
      <div class="photo-upload-grid" id="photo-grid"></div>
    </div>
    <div class="field">
      <label>Notizen</label>
      <textarea id="notes-input" placeholder="Wie fühlt sich deine Haut heute an?">${existing?.notes || ''}</textarea>
    </div>
    <div class="field">
      <label>Produkte</label>
      ${lastEntry?.productUsage?.length ? `<button type="button" class="btn btn-ghost" id="copy-products-btn" style="padding:8px 0; margin-bottom:8px;">↻ Produkte vom letzten Eintrag übernehmen</button>` : ''}
      <div style="font-size:13px; font-weight:600; color: var(--text-muted); margin-bottom:6px;">AM (Morgens)</div>
      <div class="chip-row" id="products-row-am" style="margin-bottom:14px;"></div>
      <div style="font-size:13px; font-weight:600; color: var(--text-muted); margin-bottom:6px;">PM (Abends)</div>
      <div class="chip-row" id="products-row-pm"></div>
    </div>
    <div class="field">
      <label>Symptome / Status</label>
      ${lastEntry?.tagIds?.length ? `<button type="button" class="btn btn-ghost" id="copy-tags-btn" style="padding:8px 0; margin-bottom:8px;">↻ Tags vom letzten Eintrag übernehmen</button>` : ''}
      <div class="chip-row" id="tags-row"></div>
    </div>
    <button class="btn btn-primary btn-block btn-large" id="save-entry-btn">Speichern</button>
  `;

  const photoGrid = wrap.querySelector('#photo-grid');
  SLOTS.forEach(({ key, label }) => {
    const slot = document.createElement('label');
    slot.className = 'photo-slot';
    slot.innerHTML = `
      ${photos[key] ? `<img src="${URL.createObjectURL(photos[key])}">` : `<span class="placeholder">📷</span>`}
      <span class="label">${label}</span>
      <input type="file" accept="image/*">
    `;
    const input = slot.querySelector('input');
    input.addEventListener('change', async () => {
      const file = input.files[0];
      if (!file) return;
      const compressed = await compressImage(file);
      photos[key] = compressed;
      let img = slot.querySelector('img');
      if (!img) {
        img = document.createElement('img');
        slot.insertBefore(img, slot.firstChild);
        slot.querySelector('.placeholder')?.remove();
      }
      img.src = URL.createObjectURL(compressed);
    });
    photoGrid.appendChild(slot);
  });

  const productsRowAm = wrap.querySelector('#products-row-am');
  const productsRowPm = wrap.querySelector('#products-row-pm');
  if (products.length === 0) {
    const emptyMsg = `<span style="font-size:13px; color: var(--text-muted);">Keine Produkte angelegt. Füge welche in den Einstellungen hinzu.</span>`;
    productsRowAm.innerHTML = emptyMsg;
    productsRowPm.innerHTML = emptyMsg;
  }
  // productChips: `${productId}:${section}` -> chip element, so a 'BOTH' product
  // gets two independently toggleable chips, one per section.
  const productChips = new Map();
  function buildProductChip(p, section) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip' + (usageFor(p.id)[section] ? ' selected' : '');
    chip.textContent = p.name;
    chip.addEventListener('click', () => {
      const usage = usageFor(p.id);
      usage[section] = !usage[section];
      chip.classList.toggle('selected');
    });
    productChips.set(`${p.id}:${section}`, chip);
    return chip;
  }
  products.forEach((p) => {
    const showAm = p.timeOfDay === 'AM' || p.timeOfDay === 'BOTH' || !p.timeOfDay;
    const showPm = p.timeOfDay === 'PM' || p.timeOfDay === 'BOTH' || !p.timeOfDay;
    if (showAm) productsRowAm.appendChild(buildProductChip(p, 'am'));
    if (showPm) productsRowPm.appendChild(buildProductChip(p, 'pm'));
  });

  const tagsRow = wrap.querySelector('#tags-row');
  const tagChips = new Map();
  tags.forEach((t) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip' + (selectedTagIds.has(t.id) ? ' selected' : '');
    chip.textContent = t.name;
    chip.addEventListener('click', () => {
      if (selectedTagIds.has(t.id)) selectedTagIds.delete(t.id);
      else selectedTagIds.add(t.id);
      chip.classList.toggle('selected');
    });
    tagsRow.appendChild(chip);
    tagChips.set(t.id, chip);
  });

  wrap.querySelector('#copy-products-btn')?.addEventListener('click', () => {
    (lastEntry?.productUsage || []).forEach(({ productId, time }) => {
      const usage = usageFor(productId);
      if (time === 'AM' || time === 'BOTH') usage.am = true;
      if (time === 'PM' || time === 'BOTH') usage.pm = true;
      const amChip = productChips.get(`${productId}:am`);
      if (amChip && usage.am) amChip.classList.add('selected');
      const pmChip = productChips.get(`${productId}:pm`);
      if (pmChip && usage.pm) pmChip.classList.add('selected');
    });
  });

  wrap.querySelector('#copy-tags-btn')?.addEventListener('click', () => {
    (lastEntry?.tagIds || []).forEach((id) => {
      const chip = tagChips.get(id);
      if (chip && !selectedTagIds.has(id)) {
        selectedTagIds.add(id);
        chip.classList.add('selected');
      }
    });
  });

  const { close } = openModal(existing ? 'Eintrag bearbeiten' : 'Neuer Eintrag', wrap);

  wrap.querySelector('#save-entry-btn').addEventListener('click', async () => {
    const productUsageList = [];
    productUsage.forEach(({ am, pm }, productId) => {
      if (!am && !pm) return;
      productUsageList.push({ productId, time: am && pm ? 'BOTH' : am ? 'AM' : 'PM' });
    });

    const entry = {
      id: dateStr,
      date: dateStr,
      day,
      photos,
      notes: wrap.querySelector('#notes-input').value.trim(),
      productUsage: productUsageList,
      tagIds: Array.from(selectedTagIds),
      createdAt: existing?.createdAt
    };
    await db.saveEntry(entry);
    close();
    if (onSaved) onSaved(entry);
  });
}
