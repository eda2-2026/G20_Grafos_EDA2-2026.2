// eight.js — Carta II. BFS reverso a partir da meta no Worker (181.440 estados), atlas radial, tabuleiro jogável.
import * as C from './core.js';
import { BfsTrace } from './trace.js';
import { Thinker, Transport } from './think.js';
import { Duel } from './compare.js';
import { RadialAtlas, LayerChart, buildPoints } from './atlas.js';
import { $, h, fmt, fmtMs, ramp, motion, runJob, announce, sleep } from './util.js';
import { icon } from './icons.js';

export const permLabel = (r) => C.unrank9(r).join('').replace('0', '_');
const parityReachable = (p) => { let inv = 0; for (let i = 0; i < 9; i++) for (let j = i + 1; j < 9; j++) if (p[i] && p[j] && p[i] > p[j]) inv++; return inv % 2 === 0; };

/** Tabuleiro 3×3 com peças posicionadas por CSS (left/top) para deslizarem de verdade. */
export class EightBoard {
  constructor(el, { interactive = true, onMove } = {}) {
    this.el = el; this.onMove = onMove; this.perm = C.EIGHT_GOAL_PERM.slice(); this.tiles = [];
    el.classList.add('board8');
    for (let n = 1; n <= 8; n++) {
      const b = h(interactive ? 'button' : 'div', { class: 'tile', type: interactive ? 'button' : null, 'data-n': n, onclick: interactive ? () => this.onMove && this.onMove(n) : null }, String(n));
      if (!interactive) b.setAttribute('aria-hidden', 'true');
      this.tiles[n] = b; el.append(b);
    }
    if (interactive) el.addEventListener('keydown', (e) => this.key(e));
  }
  blank() { return this.perm.indexOf(0); }
  set(perm, hintTile = 0) {
    this.perm = perm.slice();
    const z = this.blank(), zr = (z / 3) | 0, zc = z % 3;
    for (let i = 0; i < 9; i++) {
      const n = perm[i]; if (!n) continue;
      const t = this.tiles[n], r = (i / 3) | 0, c = i % 3;
      t.style.setProperty('--r', r); t.style.setProperty('--c', c);
      const near = Math.abs(r - zr) + Math.abs(c - zc) === 1;
      t.classList.toggle('hint', n === hintTile);
      if (t.tagName === 'BUTTON') t.setAttribute('aria-label', `Peça ${n}, linha ${r + 1}, coluna ${c + 1}${near ? ', pode deslizar' : ''}`);
    }
  }
  /** índice da peça (número) que a seta empurraria para dentro do vazio */
  key(e) {
    const d = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, 1], ArrowRight: [0, -1] }[e.key];
    if (!d || e.shiftKey || e.ctrlKey) return;
    const z = this.blank(), r = ((z / 3) | 0) + d[0], c = (z % 3) + d[1];
    e.preventDefault(); e.stopPropagation();
    if (r < 0 || r > 2 || c < 0 || c > 2) return;
    this.onMove && this.onMove(this.perm[r * 3 + c]);
    const t = this.tiles[this.perm[r * 3 + c]]; // peça movida mantém o foco
    if (t && t.focus) t.focus({ preventScroll: true });
  }
}

