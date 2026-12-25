import { useState } from 'react';
import s from '../../styles/Tbdr.module.css';
import d from '../../styles/Dash.module.css';
import POS from '../../lib/dash/parts.json';

// Diagram boxes on an 840 x 400 grid. refs are designators on the real board; sheet is the schematic to open.
const B = {
  car: { x: 10, y: 150, w: 130, h: 76, t: 'Car harness', u: '16-pin connector', refs: ['J5'], sheet: 'Ports', x1: 'One connector brings in 24 V, three CAN buses and a serial link from the safety board, and passes 24 V through for the steering wheel.' },
  pwr: { x: 200, y: 10, w: 170, h: 58, t: 'Power', u: '24 V to 5 V and 3.3 V', refs: ['U16', 'L1', 'U4', 'L2', 'C16'], sheet: 'Power', x1: 'Two buck converters run straight from the car’s 24 V. An AP64502Q makes 5 V for the compute module, and an LMR23630 makes 3.3 V for almost everything else.' },
  can: { x: 200, y: 92, w: 170, h: 58, t: 'CAN controllers', u: '3 × MCP2518FD', refs: ['U9', 'U11', 'U13', 'IC1', 'IC3', 'L3', 'L5'], sheet: 'CAN', x1: 'The compute module has no CAN of its own, so three controllers hang off its SPI bus, each with its own chip select and interrupt.' },
  iso: { x: 200, y: 174, w: 170, h: 58, t: 'Isolated CAN', u: 'ISOW1044', refs: ['U12', 'L6'], sheet: 'CAN', x1: 'The third bus crosses an isolation barrier before it reaches its controller. The transceiver makes its own isolated 5 V, and its ground never touches the board’s.' },
  ser: { x: 200, y: 256, w: 170, h: 58, t: 'RS-232', u: 'to the safety board', refs: ['U20'], sheet: 'Receiver', x1: 'A direct serial link between the compute module and the car’s safety board, at RS-232 levels.' },
  cm5: { x: 450, y: 92, w: 160, h: 222, t: 'Compute Module 5', u: 'runs the display', refs: ['U3', 'J6'], sheet: 'Pi_CM5_Interface', x1: 'A Raspberry Pi CM5 on two 100-pin connectors. It listens to all three buses and drives the driver’s screen. A coin cell keeps its clock running when the car is off.' },
  mcu: { x: 450, y: 338, w: 160, h: 58, t: 'STM32G484', u: 'reads the controls', refs: ['U1', 'J4', 'IC2'], sheet: 'Microcontroller', x1: 'The microcontroller handles the switches, the fault lights, the steering wheel link and a 24 V monitor. It has its own transceiver on the first CAN bus.' },
  scr: { x: 690, y: 92, w: 140, h: 58, t: 'Display', u: 'MIPI and backlight', refs: ['J2', 'U19', 'L7'], sheet: 'Display_Interface', x1: 'A 20-pin ribbon carries two MIPI data lanes. Beside it, an AL8860 drives the backlight from 24 V through the largest inductor on the board.' },
  rad: { x: 690, y: 174, w: 140, h: 58, t: 'Wi-Fi HaLow', u: 'live telemetry', refs: ['U18'], sheet: 'Wifi_HaLow', x1: 'The live telemetry link. A sub-gigahertz Wi-Fi radio in an M.2 slot sends data off the car while it is driving.' },
  usb: { x: 690, y: 256, w: 140, h: 58, t: 'USB-C', u: 'flash and debug', refs: ['J3', 'S6', 'SW2'], sheet: 'Ports', x1: 'For loading the compute module. A DIP switch puts it into USB boot mode, and there is a power button beside it.' },
  drv: { x: 690, y: 338, w: 140, h: 58, t: 'Driver controls', u: '5 switches, 3 lights', refs: ['S1', 'S2', 'S3', 'S4', 'S5', 'D14', 'D15', 'D16'], sheet: 'Switches_and_LEDs', x1: 'Five toggle switches along the left edge, and three fault lights on the right: insulation monitor, battery and brake plausibility.' },
  swb: { x: 200, y: 338, w: 170, h: 58, t: 'Steering wheel', u: 'isoSPI', refs: ['U15', 'T1', 'J1'], sheet: 'isoSPI', x1: 'An LTC6820 turns SPI into a transformer-coupled pair, so the link to the steering wheel board survives a noisy car.' },
};
const WIRES = [
  ['car', 'pwr', 'M75 150V39H200'], ['car', 'can', 'M140 170H170V121H200'], ['car', 'iso', 'M140 203H200'], ['car', 'ser', 'M140 216H170V285H200'],
  ['can', 'cm5', 'M370 121H450', 'SPI'], ['iso', 'can', 'M285 174V150'], ['ser', 'cm5', 'M370 285H450', 'UART'],
  ['cm5', 'scr', 'M610 121H690', 'MIPI'], ['cm5', 'rad', 'M610 203H690', 'USB'], ['cm5', 'usb', 'M610 285H690', 'USB'],
  ['swb', 'mcu', 'M370 367H450', 'SPI'], ['mcu', 'drv', 'M610 367H690', 'GPIO'], ['car', 'mcu', 'M75 226V326H480V338', 'CAN 1'],
];
const LABEL = { 'M75 226V326H480V338': [110, 320] };
const X0 = 13.68, Y0 = 68.155, BW = 269.64, BH = 73.7, PAD = 1.2;

