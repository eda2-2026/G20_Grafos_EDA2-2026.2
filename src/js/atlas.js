// atlas.js — o "mapa de universos": cada estado é um ponto; raio = distância até a meta (camada do BFS); cor = a mesma camada.
// E o histograma de camadas. Tudo em Canvas 2D; os pontos são escritos direto num buffer de pixels (181 mil pontos em ~10 ms).
import { ramp, rampU32, fmt, fitCanvas, easeOut, motion } from './util.js';

export const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const hash01 = (i, salt = 0) => {
  let x = (Math.imul(i + 1 + salt * 7919, 0x9e3779b1) ^ 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

/** Posições polares. Com parentIdx, o ângulo de cada estado é o do seu pai mais um pequeno desvio: a árvore do BFS vira
 *  galhos que irradiam da meta, e qualquer caminho mínimo é uma curva suave em direção ao centro. */
export function buildPoints(layerArr, maxLayer, parentIdx = null) {
  const n = layerArr.length, x = new Float32Array(n), y = new Float32Array(n), ang = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const L = layerArr[i];
    if (parentIdx && parentIdx[i] >= 0 && parentIdx[i] < i) {
      const spread = L <= 3 ? 2.6 : 0.5 + 1.6 / L;                      // camadas iniciais abrem o leque; depois os galhos se afinam
      ang[i] = ang[parentIdx[i]] + (hash01(i, 1) - 0.5) * spread;
    } else ang[i] = hash01(i, 1) * Math.PI * 2;
    const r = (L + 0.1 + 0.8 * hash01(i, 2)) / (maxLayer + 1);
    x[i] = Math.cos(ang[i]) * r; y[i] = Math.sin(ang[i]) * r;
  }
  return { n, layer: layerArr, x, y, maxLayer };
}

export class RadialAtlas {
  constructor(canvas, { onPickLayer, onHoverLayer } = {}) {
    this.cv = canvas; this.onPickLayer = onPickLayer; this.onHoverLayer = onHoverLayer;
    this.pts = null; this.layerStart = null; this.layerCounts = null;
    this.revealed = -1; this.dim = 1; this.path = []; this.marker = null; this.startMark = null; this.hoverLayer = -1;
    this.overlayN = 0; this.overlayIds = null; this.overlayDrawn = 0; this.altPath = null;
    this.base = document.createElement('canvas'); this.over = document.createElement('canvas');
    this.info = fitCanvas(canvas, () => this.rebuild());
    canvas.addEventListener('pointermove', (e) => { const l = this.layerAt(e); if (l !== this.hoverLayer) { this.hoverLayer = l; this.onHoverLayer && this.onHoverLayer(l); this.draw(); } });
    canvas.addEventListener('pointerleave', () => { if (this.hoverLayer >= 0) { this.hoverLayer = -1; this.onHoverLayer && this.onHoverLayer(-1); this.draw(); } });
    canvas.addEventListener('click', (e) => { const l = this.layerAt(e); if (l >= 0 && this.onPickLayer) this.onPickLayer(l); });
    this.pulse = 0; this.raf = 0;
  }
  get R() { return Math.min(this.info.w, this.info.h) / 2 - 26; }
  get cx() { return this.info.w / 2; }
  get cy() { return this.info.h / 2; }
  layerAt(e) {
    if (!this.pts) return -1;
    const r = this.cv.getBoundingClientRect(), dx = e.clientX - r.left - this.cx, dy = e.clientY - r.top - this.cy;
    const rr = Math.hypot(dx, dy) / this.R, l = Math.floor(rr * (this.pts.maxLayer + 1));
    return l >= 0 && l <= this.pts.maxLayer && this.layerCounts[l] > 0 ? l : -1;
  }
  setData(pts, layerCounts) {
    this.pts = pts; this.layerCounts = layerCounts;
    this.layerStart = new Int32Array(layerCounts.length + 1);
    for (let i = 0; i < layerCounts.length; i++) this.layerStart[i + 1] = this.layerStart[i] + layerCounts[i];
    this.revealed = -1; this.path = []; this.marker = null; this.overlayIds = null; this.rebuild();
  }
  clear() { this.pts = null; this.revealed = -1; this.path = []; this.marker = null; this.overlayIds = null; this.draw(); }
  dotSize() { const n = this.pts ? this.pts.n : 0, base = n < 4000 ? 4 : n < 30000 ? 3 : n < 90000 ? 2 : 1.4; return Math.max(1, Math.round(base * this.info.dpr / (this.info.dpr > 1 ? 1.4 : 1))); }
  pxOf(i) { return [this.cx + this.pts.x[i] * this.R, this.cy + this.pts.y[i] * this.R]; }

  rebuild() {
    const { w, h, dpr } = this.info;
    for (const c of [this.base, this.over]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    this.baseImg = this.base.getContext('2d').createImageData(this.base.width, this.base.height);
    this.baseU32 = new Uint32Array(this.baseImg.data.buffer); this.drawnLayer = -1;
    this.overImg = this.over.getContext('2d').createImageData(this.over.width, this.over.height);
    this.overU32 = new Uint32Array(this.overImg.data.buffer); this.overlayDrawn = 0;
    this.paintBase(Math.floor(this.revealed)); this.draw();
  }
  writeDot(buf, W, H, px, py, color, size) {
    const x0 = Math.round(px * this.info.dpr) - (size >> 1), y0 = Math.round(py * this.info.dpr) - (size >> 1);
    for (let dy = 0; dy < size; dy++) { const yy = y0 + dy; if (yy < 0 || yy >= H) continue; for (let dx = 0; dx < size; dx++) { const xx = x0 + dx; if (xx >= 0 && xx < W) buf[yy * W + xx] = color; } }
  }
  paintBase(upTo) {
    if (!this.pts) return;
    const W = this.base.width, H = this.base.height, s = this.dotSize(), { maxLayer } = this.pts;
    for (let L = this.drawnLayer + 1; L <= Math.min(upTo, maxLayer); L++) {
      const col = rampU32(L / maxLayer);
      for (let i = this.layerStart[L]; i < this.layerStart[L + 1]; i++) this.writeDot(this.baseU32, W, H, this.cx + this.pts.x[i] * this.R, this.cy + this.pts.y[i] * this.R, col, s);
      this.drawnLayer = L;
    }
    this.base.getContext('2d').putImageData(this.baseImg, 0, 0);
  }
  /** revelação por camada: do centro (meta) para fora, como a própria BFS */
  async reveal(ms = 2400) {
    if (!this.pts) return;
    const token = (this.token = {});
    if (motion.off) { this.revealed = this.pts.maxLayer; this.paintBase(this.revealed); this.draw(); return; }
    const t0 = performance.now(), max = this.pts.maxLayer;
    await new Promise((res) => {
      const step = (now) => {
        if (this.token !== token) return res();
        const u = Math.min(1, (now - t0) / ms);
        this.revealed = Math.floor(easeOut(u) * (max + 1) - 0.0001); if (u >= 1) this.revealed = max;
        this.paintBase(this.revealed); this.draw();
        u < 1 ? requestAnimationFrame(step) : res();
      };
      requestAnimationFrame(step);
    });
  }
  showAll() { if (!this.pts) return; this.token = {}; this.revealed = this.pts.maxLayer; this.paintBase(this.revealed); this.draw(); }

  /** Sobreposição da busca: ids[k] = índice do ponto do k-ésimo vértice descoberto pelo BFS. */
  setOverlay(ids, upTo) {
    if (!ids) { this.overlayIds = null; this.overlayN = 0; this.overlayDrawn = 0; this.overU32 && this.overU32.fill(0); this.draw(); return; }
    if (ids !== this.overlayIds) { this.overlayIds = ids; this.overlayDrawn = 0; this.overU32.fill(0); }
    if (upTo < this.overlayDrawn) { this.overU32.fill(0); this.overlayDrawn = 0; }
    const W = this.over.width, H = this.over.height, s = this.dotSize() + 1, { maxLayer } = this.pts;
    for (let k = this.overlayDrawn; k < upTo; k++) {
      const i = ids[k]; if (i < 0) continue;
      this.writeDot(this.overU32, W, H, this.cx + this.pts.x[i] * this.R, this.cy + this.pts.y[i] * this.R, rampU32(this.pts.layer[i] / maxLayer), s);
    }
    this.overlayDrawn = upTo; this.overlayN = upTo;
    this.over.getContext('2d').putImageData(this.overImg, 0, 0);
    this.draw();
  }
  setPath(idx, alt = null) { this.path = idx || []; this.altPath = alt; this.draw(); }
  setMarker(i) { this.marker = i; this.draw(); }
  setStart(i) { this.startMark = i; this.draw(); }
  startPulse() {
    if (this.raf || motion.off) return;
    const tick = (now) => { this.pulse = (now % 1600) / 1600; this.draw(); this.raf = this.marker != null && !motion.off && !document.hidden ? requestAnimationFrame(tick) : 0; };
    this.raf = requestAnimationFrame(tick);
  }

  draw() {
    const { ctx, w, h } = this.info;
    ctx.clearRect(0, 0, w, h);
    const R = this.R, cx = this.cx, cy = this.cy, ink = css('--ink'), mute = css('--ink-2');
    if (!(R > 4)) return; // canvas ainda sem tamanho útil (aba oculta ou largura mínima)
    const maxL = this.pts ? this.pts.maxLayer : 31;
    // guias: anéis de camada (como curvas de nível)
    ctx.lineWidth = 1; ctx.font = `600 11px ${css('--font-mono')}`; ctx.textAlign = 'center';
    const stepL = maxL > 40 ? 10 : 5;
    for (let L = 0; L <= maxL + 1; L += stepL) {
      const rr = (L / (maxL + 1)) * R; if (rr < 2) continue;
      ctx.strokeStyle = css('--rule'); ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = mute; ctx.fillText(String(L), cx, cy - rr + 12);
    }
    ctx.strokeStyle = css('--rule-2'); ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    if (this.pts) {
      ctx.globalAlpha = this.overlayIds ? 0.22 : 1; ctx.drawImage(this.base, 0, 0, w, h); ctx.globalAlpha = 1;
      if (this.overlayIds) ctx.drawImage(this.over, 0, 0, w, h);
      if (this.hoverLayer >= 0) {
        const L = this.hoverLayer;
        ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
        for (const rr of [(L / (maxL + 1)) * R, ((L + 1) / (maxL + 1)) * R]) { ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke(); }
        ctx.setLineDash([]);
      }
      const stroke = (list, color, width, dash) => {
        if (!list || list.length < 2) return;
        ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash || []); ctx.lineJoin = 'round'; ctx.beginPath();
        list.forEach((i, k) => { const [px, py] = this.pxOf(i); k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
        ctx.stroke(); ctx.setLineDash([]);
      };
      if (this.altPath) { const a = this.altPath, k = Math.max(1, Math.ceil(a.length / 500)); stroke(k > 1 ? a.filter((_, i) => i % k === 0) : a, 'rgba(22,33,44,.4)', 1, [3, 3]); }
      if (this.path.length > 1) { stroke(this.path, '#FBF8F0', 5); stroke(this.path, css('--stamp'), 2.5); }
      if (this.startMark != null && this.startMark >= 0) { const [px, py] = this.pxOf(this.startMark); ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(px, py, 3.5, 0, 7); ctx.fill(); }
      if (this.marker != null && this.marker >= 0) {
        const [px, py] = this.pxOf(this.marker);
        if (!motion.off) { ctx.strokeStyle = css('--stamp'); ctx.globalAlpha = 1 - this.pulse; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, 7 + this.pulse * 16, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; this.startPulse(); }
        ctx.fillStyle = css('--stamp'); ctx.strokeStyle = '#FBF8F0'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(px, py, 6, 0, 7); ctx.stroke(); ctx.fill();
      }
    }
    // meta no centro
    ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, 7); ctx.fill();
    ctx.fillStyle = ink; ctx.font = `700 11px ${css('--font-ui')}`; ctx.textAlign = 'left'; ctx.fillText('META', cx + 8, cy + 4);
  }
}

// ───────────────────────── Histograma de camadas ─────────────────────────
export class LayerChart {
  constructor(canvas, { onPickLayer } = {}) {
    this.cv = canvas; this.counts = []; this.domain = 31; this.current = -1; this.hover = -1; this.onPickLayer = onPickLayer;
    this.info = fitCanvas(canvas, () => this.draw());
    canvas.addEventListener('pointermove', (e) => { const l = this.at(e); if (l !== this.hover) { this.hover = l; this.draw(); } });
    canvas.addEventListener('pointerleave', () => { this.hover = -1; this.draw(); });
    canvas.addEventListener('click', (e) => { const l = this.at(e); if (l >= 0 && this.onPickLayer) this.onPickLayer(l); });
  }
  setCounts(counts, domain) { this.counts = counts; this.domain = Math.max(domain ?? 0, counts.length - 1, 1); this.draw(); }
  setCurrent(l) { this.current = l; this.draw(); }
  geom() { const { w, h } = this.info; return { x0: 46, x1: w - 10, y0: 18, y1: h - 40 }; }
  at(e) {
    const r = this.cv.getBoundingClientRect(), { x0, x1 } = this.geom(), x = e.clientX - r.left;
    if (x < x0 || x > x1) return -1;
    const l = Math.floor(((x - x0) / (x1 - x0)) * (this.domain + 1));
    return l <= this.counts.length - 1 ? l : -1;
  }
  draw() {
    const { ctx, w, h } = this.info, { x0, x1, y0, y1 } = this.geom();
    ctx.clearRect(0, 0, w, h);
    const ink = css('--ink'), mute = css('--ink-2');
    const n = this.domain + 1, bw = (x1 - x0) / n, max = Math.max(1, ...this.counts);
    ctx.font = `600 11px ${css('--font-mono')}`; ctx.textBaseline = 'alphabetic';
    // grade horizontal discreta + eixo y
    ctx.strokeStyle = css('--rule'); ctx.lineWidth = 1; ctx.fillStyle = mute; ctx.textAlign = 'right';
    for (const f of [0, 0.5, 1]) { const y = y1 - (y1 - y0) * f; ctx.beginPath(); ctx.moveTo(x0, y + 0.5); ctx.lineTo(x1, y + 0.5); ctx.stroke(); ctx.fillText(fmt(max * f), x0 - 6, y + 4); }
    this.counts.forEach((c, L) => {
      const bh = (y1 - y0) * (c / max), x = x0 + L * bw;
      ctx.fillStyle = ramp(L / this.domain); ctx.fillRect(x + 0.75, y1 - bh, Math.max(1, bw - 1.5), bh);
      if (L === this.current || L === this.hover) { ctx.strokeStyle = L === this.current ? css('--stamp') : ink; ctx.lineWidth = 2; ctx.strokeRect(x + 0.75, y1 - bh - 1, Math.max(1, bw - 1.5), bh + 1); }
    });
    // eixo x
    ctx.fillStyle = mute; ctx.textAlign = 'center';
    const every = this.domain > 40 ? 10 : 5;
    for (let L = 0; L <= this.domain; L += every) ctx.fillText(String(L), x0 + (L + 0.5) * bw, y1 + 16);
    ctx.textAlign = 'right'; ctx.fillText('camada = passos até a meta', x1, h - 4);
    // dica de leitura do hover/atual
    const L = this.hover >= 0 ? this.hover : this.current;
    if (L >= 0 && this.counts[L] != null) {
      const txt = `camada ${L} · ${fmt(this.counts[L])} ${this.counts[L] === 1 ? 'estado' : 'estados'}`;
      ctx.font = `700 12px ${css('--font-ui')}`; const tw = ctx.measureText(txt).width + 14;
      let tx = x0 + (L + 0.5) * bw - tw / 2; tx = Math.max(x0, Math.min(x1 - tw, tx));
      ctx.fillStyle = ink; ctx.fillRect(tx, y0 - 12, tw, 20); ctx.fillStyle = '#FBF8F0'; ctx.textAlign = 'left'; ctx.fillText(txt, tx + 7, y0 + 2);
    }
  }
}
