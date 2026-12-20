import type { LabItem } from './types';

// The lab: RL and ML rebuilt from scratch. Headlines only; each row links to its repository.
export const labItems: LabItem[] = [
  { title: 'DQN and SAC: Atari from pixels, and a cheetah that learns to run', icon: 'cheetah', link: { label: 'Code', href: 'https://github.com/Ashwin9084/DQN-and-SAC' }, cs285: true },
  { title: 'Policy gradients: from REINFORCE to PPO, one idea at a time', icon: 'gradient', link: { label: 'Code', href: 'https://github.com/Ashwin9084/Policy-Gradients' }, cs285: true },
  { title: 'Imitation learning: flow matching versus regression', icon: 'arm', link: { label: 'Code', href: 'https://github.com/Ashwin9084/Imitation-Learning' }, cs285: true },
  { title: 'Gridworld: value iteration and Q-learning in a slippery maze', icon: 'maze', link: { label: 'Code', href: 'https://github.com/Ashwin9084/Gridworld-Value-Iteration-Q-Learning' } },
  { title: 'Multi-armed bandits by hand: ε-greedy, UCB and Thompson sampling', icon: 'bandit', link: { label: 'Code', href: 'https://github.com/Ashwin9084/bandits-from-scratch' } },
  { title: 'GP-UCB: Gaussian processes that learn where to look next', icon: 'gpucb', link: { label: 'Code', href: 'https://github.com/Ashwin9084/gp-ucb-from-scratch' } },
];
