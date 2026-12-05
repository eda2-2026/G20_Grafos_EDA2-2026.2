// core.js — algoritmos e regras dos quebra-cabeças. Sem DOM: roda na UI, no Worker e no Node.
// Todo estado é um NÚMERO (código). Um BFS só serve aos três modos: cada puzzle fornece apenas
// neighbors(estado) -> [estados]. O grafo nunca é cadastrado: ele é descoberto enquanto se explora.

// ───────────────────────── BFS / DFS / componentes ─────────────────────────

/**
 * BFS genérico, multi-origem. Devolve o grafo que foi DESCOBERTO (não o grafo inteiro, a menos que se esgote).
 * @param {number[]} starts      origens (camada 0)
 * @param {(s:number)=>number[]} neighbors
 * @param {{isGoal?:(s:number)=>boolean, limit?:number, onLayer?:(layer:number, discovered:number)=>void}} opts
 */
export function bfs(starts, neighbors, opts = {}) {
  const { isGoal = null, limit = Infinity, onLayer = null } = opts;
  const states = [], depth = [], parent = [], deg = [];
  const index = new Map();
  let goal = -1, truncated = false, edges = 0;

  for (const s of starts) {
    if (index.has(s)) continue;
    index.set(s, states.length); states.push(s); depth.push(0); parent.push(-1);
    if (isGoal && goal < 0 && isGoal(s)) goal = states.length - 1;
  }
  let head = 0, layer = 0;
  if (goal < 0) {
    outer: while (head < states.length) {
      if (depth[head] > layer) { layer = depth[head]; if (onLayer) onLayer(layer, states.length); }
      const u = states[head];
      const nb = neighbors(u);
      deg.push(nb.length); edges += nb.length;
      for (let i = 0; i < nb.length; i++) {
        const v = nb[i];
        if (index.has(v)) continue;
        if (states.length >= limit) { truncated = true; head++; break outer; }
        index.set(v, states.length); states.push(v); depth.push(depth[head] + 1); parent.push(head);
        if (isGoal && isGoal(v)) { goal = states.length - 1; head++; break outer; }
      }
      head++;
    }
  } else {
    head = 0;
  }
  const maxDepth = depth.length ? depth[depth.length - 1] : 0;
  const layerCounts = new Array(maxDepth + 1).fill(0);
  for (let i = 0; i < depth.length; i++) layerCounts[depth[i]]++;
  return { states, depth, parent, deg, index, goal, truncated, edges, processed: head, maxDepth, layerCounts, layerReached: layer };
}

/** Caminho (lista de estados) da origem até o índice `i`, seguindo os pais. */
export function pathTo(res, i) {
  const out = [];
  for (let k = i; k >= 0; k = res.parent[k]) out.push(res.states[k]);
  return out.reverse();
}

/** DFS iterativo (pilha explícita). Acha UMA solução — não necessariamente a mais curta. */
export function dfs(start, neighbors, opts = {}) {
  const { isGoal, limit = Infinity } = opts;
  const index = new Map(), states = [], parent = [];
  const stack = [start, -1];
  let goal = -1, truncated = false;
  while (stack.length) {
    const p = stack.pop(), s = stack.pop();
    if (index.has(s)) continue;
    const i = states.length;
    index.set(s, i); states.push(s); parent.push(p);
    if (isGoal(s)) { goal = i; break; }
    if (states.length >= limit) { truncated = true; break; }
    const nb = neighbors(s);
    for (let j = nb.length - 1; j >= 0; j--) if (!index.has(nb[j])) { stack.push(nb[j], i); }
  }
  return { states, parent, goal, truncated, visited: states.length };
}

// ───────────────────────── Torre de Hanói ─────────────────────────
// Estado = base 3: dígito i = pino (0,1,2) do disco i (0 = menor). Início: tudo no pino 0. Meta: tudo no pino 2.

