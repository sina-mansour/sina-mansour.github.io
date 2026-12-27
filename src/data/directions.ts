// DIRECTIONS: the four areas of work shown two by two on the home page.
// `tag` is the Research filter a card leads to.

export const directions = [
  {
    motif: 'network',
    title: 'Applications of computational sciences in neuroscience and medicine',
    text: 'Algorithms, network science and statistics put to work on questions about the brain and its disorders.',
    tag: 'connectomics',
    more: 'Work on connectomics',
  },
  {
    motif: 'modes',
    title: 'Development of methods, tools and software toolboxes',
    text: 'Open methods and software that others can inspect, reuse and build on.',
    tag: 'software',
    more: 'Software and tools',
  },
  {
    motif: 'layers',
    title: 'Uncovering the secrets of the human brain, cognition and behavior via machine learning and AI',
    text: 'Models that link brain connectivity to individual differences in cognition and behavior.',
    tag: 'machine-learning',
    more: 'Work with machine learning and AI',
  },
  {
    motif: 'chart',
    title: 'Developing practical tools to empower the future of personalized clinical care',
    text: 'Normative models and brain charts that turn large datasets into measures for one person at a time.',
    tag: 'normative-modeling',
    more: 'Work on normative modeling',
  },
] as const;
