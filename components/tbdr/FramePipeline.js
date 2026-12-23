import { useMemo, useState } from 'react';
import s from '../../styles/Tbdr.module.css';

const SPAN = 300, VB = 1000 / 60, DT = 0.1;
const FRAME = ['#257de0', '#f47230', '#00b894'];

// Steps the frame sequencer and the swapper's rules: a back buffer must be FREE to be
// acquired, done makes it READY (replacing an older READY), vblank makes READY the FRONT.
export function simulate(geo, tile, overlap) {
  const role = ['FRONT', 'FREE', 'FREE'], holds = [null, null, null];
  const bars = { geo: [], tile: [], show: [] };
  let nextGeo = 0, g = null, waiting = null, t = null, nextVb = VB, shown = null, swaps = [];
  for (let k = 0; k * DT < SPAN * 3; k++) {
    const now = k * DT;
    if (t && now >= t.end) {
      const old = role.indexOf('READY'); if (old >= 0) role[old] = 'FREE';
      role[t.buf] = 'READY'; holds[t.buf] = t.f; t = null;
    }
    if (g && now >= g.end) { waiting = g.f; g = null; }
    if (now >= nextVb) {
      nextVb += VB;
      const r = role.indexOf('READY');
      if (r >= 0) {
        role[role.indexOf('FRONT')] = 'FREE'; role[r] = 'FRONT';
        if (shown) shown.b = now;
        shown = { f: holds[r], a: now, b: SPAN, buf: r }; bars.show.push(shown); swaps.push(now);
      }
    }
    if (waiting !== null && !t) {
      const b = role.indexOf('FREE');
      if (b >= 0) { role[b] = 'BACK'; t = { f: waiting, a: now, end: now + tile, b: now + tile, buf: b }; bars.tile.push(t); waiting = null; }
    }
    if (!g && waiting === null && (overlap || !t)) { g = { f: nextGeo++, a: now, end: now + geo, b: now + geo }; bars.geo.push(g); }
  }
  const s0 = swaps.slice(2), fps = s0.length > 1 ? (1000 * (s0.length - 1)) / (s0[s0.length - 1] - s0[0]) : 0;
  return { bars, fps };
}

export default function FramePipeline() {
  const [overlap, setOverlap] = useState(true);
  const [tile, setTile] = useState(53.1);
  const { bars, fps } = useMemo(() => simulate(17.2, tile, overlap), [tile, overlap]);
  const rows = [['geo', 'Geometry pass'], ['tile', 'Tile pass'], ['show', 'On screen']];
  const X = (v) => 120 + (v / SPAN) * 770;
  return (
    <figure className={s.figure}>
      <div className={s.toolbar}>
        <div className={s.segments} role="group" aria-label="Frame scheduling">
          <button type="button" aria-pressed={overlap} onClick={() => setOverlap(true)}>Two frames in flight</button>
          <button type="button" aria-pressed={!overlap} onClick={() => setOverlap(false)}>One at a time</button>
        </div>
        <label className={s.slider}><span>Tile pass {tile.toFixed(1)} ms</span><input type="range" min="10" max="70" step="0.1" value={tile} onChange={(e) => setTile(+e.target.value)} /></label>
        <span className={s.big}>{fps.toFixed(1)} fps</span>
      </div>
      <div className={s.scroll}>
        <svg viewBox="0 0 900 188" className={s.diagram} role="img" aria-label={`Timeline of ${SPAN} milliseconds at ${fps.toFixed(1)} frames per second`}>
          {Array.from({ length: Math.floor(SPAN / VB) + 1 }, (_, i) => <line key={i} x1={X(i * VB)} x2={X(i * VB)} y1="8" y2="158" className={s.tick} />)}
          {rows.map(([k, n], r) => (
            <g key={k}>
              <text x="0" y={38 + r * 50} className={s.rowName}>{n}</text>
              {bars[k].filter((b) => b.a < SPAN).map((b) => {
                const x = X(b.a), w = X(Math.min(b.b, SPAN)) - x - 2;
                return (
                  <g key={`${b.f}-${b.a}`}>
                    <rect x={x} y={16 + r * 50} width={Math.max(1, w)} height="34" rx="3" fill={FRAME[b.f % 3]} />
                    {w > 16 && <text x={x + 7} y={38 + r * 50} className={s.barText}>{b.f}{k !== 'geo' && w > 74 ? `  buffer ${b.buf}` : ''}</text>}
                  </g>
                );
              })}
            </g>
          ))}
          <text x={X(0)} y="178" className={s.axis}>0 ms</text>
          <text x={X(100)} y="178" className={s.axis} textAnchor="middle">100</text>
          <text x={X(200)} y="178" className={s.axis} textAnchor="middle">200</text>
          <text x={X(300)} y="178" className={s.axis} textAnchor="end">300 ms</text>
        </svg>
      </div>
      <figcaption>
        A model of the frame sequencer and buffer swapper, starting from the times on the board’s own HUD: 17.2 ms of geometry, 53.1 ms of tiles. Numbers are frames, vertical lines are 60 Hz refreshes. A frame only reaches the screen on one of those lines, so it never tears.
      </figcaption>
    </figure>
  );
}
