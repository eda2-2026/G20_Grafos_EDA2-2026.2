// home.js — as três portas, com miniaturas VIVAS: cada uma roda um BFS/solução reais, em loop, só enquanto visível.
import * as C from './core.js';
import { $, fitCanvas, motion, whileVisible, easeInOut, sleep } from './util.js';
import { buildHanoi, drawHanoi } from './hanoi.js';
import { EightBoard } from './eight.js';
import { RushBoard } from './rush.js';

export function initHome() {
  thumbHanoi('#hero-hanoi', 6, 22, 9000, 6200); thumbHanoi('#th-hanoi', 4, 14, 7000, 4200); thumbEight(); thumbRush();
}

function thumbHanoi(sel, d, pad, cycle, reveal) {
  const cv = $(sel), m = buildHanoi(d);
  const info = fitCanvas(cv, () => paint());
  const T = m.trace.T;
  let t = T - 1, raf = 0, t0 = 0;
  const paint = () => drawHanoi(info.ctx, info.w, info.h, m, Math.max(0, Math.min(T - 1, Math.round(t))), { pad, small: true });
  // revela por camada, segura o quadro final, recomeça
  const frame = (now) => {
    if (motion.off) { t = T - 1; paint(); raf = 0; return; }
    const u = ((now - t0) % cycle) / reveal;
    t = u >= 1 ? T - 1 : easeInOut(u) * (T - 1);
    paint(); raf = requestAnimationFrame(frame);
  };
  const start = () => { if (raf || motion.off) { paint(); return; } t0 = performance.now(); raf = requestAnimationFrame(frame); };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  whileVisible(cv, start, stop);
  motion.listeners.add(() => { stop(); t = T - 1; start(); });
  paint();
}

function thumbEight() {
  const host = $('#th-eight');
  const res = C.bfs([C.EIGHT_GOAL], C.eightNeighbors, { limit: 2500 });      // BFS real a partir da meta
  const farthest = res.states.length - 1;
  const route = C.pathTo(res, farthest).reverse();                          // do mais distante até a meta
  const board = new EightBoard(host, { interactive: false });
  const perms = route.map((r) => C.unrank9(r));
  let k = 0, alive = false;
  board.set(perms[0]);
  const run = async () => {
    if (alive) return; alive = true;
    while (alive && !motion.off) {
      board.set(perms[k]); await sleep(k === 0 ? 1400 : 560);
      k = (k + 1) % perms.length;
      if (k === 0) { await sleep(1400); }
    }
    alive = false;
  };
  whileVisible(host, run, () => { alive = false; });
  motion.listeners.add(() => { if (motion.off) { board.set(perms[0]); k = 0; } else if (!alive) run(); });
}

function thumbRush() {
  const host = $('#th-rush'); host.classList.add('rh-board');
  const puz = C.rush(C.RUSH_LEVELS[0]);
  const res = C.bfs([puz.initial], puz.neighbors, { isGoal: puz.isGoal });
  const route = C.pathTo(res, res.goal);
  const board = new RushBoard(host, { interactive: false });
  board.setPuzzle(puz);
  let k = 0, alive = false;
  const run = async () => {
    if (alive) return; alive = true;
    while (alive && !motion.off) {
      board.els[0].classList.remove('leaving'); board.setState(route[k]);
      await sleep(k === 0 ? 1400 : k === route.length - 1 ? 1600 : 520);
      k = (k + 1) % route.length;
    }
    alive = false;
  };
  whileVisible(host, run, () => { alive = false; });
  motion.listeners.add(() => { if (motion.off) { board.setState(route[0]); k = 0; } else if (!alive) run(); });
}
