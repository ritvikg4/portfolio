// A tile-based deferred renderer in plain JavaScript. Same structure as the
// hardware: 64x16 tiles, Q12.4 snapped vertices, integer edge functions with a
// top-left rule, 16-bit depth, a visibility buffer, one shade per pixel, and a
// Bayer-dithered RGB565 framebuffer.
export const TW = 64, TH = 16;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const NEAR = 1 / 16;

export function mul(a, b) { const o = new Float64Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { let s = 0; for (let k = 0; k < 4; k++) s += a[r * 4 + k] * b[k * 4 + c]; o[r * 4 + c] = s; } return o; }
export function perspective(fov, aspect, n, f) { const t = 1 / Math.tan(fov * Math.PI / 360); return [t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), 2 * f * n / (n - f), 0, 0, -1, 0]; }
export function lookAt(e, a) {
  let z = [e[0] - a[0], e[1] - a[1], e[2] - a[2]]; let l = Math.hypot(...z); z = z.map(v => v / l);
  let x = [z[2], 0, -z[0]]; l = Math.hypot(...x); x = x.map(v => v / l);
  const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  const d = v => -(v[0] * e[0] + v[1] * e[1] + v[2] * e[2]);
  return [...x, d(x), ...y, d(y), ...z, d(z), 0, 0, 0, 1];
}

