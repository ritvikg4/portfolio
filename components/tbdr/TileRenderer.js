import { useCallback, useEffect, useRef, useState } from 'react';
import { buildScene, buildTextures } from '../../lib/tbdr/scene';
import { Tbdr, mul, perspective, lookAt, LIGHT, TW, TH } from '../../lib/tbdr/renderer';
import s from '../../styles/Tbdr.module.css';

const W = 640, H = 352;
const VIEWS = [
  ['final', 'Shaded'],
  ['bins', 'Triangles per tile'],
  ['depth', 'Depth'],
  ['ids', 'Visible triangle'],
  ['overdraw', 'Overdraw'],
];
const CAPTION = {
  final: 'The finished RGB565 frame, dithered the way the hardware does it.',
  bins: 'How many triangles the geometry pass filed under each tile. Dark tiles have the longest lists.',
  depth: 'The 16-bit depth buffer. On the chip only one 64×16 tile of this ever exists at a time.',
  ids: 'The visibility buffer: each pixel stores only the number of the triangle that won it.',
  overdraw: 'How many times each pixel changed hands during depth testing. A renderer that shades as it goes pays for every one of these.',
};
const nf = new Intl.NumberFormat('en-US');

// one blue ramp, light to dark, for counts
const ramp = (t) => {
  const a = [238, 243, 250], b = [16, 58, 120];
  return a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, t)));
};
const idColor = (t) => {
  if (t < 0) return [226, 224, 219];
  const h = ((t * 0.61803398875) % 1) * 6, v = 190 + ((t * 37) % 50), p = 88;
  const f = h - Math.floor(h), q = v - (v - p) * f, u = p + (v - p) * f;
  return [[v, u, p], [q, v, p], [p, v, u], [p, q, v], [u, p, v], [v, p, q]][Math.floor(h) % 6];
};

