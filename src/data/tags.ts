// TAGS: the list of tags, in groups, shown on the Research tab.
//
// An entry's tags come from a `tags:` list in its front matter. Where an entry
// has none yet, they are guessed from its title and summary with the patterns
// below, so the pages have something to show while the list is being settled.
// The guesses are provisional: once every entry carries its own `tags:`, the
// patterns can be deleted.

export interface Tag {
  id: string;
  label: string;
  group: string;
  pattern: RegExp;
}

export const tagGroups = ['Topics', 'Methods', 'Community'];

export const tags: Tag[] = [
  {
    id: 'connectomics',
    label: 'Connectomics',
    group: 'Topics',
    pattern: /connectom|structural connectivity|functional connectivity|brain connectivity|network neuroscience|brain network/i,
  },
  {
    id: 'normative-modeling',
    label: 'Normative modeling',
    group: 'Topics',
    pattern: /normative|brain chart|growth chart|charting/i,
  },
  {
    id: 'brain-and-behavior',
    label: 'Brain and behavior',
    group: 'Topics',
    pattern: /behavio|cognit|fingerprint|individual differences|personali|neural identity/i,
  },
  {
    id: 'clinical-neuroscience',
    label: 'Clinical neuroscience',
    group: 'Topics',
    pattern:
      /depress|schizo|psychiatr|psychopatholog|mental health|dementia|alzheimer|niemann|disease|disorder|seizure|epilep|clinical|patient|therapy|abnormalit|patholog/i,
  },
  {
    id: 'lifespan',
    label: 'Development and aging',
    group: 'Topics',
    pattern: /\baging\b|\bageing\b|lifespan|perinatal|pubert|brain age|brain-predicted age|youths?\b|brain growth|cortical growth|growth chart/i,
  },
  {
    id: 'brain-stimulation',
    label: 'Brain stimulation',
    group: 'Topics',
    pattern: /stimulation|\bTMS\b/,
  },
  {
    id: 'white-matter',
    label: 'White matter and tractography',
    group: 'Methods',
    pattern: /tractograph|white[- ]matter|diffusion|streamline|thalamocortical/i,
  },
  {
    id: 'spectral-methods',
    label: 'Eigenmodes and spectral methods',
    group: 'Methods',
    pattern: /eigenmode|spectral|graph spectra|harmonic|graph signal/i,
  },
  {
    id: 'high-resolution',
    label: 'High-resolution mapping',
    group: 'Methods',
    pattern: /high-resolution|smoothing|resolution-independent|surface-based|multi-?scale/i,
  },
  {
    id: 'machine-learning',
    label: 'Machine learning and AI',
    group: 'Methods',
    pattern: /deep (learning|neural|generation)|neural network|machine learning|artificial intelligence|foundation model|test-time|\bprediction\b/i,
  },
  {
    id: 'brain-models',
    label: 'Models of brain dynamics',
    group: 'Methods',
    pattern: /neural mass|biophysical|circuit model|generative model|communication (model|dynamics)|source locali[sz]ation|\bEEG\b|directed brain connectivity/i,
  },
  {
    id: 'statistics',
    label: 'Statistics and inference',
    group: 'Methods',
    pattern: /spurious|cluster (statistic|enhancement)|anatomically-(informed|guided) inference|sample size|power analysis|model comparison|reliab/i,
  },
  {
    id: 'big-data',
    label: 'Large datasets',
    group: 'Methods',
    pattern: /uk biobank|40,000|large-scale|multinational|big open|open datasets/i,
  },
  {
    id: 'software',
    label: 'Software and tools',
    group: 'Community',
    pattern: /spectranorm|cerebro|toolbox|python package|pipeline|viewer|software/i,
  },
  {
    id: 'open-science',
    label: 'Open science',
    group: 'Community',
    pattern: /open science|open code|open research|openly|brainhack|hackathon|inclusiv|reproducib/i,
  },
];

export const tagById = new Map(tags.map((tag) => [tag.id, tag]));
