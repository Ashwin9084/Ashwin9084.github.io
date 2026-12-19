import type { Role } from './types';

export const roles: Role[] = [
  {
    org: 'Harvard Medical School',
    role: "Research collaborator (SurgTrack), Dr. Gabriel Brat's group",
    start: '[[TODO: dates]]', end: '[[TODO: dates]]', place: 'Boston, USA',
    summary: 'Tracking the surgical field in head-camera video.',
    bullets: ['Built SurgTrack, a local Gradio app that follows a surgical field through hours of head-camera footage and runs on hospital machines.'],
  },
  {
    org: 'Visual Intelligence Lab, Khon Kaen University',
    role: '[[TODO: role]]',
    start: '[[TODO: dates]]', end: '[[TODO: dates]]', place: 'Khon Kaen, Thailand',
    summary: 'Tracked-probe ultrasound simulator, with Dr. Thanapong Intharah.',
    bullets: ['Built a live ultrasound trainer from a 3D-printed probe, two webcams and a CPR torso.'],
  },
  {
    org: 'Rahm Sensor Development',
    role: 'ML engineer (contract)',
    start: 'Nov 2025', end: 'Mar 2026', place: '[[TODO: place]]',
    summary: 'Real-time multimodal event detection.',
    bullets: ['65% reliability gain.'],
  },
  {
    org: 'VetGuardian',
    role: 'ML engineer',
    start: 'Aug 2023', end: 'Feb 2025', place: '[[TODO: place]]',
    summary: 'Led computer-vision algorithms.',
    bullets: ['Motion detection with optical flow and frame differencing; occlusion-robust detection.'],
  },
  {
    org: 'Université Clermont Auvergne, EnCoV',
    role: "Master's thesis with Dr. Adrien Bartoli",
    start: '2024', end: '2024', place: 'Clermont-Ferrand, France',
    summary: 'Body motion analysis for sleep apnea.',
    bullets: [],
  },
  {
    org: 'Carnegie Mellon University',
    role: '[[TODO: role]]',
    start: 'Summer 2023', end: 'Summer 2023', place: '[[TODO: place]]',
    summary: '[[TODO: summary]]',
    bullets: [],
  },
  {
    org: 'IIT Bombay',
    role: '[[TODO: role]]',
    start: '2023', end: '2023', place: 'Mumbai, India',
    summary: '[[TODO: summary]]',
    bullets: [],
  },
];

export const education = [
  {
    org: 'IISER Thiruvananthapuram',
    degree: 'BS-MS in Data Science',
    start: '[[TODO: dates]]',
    end: '[[TODO: dates]]',
    honours: ['Gold Medal, Best Undergraduate Researcher 2025'],
  },
];