export class Tbdr {
  constructor(W, H, meshes, textures, light) {
    this.W = W; this.H = H; this.TX = W / TW; this.TY = Math.ceil(H / TH);
    this.tex = textures; this.meshes = meshes; this.light = light;
    let nv = 0, nt = 0; for (const m of meshes) { nv += m.v.length / 8; nt += m.i.length / 3; }
    this.nv = nv; this.nt = nt;
    this.src = new Float32Array(nv * 8); this.idx = new Uint32Array(nt * 3); this.mat = new Uint8Array(nt);
    let v = 0, t = 0;
    for (const m of meshes) { this.src.set(m.v, v * 8); for (let k = 0; k < m.i.length; k += 3) { this.idx[t * 3] = m.i[k] + v; this.idx[t * 3 + 1] = m.i[k + 1] + v; this.idx[t * 3 + 2] = m.i[k + 2] + v; this.mat[t++] = m.mat; } v += m.v.length / 8; }
    this.px = new Int32Array(nv); this.py = new Int32Array(nv); this.pz = new Float64Array(nv); this.pq = new Float64Array(nv); this.ok = new Uint8Array(nv);
    this.bins = Array.from({ length: this.TX * this.TY }, () => []);
    this.zb = new Uint16Array(TW * TH); this.vis = new Int32Array(TW * TH); this.od = new Uint8Array(TW * TH);
    this.fb = new Uint16Array(W * H);          // RGB565
    this.visAll = new Int32Array(W * H); this.zAll = new Uint16Array(W * H); this.odAll = new Uint8Array(W * H);
    this.box = new Int16Array(nt * 4);
    this.st = {};
  }
  geometry(mvp) {
    const { src, W, H, px, py, pz, pq, ok, idx, bins, TX } = this;
    for (let i = 0, o = 0; i < this.nv; i++, o += 8) {
      const x = src[o], y = src[o + 1], z = src[o + 2];
      const w = mvp[12] * x + mvp[13] * y + mvp[14] * z + mvp[15];
      if (w < NEAR) { ok[i] = 0; continue; }
      const q = 1 / w;
      const sx = Math.floor((mvp[0] * x + mvp[1] * y + mvp[2] * z + mvp[3]) * q * W * 8 + W * 8);
      const sy = Math.floor(H * 8 - (mvp[4] * x + mvp[5] * y + mvp[6] * z + mvp[7]) * q * H * 8);
      if (sx < -32768 || sx > 32767 || sy < -32768 || sy > 32767) { ok[i] = 0; continue; }
      px[i] = sx; py[i] = sy; pq[i] = q; ok[i] = 1;
      pz[i] = Math.min(Math.max(((mvp[8] * x + mvp[9] * y + mvp[10] * z + mvp[11]) * q + 1) / 2, 0), 0.99999994);
    }
    for (const b of bins) b.length = 0;
    let kept = 0, pairs = 0;
    for (let t = 0; t < this.nt; t++) {
      const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2];
      if (!(ok[a] && ok[b] && ok[c])) continue;
      const d = (px[b] - px[a]) * (py[c] - py[a]) - (px[c] - px[a]) * (py[b] - py[a]);
      if (d >= 0) continue;                     // back face or degenerate
      const x0 = Math.max((Math.min(px[a], px[b], px[c]) + 7) >> 4, 0), x1 = Math.min((Math.max(px[a], px[b], px[c]) - 8) >> 4, W - 1);
      const y0 = Math.max((Math.min(py[a], py[b], py[c]) + 7) >> 4, 0), y1 = Math.min((Math.max(py[a], py[b], py[c]) - 8) >> 4, H - 1);
      if (x0 > x1 || y0 > y1) continue;
      kept++; this.box.set([x0, x1, y0, y1], t * 4);
      for (let ty = y0 >> 4; ty <= y1 >> 4; ty++) for (let tx = x0 >> 6; tx <= x1 >> 6; tx++) { bins[ty * TX + tx].push(t); pairs++; }
    }
    this.st = { tris: this.nt, kept, pairs, frags: 0, shaded: 0 };
  }
  setup(t, tx, ty) {
    const { idx, px, py, pz, box, W, H } = this;
    const a = idx[t * 3], b = idx[t * 3 + 2], c = idx[t * 3 + 1];   // swapped so D > 0
    const v = [a, b, c], A = [], B = [], C = [], bias = [];
    for (let i = 0; i < 3; i++) {
      const j = v[(i + 1) % 3], k = v[(i + 2) % 3], ai = py[j] - py[k], bi = px[k] - px[j], tl = ai > 0 || (ai === 0 && bi > 0) ? 0 : 1;
      A.push(ai); B.push(bi); C.push(-ai * px[j] - bi * py[j] - tl); bias.push(tl);
    }
    const D = (px[b] - px[a]) * (py[c] - py[a]) - (px[c] - px[a]) * (py[b] - py[a]);
    return { v, A, B, C, bias, D,
      x0: Math.max(box[t * 4], tx * TW), x1: Math.min(box[t * 4 + 1], tx * TW + TW - 1, W - 1),
      y0: Math.max(box[t * 4 + 2], ty * TH), y1: Math.min(box[t * 4 + 3], ty * TH + TH - 1, H - 1),
      gx: 16 * (A[0] * pz[a] + A[1] * pz[b] + A[2] * pz[c]) / D, gy: 16 * (B[0] * pz[a] + B[1] * pz[b] + B[2] * pz[c]) / D };
  }
  clearTile() { this.zb.fill(0xffff); this.vis.fill(-1); this.od.fill(0); }
  // depth-test one triangle into the tile buffers; returns covered / passed counts
  raster(t, tx, ty) {
    const s = this.setup(t, tx, ty), { zb, vis, od, px, py, pz } = this, { A, B, C } = s;
    let cov = 0, pass = 0;
    const z0 = pz[s.v[0]] + (s.gx * (16 * s.x0 + 8 - px[s.v[0]]) + s.gy * (16 * s.y0 + 8 - py[s.v[0]])) / 16;
    for (let y = s.y0; y <= s.y1; y++) {
      const Y = 16 * y + 8, X = 16 * s.x0 + 8;
      let e0 = A[0] * X + B[0] * Y + C[0], e1 = A[1] * X + B[1] * Y + C[1], e2 = A[2] * X + B[2] * Y + C[2], z = z0 + s.gy * (y - s.y0), o = (y - ty * TH) * TW + s.x0 - tx * TW;
      for (let x = s.x0; x <= s.x1; x++, o++) {
        if (e0 >= 0 && e1 >= 0 && e2 >= 0) {
          cov++; const q = z <= 0 ? 0 : z >= 1 ? 65535 : (z * 65536) | 0;
          if (q < zb[o]) { zb[o] = q; vis[o] = t; od[o]++; pass++; }
        }
        e0 += 16 * A[0]; e1 += 16 * A[1]; e2 += 16 * A[2]; z += s.gx;
      }
    }
    return { cov, pass };
  }
  shadeTile(tx, ty) {
    const { vis, W, H, fb } = this, cache = new Map(); let n = 0;
    for (let r = 0; r < TH; r++) { const y = ty * TH + r; if (y >= H) break; for (let c = 0; c < TW; c++) {
      const x = tx * TW + c, t = vis[r * TW + c]; let R = 124, G = 152, Bl = 184;
      if (t >= 0) { let s = cache.get(t); if (!s) { s = this.setup(t, tx, ty); cache.set(t, s); } const o = this.shade(t, s, x, y); R = o[0]; G = o[1]; Bl = o[2]; n++; }
      const d = BAYER[(y & 3) * 4 + (x & 3)];
      fb[y * W + x] = Math.min(31, (R + (d >> 1)) >> 3) << 11 | Math.min(63, (G + (d >> 2)) >> 2) << 5 | Math.min(31, (Bl + (d >> 1)) >> 3);
    } }
    return n;
  }
  shade(t, s, x, y) {
    const { src, pq, tex, light } = this, X = 16 * x + 8, Y = 16 * y + 8, out = this._o || (this._o = [0, 0, 0]);
    let w0 = (s.A[0] * X + s.B[0] * Y + s.C[0] + s.bias[0]) * pq[s.v[0]], w1 = (s.A[1] * X + s.B[1] * Y + s.C[1] + s.bias[1]) * pq[s.v[1]], w2 = (s.A[2] * X + s.B[2] * Y + s.C[2] + s.bias[2]) * pq[s.v[2]];
    const S = 1 / (w0 + w1 + w2); w0 *= S; w1 *= S; w2 *= S;
    const a = s.v[0] * 8, b = s.v[1] * 8, c = s.v[2] * 8, I = k => w0 * src[a + k] + w1 * src[b + k] + w2 * src[c + k];
    const T = tex[this.mat[t]], n = 1 << T.lg, u = Math.floor(I(3) * n) & (n - 1), v = Math.floor(I(4) * n) & (n - 1), p = T.d[v * n + u];
    let r = p >> 11, g = (p >> 5) & 63, l = p & 31; r = r << 3 | r >> 2; g = g << 2 | g >> 4; l = l << 3 | l >> 2;
    const d = Math.min(1, Math.max(0, I(5) * light.dir[0] + I(6) * light.dir[1] + I(7) * light.dir[2]));
    for (let k = 0; k < 3; k++) { const L = Math.min(255, light.amb[k] + light.col[k] * d) / 255; out[k] = ((k === 0 ? r : k === 1 ? g : l) * L) | 0; }
    return out;
  }
  renderTile(i) {
    const tx = i % this.TX, ty = (i / this.TX) | 0, { W, H } = this; this.clearTile();
    let cov = 0, pass = 0; for (const t of this.bins[i]) { const r = this.raster(t, tx, ty); cov += r.cov; pass += r.pass; }
    this.st.frags += pass; this.st.shaded += this.shadeTile(tx, ty);
    for (let r = 0; r < TH && ty * TH + r < H; r++) { const o = (ty * TH + r) * W + tx * TW, q = r * TW; this.visAll.set(this.vis.subarray(q, q + TW), o); this.zAll.set(this.zb.subarray(q, q + TW), o); this.odAll.set(this.od.subarray(q, q + TW), o); }
  }
  frame(mvp) { this.geometry(mvp); for (let i = 0; i < this.TX * this.TY; i++) this.renderTile(i); return this.st; }
}
export const LIGHT = (() => { const d = [.45, .78, .52], l = Math.hypot(...d); return { dir: d.map(v => v / l), col: [214, 200, 172], amb: [74, 80, 98] }; })();
