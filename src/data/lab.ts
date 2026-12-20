import type { LabItem } from './types';

// The lab: RL and ML rebuilt from scratch. Headlines only; each row links to its repository.
// Thumbnails: a frame from the repo's own rollouts where it shows a scene; drawn otherwise.
const dqn = { label: 'Code', href: 'https://github.com/Ashwin9084/DQN-and-SAC' };
export const labItems: LabItem[] = [
  { title: 'Atari from pixels', icon: 'cheetah', thumb: 'atari', link: dqn, cs285: true },
  { title: 'A cheetah that learns to run (SAC)', icon: 'cheetah', thumb: 'cheetah', link: dqn, cs285: true },
  { title: 'Policy gradients: from REINFORCE to PPO, one idea at a time', icon: 'gradient', thumb: 'lunar', link: { label: 'Code', href: 'https://github.com/Ashwin9084/Policy-Gradients' }, cs285: true },
  { title: 'Imitation learning: flow matching versus regression', icon: 'arm', thumb: 'pusht', link: { label: 'Code', href: 'https://github.com/Ashwin9084/Imitation-Learning' }, cs285: true },
  { title: 'Gridworld: value iteration and Q-learning in a slippery maze', icon: 'maze', thumb: 'maze', link: { label: 'Code', href: 'https://github.com/Ashwin9084/Gridworld-Value-Iteration-Q-Learning' } },
  { title: 'Multi-armed bandits by hand: ε-greedy, UCB and Thompson sampling', icon: 'bandit', thumb: 'slot', link: { label: 'Code', href: 'https://github.com/Ashwin9084/bandits-from-scratch' } },
  { title: 'GP-UCB: Gaussian processes that learn where to look next', icon: 'gpucb', thumb: 'gpucb', link: { label: 'Code', href: 'https://github.com/Ashwin9084/gp-ucb-from-scratch' } },
];
