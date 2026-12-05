// think.js — "Como o algoritmo pensa" (pseudo-código com linha ativa, fila, camada) e o transporte (play/passo/linha do tempo).
import { h, fmt, ramp, inkOn, motion } from './util.js';
import { icon } from './icons.js';

const CODE = [
  ['BFS(G, s):', 0],
  ['marcar s;  Q ← [s];  dist[s] ← 0', 1],
  ['enquanto Q não está vazia:', 1],
  ['u ← desenfileirar(Q)', 2],
  ['para cada v em vizinhos(u):', 2],
  ['se v ainda não foi visto:', 3],
  ['marcar v;  dist[v] ← dist[u] + 1;  pai[v] ← u', 4],
  ['enfileirar(v)', 4],
];

export class Thinker {
  /**
   * @param {HTMLElement} root
   * @param {{empty:string, vLabel?:string}} opt
   */
  constructor(root, opt) {
    this.root = root; this.opt = opt; this.timer = null;
    root.classList.add('think');
    this.lines = CODE.map(([txt, ind], i) => h('li', { 'data-l': i + 1, style: { '--ind': ind } }, h('span', { class: 'ln' }, String(i + 1)), h('code', {}, txt)));
    this.code = h('ol', { class: 'code', 'aria-label': 'Pseudocódigo do BFS' }, ...this.lines);
    this.gauge = {};
    const g = (key, label, hint) => {
      const out = h('output', { class: 'g-val', 'aria-live': 'off' }, '–');
      this.gauge[key] = out;
      return h('div', { class: 'gauge' }, h('dt', {}, label), h('dd', {}, out), hint ? h('span', { class: 'g-hint' }, hint) : null);
    };
    this.dl = h('dl', { class: 'gauges' }, g('layer', 'Camada'), g('visited', 'Visitados'), g('queue', 'Na fila'), g('edges', 'Arestas vistas'));
    this.cost = h('p', { class: 'cost' }, h('b', {}, 'O(V + E)'), h('span', { class: 'cost-live' }, ''));
    this.queue = h('ul', { class: 'queue', 'aria-label': 'Fila da fronteira (primeiros itens)' });
    this.note = h('p', { class: 'narr', 'aria-live': 'polite' });
    this.empty = h('p', { class: 'empty' }, h('span', { innerHTML: icon('info', 16) }), h('span', {}, opt.empty));
    this.body = h('div', { class: 'think-body' },
      h('div', { class: 'think-code' }, this.code, this.cost),
      h('div', { class: 'think-live' }, this.dl,
        h('div', { class: 'queue-wrap' }, h('p', { class: 'mini-h' }, 'Fila (fronteira)', h('span', { class: 'qh-dir' }, 'sai pela esquerda')), this.queue),
        this.note));
    root.append(h('h2', { class: 'think-title' }, 'Como o algoritmo pensa'), this.empty, this.body);
    this.reset();
  }

