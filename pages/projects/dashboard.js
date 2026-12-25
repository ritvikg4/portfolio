import { useState } from 'react';
import Head from 'next/head';
import Layout from '../../components/regularLayout';
import SpinViewer from '../../components/dash/SpinViewer';
import BoardMap from '../../components/dash/BoardMap';
import TelemetryPath from '../../components/dash/TelemetryPath';
import Cockpit from '../../components/dash/Cockpit';
import { PairExplorer, Stackup } from '../../components/dash/Impedance';
import LayerViewer from '../../components/dash/LayerViewer';
import SheetViewer from '../../components/dash/SheetViewer';
import utilStyles from '../../styles/utils.module.css';
import s from '../../styles/Tbdr.module.css';
import d from '../../styles/Dash.module.css';

const COPPER = {
  F: 'Top copper. The compute module, two of the CAN channels and the display connector are routed here, with ground filling the gaps.',
  In1: 'Layer 2 is one unbroken sheet of ground, directly under the fast signals on top.',
  In2: 'Layer 3 carries power. It is split into areas for the different supplies.',
  B: 'Bottom copper, seen through the board. The microcontroller, isolated CAN and 5 V supply sit on this side.',
};

export default function Dashboard() {
  const [sheet, setSheet] = useState('TopLevel');
  const openSheet = (k) => {
    setSheet(k);
    document.getElementById('schematics').scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  return (
    <Layout>
      <Head>
        <title>Formula SAE Dashboard | Ritvik</title>
        <meta name="description" content="The 2027 driver dashboard circuit board for Illini Electric Motorsports: a Raspberry Pi compute module, an STM32, three CAN buses and live Wi-Fi HaLow telemetry on four layers." />
      </Head>
      <h1 className={utilStyles.headingXl}>Formula SAE Dashboard</h1>
      <p className={utilStyles.lightText}>The 2027 driver dashboard PCB for Illini Electric Motorsports</p>

      <article className={s.page}>
        <SpinViewer />
        <p>
          Illini Electric Motorsports is the University of Illinois Formula SAE team. I lead dash circuits, and this is the driver’s dashboard for our 2027 electric car. It runs the driver’s screen, reads the switches, and streams live telemetry off the car over Wi-Fi HaLow.
        </p>
        <dl className={s.stats}>
          <div><dt>Board size</dt><dd>270 × 74 mm</dd></div>
          <div><dt>Copper layers</dt><dd>4</dd></div>
          <div><dt>Parts, on both sides</dt><dd>219</dd></div>
          <div><dt>Schematic sheets</dt><dd>11</dd></div>
        </dl>

        <h2 className={utilStyles.headingLg}>Two computers, one board</h2>
        <p>
          A Raspberry Pi compute module listens to the car and draws the driver’s display. A small STM32 microcontroller looks after the switches, fault lights and steering wheel link, so none of those depend on Linux. Pick a block to find it on the board.
        </p>
        <BoardMap onSheet={openSheet} />

        <h2 className={utilStyles.headingLg}>Live telemetry over Wi-Fi HaLow</h2>
        <p>
          The team can watch the car’s data while it is still on track. HaLow is a kind of Wi-Fi that runs below 1 GHz, where signals carry much farther than they do on an ordinary network. It gives up top speed for that range, which is a good trade for sensor readings.
        </p>
        <TelemetryPath />
        <p>
          The radio is a module in its own M.2 slot on the front of the board, so it can be swapped without touching anything else.
        </p>

        <h2 className={utilStyles.headingLg}>Where it lives</h2>
        <p>
          The board sits in an enclosure bolted behind the dash panel, directly behind the display. From the enclosure to the front of the screen, the whole stack is about 65 mm deep, tucked under a square frame tube and above the steering column.
        </p>
        <Cockpit />

        <h2 className={utilStyles.headingLg}>Shaped by the car</h2>
        <p>
          Nothing about this outline is a rectangle. The toggle switches sit at an angle along the left edge, the middle is cut away underneath, and four large holes go right through. Everything else had to fit in what was left, on both sides.
        </p>
        <LayerViewer notes={COPPER} />

        <h2 className={utilStyles.headingLg}>Impedance-matched pairs</h2>
        <p>
          CAN, USB and the display all send each signal down two traces at once, one the mirror image of the other. If the impedance of that pair doesn’t match what it plugs into, part of the signal bounces back. The layer stackup fixes the distance to the copper plane underneath, so trace width and spacing do the rest.
        </p>
        <Stackup />
        <PairExplorer />

        <h2 className={utilStyles.headingLg}>Read the schematics</h2>
        <p>
          The design is split into one sheet per job, joined by a top-level sheet. Zoom in and drag to look around.
        </p>
        <SheetViewer sheet={sheet} setSheet={setSheet} />

        <h2 className={utilStyles.headingLg}>Silkscreen details</h2>
        <p>
          Some silkscreen details for fun: Memorial Stadium, and a row of Minecraft pixel hearts.
        </p>
        <figure className={s.figure}>
          <img className={d.art} src="/images/dash/stadium.webp" width={970} height={975} alt="Close-up of the back of the board: Memorial Stadium in white silkscreen, a coin cell holder, a DIP switch and a row of ten Minecraft pixel hearts." />
        </figure>

        <h2 className={utilStyles.headingLg}>Thanks</h2>
        <p>
          Thanks to Sanay Nesargi, Bryan Zhang and Satvik Reddy, who helped throughout the process, including component trades, schematics and layout.
        </p>
      </article>
    </Layout>
  );
}
