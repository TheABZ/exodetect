/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { reduced, onSuspend } from '../motion.mjs';
import { phase } from '../transit/phase.mjs';

// Re-fold each observation around the fitted epoch. Keep the original model,
// axes and export data fixed while a temporary dot layer shows the trial fold.
export function alignment(root) {
  const button = root.querySelector('#sweep');
  const caption = root.querySelector('#sweep-period');
  const host = root.querySelector('#candidate .plot');
  let frame, data, candidate;
  function stop() {
    cancelAnimationFrame(frame);
    frame = null;
    host.querySelector('canvas')?.remove();
    host.classList.remove('aligning');
    button.textContent = 'Sweep to Candidate';
    button.setAttribute('aria-pressed', 'false');
    caption.textContent = candidate ? 'P = ' + candidate.period.toFixed(5) + ' d' : '';
  }
  onSuspend(root, stop);
  window.addEventListener('resize', stop);
  window.addEventListener('themechange', stop);
  button.onclick = () => {
    if (frame != null) return stop();
    const { t, f } = data;
    const { epoch, period } = candidate;
    if (reduced.matches) {
      caption.textContent = 'Aligned · ' + period.toFixed(5) + ' d';
      return;
    }
    const svg = host.querySelector('svg');
    const { X, Y, top, bottom, left, right } = svg.plotArea;
    const canvas = document.createElement('canvas');
    const scale = Math.min(2, devicePixelRatio);
    canvas.width = svg.width.baseVal.value * scale;
    canvas.height = svg.height.baseVal.value * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    ctx.fillStyle = svg.querySelector('path').getAttribute('stroke');
    ctx.globalAlpha = 0.8;
    host.append(canvas);
    host.classList.add('aligning');
    button.textContent = 'Stop sweep';
    button.setAttribute('aria-pressed', 'true');
    const start = performance.now();
    const cycles = (t.at(-1) - t[0]) / period;
    // Begin with about one cycle of accumulated drift on a long baseline.
    const delta = Math.min(0.18, 1.1 / cycles);
    const y = f.map(Y);
    function draw(now) {
      const u = Math.max(0, Math.min(1, (now - start) / 3200));
      if (u >= 1 || !svg.isConnected) return stop();
      const trial = period * (1 + delta * (1 - u) ** 2);
      caption.textContent = 'Preview · ' + trial.toFixed(5) + ' d';
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < t.length; i++) {
        const x = X(phase(t[i], trial, epoch));
        if (x >= left && x <= right && y[i] >= top && y[i] <= bottom)
          ctx.fillRect(x - 1.35, y[i] - 1.35, 2.7, 2.7);
      }
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  };
  return {
    stop,
    set(input, c) {
      data = input;
      candidate = c;
      stop();
    },
  };
}

export function scanner(root) {
  const results = root.querySelector('#results');
  const panel = root.querySelector('#periodogram');
  const readout = document.createElement('div');
  readout.className = 'scan-readout';
  panel.append(readout);
  let frame,
    progress = 0,
    position = 0,
    active = false;
  function stopFrame() {
    cancelAnimationFrame(frame);
    frame = null;
  }
  function render() {
    if (!active || root.hidden || document.hidden || reduced.matches) return;
    position += (progress - position) * 0.38;
    panel.style.setProperty('--scan', position * 100 + '%');
    frame = Math.abs(position - progress) > 0.001 ? requestAnimationFrame(render) : null;
  }
  function resume() {
    if (active && frame == null) render();
  }
  onSuspend(root, stopFrame);
  root.addEventListener('activate', resume);
  document.addEventListener('visibilitychange', resume);
  reduced.addEventListener('change', resume);
  function update(value) {
    progress = value;
    readout.textContent =
      (value <= 0.6 ? 'Box least squares' : 'Lomb–Scargle') + ' · ' + Math.round(value * 100) + '%';
    resume();
  }
  return {
    start() {
      active = true;
      position = 0;
      results.hidden = false;
      results.classList.add('scanning');
      panel.setAttribute('aria-busy', 'true');
      update(0);
    },
    update,
    stop() {
      if (!active) return;
      active = false;
      stopFrame();
      results.classList.remove('scanning');
      results.hidden = true;
      panel.removeAttribute('aria-busy');
    },
  };
}
