import type { Role } from './types';

export const roles: Role[] = [
  {
    org: 'Harvard Medical School',
    role: 'Online Research Intern',
    start: 'Winter 2025', end: 'Present', place: 'Remote',
    summary: "Working with Dr. Gabriel Brat on tracking the surgical field in head-camera video.",
    bullets: ['Built SurgTrack, a local Gradio app that follows a surgical field through hours of head-camera footage and runs on hospital machines.'],
  },
  {
    org: 'Visual Intelligence Lab, Khon Kaen University',
    role: 'Research Assistant',
    start: '[[TODO: dates]]', end: '[[TODO: dates]]', place: 'Khon Kaen, Thailand',
    summary: 'Tracked-probe ultrasound simulator, with Dr. Thanapong Intharah.',
    bullets: ['Built a live ultrasound trainer from a 3D-printed probe, two webcams and a CPR torso.'],
  },
  {
    org: 'Rahm Sensor Development',
    role: 'Machine Learning Engineer (contract)',
    start: 'Nov 2025', end: 'Mar 2026', place: 'Remote',
    summary: 'Real-time multimodal event detection combining motion signals with vision-language representations.',
    bullets: ['Low-latency pipeline.', 'Event-detection reliability improved by 65%.'],
  },
  {
    org: 'University Clermont Auvergne, EnCoV group',
    role: "Master's thesis student",
    start: 'Summer 2024', end: 'Winter 2024', place: 'Clermont-Ferrand, France',
    summary: 'Automatic body motion analysis for assisting sleep apnea detection, with Dr. Adrien Bartoli.',
    bullets: ['Pose estimation and statistical analysis of joint movement and breathing patterns, non-invasive.'],
  },
  {
    org: 'VetGuardian',
    role: 'Machine Learning Engineer',
    start: 'Aug 2023', end: 'Feb 2025', place: 'Ohio, USA (remote)',
    summary: 'Led the computer-vision algorithms team.',
    bullets: [
      'Motion detection combining adaptive optical flow with frame differencing.',
      'Occlusion-robust object detection research (YOLO, Detectron, R-CNN family).',
    ],
  },
  {
    org: 'IIT Bombay, Vision and Image Processing group',
    role: 'Online Research Intern',
    start: 'Fall 2023', end: 'Fall 2023', place: 'Remote',
    summary: 'With Dr. Biplab Banerjee: open-domain generalization with CLIP.',
    bullets: ['Prompt learning with diffusion-generated proxy images for unknown classes; accepted at CVPR 2024 (ODG-CLIP).'],
  },
  {
    org: 'Carnegie Mellon University, Xu Lab',
    role: 'Summer Research Intern',
    start: 'Summer 2023', end: 'Summer 2023', place: 'Pittsburgh, USA',
    summary: 'With Dr. Min Xu: generalized class discovery for 3D cryo-ET.',
    bullets: ['A 2D transformer inflated to 3D, with a decoupled prototypical network and a GCN; co-first-author paper in Briefings in Bioinformatics.'],
  },
  {
    org: 'IIT Bombay, Vision and Image Processing group',
    role: 'Online Research Intern',
    start: 'Spring 2023', end: 'Spring 2023', place: 'Remote',
    summary: 'With Dr. Biplab Banerjee: cross-domain generalized class discovery on fine-grained remote-sensing data.',
    bullets: ['CLIP plus a graph neural network; accepted at ICVGIP 2024 (GraphVL).'],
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
