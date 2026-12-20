import type { Paper } from './types';

const bibBriefings = `@article{Nair2025cryoET,
  author  = {Nair, Ashwin and Li, Xingjian and Solanki, Bhupendra and Mukhopadhyay, Souradeep and Jha, Ankit and Uddin, Mostofa Rafid and Singha, Mainak and Banerjee, Biplab and Xu, Min},
  title   = {Towards molecular structure discovery from cryo-{ET} density volumes via modelling auxiliary semantic prototypes},
  journal = {Briefings in Bioinformatics},
  volume  = {26}, number = {1}, pages = {bbae570}, year = {2025},
  publisher = {Oxford University Press},
  doi     = {10.1093/bib/bbae570},
  note    = {Ashwin Nair and Xingjian Li contributed equally}
}`;

const bibCvpr = `@InProceedings{Singha_2024_CVPR,
  author    = {Singha, Mainak and Jha, Ankit and Bose, Shirsha and Nair, Ashwin and Abdar, Moloud and Banerjee, Biplab},
  title     = {Unknown Prompt, the only Lacuna: Unveiling CLIP's Potential for Open Domain Generalization},
  booktitle = {Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)},
  month = {June}, year = {2024}, pages = {13309--13319},
  doi       = {10.1109/CVPR52733.2024.01264}
}`;

const bibGraphVL = `@inproceedings{Solanki2024GraphVL,
  author    = {Solanki, Bhupendra and Nair, Ashwin R. and Singha, Mainak and Mukhopadhyay, Souradeep and Jha, Ankit and Banerjee, Biplab},
  title     = {{GraphVL}: Graph-Enhanced Semantic Modeling via Vision-Language Models for Generalized Class Discovery},
  booktitle = {Proceedings of the Fifteenth Indian Conference on Computer Vision, Graphics and Image Processing},
  series = {ICVGIP '24}, year = {2024}, pages = {1--10},
  publisher = {ACM}, address = {New York, NY, USA},
  doi       = {10.1145/3702250.3702266}
}`;

export const papers: Paper[] = [
  {
    title: 'Towards molecular structure discovery from cryo-ET density volumes via modelling auxiliary semantic prototypes',
    authors: ['Ashwin Nair*', 'Xingjian Li*', 'Bhupendra Solanki', 'Souradeep Mukhopadhyay', 'Ankit Jha', 'Mostofa Rafid Uddin', 'Mainak Singha', 'Biplab Banerjee', 'Min Xu'],
    venue: 'Briefings in Bioinformatics 26(1), bbae570',
    year: 2025,
    status: 'published',
    links: [
      { label: 'DOI', href: 'https://doi.org/10.1093/bib/bbae570' },
      { label: 'Journal page', href: 'https://academic.oup.com/bib/article/26/1/bbae570/7900307' },
      { label: 'Code', href: 'https://github.com/Ashwin9084/Towards_Molecular_Structure_Discovery_from_Cryo-ET_Density_Volumes' },
    ],
    bibtex: bibBriefings,
    project: 'discovery',
    note: '* Equal contribution: Ashwin Nair and Xingjian Li are co-first authors.',
  },
  {
    title: "Unknown Prompt, the only Lacuna: Unveiling CLIP's Potential for Open Domain Generalization",
    authors: ['Mainak Singha', 'Ankit Jha', 'Shirsha Bose', 'Ashwin Nair', 'Moloud Abdar', 'Biplab Banerjee'],
    venue: 'CVPR 2024, pp. 13309-13319',
    year: 2024,
    status: 'published',
    links: [
      { label: 'arXiv', href: 'https://arxiv.org/abs/2404.00710' },
      { label: 'DOI', href: 'https://doi.org/10.1109/CVPR52733.2024.01264' },
      { label: 'Code (first author)', href: 'https://github.com/mainaksingha01/ODG-CLIP' },
      { label: 'Talk', href: 'https://www.youtube.com/watch?v=AWUtIgpo6oM' },
    ],
    bibtex: bibCvpr,
    project: 'odgclip',
    note: 'Fourth author.',
  },
  {
    title: 'GraphVL: Graph-Enhanced Semantic Modeling via Vision-Language Models for Generalized Class Discovery',
    authors: ['Bhupendra Solanki', 'Ashwin R. Nair', 'Mainak Singha', 'Souradeep Mukhopadhyay', 'Ankit Jha', 'Biplab Banerjee'],
    venue: 'ICVGIP 2024 (ACM), pp. 1-10',
    year: 2024,
    status: 'published',
    links: [
      { label: 'arXiv', href: 'https://arxiv.org/abs/2411.02074' },
      { label: 'DOI', href: 'https://doi.org/10.1145/3702250.3702266' },
    ],
    bibtex: bibGraphVL,
    project: 'discovery',
    note: 'Second author.',
  },
  {
    title: 'freehand (project): 3D ultrasound from a free-hand sweep, no tracker',
    authors: [],
    venue: 'IPMI 2027 (under review)',
    project: 'freehand',
    year: 2027,
    status: 'under-review',
    links: [],
  },
  {
    title: 'PRISM (project): kidney-cancer slide classifiers that survive a change of scanner resolution',
    authors: [],
    venue: 'Journal submission (in preparation)',
    project: 'prism',
    status: 'in-preparation',
    links: [],
  },
];
