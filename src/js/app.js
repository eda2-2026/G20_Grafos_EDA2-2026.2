// app.js — roteador por hash, modo apresentação, atalhos, congelar animações.
import { $, $$, motion, announce } from './util.js';
import { icon } from './icons.js';
import { initHome } from './home.js';
import { initHanoi } from './hanoi.js';
import { initEight } from './eight.js';
import { initRush } from './rush.js';

// ícones inline nos slots
$$('[data-ico]').forEach((n) => { if (!n.innerHTML.trim()) n.innerHTML = icon(n.dataset.ico, n.classList.contains('door-go') ? 26 : 18); });
$$('.ico-slot').forEach((n) => { n.innerHTML = icon(n.dataset.ico, 18); });

const ROUTES = {
  '': { id: 'home', title: 'State-Space Lab — atlas de espaços de estados' },
  hanoi: { id: 'hanoi', title: 'Carta I · Torre de Hanói — State-Space Lab' },
  '8puzzle': { id: '8puzzle', title: 'Carta II · 8-puzzle — State-Space Lab' },
  rush: { id: 'rush', title: 'Carta III · Rush Hour — State-Space Lab' },
};
const mods = {};
const lazy = { hanoi: initHanoi, '8puzzle': initEight, rush: initRush };
let current = null;

function route() {
  const key = (location.hash.replace(/^#\/?/, '') || '').split('?')[0];
  const r = ROUTES[key] || ROUTES[''];
  if (current && mods[current]) mods[current].leave && mods[current].leave();
  $$('.view').forEach((v) => { v.hidden = v.id !== 'view-' + r.id; });
  $$('.plates a').forEach((a) => (a.dataset.route === r.id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  document.title = r.title; document.body.dataset.view = r.id; current = r.id;
  if (lazy[r.id] && !mods[r.id]) mods[r.id] = lazy[r.id]();
  window.scrollTo(0, 0);
  mods[r.id] && mods[r.id].enter();
  $('#main').focus({ preventScroll: true });
  announce(r.title.split(' — ')[0]);
}
window.addEventListener('hashchange', route);

// ── modo apresentação
function present(on) {
  on = on ?? !document.body.classList.contains('present');
  document.body.classList.toggle('present', on); document.documentElement.classList.toggle('present', on);
  $('#btn-present').setAttribute('aria-pressed', String(on));
  const hint = $('#present-hint'); hint.hidden = true; if (on) { void hint.offsetWidth; hint.hidden = false; }
  announce(on ? 'Modo apresentação ligado.' : 'Modo apresentação desligado.');
}
$('#btn-present').addEventListener('click', () => present());

// ── congelar animações (WCAG 2.2.2)
const fz = $('#btn-freeze');
fz.addEventListener('click', () => {
  const on = fz.getAttribute('aria-pressed') !== 'true';
  fz.setAttribute('aria-pressed', String(on)); fz.querySelector('.lbl').textContent = on ? 'Retomar animações' : 'Pausar animações';
  motion.setPaused(on);
});

// ── atalhos
const dlg = $('#dlg-keys');
$('#btn-keys').addEventListener('click', () => dlg.showModal());
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target, tag = t.tagName;
  if (dlg.open) return;
  if (e.key === 'Escape' && document.body.classList.contains('present')) { present(false); return; }
  if (tag === 'INPUT' && t.type !== 'range' && t.type !== 'radio' && t.type !== 'checkbox') return;
  if (tag === 'SELECT' || tag === 'TEXTAREA') return;
  const k = e.key;
  if (k === 'p' || k === 'P') { e.preventDefault(); present(); return; }
  if (k === '?') { e.preventDefault(); dlg.showModal(); return; }
  if (['0', '1', '2', '3'].includes(k)) { location.hash = ['#/', '#/hanoi', '#/8puzzle', '#/rush'][+k]; return; }
  const m = mods[current]; if (!m || !m.key) return;
  const onBoard = t.closest && t.closest('.board8, .rh-board'), onControl = tag === 'BUTTON' || tag === 'A' || (t.getAttribute && t.getAttribute('role') === 'button');
  if (k.startsWith('Arrow') && (onBoard || (tag === 'INPUT' && t.type === 'range'))) return;
  if (k === ' ' && onControl) return;
  if (m.key(e)) e.preventDefault();
});

initHome();
route();
