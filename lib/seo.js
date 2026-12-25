// Title, description and link thumbnail for each page, by path.
// Thumbnails are 1200 x 630 images in public/images/og.
export const SITE = 'https://ritvikg.net';

const DEFAULT = {
  title: 'Ritvik Gupta',
  description: 'Computer Engineering @ UIUC — electrical hardware and circuit design.',
  image: '/images/og.png',
};

const page = (title, description, name) => ({ title, description, image: `/images/og/${name}.jpg` });

const PAGES = {
  '/projects': page('Projects', 'Hardware, robotics and software projects by Ritvik Gupta.', 'projects'),
  '/writing': page('Writing', 'Posts on robotics, hackathons and things I have built.', 'writing'),
  '/bookclub': page('Book Club', 'What I am reading, and what I thought of it.', 'bookclub'),
  '/projects/tbdr': page('Tile Based Deferred Renderer', 'A GPU built from scratch on a Spartan-7 FPGA — ECE 385 final project at UIUC', 'tbdr'),
  '/projects/dashboard': page('Formula SAE Dashboard', 'The 2027 driver dashboard PCB for Illini Electric Motorsports', 'dashboard'),
  '/projects/cellularinfill': page('Cellular Infill', 'Cellular automata for 3D printer infill — Wolfram Emerging Leaders Program', 'cellularinfill'),
  '/projects/boids': page('Guiding Boids', 'Steering emergent flocking with a parametric vector field — Wolfram Summer Research Program', 'boids'),
  '/projects/spot': page('Spot Payload', 'Making industry robotics accessible in the classroom — Spot@MHS', 'spot'),
  '/projects/millburnrobotics': page('Millburn Robotics', 'Four years of competitive robotics — VEX AI & FIRST Tech Challenge', 'millburnrobotics'),
  '/projects/gsa': page('Garden State Alliance', 'A community uniting New Jersey robotics teams', 'gsa'),
  '/projects/branchly': page('Branchly', 'Skill-tree self-learning powered by LLMs — PennApps 2024', 'branchly'),
  '/projects/signsensei': page('SignSensei', 'Teaching ASL with computer vision — PennApps 2023', 'signsensei'),
  '/projects/kiosks': page('Kiosks', 'A high school security system — for students, by students', 'kiosks'),
  '/projects/iem': page('Illini Electric Motorsports', 'Driver Electronics Lead — Circuit Design for UIUC Formula SAE', 'iem'),
};

export const seoFor = (path, own) => ({ ...DEFAULT, ...PAGES[path], ...own });