export function initEight() {
  const el = {
    dist: $('#e-dist'), distN: $('#e-dist-n'), distT: $('#e-dist-t'), comp: $('#e-comp'), moves: $('#e-moves'),
    loader: $('#e-loader'), loadT: $('#e-load-t'), loadS: $('#e-load-s'), loadBar: $('#e-load-bar'), err: $('#e-err'), cap: $('#e-atlas-cap'),
    stats: $('#e-stats'), table: $('#e-chart-table tbody'), solve: $('#e-solve'), hint: $('#e-hint'), trace: $('#e-trace'),
  };
  el.bar = el.loadBar.parentElement;
  const capDefault = el.cap.textContent;
  const S = { perm: [8, 1, 3, 4, 0, 2, 7, 6, 5], rank: 0, A: null, pts: null, idxOfRank: null, moves: 0, solving: false, cancel: false, trace: null, ids: null, hintTile: 0, loading: false };
  S.rank = C.rank9(S.perm);

  const board = new EightBoard($('#e-board'), { onMove: (n) => userMove(n) });
  board.el.setAttribute('role', 'group');
  const atlas = new RadialAtlas($('#e-atlas'), {
    onPickLayer: (L) => pickLayer(L),
    onHoverLayer: (L) => { el.cap.textContent = L < 0 ? capDefault : `Camada ${L}: ${fmt(S.A.layerCounts[L])} tabuleiros a ${L} passos da meta. Clique para carregar um deles.`; },
  });
  const chart = new LayerChart($('#e-chart'), { onPickLayer: (L) => pickLayer(L) });
  chart.setCounts([], 31);
  const thinker = new Thinker($('#e-think'), { empty: 'Aperte "Ver o BFS pensando" para acompanhar a fila, a camada e a linha do pseudocódigo a partir do tabuleiro atual.' });
  thinker.reset();

  const transport = new Transport($('#e-transport'), {
    onSeek: (t, src) => traceSeek(t, src),
    label: (t) => `passo ${fmt(t + 1)} de ${fmt(S.trace.T)} · camada ${S.trace.depth[t]}`,
    layerJump: (t, dir) => (dir > 0 ? S.trace.nextLayer(t) : S.trace.prevLayer(t)),
    seconds: 18,
  });

  const duel = new Duel($('#e-duel'), {
    headingId: 'e-duel-h', unit: 'passos',
    intro: 'Do tabuleiro atual até a meta: BFS com a menor solução possível contra DFS com a primeira que encontrar. No atlas, o fio vermelho é o BFS e o tracejado escuro é o DFS.',
    run: () => runJob('compare', { puzzle: { kind: 'eight' }, start: S.rank }),
    onResult: (r) => {
      if (!S.A) return;
      if (!r || r.dfs.len < 0) { drawPaths(); return; }
      const toIdx = (list) => list.map((s) => S.idxOfRank[s]).filter((i) => i >= 0);
      const dfsIdx = toIdx(r.dfs.path); S.dfsPath = dfsIdx.length > 3000 ? dfsIdx.filter((_, i) => i % Math.ceil(dfsIdx.length / 3000) === 0) : dfsIdx;
      drawPaths();
    },
  });

  // ── desenho de estado
  function pathFrom(rank) {
    const out = []; let r = rank, guard = 0;
    while (r >= 0 && guard++ < 64) { const i = S.idxOfRank[r]; if (i < 0) return []; out.push(i); if (r === C.EIGHT_GOAL) break; r = S.A.next[r]; }
    return out;
  }
  function drawPaths() {
    if (!S.A) return;
    const i = S.idxOfRank[S.rank];
    atlas.setMarker(i >= 0 ? i : null); atlas.setStart(null);
    atlas.setPath(i >= 0 ? pathFrom(S.rank) : [], S.dfsPath || null);
  }
  function refresh({ keepHint = false } = {}) {
    if (!keepHint) S.hintTile = 0;
    board.set(S.perm, S.hintTile);
    el.moves.textContent = `${S.moves} ${S.moves === 1 ? 'movimento' : 'movimentos'}`;
    if (!S.A) {
      const ok = parityReachable(S.perm);
      el.distN.textContent = '…'; el.distT.textContent = 'calculando o atlas'; el.dist.classList.remove('unreachable'); el.dist.style.removeProperty('--dist-c');
      el.comp.className = 'comp-badge'; el.comp.textContent = ok ? '' : '';
      return;
    }
    const d = S.A.dist[S.rank], reach = d !== 255;
    el.dist.classList.toggle('unreachable', !reach);
    if (reach) {
      el.distN.textContent = String(d); el.distT.textContent = d === 0 ? 'na meta' : d === 1 ? 'passo até a meta (ótimo)' : 'passos até a meta (ótimo)';
      el.dist.style.setProperty('--dist-c', ramp(d / S.A.maxDepth));
      el.comp.className = 'comp-badge ok'; el.comp.replaceChildren(h('span', { innerHTML: icon('check', 16) }), `Componente A: alcança a meta (${fmt(S.A.sizes[S.A.comp[C.EIGHT_GOAL]])} tabuleiros)`);
      chart.setCurrent(d);
    } else {
      el.distN.textContent = '∞'; el.distT.textContent = 'inalcançável: a meta não existe para este tabuleiro';
      el.dist.style.removeProperty('--dist-c');
      el.comp.className = 'comp-badge bad'; el.comp.replaceChildren(h('span', { innerHTML: icon('warn', 16) }), `Componente B: ${fmt(S.A.sizes[S.A.comp[S.rank]])} tabuleiros que nunca chegam à meta`);
      chart.setCurrent(-1);
    }
    el.trace.disabled = !reach || S.loading;
    el.trace.title = reach ? '' : 'Do outro componente o BFS varre tudo e nunca acha a meta';
    el.solve.disabled = !reach && !S.solving; el.hint.disabled = !reach;
    drawPaths();
    announce(reach ? `${d} passos até a meta.` : 'Tabuleiro inalcançável: componente B.');
  }
  function load(rank, announceMsg) {
    stopSolve(); S.rank = rank; S.perm = C.unrank9(rank); S.moves = 0; S.dfsPath = null; S.trace = null; S.ids = null;
    transport.setLength(0); thinker.reset(); atlas.setOverlay(null, 0); duel.reset();
    refresh(); if (announceMsg) announce(announceMsg);
  }

  // ── jogo
  function userMove(n) {
    if (S.solving) stopSolve();
    const i = S.perm.indexOf(n), z = S.perm.indexOf(0);
    if (Math.abs(((i / 3) | 0) - ((z / 3) | 0)) + Math.abs((i % 3) - (z % 3)) !== 1) { announce(`A peça ${n} não está ao lado do vazio.`); return; }
    S.perm[z] = n; S.perm[i] = 0; S.rank = C.rank9(S.perm); S.moves++; S.dfsPath = null; S.trace = null;
    transport.setLength(0); thinker.reset(); atlas.setOverlay(null, 0); duel.reset();
    refresh();
  }
  function nextTile() {
    if (!S.A || S.A.dist[S.rank] === 255 || S.rank === C.EIGHT_GOAL) return 0;
    const np = C.unrank9(S.A.next[S.rank]); return S.perm[np.indexOf(0)];
  }
  function hint() {
    const n = nextTile();
    if (!n) { announce('Nada a sugerir: já está na meta ou é inalcançável.'); return; }
    S.hintTile = n; refresh({ keepHint: true }); announce(`Dica: deslize a peça ${n}.`);
  }
  function stopSolve() { S.cancel = true; S.solving = false; el.solve.querySelector('[data-ico]').innerHTML = icon('play', 18); el.solve.lastChild.textContent = 'Resolver'; }
  async function solve() {
    if (S.solving) { stopSolve(); return; }
    if (!S.A || S.A.dist[S.rank] === 255 || S.rank === C.EIGHT_GOAL) return;
    S.solving = true; S.cancel = false; const start = S.moves;
    el.solve.querySelector('[data-ico]').innerHTML = icon('pause', 18); el.solve.lastChild.textContent = 'Parar';
    while (!S.cancel && S.rank !== C.EIGHT_GOAL) {
      const n = nextTile(); if (!n) break;
      const i = S.perm.indexOf(n), z = S.perm.indexOf(0);
      S.perm[z] = n; S.perm[i] = 0; S.rank = C.rank9(S.perm); S.moves++; S.dfsPath = null;
      refresh();
      await sleep(motion.off ? 60 : 420);
    }
    const done = S.rank === C.EIGHT_GOAL;
    stopSolve();
    if (done) { el.moves.textContent = `Resolvido com ${S.moves - start} movimentos: o mínimo possível`; announce(`Resolvido com ${S.moves - start} movimentos.`); }
  }
  function randomReachable() {
    if (S.A) { const o = S.A.order, i = (Math.random() * o.length) | 0; return o[i]; }
    let r = C.EIGHT_GOAL; for (let k = 0; k < 40; k++) { const nb = C.eightNeighbors(r); r = nb[(Math.random() * nb.length) | 0]; } return r;
  }
  function pickLayer(L) {
    if (!S.A || !S.A.layerCounts[L]) return;
    const start = S.layerOff[L], n = S.A.layerCounts[L];
    load(S.A.order[start + ((Math.random() * n) | 0)], `Estado aleatório da camada ${L}.`);
  }
  function swapTwo() {
    stopSolve();
    const tiles = S.perm.map((v, i) => [v, i]).filter(([v]) => v); const a = (Math.random() * 8) | 0; let b = (a + 1 + ((Math.random() * 7) | 0)) % 8;
    const p = S.perm.slice(); [p[tiles[a][1]], p[tiles[b][1]]] = [p[tiles[b][1]], p[tiles[a][1]]];
    load(C.rank9(p), `Troquei as peças ${tiles[a][0]} e ${tiles[b][0]}: a paridade das inversões mudou.`);
  }
  $('#e-shuffle').addEventListener('click', () => load(randomReachable(), 'Embaralhado.'));
  $('#e-hard').addEventListener('click', () => {
    if (!S.A) return; const h2 = S.A.hardest; S.hardToggle = !S.hardToggle;
    load(h2[S.hardToggle ? 1 % h2.length : 0], `Um dos estados mais difíceis: ${S.A.maxDepth} passos.`);
  });
  $('#e-swap').addEventListener('click', swapTwo);
  el.hint.addEventListener('click', hint);
  el.solve.addEventListener('click', solve);

  // ── BFS pensando (traço a partir do tabuleiro atual)
  el.trace.addEventListener('click', async () => {
    if (!S.A || S.A.dist[S.rank] === 255) return;
    el.trace.disabled = true; const lbl = el.trace.lastChild.textContent; el.trace.lastChild.textContent = 'Rodando o BFS no Worker…';
    try {
      const r = await runJob('eight-trace', { start: S.rank });
      if (!r.processed) { announce('Já está na meta: o BFS termina sem expandir nada.'); el.trace.lastChild.textContent = lbl; el.trace.disabled = false; return; }
      S.trace = new BfsTrace({ ...r });
      S.ids = new Int32Array(r.n); for (let i = 0; i < r.n; i++) S.ids[i] = S.idxOfRank[r.states[i]];
      transport.setLength(S.trace.T, 0); traceSeek(0, 'force');
      if (!motion.off) transport.play(); else transport.seek(S.trace.T - 1, 'step');
    } catch (e) { showErr('O BFS não terminou', e.message); }
    el.trace.lastChild.textContent = lbl; el.trace.disabled = false;
  });
  function traceSeek(t, src) {
    const tr = S.trace; if (!tr) return;
    const q = tr.queueLen(t), items = tr.queueIdx(t, 5).map((i) => ({ label: permLabel(tr.states[i]), layer: tr.depth[i] }));
    const found = tr.goal >= 0 && tr.discovered(t) > tr.goal && (t === 0 || tr.discovered(t - 1) <= tr.goal);
    thinker.update({ label: permLabel(tr.states[t]), layer: tr.depth[t], maxLayer: tr.maxDepth, visited: tr.discovered(t), queue: q, edges: tr.edgesSeen(t), newCount: tr.newCount(t), deg: tr.deg[t], items, more: q - items.length, found }, { slow: src === 'step' });
    atlas.setOverlay(S.ids, tr.discovered(t));
  }

  // ── carregamento do atlas (BFS reverso + componentes, no Worker)
  function showErr(title, msg) {
    el.err.hidden = false;
    el.err.replaceChildren(h('span', { innerHTML: icon('warn', 18) }), h('div', {}, h('b', {}, title), msg, h('div', {}, h('button', { class: 'btn', type: 'button', onclick: () => { el.err.hidden = true; ensure(true); } }, 'Tentar de novo'))));
  }
  async function ensure(force) {
    if ((S.A && !force) || S.loading) return;
    S.loading = true; el.loader.hidden = false; el.err.hidden = true; el.bar.classList.remove('indet');
    const counts = [1]; let prev = 1;
    try {
      const A = await runJob('eight-atlas', {}, (m) => {
        const frac = Math.min(1, m.discovered / 181440);
        if (m.stage === 'bfs') {
          counts[m.layer] = m.discovered - prev; prev = m.discovered; chart.setCounts(counts.slice(), 31);
          el.loadT.textContent = 'BFS reverso a partir da meta…'; el.loadS.textContent = `camada ${m.layer} · ${fmt(m.discovered)} de ~181.440 estados`;
          el.loadBar.style.width = frac * 92 + '%'; el.bar.setAttribute('aria-valuenow', Math.round(frac * 92));
        } else {
          el.loadT.textContent = 'Componentes conexos…'; el.loadS.textContent = 'varrendo as 362.880 permutações';
          el.loadBar.style.width = '96%'; el.bar.classList.add('indet'); el.bar.setAttribute('aria-valuenow', 96);
        }
      });
      S.A = A;
      const layerArr = new Uint8Array(A.order.length); let p = 0;
      S.layerOff = new Int32Array(A.layerCounts.length + 1);
      A.layerCounts.forEach((c, L) => { S.layerOff[L] = p; layerArr.fill(L, p, p + c); p += c; });
      S.idxOfRank = new Int32Array(C.EIGHT_TOTAL).fill(-1); A.order.forEach((r, i) => { S.idxOfRank[r] = i; });
      const parentIdx = new Int32Array(A.order.length); for (let i = 0; i < parentIdx.length; i++) { const nx = A.next[A.order[i]]; parentIdx[i] = nx >= 0 ? S.idxOfRank[nx] : -1; }
      S.pts = buildPoints(layerArr, A.maxDepth, parentIdx);
      atlas.setData(S.pts, A.layerCounts); chart.setCounts(A.layerCounts, A.maxDepth);
      el.loader.hidden = true; el.loadBar.style.width = '100%'; S.loading = false;
      renderStats(A); refresh(); atlas.reveal(2600).then(drawPaths);
      announce(`Atlas pronto: ${fmt(A.V)} estados alcançáveis, profundidade máxima ${A.maxDepth}.`);
    } catch (e) {
      el.loader.hidden = true; showErr('Não consegui montar o atlas', e.message);
    }
    S.loading = false;
  }
  function renderStats(A) {
    const ok = (a, b) => h('span', { class: a === b ? 'ok-tag' : 'bad-tag' }, a === b ? h('span', { innerHTML: icon('check', 14) }) : null, a === b ? 'confere' : 'difere');
    el.stats.replaceChildren(
      h('div', {}, h('dd', {}, fmt(A.V)), h('dt', {}, 'estados alcançáveis'), ok(A.V, 181440)),
      h('div', {}, h('dd', {}, String(A.maxDepth)), h('dt', {}, 'profundidade máxima'), ok(A.maxDepth, 31)),
      h('div', {}, h('dd', {}, `${A.sizes.length}`), h('dt', {}, `componentes (${A.sizes.map(fmt).join(' + ')})`), ok(A.sizes.length, 2)),
      h('div', {}, h('dd', {}, fmtMs(A.ms)), h('dt', {}, 'BFS + componentes, no Worker')));
    el.table.replaceChildren(...A.layerCounts.map((c, L) => h('tr', {}, h('td', {}, String(L)), h('td', {}, fmt(c)))));
  }

  refresh();
  return {
    enter() { ensure(); atlas.draw(); chart.draw(); },
    leave() { transport.pause(); stopSolve(); },
    key(e) {
      const k = e.key.toLowerCase();
      if (k === 's') { solve(); return true; } if (k === 'd') { hint(); return true; } if (k === 'r') { load(randomReachable(), 'Embaralhado.'); return true; }
      return transport.key(e);
    },
    redraw() { atlas.draw(); chart.draw(); },
    get state() { return S; },
  };
}
