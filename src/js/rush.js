// rush.js — Carta III. Regras reais (colisão por ocupação), BFS no Worker, carros arrastáveis.
import * as C from './core.js';
import { BfsTrace } from './trace.js';
import { Thinker, Transport } from './think.js';
import { Duel } from './compare.js';
import { RadialAtlas, LayerChart, buildPoints } from './atlas.js';
import { $, h, fmt, fmtMs, ramp, motion, runJob, announce, sleep } from './util.js';
import { icon } from './icons.js';

const COLORS = ['#E6D3B3', '#A9C7DB', '#CDBBE0', '#BBD6AC', '#F2C09B', '#C9D3D8', '#E4B7C4', '#CFD39A', '#A7D8D0', '#B9C0E6'];

export class RushBoard {
  constructor(el, { interactive = true, onCommit } = {}) {
    this.el = el; this.interactive = interactive; this.onCommit = onCommit; this.puz = null; this.s = 0; this.els = []; this.sel = -1; this.busy = false;
    if (interactive) el.addEventListener('pointerdown', (e) => { if (e.target === el) this.cellClick(e); });
  }
  setPuzzle(puz, s = puz.initial) {
    this.puz = puz; this.el.querySelectorAll('.car').forEach((c) => c.remove()); this.els = []; this.sel = -1;
    puz.cars.forEach((c, i) => {
      const lab = h('span', {}, c.id);
      const b = h('i', {}, lab);
      const d = h('div', { class: 'car' + (i === 0 ? ' x' : ''), 'data-dir': c.dir, style: { '--cc': COLORS[(i - 1 + COLORS.length) % COLORS.length], width: (c.dir === 'h' ? c.len : 1) * (100 / 6) + '%', height: (c.dir === 'v' ? c.len : 1) * (100 / 6) + '%' } }, b);
      if (this.interactive) {
        d.setAttribute('tabindex', '0'); d.setAttribute('role', 'button');
        d.addEventListener('pointerdown', (e) => this.down(e, i));
        d.addEventListener('keydown', (e) => this.key(e, i));
      } else d.setAttribute('aria-hidden', 'true');
      this.el.append(d); this.els[i] = d;
    });
    this.setState(s);
  }
  pos() { return this.puz.decode(this.s); }
  setState(s) {
    this.s = s; const a = this.puz.decode(s);
    this.puz.cars.forEach((c, i) => {
      const e = this.els[i], p = a[i], ln = this.puz.lane[i];
      e.style.left = ((c.dir === 'h' ? p : ln) * 100) / 6 + '%'; e.style.top = ((c.dir === 'h' ? ln : p) * 100) / 6 + '%';
      if (this.interactive) e.setAttribute('aria-label', `Carro ${c.id}${i === 0 ? ' (o vermelho, precisa sair)' : ''}, ${c.dir === 'h' ? 'horizontal' : 'vertical'}, ${c.len} casas, linha ${(c.dir === 'h' ? ln : p) + 1}, coluna ${(c.dir === 'h' ? p : ln) + 1}. Setas movem uma casa.`);
    });
  }
  range(i) {
    const a = this.pos(), g = this.puz.occupancy(a, i), c = this.puz.cars[i], ln = this.puz.lane[i];
    const cell = (p) => (c.dir === 'h' ? g[ln * 6 + p] : g[p * 6 + ln]);
    let lo = a[i], hi = a[i];
    while (lo > 0 && cell(lo - 1) < 0) lo--;
    while (hi + c.len < 6 && cell(hi + c.len) < 0) hi++;
    return [lo, hi, a[i]];
  }
  commit(i, to) {
    const [, , from] = this.range(i);
    if (to === from) return false;
    const next = this.s + (to - from) * this.puz.pow6[i];
    this.setState(next); this.onCommit && this.onCommit(next, { car: i, steps: Math.abs(to - from) });
    return true;
  }
  select(i) { this.sel = i; this.els.forEach((e, k) => e.classList.toggle('sel', k === i)); }
  key(e, i) {
    const c = this.puz.cars[i], map = c.dir === 'h' ? { ArrowLeft: -1, ArrowRight: 1 } : { ArrowUp: -1, ArrowDown: 1 };
    const d = map[e.key]; if (!d) return;
    e.preventDefault(); e.stopPropagation(); this.select(i);
    const [lo, hi, p] = this.range(i); const to = p + d;
    if (to < lo || to > hi) { announce(`O carro ${c.id} está bloqueado nessa direção.`); return; }
    this.commit(i, to);
  }
  down(e, i) {
    if (this.busy || e.button > 0) return;
    e.preventDefault(); const el = this.els[i]; el.setPointerCapture(e.pointerId); this.select(i); el.focus({ preventScroll: true });
    const rect = this.el.getBoundingClientRect(), cell = (rect.width - 12) / 6, c = this.puz.cars[i];
    const [lo, hi, p] = this.range(i), x0 = e.clientX, y0 = e.clientY; let f = p, moved = false;
    const move = (ev) => {
      const dlt = ((c.dir === 'h' ? ev.clientX - x0 : ev.clientY - y0)) / cell;
      if (Math.abs(dlt) > 0.12) { moved = true; el.classList.add('dragging'); }
      f = Math.max(lo, Math.min(hi, p + dlt));
      if (c.dir === 'h') el.style.left = (f * 100) / 6 + '%'; else el.style.top = (f * 100) / 6 + '%';
    };
    const up = () => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      el.classList.remove('dragging');
      const to = Math.round(f);
      if (moved && to !== p) this.commit(i, to); else this.setState(this.s);
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  cellClick(e) {
    if (this.busy) return;
    const rect = this.el.getBoundingClientRect(), cell = (rect.width - 12) / 6;
    const col = Math.floor((e.clientX - rect.left - 6) / cell), row = Math.floor((e.clientY - rect.top - 6) / cell);
    if (row < 0 || row > 5 || col < 0 || col > 5) return;
    const a = this.pos(), g = this.puz.occupancy(a); if (g[row * 6 + col] >= 0) return;
    const cands = [];
    this.puz.cars.forEach((c, i) => {
      const ln = this.puz.lane[i], p = a[i], target = c.dir === 'h' ? col : row;
      if ((c.dir === 'h' ? row : col) !== ln) return;
      const [lo, hi] = this.range(i);
      if (target < p && target >= lo) cands.push([p - target, i, target]);
      else if (target >= p + c.len && target - c.len + 1 <= hi) cands.push([target - (p + c.len - 1), i, target - c.len + 1]);
    });
    cands.sort((x, y) => x[0] - y[0]);
    if (!cands.length || (cands.length > 1 && cands[0][0] === cands[1][0])) return;
    this.select(cands[0][1]); this.commit(cands[0][1], cands[0][2]);
  }
  hint(car) { this.els.forEach((e, i) => e.classList.toggle('hint', i === car)); }
  async exit() {
    const x = this.els[0]; x.classList.add('leaving'); x.style.left = '100%'; await sleep(motion.off ? 10 : 720);
  }
}

export const stateLabel = (puz, s) => puz.decode(s).join('');

export function initRush() {
  const el = {
    board: $('#r-board'), dist: $('#r-dist-n'), moves: $('#r-moves'), hintOut: $('#r-hint-out'), win: $('#r-win'), levels: $('#r-levels'), proof: $('#r-proof'),
    loader: $('#r-loader'), loadT: $('#r-load-t'), loadS: $('#r-load-s'), loadBar: $('#r-load-bar'), err: $('#r-err'), cap: $('#r-atlas-cap'),
    stats: $('#r-stats'), table: $('#r-chart-table tbody'), solve: $('#r-solve'), hint: $('#r-hint'), trace: $('#r-trace'), reset: $('#r-reset'), hard: $('#r-hard'),
  };
  el.bar = el.loadBar.parentElement; el.levels.setAttribute('role', 'group');
  const capDefault = el.cap.textContent;
  const S = { li: 0, puz: null, s: 0, moves: 0, A: null, atlases: new Map(), valid: [], solving: false, cancel: false, loading: false, started: 0, won: false, trace: null, ids: null };

  const board = new RushBoard(el.board, { onCommit: (s, info) => { if (S.solving) stopSolve(); S.s = s; S.moves += info.steps; S.dfsPath = null; S.trace = null; transport.setLength(0); thinker.reset(); atlas.setOverlay(null, 0); duel.reset(); update(); } });
  const atlas = new RadialAtlas($('#r-atlas'), { onPickLayer: (L) => pickLayer(L), onHoverLayer: (L) => { el.cap.textContent = L < 0 ? capDefault : `Camada ${L}: ${fmt(S.A.layerCounts[L])} posições a ${L} passos da saída. Clique para carregar uma.`; } });
  const chart = new LayerChart($('#r-chart'), { onPickLayer: (L) => pickLayer(L) });
  chart.setCounts([], 20);
  const thinker = new Thinker($('#r-think'), { empty: 'Aperte "Ver o BFS pensando" para acompanhar a fila e a camada a partir da posição atual dos carros.' });
  const transport = new Transport($('#r-transport'), {
    onSeek: (t, src) => traceSeek(t, src),
    label: (t) => `passo ${fmt(t + 1)} de ${fmt(S.trace.T)} · camada ${S.trace.depth[t]}`,
    layerJump: (t, dir) => (dir > 0 ? S.trace.nextLayer(t) : S.trace.prevLayer(t)), seconds: 14,
  });
  const duel = new Duel($('#r-duel'), {
    headingId: 'r-duel-h', unit: 'passos',
    intro: 'Da posição atual até a saída: o BFS devolve o mínimo; o DFS devolve a primeira solução que encontrar, geralmente cheia de voltas.',
    run: () => runJob('compare', { puzzle: { kind: 'rush', level: S.puz.level }, start: S.s }),
    onResult: (r) => {
      if (!S.A || !r || r.dfs.len < 0) { S.dfsPath = null; drawPaths(); return; }
      const idx = r.dfs.path.map((s) => S.A.idx.get(s)).filter((i) => i != null); S.dfsPath = idx; drawPaths();
    },
  });

  const idxOf = (s) => (S.A ? S.A.idx.get(s) : undefined);
  function pathFrom(s) { const out = []; let i = idxOf(s), g = 0; while (i != null && i >= 0 && g++ < 400) { out.push(i); i = S.A.parent[i]; } return out; }
  function drawPaths() {
    if (!S.A) return; const i = idxOf(S.s);
    atlas.setMarker(i != null ? i : null); atlas.setPath(i != null ? pathFrom(S.s) : [], S.dfsPath || null);
  }
  const dirText = (c, d) => (c.dir === 'h' ? (d > 0 ? 'direita' : 'esquerda') : d > 0 ? 'baixo' : 'cima');

  function update({ keepHint = false } = {}) {
    if (!keepHint) { board.hint(-1); el.hintOut.textContent = ''; }
    board.setState(S.s);
    el.moves.textContent = `${S.moves} ${S.moves === 1 ? 'passo' : 'passos'}`;
    const i = idxOf(S.s), d = i != null ? S.A.depth[i] : null;
    el.dist.textContent = d == null ? '…' : String(d);
    el.dist.parentElement.style.setProperty('--dist-c', d == null ? 'var(--rule-2)' : ramp(d / S.A.maxDepth));
    if (d != null) chart.setCurrent(d);
    drawPaths();
    const won = S.puz.isGoal(S.s);
    el.solve.disabled = (!S.A || won) && !S.solving; el.hint.disabled = !S.A || won; el.trace.disabled = !S.A || won || S.loading;
    if (won && !S.won) win();
    if (!won) { S.won = false; el.win.hidden = true; board.els[0].classList.remove('leaving'); }
  }
  async function win() {
    S.won = true;
    const best = S.startDist;
    el.win.hidden = false;
    el.win.replaceChildren(h('span', { innerHTML: icon('check', 18) }), h('div', {}, h('b', {}, 'Saída livre!'),
      S.moves ? `Você usou ${S.moves} ${S.moves === 1 ? 'passo' : 'passos'}${best != null ? `; o mínimo era ${best}${S.moves === best ? ' — perfeito.' : '.'}` : '.'}` : 'O carro vermelho já estava na saída.'));
    announce('Saída livre!');
    await board.exit();
  }
  function load(s, { fresh = true, msg } = {}) {
    stopSolve(); S.s = s; S.moves = 0; S.dfsPath = null; S.trace = null; S.won = false; el.win.hidden = true;
    board.els[0] && board.els[0].classList.remove('leaving');
    const i = idxOf(s); S.startDist = i != null ? S.A.depth[i] : null;
    transport.setLength(0); thinker.reset(); atlas.setOverlay(null, 0); duel.reset();
    update(); if (msg) announce(msg);
  }
  function setLevel(li) {
    stopSolve(); S.li = li; S.puz = C.rush(C.RUSH_LEVELS[li]); S.A = S.atlases.get(li) || null;
    S.moves = 0; S.won = false; S.dfsPath = null; S.trace = null; el.win.hidden = true; el.hintOut.textContent = '';
    transport.setLength(0); thinker.reset(); duel.reset(); atlas.setOverlay(null, 0);
    board.setPuzzle(S.puz); S.s = S.puz.initial;
    [...el.levels.children].forEach((b, k) => b.setAttribute('aria-pressed', k === li));
    el.err.hidden = true;
    if (S.A) { applyAtlas(false); } else { atlas.clear(); chart.setCounts([], 20); el.stats.replaceChildren(); load(S.puz.initial); ensure(); }
  }

  // ── ações
  function nextState() {
    const i = idxOf(S.s); if (i == null || S.A.depth[i] === 0) return null;
    return S.A.order[S.A.parent[i]];
  }
  function hint() {
    const n = nextState(); if (n == null) return;
    const m = C.rushMoveBetween(S.puz, S.s, n), c = S.puz.cars[m.car];
    update(); board.hint(m.car);
    const t = `Dica: mova o carro ${c.id} uma casa para ${dirText(c, m.dir)}.`; el.hintOut.textContent = t; announce(t);
  }
  function stopSolve() { S.cancel = true; S.solving = false; const ic = el.solve.querySelector('[data-ico]'); if (ic) ic.innerHTML = icon('play', 18); el.solve.lastChild.textContent = 'Resolver'; }
  async function solve() {
    if (S.solving) { stopSolve(); return; }
    if (!S.A || S.puz.isGoal(S.s)) return;
    S.solving = true; S.cancel = false; board.busy = true;
    el.solve.querySelector('[data-ico]').innerHTML = icon('pause', 18); el.solve.lastChild.textContent = 'Parar';
    while (!S.cancel) {
      const n = nextState(); if (n == null) break;
      S.s = n; S.moves++; update(); await sleep(motion.off ? 60 : 380);
    }
    board.busy = false; stopSolve();
  }
  function pickLayer(L) {
    if (!S.A || !S.A.layerCounts[L]) return;
    const n = S.A.layerCounts[L]; load(S.A.order[S.A.layerOff[L] + ((Math.random() * n) | 0)], { msg: `Posição aleatória da camada ${L}.` });
  }
  el.reset.addEventListener('click', () => { if (S.puz) load(S.puz.initial, { msg: 'Fase reiniciada.' }); });
  el.hard.addEventListener('click', () => { if (S.A) load(S.A.order[S.A.order.length - 1], { msg: `Pior posição deste tabuleiro: ${S.A.maxDepth} passos até a saída.` }); });
  el.hint.addEventListener('click', hint); el.solve.addEventListener('click', solve);

  // ── BFS pensando
  el.trace.addEventListener('click', async () => {
    if (!S.A) return; el.trace.disabled = true; const lbl = el.trace.lastChild.textContent; el.trace.lastChild.textContent = 'Rodando o BFS no Worker…';
    try {
      const r = await runJob('rush-trace', { level: S.puz.level, start: S.s });
      if (!r.processed) return;
      S.trace = new BfsTrace({ ...r }); S.ids = new Int32Array(r.n);
      for (let i = 0; i < r.n; i++) { const k = S.A.idx.get(r.states[i]); S.ids[i] = k == null ? -1 : k; }
      transport.setLength(S.trace.T, 0); traceSeek(0, 'force');
      if (!motion.off) transport.play(); else transport.seek(S.trace.T - 1, 'step');
    } catch (e) { showErr('O BFS não terminou', e.message); }
    el.trace.lastChild.textContent = lbl; el.trace.disabled = false;
  });
  function traceSeek(t) {
    const tr = S.trace; if (!tr) return;
    const q = tr.queueLen(t), items = tr.queueIdx(t, 5).map((i) => ({ label: stateLabel(S.puz, tr.states[i]), layer: tr.depth[i] }));
    const found = tr.goal >= 0 && tr.discovered(t) > tr.goal && (t === 0 || tr.discovered(t - 1) <= tr.goal);
    thinker.update({ label: stateLabel(S.puz, tr.states[t]), layer: tr.depth[t], maxLayer: tr.maxDepth, visited: tr.discovered(t), queue: q, edges: tr.edgesSeen(t), newCount: tr.newCount(t), deg: tr.deg[t], items, more: q - items.length, found }, { slow: false });
    atlas.setOverlay(S.ids, tr.discovered(t));
  }

  // ── atlas da fase (Worker)
  function showErr(title, msg, retry = true) {
    el.err.hidden = false;
    el.err.replaceChildren(h('span', { innerHTML: icon('warn', 18) }), h('div', {}, h('b', {}, title), msg, retry ? h('div', {}, h('button', { class: 'btn', type: 'button', onclick: () => { el.err.hidden = true; ensure(); } }, 'Tentar de novo')) : null));
  }
  async function ensure() {
    const li = S.li; if (S.loading) return;
    S.loading = true; el.loader.hidden = false; el.err.hidden = true; el.bar.classList.add('indet');
    try {
      const A = await runJob('rush-atlas', { level: S.puz.level }, (m) => { el.loadT.textContent = 'Explorando todas as posições…'; el.loadS.textContent = `camada ${m.layer} · ${fmt(m.discovered)} posições`; });
      el.loader.hidden = true; el.bar.classList.remove('indet');
      if (A.truncated) { showErr('Limite de estados atingido', `A busca parou na camada ${A.layer} com ${fmt(A.discovered)} posições (teto: 500.000). Esta fase é grande demais para o atlas.`, false); S.loading = false; return; }
      A.idx = new Map(); A.order.forEach((k, i) => A.idx.set(k, i));
      A.layerOff = new Int32Array(A.layerCounts.length + 1); A.layerCounts.forEach((c, L) => { A.layerOff[L + 1] = A.layerOff[L] + c; });
      S.atlases.set(li, A); S.loading = false;
      if (li === S.li) { S.A = A; applyAtlas(true); }
    } catch (e) { el.loader.hidden = true; showErr('Não consegui montar o atlas', e.message); }
    S.loading = false;
  }
  function applyAtlas(reveal) {
    const A = S.A, layerArr = new Uint8Array(A.order.length);
    A.layerCounts.forEach((c, L) => layerArr.fill(L, A.layerOff[L], A.layerOff[L] + c));
    atlas.setData(buildPoints(layerArr, A.maxDepth, A.parent), A.layerCounts); chart.setCounts(A.layerCounts, A.maxDepth);
    el.loader.hidden = true;
    el.stats.replaceChildren(
      h('div', {}, h('dd', {}, fmt(A.V)), h('dt', {}, 'posições alcançáveis')), h('div', {}, h('dd', {}, fmt(A.E)), h('dt', {}, 'movimentos (arestas)')),
      h('div', {}, h('dd', {}, String(A.maxDepth)), h('dt', {}, 'pior posição (passos)')), h('div', {}, h('dd', {}, fmtMs(A.ms)), h('dt', {}, 'BFS no Worker')));
    el.table.replaceChildren(...A.layerCounts.map((c, L) => h('tr', {}, h('td', {}, String(L)), h('td', {}, fmt(c)))));
    S.startDist = A.depth[A.idx.get(S.s)];
    update(); reveal ? atlas.reveal(2200).then(drawPaths) : atlas.showAll();
  }

  // ── fases conferidas
  function renderLevels() {
    el.levels.replaceChildren(...C.RUSH_LEVELS.map((L, i) => {
      const v = S.valid[i];
      return h('button', { type: 'button', class: 'lv', 'aria-pressed': String(i === S.li), onclick: () => setLevel(i) }, h('b', {}, `Fase ${i + 1}`), h('span', {}, `${L.name} · ${v ? (v.ok ? v.len + ' passos' : 'inválida') : '…'}`));
    }));
    el.proof.replaceChildren(...C.RUSH_LEVELS.map((L, i) => {
      const v = S.valid[i];
      return h('li', {}, h('b', {}, `${i + 1}. ${L.name}`),
        v ? h('code', {}, `${v.len} passos`) : h('code', { class: 'pend' }, 'conferindo…'),
        v ? h('code', {}, v.ok ? '' : '', v.ok ? h('span', { class: 'ok-tag' }, h('span', { innerHTML: icon('check', 13) }), `replay ok · ${fmt(v.visited)} est.`) : h('span', { class: 'bad-tag' }, 'replay falhou')) : h('code', { class: 'pend' }, ''));
    }));
  }
  let validating = false;
  async function validate() {
    if (validating || S.valid.length === C.RUSH_LEVELS.length) return; validating = true;
    try {
      await runJob('rush-validate', { levels: C.RUSH_LEVELS }, (m) => { S.valid[m.row.index] = m.row; renderLevels(); });
    } catch (e) { el.proof.replaceChildren(h('li', {}, h('span', { class: 'bad-tag' }, 'Não consegui conferir as fases: ' + e.message))); }
    validating = false; renderLevels();
  }

  renderLevels();
  return {
    enter() { if (!S.puz) setLevel(0); validate(); atlas.draw(); chart.draw(); },
    leave() { transport.pause(); stopSolve(); },
    key(e) {
      const k = e.key.toLowerCase();
      if (k === 's') { solve(); return true; } if (k === 'd') { hint(); return true; } if (k === 'r') { el.reset.click(); return true; }
      return transport.key(e);
    },
    redraw() { atlas.draw(); chart.draw(); },
    get state() { return S; },
  };
}
