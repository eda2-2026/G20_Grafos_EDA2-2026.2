// trace.js — o "filme" de uma busca BFS: dado o resultado do BFS (ordem de descoberta, camada, pai),
// reconstrói em O(1) o que a fila, a camada e a fronteira eram em qualquer passo t.
// Passo t = o t-ésimo vértice desenfileirado. Na BFS, a fila no passo t é exatamente o intervalo (t, descobertos(t)).

export class BfsTrace {
  constructor({ states, depth, parent, deg, goal, processed, n }) {
    this.states = states; this.depth = depth; this.parent = parent; this.deg = deg;
    this.goal = goal; this.n = n ?? states.length;
    this.T = Math.min(processed, this.n);
    this.disc = new Int32Array(this.T);
    this.edgePrefix = new Float64Array(this.T + 1);
    let ptr = 0;
    for (let t = 0; t < this.T; t++) {
      while (ptr < this.n && parent[ptr] <= t) ptr++;
      this.disc[t] = ptr;
      this.edgePrefix[t + 1] = this.edgePrefix[t] + (deg[t] || 0);
    }
    this.maxDepth = this.n ? depth[this.n - 1] : 0;
  }
  /** estados descobertos depois do passo t */
  discovered(t) { return this.disc[Math.min(t, this.T - 1)]; }
  queueLen(t) { return this.discovered(t) - 1 - t; }
  layerOf(t) { return this.depth[Math.min(t, this.n - 1)]; }
  newCount(t) { return this.discovered(t) - (t > 0 ? this.disc[t - 1] : 1); }
  edgesSeen(t) { return this.edgePrefix[Math.min(t, this.T - 1) + 1]; }
  /** índices dos k primeiros itens da fila no passo t */
  queueIdx(t, k) {
    const out = [], end = this.discovered(t);
    for (let i = t + 1; i < end && out.length < k; i++) out.push(i);
    return out;
  }
  /** primeiro passo da camada seguinte (ou o último passo) */
  nextLayer(t) {
    const L = this.depth[t]; let lo = t + 1, hi = this.T;
    while (lo < hi) { const m = (lo + hi) >> 1; if (this.depth[m] > L) hi = m; else lo = m + 1; }
    return Math.min(lo, this.T - 1);
  }
  prevLayer(t) {
    const L = this.depth[t];
    let lo = 0, hi = t;                      // primeiro índice com depth >= L
    while (lo < hi) { const m = (lo + hi) >> 1; if (this.depth[m] >= L) hi = m; else lo = m + 1; }
    if (lo < t) return lo;                   // estava no meio da camada: volta ao começo dela
    if (lo === 0) return 0;
    const P = this.depth[lo - 1]; let a = 0, b = lo;
    while (a < b) { const m = (a + b) >> 1; if (this.depth[m] >= P) b = m; else a = m + 1; }
    return a;
  }
}