export function hanoi(d) {
  const pow3 = [1]; for (let i = 1; i <= d; i++) pow3.push(pow3[i - 1] * 3);
  const N = pow3[d];
  function pegsOf(s) { const a = new Array(d); for (let i = 0; i < d; i++) { a[i] = s % 3; s = (s - a[i]) / 3; } return a; }
  function neighbors(s) {
    const top = [d, d, d]; let x = s;
    for (let i = 0; i < d; i++) { const p = x % 3; x = (x - p) / 3; if (top[p] === d) top[p] = i; }
    const out = [];
    for (let a = 0; a < 3; a++) {
      if (top[a] === d) continue;
      for (let b = 0; b < 3; b++) if (b !== a && top[a] < top[b]) out.push(s + (b - a) * pow3[top[a]]);
    }
    return out;
  }
  return { kind: 'hanoi', d, N, start: 0, goal: N - 1, neighbors, pegsOf, isGoal: (s) => s === N - 1 };
}

/** Posição (0..1) de cada estado no triângulo de Sierpinski. Apex = pino 1; base esquerda = início; base direita = meta. */
export function hanoiLayout(d) {
  const N = 3 ** d, H = Math.sqrt(3) / 2;
  const V0 = [0, H], V1 = [0.5, 0], V2 = [1, H];
  const xs = new Float32Array(N), ys = new Float32Array(N);
  for (let s = 0; s < N; s++) {
    const dig = []; let x = s;
    for (let i = 0; i < d; i++) { dig.push(x % 3); x = (x - (x % 3)) / 3; }
    let V = [V0, V1, V2];
    for (let k = d - 1; k >= 1; k--) {
      const pk = dig[k], c = V[pk];
      V = V.map((v, j) => (j === pk ? v : [(c[0] + v[0]) / 2, (c[1] + v[1]) / 2]));
    }
    const p = V[dig[0]];
    xs[s] = p[0]; ys[s] = p[1] / H;
  }
  return { xs, ys, aspect: H };
}

// ───────────────────────── 8-puzzle ─────────────────────────
// Estado = posto (rank) da permutação em 0..362879 (ordem lexicográfica de Lehmer). Meta: 1 2 3 4 5 6 7 8 _ (0 = vazio).

const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
export const EIGHT_TOTAL = 362880;
export function rank9(p) {
  let r = 0;
  for (let i = 0; i < 9; i++) { let c = 0; for (let j = i + 1; j < 9; j++) if (p[j] < p[i]) c++; r += c * FACT[8 - i]; }
  return r;
}
export function unrank9(r) {
  const avail = [0, 1, 2, 3, 4, 5, 6, 7, 8], p = new Array(9);
  for (let i = 0; i < 9; i++) { const f = FACT[8 - i], q = Math.floor(r / f); r -= q * f; p[i] = avail.splice(q, 1)[0]; }
  return p;
}
const ADJ9 = [[1, 3], [0, 2, 4], [1, 5], [0, 4, 6], [1, 3, 5, 7], [2, 4, 8], [3, 7], [4, 6, 8], [5, 7]];
export const EIGHT_GOAL_PERM = [1, 2, 3, 4, 5, 6, 7, 8, 0];
export const EIGHT_GOAL = rank9(EIGHT_GOAL_PERM);
export function eightNeighbors(r) {
  const p = unrank9(r), z = p.indexOf(0), out = [];
  for (const t of ADJ9[z]) { p[z] = p[t]; p[t] = 0; out.push(rank9(p)); p[t] = p[z]; p[z] = 0; }
  return out;
}
export const eight = { kind: 'eight', goal: EIGHT_GOAL, neighbors: eightNeighbors, isGoal: (s) => s === EIGHT_GOAL };

/** Distância de TODO estado até a meta: BFS reverso a partir da meta (o grafo é não-direcionado). */
export function eightAtlas(onLayer) {
  const res = bfs([EIGHT_GOAL], eightNeighbors, { onLayer });
  const dist = new Uint8Array(EIGHT_TOTAL).fill(255);
  const next = new Int32Array(EIGHT_TOTAL).fill(-1);
  for (let i = 0; i < res.states.length; i++) {
    dist[res.states[i]] = res.depth[i];
    if (res.parent[i] >= 0) next[res.states[i]] = res.states[res.parent[i]];
  }
  return { res, dist, next };
}

/** Componentes conexos sobre as 9! permutações. */
export function eightComponents() {
  const comp = new Int8Array(EIGHT_TOTAL).fill(-1), sizes = [];
  for (let r = 0; r < EIGHT_TOTAL; r++) {
    if (comp[r] >= 0) continue;
    const c = sizes.length; let n = 0; const q = [r]; comp[r] = c;
    for (let h = 0; h < q.length; h++) {
      n++;
      const nb = eightNeighbors(q[h]);
      for (let i = 0; i < nb.length; i++) if (comp[nb[i]] < 0) { comp[nb[i]] = c; q.push(nb[i]); }
    }
    sizes.push(n);
  }
  return { comp, sizes };
}

