// Procedural courtyard used on the project page. Emits meshes: {name, mat, verts:[x,y,z,u,v,nx,ny,nz], idx}
// Same data feeds the browser renderer and the Python golden model.
export function buildScene() {
  const meshes = [];
  const mesh = (name, mat) => { const m = { name, mat, v: [], i: [] }; meshes.push(m); return m; };
  const vert = (m, p, uv, n) => { const l = Math.hypot(...n) || 1; m.v.push(p[0], p[1], p[2], uv[0], uv[1], n[0] / l, n[1] / l, n[2] / l); return m.v.length / 8 - 1; };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // quad a,b,c,d counter-clockwise from outside; su,sv texture repeats; nu,nv subdivisions
  function quad(m, a, b, c, d, su = 1, sv = 1, nu = 1, nv = 1) {
    const n = cross(sub(b, a), sub(d, a));
    // one patch per cell keeps UVs in the Q4.12 range
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const P = (s, t) => [0, 1, 2].map(k => (a[k] * (1 - s) + b[k] * s) * (1 - t) + (d[k] * (1 - s) + c[k] * s) * t);
      const U = su / nu, V = sv / nv;
      const q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => vert(m, P((i + x) / nu, (j + y) / nv), [x * U, (1 - y) * V], n));
      m.i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  }
  function box(m, x0, y0, z0, x1, y1, z1, s = 1) {
    const X = (x1 - x0) * s, Y = (y1 - y0) * s, Z = (z1 - z0) * s;
    quad(m, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], X, Y);
    quad(m, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], X, Y);
    quad(m, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], Z, Y);
    quad(m, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], Z, Y);
    quad(m, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], X, Z);
    quad(m, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], X, Z);
  }
  // surface of revolution, profile [[r,y],...] bottom to top
  function lathe(m, cx, cz, prof, seg = 14, su = 2, sv = 1) {
    for (let k = 0; k < prof.length - 1; k++) {
      const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], dr = r1 - r0, dy = y1 - y0;
      const base = m.v.length / 8;
      for (let s = 0; s <= seg; s++) {
        const a = s / seg * 2 * Math.PI, c = Math.cos(a), q = Math.sin(a), n = [c * dy, -dr, q * dy];
        const vv = dy * sv;
        vert(m, [cx + r0 * c, y0, cz + r0 * q], [s / seg * su, vv], n);
        vert(m, [cx + r1 * c, y1, cz + r1 * q], [s / seg * su, 0], n);
      }
      for (let s = 0; s < seg; s++) { const b = base + 2 * s; m.i.push(b, b + 1, b + 3, b, b + 3, b + 2); }
    }
  }
  const L = 7;               // half length (z)
  const W = 2.6;             // colonnade x
  const bays = 5, pitch = 2 * L / bays;

  const floor = mesh('floor', 0);
  quad(floor, [-5, 0, L + 3], [5, 0, L + 3], [5, 0, -L - .5], [-5, 0, -L - .5], 10, 17.5, 5, 9);

  const wall = mesh('walls', 8);
  quad(wall, [-4.8, 0, L + 3], [-4.8, 0, -L], [-4.8, 6.2, -L], [-4.8, 6.2, L + 3], 17, 6, 6, 2);
  quad(wall, [4.8, 0, -L], [4.8, 0, L + 3], [4.8, 6.2, L + 3], [4.8, 6.2, -L], 17, 6, 6, 2);
  quad(wall, [-5, 0, -L], [5, 0, -L], [5, 6.2, -L], [-5, 6.2, -L], 10, 6, 4, 2);

  // arches: pillar-to-pillar wall with a round opening, both faces plus the soffit
  const arch = mesh('arches', 1);
  const R = pitch / 2 - .34, spring = 2.25, top = 3.75, th = .28, seg = 12;
  for (const sx of [-1, 1]) for (let b = 0; b < bays; b++) {
    const zc = -L + pitch * (b + .5), h = pitch / 2;
    for (const f of [-1, 1]) {
      const x = sx * W + f * th;
      const put = (a, bb, c, d) => f > 0 ? quad4(a, bb, c, d) : quad4(bb, a, d, c);
      const quad4 = (a, bb, c, d) => {
        const n = [f, 0, 0], i = [a, bb, c, d].map(p => vert(arch, [x, p[1], p[0]], [(p[0] + 8) % 4 , 4 - p[1]].map((q, k) => k ? q : (p[0] - zc) + 2), n));
        arch.i.push(i[0], i[1], i[2], i[0], i[2], i[3]);
      };
      for (let s = 0; s < seg; s++) {
        const a0 = Math.PI * s / seg, a1 = Math.PI * (s + 1) / seg;
        const p0 = [zc + R * Math.cos(a0), spring + R * Math.sin(a0)], p1 = [zc + R * Math.cos(a1), spring + R * Math.sin(a1)];
        const e = a => { const c = Math.cos(a); return zc + h * Math.max(-1, Math.min(1, c * 1.0 / Math.cos(Math.PI / 4))); };
        const t0 = [e(a0), top], t1 = [e(a1), top];
        // f>0 faces +x: counter-clockwise seen from +x means decreasing z to the right
        put(p0, p1, t1, t0);
      }
      put([zc + h, spring], [zc + R, spring], [zc + h, top], [zc + h, top]);
      put([zc - R, spring], [zc - h, spring], [zc - h, top], [zc - h, top]);
    }
    for (let s = 0; s < seg; s++) {
      const a0 = Math.PI * s / seg, a1 = Math.PI * (s + 1) / seg;
      const P = (a, x) => [x, spring + R * Math.sin(a), zc + R * Math.cos(a)];
      const n = a => [0, -Math.sin(a), -Math.cos(a)];
      const xl = sx * W - th, xr = sx * W + th;
      const i = [vert(arch, P(a0, xl), [0, s / 4], n(a0)), vert(arch, P(a0, xr), [.56, s / 4], n(a0)), vert(arch, P(a1, xr), [.56, (s + 1) / 4], n(a1)), vert(arch, P(a1, xl), [0, (s + 1) / 4], n(a1))];
      arch.i.push(i[0], i[1], i[2], i[0], i[2], i[3]);
    }
  }
  // parapet, upper walkway
  const trim = mesh('trim', 2);
  for (const sx of [-1, 1]) {
    const a = sx * W;
    for (let k = 0; k < 14; k++) { const z = -L + k; box(trim, a - .32, top, z, a + .32, top + .16, z + 1, .25); box(trim, a - .2, top + .8, z, a + .2, top + .92, z + 1, .25); }
    for (let k = 0; k < 28; k++) { const z = -L + .25 + k * .5; lathe(trim, a, z, [[.05, top + .16], [.11, top + .38], [.05, top + .6], [.08, top + .8]], 6, 1); }
  }
  box(trim, -5, 4.55, -L, 5, 4.75, -L + .22, .25);

  // columns
  const col = mesh('columns', 2);
  for (const sx of [-1, 1]) for (let b = 0; b <= bays; b++) {
    const z = -L + pitch * b, x = sx * W;
    box(col, x - .36, 0, z - .36, x + .36, .18, z + .36);
    lathe(col, x, z, [[.33, .18], [.34, .27], [.26, .36], [.25, 1.1], [.23, 1.95], [.29, 2.02], [.35, 2.14]], 16, 2, 1);
    box(col, x - .37, 2.14, z - .37, x + .37, spring + .02, z + .37);
  }
  // banners: hung cloth with folds, two-sided
  const cloth = (mat, x, z, w, y1, y0, ph, face) => {
    const m = mesh('banner', mat), nu = 10, nv = 8;
    for (const s of [1, -1]) {
      const base = m.v.length / 8;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = i / nu, v = j / nv, amp = .05 + .09 * v, k = 4 * Math.PI;
        const off = amp * Math.sin(k * u + ph + v * 1.2), d = amp * k / w * Math.cos(k * u + ph + v * 1.2);
        const sag = .22 * Math.sin(Math.PI * u) * v;
        vert(m, [x + off + s * .004, y1 + (y0 - y1) * v - sag, z + (u - .5) * w], [u, v], [s, 0, -s * d]);
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
        if (s > 0) m.i.push(a, b, c, b, d, c); else m.i.push(a, c, b, b, c, d);
      }
    }
  };
  for (const sx of [-1, 1]) for (let b = 0; b < bays; b++) {
    const z = -L + pitch * (b + .5);
    cloth(3 + ((b + (sx > 0 ? 1 : 0)) % 3), sx * (W - .56), z, 1.35, 4.62, 2.75, b * 1.7 + sx, -sx);
  }
  // centrepiece: torus knot on a plinth
  const pl = mesh('plinth', 2);
  box(pl, -.62, 0, -2.62, .62, .2, -1.38); box(pl, -.46, .2, -2.46, .46, .85, -1.54); box(pl, -.56, .85, -2.56, .56, .97, -1.44);
  const kn = mesh('knot', 6), N = 120, M = 10, p = 2, q = 3;
  const C = t => { const r = .42 + .17 * Math.cos(q * t); return [r * Math.cos(p * t), 1.72 + .3 * Math.sin(q * t) * 1.25, -2 + r * Math.sin(p * t)]; };
  for (let i = 0; i <= N; i++) {
    const t = i / N * 2 * Math.PI, e = 1e-3, c = C(t), T = sub(C(t + e), C(t - e)); const tl = Math.hypot(...T); T.forEach((_, k) => T[k] /= tl);
    let B = cross(T, [0, 1, 0]); const bl = Math.hypot(...B); B = B.map(v => v / bl); const Nn = cross(B, T);
    for (let j = 0; j <= M; j++) { const a = j / M * 2 * Math.PI, n = [0, 1, 2].map(k => B[k] * Math.cos(a) + Nn[k] * Math.sin(a)); vert(kn, c.map((v, k) => v + .1 * n[k]), [(i % 8) / 8, j / M], n); }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + 1, c = a + M + 1, d = c + 1; kn.i.push(a, c, b, b, c, d); }
  // urns
  const urn = mesh('urns', 7);
  for (const [x, z] of [[-1.55, -4.6], [1.55, -4.6], [-1.55, .7], [1.55, .7]]) lathe(urn, x, z, [[.13, 0], [.16, .05], [.09, .13], [.24, .34], [.27, .5], [.17, .64], [.22, .7]], 12, 1);
  // winding follows the vertex normals
  for (const m of meshes) for (let t = 0; t < m.i.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => { const o = m.i[t + k] * 8; return m.v.slice(o, o + 8); });
    const g = cross(sub(b, a), sub(c, a));
    if (g[0] * (a[5] + b[5] + c[5]) + g[1] * (a[6] + b[6] + c[6]) + g[2] * (a[7] + b[7] + c[7]) < 0) { const x = m.i[t + 1]; m.i[t + 1] = m.i[t + 2]; m.i[t + 2] = x; }
  }
  return meshes;
}

