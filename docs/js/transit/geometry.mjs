/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { intensity } from './limb-darkening.mjs';
import { granulation, orbitView, skyPosition, stellarColor } from './orbit-3d.mjs';
import { save } from '../export.mjs';
import { onSuspend } from '../motion.mjs';

export function geometryView(panel) {
  const host = panel.querySelector('.plot');
  host.insertAdjacentHTML(
    'beforebegin',
    `<div class="observatory">
 <div class="orbit-stage"><div id="orbit-3d"></div>
 <span class="view-label">Orbital view</span><span id="event-label"></span>
 <div class="event-key"><span>Primary transit</span><span>Secondary eclipse</span></div>
 </div>
 <div class="disc-stage"><span class="view-label">Transit disc</span><span id="temperature"></span></div>
 </div>
 <div class="playback">
 <button id="play" aria-pressed="false">Play</button>
 <div class="speeds" role="group" aria-label="Playback speed">${[0.5, 1, 2].map((s) => `<button data-speed="${s}" aria-pressed="${s === 1}">${s}×</button>`).join('')}</div>
 <input type="range" min="-10000" max="10000" value="0" aria-label="Orbital phase" title="Scrub with left and right arrow keys">
 <span id="phase-readout"></span>
 </div>`,
  );
  const el = (s) => panel.querySelector(s);
  el('.disc-stage').append(host);
  el('.legend').innerHTML = '<span id="crossing"></span><output></output>';
  const slider = el('input'),
    play = el('#play'),
    output = el('output');
  const stage = el('#orbit-3d'),
    label = el('#event-label');
  let model,
    extent,
    span,
    offset = 0,
    frame,
    last,
    speed = 1,
    orbit,
    planet,
    clock;
  function sample(dt) {
    const { x, y, z, flux } = skyPosition(dt, model);
    return [dt, x, y, z, flux];
  }
  function draw(print = false) {
    const light = print || document.documentElement.dataset.theme === 'light';
    const text = light ? '#173750' : '#cce5ff';
    const limb = model.mode === 'limb';
    const b = limb ? model.b : 0,
      p = limb ? model.p : Math.sqrt(model.depth);
    const color = stellarColor(model.teff);
    const stops = Array.from({ length: 65 }, (_, i) => {
      const r = Math.sin((Math.PI * i) / 128);
      const brightness = limb ? intensity(Math.cos((Math.PI * i) / 128), model.u1, model.u2) : 1;
      return `<stop offset="${r}" stop-color="rgb(${color.map((v) => Math.round(v * brightness)).join(',')})"/>`;
    }).join('');
    const arc = Array.from({ length: 121 }, (_, i) => {
      const [, x, y] = sample(extent * (i / 60 - 1));
      return (i ? 'L' : 'M') + (200 + 81 * x) + ' ' + (151 - 81 * y);
    }).join(' ');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const id = print ? 'export-star' : 'transit-star';
    const { x, y, front } = skyPosition(offset, model);
    const silhouette = `<circle class="planet" cx="${200 + 81 * x}" cy="${151 - 81 * y}" r="${81 * p}" fill="#040a15" stroke="#81ecff" stroke-width=".85"/>`;
    Object.entries({
      width: print ? 1200 : '100%',
      height: print ? 840 : '100%',
      viewBox: '0 0 400 280',
      role: 'img',
      'aria-label': 'Projected transit geometry',
      'font-family': 'system-ui',
      'font-size': 13,
      fill: text,
    }).forEach(([k, v]) => svg.setAttribute(k, v));
    svg.innerHTML = `<rect width="400" height="280" fill="${print ? '#FFFFFF' : 'transparent'}"/>
  <defs><radialGradient id="${id}">${stops}</radialGradient>
  <clipPath id="${id}-clip"><circle cx="200" cy="151" r="81"/></clipPath></defs>
  ${!front ? silhouette : ''}
  <circle class="stellar-disc" cx="200" cy="151" r="81" fill="url(#${id})" ${print ? '' : `style="filter:drop-shadow(0 0 18px rgba(${color},.32))"`}/>
  ${
    print
      ? ''
      : `<image x="119" y="70" width="162" height="162" clip-path="url(#${id}-clip)" href="${granulation()}" opacity=".38"/>
  <circle cx="200" cy="151" r="81" fill="none" stroke="rgb(${color.map((v) => (v + 255) / 2)})" stroke-width="1.5"/>
  <path d="M200 40V65 M200 237V254" stroke="${text}" opacity=".65"/>`
  }
  <path d="M16 ${151 - 81 * b}H384" fill="none" stroke="${light ? '#365883' : '#a7ddef'}" stroke-dasharray="4 5"/>
  <path d="${arc}" fill="none" stroke="#245674" stroke-dasharray="4 4" opacity=".85"/>
  <path d="M195 151h10m-5 -5v10" stroke="#763f25"/>
  ${front ? silhouette : ''}
  ${
    print
      ? `<text x="14" y="19">${limb ? 'Circular orbit' : 'Box schematic'} · b = ${b.toFixed(3)}</text>
  <text x="386" y="19" text-anchor="end">Rₚ/R★ = ${p.toFixed(3)}</text>`
      : ''
  }
  <text x="200" y="269" text-anchor="middle" class="clock">Δt = ${(offset * 24).toFixed(3)} h</text>`;
    return svg;
  }
  function move(dt) {
    offset = Math.max(-span, Math.min(span, dt));
    const { x, y, front, event, flux } = skyPosition(offset, model);
    if (planet.dataset.side !== String(front)) {
      planet.dataset.side = String(front);
      if (front) planet.parentNode.append(planet);
      else planet.parentNode.querySelector('.stellar-disc').before(planet);
      planet.setAttribute('stroke', front ? '#81ecff' : '#ffb541');
    }
    planet.setAttribute('cx', 200 + 81 * x);
    planet.setAttribute('cy', 151 - 81 * y);
    clock.textContent = 'Δt = ' + (offset * 24).toFixed(3) + ' h';
    const phase = offset / model.period;
    orbit(phase, event);
    const name =
      event === 'primary'
        ? 'Primary transit'
        : event === 'secondary'
          ? 'Secondary eclipse'
          : 'Out of transit';
    if (label.textContent !== name) {
      label.textContent = name;
      label.dataset.event = event;
    }
    slider.value = (offset / span) * 10000;
    slider.style.setProperty('--pos', 50 + (50 * offset) / span + '%');
    slider.setAttribute('aria-valuetext', 'Phase ' + phase.toFixed(4) + ' · ' + name);
    el('#phase-readout').textContent = 'φ ' + (phase >= 0 ? '+' : '−') + Math.abs(phase).toFixed(4);
    output.textContent = 'F = ' + flux.toFixed(6);
    document.querySelector('#phase-fold svg')?.markOffset?.(offset);
  }
  function paint() {
    el('#temperature').textContent = model.teff + ' K';
    delete stage.dataset.event;
    orbit = orbitView(stage, model);
    host.replaceChildren(draw());
    planet = host.querySelector('.planet');
    clock = host.querySelector('.clock');
    move(offset);
  }
  function pause() {
    cancelAnimationFrame(frame);
    frame = null;
    play.textContent = 'Play';
    play.setAttribute('aria-pressed', 'false');
  }
  function scrub(dt) {
    pause();
    move(dt);
  }
  function tick(now) {
    const interval = span === model.period / 2 ? 24000 : 8000;
    const next = offset + 2 * span * (((speed * (now - last)) / interval) % 1);
    last = now;
    move(next > span ? next - 2 * span : next);
    frame = requestAnimationFrame(tick);
  }
  play.onclick = () => {
    if (frame != null) return pause();
    last = performance.now();
    play.textContent = 'Pause';
    play.setAttribute('aria-pressed', 'true');
    frame = requestAnimationFrame(tick);
  };
  for (const button of panel.querySelectorAll('[data-speed]')) {
    button.onclick = () => {
      speed = Number(button.dataset.speed);
      for (const item of panel.querySelectorAll('[data-speed]'))
        item.setAttribute('aria-pressed', item === button);
    };
  }
  slider.oninput = () => scrub((span * slider.value) / 10000);
  const root = panel.closest('#lab-transit');
  document.addEventListener('keydown', (e) => {
    if (root.hidden || e.altKey || e.metaKey || e.ctrlKey || document.querySelector('dialog[open]'))
      return;
    if (e.target !== slider && e.target.matches('input,textarea,select,[contenteditable]')) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    scrub(offset + (e.key === 'ArrowRight' ? 1 : -1) * span * (e.shiftKey ? 0.05 : 0.005));
  });
  onSuspend(root, pause);
  window.addEventListener('themechange', paint);
  for (const button of panel.querySelectorAll('[data-format]')) {
    button.onclick = () => {
      const rows = Array.from({ length: 401 }, (_, i) => sample(extent * (i / 200 - 1)));
      save(
        button.dataset.format,
        'geometry',
        { fields: ['offset_d', 'x_Rstar', 'y_Rstar', 'separation_Rstar', 'model_flux'], rows },
        () => draw(true),
      ).catch((e) => alert(e.message));
    };
  }
  return {
    scrub,
    offset: () => offset,
    temperature(teff) {
      if (model && model.teff !== teff) {
        model.teff = teff;
        paint();
      }
    },
    reset(state, zoom) {
      const keepPhase =
        model &&
        model.mode === state.mode &&
        model.period === state.period &&
        model.epoch === state.epoch &&
        zoom === model.zoom;
      if (!keepPhase) pause();
      model = { ...state, zoom };
      extent =
        model.mode === 'limb'
          ? (model.period * Math.asin(1.75 / model.a)) / (2 * Math.PI)
          : Math.min(0.875 * model.duration, model.period / 2);
      span = zoom ? extent : model.period / 2;
      if (!keepPhase) offset = 0;
      paint();
      return span;
    },
  };
}
