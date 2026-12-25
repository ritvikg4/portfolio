const allProjectsData = [
  { id: 'tbdr', title: 'Tile Based Deferred Renderer', blurb: 'A GPU built from scratch on a Spartan-7 FPGA', preview: '/images/previews/tbdr.webp' },
  { id: 'dashboard', title: 'Formula SAE Dashboard', blurb: 'The 2027 driver dashboard PCB, with live telemetry', preview: '/images/previews/dashboard.webp' },
  { id: 'cellularinfill', title: 'Cellular Infill', blurb: 'Cellular automata for 3D printer infill', preview: '/images/previews/cellularinfill.webp' },
  { id: 'boids', title: 'Guiding Boids' },
  { id: 'spot', title: 'Spot Payload' },
  { id: 'millburnrobotics', title: 'Millburn Robotics' },
  { id: 'gsa', title: 'Garden State Alliance' },
  { id: 'branchly', title: 'Branchly' },
  { id: 'signsensei', title: 'SignSensei' },
  { id: 'kiosks', title: 'Kiosks' },
];

export function getAllProjectsData() {
  return allProjectsData;
}