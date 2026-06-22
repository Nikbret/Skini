import { db } from '../db.js';
import { openModal, confirmDialog } from '../modal.js';

const TIME_OF_DAY_OPTIONS = [
  { value: 'AM', label: 'AM' },
  { value: 'PM', label: 'PM' },
  { value: 'BOTH', label: 'Beides' }
];

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  while (bytes >= 1024 && i < units.length - 1) { bytes /= 1024; i++; }
  return `${bytes.toFixed(1)} ${units[i]}`;
}

// Renders AM/PM/Beides toggle chips into `container`, returns a getter for the selected value.
function mountTimeOfDayChips(container, selected = 'BOTH') {
  let current = selected;
  container.innerHTML = '';
  const chips = TIME_OF_DAY_OPTIONS.map(({ value, label }) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip' + (value === current ? ' selected' : '');
    chip.textContent = label;
    chip.addEventListener('click', () => {
      current = value;
      chips.forEach((c) => c.classList.remove('selected'));
      chip.classList.add('selected');
    });
    container.appendChild(chip);
    return chip;
  });
  return () => current;
}

export async function renderSettings(container) {
  const products = await db.getAllProducts();
  const tags = await db.getAllTags();
  const startDate = await db.getStartDate();
  const estimate = await db.getStorageEstimate();

  container.innerHTML = `
    <div class="top-bar"><h2>Einstellungen</h2></div>

    <div class="settings-section">
      <h3>Produkte</h3>
      <div id="products-list"></div>
      <div style="margin-top:8px;">
        <input type="text" id="new-product-name" placeholder="Produktname" style="margin-bottom:8px;">
        <div class="chip-row" id="new-product-time"></div>
        <button class="btn btn-primary btn-block" id="add-product-btn" style="margin-top:8px;">+ Produkt hinzufügen</button>
      </div>
    </div>

    <div class="settings-section">
      <h3>Symptom-Tags</h3>
      <div id="tags-list"></div>
      <div style="display:flex; gap:8px; margin-top:8px;">
        <input type="text" id="new-tag-name" placeholder="Tag-Name">
        <button class="btn btn-primary" id="add-tag-btn">+</button>
      </div>
    </div>

    <div class="settings-section">
      <h3>Startdatum</h3>
      <div class="warning">Achtung: Das Ändern des Startdatums berechnet alle Day-Nummern neu für alle Einträge.</div>
      <div style="display:flex; gap:8px;">
        <input type="date" id="start-date-input" value="${startDate}">
        <button class="btn btn-secondary" id="save-start-date-btn">Speichern</button>
      </div>
    </div>

    <div class="settings-section">
      <h3>Daten</h3>
      <button class="btn btn-secondary btn-block" id="export-btn" style="margin-bottom:10px;">Daten exportieren (ZIP)</button>
      <label class="btn btn-secondary btn-block" style="text-align:center; display:block;">
        Daten importieren (ZIP)
        <input type="file" accept=".zip" id="import-input" style="display:none;">
      </label>
      ${estimate ? `<p style="margin-top:10px; font-size:13px;">Speicherverbrauch: ${formatBytes(estimate.usage)} von ${formatBytes(estimate.quota)}</p>` : ''}
    </div>
  `;

  // ---------- Products ----------
  const productsList = container.querySelector('#products-list');
  const timeOfDayLabel = (value) => TIME_OF_DAY_OPTIONS.find((o) => o.value === value)?.label || 'Beides';

  function drawProducts(list) {
    productsList.innerHTML = '';
    list.forEach((p) => {
      const row = document.createElement('div');
      row.className = 'list-item';
      row.innerHTML = `
        <span>${p.name} <span class="badge">${timeOfDayLabel(p.timeOfDay)}</span></span>
        <div class="actions">
          <button class="icon-btn" data-action="edit">✏️</button>
          <button class="icon-btn" data-action="delete">🗑️</button>
        </div>
      `;
      row.querySelector('[data-action="edit"]').addEventListener('click', () => openEditProductModal(p));
      row.querySelector('[data-action="delete"]').addEventListener('click', async () => {
        const ok = await confirmDialog(`Produkt "${p.name}" löschen?`);
        if (ok) {
          await db.deleteProduct(p.id);
          drawProducts(await db.getAllProducts());
        }
      });
      productsList.appendChild(row);
    });
  }
  drawProducts(products);

  function openEditProductModal(product) {
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="field">
        <label>Produktname</label>
        <input type="text" id="edit-product-name" value="${product.name}">
      </div>
      <div class="field">
        <label>Zeitpunkt</label>
        <div class="chip-row" id="edit-product-time"></div>
      </div>
      <button class="btn btn-primary btn-block" id="edit-product-save">Speichern</button>
    `;
    const getTime = mountTimeOfDayChips(wrap.querySelector('#edit-product-time'), product.timeOfDay || 'BOTH');
    const { close } = openModal('Produkt bearbeiten', wrap);
    wrap.querySelector('#edit-product-save').addEventListener('click', async () => {
      const name = wrap.querySelector('#edit-product-name').value.trim();
      if (!name) return;
      await db.updateProduct({ ...product, name, timeOfDay: getTime() });
      close();
      drawProducts(await db.getAllProducts());
    });
  }

  let getNewProductTime = mountTimeOfDayChips(container.querySelector('#new-product-time'), 'BOTH');

  container.querySelector('#add-product-btn').addEventListener('click', async () => {
    const input = container.querySelector('#new-product-name');
    const name = input.value.trim();
    if (!name) return;
    await db.addProduct({ name, timeOfDay: getNewProductTime() });
    input.value = '';
    getNewProductTime = mountTimeOfDayChips(container.querySelector('#new-product-time'), 'BOTH');
    drawProducts(await db.getAllProducts());
  });

  // ---------- Tags ----------
  const tagsList = container.querySelector('#tags-list');
  function drawTags(list) {
    tagsList.innerHTML = '';
    list.forEach((t) => {
      const row = document.createElement('div');
      row.className = 'list-item';
      row.innerHTML = `<span>${t.name}</span><div class="actions"><button class="icon-btn" data-id="${t.id}">🗑️</button></div>`;
      row.querySelector('button').addEventListener('click', async () => {
        const ok = await confirmDialog(`Tag "${t.name}" löschen?`);
        if (ok) {
          await db.deleteTag(t.id);
          drawTags(await db.getAllTags());
        }
      });
      tagsList.appendChild(row);
    });
  }
  drawTags(tags);

  container.querySelector('#add-tag-btn').addEventListener('click', async () => {
    const input = container.querySelector('#new-tag-name');
    const name = input.value.trim();
    if (!name) return;
    await db.addTag({ name });
    input.value = '';
    drawTags(await db.getAllTags());
  });

  // ---------- Start date ----------
  container.querySelector('#save-start-date-btn').addEventListener('click', async () => {
    const newDate = container.querySelector('#start-date-input').value;
    if (!newDate) return;
    const ok = await confirmDialog('Startdatum wirklich ändern? Alle Day-Nummern werden neu berechnet.');
    if (ok) {
      await db.setStartDate(newDate);
      const entries = await db.getAllEntries();
      const { dayNumberFor } = await import('../dateUtils.js');
      for (const entry of entries) {
        entry.day = dayNumberFor(entry.date, newDate);
        await db.saveEntry(entry);
      }
      alert('Startdatum gespeichert. Day-Nummern wurden aktualisiert.');
    }
  });

  // ---------- Export ----------
  container.querySelector('#export-btn').addEventListener('click', async () => {
    await exportData();
  });

  // ---------- Import ----------
  container.querySelector('#import-input').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const existingEntries = await db.getAllEntries();
    let mode = 'merge';
    if (existingEntries.length > 0) {
      const overwrite = await confirmDialog(
        'Es sind bereits Daten vorhanden. OK = vorhandene Einträge überschreiben (bei gleichem Datum), Abbrechen = zusammenführen ohne Löschen.'
      );
      mode = overwrite ? 'overwrite' : 'merge';
    }
    await importData(file, mode);
    alert('Import abgeschlossen.');
    location.reload();
  });
}

async function exportData() {
  const JSZip = window.JSZip;
  const zip = new JSZip();
  const entries = await db.getAllEntries();
  const products = await db.getAllProducts();
  const tags = await db.getAllTags();
  const startDate = await db.getStartDate();

  const meta = {
    startDate,
    products,
    tags,
    entries: entries.map((e) => ({
      id: e.id, date: e.date, day: e.day, notes: e.notes,
      productUsage: e.productUsage, tagIds: e.tagIds,
      createdAt: e.createdAt, updatedAt: e.updatedAt,
      photoFiles: {}
    }))
  };

  for (const entry of entries) {
    const metaEntry = meta.entries.find((m) => m.id === entry.id);
    for (const key of ['front', 'left', 'right']) {
      const blob = entry.photos?.[key];
      if (blob) {
        const filename = `day-${String(entry.day).padStart(3, '0')}-${key}.jpg`;
        zip.file(`photos/${filename}`, blob);
        metaEntry.photoFiles[key] = filename;
      }
    }
  }

  zip.file('data.json', JSON.stringify(meta, null, 2));
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `skini-export-${new Date().toISOString().slice(0, 10)}.zip`;
  a.click();
  URL.revokeObjectURL(url);
}

async function importData(file, mode) {
  const JSZip = window.JSZip;
  const zip = await JSZip.loadAsync(file);
  const dataFile = zip.file('data.json');
  if (!dataFile) throw new Error('Ungültige Export-Datei: data.json fehlt.');
  const meta = JSON.parse(await dataFile.async('string'));

  if (mode === 'overwrite') {
    await db.clearAllEntries();
  }

  await db.setStartDate(meta.startDate);

  const existingProducts = await db.getAllProducts();
  const existingProductNames = new Set(existingProducts.map((p) => p.name));
  for (const p of meta.products || []) {
    if (!existingProductNames.has(p.name)) {
      await db.addProduct({ name: p.name, category: p.category, timeOfDay: p.timeOfDay || 'BOTH' });
    }
  }

  const existingTags = await db.getAllTags();
  const existingTagNames = new Set(existingTags.map((t) => t.name));
  for (const t of meta.tags || []) {
    if (!existingTagNames.has(t.name)) await db.addTag({ name: t.name });
  }

  const refreshedProducts = await db.getAllProducts();
  const refreshedTags = await db.getAllTags();
  const productNameToId = new Map(refreshedProducts.map((p) => [p.name, p.id]));
  const tagNameToId = new Map(refreshedTags.map((t) => [t.name, t.id]));
  const oldProductIdToName = new Map((meta.products || []).map((p) => [p.id, p.name]));
  const oldTagIdToName = new Map((meta.tags || []).map((t) => [t.id, t.name]));

  for (const entryMeta of meta.entries || []) {
    const photos = {};
    for (const key of ['front', 'left', 'right']) {
      const filename = entryMeta.photoFiles?.[key];
      if (filename) {
        const f = zip.file(`photos/${filename}`);
        if (f) photos[key] = await f.async('blob');
      }
    }
    // Backward-compat: exports from before the AM/PM feature only have a flat
    // productIds array. Treat those as 'BOTH' so nothing is lost on import.
    const sourceProductUsage = entryMeta.productUsage
      || (entryMeta.productIds || []).map((productId) => ({ productId, time: 'BOTH' }));

    const productUsage = sourceProductUsage
      .map(({ productId, time }) => ({ productId: productNameToId.get(oldProductIdToName.get(productId)), time }))
      .filter((u) => u.productId !== undefined);
    const tagIds = (entryMeta.tagIds || [])
      .map((oldId) => tagNameToId.get(oldTagIdToName.get(oldId)))
      .filter((id) => id !== undefined);

    await db.saveEntry({
      id: entryMeta.id,
      date: entryMeta.date,
      day: entryMeta.day,
      notes: entryMeta.notes,
      photos,
      productUsage,
      tagIds,
      createdAt: entryMeta.createdAt
    });
  }
}
