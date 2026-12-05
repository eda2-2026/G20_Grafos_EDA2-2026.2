import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  bfs, pathTo, dfs, hanoi, hanoiLayout, rank9, unrank9, eight, eightNeighbors,
  eightAtlas, eightComponents, rush, replayRush, rushMoveBetween, rushAtlas,
  compareSearch, RUSH_LEVELS, EIGHT_GOAL, EIGHT_TOTAL,
} from '../src/js/core.js';

const isNeighbor = (nbFn, a, b) => nbFn(a).includes(b);
const assertValidPath = (path, nbFn, start, goal) => {
  assert.equal(path[0], start, 'caminho comeca na origem');
  assert.equal(path[path.length - 1], goal, 'caminho termina na meta');
  for (let i = 1; i < path.length; i++) assert.ok(isNeighbor(nbFn, path[i - 1], path[i]), `passo ${i} e vizinho do anterior`);
};

describe('AC1 Hanoi', () => {
  for (let d = 2; d <= 8; d++) {
    test(`d=${d}: 3^d estados, arestas (3^(d+1)-3)/2, caminho otimo 2^d-1`, () => {
      const h = hanoi(d);
      const full = bfs([h.start], h.neighbors);
      assert.equal(full.states.length, 3 ** d);
      assert.equal(full.edges / 2, (3 ** (d + 1) - 3) / 2); // edges conta arcos dirigidos
      const goal = bfs([h.start], h.neighbors, { isGoal: h.isGoal });
      assert.ok(goal.goal >= 0);
      assert.equal(goal.depth[goal.goal], 2 ** d - 1);
      const path = pathTo(goal, goal.goal);
      assert.equal(path.length - 1, 2 ** d - 1);
      assertValidPath(path, h.neighbors, h.start, h.goal);
    });
  }
  test('hanoiLayout devolve uma posicao por estado dentro de [0,1]', () => {
    const { xs, ys } = hanoiLayout(4);
    assert.equal(xs.length, 81);
    for (let i = 0; i < 81; i++) assert.ok(xs[i] >= 0 && xs[i] <= 1 && ys[i] >= -1e-6 && ys[i] <= 1 + 1e-6);
  });
});

