import { useEffect, useRef, useState } from 'react';
import s from '../../styles/Tbdr.module.css';
import d from '../../styles/Dash.module.css';
import DATA from '../../lib/dash/impedance.json';

// Thickness in mm, from the Altium layer stack.
const STACK = [
  ['cu', .0351, 'Top copper', 'signals', '0.035 mm'],
  ['pp', .2104, 'Prepreg', 'sets the impedance on top', '0.21 mm'],
  ['cu', .0152, 'Layer 2', 'solid ground', '0.015 mm'],
  ['core', 1.065, 'Core', 'stiffness, mostly', '1.07 mm'],
  ['cu', .0152, 'Layer 3', 'power', '0.015 mm'],
  ['pp', .2104, 'Prepreg', 'sets the impedance underneath', '0.21 mm'],
  ['cu', .0351, 'Bottom copper', 'signals', '0.035 mm'],
];

export function Stackup() {
  const K = 175;
  let y = 14;
  return (
    <figure className={s.figure}>
      <div className={s.scroll}>
        <svg viewBox="0 0 840 306" className={s.diagram} role="img" aria-label="The four-layer stackup to scale: top copper, 0.21 mm prepreg, ground, 1.07 mm core, power, 0.21 mm prepreg, bottom copper.">
          {STACK.map(([k, t, name, use, thick], i) => {
            const h = Math.max(t * K, 2.7), top = y, mid = top + h / 2, ly = 20 + i * 44;
            y += h;
            const outer = i === 0 || i === 6;
            return (
              <g key={i}>
                {outer ? [[10, 150], [172, 33], [227, 33], [282, 178]].map(([x, w]) => <rect key={x} x={x} y={top} width={w} height={h} className={d.cu} />)
                  : <rect x={10} y={top} width={450} height={h} className={d[k]} />}
                <path d={`M464 ${mid}L510 ${ly}H520`} className={s.wire} />
                <text x={528} y={ly + 5} className={s.blockName}>{name}</text>
                <text x={650} y={ly + 4} className={s.blockSub}>{use}</text>
                <text x={528} y={ly + 20} className={s.blockSub}>{thick}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption>The stackup, thickness to scale. 1.6 mm in total.</figcaption>
    </figure>
  );
}

const PAIRS = {
  can: { parts: ['J5', 'IC1', 'IC3', 'U12'], ends: [['Car connector', 47.8, 68.6], ['Transceivers', 98, 20]], t: 'CAN', z: 120, w: .104, x: 'All three CAN buses are routed at 120 Ω to match the car’s twisted-pair cable. The longest pair runs 72 mm across the back of the board.' },
  dsi: { parts: ['U3', 'J2'], ends: [['Compute module', 173.6, 10], ['Ribbon', 223, 28]], t: 'Display', z: 100, w: .19, x: 'The screen link is MIPI DSI: one clock pair and two data pairs at 100 Ω, running side by side from the compute module to the ribbon connector.' },
  usb: { parts: ['U18', 'U3', 'J3'], ends: [['HaLow radio', 134, 38], ['Compute module', 173.6, 10], ['USB-C', 224, 66]], t: 'USB', z: 90, w: .254, x: 'USB is specified at 90 Ω. One pair goes to the HaLow radio and the other to the USB-C port.' },
};
const GAP = .127, S = 700, CX = 420, GND = 294;

const ohms = (w) => {
  const i = Math.min(DATA.w.length - 2, Math.max(0, Math.floor((w - DATA.w[0]) / .01 + 1e-6)));
  return DATA.z[i] + (DATA.z[i + 1] - DATA.z[i]) * (w - DATA.w[i]) / .01;
};

export function PairExplorer() {
  const [pick, setPick] = useState('can');
  const [w, setW] = useState(PAIRS.can.w);
  const canvas = useRef(null), sheet = useRef(null);
  const [ready, setReady] = useState(false);
  const p = PAIRS[pick], z = ohms(w), ok = Math.abs(z - p.z) <= p.z * .1;

  useEffect(() => {
    const im = new Image();
    im.onload = () => { sheet.current = im; setReady(true); };
    im.src = '/images/dash/field.webp';
    return () => { im.onload = null; };
  }, []);
  useEffect(() => {
    if (!ready) return;
    const g = canvas.current.getContext('2d'), W = sheet.current.naturalWidth, H = sheet.current.naturalHeight / DATA.w.length;
    g.clearRect(0, 0, W, H);
    g.drawImage(sheet.current, 0, H * Math.round((w - DATA.w[0]) / .01), W, H, 0, 0, W, H);
  }, [w, ready]);
  const choose = (k) => { setPick(k); setW(PAIRS[k].w); };

  const top = GND - .2104 * S, tw = w * S, half = GAP / 2 * S, th = .0351 * S;
  return (
    <figure className={s.figure}>
      <div className={s.toolbar}>
        <div className={s.segments} role="group" aria-label="Signal type">
          {Object.entries(PAIRS).map(([k, v]) => <button key={k} type="button" aria-pressed={pick === k} onClick={() => choose(k)}>{v.t} {v.z} Ω</button>)}
        </div>
      </div>
      <p className={d.pairText} aria-live="polite">{p.x}</p>
      <div className={d.board}>
        <img className={d.photo} src="/images/dash/wire.svg" width={2716} height={757} alt={`Outline drawing of the board with the ${p.t} traces picked out`} />
        <svg viewBox="-1 -1 271.64 75.7" aria-hidden="true">
          {p.parts.map((r) => <path key={r} d={DATA.parts[r]} className={d.endPart} />)}
          <path d={DATA[pick].T} className={d.route} />
          <path d={DATA[pick].B} className={d.routeBack} />
          {p.ends.map(([t, x, y]) => <text key={t} x={x} y={y} textAnchor="middle" className={d.endName}>{t}</text>)}
        </svg>
      </div>
      <p className={d.key}><i />Front traces<i className={d.keyBack} />Back traces<span>Dashed parts are on the back.</span></p>
      <div className={d.section}>
        <canvas ref={canvas} width={360} height={126} aria-hidden="true" />
        <svg viewBox="0 0 840 312" role="img" aria-label={`Cross-section of a pair with ${w.toFixed(2)} mm traces above the copper plane, about ${Math.round(z)} ohms.`}>
          <rect x={0} y={top} width={840} height={GND - top} className={d.ppFaint} />
          <rect x={0} y={GND} width={840} height={.0152 * S} className={d.cu} />
          <rect x={CX - half - tw} y={top - th} width={tw} height={th} className={d.cu} />
          <rect x={CX + half} y={top - th} width={tw} height={th} className={d.cu} />
          <text x={CX - half - tw / 2} y={top - th - 10} textAnchor="middle" className={s.blockName}>−</text>
          <text x={CX + half + tw / 2} y={top - th - 10} textAnchor="middle" className={s.blockName}>+</text>
          <text x={14} y={GND - 12} className={s.blockSub}>Copper plane, 0.21 mm below</text>
        </svg>
      </div>
      <div className={d.tune}>
        <label className={s.slider}>
          <span>Trace width {w.toFixed(2)} mm</span>
          <input type="range" min="0.08" max="0.32" step="0.002" value={w} onChange={(e) => setW(+e.target.value)} />
        </label>
        <p><strong>{Math.round(z)} Ω</strong> {ok ? `within 10% of the ${p.z} Ω target` : `${z > p.z ? 'too high' : 'too low'} for ${p.t}`}</p>
      </div>
      <figcaption>A slice across the pair. The colour shows voltage, and each line joins points at the same voltage. Wider traces lower the impedance. The gap stays at 0.13 mm. These values come from a small field solver, which at the board’s real widths agrees with Altium to within about 2%.</figcaption>
    </figure>
  );
}
