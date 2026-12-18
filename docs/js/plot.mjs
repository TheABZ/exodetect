import { save } from './export.mjs';
const ns = 'http://www.w3.org/2000/svg';
const night = {
  blue: '#56C6FA',
  green: '#4CE5CC',
  gold: '#E6A45D',
  purple: '#B6A1FB',
  text: '#A4B9D1',
  grid: '#23344A',
  bg: '#081423',
};
const day = {
  blue: '#1265A2',
  green: '#00745E',
  gold: '#AB5504',
  purple: '#7247AF',
  text: '#1A3046',
  grid: '#D8E1EB',
  bg: '#FFFFFF',
};
function ticks(min, max, count) {
  const step = (max - min) / count;
  const unit = 10 ** Math.floor(Math.log10(step));
  const size = [1, 2, 2.5, 5, 10].find((x) => x * unit >= step) * unit;
  const first = Math.ceil(min / size - 1e-9);
  return Array.from({ length: Math.floor(max / size + 1e-9) - first + 1 }, (_, i) =>
    Number(((first + i) * size).toPrecision(10)),
  );
}
function bounds(series, index, zero) {
  let min = zero ? 0 : Infinity,
    max = zero ? 0 : -Infinity;
  for (const { data } of series)
    for (const row of data) {
      const n = row[index];
      if (Number.isFinite(n)) {
        min = Math.min(min, n);
        max = Math.max(max, n);
      }
    }
  if (!Number.isFinite(min)) return [0, 1];
  const pad = min === max ? 0.01 : (max - min) * (index ? 0.09 : 0.015);
  return [min - pad, max + pad];
}
const fmt = (x) => (Math.abs(x) >= 1e5 ? x.toExponential(2) : Number(x.toPrecision(7)).toString());
function draw(config, width, print = false) {
  const { series, x, y, title, select, labels, marker, domain, range, zero } = config;
  const palette = print || document.documentElement.dataset.theme === 'light' ? day : night;
  const height = print ? 560 : width < 480 ? 241 : 267;
  const top = print ? 88 : 16,
    right = width - (print ? 36 : 21),
    left = print ? 108 : 71,
    bottom = height - (print ? 65 : 47);
  const [xmin, xmax] = domain || bounds(series, 0);
  const [ymin, ymax] = range || bounds(series, 1, zero);
  const X = (x) => left + ((right - left) * (x - xmin)) / (xmax - xmin);
  const Y = (y) => bottom - ((bottom - top) * (y - ymin)) / (ymax - ymin);
  const size = print ? 16 : 11;
  function add(tag, attrs, label, parent = svg) {
    const node = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (label !== undefined) node.textContent = label;
    parent?.append(node);
    return node;
  }
  const svg = add(
    'svg',
    {
      width,
      height,
      viewBox: `0 0 ${width} ${height}`,
      role: 'img',
      'aria-label': title,
      'font-family': 'Arial, sans-serif',
      'font-size': size,
      fill: palette.text,
    },
    undefined,
    null,
  );
  add('rect', { width, height, fill: palette.bg });
  const text = (x, y, s, attrs = {}) => add('text', { x, y, 'text-anchor': 'middle', ...attrs }, s);
  const line = (x1, y1, x2, y2, stroke = palette.grid, attrs = {}) =>
    add('line', { x1, y1, x2, y2, stroke, ...attrs });
  if (print) {
    text(left, 34, title, { 'text-anchor': 'start', 'font-size': 24, 'font-weight': 600 });
    text(right, 34, 'ExoDetect', { 'text-anchor': 'end' });
    let cursor = left;
    for (const s of series) {
      line(cursor, 60, cursor + 22, 60, palette[s.color], {
        'stroke-width': 4,
        'stroke-dasharray': s.dash || 'none',
      });
      text(cursor + 30, 65, s.name, { 'text-anchor': 'start' });
      cursor += s.name.length * 9 + 55;
    }
  }
  let xt = labels ? Object.keys(labels).map(Number) : ticks(xmin, xmax, Math.max(3, width / 88));
  // A narrow symmetric axis can otherwise show only the origin.
  if (!labels && xt.length < 2) xt = ticks(xmin, xmax, 6);
  for (const v of xt) {
    line(X(v), top, X(v), bottom);
    const tickLabel =
      labels?.[v] ?? (Math.abs(v) >= 1e5 && xmax - xmin < 1000 ? String(v) : fmt(v));
    const inset = tickLabel.length * size * 0.3;
    text(Math.min(width - inset, X(v)), bottom + size + 7, tickLabel);
  }
  for (const v of ticks(ymin, ymax, 5)) {
    line(left, Y(v), right, Y(v));
    text(left - 7, Y(v) + size * 0.34, fmt(v), { 'text-anchor': 'end' });
  }
  text((left + right) / 2, height - 10, x, { 'font-size': size + 1 });
  text(0, 0, y, {
    transform: `translate(${print ? 24 : 14} ${(top + bottom) / 2}) rotate(-90)`,
    'font-size': size + 1,
  });
  if (Number.isFinite(marker))
    line(X(marker), top, X(marker), bottom, palette.gold, { 'stroke-dasharray': '5 4' });
  // Encode each scatter series as a single round-capped path.
  for (const { data, color, type = 'line', dash } of series) {
    let d = '',
      move = true;
    for (const [a, b] of data) {
      if (!Number.isFinite(a) || !Number.isFinite(b) || a < xmin || a > xmax) {
        move = true;
        continue;
      }
      const xy = X(a).toFixed(2) + ' ' + Y(b).toFixed(2);
      if (type === 'bars') d += 'M' + xy + 'V' + Y(0);
      else if (type === 'dots') d += 'M' + xy + 'h0.01';
      else {
        d += (move ? 'M' : 'L') + xy;
        move = false;
      }
    }
    const weight =
      type === 'bars'
        ? Math.min(((right - left) / data.length) * 0.42, print ? 90 : 48)
        : type === 'dots'
          ? data.length > 500
            ? 2.9
            : 6
          : 1.8;
    add('path', {
      d,
      fill: 'none',
      stroke: palette[color],
      ...(dash ? { 'stroke-dasharray': dash } : {}),
      'stroke-linecap': type === 'bars' ? 'butt' : 'round',
      'stroke-width': weight * (print ? 1.45 : 1),
      opacity: type === 'dots' && data.length > 500 ? 0.73 : 1,
    });
  }
  if (!print) {
    svg.plotArea = { X, Y, top, bottom, left, right };
    const cursor = line(0, top, 0, bottom, palette.text, { visibility: 'hidden' });
    const tip = add('g', { visibility: 'hidden' });
    add('rect', { width: 146, height: 27, rx: 4, fill: '#243B55' }, undefined, tip);
    const caption = add('text', { x: 7, y: 18, fill: 'white' }, '', tip);
    if (config.scrub) {
      const marker = line(0, top, 0, bottom, palette.gold, { 'stroke-width': 1.5 });
      svg.markOffset = (dt) => {
        marker.setAttribute('x1', X(dt));
        marker.setAttribute('x2', X(dt));
        marker.setAttribute('visibility', dt >= xmin && dt <= xmax ? 'visible' : 'hidden');
      };
      svg.markOffset(config.offset());
      svg.style.touchAction = 'pan-y';
    }
    function nearest(event) {
      const px =
        ((event.clientX - svg.getBoundingClientRect().left) * width) /
        svg.getBoundingClientRect().width;
      const value = xmin + ((px - left) / (right - left)) * (xmax - xmin);
      if (config.scrub) config.scrub(Math.max(xmin, Math.min(xmax, value)));
      let distance = Infinity,
        hit;
      for (const row of series[0].data) {
        const delta = Math.abs(row[0] - value);
        if (Number.isFinite(row[1]) && delta < distance) {
          hit = row;
          distance = delta;
        }
      }
      return hit;
    }
    svg.onpointermove = (e) => {
      const hit = nearest(e);
      if (!hit) return;
      const px = X(hit[0]);
      cursor.setAttribute('x1', px);
      cursor.setAttribute('x2', px);
      cursor.setAttribute('visibility', 'visible');
      tip.setAttribute('visibility', 'visible');
      tip.setAttribute('transform', `translate(${Math.max(0, Math.min(width - 146, px - 73))} 3)`);
      caption.textContent = (labels?.[hit[0]] ?? fmt(hit[0])) + '  ·  ' + fmt(hit[1]);
    };
    if (config.scrub) svg.onpointerdown = svg.onpointermove;
    svg.onpointerleave = () => {
      for (const el of [cursor, tip]) el.setAttribute('visibility', 'hidden');
    };
    if (select) {
      svg.style.cursor = 'crosshair';
      svg.onclick = (e) => {
        const hit = nearest(e);
        if (hit) select(hit[0]);
      };
    }
  }
  return svg;
}
const charts = new WeakMap();
window.addEventListener('themechange', () =>
  document.querySelectorAll('.plot').forEach((host) => charts.get(host)?.()),
);
export function plot(id, config) {
  const panel = document.getElementById(id);
  const host = panel.querySelector('.plot');
  const title = panel.querySelector('h2').textContent;
  const model = { title, ...config };
  if (!charts.has(host)) {
    const observer = new ResizeObserver(() => charts.get(host)());
    observer.observe(host);
  }
  const render = () => {
    if (!host.clientWidth) return;
    host.replaceChildren(draw(model, host.clientWidth));
    const palette = document.documentElement.dataset.theme === 'light' ? day : night;
    panel.querySelector('.legend').innerHTML = config.series
      .map(
        (s) =>
          `<span class="${s.dash ? 'dashed' : ''}" style="--key:${palette[s.color]}">${s.name}</span>`,
      )
      .join('');
  };
  charts.set(host, render);
  render();
  for (const button of panel.querySelectorAll('[data-format]')) {
    button.onclick = () =>
      save(button.dataset.format, id, config.table, () => draw(model, 1200, true)).catch((error) =>
        alert(error.message),
      );
  }
}
