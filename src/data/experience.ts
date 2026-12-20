import type { Role } from './types';

// `team` is the line under the name in "Where I've worked" (a lab, group or title).
// Dates and places are only shown on the About timeline.
export const roles: Role[] = [
  {
    org: 'Harvard Medical School',
    team: 'Online Research Intern',
    role: 'Online Research Intern',
    start: 'Winter 2025', end: 'Present', place: 'Remote',
    summary: 'Following the surgical field through head-camera video, with Dr. Gabriel Brat.',
    bullets: [
      'Built SurgTrack, a tracker that keeps the surgical field in view across hours of head-camera footage.',
      "It runs locally on the hospital's own machines.",
    ],
  },
  {
    org: 'Khon Kaen University',
    team: 'Visual Intelligence Lab',
    role: 'Research Assistant',
    start: '[[TODO: dates]]', end: '[[TODO: dates]]', place: 'Khon Kaen, Thailand',
    summary: 'A low-cost ultrasound trainer, with Dr. Thanapong Intharah.',
    bullets: [
      'Turned a 3D-printed probe, two webcams and a CPR torso into a live ultrasound simulator.',
      'Mean probe-position error of 6.7 mm; 334 of 335 target views reproduced.',
    ],
  },
  {
    org: 'Rahm Sensor Development',
    team: 'Machine Learning Engineer',
    role: 'Machine Learning Engineer',
    start: 'Nov 2025', end: 'Mar 2026', place: 'Remote',
    summary: 'Real-time event detection from motion signals and vision-language features.',
    bullets: [
      'Built a low-latency multimodal detection pipeline.',
      'Made event detection 65% more reliable.',
    ],
  },
  {
    org: 'Université Clermont Auvergne',
    team: "Master's thesis",
    role: "Master's thesis student",
    start: 'Summer 2024', end: 'Winter 2024', place: 'Clermont-Ferrand, France',
    summary: 'Reading sleep apnea from body motion, with Dr. Adrien Bartoli.',
    bullets: [
      'Pose estimation plus statistical analysis of joint movement and breathing patterns, fully non-invasive.',
    ],
  },
  {
    org: 'VetGuardian',
    team: 'Machine Learning Engineer',
    role: 'Machine Learning Engineer',
    start: 'Aug 2023', end: 'Feb 2025', place: 'Ohio, USA (remote)',
    summary: 'Led the computer-vision algorithms team.',
    bullets: [
      'Motion detection that combines adaptive optical flow with frame differencing.',
      'Object detection that holds up under occlusion (YOLO, Detectron, the R-CNN family).',
    ],
  },
  {
    org: 'IIT Bombay',
    team: 'Vision and Image Processing group',
    role: 'Online Research Intern',
    start: 'Spring 2023', end: 'Fall 2023', place: 'Remote',
    summary: 'Teaching vision-language models to recognise what they have never seen, with Dr. Biplab Banerjee.',
    bullets: [
      'ODG-CLIP: diffusion-generated stand-ins for unknown classes help CLIP generalise to open domains (CVPR 2024).',
      'GraphVL: CLIP plus a graph neural network finds new classes in fine-grained remote-sensing data (ICVGIP 2024).',
    ],
  },
  {
    org: 'Carnegie Mellon University',
    team: 'Xu Lab',
    role: 'Summer Research Intern',
    start: 'Summer 2023', end: 'Summer 2023', place: 'Pittsburgh, USA',
    summary: 'Discovering new molecular structures in 3D cryo-ET, with Dr. Min Xu.',
    bullets: [
      'Inflated a 2D transformer to 3D and paired it with a prototype network and a GCN; co-first-author paper in Briefings in Bioinformatics.',
    ],
  },
];

export const education = [
  {
    org: 'IISER Thiruvananthapuram',
    degree: 'BS-MS dual degree, major Data Science',
    start: '2020',
    end: '2025',
    honours: ['Gold Medal, Best Undergraduate Researcher (2025)'],
  },
];
