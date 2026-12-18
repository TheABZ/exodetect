/** @author Gabriel Chiazor Unomah (THEABZBRAND) */
import { mountTransit } from './transit/view.mjs';
import { mountDetection } from './detection/view.mjs';
import { mountKepler } from './kepler/view.mjs';
import { restore, shareLink } from './state.mjs';
import { mountUpload } from './upload.mjs';

const state = restore(location.href);
const theme = document.querySelector('#theme');
const message = document.querySelector('#share-status');
function setTheme(light) {
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  theme.textContent = light ? '☾ Dark' : '☼ Light';
  theme.setAttribute('aria-pressed', light);
  window.dispatchEvent(new Event('themechange'));
}
setTheme(new URL(location.href).searchParams.get('theme') === 'light');
theme.onclick = () => setTheme(document.documentElement.dataset.theme !== 'light');
document.querySelector('#share').onclick = async () => {
  const url = shareLink(location.href, state, document.documentElement.dataset.theme);
  const note = state.custom ? ' Uploaded data is excluded.' : '';
  try {
    await navigator.clipboard.writeText(url);
    message.textContent = 'Link copied.' + note;
  } catch {
    window.prompt('Copy the model link.' + note, url);
  }
};
mountUpload(state, () => {
  message.textContent = '';
  document.querySelector('main > [id^="lab-"]:not([hidden])').dispatchEvent(new Event('activate'));
});
const labs = { transit: mountTransit, detection: mountDetection, kepler: mountKepler };
const toggle = document.querySelector('#guides');
let show = true;
// Keep the planetary disk in view when the mobile hero crops the orbit.
const phone = matchMedia('(max-width:620px)');
function fitSky() {
  document
    .querySelector('.sky')
    .setAttribute('viewBox', phone.matches ? '0 0 600 176' : '0 0 760 176');
}
phone.addEventListener('change', fitSky);
fitSky();
document.querySelector('#jump').onclick = () => {
  document.querySelector('main > :not([hidden]) .panel:has(.plot):not([hidden])')?.scrollIntoView();
};
toggle.onclick = () => {
  show = !show;
  toggle.setAttribute('aria-pressed', String(show));
  for (const guide of document.querySelectorAll('.segment-guide')) guide.open = show;
};
async function navigate() {
  window.scrollTo(0, 0);
  const key = location.hash.slice(1);
  const current = Object.hasOwn(labs, key) ? key : 'transit';
  for (const a of document.querySelectorAll('nav a')) {
    const name = a.hash.slice(1);
    a.setAttribute('aria-current', name === current ? 'page' : 'false');
    document.getElementById('lab-' + name).hidden = name !== current;
  }
  const root = document.getElementById('lab-' + current);
  document.querySelector('.data-bar').classList.toggle('kepler', current === 'kepler');
  document.dispatchEvent(new Event('labchange'));
  message.textContent = '';
  if (!root.hasChildNodes()) {
    try {
      await labs[current](root, state);
      for (const guide of root.querySelectorAll('.segment-guide')) guide.open = show;
    } catch (error) {
      root.textContent = 'Could not load laboratory. ' + error.message;
      throw error;
    }
  }
  root.dispatchEvent(new Event('activate'));
}
window.addEventListener('hashchange', navigate);
navigate();
