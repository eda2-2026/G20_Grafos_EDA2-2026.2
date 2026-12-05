// hanoi.js — Carta I. O grafo de Hanói é materializado (≤ 6.561 vértices) e descoberto pelo BFS real de core.js.
import * as C from './core.js';
import { BfsTrace } from './trace.js';
import { Thinker, Transport } from './think.js';
import { Duel } from './compare.js';
import { $, $$, h, fmt, ramp, inkOn, fitCanvas, motion, runJob, announce, easeInOut } from './util.js';
import { icon } from './icons.js';
import { css } from './atlas.js';

const PEG = 'ABC';
export const pegLabel = (pegs) => [...pegs].reverse().map((p) => PEG[p]).join('');

/** Tudo que depende de d: regras, BFS completo (grafo descoberto), layout, arestas, caminho ótimo. */
export function buildHanoi(d) {
  const puz = C.hanoi(d), lay = C.hanoiLayout(d);
  const res = C.bfs([puz.start], puz.neighbors);
  const N = puz.N, ordOf = new Int32Array(N);
  res.states.forEach((s, i) => { ordOf[s] = i; });
  const trace = new BfsTrace({ states: res.states, depth: res.depth, parent: res.parent, deg: res.deg, goal: -1, processed: res.processed, n: res.states.length });
  const goalIdx = ordOf[puz.goal], path = C.pathTo(res, goalIdx);
  const eu = [], ev = [], es = [];
  for (let s = 0; s < N; s++) for (const v of puz.neighbors(s)) if (s < v) { eu.push(s); ev.push(v); es.push(Math.min(ordOf[s], ordOf[v])); }
  return { d, puz, lay, res, ordOf, trace, goalIdx, path, edges: { u: Int32Array.from(eu), v: Int32Array.from(ev), step: Int32Array.from(es) }, maxLayer: res.maxDepth };
}

