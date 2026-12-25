import * as THREE from 'three';
import OUT from '../../lib/dash/outline.json';

// Millimetres. x: driver's right, y: up, z: toward the driver. Origin: centre of the board.
// Depths and heights are measured from the team's CAD section; the car around it is simplified.
const TILT = -7 * Math.PI / 180, CUT = 22;
export const PARTS = {
  body: { t: 'Dash panel', far: 0, at: [150, 70, 22], cut: [22, 84, 21] },
  display: { t: 'Display', far: 110, at: [-60, 76, 32], cut: [22, 50, 32] },
  board: { t: 'Dashboard PCB', far: -105, at: [-60, 36, 0], cut: [22, -22, -.8] },
  box: { t: 'Enclosure', far: -235, at: [-100, 43, -10], cut: [22, 15, -17] },
  estop: { t: 'Emergency stop', far: 40, at: [160, 12, 46], cut: [160, 0, 46] },
  bolts: { t: 'Mounting bolts', far: 175, at: [-48, -55, 40], cut: [48, -55, 43] },
};
// yaw, pitch, view height (mm), target
const VIEW = {
  car: { yaw: .42, pitch: .4, h: 455, t: [0, -66, 0] },
  cut: { yaw: -Math.PI / 2 + .1, pitch: .05, h: 235, t: [22, 8, 12] },
  apart: { yaw: -.98, pitch: .32, h: 385, t: [0, 0, -45] },
};

