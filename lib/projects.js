const allProjectsData = [
  { id: 'tbdr', title: 'Tile Based Deferred Renderer', blurb: 'A GPU built from scratch on a Spartan-7 FPGA', preview: '/images/previews/tbdr.webp' },
  { id: 'dashboard', title: 'Formula SAE Dashboard', blurb: 'The 2027 driver dashboard PCB, with live telemetry', preview: '/images/previews/dashboard.webp' },
  { id: 'cellularinfill', title: 'Cellular Infill', blurb: 'Cellular automata for 3D printer infill', preview: '/images/previews/cellularinfill.webp' },
  { id: 'boids', title: 'Guiding Boids', preview: '/images/previews/boids.webp' },
  { id: 'spot', title: 'Spot Payload', preview: '/images/previews/spot.webp' },
  { id: 'millburnrobotics', title: 'Millburn Robotics', preview: '/images/previews/millburnrobotics.webp' },
  { id: 'gsa', title: 'Garden State Alliance', preview: '/images/previews/gsa.webp' },
  { id: 'branchly', title: 'Branchly', preview: '/images/previews/branchly.webp' },
  { id: 'signsensei', title: 'SignSensei', preview: '/images/previews/signsensei.webp' },
  { id: 'kiosks', title: 'Kiosks' },
];

export function getAllProjectsData() {
  return allProjectsData;
}