/** Desenha o grafo no passo t do BFS (modo explorar) ou com o marcador no passo k do caminho (solveK >= 0). */
export function drawHanoi(ctx, W, H, m, t, o = {}) {
  const { pathOn = true, solveK = -1, hover = -1, pad = 26, small = false } = o;
  const ink = css('--ink'), plate = css('--plate'), stamp = css('--stamp');
  ctx.clearRect(0, 0, W, H);
  const th = 0.8660254, scale = Math.min(W - 2 * pad, (H - 2 * pad) / th), x0 = (W - scale) / 2, y0 = (H - scale * th) / 2;
  const px = (s) => x0 + m.lay.xs[s] * scale, py = (s) => y0 + m.lay.ys[s] * scale * th;
  const N = m.puz.N, tr = m.trace, disc = solveK >= 0 ? N : tr.discovered(t);
  const tt = solveK >= 0 ? tr.T - 1 : t;
  const r = Math.max(small ? 1.4 : 1.8, Math.min(small ? 4 : 8.5, (0.34 * scale) / 2 ** m.d));
  // arestas: surgem quando um de seus vértices é expandido
  ctx.lineWidth = Math.max(0.7, Math.min(1.6, r / 4));
  ctx.strokeStyle = 'rgba(22,33,44,.5)'; ctx.beginPath();
  const E = m.edges;
  for (let k = 0; k < E.u.length; k++) if (E.step[k] <= tt) { ctx.moveTo(px(E.u[k]), py(E.u[k])); ctx.lineTo(px(E.v[k]), py(E.v[k])); }
  ctx.stroke();
  // caminho ótimo (fio vermelho)
  const goalSeen = disc > m.goalIdx;
  const strokePath = (from, to, w, col, dash) => {
    if (to - from < 1) return;
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = from; i <= to; i++) { const s = m.path[i]; i === from ? ctx.moveTo(px(s), py(s)) : ctx.lineTo(px(s), py(s)); }
    ctx.stroke(); ctx.setLineDash([]);
  };
  const last = m.path.length - 1;
  if (solveK >= 0) {
    if (pathOn) strokePath(0, last, 2, 'rgba(200,56,30,.45)', [5, 4]);
    strokePath(0, solveK, small ? 3 : 6, plate); strokePath(0, solveK, small ? 2 : 3.6, stamp);
  } else if (pathOn && goalSeen) { strokePath(0, last, small ? 3 : 6, plate); strokePath(0, last, small ? 2 : 3.6, stamp); }
  // terra incógnita: o que ainda não foi descoberto aparece só como poeira, para o mapa "se preencher"
  ctx.fillStyle = 'rgba(22,33,44,.16)';
  for (let s = 0; s < N; s++) if (m.ordOf[s] >= disc) { ctx.beginPath(); ctx.arc(px(s), py(s), Math.max(0.9, r * 0.32), 0, 7); ctx.fill(); }
  // vértices: cheio = expandido (cor da camada); vazado = na fila (descoberto, ainda não expandido)
  for (let s = 0; s < N; s++) {
    const i = m.ordOf[s];
    if (i >= disc) continue;
    const L = m.res.depth[i] / Math.max(1, m.maxLayer), x = px(s), y = py(s);
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
    if (i <= tt) { ctx.fillStyle = ramp(L); ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = ink; ctx.stroke(); }
    else { ctx.fillStyle = plate; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = ramp(L); ctx.stroke(); }
  }
  // origem e meta sempre nomeadas
  for (const [s, lab] of [[m.puz.start, 'A'], [m.puz.goal, 'C']]) {
    if (m.ordOf[s] >= disc) continue;
    ctx.beginPath(); ctx.arc(px(s), py(s), r + 2.5, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = ink; ctx.stroke();
  }
  // foco: vértice atual
  const focus = solveK >= 0 ? m.path[solveK] : m.res.states[Math.min(t, tr.T - 1)];
  if (!small) {
    ctx.beginPath(); ctx.arc(px(focus), py(focus), r + 5, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = stamp; ctx.stroke();
    ctx.beginPath(); ctx.arc(px(focus), py(focus), r + 1.5, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = plate; ctx.stroke();
  }
  if (hover >= 0) { ctx.beginPath(); ctx.arc(px(hover), py(hover), r + 4, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = ink; ctx.setLineDash([3, 2]); ctx.stroke(); ctx.setLineDash([]); }
  return { px, py, r };
}

// ───────────────────────── torres ─────────────────────────
class Towers {
  constructor(svg) { this.svg = svg; this.discs = []; this.d = 0; }
  build(d) {
    this.d = d; this.svg.replaceChildren(); this.discs = [];
    const ns = 'http://www.w3.org/2000/svg', mk = (t, a) => { const e = document.createElementNS(ns, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
    this.svg.append(mk('rect', { x: 10, y: 176, width: 340, height: 8, rx: 2, fill: css('--ink') }));
    [60, 180, 300].forEach((x, i) => {
      this.svg.append(mk('rect', { x: x - 3, y: 36, width: 6, height: 140, fill: css('--ink') }));
      const t = mk('text', { x, y: 198, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: css('--ink-2'), 'font-family': css('--font-ui') }); t.textContent = PEG[i]; this.svg.append(t);
    });
    this.dh = Math.min(18, 128 / d);
    for (let i = d - 1; i >= 0; i--) {
      const u = d === 1 ? 0 : i / (d - 1), w = 36 + u * 72, g = mk('g', {});
      g.append(mk('rect', { x: -w / 2, y: 0, width: w, height: this.dh - 2, rx: 5, fill: `hsl(36 ${46 - u * 10}% ${84 - u * 46}%)`, stroke: css('--ink'), 'stroke-width': 1.5 }));
      this.svg.append(g); this.discs[i] = g;
    }
  }
  coords(pegs) {
    const level = [0, 0, 0], out = new Array(this.d);
    for (let i = this.d - 1; i >= 0; i--) { const p = pegs[i]; out[i] = [60 + p * 120, 176 - (level[p] + 1) * this.dh + 1]; level[p]++; }
    return out;
  }
  set(pegs, animate = false) {
    const next = this.coords(pegs), prev = this.prev;
    let moved = -1, count = 0;
    if (prev) for (let i = 0; i < this.d; i++) if (prev[i][0] !== next[i][0] || prev[i][1] !== next[i][1]) { count++; moved = i; }
    for (let i = 0; i < this.d; i++) {
      const [x, y] = next[i];
      this.discs[i].setAttribute('transform', `translate(${x} ${y})`);
      if (animate && !motion.off && count === 1 && i === moved) {
        const [x0, y0] = prev[i], top = 22;
        this.discs[i].animate([{ transform: `translate(${x0}px, ${y0}px)` }, { transform: `translate(${x0}px, ${top}px)`, offset: 0.3 }, { transform: `translate(${x}px, ${top}px)`, offset: 0.7 }, { transform: `translate(${x}px, ${y}px)` }],
          { duration: 360, easing: 'cubic-bezier(.22,.8,.24,1)' });
      }
    }
    this.prev = next;
  }
}

// ───────────────────────── controlador da carta ─────────────────────────
export function initHanoi() {
  const root = $('#view-hanoi');
  const cv = $('#hn-canvas'), tip = $('#hn-tip'), dIn = $('#hn-d'), dOut = $('#hn-d-out'), pathChk = $('#hn-path');
  const towers = new Towers($('#hn-towers')), twCap = $('#hn-tw-cap');
  const thinker = new Thinker($('#hn-think'), { empty: 'Aperte reproduzir: a fila, a camada e a linha ativa do pseudocódigo acompanham cada vértice expandido.' });
  const state = { m: null, mode: 'explore', hover: -1, geom: null, t: 0, k: 0 };
  let info = fitCanvas(cv, () => draw());
  cv.setAttribute('aria-label', 'Grafo da Torre de Hanói');

  const transport = new Transport($('#hn-transport'), {
    onSeek: (t, source) => seek(t, source),
    label: (t) => state.mode === 'explore'
      ? `passo ${fmt(t + 1)} de ${fmt(state.m.trace.T)} · camada ${state.m.res.depth[t]}`
      : `movimento ${fmt(t)} de ${fmt(state.m.path.length - 1)}`,
    layerJump: (t, dir) => (state.mode === 'explore' ? (dir > 0 ? state.m.trace.nextLayer(t) : state.m.trace.prevLayer(t)) : t + dir),
    seconds: 16,
  });

  function draw() {
    if (!state.m) return;
    state.geom = drawHanoi(info.ctx, info.w, info.h, state.m, state.t, { pathOn: pathChk.checked, solveK: state.mode === 'solve' ? state.k : -1, hover: state.hover });
  }

  function labelOf(s) { return pegLabel(state.m.puz.pegsOf(s)); }

  function seek(t, source) {
    const m = state.m;
    if (state.mode === 'explore') {
      state.t = t;
      const u = m.res.states[t], tr = m.trace;
      towers.set(m.puz.pegsOf(u), false);
      twCap.textContent = `vértice em expansão: ${labelOf(u)} · camada ${m.res.depth[t]}`;
      const q = tr.queueLen(t), items = tr.queueIdx(t, 7).map((i) => ({ label: labelOf(m.res.states[i]), layer: m.res.depth[i] }));
      const found = tr.discovered(t) > m.goalIdx && (t === 0 || tr.discovered(t - 1) <= m.goalIdx);
      thinker.update({ label: labelOf(u), layer: m.res.depth[t], maxLayer: m.maxLayer, visited: tr.discovered(t), queue: q, edges: tr.edgesSeen(t), newCount: tr.newCount(t), deg: m.res.deg[t], items, more: q - items.length, found }, { slow: source === 'step' });
      if (source !== 'play') announce(`Passo ${t + 1}: camada ${m.res.depth[t]}, ${fmt(tr.discovered(t))} estados visitados.`);
    } else {
      state.k = t;
      const s = m.path[t];
      towers.set(m.puz.pegsOf(s), source === 'play' || source === 'step');
      twCap.textContent = `movimento ${t} de ${m.path.length - 1} · estado ${labelOf(s)}`;
    }
    draw();
  }

  function rebuild(autoplay) {
    const d = +dIn.value; dOut.textContent = d; dIn.setAttribute('aria-valuetext', `${d} discos`);
    transport.pause();
    state.m = buildHanoi(d); state.hover = -1;
    $('#hn-maxlayer').textContent = state.m.maxLayer;
    towers.build(d); towers.prev = null;
    cv.setAttribute('aria-label', `Grafo da Torre de Hanói com ${d} discos: ${fmt(state.m.puz.N)} vértices e ${fmt(state.m.edges.u.length)} arestas, em forma de triângulo de Sierpinski.`);
    renderFacts();
    setMode(state.mode, autoplay);
  }

  function setMode(mode, autoplay = false) {
    transport.pause();
    state.mode = mode; const m = state.m;
    if (mode === 'explore') {
      transport.setLength(m.trace.T, 0);
      state.t = 0; seek(0, 'force');
      if (autoplay && !motion.off) transport.play();
      else if (motion.off) transport.seek(m.trace.T - 1, 'step');
    } else {
      transport.setLength(m.path.length, 0);
      state.k = 0; thinker.reset('O BFS já terminou. A solução é lida seguindo pai[v] da meta até o início e invertendo: não há busca nova aqui.');
      seek(0, 'force');
      if (autoplay && !motion.off) transport.play();
    }
  }

  function renderFacts() {
    const m = state.m, d = m.d, V = m.res.states.length, E = m.res.edges / 2, P = m.res.depth[m.goalIdx], layers = m.res.maxDepth + 1;
    const ok = (a, b) => (a === b ? h('span', { class: 'ok-tag' }, h('span', { innerHTML: icon('check', 14) }), 'confere') : h('span', { class: 'bad-tag' }, 'não confere'));
    const row = (label, formula, val, found, unit) => h('div', { class: 'fact' }, h('dt', {}, label), h('dd', {}, h('span', { class: 'f-val' }, fmt(val)),
      h('span', { class: 'f-line' }, `${formula} · o BFS contou ${fmt(found)}${unit || ''}`, ok(val, found))));
    $('.facts-grid', $('#hn-facts')).replaceChildren(
      row('Vértices', `3^${d}`, 3 ** d, V), row('Arestas', `(3^${d + 1} − 3) / 2`, (3 ** (d + 1) - 3) / 2, E),
      row('Caminho ótimo (passos)', `2^${d} − 1`, 2 ** d - 1, P), row('Camadas do BFS', `2^${d}`, 2 ** d, layers));
  }

  // interação: dica de leitura ao passar o mouse
  cv.addEventListener('pointermove', (e) => {
    if (!state.m || !state.geom) return;
    const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    const m = state.m, disc = state.mode === 'solve' ? m.puz.N : m.trace.discovered(state.t);
    let best = -1, bd = 14 * 14;
    for (let s = 0; s < m.puz.N; s++) { if (m.ordOf[s] >= disc) continue; const dx = state.geom.px(s) - mx, dy = state.geom.py(s) - my, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = s; } }
    if (best !== state.hover) {
      state.hover = best; draw();
      if (best < 0) tip.hidden = true;
      else { const i = m.ordOf[best]; tip.hidden = false; tip.style.left = state.geom.px(best) + 'px'; tip.style.top = state.geom.py(best) + 'px'; tip.replaceChildren(h('code', {}, labelOf(best)), ` · camada ${m.res.depth[i]}`); }
    }
  });
  cv.addEventListener('pointerleave', () => { state.hover = -1; tip.hidden = true; draw(); });

  dIn.addEventListener('input', () => rebuild(true));
  pathChk.addEventListener('change', draw);
  $$('input[name="hn-mode"]', root).forEach((r) => r.addEventListener('change', () => r.checked && setMode(r.value, true)));

  // duelo
  new Duel($('#hn-duel'), {
    headingId: 'hn-duel-h', unit: 'passos',
    intro: 'O DFS aprofunda um ramo até o fim antes de voltar. Acha uma solução, mas quase nunca a mais curta. Rode e compare com o BFS do grafo atual.',
    run: () => runJob('compare', { puzzle: { kind: 'hanoi', d: state.m.d }, start: 0 }),
  });

  // teto de estados: erro projetado e alcançável
  const limitBtn = $('#hn-limit'), limitOut = $('#hn-limit-out');
  limitBtn.addEventListener('click', async () => {
    limitBtn.disabled = true; limitOut.hidden = true;
    try {
      const r = await runJob('limit-test', { d: 12 });
      limitOut.hidden = false;
      limitOut.replaceChildren(h('span', { innerHTML: icon('warn', 18) }), h('div', {}, h('b', {}, 'Limite de estados atingido'),
        `O BFS parou na camada ${r.layer} com ${fmt(r.discovered)} estados descobertos; o espaço completo tem ${fmt(r.total)}. O teto da interface é ${fmt(r.limit)} (por isso o 15-puzzle, com mais de 1,7 milhão de estados, ficou de fora).`));
    } catch (e) { limitOut.hidden = false; limitOut.textContent = e.message; }
    limitBtn.disabled = false;
  });

  return {
    enter() { if (!state.m) rebuild(true); else draw(); },
    leave() { transport.pause(); },
    key: (e) => transport.key(e),
    redraw: draw,
    transport,
  };
}