function Side({ side, refs }) {
  const here = refs.filter((r) => POS[r][0] === side);
  return (
    <div className={d.side}>
      <span>{side === 'T' ? 'Front' : 'Back'}</span>
      <div className={d.board}>
        <img className={d.photo} src={`/images/dash/${side === 'T' ? 'front' : 'back'}.webp`} width={2178} height={595} alt={side === 'T' ? 'Front of the black dashboard board' : 'Back of the black dashboard board'} />
        <svg viewBox={`0 0 ${BW} ${BH}`} aria-hidden="true">
          {here.map((r) => {
            const [, x, y, w, h] = POS[r];
            const px = side === 'T' ? x - X0 : BW - (x - X0) - w;
            return <rect key={r} x={px - PAD} y={y - Y0 - PAD} width={w + PAD * 2} height={h + PAD * 2} rx="1.5" />;
          })}
        </svg>
      </div>
    </div>
  );
}

export default function BoardMap({ onSheet }) {
  const [pick, setPick] = useState('cm5');
  const b = B[pick];
  return (
    <figure className={s.figure}>
      <div className={s.scroll}>
        <svg viewBox="0 0 840 406" className={s.diagram} role="group" aria-label="Block diagram of the dashboard board">
          {WIRES.map(([p, q, path, label]) => {
            const on = p === pick || q === pick;
            const m = path.match(/^M(\d+) (\d+)H(\d+)$/);
            const [lx, ly] = LABEL[path] || (m ? [(+m[1] + +m[3]) / 2, +m[2] - 7] : [0, 0]);
            return (
              <g key={path}>
                <path d={path} className={on ? d.wireOn : s.wire} />
                {label && <text x={lx} y={ly} textAnchor="middle" className={s.blockSub}>{label}</text>}
              </g>
            );
          })}
          {Object.entries(B).map(([k, v]) => (
            <g key={k} className={`${s.block} ${d.block} ${pick === k ? s.lit : ''}`} role="button" tabIndex={0} aria-pressed={pick === k} aria-label={v.t}
              onClick={() => setPick(k)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPick(k); } }}>
              <rect x={v.x} y={v.y} width={v.w} height={v.h} rx="4" />
              <text x={v.x + v.w / 2} y={v.y + v.h / 2 - 3} textAnchor="middle" className={s.blockName}>{v.t}</text>
              <text x={v.x + v.w / 2} y={v.y + v.h / 2 + 15} textAnchor="middle" className={s.blockSub}>{v.u}</text>
            </g>
          ))}
        </svg>
      </div>
      <div className={d.detail} aria-live="polite">
        <p><strong>{b.t}.</strong> {b.x1}</p>
        <button type="button" onClick={() => onSheet(b.sheet)}>See its schematic</button>
      </div>
      <Side side="T" refs={b.refs} />
      <Side side="B" refs={b.refs} />
    </figure>
  );
}
