// compare.js — o duelo BFS × DFS: mesmo puzzle, mesma origem, duas buscas reais no Worker.
import { h, fmt, fmtMs } from './util.js';
import { icon } from './icons.js';

export class Duel {
  /**
   * @param {HTMLElement} root  <section class="duel" aria-labelledby=headingId>
   * @param {{headingId:string, intro:string, run:()=>Promise<any>, onResult?:(r:any)=>void, unit:string}} opt
   */
  constructor(root, opt) {
    this.root = root; this.opt = opt;
    this.btn = h('button', { type: 'button', class: 'btn primary', onclick: () => this.go() }, h('span', { innerHTML: icon('swords', 18) }), 'Rodar o duelo');
    this.out = h('div', { class: 'duel-out', 'aria-live': 'polite' });
    root.append(
      h('div', { class: 'duel-intro' },
        h('h2', { id: opt.headingId }, 'Duelo: BFS × DFS'),
        h('p', {}, opt.intro), this.btn),
      this.out);
    this.reset();
  }
  reset(msg) {
    this.out.replaceChildren(h('p', { class: 'duel-empty' }, h('span', { innerHTML: icon('info', 18) }),
      h('span', {}, msg || 'Nenhum duelo ainda. As duas buscas partem do mesmo estado e param ao achar a meta.')));
    this.opt.onResult && this.opt.onResult(null);
  }
  async go() {
    this.btn.disabled = true;
    this.out.replaceChildren(h('div', { class: 'loader-inline' }, h('b', {}, 'Rodando as duas buscas no Worker…'), h('div', { class: 'bar indet' }, h('i'))));
    try {
      const r = await this.opt.run();
      this.render(r);
      this.opt.onResult && this.opt.onResult(r);
    } catch (e) {
      this.out.replaceChildren(h('div', { class: 'alert err', role: 'alert' }, h('span', { innerHTML: icon('warn', 18) }), h('div', {}, h('b', {}, 'O duelo não terminou'), String(e.message || e))));
    } finally { this.btn.disabled = false; }
  }
  render(r) {
    const { bfs, dfs } = r, u = this.opt.unit;
    const group = (title, a, b, fmtv = fmt) => {
      const max = Math.max(a, b, 1);
      const row = (nm, v, cls) => h('div', { class: 'dc-row' }, h('span', { class: 'nm' }, nm),
        h('div', { class: 'dc-bar' }, h('i', { class: cls, style: { width: Math.max(1.2, (v / max) * 100) + '%' } }), h('b', {}, fmtv(v))));
      return h('div', { class: 'dc-group' }, h('h3', {}, title), row('BFS', a, 'bfs'), row('DFS', b, 'dfs'));
    };
    const notes = [];
    if (bfs.len < 0 && !bfs.truncated) notes.push(h('p', { class: 'duel-note' }, h('b', {}, 'Nenhuma das duas achou a meta.'), ' O BFS esgotou ', h('b', {}, fmt(bfs.visited)), ' estados: a meta está em outro componente conexo, então não existe caminho.'));
    else if (dfs.len < 0 || dfs.truncated) notes.push(h('p', { class: 'duel-note' }, h('b', {}, 'DFS parou no teto de 500.000 estados'), ' sem achar a meta. O BFS achou em ', h('b', {}, fmt(bfs.visited)), ' estados.'));
    else {
      const ok = bfs.len <= dfs.len;
      const ratio = dfs.len / Math.max(1, bfs.len);
      notes.push(h('p', { class: 'duel-note' }, `A DFS achou uma solução, mas com `, h('b', {}, fmt(dfs.len)), ` ${u} contra `, h('b', {}, fmt(bfs.len)),
        ratio > 1.05 ? ` (${ratio.toFixed(1).replace('.', ',')}× mais longa)` : ' (empate)', '. ',
        ok ? h('span', { class: 'ok-tag' }, h('span', { innerHTML: icon('check', 14) }), 'BFS ≤ DFS confere') : h('span', { class: 'bad-tag' }, 'BFS maior que DFS: violação')));
    }
    this.out.replaceChildren(h('div', { class: 'duel-chart' },
      group('Estados visitados até achar a meta', bfs.visited, dfs.visited),
      group(`Tamanho da solução (${u})`, Math.max(0, bfs.len), Math.max(0, dfs.len)),
      ...notes,
      h('p', { class: 'loader-s' }, `tempo das duas buscas: ${fmtMs(r.ms || 0)} · barras com hachura = DFS`)));
  }
}
