// worker.js — toda a computação pesada fora da thread da interface. Mesmo core.js da UI.
import * as C from './core.js';

const LIMIT = 500000;
const post = (id, type, data, transfer) => self.postMessage({ id, type, ...data }, transfer || []);

function puzzleFrom(p) {
  if (p.kind === 'hanoi') return C.hanoi(p.d);
  if (p.kind === 'eight') return C.eight;
  if (p.kind === 'rush') return C.rush(p.level);
  throw new Error('puzzle desconhecido: ' + p.kind);
}

function packTrace(res) {
  const n = res.states.length;
  return {
    states: Float64Array.from(res.states),
    depth: Uint8Array.from(res.depth),
    parent: Int32Array.from(res.parent),
    deg: Uint8Array.from(res.deg),
    goal: res.goal, processed: res.processed, truncated: res.truncated, n,
  };
}
const bufs = (t) => [t.states.buffer, t.depth.buffer, t.parent.buffer, t.deg.buffer];

const jobs = {
  'eight-atlas'(id) {
    const t0 = performance.now();
    const { res, dist, next } = C.eightAtlas((layer, discovered) => post(id, 'progress', { stage: 'bfs', layer, discovered }));
    post(id, 'progress', { stage: 'components', layer: res.maxDepth, discovered: res.states.length });
    const { comp, sizes } = C.eightComponents();
    const order = Int32Array.from(res.states);
    const hardest = res.states.filter((_, i) => res.depth[i] === res.maxDepth);
    const out = {
      dist, next, order, comp, sizes, hardest,
      layerCounts: res.layerCounts, V: res.states.length, E: res.edges / 2, maxDepth: res.maxDepth, ms: performance.now() - t0,
    };
    post(id, 'done', { result: out }, [dist.buffer, next.buffer, order.buffer, comp.buffer]);
  },

  'eight-trace'(id, { start }) {
    const res = C.bfs([start], C.eightNeighbors, { isGoal: C.eight.isGoal, limit: LIMIT });
    const t = packTrace(res);
    post(id, 'done', { result: t }, bufs(t));
  },

  'rush-validate'(id, { levels }) {
    const out = [];
    levels.forEach((level, li) => {
      const t0 = performance.now();
      const p = C.rush(level);
      const res = C.bfs([p.initial], p.neighbors, { isGoal: p.isGoal, limit: LIMIT });
      const path = res.goal >= 0 ? C.pathTo(res, res.goal) : [];
      const ok = res.goal >= 0 && path[0] === p.initial && C.replayRush(p, path);
      out.push({ index: li, len: res.goal >= 0 ? res.depth[res.goal] : -1, visited: res.states.length, ok, ms: performance.now() - t0 });
      post(id, 'progress', { done: li + 1, total: levels.length, row: out[out.length - 1] });
    });
    post(id, 'done', { result: out });
  },

  'rush-atlas'(id, { level }) {
    const t0 = performance.now();
    const p = C.rush(level);
    const r = C.rushAtlas(p, (layer, discovered) => post(id, 'progress', { stage: 'bfs', layer, discovered }), LIMIT);
    if (r.truncated) return post(id, 'done', { result: { truncated: true, discovered: r.all.states.length, layer: r.all.layerReached } });
    const rev = r.rev;
    const order = Float64Array.from(rev.states), depth = Uint8Array.from(rev.depth), parent = Int32Array.from(rev.parent);
    const out = {
      truncated: false, order, depth, parent, layerCounts: rev.layerCounts,
      V: r.all.states.length, E: r.all.edges / 2, reach: rev.states.length, goals: r.goals,
      maxDepth: rev.maxDepth, ms: performance.now() - t0,
    };
    post(id, 'done', { result: out }, [order.buffer, depth.buffer, parent.buffer]);
  },

  'rush-trace'(id, { level, start }) {
    const p = C.rush(level);
    const res = C.bfs([start], p.neighbors, { isGoal: p.isGoal, limit: LIMIT });
    const t = packTrace(res);
    post(id, 'done', { result: t }, bufs(t));
  },

  'compare'(id, { puzzle, start }) {
    const p = puzzleFrom(puzzle);
    const t0 = performance.now();
    const r = C.compareSearch(p, start, LIMIT);
    r.ms = performance.now() - t0;
    post(id, 'done', { result: r });
  },

  'limit-test'(id, { d }) {
    // Hanói com muitos discos: o BFS genérico bate no teto de estados da interface (prova do estado de erro).
    const h = C.hanoi(d);
    const res = C.bfs([h.start], h.neighbors, { limit: LIMIT, onLayer: (layer, discovered) => post(id, 'progress', { stage: 'bfs', layer, discovered }) });
    post(id, 'done', { result: { truncated: res.truncated, discovered: res.states.length, layer: res.layerReached, total: h.N, limit: LIMIT } });
  },
};

self.onmessage = (e) => {
  const { id, job, params } = e.data;
  try {
    if (!jobs[job]) throw new Error('job desconhecido: ' + job);
    jobs[job](id, params || {});
  } catch (err) {
    post(id, 'error', { message: String(err && err.message || err) });
  }
};
