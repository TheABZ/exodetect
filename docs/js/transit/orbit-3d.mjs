/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { projection, transitFlux } from './limb-darkening.mjs';

const tau = 2 * Math.PI;
const clamp = (x) => Math.max(0, Math.min(1, x));

// Illustrative color anchors, independent of the photometric intensity law.
export function stellarColor(kelvin) {
  const gold = [255, 199, 100];
  const end = kelvin < 5800 ? [255, 101, 54] : [180, 215, 255];
  const f = clamp(Math.abs(kelvin - 5800) / (kelvin < 5800 ? 2800 : 3200));
  return gold.map((v, i) => Math.round(v + (end[i] - v) * f));
}

export function skyPosition(t, m) {
  const limb = m.mode === 'limb';
  // A wide box may exceed half an orbit. Preserve its fitted edges even
  // when there is no physical counterpart for such a long transit.
  const front = Math.abs(t) <= Math.max(m.period / 4, m.duration / 2);
  // Box mode uses a linear, central chord, mirrored at superior conjunction.
  const local = front ? t : Math.sign(t) * (m.period / 2 - Math.abs(t));
  const x = (2 * local) / m.duration;
  const pos = limb ? projection(t, m) : { x, y: 0, z: Math.abs(x), front };
  const overlap = limb ? pos.z < 1 + m.p : m.depth > 0 && pos.z < 1;
  const event = overlap ? (pos.front ? 'primary' : 'secondary') : '';
  const flux = limb ? transitFlux(t, m) : event === 'primary' ? 1 - m.depth : 1;
  return { ...pos, event, flux };
}

// Rotate the circular orbit about its normal for the cutaway camera.
// Inclination still follows cos(i) = b/a. Event tests use the observer frame.
export function orbitPoint(phase, model) {
  const elevation = 0.34 + (model.mode === 'limb' ? Math.asin(model.b / model.a) : 0);
  const theta = phase * tau + 0.47;
  const r = Math.min(227, 112 / Math.sin(elevation));
  const x = r * Math.sin(theta),
    y = r * Math.sin(elevation) * Math.cos(theta);
  const roll = -0.224;
  return {
    x: 280 + x * Math.cos(roll) - y * Math.sin(roll),
    y: 150 + x * Math.sin(roll) + y * Math.cos(roll),
    depth: Math.cos(elevation) * Math.cos(theta),
  };
}

