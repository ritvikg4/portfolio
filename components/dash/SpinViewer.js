import { useCallback, useEffect, useRef, useState } from 'react';
import s from '../../styles/Tbdr.module.css';
import d from '../../styles/Dash.module.css';

const N = 48, W = 1500, H = 600, TOP = 6, BACK = 27;
const src = (i) => `/images/dash/roll/${String(i).padStart(2, '0')}.webp`;
const wrap = (i) => ((i % N) + N) % N;

// 48 pre-rendered views, 7.5 degrees apart, rolling the board around its long axis.
export default function SpinViewer() {
  const canvas = useRef(null), box = useRef(null), cache = useRef({}), drag = useRef(null), want = useRef(TOP), timer = useRef(null);
  const [frame, setFrame] = useState(TOP);
  const [live, setLive] = useState(false);

  const load = useCallback((i) => {
    if (!cache.current[i]) { const im = new Image(); im.src = src(i); cache.current[i] = im; }
    return cache.current[i];
  }, []);

  useEffect(() => {
    const im = load(frame);
    want.current = frame;
    const draw = () => {
      if (want.current !== frame || !canvas.current || !im.naturalWidth) return;
      const g = canvas.current.getContext('2d');
      g.clearRect(0, 0, W, H);
      g.drawImage(im, 0, 0, W, H);
    };
    if (im.complete) draw(); else im.addEventListener('load', draw, { once: true });
  }, [frame, load]);

  // Fetch the remaining views only once someone reaches for the board.
  useEffect(() => { if (live) for (let i = 0; i < N; i++) load(i); }, [live, load]);
  useEffect(() => () => clearInterval(timer.current), []);

  const flipTo = (goal) => {
    setLive(true);
    clearInterval(timer.current);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setFrame(goal); return; }
    timer.current = setInterval(() => setFrame((f) => {
      if (f === goal) { clearInterval(timer.current); return f; }
      return wrap(f + (wrap(goal - f) <= N / 2 ? 1 : -1));
    }), 40);
  };
  const down = (e) => { clearInterval(timer.current); setLive(true); drag.current = { x: e.clientX, y: e.clientY, f: frame }; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e) => {
    const g = drag.current;
    if (!g) return;
    const px = (e.clientX - g.x) + (e.pointerType === 'mouse' ? e.clientY - g.y : 0);
    setFrame(wrap(g.f + Math.round(px / Math.max(7, box.current.clientWidth / N))));
  };
  const up = () => { drag.current = null; };
  const key = (e) => {
    const n = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (n) { e.preventDefault(); clearInterval(timer.current); setLive(true); setFrame((f) => wrap(f + n)); }
  };
  const front = frame < N / 4 || frame > (3 * N) / 4;

  return (
    <figure className={s.figure}>
      <div ref={box} className={s.stage} role="slider" tabIndex={0} aria-label="Roll the board" aria-valuemin={0} aria-valuemax={359} aria-valuenow={Math.round(frame * 7.5)} aria-valuetext={`${front ? 'Front' : 'Back'}, ${Math.round(frame * 7.5)} degrees`}
        onPointerEnter={() => setLive(true)} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
        <canvas ref={canvas} width={W} height={H} className={d.spin} />
      </div>
      <div className={s.toolbar}>
        <div className={s.segments} role="group" aria-label="Side of the board">
          <button type="button" aria-pressed={front} onClick={() => flipTo(TOP)}>Front</button>
          <button type="button" aria-pressed={!front} onClick={() => flipTo(BACK)}>Back</button>
        </div>
      </div>
      <figcaption>Drag to roll the board over. Rendered from the final Altium layout, in black solder mask.</figcaption>
    </figure>
  );
}