// ───────────────────────── Rush Hour ─────────────────────────
// Tabuleiro 6x6. Carro 0 é sempre o X (horizontal, linha 2) e sai pela direita.
// Estado = base 6: dígito i = posição do carro i ao longo da sua pista (coluna se 'h', linha se 'v').

export function rush(level) {
  const cars = level.cars, n = cars.length;
  const pow6 = [1]; for (let i = 1; i <= n; i++) pow6.push(pow6[i - 1] * 6);
  const lane = cars.map((c) => (c.dir === 'h' ? c.r : c.c));
  const decode = (s) => { const a = new Array(n); for (let i = 0; i < n; i++) { a[i] = s % 6; s = (s - a[i]) / 6; } return a; };
  const encode = (a) => { let s = 0; for (let i = 0; i < n; i++) s += a[i] * pow6[i]; return s; };
  const initial = encode(cars.map((c) => (c.dir === 'h' ? c.c : c.r)));
  function occupancy(a, skip = -1) {
    const g = new Int8Array(36).fill(-1);
    for (let i = 0; i < n; i++) {
      if (i === skip) continue;
      const c = cars[i];
      for (let k = 0; k < c.len; k++) { const r = c.dir === 'h' ? lane[i] : a[i] + k, col = c.dir === 'h' ? a[i] + k : lane[i]; g[r * 6 + col] = i; }
    }
    return g;
  }
  function neighbors(s) {
    const a = decode(s), g = occupancy(a), out = [];
    for (let i = 0; i < n; i++) {
      const c = cars[i], p = a[i];
      if (p + c.len < 6) { const cell = c.dir === 'h' ? lane[i] * 6 + p + c.len : (p + c.len) * 6 + lane[i]; if (g[cell] < 0) out.push(s + pow6[i]); }
      if (p > 0) { const cell = c.dir === 'h' ? lane[i] * 6 + p - 1 : (p - 1) * 6 + lane[i]; if (g[cell] < 0) out.push(s - pow6[i]); }
    }
    return out;
  }
  const exitPos = 6 - cars[0].len;
  const isGoal = (s) => decode(s)[0] === exitPos;
  return { kind: 'rush', level, cars, n, initial, decode, encode, occupancy, neighbors, isGoal, lane, pow6, exitPos };
}

/** Confere por conta própria (sem usar neighbors) que uma sequência de estados é um replay válido. */
export function replayRush(puzzle, states) {
  const { cars, n, decode, lane } = puzzle;
  const cells = (a) => { const set = new Map(); for (let i = 0; i < n; i++) for (let k = 0; k < cars[i].len; k++) { const r = cars[i].dir === 'h' ? lane[i] : a[i] + k, c = cars[i].dir === 'h' ? a[i] + k : lane[i]; if (r < 0 || r > 5 || c < 0 || c > 5) return null; const key = r * 6 + c; if (set.has(key)) return null; set.set(key, i); } return set; };
  for (let t = 0; t < states.length; t++) {
    const a = decode(states[t]);
    if (!cells(a)) return false;
    if (t > 0) {
      const b = decode(states[t - 1]); let moved = 0, ok = true;
      for (let i = 0; i < n; i++) if (a[i] !== b[i]) { moved++; if (Math.abs(a[i] - b[i]) !== 1) ok = false; }
      if (moved !== 1 || !ok) return false;
    }
  }
  return decode(states[states.length - 1])[0] === puzzle.exitPos;
}

/** Diferença entre dois estados vizinhos: qual carro e para onde (+1 = direita/baixo, -1 = esquerda/cima). */
export function rushMoveBetween(puzzle, from, to) {
  const a = puzzle.decode(from), b = puzzle.decode(to);
  for (let i = 0; i < puzzle.n; i++) if (a[i] !== b[i]) return { car: i, dir: b[i] - a[i] };
  return null;
}