function randomSequence() {
  let seed = 709;
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Bake several scales of granulation once. The translucent texture is purely
// illustrative and is excluded from the calibrated disk export.
let texture;
export function granulation() {
  if (texture) return texture;
  const canvas = document.createElement('canvas');
  const n = (canvas.width = canvas.height = 384);
  const ctx = canvas.getContext('2d');
  const rand = randomSequence();
  const field = new Float32Array(n * n);
  for (const size of [2, 4, 8, 16, 32]) {
    const width = n / size + 1;
    const noise = Float32Array.from({ length: width * width }, () => rand() - 0.5);
    for (let i = 0; i < field.length; i++) {
      const x = (i % n) / size,
        y = Math.floor(i / n) / size;
      const j = Math.floor(y) * width + Math.floor(x);
      const mix = (k) => noise[k] + (noise[k + 1] - noise[k]) * (x % 1);
      field[i] += (mix(j) * (1 - (y % 1)) + mix(j + width) * (y % 1)) / size ** 0.27;
    }
  }
  const img = ctx.createImageData(n, n);
  field.forEach((v, i) => {
    const c = v > 0 ? 255 : 0;
    img.data.set([c, c, c, Math.min(106, Math.abs(v) * 107)], i * 4);
  });
  ctx.putImageData(img, 0, 0);
  texture = canvas.toDataURL();
  return texture;
}

export function orbitView(host, m) {
  const color = stellarColor(m.teff);
  const tone = 'rgb(' + color + ')';
  const rand = randomSequence();
  const backdrop = Array.from(
    { length: 290 },
    () =>
      `<circle cx="${rand() * 560}" cy="${rand() * 300}" r="${0.2 + rand() ** 4}" opacity="${0.22 + 0.65 * rand()}"/>`,
  ).join('');
  const point = (q) => {
    const { x, y } = orbitPoint(q, m);
    return x.toFixed(2) + ' ' + y.toFixed(2);
  };
  const ring = (start, end, n = 100) =>
    'M' + Array.from({ length: n + 1 }, (_, i) => point(start + (i * (end - start)) / n)).join('L');
  const ticks = Array.from({ length: 120 }, (_, i) => {
    const { x, y } = orbitPoint(i / 120, m);
    const scale = i % 10 === 0 ? 1.065 : 1.023;
    return 'M' + x + ' ' + y + 'l' + (x - 280) * (scale - 1) + ' ' + (y - 150) * (scale - 1);
  }).join('');
  const corona = Array.from({ length: 480 }, () => {
    const a = rand() * tau,
      r = 42 + rand() ** 3 * 26;
    return (
      'M' +
      41 * Math.cos(a) +
      ' ' +
      41 * Math.sin(a) +
      'L' +
      r * Math.cos(a + 0.012) +
      ' ' +
      r * Math.sin(a + 0.012)
    );
  }).join('');
  const side = 0.25 - 0.47 / tau;
  const contact = (phase, ink) =>
    `<circle cx="${orbitPoint(phase, m).x}" cy="${orbitPoint(phase, m).y}" r="3" stroke="${ink}" fill="#061323" stroke-width="1.5"/>`;
  const light = document.documentElement.dataset.theme === 'light';
  const line = light ? '#236594' : '#70ceef';
  const ink = light ? '#214867' : '#c1def9';
  host.innerHTML = `<svg role="img" aria-label="Oblique view of the circular orbit" viewBox="0 0 560 300" width="100%" height="100%">
 <defs>
 <radialGradient id="corona"><stop stop-color="${tone}" stop-opacity=".84"/><stop offset=".35" stop-color="${tone}" stop-opacity=".49"/><stop offset=".6" stop-color="${tone}" stop-opacity=".10"/><stop offset="1" stop-color="${tone}" stop-opacity="0"/></radialGradient>
 <radialGradient id="photosphere" cx=".45" cy=".43" r=".56">
 <stop stop-color="rgb(${color.map((v) => v + (255 - v) * 0.77)})"/><stop offset=".58" stop-color="${tone}"/><stop offset=".94" stop-color="rgb(${color.map((v, i) => v * [1, 0.66 + 0.34 * clamp((m.teff - 5800) / 3200), 0.46 + 0.54 * clamp((m.teff - 5800) / 3200)][i])})"/><stop offset="1" stop-color="${tone}"/></radialGradient>
 <radialGradient id="night-side" cx=".42" cy=".82" r=".84">
 <stop stop-color="#020818"/><stop offset=".72" stop-color="#0b2540"/><stop offset=".93" stop-color="#4da5c8"/><stop offset="1" stop-color="#e1faff"/></radialGradient>
 <radialGradient id="passage"><stop stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient>
 <clipPath id="photo"><circle r="42"/></clipPath>
 </defs>
 <g fill="${ink}">${backdrop}</g>
 <g fill="none" stroke="${line}">
 <path d="${ticks}" opacity=".45"/>
 <path d="M${point(0)}L${point(0.5)} M${point(0.25)}L${point(-0.25)}" stroke-dasharray="3 6" opacity=".32"/>
 <path d="${ring(side, side + 0.5)}" stroke-width="1.4" opacity=".6"/>
 <path d="${ring(side - 0.5, side)}" stroke-width="1.6"/>
 </g>
 <g transform="translate(280 150)">
 <circle r="130" fill="url(#corona)"/>
 <path stroke="${tone}" opacity=".12" stroke-width=".75" d="${corona}"/>
 <circle r="42" fill="url(#photosphere)" stroke="#fff5cb" stroke-width="1.5"/>
 <image x="-42" y="-42" width="84" height="84" href="${granulation()}" clip-path="url(#photo)" opacity=".66"/>
 </g>
 ${skyPosition(0, m).event ? contact(0, '#57efff') + contact(0.5, '#ffb64f') : ''}
 <g class="orbiter">
 <circle class="aura" r="29" fill="url(#passage)"/>
 <circle fill="url(#night-side)" r="10.5" stroke="currentColor" stroke-width="1.2"/>
 <circle r="15.5" fill="none" stroke="currentColor" stroke-opacity=".68"/>
 </g>
 </svg>`;
  const planet = host.querySelector('.orbiter');
  const aura = host.querySelector('.aura');
  return (phase, event) => {
    const { x, y, depth } = orbitPoint(phase, m);
    const angle = (Math.atan2(y - 150, x - 280) * 180) / Math.PI - 90;
    planet.setAttribute(
      'transform',
      `translate(${x} ${y}) rotate(${angle}) scale(${1 + depth * 0.19})`,
    );
    if (host.dataset.event !== event) {
      host.dataset.event = event;
      const color = event === 'primary' ? '#49efff' : event === 'secondary' ? '#ffb541' : line;
      planet.setAttribute('color', color);
      host.querySelector('#passage').setAttribute('color', color);
      aura.setAttribute('opacity', event ? 1 : 0.18);
    }
  };
}
