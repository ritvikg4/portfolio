import { useEffect, useRef, useState } from 'react';
import s from '../../styles/Tbdr.module.css';
import d from '../../styles/Dash.module.css';

export const SHEETS = [
  ['TopLevel', 'Top level'], ['Power', 'Power'], ['Pi_CM5_Interface', 'Compute module'], ['Microcontroller', 'Microcontroller'], ['CAN', 'CAN'],
  ['isoSPI', 'isoSPI'], ['Display_Interface', 'Display'], ['Wifi_HaLow', 'Wi-Fi HaLow'], ['Ports', 'Ports'], ['Receiver', 'RS-232'], ['Switches_and_LEDs', 'Switches and LEDs'],
];

export default function SheetViewer({ sheet, setSheet }) {
  const [zoom, setZoom] = useState(1);
  const view = useRef(null), drag = useRef(null);
  const name = SHEETS.find(([k]) => k === sheet)[1];

  useEffect(() => { setZoom(1); if (view.current) view.current.scrollTo(0, 0); }, [sheet]);

  const zoomTo = (z) => {
    const v = view.current, k = z / zoom;
    const cx = (v.scrollLeft + v.clientWidth / 2) * k - v.clientWidth / 2, cy = (v.scrollTop + v.clientHeight / 2) * k - v.clientHeight / 2;
    setZoom(z);
    requestAnimationFrame(() => v.scrollTo(cx, cy));
  };
  // Touch scrolls the pane natively; this adds dragging for a mouse.
  const down = (e) => { if (e.pointerType === 'mouse') { e.preventDefault(); const v = view.current; drag.current = { x: e.clientX, y: e.clientY, l: v.scrollLeft, t: v.scrollTop }; v.setPointerCapture(e.pointerId); } };
  const move = (e) => { const g = drag.current; if (g) view.current.scrollTo(g.l - (e.clientX - g.x), g.t - (e.clientY - g.y)); };
  const up = () => { drag.current = null; };

  return (
    <figure className={s.figure} id="schematics">
      <div className={s.toolbar}>
        <div className={s.segments} role="group" aria-label="Schematic sheet">
          {SHEETS.map(([k, n]) => <button key={k} type="button" aria-pressed={sheet === k} onClick={() => setSheet(k)}>{n}</button>)}
        </div>
      </div>
      <div ref={view} className={d.sheet} tabIndex={0} role="region" aria-label={`${name} schematic`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <img className={d.sheetImage} src={`/images/dash/sch/${sheet}.svg`} alt={`${name} schematic sheet`} style={{ width: `${zoom * 100}%` }} draggable={false} />
      </div>
      <div className={d.zoom}>
        <button type="button" disabled={zoom <= 1} onClick={() => zoomTo(Math.max(1, zoom / 1.5))}>Zoom out</button>
        <button type="button" disabled={zoom >= 7} onClick={() => zoomTo(zoom * 1.5)}>Zoom in</button>
        <button type="button" disabled={zoom === 1} onClick={() => zoomTo(1)}>Fit</button>
        <a href={`/images/dash/sch/${sheet}.svg`} target="_blank" rel="noopener">Open full size</a>
      </div>
    </figure>
  );
}