/** Atlas de uma fase: explora tudo que é alcançável e mede a distância até qualquer saída (BFS multi-origem). */
export function rushAtlas(puzzle, onProgress, limit = 500000) {
  const all = bfs([puzzle.initial], puzzle.neighbors, { limit, onLayer: (l, n) => onProgress && onProgress(l, n) });
  if (all.truncated) return { truncated: true, all };
  const goals = all.states.filter(puzzle.isGoal);
  const rev = bfs(goals, puzzle.neighbors, { limit });
  return { truncated: false, all, rev, goals: goals.length };
}

// ───────────────────────── Comparação BFS × DFS ─────────────────────────
export function compareSearch(puzzle, start, limit = 500000) {
  const goalFn = puzzle.isGoal;
  const b = bfs([start], puzzle.neighbors, { isGoal: goalFn, limit });
  const d = dfs(start, puzzle.neighbors, { isGoal: goalFn, limit });
  return {
    bfs: { visited: b.states.length, len: b.goal >= 0 ? b.depth[b.goal] : -1, truncated: b.truncated, path: b.goal >= 0 ? pathTo(b, b.goal) : [] },
    dfs: { visited: d.visited, len: d.goal >= 0 ? pathLen(d, d.goal) : -1, truncated: d.truncated, path: d.goal >= 0 ? pathDfs(d, d.goal) : [] },
  };
}
function pathDfs(res, i) { const out = []; for (let k = i; k >= 0; k = res.parent[k]) out.push(res.states[k]); return out.reverse(); }
function pathLen(res, i) { let n = 0; for (let k = i; res.parent[k] >= 0; k = res.parent[k]) n++; return n; }

// ───────────────────────── Fases de Rush Hour ─────────────────────────
// Carros: id, linha (r), coluna (c) da peça mais à esquerda/acima, comprimento, direção. O primeiro é o X.
// As fases são conferidas por BFS + replay quando o modo abre (ver worker.js, job rush-validate).
// Geradas por busca local (hill-climbing) offline sobre este mesmo BFS; o tamanho da solução NÃO está escrito aqui:
// é calculado e conferido por replay na hora (job rush-validate).
const L = (name, arr) => ({ name, cars: arr.map(([id, r, c, len, dir]) => ({ id, r, c, len, dir })) });
export const RUSH_LEVELS = [
  L('Aquecimento', [["X",2,1,2,"h"],["A",0,4,2,"v"],["B",4,2,2,"h"],["C",0,1,2,"h"],["D",4,0,2,"v"],["E",0,3,2,"v"],["F",4,4,2,"v"],["G",2,3,2,"v"],["H",2,0,2,"v"]]),
  L('Trânsito', [["X",2,1,2,"h"],["A",3,4,2,"v"],["B",4,2,2,"h"],["C",0,1,2,"h"],["D",1,4,2,"v"],["E",3,5,2,"v"],["F",1,0,2,"h"],["G",2,3,2,"v"],["H",0,4,2,"h"]]),
  L('Vaivém', [["X",2,0,2,"h"],["A",0,3,2,"h"],["B",4,1,2,"v"],["C",4,4,2,"v"],["D",3,2,2,"h"],["E",5,2,2,"h"],["F",2,4,2,"v"],["G",0,2,3,"v"]]),
  L('Hora do rush', [["X",2,0,2,"h"],["A",4,2,2,"h"],["B",1,3,2,"v"],["C",4,4,2,"v"],["D",1,4,2,"h"],["E",5,1,2,"h"],["F",4,0,2,"v"],["G",0,2,3,"v"]]),
  L('Nó cego', [["X",2,0,2,"h"],["A",0,0,2,"v"],["B",3,0,3,"h"],["C",2,5,2,"v"],["D",4,2,3,"h"],["E",5,3,3,"h"],["F",0,1,2,"h"],["G",0,4,3,"v"],["H",4,0,2,"v"],["I",1,2,2,"v"],["J",4,1,2,"v"]]),
  L('Labirinto', [["X",2,0,2,"h"],["A",5,2,2,"h"],["B",3,4,3,"v"],["C",1,2,3,"v"],["D",4,2,2,"h"],["E",4,0,2,"v"],["F",3,0,2,"h"],["G",4,1,2,"v"],["H",0,3,2,"v"],["I",4,5,2,"v"],["J",2,3,2,"v"]]),
];
