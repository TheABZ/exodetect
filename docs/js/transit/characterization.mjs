import { panel, metrics } from '../ui.mjs';
import { characterize } from './physics.mjs';

export function characterizationPanel(id, n, title) {
  return panel(
    id,
    n,
    title,
    'Kepler’s third law for negligible planet mass gives <b>a³ = GM★P²/(4π²)</b>. Estimate <b>Rₚ = R★√δ</b> for a uniform, undiluted disk. <b>Tₑq = Tₑff √(R★/2a) (1 − Aᵦ)¼</b> assumes full heat redistribution. Longer periods cool the planet. The Kepler scale is independent of the model slider. Grazing and limb darkening bias the radius.',
    '<div class="metrics physical"></div><p class="class-label"></p><p class="note">Size only, with boundaries at 1, 3 and 8 Earth radii. Depth alone cannot constrain mass or atmosphere. A giant radius alone does not establish a hot Jupiter.</p>',
  );
}

export function showCharacterization(id, state, signal) {
  const root = document.getElementById(id);
  const valid = signal.depth > 0 && signal.depth <= 1;
  const v = characterize({ ...state, ...signal, depth: valid ? signal.depth : 0 });
  root.querySelector('.physical').innerHTML = metrics([
    ['Radius', valid ? v.earth.toFixed(2) : '—', 'R⊕'],
    ['Radius', valid ? v.jupiter.toFixed(3) : '—', 'Rⱼ'],
    ['Orbit', v.au.toFixed(4), 'AU'],
    ['Kepler scale', v.scaled.toFixed(2), 'a/R★'],
    ['Equilibrium', v.temperature.toFixed(0), 'K'],
    ['Duty cycle', valid ? (100 * v.duty).toFixed(2) : '—', '%'],
  ]);
  root.querySelector('.class-label').textContent =
    v.label +
    (v.scaled <= 1 + Math.sqrt(Math.max(0, signal.depth))
      ? ' · Warning: orbit intersects the star.'
      : '');
}
