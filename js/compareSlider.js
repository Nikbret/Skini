// Before/after compare slider. Pure DOM widget, no DB access.
// mount(container, beforeSrc, afterSrc) -> returns { setImages(before, after), destroy() }

export function mountCompareSlider(container, beforeSrc, afterSrc) {
  container.innerHTML = '';
  container.classList.add('compare-slider-wrap');

  const imgBefore = document.createElement('img');
  imgBefore.className = 'img-before';
  const imgAfter = document.createElement('img');
  imgAfter.className = 'img-after';
  const handle = document.createElement('div');
  handle.className = 'compare-handle';

  container.appendChild(imgBefore);
  container.appendChild(imgAfter);
  container.appendChild(handle);

  function setImages(before, after) {
    imgBefore.src = before || '';
    imgAfter.src = after || '';
  }
  setImages(beforeSrc, afterSrc);

  let dragging = false;

  function setPosition(clientX) {
    const rect = container.getBoundingClientRect();
    let pct = ((clientX - rect.left) / rect.width) * 100;
    pct = Math.max(0, Math.min(100, pct));
    imgAfter.style.clipPath = `inset(0 0 0 ${pct}%)`;
    handle.style.left = `${pct}%`;
  }

  function onPointerDown(e) {
    dragging = true;
    setPosition(e.touches ? e.touches[0].clientX : e.clientX);
  }
  function onPointerMove(e) {
    if (!dragging) return;
    setPosition(e.touches ? e.touches[0].clientX : e.clientX);
  }
  function onPointerUp() { dragging = false; }

  container.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  container.addEventListener('touchstart', onPointerDown, { passive: true });
  window.addEventListener('touchmove', onPointerMove, { passive: true });
  window.addEventListener('touchend', onPointerUp);

  function destroy() {
    container.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    container.removeEventListener('touchstart', onPointerDown);
    window.removeEventListener('touchmove', onPointerMove);
    window.removeEventListener('touchend', onPointerUp);
  }

  return { setImages, destroy };
}
