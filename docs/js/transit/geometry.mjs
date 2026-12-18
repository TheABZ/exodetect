import { intensity, projection, transitFlux } from './limb-darkening.mjs';
import { save } from '../export.mjs';

export function geometryView(panel) {
  const host = panel.querySelector('.plot');
  const slider = panel.querySelector('input');
  const play = panel.querySelector('#play');
  const output = panel.querySelector('output');
  let model,
    extent,
    offset = 0,
    frame,
    last;
  function sample(dt) {
    if (model.mode === 'limb') {
      const { x, y, z } = projection(dt, model);
      return [dt, x, y, z, transitFlux(dt, model)];
    }
    const x = (2 * dt) / model.duration;
    return [dt, x, 0, Math.abs(x), Math.abs(x) < 1 ? 1 - model.depth : 1];
  }
  function draw(print = false) {
    const light = print || document.documentElement.dataset.theme === 'light';
    const text = light ? '#173750' : '#cce5ff';
    const limb = model.mode === 'limb';
    const b = limb ? model.b : 0,
      p = limb ? model.p : Math.sqrt(model.depth);
    const stops = Array.from({ length: 65 }, (_, i) => {
      const r = Math.sin((Math.PI * i) / 128);
      const brightness = limb ? intensity(Math.cos((Math.PI * i) / 128), model.u1, model.u2) : 1;
      return `<stop offset="${r}" stop-color="rgb(${[255, 198, 109].map((v) => Math.round(v * brightness)).join(',')})"/>`;
    }).join('');
    const arc = Array.from({ length: 121 }, (_, i) => {
      const [, x, y] = sample(extent * (i / 60 - 1));
      return (i ? 'L' : 'M') + (200 + 81 * x) + ' ' + (155 - 81 * y);
    }).join(' ');
    const [, x, y] = sample(offset);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const id = print ? 'export-star' : 'transit-star';
    Object.entries({
      width: print ? 1200 : '100%',
      height: print ? 840 : '100%',
      viewBox: '0 0 400 280',
      role: 'img',
      'aria-label': 'Projected transit geometry',
      'font-family': 'system-ui',
      'font-size': 12,
      fill: text,
    }).forEach(([k, v]) => svg.setAttribute(k, v));
    svg.innerHTML = `<rect width="400" height="280" fill="${light ? '#FFFFFF' : '#0B1626'}"/>
 <defs><radialGradient id="${id}">${stops}</radialGradient></defs>
 <circle cx="200" cy="155" r="81" fill="url(#${id})"/>
 <path d="M20 ${155 - 81 * b}H380" fill="none" stroke="${light ? '#365883' : '#89b9e1'}" stroke-dasharray="5 5"/>
 <path d="${arc}" fill="none" stroke="#398693" opacity=".8"/>
 <path d="M195 155h10m-5 -5v10" stroke="#763f25"/>
 <circle class="planet" cx="${200 + 81 * x}" cy="${155 - 81 * y}" r="${81 * p}" fill="#071022" stroke="#8ab2d8" stroke-width=".7"/>
 <text x="14" y="19">${limb ? 'Circular orbit' : 'Box schematic'} · b = ${b.toFixed(3)}</text>
 <text x="386" y="19" text-anchor="end">Rₚ/R★ = ${p.toFixed(3)}</text>
 <text x="200" y="266" text-anchor="middle" class="clock">Δt = ${(offset * 24).toFixed(3)} h</text>`;
    return svg;
  }
  function move(dt) {
    offset = Math.max(-extent, Math.min(extent, dt));
    const [, x, y, , flux] = sample(offset);
    const planet = host.querySelector('.planet');
    planet.setAttribute('cx', 200 + 81 * x);
    planet.setAttribute('cy', 155 - 81 * y);
    host.querySelector('.clock').textContent = 'Δt = ' + (offset * 24).toFixed(3) + ' h';
    slider.value = (offset / extent) * 1000;
    slider.style.setProperty('--pos', 50 + (50 * offset) / extent + '%');
    output.textContent = 'F = ' + flux.toFixed(6);
    document.querySelector('#phase-fold svg')?.markOffset?.(offset);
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
    const next = offset + (extent * (now - last)) / 4000;
    last = now;
    move(next > extent ? -extent : next);
    frame = requestAnimationFrame(tick);
  }
  play.onclick = () => {
    if (frame) return pause();
    last = performance.now();
    play.textContent = 'Pause';
    play.setAttribute('aria-pressed', 'true');
    frame = requestAnimationFrame(tick);
  };
  slider.oninput = () => scrub((extent * slider.value) / 1000);
  document.addEventListener('labchange', pause);
  document.addEventListener('visibilitychange', pause);
  window.addEventListener('themechange', () => host.replaceChildren(draw()));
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
    reset(state) {
      model = { ...state };
      extent =
        model.mode === 'limb'
          ? (model.period * Math.asin(1.75 / model.a)) / (2 * Math.PI)
          : Math.min(0.875 * model.duration, model.period / 2);
      host.replaceChildren(draw());
      scrub(0);
      return {
        extent,
        curve: Array.from({ length: 401 }, (_, i) => {
          const dt = extent * (i / 200 - 1);
          return [dt, sample(dt)[4]];
        }),
      };
    },
  };
}
