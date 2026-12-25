import { useState } from 'react';
import s from '../../styles/Tbdr.module.css';
import d from '../../styles/Dash.module.css';

const LAYERS = [['F', 'Top'], ['In1', 'Layer 2'], ['In2', 'Layer 3'], ['B', 'Bottom']];

export default function LayerViewer({ notes }) {
  const [pick, setPick] = useState('F');
  return (
    <figure className={s.figure}>
      <div className={s.toolbar}>
        <div className={s.segments} role="group" aria-label="Copper layer">
          {LAYERS.map(([k, n]) => <button key={k} type="button" aria-pressed={pick === k} onClick={() => setPick(k)}>{n}</button>)}
        </div>
      </div>
      <div className={d.layers} role="img" aria-label={`${LAYERS.find(([k]) => k === pick)[1]} copper`}>
        {LAYERS.map(([k]) => <img key={k} className={d.layer} src={`/images/dash/layer-${k}.webp`} alt="" style={{ opacity: pick === k ? 1 : 0 }} />)}
      </div>
      <figcaption aria-live="polite">{notes[pick]}</figcaption>
    </figure>
  );
}
