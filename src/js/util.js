// util.js — cor-por-camada, formatação, DOM, movimento e ponte com o Worker.

// ── A escala "Maré": cor = distância (camada do BFS). Dourado = perto da meta; índigo = fundo/longe. Usada em TODO o produto.
const STOPS = [
  [0.00, [242, 190, 59]],   // #F2BE3B ouro
  [0.25, [141, 184, 107]],  // #8DB86B folha
  [0.50, [46, 156, 147]],   // #2E9C93 verde-água
  [0.75, [47, 109, 181]],   // #2F6DB5 azul
  [1.00, [43, 42, 124]],    // #2B2A7C índigo
];
export function rampRGB(t) {
  t = Math.max(0, Math.min(1, t));
  for (let i = 1; i < STOPS.length; i++) {
    if (t <= STOPS[i][0]) {
      const [t0, a] = STOPS[i - 1], [t1, b] = STOPS[i], u = (t - t0) / (t1 - t0);
      return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
    }
  }
  return STOPS[STOPS.length - 1][1];
}
export const ramp = (t) => { const c = rampRGB(t); return `rgb(${c[0] | 0} ${c[1] | 0} ${c[2] | 0})`; };
export const rampU32 = (t) => { const c = rampRGB(t); return (255 << 24) | ((c[2] | 0) << 16) | ((c[1] | 0) << 8) | (c[0] | 0); };
/** Cor de texto legível sobre a cor da camada. */
export const inkOn = (t) => (t < 0.52 ? '#16212C' : '#FBF8F0');

export const fmt = (n) => Math.round(n).toLocaleString('pt-BR');
export const fmtMs = (ms) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1).replace('.', ',')} s`);

// ── DOM
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export function h(tag, attrs = {}, ...kids) {
  const el = tag.startsWith('svg:') ? document.createElementNS('http://www.w3.org/2000/svg', tag.slice(4)) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.setAttribute('class', v);
    else if (k === 'innerHTML') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
}

// ── Movimento: respeita prefers-reduced-motion E o botão "Pausar animações" (WCAG 2.2.2)
const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
export const motion = {
  paused: false,
  get reduced() { return mq.matches; },
  get off() { return mq.matches || this.paused; },
  listeners: new Set(),
  setPaused(v) { this.paused = v; document.documentElement.classList.toggle('motion-off', this.off); this.listeners.forEach((f) => f()); },
};
mq.addEventListener('change', () => { document.documentElement.classList.toggle('motion-off', motion.off); motion.listeners.forEach((f) => f()); });
document.documentElement.classList.toggle('motion-off', motion.off);

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const raf = () => new Promise((r) => requestAnimationFrame(r));
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);          // revelação: desacelera ao chegar
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Ajusta o <canvas> ao tamanho CSS com devicePixelRatio. Chama onResize quando muda. */
export function fitCanvas(canvas, onResize) {
  const ctx = canvas.getContext('2d');
  const info = { ctx, w: 0, h: 0, dpr: 1 };
  const size = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width)), hh = Math.max(1, Math.round(r.height));
    if (w === info.w && hh === info.h && dpr === info.dpr) return false;
    info.w = w; info.h = hh; info.dpr = dpr;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(hh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  };
  let notified = false;
  new ResizeObserver(() => { const changed = size(); if (changed || !notified) { notified = true; onResize && onResize(info); } }).observe(canvas);
  size();                      // tamanho inicial síncrono; o callback só dispara depois que o chamador recebeu `info`
  return info;
}

/** Executa fn só enquanto o elemento está visível na tela (e a aba ativa). */
export function whileVisible(el, start, stop) {
  let vis = false;
  const upd = () => (vis && !document.hidden ? start() : stop());
  new IntersectionObserver((es) => { vis = es[0].isIntersecting; upd(); }).observe(el);
  document.addEventListener('visibilitychange', upd);
}

// ── Ponte com o Web Worker (único, módulo ES)
let worker = null, seq = 0;
const pending = new Map();
function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => {
    const m = e.data, p = pending.get(m.id);
    if (!p) return;
    if (m.type === 'progress') p.onProgress && p.onProgress(m);
    else { pending.delete(m.id); m.type === 'done' ? p.resolve(m.result) : p.reject(new Error(m.message)); }
  };
  worker.onerror = (e) => { for (const p of pending.values()) p.reject(new Error(e.message || 'erro no worker')); pending.clear(); worker = null; };
  return worker;
}
export function runJob(job, params, onProgress) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject, onProgress });
    getWorker().postMessage({ id, job, params });
  });
}

// ── Mensagem para leitores de tela
export function announce(msg) {
  const el = document.getElementById('sr-live');
  if (!el) return;
  el.textContent = '';
  requestAnimationFrame(() => { el.textContent = msg; });
}
