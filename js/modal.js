// Lightweight modal sheet helper, shared across pages.
const root = document.getElementById('modal-root');

export function openModal(title, contentEl, { onClose, dismissable = true } = {}) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';

  const sheet = document.createElement('div');
  sheet.className = 'modal-sheet';

  const header = document.createElement('div');
  header.className = 'modal-header';
  header.innerHTML = `<h2>${title}</h2>`;
  if (dismissable) {
    const closeBtn = document.createElement('button');
    closeBtn.textContent = '✕';
    closeBtn.setAttribute('aria-label', 'Schließen');
    closeBtn.addEventListener('click', close);
    header.appendChild(closeBtn);
  }

  sheet.appendChild(header);
  sheet.appendChild(contentEl);
  overlay.appendChild(sheet);
  root.appendChild(overlay);

  function close() {
    overlay.remove();
    if (onClose) onClose();
  }

  if (dismissable) {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });
  }

  return { close, sheet };
}

export function confirmDialog(message) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <p style="color: var(--text); margin-bottom: 20px;">${message}</p>
      <div style="display:flex; gap:10px;">
        <button class="btn btn-secondary btn-block" id="confirm-cancel">Abbrechen</button>
        <button class="btn btn-danger btn-block" id="confirm-ok">Bestätigen</button>
      </div>
    `;
    const { close } = openModal('Bitte bestätigen', wrap);
    wrap.querySelector('#confirm-cancel').addEventListener('click', () => { close(); resolve(false); });
    wrap.querySelector('#confirm-ok').addEventListener('click', () => { close(); resolve(true); });
  });
}
