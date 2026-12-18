/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
export const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// A single lifetime for each lab's moving parts, including in-flight demos.
export function onSuspend(root, stop) {
  const check = () => {
    if (root.hidden || document.hidden || reduced.matches) stop();
  };
  document.addEventListener('labchange', check);
  document.addEventListener('visibilitychange', check);
  reduced.addEventListener('change', check);
}

export function atmosphere() {
  const canvas = document.getElementById('starfield');
  const ctx = canvas.getContext('2d');
  let frame,
    last = 0,
    distance = 0,
    stars = [];
  function paint() {
    const { width: w, height: h } = canvas;
    ctx.clearRect(0, 0, w, h);
    for (const [x, y, z] of stars) {
      ctx.fillStyle = z > 1.3 ? '#d4eeff' : '#75b5e9';
      ctx.beginPath();
      ctx.arc(
        (x + distance * z) % w,
        (y + distance * z * 0.25) % h,
        0.32 + 0.52 * z,
        0,
        2 * Math.PI,
      );
      ctx.fill();
    }
  }
  function tick(now) {
    if (now - last >= 95) {
      distance += Math.min(150, now - last) * 0.002;
      last = now;
      paint();
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (document.hidden || document.documentElement.dataset.theme === 'light') return;
    paint();
    if (!reduced.matches) frame = requestAnimationFrame(tick);
  }
  function resize() {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    stars = Array.from({ length: Math.min(480, (innerWidth * innerHeight) / 3200) }, () => [
      Math.random() * innerWidth,
      Math.random() * innerHeight,
      Math.random() * 1.7,
    ]);
    sync();
  }
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('themechange', sync);
  reduced.addEventListener('change', sync);
  window.addEventListener('resize', resize);
  resize();

  // Only mark values which changed, even when a panel replaces all its tiles.
  const previous = new WeakMap();
  new MutationObserver((records) => {
    for (const { target } of records) {
      if (!target.classList?.contains('metrics')) continue;
      const values = Array.from(target.children, (tile) => tile.textContent);
      const old = previous.get(target);
      if (old && !reduced.matches && !target.closest('[hidden]')) {
        for (const [i, text] of values.entries()) {
          if (old[i] === text) continue;
          const tile = target.children[i];
          tile.classList.add('changed');
          requestAnimationFrame(() =>
            requestAnimationFrame(() => tile.classList.remove('changed')),
          );
        }
      }
      previous.set(target, values);
    }
  }).observe(document.querySelector('main'), { childList: true, subtree: true });
}
