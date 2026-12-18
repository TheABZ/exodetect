export function panel(id, num, title, guide, content) {
  return `<section class="panel" id="${id}"><details class="segment-guide" open>
 <summary><span class="num">${num}</span><h2>${title}</h2><span class="hint">Guide</span></summary>
 <p>${guide}</p></details>${content}</section>`;
}
export function figure(id, num, title, guide, extra = '') {
  return panel(
    id,
    num,
    title,
    guide,
    `${extra}<div class="plot"></div><div class="chart-foot"><div class="legend"></div><div class="exports">${['SVG', 'PNG', 'CSV'].map((type) => `<button data-format="${type.toLowerCase()}" aria-label="Download ${title} as ${type}">${type}</button>`).join('')}</div></div>`,
  );
}
export function metrics(entries) {
  return entries
    .map(
      ([key, value, unit = '']) =>
        `<div><span>${key}</span><strong>${value} <small>${unit}</small></strong></div>`,
    )
    .join('');
}
export function controls(parent, spec, values, onChange) {
  parent.innerHTML = spec
    .map(
      ([key, label, unit, min, max, step]) => `<div class="field">
 <label for="n-${key}">${label}</label>
 <span class="numeric"><input id="n-${key}" type="number" min="${min}" max="${max}" step="${step}" required><small>${unit}</small></span>
 <input type="range" min="${min}" max="${max}" step="${step}" aria-label="${label} slider"></div>`,
    )
    .join('');
  const sync = spec.map(([key, , , , , , scale = 1], i) => {
    const [number, range] = parent.children[i].querySelectorAll('input');
    function update() {
      range.value = Number((values[key] * scale).toPrecision(12));
      if (document.activeElement !== number) number.value = range.value;
      range.style.setProperty(
        '--pos',
        (100 * (+range.value - range.min)) / (range.max - range.min) + '%',
      );
    }
    for (const input of [range, number]) {
      input.oninput = () => {
        if (!input.validity.valid) return;
        values[key] = +input.value / scale;
        update();
        onChange(key);
      };
      input.onblur = () => {
        number.value = range.value;
      };
    }
    update();
    return update;
  });
  return () => sync.forEach((fn) => fn());
}
export const points = (t, y) => Array.from(t, (x, i) => [x, y[i]]);
export const box = (duration, depth, extent, base = 1) => {
  const half = duration / 2;
  return [
    [-extent, base],
    [-half, base],
    [-half, base - depth],
    [half, base - depth],
    [half, base],
    [extent, base],
  ];
};
