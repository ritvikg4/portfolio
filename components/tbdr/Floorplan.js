import { useEffect, useRef, useState } from 'react';
import s from '../../styles/Tbdr.module.css';

const PARTS = [
  ['Render unit', [42, 120, 214], 'Geometry and tile passes. Most of the chip.'],
  ['DDR3 controller', [235, 104, 52], 'Xilinx MIG, pinned beside the memory pins on the right.'],
  ['Memory subsystem', [27, 175, 122], 'Our batch arbiter and the clock crossings into it.'],
  ['MicroBlaze', [237, 161, 0], 'The CPU, its caches and peripherals.'],
  ['Core glue', [232, 123, 164], 'Framebuffer writer, swapper, crossbars and SPI.'],
  ['Display unit', [0, 131, 0], 'Scanline prefetch and video timing.'],
  ['Clocks and reset', [98, 80, 214], 'Clock generators and reset control.'],
  ['HDMI', [227, 73, 72], 'Serialisers at the HDMI pins.'],
];
const USE = [['Slices', 8149, 8150], ['DSP blocks', 120, 120], ['Block RAM', 74, 75], ['LUTs', 26609, 32600], ['Flip-flops', 36253, 65200]];
const nf = new Intl.NumberFormat('en-US');

export default function Floorplan() {
  const ref = useRef(null), src = useRef(null);
  const [pick, setPick] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const im = new Image();
    im.onload = () => {
      const c = ref.current;
      if (!c) return;
      c.width = im.width; c.height = im.height;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(im, 0, 0);
      const d = x.getImageData(0, 0, im.width, im.height), id = new Int8Array(im.width * im.height).fill(-1);
      for (let i = 0; i < id.length; i++) {
        const r = d.data[i * 4], g = d.data[i * 4 + 1], b = d.data[i * 4 + 2];
        if (Math.max(r, g, b) - Math.min(r, g, b) < 14) continue;
        let best = 1e9;
        PARTS.forEach(([, p], k) => { const e = (r - p[0]) ** 2 + (g - p[1]) ** 2 + (b - p[2]) ** 2; if (e < best) { best = e; id[i] = k; } });
      }
      src.current = { d, id };
      setReady(true);
    };
    im.src = '/images/tbdr/floorplan.png';
  }, []);

  useEffect(() => {
    if (!ready) return;
    const { d, id } = src.current, out = new ImageData(new Uint8ClampedArray(d.data), d.width, d.height);
    if (pick !== null) for (let i = 0; i < id.length; i++) if (id[i] >= 0 && id[i] !== pick) { out.data[i * 4] = 226; out.data[i * 4 + 1] = 224; out.data[i * 4 + 2] = 219; }
    ref.current.getContext('2d').putImageData(out, 0, 0);
  }, [pick, ready]);

  return (
    <figure className={`${s.figure} ${s.floor}`}>
      <canvas ref={ref} width={722} height={1011} role="img" aria-label="Placed design on the Spartan-7, coloured by module" />
      <div>
        <ul className={s.parts}>
          {PARTS.map(([n, c, t], i) => (
            <li key={n}>
              <button type="button" aria-pressed={pick === i} onClick={() => setPick(pick === i ? null : i)}>
                <i style={{ background: `rgb(${c})` }} /><span><strong>{n}</strong>{t}</span>
              </button>
            </li>
          ))}
        </ul>
        <dl className={s.use}>
          {USE.map(([n, a, b]) => (
            <div key={n}>
              <dt>{n}</dt><dd>{nf.format(a)} of {nf.format(b)}</dd>
              <div className={s.meter}><i style={{ width: `${(a / b) * 100}%` }} /></div>
            </div>
          ))}
        </dl>
        <figcaption>The routed design on the Spartan-7 XC7S50. Pick a module to isolate it.</figcaption>
      </div>
    </figure>
  );
}
