import Head from 'next/head';
import Layout from '../../components/regularLayout';
import TileRenderer from '../../components/tbdr/TileRenderer';
import BlockDiagram from '../../components/tbdr/BlockDiagram';
import BusTrace from '../../components/tbdr/BusTrace';
import FramePipeline from '../../components/tbdr/FramePipeline';
import Floorplan from '../../components/tbdr/Floorplan';
import utilStyles from '../../styles/utils.module.css';
import s from '../../styles/Tbdr.module.css';

export default function TBDR() {
  return (
    <Layout>
      <Head>
        <title>Tile Based Deferred Renderer | Ritvik</title>
        <meta name="description" content="A tile-based deferred renderer built from scratch in SystemVerilog, running textured 3D scenes at 720p on a small FPGA." />
      </Head>
      <h1 className={utilStyles.headingXl}>Tile Based Deferred Renderer</h1>
      <p className={utilStyles.lightText}>A GPU built from scratch on a Spartan-7 FPGA — ECE 385 final project at UIUC</p>

      <a className={`${utilStyles.featuredBook} ${s.report}`} href="/tbdr-report.pdf" target="_blank" rel="noopener">
        <img className={`${utilStyles.featuredCover} ${s.reportCover}`} src="/images/tbdr/report-cover.png" width={180} height={233} alt="First page of the report" />
        <span className={utilStyles.featuredInfo}>
          <span className={utilStyles.featuredTitle}>Final Report</span>
          <span className={utilStyles.featuredAuthor}>Richard Dong and Ritvik Gupta</span>
          <span className={utilStyles.featuredNote}>The full design, from the memory arbiter to the graphics driver.</span>
          <span className={s.reportOpen}>Read the report (PDF, 40 pages)</span>
        </span>
      </a>

      <article className={s.page}>
        <p>
          With my partner Richard Dong, I built a GPU in SystemVerilog that draws textured 3D scenes at 720p. It is a tile-based deferred renderer, the same kind of architecture phones use.
        </p>

        <figure className={s.figure}>
          <img className={s.image} src="/images/tbdr/sponza-on-board.jpg" width={767} height={424} alt="The Sponza atrium with coloured drapes, photographed from a monitor driven by the FPGA. A HUD in the corner reads 18.4 frames per second." />
          <figcaption>The Sponza demo scene on the real board, photographed off the monitor. The HUD is drawn by our own driver.</figcaption>
          <dl className={s.stats}>
            <div><dt>Resolution over HDMI</dt><dd>1280×720</dd></div>
            <div><dt>Triangles in this frame</dt><dd>52,796</dd></div>
            <div><dt>Frame rate in this view</dt><dd>18.4 fps</dd></div>
            <div><dt>Slices left on the chip</dt><dd>1</dd></div>
          </dl>
        </figure>

        <p>
          A Spartan-7 has about 340 KB of block RAM. One 720p frame needs 1.8 MB. So the picture has to live in external DDR3, and everything about the design follows from using that memory as little as possible.
        </p>

        <h2 className={utilStyles.headingLg}>Draw the screen one small tile at a time</h2>
        <p>
          The GPU first sorts every triangle into 64×16 pixel tiles. Then it takes each tile in turn, works out which triangle is in front at every pixel using on-chip memory, and only then computes colour. Hidden surfaces never get shaded, and each finished pixel is written to DDR3 once.
        </p>
        <p>
          Below is a JavaScript port of that pipeline, running live in your browser with the same tile size, depth precision and dithering.
        </p>
        <TileRenderer />

        <h2 className={utilStyles.headingLg}>Follow a frame through the chip</h2>
        <p>
          Three unrelated clocks run the design, and pixels cross between them twice on their way to the monitor. Every crossing goes through a small library of synchronisers and FIFOs we wrote and tested first.
        </p>
        <BlockDiagram />

        <h2 className={utilStyles.headingLg}>Stop the memory bus from changing its mind</h2>
        <p>
          DDR3 loses several cycles each time it switches between reading and writing. Four units share ours, so we skipped the vendor’s AXI bridge and wrote an arbiter that lets one of them run in one direction for a long batch. The display can cut in whenever it is about to run dry.
        </p>
        <BusTrace />
        <p>
          On the board, it sustained 1,269.9 MB/s of reads, 95.2% of the theoretical peak, with no dropped display lines in any test.
        </p>

        <h2 className={utilStyles.headingLg}>Hide one frame behind another</h2>
        <p>
          Geometry and tiles use separate hardware, so the next frame’s geometry can run while the current frame’s tiles are drawn. Three framebuffers keep the renderer from waiting on the monitor.
        </p>
        <FramePipeline />
        <p>
          We were aiming for 30 fps. Sponza lands at 18.4 in the view above, and the tile pass is what limits it: 14.5 ms of its 53.1 ms is spent waiting on textures.
        </p>

        <h2 className={utilStyles.headingLg}>Of course we had to try Doom</h2>
        <p>
          Doom’s maps have no triangles, and our GPU has no transparency. So a converter rebuilds the level: floors are carved out of the map’s BSP tree, sector lighting is baked into the textures, and every monster is cut into opaque rectangles.
        </p>
        <figure className={s.figure}>
          <img className={s.image} src="/images/tbdr/doom.png" width={1280} height={720} alt="A first-person Doom scene: two red serpent-like monsters, a soldier and a horned creature in a grey tech room, with a shotgun and the status bar." />
          <figcaption>
            Level E1M7 as 44,829 triangles. This frame is simulated, not a photo: our bit-accurate reference model did the rendering, and our display RTL scanned it out in Verilator. Art and map from <a href="https://freedoom.github.io/">Freedoom</a>, © Contributors to the Freedoom project.
          </figcaption>
        </figure>

        <h2 className={utilStyles.headingLg}>Fill the whole chip</h2>
        <p>
          The final build uses 8,149 of 8,150 slices and every DSP block, and still meets timing at 100 MHz.
        </p>
        <Floorplan />

        <h2 className={utilStyles.headingLg}>Prove it before the board sees it</h2>
        <div className={s.pair}>
          <div>
            <p>
              Every module has a written contract: what it may assume, and what it guarantees. Each guarantee is tied to a test or a SystemVerilog assertion, and simulations run on Verilator with randomised traffic at the real clock ratios.
            </p>
            <p>
              A Python reference model defines the exact result of every calculation, so the hardware can be checked bit for bit. After all that, the full design worked on the board the first time we loaded it.
            </p>
          </div>
          <figure className={s.figure}>
            <img className={s.image} src="/images/tbdr/test-pattern.png" width={640} height={360} alt="Test pattern with colour bars, gradients, a checkerboard, noise and thin red diagonals." />
            <figcaption>The display path’s 720p test image, as it came out of the simulated video port. A torn frame would break the red diagonals.</figcaption>
          </figure>
        </div>

        <h2 className={utilStyles.headingLg}>Who did what</h2>
        <p>
          Richard and I designed the architecture and wrote it down as a specification that every module had to satisfy. We used Claude heavily to turn that spec into RTL, and it wrote the firmware and testbenches. We hand-wrote the framebuffer writer, much of the render unit’s sequencing and memory multiplexing, and parts of the geometry pass, including its vertex cache.
        </p>
      </article>
    </Layout>
  );
}
