import { useEffect, useRef, useState } from 'react';
import s from '../../styles/Tbdr.module.css';
import d from '../../styles/Dash.module.css';

const MODES = [
  ['car', 'In the car', 'The driver’s view, over the steering wheel. Only the display and the emergency stop show from the seat.'],
  ['cut', 'Side cut', 'Sliced front to back, with the driver on the right. The board sits on standoffs inside the enclosure, tilted with the dash panel.'],
  ['apart', 'Pulled apart', 'The same parts spread along the axis they stack on. The bodywork is reduced to its outline.'],
];
// Where each label sits, as a percentage of the frame, in the two labelled views.
const SPOTS = {
  car: {},
  cut: { box: ['Enclosure', 21, 40, 1], board: ['PCB', 21, 56, 1], body: ['Dash panel', 74, 12], display: ['Display', 78, 30], estop: ['Emergency stop', 74, 48], bolts: ['Bolts', 74, 66] },
  apart: { box: ['Enclosure', 4, 12], board: ['Dashboard PCB', 22, 5], display: ['Display', 60, 5], bolts: ['Mounting bolts', 72, 92, 1] },
};

export default function Cockpit() {
  const box = useRef(null), canvas = useRef(null), api = useRef(null), lines = useRef({}), drag = useRef(null);
  const [mode, setMode] = useState('car');
  const [state, setState] = useState('wait');
  const now = useRef(mode);
  now.current = mode;
  const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    let gone = false, ro;
    const start = async () => {
      const { createCockpit } = await import('./cockpitScene');
      if (gone) return;
      try {
        api.current = createCockpit(canvas.current, (pins) => {
          Object.entries(lines.current).forEach(([k, el]) => {
            if (el && pins[k]) { el.setAttribute('x2', pins[k][0]); el.setAttribute('y2', pins[k][1]); }
          });
        });
      } catch (e) { setState('fail'); return; }
      ro = new ResizeObserver(() => { if (box.current) api.current.resize(box.current.clientWidth, box.current.clientHeight); });
      ro.observe(box.current);
      api.current.resize(box.current.clientWidth, box.current.clientHeight);
      api.current.view(now.current, true);
      setState('ready');
    };
    // three.js is only fetched when the figure is nearly on screen.
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: '500px' });
    io.observe(box.current);
    return () => { gone = true; io.disconnect(); if (ro) ro.disconnect(); if (api.current) api.current.dispose(); api.current = null; };
  }, []);

  useEffect(() => { if (api.current) api.current.view(mode, still()); }, [mode]);

  const down = (e) => { drag.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e) => {
    const g = drag.current;
    if (!g || !api.current) return;
    api.current.turn(-(e.clientX - g.x) * .008, e.pointerType === 'touch' ? 0 : (e.clientY - g.y) * .006);
    drag.current = { x: e.clientX, y: e.clientY };
  };
  const up = () => { drag.current = null; };
  const key = (e) => {
    const k = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key];
    if (k && api.current) { e.preventDefault(); api.current.turn(...k); }
  };
  const spots = state === 'ready' ? Object.entries(SPOTS[mode]) : [];

  return (
    <figure className={s.figure}>
      <div className={s.toolbar}>
        <div className={s.segments} role="group" aria-label="Cockpit view">
          {MODES.map(([k, n]) => <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k)}>{n}</button>)}
        </div>
      </div>
      <div ref={box} className={`${s.stage} ${d.cockpit}`} tabIndex={0} role="application" aria-label="3D model of the dashboard in the cockpit. Use the arrow keys to turn it."
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
        <canvas ref={canvas} />
        {state === 'fail' && <p>This view needs WebGL, which is turned off in this browser.</p>}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {spots.map(([k, [, x, y]]) => <line key={mode + k} ref={(el) => { lines.current[k] = el; }} x1={x} y1={y} x2={x} y2={y} />)}
        </svg>
        {spots.map(([k, [t, x, y, left]]) => <span key={mode + k} className={left ? d.before : undefined} style={{ left: `${x}%`, top: `${y}%` }}>{t}</span>)}
      </div>
      <figcaption aria-live="polite">{MODES.find(([k]) => k === mode)[2]} Drag to look around.</figcaption>
    </figure>
  );
}
