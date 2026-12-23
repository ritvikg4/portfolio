import { useState } from 'react';
import s from '../../styles/Tbdr.module.css';

// x, y, w, h on a 900 x 470 grid
const B = {
  cpu: { x: 20, y: 30, w: 150, h: 62, d: 'sys', t: 'MicroBlaze', u: '100 MHz soft CPU', x1: 'Runs the firmware and our small graphics driver, TBGL. It writes a 128-byte descriptor per draw call, flushes its cache and presses start.' },
  render: { x: 250, y: 30, w: 330, h: 176, d: 'sys', t: 'Render unit', u: '', x1: 'Geometry pass and tile pass, with registers, a frame sequencer and a six-client memory multiplexer around them.' },
  geo: { x: 268, y: 82, w: 134, h: 104, d: 'sys', in: 1, t: 'Geometry pass', u: 'transform, cull, bin', x1: 'Transforms each vertex once, drops triangles that cannot be seen, and appends the rest to a linked list for every tile they touch. A 2,048-entry vertex cache saves the round trip to DDR3.' },
  tile: { x: 428, y: 82, w: 134, h: 104, d: 'sys', in: 1, t: 'Tile pass', u: 'raster, then shade', x1: 'Takes one 64×16 tile at a time. Tests four pixels per clock into on-chip depth and visibility buffers, then shades only the winners. Two visibility buffers let it raster the next tile while shading this one.' },
  fbw: { x: 660, y: 82, w: 160, h: 62, d: 'sys', t: 'Framebuffer writer', u: '4 tiles → 8 KB strip', x1: 'Collects four finished tiles into a 256×16 strip in dual-clock block RAM, then writes it as sixteen back-to-back 512-byte bursts.' },
  arb: { x: 250, y: 268, w: 570, h: 58, d: 'mem', t: 'Batch arbiter', u: 'four ports, one direction at a time', x1: 'Drives the DDR3 controller’s native interface directly. Groups traffic into long same-direction batches, with the display always first in line.' },
  ddr: { x: 250, y: 380, w: 570, h: 58, d: 'ext', t: '128 MB DDR3', u: '16-bit, 333 MHz, 1,333 MB/s peak', x1: 'Holds everything that does not fit on the chip: three framebuffers, meshes, textures, transformed vertices and the tile lists.' },
  disp: { x: 20, y: 268, w: 150, h: 58, d: 'mem', t: 'Display unit', u: '4-line ring buffer', x1: 'Fetches scanlines a few lines ahead of the beam. The ring also carries pixels from the 83.33 MHz memory clock to the 74.25 MHz pixel clock.' },
  hdmi: { x: 20, y: 380, w: 150, h: 58, d: 'pix', t: 'HDMI out', u: '1280×720 at 60 Hz', x1: 'RGB565 is widened to RGB888 on the way out. The refresh is always 60 Hz, however long a frame takes to render.' },
};
const WIRES = {
  start: 'M170 61 H250',
  tri: 'M335 206 V268',
  bins: 'M495 268 V206',
  px: 'M580 113 H660',
  strip: 'M740 144 V268',
  mem: 'M535 326 V380',
  scan: 'M250 297 H170',
  pix: 'M95 326 V380',
};
const STEPS = [
  ['The CPU describes the scene', ['cpu'], ['start']],
  ['Geometry pass sorts triangles into tiles', ['geo', 'arb', 'ddr'], ['tri', 'mem']],
  ['Tile pass reads one tile’s list back', ['tile', 'arb', 'ddr'], ['bins', 'mem']],
  ['Finished pixels leave the chip once', ['tile', 'fbw', 'arb', 'ddr'], ['px', 'strip', 'mem']],
  ['The display reads the frame', ['disp', 'arb', 'ddr', 'hdmi'], ['scan', 'mem', 'pix']],
];
const DOMAINS = [['sys', 'SYS 100 MHz'], ['mem', 'MEM 83.33 MHz'], ['pix', 'PIX 74.25 MHz'], ['ext', 'Off chip']];

export default function BlockDiagram() {
  const [step, setStep] = useState(0);
  const [pick, setPick] = useState(null);
  const [, on, wires] = STEPS[step];
  const lit = (k) => (pick ? pick === k : on.includes(k) || (k === 'render' && (on.includes('geo') || on.includes('tile'))));
  const choose = (k) => setPick(pick === k ? null : k);
  return (
    <figure className={s.figure}>
      <ol className={s.steps}>
        {STEPS.map(([t], i) => <li key={t}><button type="button" aria-pressed={!pick && step === i} onClick={() => { setPick(null); setStep(i); }}>{t}</button></li>)}
      </ol>
      <div className={s.scroll}>
        <svg viewBox="0 0 840 456" className={s.diagram} role="group" aria-label="Block diagram of the GPU">
          <defs><marker id="arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="context-stroke" /></marker></defs>
          {Object.entries(WIRES).map(([k, d]) => <path key={k} d={d} markerEnd="url(#arr)" className={!pick && wires.includes(k) ? s.wireOn : s.wire} />)}
          {Object.entries(B).map(([k, b]) => (
            <g key={k} className={`${s.block} ${s[b.d]} ${lit(k) ? s.lit : ''}`} role="button" tabIndex={0} aria-pressed={pick === k} aria-label={b.t}
              onClick={() => choose(k)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(k); } }}>
              <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="4" />
              <text x={b.x + (k === 'render' ? 18 : b.w / 2)} y={k === 'render' ? b.y + 30 : b.y + b.h / 2 - 3} textAnchor={k === 'render' ? 'start' : 'middle'} className={s.blockName}>{b.t}</text>
              {b.u && <text x={b.x + b.w / 2} y={b.y + b.h / 2 + 17} textAnchor="middle" className={s.blockSub}>{b.u}</text>}
            </g>
          ))}
        </svg>
      </div>
      <div className={s.key}>{DOMAINS.map(([k, n]) => <span key={k}><i className={s[`${k}Key`]} />{n}</span>)}</div>
      <figcaption aria-live="polite">
        {pick ? <><strong>{B[pick].t}.</strong> {B[pick].x1}</> : 'Step through a frame above, or click any block to see what it does.'}
      </figcaption>
    </figure>
  );
}