  setActive(n) {
    this.lines.forEach((li, i) => { const on = i + 1 === n; li.classList.toggle('on', on); if (on) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
  }

  reset(text) {
    clearTimeout(this.timer);
    this.root.classList.add('is-empty');
    if (text) this.empty.lastChild.textContent = text;
    this.setActive(0);
  }

  /** info: {label, layer, maxLayer, visited, queue, edges, newCount, deg, items:[{label, layer}], more, V, E, found} */
  update(info, { slow = false } = {}) {
    clearTimeout(this.timer);
    this.root.classList.remove('is-empty');
    const t = info.maxLayer ? info.layer / info.maxLayer : 0;
    this.gauge.layer.textContent = String(info.layer);
    this.gauge.visited.textContent = fmt(info.visited);
    this.gauge.queue.textContent = fmt(info.queue);
    this.gauge.edges.textContent = fmt(info.edges);
    this.dl.style.setProperty('--layer-c', ramp(t));
    this.cost.lastChild.textContent = `  ·  V + E vistos até aqui = ${fmt(info.visited)} + ${fmt(info.edges)} = ${fmt(info.visited + info.edges)}`;
    // fila
    this.queue.replaceChildren(...info.items.map((it) => {
      const tt = info.maxLayer ? it.layer / info.maxLayer : 0;
      return h('li', { class: 'chip', style: { '--c': ramp(tt), '--ink': inkOn(tt) }, title: `camada ${it.layer}` }, h('i', { class: 'chip-layer' }, String(it.layer)), h('code', {}, it.label));
    }), ...(info.more > 0 ? [h('li', { class: 'chip more' }, `+${fmt(info.more)}`)] : []));
    if (!info.items.length) this.queue.append(h('li', { class: 'chip more' }, info.found ? 'meta encontrada' : 'fila vazia'));
    // narração
    const old = Math.max(0, info.deg - info.newCount);
    this.note.textContent = info.found
      ? `Meta descoberta na camada ${info.layer + 1}: a BFS para aqui. O caminho é o fio de pais, e é o MENOR possível.`
      : `Desenfileirei ${info.label} (camada ${info.layer}). ${info.deg} ${info.deg === 1 ? 'vizinho' : 'vizinhos'}: ${info.newCount} ${info.newCount === 1 ? 'novo entra' : 'novos entram'} na fila, ${old} já ${old === 1 ? 'tinha sido visto' : 'tinham sido vistos'}.`;
    // linha ativa
    if (slow && !motion.reduced) {
      const seq = info.newCount > 0 ? [4, 5, 6, 7, 8, 3] : [4, 5, 6, 3];
      let i = 0;
      const tick = () => { this.setActive(seq[i]); i++; if (i < seq.length) this.timer = setTimeout(tick, 340); };
      tick();
    } else this.setActive(info.found ? 8 : info.newCount > 0 ? 7 : 5);
  }
}

// ───────────────────────── Transporte ─────────────────────────
export class Transport {
  /**
   * @param {HTMLElement} root
   * @param {{onSeek:(t:number, source:string)=>void, label?:(t:number)=>string, layerJump?:(t:number, dir:number)=>number, seconds?:number}} opt
   */
  constructor(root, opt) {
    this.root = root; this.opt = opt; this.T = 0; this.t = 0; this.playing = false; this.acc = 0; this.last = 0; this.speed = 1;
    root.classList.add('transport');
    root.setAttribute('role', 'group'); root.setAttribute('aria-label', 'Controles de reprodução');
    const btn = (name, label, fn, cls = '') => h('button', { type: 'button', class: 'ib ' + cls, 'aria-label': label, title: label, onclick: fn, innerHTML: undefined });
    const mk = (ic, label, fn, cls) => { const b = btn(ic, label, fn, cls); b.innerHTML = icon(ic, 18); return b; };
    this.bReset = mk('reset', 'Voltar ao início (Início)', () => this.seek(0, 'step'));
    this.bBack = mk('back', 'Passo atrás (seta esquerda)', () => this.seek(this.t - 1, 'step'));
    this.bPlay = mk('play', 'Reproduzir (espaço)', () => this.toggle(), 'primary');
    this.bNext = mk('next', 'Passo à frente (seta direita)', () => this.seek(this.t + 1, 'step'));
    this.bLayer = mk('layer', 'Pular para a próxima camada (Shift + seta direita)', () => this.seek(opt.layerJump ? opt.layerJump(this.t, 1) : this.t + 1, 'step'));
    this.range = h('input', { type: 'range', class: 'scrub', min: 0, max: 0, value: 0, step: 1, 'aria-label': 'Linha do tempo', oninput: () => { this.pause(); this.seek(+this.range.value, 'scrub'); } });
    this.out = h('output', { class: 'tp-out', 'aria-live': 'off' }, '');
    this.speedSel = h('select', { 'aria-label': 'Velocidade', onchange: () => { this.speed = +this.speedSel.value; } },
      ...[[0.25, '0,25×'], [0.5, '0,5×'], [1, '1×'], [2, '2×'], [4, '4×'], [8, '8×']].map(([v, l]) => h('option', { value: v, selected: v === 1 }, l)));
    root.append(h('div', { class: 'tp-btns' }, this.bReset, this.bBack, this.bPlay, this.bNext, this.bLayer),
      h('div', { class: 'tp-track' }, this.range, this.out),
      h('label', { class: 'tp-speed' }, h('span', {}, 'Velocidade'), this.speedSel));
    this.loop = this.loop.bind(this);
    this.setLength(0, 0);
  }
  setLength(T, pos = 0) {
    this.T = T; this.pause(); this.range.max = Math.max(0, T - 1); this.root.classList.toggle('is-off', T <= 1);
    [this.bReset, this.bBack, this.bPlay, this.bNext, this.bLayer, this.range, this.speedSel].forEach((el) => { el.disabled = T <= 1; });
    this.t = Math.max(0, Math.min(pos, T - 1)); this.render();
  }
  render() {
    this.range.value = this.t;
    this.range.style.setProperty('--p', this.T > 1 ? (this.t / (this.T - 1)) * 100 + '%' : '0%');
    this.out.textContent = this.T ? (this.opt.label ? this.opt.label(this.t) : `passo ${fmt(this.t + 1)} de ${fmt(this.T)}`) : '';
    this.bBack.disabled = this.t <= 0 || this.T <= 1; this.bReset.disabled = this.bBack.disabled;
    this.bNext.disabled = this.t >= this.T - 1; this.bLayer.disabled = this.bNext.disabled;
  }
  seek(t, source = 'step') {
    t = Math.max(0, Math.min(this.T - 1, Math.round(t)));
    if (t === this.t && source !== 'force') return;
    this.t = t; this.render(); this.opt.onSeek(t, source);
    if (this.playing && t >= this.T - 1) this.pause();
  }
  toggle() { this.playing ? this.pause() : this.play(); }
  play() {
    if (this.T <= 1) return;
    if (this.t >= this.T - 1) this.seek(0, 'play');
    this.playing = true; this.acc = 0; this.last = performance.now();
    this.bPlay.innerHTML = icon('pause', 18); this.bPlay.setAttribute('aria-label', 'Pausar (espaço)'); this.bPlay.title = 'Pausar (espaço)';
    this.root.classList.add('is-playing'); requestAnimationFrame(this.loop);
  }
  pause() {
    if (!this.playing && !this.root.classList.contains('is-playing')) return;
    this.playing = false; this.root.classList.remove('is-playing');
    this.bPlay.innerHTML = icon('play', 18); this.bPlay.setAttribute('aria-label', 'Reproduzir (espaço)'); this.bPlay.title = 'Reproduzir (espaço)';
  }
  loop(now) {
    if (!this.playing) return;
    const dt = Math.min(100, now - this.last) / 1000; this.last = now;
    const secs = this.opt.seconds || 14;
    this.acc += dt * (Math.max(6, this.T / secs)) * this.speed;
    const n = Math.floor(this.acc);
    if (n >= 1) { this.acc -= n; this.seek(this.t + n, 'play'); }
    requestAnimationFrame(this.loop);
  }
  /** teclado global: devolve true se tratou */
  key(e) {
    if (this.T <= 1) return false;
    if (e.key === ' ') { this.toggle(); return true; }
    if (e.key === 'ArrowRight') { e.shiftKey ? this.bLayer.click() : this.bNext.click(); return true; }
    if (e.key === 'ArrowLeft') { e.shiftKey ? this.seek(this.opt.layerJump ? this.opt.layerJump(this.t, -1) : this.t - 1, 'step') : this.bBack.click(); return true; }
    if (e.key === 'Home') { this.seek(0, 'step'); return true; }
    if (e.key === 'End') { this.seek(this.T - 1, 'step'); return true; }
    return false;
  }
}
