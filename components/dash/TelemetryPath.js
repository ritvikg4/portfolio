import s from '../../styles/Tbdr.module.css';
import d from '../../styles/Dash.module.css';

const BOX = [
  [10, 150, 'Car', 'three CAN buses'],
  [215, 170, 'Compute Module 5', 'gathers the data'],
  [440, 150, 'HaLow radio', 'on the dashboard'],
  [690, 140, 'Team', 'live data off the car'],
];

export default function TelemetryPath() {
  return (
    <figure className={s.figure}>
      <div className={s.scroll}>
        <svg viewBox="0 0 840 90" className={s.diagram} role="img" aria-label="Telemetry path: the car's CAN buses, to the compute module, to the HaLow radio, then wirelessly to the team.">
          <path d="M160 45H215M385 45H440" className={s.wire} />
          {[0, 1, 2, 3].map((i) => <path key={i} d={`M${608 + i * 18} ${36 - i * 4}Q${616 + i * 20} 45 ${608 + i * 18} ${54 + i * 4}`} className={d.wave} style={{ animationDelay: `${i * .2}s` }} />)}
          {BOX.map(([x, w, t, u], i) => (
            <g key={t} className={`${s.block} ${d.block} ${d.still} ${i === 2 ? s.lit : ''}`}>
              <rect x={x} y={16} width={w} height={58} rx="4" />
              <text x={x + w / 2} y={42} textAnchor="middle" className={s.blockName}>{t}</text>
              <text x={x + w / 2} y={60} textAnchor="middle" className={s.blockSub}>{u}</text>
            </g>
          ))}
        </svg>
      </div>
    </figure>
  );
}
