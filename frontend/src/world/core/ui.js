// Trimmed from Dioramas src/core/ui.js (MIT).
// Only the preloader and cursor are kept; the gallery's world navigator and
// magnetic-button helper depend on gallery-only modules.
import { gsap } from 'gsap';

export function preloader({ assets, el, onValue, minTime = 900, exit = null }) {
  const t0 = performance.now();
  let shown = 0;
  const state = { v: 0 };
  const tick = () => {
    shown += (assets.progress - shown) * 0.12;
    onValue?.(shown);
    if (!state.done) requestAnimationFrame(tick);
  };
  tick();
  return {
    async finish() {
      const wait = Math.max(0, minTime - (performance.now() - t0));
      await new Promise(r => setTimeout(r, wait));
      state.done = true;
      onValue?.(1);
      if (exit) await exit();
      else if (el) await gsap.to(el, { autoAlpha: 0, duration: 0.9, ease: 'power2.inOut' });
      el?.remove?.();
    },
  };
}

export function cursor({ color = '#fff', blend = 'difference', size = 34, label = true } = {}) {
  if (matchMedia('(pointer: coarse)').matches) return null;
  const root = document.createElement('div');
  root.className = 'tw-cursor';
  root.style.setProperty('--c', color);
  root.style.setProperty('--s', size + 'px');
  root.style.mixBlendMode = blend;
  root.innerHTML =
    '<div class="tw-cursor-ring"><span class="tw-cursor-label"></span></div><div class="tw-cursor-dot"></div>';
  document.body.appendChild(root);
  document.documentElement.classList.add('tw-has-cursor');
  const ring = root.firstElementChild;
  const dot = root.lastElementChild;
  const lab = ring.firstElementChild;
  let x = innerWidth / 2;
  let y = innerHeight / 2;
  let rx = x;
  let ry = y;
  let raf = 0;
  const onMove = e => {
    x = e.clientX;
    y = e.clientY;
  };
  addEventListener('pointermove', onMove, { passive: true });
  const loop = () => {
    rx += (x - rx) * 0.18;
    ry += (y - ry) * 0.18;
    dot.style.transform = `translate3d(${x}px,${y}px,0)`;
    ring.style.transform = `translate3d(${rx}px,${ry}px,0)`;
    raf = requestAnimationFrame(loop);
  };
  loop();
  const api = {
    root,
    set(state, text = '') {
      root.dataset.state = state || '';
      lab.textContent = label ? text : '';
    },
    destroy() {
      cancelAnimationFrame(raf);
      removeEventListener('pointermove', onMove);
      root.remove();
      document.documentElement.classList.remove('tw-has-cursor');
    },
  };
  const onOver = e => {
    const t = e.target.closest?.('a,button,[data-cursor]');
    if (t) api.set(t.dataset.cursor ?? 'link', t.dataset.cursorLabel ?? '');
  };
  const onOut = e => {
    const t = e.target.closest?.('a,button,[data-cursor]');
    if (t && !t.contains(e.relatedTarget)) api.set('');
  };
  document.addEventListener('pointerover', onOver);
  document.addEventListener('pointerout', onOut);
  const destroy = api.destroy;
  api.destroy = () => {
    document.removeEventListener('pointerover', onOver);
    document.removeEventListener('pointerout', onOut);
    destroy();
  };
  return api;
}
