// RESOURCES: what the Resources tab lists, in three groups: software, data and
// education. Each entry has a name, a short description, the year, and links.
// A link that begins with a slash leads to a page of this site. `terms` is
// a line about the licence, for entries that are not simply open source; a
// group with `ask` ends its introduction with an invitation to get in touch
// about newer versions. The page
// shows each group newest first, whatever the order here. The software
// entries are also listed on the Research tab, as the kind Software; their
// tags are in item-tags.json under `software/<id>`.

export interface Resource {
  id: string;
  name: string;
  year: number;
  text: string;
  terms?: string;
  links: { label: string; href: string }[];
}

export interface ResourceGroup {
  id: string;
  title: string;
  intro: string;
  ask?: boolean;
  entries: Resource[];
}

// As the two repositories state it (read 2026-12-27).
const dualLicence =
  'Dual licensed: GNU AGPLv3 for non-commercial and academic use; commercial use requires a separate licence.';

const doi = (id: string) => ({ label: `DOI ${id}`, href: `https://doi.org/${id}` });

const groups: ResourceGroup[] = [
  {
    id: 'software',
    title: 'Software',
    intro: 'Packages and code. Licences differ from one project to the next: see each project for its own.',
    entries: [
      {
        id: 'spectranorm',
        name: 'SpectraNorm',
        year: 2026,
        text: 'A Python package for spectral normative modeling of high-dimensional data.',
        terms: dualLicence,
        links: [
          { label: 'Documentation', href: 'https://sina-mansour.github.io/spectranorm/' },
          { label: 'Paper', href: '/publication/2025-01-21' },
          doi('10.5281/zenodo.22078039'),
        ],
      },
      {
        id: 'cerebro-brain-viewer',
        name: 'Cerebro Brain Viewer',
        year: 2024,
        text: 'A pythonic 3D viewer to visualize and plot brains and neuroimaging data.',
        links: [
          { label: 'Documentation', href: 'https://cerebro-viewer.readthedocs.io/' },
          { label: 'Code', href: 'https://github.com/sina-mansour/Cerebro_Viewer' },
          doi('10.5281/zenodo.7885668'),
        ],
      },
      {
        id: 'connectome-spatial-smoothing',
        name: 'Connectome Spatial Smoothing',
        year: 2023,
        text: 'Python code and sample scripts for connectome spatial smoothing (CSS), which extends spatial smoothing to connectivity matrices.',
        links: [
          { label: 'Code', href: 'https://github.com/sina-mansour/connectome-spatial-smoothing' },
          { label: 'Paper', href: '/publication/2022-04-15' },
          doi('10.5281/zenodo.5746618'),
        ],
      },
      {
        id: 'high-resolution-connectome-mapping',
        name: 'High-resolution connectome mapping',
        year: 2021,
        text: 'Python code for mapping high-resolution functional and structural connectomes, with a sample tractography script, a spin test, a variance component model and example notebooks.',
        links: [
          { label: 'Code', href: 'https://github.com/sina-mansour/neural-identity' },
          { label: 'Paper', href: '/publication/2021-04-01' },
        ],
      },
    ],
  },
  {
    id: 'data',
    title: 'Data',
    intro: 'Datasets and pretrained models released for the community.',
    ask: true,
    entries: [
      {
        id: 'uk-biobank-connectomes',
        name: 'UK Biobank connectomes',
        year: 2023,
        text: 'Structural and functional connectomes for more than 40,000 UK Biobank participants, mapped at several scales and with several parcellations. The data are made available through UK Biobank under its data returns policy.',
        links: [
          { label: 'Paper', href: '/publication/2023-12-01' },
          { label: 'Code', href: 'https://github.com/sina-mansour/UKB-connectomics' },
        ],
      },
      {
        id: 'snm1000-brain-charts',
        name: 'SNM1000 brain charts',
        year: 2025,
        text: 'A pretrained spectral normative model of cortical thickness across the lifespan, fitted on more than 78,000 healthy brains from 30 neuroimaging datasets, with normative trajectories for 50 parcellation schemes.',
        terms: dualLicence,
        links: [
          { label: 'Project site', href: 'https://sina-mansour.github.io/normative_brain_charts/' },
          { label: 'Release', href: 'https://github.com/sina-mansour/normative_brain_charts/releases/tag/v1.0' },
          {
            label: 'Interactive charts',
            href: 'https://sina-mansour.github.io/normative_brain_charts/interactive_visualization/',
          },
          { label: 'Code', href: 'https://github.com/sina-mansour/normative_brain_charts' },
          { label: 'Paper', href: '/publication/2025-01-21' },
        ],
      },
      {
        id: 'high-resolution-connectomes',
        name: 'High-resolution connectomes',
        year: 2021,
        text: 'Individual high-resolution structural and functional connectomes, with their atlas-based counterparts, produced with the mapping pipeline of the connectomic fingerprints study, and maps of neural uniqueness for six measures of the cortex.',
        links: [
          { label: 'Repository', href: 'https://github.com/sina-mansour/neural-identity' },
          { label: 'Paper', href: '/publication/2021-04-01' },
        ],
      },
    ],
  },
  {
    id: 'education',
    title: 'Education',
    intro: 'Courses and tutorials, with their material.',
    entries: [
      {
        id: 'ohbm2025-reproducible-research',
        name: 'From code to visualization: reproducible pipelines for neuroimaging research',
        year: 2025,
        text: 'A hands-on educational course from OHBM 2025 on building reproducible neuroimaging research pipelines, from code to visualization. The material is a Jupyter Book that can be followed alone; it was also the basis of a TrainTrack session on neuroimaging data visualization with Python at OHBM Brainhack 2025.',
        links: [
          { label: 'Jupyter Book', href: 'https://sina-mansour.github.io/ohbm2025-reproducible-research/intro.html' },
          { label: 'Slides', href: 'https://sina-mansour.github.io/ohbm2025-reproducible-research-slides/' },
          { label: 'Code', href: 'https://github.com/sina-mansour/ohbm2025-reproducible-research' },
          doi('10.5281/zenodo.16006869'),
          { label: 'About the course', href: '/talks/2025-06-24' },
          { label: 'About the Brainhack session', href: '/teaching/2025-teaching-9' },
        ],
      },
      {
        id: 'open-science-in-academia',
        name: 'Open science in academia: practical steps to get started',
        year: 2025,
        text: 'Slides of a webinar introducing open science in academia, with practical steps for data sharing, open access publishing, pre-registration and open-source tools.',
        links: [
          { label: 'Slides', href: 'https://sina-mansour.github.io/systems_lab_open_science_presentation_2025/' },
          { label: 'About the webinar', href: '/talks/2025-11-20' },
        ],
      },
      {
        id: 'brainhack-2021-traintrack',
        name: 'Machine learning and data visualization with Python',
        year: 2021,
        text: 'A hands-on TrainTrack session at OHBM Brainhack 2021.',
        links: [
          { label: 'About the session', href: '/teaching/2021-teaching-10' },
          { label: 'TrainTrack 2021', href: 'https://ohbm.github.io/hackathon2021/traintrack/' },
        ],
      },
      {
        id: 'brainhack-2020-traintrack',
        name: 'TrainTrack sessions at OHBM Brainhack 2020',
        year: 2020,
        text: 'Tutoring for sessions on version control with git and GitHub, good coding practices, and containers.',
        links: [{ label: 'About the sessions', href: '/teaching/2020-teaching-3' }],
      },
    ],
  },
];

// Newest first within each group; entries of one year keep the order above.
export const resources: ResourceGroup[] = groups.map((group) => ({
  ...group,
  entries: [...group.entries].sort((a, b) => b.year - a.year),
}));