// Textures: RGB565 power-of-two, procedural
export function buildTextures() {
  let s = 7; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const pack = (r, g, b) => (Math.max(0, Math.min(255, r)) >> 3) << 11 | (Math.max(0, Math.min(255, g)) >> 2) << 5 | Math.max(0, Math.min(255, b)) >> 3;
  const make = (lg, fn) => { const n = 1 << lg, d = new Uint16Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d[y * n + x] = pack(...fn(x, y, n)); return { lg, d }; };
  const noise = Array.from({ length: 4096 }, rnd);
  const nz = (x, y, k) => { const f = (a, b) => noise[((a & 63) * 64 + (b & 63)) & 4095]; const X = x / k, Y = y / k, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, w = 64 / k; const m = a => ((a % w) + w) % w; return (f(m(i), m(j)) * (1 - u) + f(m(i + 1), m(j)) * u) * (1 - v) + (f(m(i), m(j + 1)) * (1 - u) + f(m(i + 1), m(j + 1)) * u) * v; };
  const banner = (r, g, b) => make(6, (x, y, n) => {
    const gold = (x > 3 && x < 7) || (x > 56 && x < 60) || (y > 54 && y < 58), dx = x - 31.5, dy = y - 28, d = Math.hypot(dx, dy);
    const mot = Math.abs(d - 13) < 1.6 || (Math.abs(dx) + Math.abs(dy) < 8 && Math.abs(dx) + Math.abs(dy) > 5) ;
    const w = .88 + .12 * ((x ^ y) & 1) ; return gold || mot ? [214 * w, 170 * w, 84 * w] : [r * w, g * w, b * w];
  });
  return [
    make(6, (x, y) => { const j = x % 32 < 1 || y % 32 < 1, c = ((x >> 5) ^ (y >> 5)) & 1, k = 18 * nz(x, y, 4) + 22 * nz(x, y, 16); return j ? [112, 98, 82] : [190 + k - c * 16, 170 + k - c * 16, 142 + k - c * 18]; }),
    make(6, (x, y) => { const row = y >> 4, xx = (x + (row & 1) * 16) & 63, j = (y & 15) < 1 || (xx & 31) < 1, k = 22 * nz(x, y, 4) + 26 * nz(x, y, 16) + 14 * noise[(row * 7 + (xx >> 5)) & 4095]; return j ? [104, 98, 94] : [148 + k, 141 + k, 134 + k]; }),
    make(6, (x, y) => { const k = 14 * nz(x, y, 4) + 28 * nz(x, y, 16); return [186 + k, 178 + k, 164 + k]; }),
    banner(168, 38, 40), banner(34, 92, 176), banner(34, 122, 74),
    make(5, () => [224, 160, 62]), make(5, (x, y) => [150 + 20 * nz(x, y, 4), 84 + 12 * nz(x, y, 4), 58]),
    make(6, (x, y) => { const row = y >> 4, xx = (x + (row & 1) * 16) & 63, j = (y & 15) < 1 || (xx & 31) < 1, k = 14 * nz(x, y, 4) + 20 * nz(x, y, 16); return j ? [64, 58, 58] : [92 + k, 82 + k, 78 + k]; }),
  ];
}