export default function TileRenderer() {
  const canvas = useRef(null), overlay = useRef(null), gpu = useRef(null), raf = useRef(0);
  const cam = useRef({ yaw: 0.04, pitch: -0.05, z: 6.3 });
  const [view, setView] = useState('final');
  const [stats, setStats] = useState(null);
  const [tile, setTile] = useState(77);
  const [version, setVersion] = useState(0);
  const [playing, setPlaying] = useState(false);
  const viewRef = useRef(view);
  viewRef.current = view;

  const paint = useCallback((upto = Infinity) => {
    const g = gpu.current, ctx = canvas.current.getContext('2d');
    const img = ctx.createImageData(W, H), d = img.data, v = viewRef.current;
    const maxBin = Math.max(1, ...g.bins.map((b) => b.length));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, o = i * 4, t = (y >> 4) * g.TX + (x >> 6);
      let c;
      if (t >= upto) c = [226, 224, 219];
      else if (v === 'final') { const p = g.fb[i], r = p >> 11, e = (p >> 5) & 63, b = p & 31; c = [r << 3 | r >> 2, e << 2 | e >> 4, b << 3 | b >> 2]; }
      else if (v === 'bins') c = ramp(Math.sqrt(g.bins[t].length / maxBin));
      else if (v === 'depth') { const z = g.zAll[i] / 65535; const q = z >= 1 ? 1 : Math.min(1, Math.max(0, (z - 0.8) / 0.19)); c = [30 + 210 * q, 34 + 206 * q, 44 + 194 * q]; }
      else if (v === 'ids') c = idColor(g.visAll[i]);
      else c = ramp(g.odAll[i] / 5);
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, []);

  const render = useCallback(() => {
    const g = gpu.current, c = cam.current;
    const eye = [0.55, 2.55, c.z];
    const at = [eye[0] - Math.sin(c.yaw), eye[1] + Math.tan(c.pitch), eye[2] - Math.cos(c.yaw)];
    g.frame(mul(perspective(58, W / H, 0.3, 30), lookAt(eye, at)));
    setStats({ ...g.st });
    paint();
  }, [paint]);

  useEffect(() => {
    gpu.current = new Tbdr(W, H, buildScene(), buildTextures(), LIGHT);
    render();
    setVersion(1);
    return () => cancelAnimationFrame(raf.current);
  }, [render]);

  useEffect(() => { if (gpu.current && !playing) paint(); }, [view, playing, paint]);

  useEffect(() => {
    const ctx = overlay.current.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    const x = (tile % 10) * TW, y = Math.floor(tile / 10) * TH;
    ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.strokeRect(x - 0.5, y - 0.5, TW + 1, TH + 1);
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#111'; ctx.strokeRect(x - 2, y - 2, TW + 4, TH + 4);
  }, [tile]);

  const queue = () => {
    cancelAnimationFrame(raf.current);
    setPlaying(false);
    raf.current = requestAnimationFrame(() => { render(); setVersion((n) => n + 1); });
  };
  const move = (dy, dp, dz) => {
    const c = cam.current;
    c.yaw = Math.min(0.7, Math.max(-0.7, c.yaw + dy));
    c.pitch = Math.min(0.3, Math.max(-0.35, c.pitch + dp));
    c.z = Math.min(6.6, Math.max(1.2, c.z + dz));
    queue();
  };

  const drag = useRef(null);
  const down = (e) => { drag.current = { x: e.clientX, y: e.clientY, moved: 0 }; e.currentTarget.setPointerCapture(e.pointerId); };
  const onMove = (e) => {
    const p = drag.current;
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.moved += Math.abs(dx) + Math.abs(dy); p.x = e.clientX; p.y = e.clientY;
    if (p.moved > 5) move(dx * 0.003, dy * 0.003, 0);
  };
  const up = (e) => {
    const p = drag.current; drag.current = null;
    if (!p || p.moved > 5) return;
    const r = e.currentTarget.getBoundingClientRect();
    const tx = Math.min(9, Math.max(0, Math.floor((e.clientX - r.left) / r.width * 10)));
    const ty = Math.min(21, Math.max(0, Math.floor((e.clientY - r.top) / r.height * 22)));
    setTile(ty * 10 + tx);
  };
  const key = (e) => {
    const k = { ArrowLeft: [0.06, 0, 0], ArrowRight: [-0.06, 0, 0], ArrowUp: [0, 0, -0.3], ArrowDown: [0, 0, 0.3] }[e.key];
    if (k) { e.preventDefault(); move(...k); }
  };

  const play = () => {
    cancelAnimationFrame(raf.current);
    if (playing) { setPlaying(false); return; }
    setPlaying(true);
    const t0 = performance.now();
    const step = (t) => {
      const n = Math.floor((t - t0) / 18);
      paint(n);
      if (n < 220) raf.current = requestAnimationFrame(step); else setPlaying(false);
    };
    raf.current = requestAnimationFrame(step);
  };

  const saved = stats ? Math.round((1 - stats.shaded / stats.frags) * 100) : 0;
  return (
    <>
      <figure className={s.figure}>
        <div className={s.toolbar}>
          <div className={s.segments} role="group" aria-label="Buffer to display">
            {VIEWS.map(([k, n]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}>{n}</button>)}
          </div>
          <button type="button" className={s.action} onClick={play}>{playing ? 'Stop' : 'Draw tile by tile'}</button>
        </div>
        <div className={s.stage} tabIndex={0} role="application" aria-label="Live renderer. Arrow keys look left and right and move forward and back." onPointerDown={down} onPointerMove={onMove} onPointerUp={up} onPointerCancel={() => { drag.current = null; }} onKeyDown={key}>
          <canvas ref={canvas} width={W} height={H} />
          <canvas ref={overlay} width={W} height={H} className={s.overlay} />
        </div>
        <figcaption>{CAPTION[view]} Drag to look around, use the arrow keys to walk, click a tile to open it below.</figcaption>
        <dl className={s.stats}>
          <div><dt>Triangles kept, of {stats ? nf.format(stats.tris) : '…'}</dt><dd>{stats ? nf.format(stats.kept) : '…'}</dd></div>
          <div><dt>Shades if done immediately</dt><dd>{stats ? nf.format(stats.frags) : '…'}</dd></div>
          <div><dt>Shades when deferred</dt><dd>{stats ? nf.format(stats.shaded) : '…'}</dd></div>
          <div><dt>Shading work avoided</dt><dd>{stats ? `${saved}%` : '…'}</dd></div>
        </dl>
      </figure>
      {version > 0 && <TileInspector gpu={gpu.current} tile={tile} version={version} />}
    </>
  );
}

function TileInspector({ gpu, tile, version }) {
  const main = useRef(null), depth = useRef(null);
  const list = gpu.bins[tile], n = list.length;
  const [step, setStep] = useState(n + 1);
  const [info, setInfo] = useState({ cov: 0, pass: 0 });
  const tx = tile % gpu.TX, ty = Math.floor(tile / gpu.TX);
  useEffect(() => { setStep(Math.max(1, Math.ceil(n / 2))); }, [tile, version, n]);
  const at = Math.min(step, n + 1), shaded = at === n + 1;

  useEffect(() => {
    gpu.clearTile();
    let last = { cov: 0, pass: 0 };
    for (let k = 0; k < Math.min(at, n); k++) last = gpu.raster(list[k], tx, ty);
    setInfo(last);
    const cur = !shaded && at > 0 ? list[at - 1] : -1;
    const put = (cv, fn) => {
      const c = cv.getContext('2d'), im = c.createImageData(TW, TH);
      for (let i = 0; i < TW * TH; i++) { const q = fn(i); im.data.set([q[0], q[1], q[2], 255], i * 4); }
      c.putImageData(im, 0, 0);
    };
    if (shaded) {
      put(main.current, (i) => {
        const p = gpu.fb[(ty * TH + (i >> 6)) * gpu.W + tx * TW + (i & 63)], r = p >> 11, g = (p >> 5) & 63, b = p & 31;
        return [r << 3 | r >> 2, g << 2 | g >> 4, b << 3 | b >> 2];
      });
    } else {
      put(main.current, (i) => (gpu.vis[i] === cur && cur >= 0 ? [20, 22, 26] : idColor(gpu.vis[i])));
    }
    let lo = 65535, hi = 0;
    for (const z of gpu.zb) if (z < 65535) { lo = Math.min(lo, z); hi = Math.max(hi, z); }
    put(depth.current, (i) => { const z = gpu.zb[i]; if (z === 65535) return [226, 224, 219]; const q = (z - lo) / Math.max(1, hi - lo); return [30 + 180 * q, 40 + 172 * q, 60 + 154 * q]; });
  }, [gpu, list, n, at, shaded, tx, ty, version]);

  return (
    <figure className={s.figure}>
      <div className={s.inspectorHead}>
        <strong>Tile {tx}, {ty}</strong>
        <span>{n === 0 ? 'No triangles in this bin' : shaded ? `All ${n} triangles resolved, now shaded once` : `Triangle ${at} of ${n}: covers ${info.cov} pixels, wins ${info.pass}`}</span>
      </div>
      <canvas ref={main} width={TW} height={TH} className={s.pixels} aria-label="Selected tile, magnified" />
      <label className={s.slider}>
        <span>Step through the bin</span>
        <input type="range" min={0} max={n + 1} value={at} onChange={(e) => setStep(+e.target.value)} />
      </label>
      <div className={s.depthRow}>
        <canvas ref={depth} width={TW} height={TH} className={s.pixels} aria-label="Depth buffer of the selected tile" />
        <figcaption>
          Above, the visibility buffer of one tile, with the current triangle in black. Alongside, its depth buffer, darker is nearer. A triangle only takes pixels where it is closer than what is already there. The last step shades the survivors.
        </figcaption>
      </div>
    </figure>
  );
}
