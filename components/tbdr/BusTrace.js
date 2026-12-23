import { useEffect, useRef, useState } from 'react';
import trace from '../../lib/tbdr/trace.json';
import s from '../../styles/Tbdr.module.css';

// One character per memory clock, recorded from the RTL in Verilator:
// 0-7 = port * 2 + write, e = no command, t = turnaround, a = row activate, f = refresh
const PORTS = [['Display', '#257de0'], ['Framebuffer writer', '#f47230'], ['Render unit', '#00b894'], ['CPU', '#6a4ce2']];
const IDLE = { e: 'Idle, no command waiting', t: 'Lost to read/write turnaround', a: 'Lost to opening a row', f: 'Refresh' };
const COLS = 250, ROWS = 12, CW = 4, RH = 16, GAP = 3;

function Strip({ data, label, onHover }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current.getContext('2d');
    c.clearRect(0, 0, COLS * CW, ROWS * (RH + GAP));
    for (let i = 0; i < COLS * ROWS; i++) {
      const k = data.slots[i], x = (i % COLS) * CW, y = Math.floor(i / COLS) * (RH + GAP);
      if (k >= '0' && k <= '7') {
        c.fillStyle = PORTS[k >> 1][1];
        // writes are drawn as the lower half so direction does not rely on colour
        if (k & 1) c.fillRect(x, y + RH / 2, CW, RH / 2); else c.fillRect(x, y, CW, RH);
      } else {
        c.fillStyle = k === 'f' ? '#b9b5ad' : '#eceae5';
        c.fillRect(x, y + RH / 2 - 1, CW, 2);
      }
    }
  }, [data]);
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / r.width * COLS), y = Math.floor((e.clientY - r.top) / r.height * ROWS);
    const i = y * COLS + x, k = data.slots[i];
    if (k === undefined || x < 0 || y < 0) return;
    onHover(`${label}, cycle ${i}: ${k >= '0' && k <= '7' ? `${PORTS[k >> 1][0]} ${k & 1 ? 'write' : 'read'}, 16 bytes` : IDLE[k]}`);
  };
  const lost = data.idle.reduce((a, b) => a + b, 0), total = data.reads + data.writes + lost;
  return (
    <div className={s.strip}>
      <div className={s.stripHead}><strong>{label}</strong><span>{(data.eff * 100).toFixed(1)}% of cycles carry data, {((data.idle[1] / total) * 100).toFixed(1)}% lost turning the bus around</span></div>
      <canvas ref={ref} width={COLS * CW} height={ROWS * (RH + GAP) - GAP} onPointerMove={move} onPointerLeave={() => onHover(null)} aria-label={`${label}: ${COLS * ROWS} memory cycles`} />
    </div>
  );
}

export default function BusTrace() {
  const [tip, setTip] = useState(null);
  return (
    <figure className={s.figure}>
      <div className={s.key}>
        {PORTS.map(([n, c]) => <span key={n}><i style={{ background: c }} />{n}</span>)}
        <span><i className={s.full} />Read</span><span><i className={s.half} />Write</span><span><i className={s.thin} />No data</span>
      </div>
      <Strip data={trace['0']} label="Batching off" onHover={setTip} />
      <Strip data={trace['1']} label="Batching on" onHover={setTip} />
      <p className={s.readout} aria-live="off">{tip || 'Point at a cycle to see who owned the bus.'}</p>
      <figcaption>
        {COLS * ROWS} consecutive DDR3 cycles, left to right then down, captured from our arbiter RTL running in Verilator against a DDR3 timing model. Both runs get the same kind of saturating traffic; percentages cover a 20,000-cycle window. With batching on, the framebuffer writer outranks the render unit, so it takes most of a bus this overloaded.
      </figcaption>
    </figure>
  );
}
