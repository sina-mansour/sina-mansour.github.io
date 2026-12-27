// RESOURCES: what the Resources tab lists, in three groups: software, data and
// education. Each entry has a name, a short description, the year, and links.
// A link that begins with a slash leads to a page of this site.

export interface Resource {
  name: string;
  year: number;
  text: string;
  links: { label: string; href: string }[];
}

export interface ResourceGroup {
  id: string;
  title: string;
  intro: string;
  entries: Resource[];
}

const doi = (id: string) => ({ label: `DOI ${id}`, href: `https://doi.org/${id}` });

export const resources: ResourceGroup[] = [
  {
    id: 'software',
    title: 'Software',
    intro: 'Open-source packages, free to use, inspect and build on.',
    entries: [
      {
        name: 'SpectraNorm',
        year: 2026,
        text: 'A Python package for spectral normative modeling of high-dimensional data.',
        links: [
          { label: 'Documentation', href: 'https://sina-mansour.github.io/spectranorm/' },
          { label: 'Paper', href: '/publication/2025-01-21' },
          doi('10.5281/zenodo.22078039'),
        ],
      },
      {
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
        name: 'Connectome Spatial Smoothing',
        year: 2023,
        text: 'Python code and sample scripts for connectome spatial smoothing (CSS), which extends spatial smoothing to connectivity matrices.',
        links: [
          { label: 'Code', href: 'https://github.com/sina-mansour/connectome-spatial-smoothing' },
          { label: 'Paper', href: '/publication/2022-04-15' },
          doi('10.5281/zenodo.5746618'),
        ],
      },
    ],
  },
  {
    id: 'data',
    title: 'Data',
    intro: 'Datasets and pretrained models released for the community.',
    entries: [
      {
        name: 'UK Biobank connectomes',
        year: 2023,
        text: 'Structural and functional connectomes for more than 40,000 UK Biobank participants, mapped at several scales and with several parcellations. The data are made available through UK Biobank under its data returns policy.',
        links: [
          { label: 'Paper', href: '/publication/2023-12-01' },
          { label: 'Code', href: 'https://github.com/sina-mansour/UKB-connectomics' },
        ],
      },
      {
        name: 'SNM1000 brain charts',
        year: 2025,
        text: 'A pretrained spectral normative model of cortical thickness across the lifespan, fitted on more than 78,000 healthy brains from 30 neuroimaging datasets, with normative trajectories for 50 parcellation schemes.',
        links: [
          { label: 'Release', href: 'https://github.com/sina-mansour/normative_brain_charts/releases/tag/v1.0' },
          {
            label: 'Interactive charts',
            href: 'https://sina-mansour.github.io/normative_brain_charts/interactive_visualization/',
          },
          { label: 'Code', href: 'https://github.com/sina-mansour/normative_brain_charts' },
          { label: 'Paper', href: '/publication/2025-01-21' },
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
        name: 'From code to visualization: reproducible pipelines for neuroimaging research',
        year: 2025,
        text: 'A hands-on educational course from OHBM 2025 on building reproducible neuroimaging research pipelines, from code to visualization. The material is a Jupyter Book that can be followed alone.',
        links: [
          { label: 'Jupyter Book', href: 'https://sina-mansour.github.io/ohbm2025-reproducible-research/intro.html' },
          { label: 'Slides', href: 'https://sina-mansour.github.io/ohbm2025-reproducible-research-slides/' },
          { label: 'Code', href: 'https://github.com/sina-mansour/ohbm2025-reproducible-research' },
          doi('10.5281/zenodo.16006869'),
          { label: 'About the course', href: '/talks/2025-06-24' },
        ],
      },
      {
        name: 'Neuroimaging data visualization with Python',
        year: 2025,
        text: 'A hands-on TrainTrack session at OHBM Brainhack 2025, based on the same Jupyter Book.',
        links: [{ label: 'About the session', href: '/teaching/2025-teaching-9' }],
      },
      {
        name: 'TrainTrack sessions at OHBM Brainhack 2020',
        year: 2020,
        text: 'Tutoring for sessions on version control with git and GitHub, good coding practices, and containers.',
        links: [{ label: 'About the sessions', href: '/teaching/2020-teaching-3' }],
      },
    ],
  },
];
