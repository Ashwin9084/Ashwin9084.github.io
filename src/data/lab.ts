import type { LabItem } from './types';

export const labItems: LabItem[] = [
  {
    title: 'DQN and SAC',
    hook: 'Off-policy RL from scratch: Atari from pixels, and a simulated cheetah that runs upright.',
    results: [
      { value: '8,552', label: 'HalfCheetah SAC at 500K steps (fixed α = 0.1); PPO on the same budget reached ~1,000 by flipping onto its back', source: 'DQN-and-SAC README' },
      { value: '2,321 vs 783', label: 'Hopper final return, clipped double Q vs single Q', source: 'DQN-and-SAC README' },
    ],
    link: { label: 'Code', href: 'https://github.com/Ashwin9084/DQN-and-SAC' },
    media: 'results/media/HalfCheetah-v4_sac_sd1.gif',
    credit: 'Inspired by UC Berkeley CS 285.',
  },
  {
    title: 'Policy Gradients',
    hook: 'REINFORCE to PPO, one idea at a time, each switched on and measured.',
    results: [
      { value: '312 → 627 → 1,014', label: 'HalfCheetah at 500K steps: baseline, + GAE, PPO (all variants learned to scoot on their backs)', source: 'Policy-Gradients README' },
      { value: '245', label: 'LunarLander final return with GAE λ = 0.99 (λ = 0 never got above 150)', source: 'Policy-Gradients README' },
    ],
    link: { label: 'Code', href: 'https://github.com/Ashwin9084/Policy-Gradients' },
    media: 'results/media/LunarLander-v2_lunar_lambda0.99.gif',
    credit: 'Inspired by UC Berkeley CS 285.',
  },
  {
    title: 'Imitation learning: flow matching vs MSE',
    hook: 'When demonstrations disagree, averaging them stalls; flow matching picks a way and commits.',
    results: [
      { value: '0.85 vs 0.66', label: 'mean reward on Push-T, flow matching vs MSE (100 episodes, 206 human demonstrations)', source: 'Imitation-Learning README' },
    ],
    link: { label: 'Code', href: 'https://github.com/Ashwin9084/Imitation-Learning' },
    media: 'results/media/mse_vs_flow_seed3.gif',
    credit: 'Inspired by UC Berkeley CS 285.',
  },
  {
    title: 'Gridworld: value iteration vs Q-learning',
    hook: 'Solving a slippery maze exactly, then learning the same answer from experience alone.',
    results: [
      { value: '0.146 vs 0.13', label: 'V(start): exact value iteration vs learned by Q-learning; 2 of 19 arrows wrong, only off the optimal path', source: 'Gridworld README' },
    ],
    link: { label: 'Code', href: 'https://github.com/Ashwin9084/Gridworld-Value-Iteration-Q-Learning' },
    media: 'results/value_iteration.gif',
  },
  {
    title: 'Bandits, by hand (bandits and GP-UCB)',
    hook: 'Ten slot machines, three ways to balance exploring and exploiting; then a Gaussian process lets one measurement teach you about its neighbours.',
    results: [
      { value: '30.3', label: 'final regret, Thompson sampling, vs UCB1 541.3 and ε-greedy 616.5 (one seed)', source: 'bandits-from-scratch README' },
      { value: '8.3', label: 'regret of GP-UCB (tried 13 of 100 points), vs UCB1 270.2 and random 342.9 (one seed)', source: 'gp-ucb-from-scratch README' },
    ],
    link: { label: 'Code', href: 'https://github.com/Ashwin9084/bandits-from-scratch' },
    moreLinks: [{ label: 'GP-UCB code on GitHub', href: 'https://github.com/Ashwin9084/gp-ucb-from-scratch' }],
    media: 'results.png',
  },
];