export function createCockpit(canvas, onFrame) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.localClippingEnabled = true;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(22, 1, 50, 6000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xa8a39a, .72));
  const sun = new THREE.DirectionalLight(0xffffff, .5);
  scene.add(sun, sun.target);

  const clip = new THREE.Plane(new THREE.Vector3(1, 0, 0), 600);
  const fades = { body: [], wheel: [] };
  const mat = (color, fade) => {
    const m = [
      new THREE.MeshLambertMaterial({ color, clippingPlanes: [clip], polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
      // Unlit back faces read as a solid cut surface where the section plane opens a part.
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), .18), side: THREE.BackSide, clippingPlanes: [clip], polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }),
      new THREE.LineBasicMaterial({ color: 0x1c1b19, transparent: true, opacity: .55, clippingPlanes: [clip] }),
    ];
    if (fade) m.forEach((x, i) => { fades[fade].push({ m: x, o: x.opacity, line: i === 2 && fade === 'body' }); });
    return m;
  };
  const M = {
    skin: mat(0xe4e0d9, 'body'), tube: mat(0xc3beb5, 'body'), dome: mat(0xf1efeb, 'body'),
    metal: mat(0xb4b8bc), dark: mat(0x2b2a28), glass: mat(0x0c0c0d), box: mat(0x9aa7b4), post: mat(0xc6ccd2),
    red: mat(0xc3271f), brass: mat(0xd0a550), cm5: mat(0x1f5b39), chip: mat(0xd9dadb), black: mat(0x1b1a18), white: mat(0xeceae6),
    wheel: mat(0x2b2a28, 'wheel'), carbon: mat(0xffffff, 'wheel'), arm: mat(0xb4b8bc, 'wheel'), grip: mat(0x45413c, 'wheel'), column: mat(0xb4b8bc, 'wheel'),
  };
  const put = (parent, geo, m, pos, rot, edge = 25) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, m[1]), new THREE.Mesh(geo, m[0]));
    if (edge) g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, edge), m[2]));
    if (pos) g.position.set(...pos);
    if (rot) g.rotation.set(...rot);
    parent.add(g);
    return g;
  };
  const box = (p, m, w, h, d, x, y, z, rot) => put(p, new THREE.BoxGeometry(w, h, d), m, [x, y, z], rot);
  const cyl = (p, m, r, d, x, y, z, n = 32, r2 = r) => put(p, new THREE.CylinderGeometry(r2, r, d, n), m, [x, y, z], [Math.PI / 2, 0, 0]);
  const shape = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const hole = (pts) => new THREE.Path(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const circle = (x, y, r) => new THREE.Path().absarc(x, y, r, 0, Math.PI * 2, true);
  const plate = (p, m, s, z, d) => put(p, new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 20 }), m, [0, 0, z]);

  const stack = new THREE.Group();
  stack.rotation.x = TILT;
  scene.add(stack);
  const G = {};
  Object.keys(PARTS).forEach((k) => { G[k] = new THREE.Group(); stack.add(G[k]); });
  const wheel = new THREE.Group(), car = new THREE.Group();
  scene.add(wheel, car);

  // Board: the real outline, with the front and back renders laid over it.
  const bs = shape(OUT.outline);
  bs.holes = OUT.holes.map(hole);
  plate(G.board, M.black, bs, -1.6, 1.6);
  const loader = new THREE.TextureLoader();
  const face = (url, z, back) => {
    const g = new THREE.ShapeGeometry(bs), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const u = (p.getX(i) + 134.82) / 269.64;
      uv.setXY(i, back ? 1 - u : u, (p.getY(i) + 36.85) / 73.7);
    }
    const tex = loader.load(url, () => draw());
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, side: back ? THREE.BackSide : THREE.FrontSide, clippingPlanes: [clip] }));
    mesh.position.z = z;
    G.board.add(mesh);
  };
  face('/images/dash/front.webp', .15, false);
  face('/images/dash/back.webp', -1.75, true);
  box(G.board, M.cm5, 55, 40, 1.3, 38.8, 4.7, 5);
  box(G.board, M.chip, 14, 14, 2.4, 45, -1, 6.8);
  box(G.board, M.black, 10, 13, 1.6, 47, 16, 6.4);
  box(G.board, M.black, 36, 11, 9, -87.3, -28.1, -6.1);
  box(G.board, M.black, 22, 26, 10, 98.4, -22.5, -6.6);
  box(G.board, M.white, 21, 15, 4, 46.1, 4.1, -3.6);
  box(G.board, M.chip, 9, 8, 3.2, 77, -31.5, 1.7);
  box(G.board, M.white, 11, 9, 6, 118.9, -31, 3);
  [[-79.2, 16.8, .5], [-102.1, 15.3, -.6], [-112.4, 1.2, -.6], [-122.8, -12.9, -.6], [-118.1, -29.4, -.6]].forEach(([x, y, r]) => {
    box(G.board, M.metal, 13, 7, 9, x, y, 4.6, [0, 0, r]);
  });

  // Enclosure: open toward the driver, with a deeper block along the bottom for the bolts.
  box(G.box, M.box, 292, 86, 12, 0, 0, -17);
  box(G.box, M.box, 292, 5, 25, 0, 40.5, 1.5);
  box(G.box, M.box, 292, 5, 25, 0, -40.5, 1.5);
  box(G.box, M.box, 5, 76, 25, -143.5, 0, 1.5);
  box(G.box, M.box, 5, 76, 25, 143.5, 0, 1.5);
  box(G.box, M.box, 292, 25, 37, 0, -55.6, -4.5);
  [[-21.5, 20.1], [-79.2, 31.3], [63.3, 28.9], [-91.8, -16.2], [123.7, -12.9]].forEach(([x, y]) => cyl(G.box, M.post, 5, 9.2, x, y, -6.3));

  // Display and its bezel.
  const bez = [[-93, 76], [-66, 76], [-54, 65], [-30, 65], [-20, 76], [20, 76], [30, 65], [54, 65], [66, 76], [93, 76], [93, -47], [66, -47], [56, -40], [30, -40], [20, -47], [-20, -47], [-30, -40], [-56, -40], [-66, -47], [-93, -47]];
  plate(G.display, M.dark, shape(bez), 25, 11);
  const fr = shape(bez);
  fr.holes = [hole([[-85, 60], [85, 60], [85, -34], [-85, -34]]), ...[[-80, 69], [-14, 70], [14, 70], [80, 69], [-80, -41], [-14, -42], [14, -42], [80, -41]].map(([x, y]) => circle(x, y, 2))];
  plate(G.display, M.metal, fr, 36, 4);
  box(G.display, M.glass, 170, 94, 7, 0, 13, 33.6);

  cyl(G.estop, M.metal, 13, 24, 160, -2, 12);
  cyl(G.estop, M.black, 17, 3, 160, -2, 25.5);
  cyl(G.estop, M.red, 19, 14, 160, -2, 38, 40, 17.5);

  // Bolts tie the enclosure, panel, and steering support together.
  [-48, 48].forEach((x) => {
    cyl(G.bolts, M.brass, 4, 44, x, -55, 20);
    cyl(G.bolts, M.brass, 8.5, 5.5, x, -55, 40, 6);
    cyl(G.bolts, M.brass, 8, 6, x, -55, 18, 6);
  });

  // Dash panel, opened at the bottom for the driver's legs and the steering column.
  const ps = shape([[-160, 88], [160, 88], [250, -30], [292, -190], [236, -190]]);
  ps.bezierCurveTo(222, -110, 180, -72, 120, -70);
  ps.lineTo(-120, -70);
  ps.bezierCurveTo(-180, -72, -222, -110, -236, -190);
  ps.lineTo(-292, -190);
  ps.lineTo(-250, -30);
  ps.holes = [circle(160, -2, 13.5)];
  plate(G.body, M.skin, ps, 19, 3);

  // Bodywork running forward from the panel.
  const c = Math.cos(TILT), sn = Math.sin(TILT), P = (x, y) => [x, y * c - 19 * sn, y * sn + 19 * c];
  const back = [P(-292, -190), P(-250, -30), P(-160, 88), P(160, 88), P(250, -30), P(292, -190)];
  const top = [[-292, -190, -60], [-250, -32, -60], [-160, 88, -56], [160, 88, -56], [250, -32, -60], [292, -190, -60]];
  const nose = [[-270, -215, -250], [-225, -118, -250], [-140, -22, -250], [140, -22, -250], [225, -118, -250], [270, -215, -250]];
  const rings = [back, top, nose], v = [], ix = [];
  rings.forEach((r) => r.forEach((q) => v.push(...q)));
  for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) { const a = r * 6 + i; ix.push(a, a + 1, a + 6, a + 1, a + 7, a + 6); }
  const cowl = new THREE.BufferGeometry();
  cowl.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  cowl.setIndex(ix);
  const flat = cowl.toNonIndexed();
  flat.computeVertexNormals();
  put(car, flat, M.skin, null, null, 8);
  // Square frame tube and antenna dome.
  const ts = shape([[-21, -21], [21, -21], [21, 21], [-21, 21]]);
  ts.holes = [hole([[-17, -17], [17, -17], [17, 17], [-17, 17]])];
  put(car, new THREE.ExtrudeGeometry(ts, { depth: 296, bevelEnabled: false }), M.tube, [-148, 66, -30], [0, Math.PI / 2, 0]);
  const dome = new THREE.LatheGeometry([[0, 0], [32, 0], [32, 8], [28, 17], [20, 24], [0, 25]].map(([x, y]) => new THREE.Vector2(x, y)), 48);
  put(car, dome, M.dome, [0, 90, -20]);

  // Steering column, support, and wheel.
  put(wheel, new THREE.CylinderGeometry(15, 15, 215, 32), M.column, [0, -118, 25], [Math.PI / 2 - .1, 0, 0]);
  const arm = (s) => {
    const a = new THREE.Shape([[8 * s, -112], [22 * s, -112], [57 * s, -58], [57 * s, -46], [40 * s, -46], [38 * s, -56]].map(([x, y]) => new THREE.Vector2(x, y)));
    const g = plate(stack, M.column, a, 25, 11);
    return g;
  };
  const arms = [arm(1), arm(-1)];
  const wh = new THREE.Group();
  wh.position.set(0, -118, 138);
  wh.rotation.x = -.1;
  wheel.add(wh);
  // Twill weave for the carbon plate; one repeat is 12 mm.
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const cx = cv.getContext('2d');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    cx.fillStyle = (x + y) % 4 < 2 ? '#5a5650' : '#33312d';
    cx.fillRect(x * 8, y * 8, 8, 8);
  }
  const weave = new THREE.CanvasTexture(cv);
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  weave.repeat.set(1 / 12, 1 / 12);
  weave.colorSpace = THREE.SRGBColorSpace;
  weave.anisotropy = 8;
  M.carbon[0].map = weave;
  M.carbon[1].color.set(0x4a4742);
  const both = (pts) => [...pts, ...pts.slice().reverse().map(([x, y]) => [-x, y])];
  const rim = both([[-96, -76], [-112, -60], [-116, 0], [-114, 62], [-104, 77], [-92, 82], [-58, 82], [-38, 46]]);
  const pl = shape(rim);
  const oval = (x, y, a, b, r) => new THREE.Path().absellipse(x, y, a, b, 0, Math.PI * 2, true, r);
  pl.holes = [-1, 1].flatMap((s) => [oval(76 * s, 34, 24, 17, -.25 * s), oval(76 * s, -20, 24, 25, 0)]);
  plate(wh, M.carbon, pl, -3, 6);
  // Metal frame behind the notch, and the dark control bezel in front of it.
  plate(wh, M.arm, shape(both([[-94, 60], [-96, 80], [-90, 85], [-55, 85], [-34, 49], [-34, 40], [-60, 60]])), -14, 11);
  plate(wh, M.wheel, shape(both([[-26, 18], [-52, 18], [-52, 50], [-68, 62], [-106, 60], [-103, 74], [-92, 79], [-60, 79], [-39, 42]])), 3, 2);
  // Grips: a tube with a swelling palm and finger grooves on the inner side.
  [-1, 1].forEach((s) => {
    const curve = new THREE.CatmullRomCurve3([[104, 76], [117, 62], [123, 25], [122, -20], [114, -58], [94, -72]].map(([x, y]) => new THREE.Vector3(x * s, y, 1)));
    const N = 72, R = 24, g = new THREE.TubeGeometry(curve, N, 1, R), gp = g.attributes.position, q = new THREE.Vector3(), o = new THREE.Vector3();
    for (let a = 0; a <= N; a++) {
      const u = a / N;
      curve.getPointAt(u, o);
      const cap = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(2 * u - 1), 9)));
      const r = (14.5 + 2.5 * Math.sin(Math.PI * u)) * cap;
      for (let b = 0; b <= R; b++) {
        const n = a * (R + 1) + b;
        q.fromBufferAttribute(gp, n).sub(o);
        const inner = Math.max(0, -q.x * s);
        q.multiplyScalar(r * (1 - .36 * inner * (.5 - .5 * Math.cos(u * Math.PI * 8))));
        gp.setXYZ(n, o.x + q.x, o.y + q.y, o.z + q.z);
      }
    }
    g.computeVertexNormals();
    put(wh, g, M.grip, null, null, 0);
    // Thumb control, push button, and rotary knob.
    const thumb = new THREE.Group();
    thumb.position.set(60 * s, 43, 11);
    thumb.rotation.z = s * .95;
    wh.add(thumb);
    put(thumb, new THREE.CylinderGeometry(5.5, 5.5, 24, 24), M.wheel);
    put(thumb, new THREE.CylinderGeometry(4, 4, 5, 24), M.arm, [0, -14, 0]);
    put(thumb, new THREE.CylinderGeometry(7, 7, 11, 24), M.wheel, [0, -21, 0]);
    cyl(wh, M.arm, 9.5, 3, 84 * s, 70, 6.5);
    put(wh, new THREE.SphereGeometry(7.5, 24, 16), M.wheel, [84 * s, 70, 7], null, 0);
    cyl(wh, M.arm, 9, 3, 41 * s, 6, 6);
    cyl(wh, M.wheel, 8, 6, 41 * s, 6, 9);
    box(wh, M.arm, 4, 16, 8, 41 * s, 6, 13, [0, 0, -.12 * s]);
    [[98, 66], [70, 73], [46, 36], [46, -10], [62, 7], [14, -46]].forEach(([x, y]) => cyl(wh, M.arm, 2.4, 3, x * s, y, 5.5, 12));
  });
  cyl(wh, M.arm, 6.5, 7, 0, 28, 8);
  [[-17, 10], [17, 10], [0, -22]].forEach(([x, y]) => cyl(wh, M.arm, 4.5, 3, x, y, 4.5, 6));

  // Animated state, eased toward the chosen view.
  const S = { yaw: VIEW.car.yaw, pitch: VIEW.car.pitch, h: VIEW.car.h, tx: 0, ty: -10, tz: 0, far: 0, cut: 600, body: 1, wheel: 1 };
  let goal = { ...S }, raf = 0, W = 1, H = 1, dead = false, mode = 'car';
  const v3 = new THREE.Vector3();
  function draw() {
    if (dead) return;
    clip.constant = S.cut;
    Object.entries(PARTS).forEach(([k, p]) => { G[k].position.z = p.far * S.far; });
    arms.forEach((a) => { a.position.z = 25 + 122 * S.far; });
    [['body', S.body], ['wheel', S.wheel]].forEach(([k, a]) => fades[k].forEach(({ m, o, line }) => {
      // Faded bodywork keeps a faint outline so the parts still have a place.
      const see = a < .99 || o < 1;
      if (m.transparent !== see) { m.transparent = see; m.needsUpdate = true; }
      m.depthWrite = !line && a > .9;
      m.opacity = o * (line ? Math.max(.28, a) : a);
      m.visible = m.opacity > .02;
    }));
    const need = S.h * Math.max(1, (S.h === VIEW.cut.h ? 1.1 : 1.5) / (W / H));
    const dist = need / 2 / Math.tan(cam.fov * Math.PI / 360);
    const cp = Math.cos(S.pitch);
    cam.position.set(S.tx + dist * cp * Math.sin(S.yaw), S.ty + dist * Math.sin(S.pitch), S.tz + dist * cp * Math.cos(S.yaw));
    cam.near = Math.max(20, dist - 700);
    cam.far = dist + 900;
    cam.updateProjectionMatrix();
    cam.lookAt(S.tx, S.ty, S.tz);
    sun.position.copy(cam.position).add(v3.set(-300, 900, 300));
    renderer.render(scene, cam);
    scene.updateMatrixWorld();
    const pins = {};
    Object.entries(PARTS).forEach(([k, p]) => {
      v3.set(...(mode === 'cut' ? p.cut : p.at));
      G[k].localToWorld(v3).project(cam);
      pins[k] = [(v3.x + 1) * 50, (1 - v3.y) * 50];
    });
    onFrame(pins);
  }
  const tick = () => {
    let moving = false;
    Object.keys(S).forEach((k) => {
      const d = goal[k] - S[k];
      if (Math.abs(d) > .002 * (Math.abs(goal[k]) + 1)) { S[k] += d * .14; moving = true; } else S[k] = goal[k];
    });
    draw();
    raf = moving && !dead ? requestAnimationFrame(tick) : 0;
  };
  const go = (still) => { if (still) Object.assign(S, goal); if (!raf) raf = requestAnimationFrame(tick); };

  return {
    resize(w, h) { W = w; H = h; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); draw(); },
    view(name, still) {
      const q = VIEW[name];
      mode = name;
      // Bring the section plane in from just outside the car.
      if (name === 'cut' && S.cut > 330) S.cut = 330;
      goal = { yaw: q.yaw, pitch: q.pitch, h: q.h, tx: q.t[0], ty: q.t[1], tz: q.t[2], far: name === 'apart' ? 1 : 0, cut: name === 'cut' ? -CUT : 600, body: name === 'apart' ? 0 : 1, wheel: name === 'apart' ? 0 : 1 };
      go(still);
    },
    turn(dx, dy) {
      goal.yaw += dx;
      goal.pitch = Math.max(-.35, Math.min(1.35, goal.pitch + dy));
      S.yaw = goal.yaw;
      S.pitch = goal.pitch;
      go();
    },
    dispose() {
      dead = true;
      cancelAnimationFrame(raf);
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
      renderer.dispose();
    },
  };
}