describe('rank9 / unrank9', () => {
  test('sao inversos (amostra + extremos)', () => {
    for (let r = 0; r < EIGHT_TOTAL; r += 7) assert.equal(rank9(unrank9(r)), r);
    assert.equal(rank9(unrank9(EIGHT_TOTAL - 1)), EIGHT_TOTAL - 1);
    assert.deepEqual(unrank9(0), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
  test('unrank9 sempre devolve permutacao de 0..8', () => {
    for (let r = 0; r < EIGHT_TOTAL; r += 997) assert.deepEqual([...unrank9(r)].sort(), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

describe('bfs', () => {
  test('limit marca truncated', () => {
    const h = hanoi(6);
    const r = bfs([h.start], h.neighbors, { limit: 50 });
    assert.equal(r.truncated, true);
    assert.ok(r.states.length <= 50);
    assert.equal(bfs([h.start], h.neighbors).truncated, false);
  });
  test('pathTo na origem devolve so a origem', () => {
    const h = hanoi(3);
    assert.deepEqual(pathTo(bfs([h.start], h.neighbors), 0), [h.start]);
  });
});

describe('AC2 8-puzzle', () => {
  test('atlas: 181440 estados, profundidade maxima 31', () => {
    const t = Date.now();
    const { res, dist } = eightAtlas();
    assert.equal(res.states.length, 181440);
    assert.equal(res.maxDepth, 31);
    assert.equal(dist[EIGHT_GOAL], 0);
    assert.equal(res.truncated, false);
    assert.ok(Date.now() - t < 15000);
  });
  test('2 componentes conexos de 181440 cada; troca de 2 pecas fica no outro', () => {
    const { comp, sizes } = eightComponents();
    assert.deepEqual(sizes, [181440, 181440]);
    const p = [...unrank9(EIGHT_GOAL)];
    [p[0], p[1]] = [p[1], p[0]]; // troca 1 e 2: paridade invertida
    assert.notEqual(comp[rank9(p)], comp[EIGHT_GOAL]);
  });
  test('atlas.next segue ate a meta com dist decrescente', () => {
    const { dist, next } = eightAtlas();
    const start = rank9([8, 6, 7, 2, 5, 4, 3, 0, 1]); // estado dificil conhecido (31 movimentos)
    assert.equal(dist[start], 31);
    let n = 0;
    for (let cur = start; cur !== EIGHT_GOAL; cur = next[cur]) { assert.ok(isNeighbor(eightNeighbors, cur, next[cur])); n++; assert.ok(n <= 31); }
    assert.equal(n, 31);
  });
});

describe('Rush Hour', () => {
  for (const level of RUSH_LEVELS) {
    test(`AC3 ${level.name}: solucao minima valida por replay, consistente com o BFS`, () => {
      const p = rush(level);
      const r = bfs([p.initial], p.neighbors, { isGoal: p.isGoal, limit: 500000 });
      assert.equal(r.truncated, false);
      assert.ok(r.goal >= 0, 'tem solucao');
      const path = pathTo(r, r.goal);
      assert.ok(replayRush(p, path), 'replay independente valida');
      assert.equal(path.length - 1, r.depth[r.goal]);
      for (let i = 1; i < path.length; i++) {
        const m = rushMoveBetween(p, path[i - 1], path[i]);
        assert.ok(m && Math.abs(m.dir) === 1);
      }
      // distancia do atlas (BFS reverso a partir de todas as saidas) deve coincidir
      const atlas = rushAtlas(p);
      assert.equal(atlas.truncated, false);
      assert.equal(atlas.rev.index.has(p.initial), true);
      assert.equal(atlas.rev.depth[atlas.rev.index.get(p.initial)], r.depth[r.goal]);
    });
  }
  test('replayRush rejeita salto invalido e sequencia que nao termina na saida', () => {
    const p = rush(RUSH_LEVELS[0]);
    assert.equal(replayRush(p, [p.initial]), false);
    assert.equal(replayRush(p, [p.initial, p.initial + 2]), false);
  });
});

describe('AC4 BFS <= DFS', () => {
  test('Hanoi d=4', () => {
    const h = hanoi(4);
    const c = compareSearch(h, h.start);
    assert.ok(c.bfs.len >= 0 && c.dfs.len >= 0);
    assert.ok(c.bfs.len <= c.dfs.len);
    assert.equal(c.bfs.len, 15);
    assertValidPath(c.dfs.path, h.neighbors, h.start, h.goal);
  });
  test('8-puzzle: varios estados', () => {
    const { dist } = eightAtlas();
    for (const perm of [[1, 2, 3, 4, 5, 6, 0, 7, 8], [1, 2, 3, 4, 0, 6, 7, 5, 8], [4, 1, 3, 7, 2, 6, 0, 5, 8], [8, 1, 3, 4, 0, 2, 7, 6, 5]]) {
      const s = rank9(perm);
      const c = compareSearch(eight, s, 500000);
      assert.ok(c.bfs.len >= 0 && c.dfs.len >= 0 && !c.dfs.truncated);
      assert.equal(c.bfs.len, dist[s]);
      assert.ok(c.bfs.len <= c.dfs.len);
      assertValidPath(c.bfs.path, eightNeighbors, s, EIGHT_GOAL);
      assertValidPath(c.dfs.path, eightNeighbors, s, EIGHT_GOAL);
    }
  });
  for (const level of RUSH_LEVELS) {
    test(`Rush Hour ${level.name}`, () => {
      const p = rush(level);
      const c = compareSearch(p, p.initial);
      assert.ok(!c.dfs.truncated && c.dfs.len >= 0);
      assert.ok(c.bfs.len <= c.dfs.len);
      assert.ok(replayRush(p, c.dfs.path));
    });
  }
  test('8-puzzle inalcancavel: BFS esgota sem meta', () => {
    const s = rank9([2, 1, 3, 4, 5, 6, 7, 8, 0]);
    const r = bfs([s], eightNeighbors, { isGoal: eight.isGoal });
    assert.equal(r.goal, -1);
    assert.equal(r.states.length, 181440);
  });
});
