import type { Role } from './types';

// `team` is the line under the name in "Where I've worked" (a lab, group or title).
// Dates and places are only shown on the About timeline.
export const roles: Role[] = [
  {
    org: 'Harvard Medical School',
    team: 'Online Research Intern',
    role: 'Online Research Intern',
    start: 'Winter 2025', end: 'Present', place: 'Remote',
    summary: 'Building software that assists open surgery, with Dr. Gabriel Brat.',
    bullets: [
      'Built a point-wise tracking pipeline that runs 2× faster than real time and holds up over long, noisy, unstable egocentric surgical videos.',
      'Built the software around it, powering large-scale video de-identification and scalable dataset generation.',
    ],
  },
  {
    org: 'Khon Kaen University',
    team: 'Visual Intelligence Lab',
    role: 'Research Assistant',
    start: '[[TODO: dates]]', end: '[[TODO: dates]]', place: 'Khon Kaen, Thailand',
    summary: 'Building machine-learning tools with hospitals for imaging and diagnosis, with Dr. Thanapong Intharah.',
    bullets: [
      'Built a real-time ultrasound simulator with millimetre-level probe tracking, for training sonographers, generating datasets and teaching machine-learning agents to find the best ultrasound views on their own.',
      'Reconstructed 3D ultrasound volumes from trackerless 2D sweeps, recovering how the probe moved from the images alone through speckle decorrelation and frame-to-frame changes.',
      'Built a domain-generalisation pipeline for cancer classification on renal cell carcinoma whole-slide images, so state-of-the-art models keep working across hospitals.',
    ],
  },
  {
    org: 'Rahm Sensor Development',
    team: 'Machine Learning Engineer',
    role: 'Machine Learning Engineer',
    start: 'Nov 2025', end: 'Mar 2026', place: 'Remote',
    summary: 'Helped build monitoring software for private correctional facilities.',
    bullets: [
      'Built a low-latency, real-time multimodal event-detection pipeline around a vision-language model deployed on AWS, generating hourly reports of activity for each monitored person.',
    ],
  },
  {
    org: 'VetGuardian',
    team: 'Machine Learning Engineer',
    role: 'Machine Learning Engineer',
    start: 'Aug 2023', end: 'Feb 2025', place: 'Ohio, USA (remote)',
    summary: 'Helped build patient-monitoring software for veterinary clinics.',
    bullets: [
      'Built 2D point tracking for animals that are often occluded, combining Kalman filtering with optical-flow models.',
      'Built an animal classifier that runs on the edge (NVIDIA Jetson and Raspberry Pi) in every veterinary hospital where the product is deployed.',
    ],
  },
  {
    org: 'IIT Bombay',
    team: 'Vision and Image Processing group',
    role: 'Online Research Intern',
    start: 'Spring 2023', end: 'Fall 2023', place: 'Remote',
    summary: 'Open-world recognition with vision-language models, with Dr. Biplab Banerjee.',
    bullets: [
      'Taught vision-language models to recognise unseen classes across new domains, using diffusion-generated proxies for the classes they have never seen.',
      'Discovered novel classes across domains, from fine-grained to remote-sensing data, by pairing CLIP with a graph neural network.',
    ],
  },
  {
    org: 'Carnegie Mellon University',
    team: "Xu Lab · Master's thesis",
    role: "Master's thesis",
    start: 'Summer 2023', end: 'Summer 2023', place: 'Pittsburgh, USA',
    summary: 'Machine learning for structural biology, with Dr. Min Xu.',
    bullets: [
      'Discovered unseen molecular structures in 3D cryo-electron tomography by lifting 2D vision transformers into 3D, one of the first works on 3D generalised class discovery.',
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
