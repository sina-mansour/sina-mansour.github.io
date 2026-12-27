// DIRECTIONS: the four areas of work shown on the home page. `tag` is the
// Research filter a card leads to; `image` names its picture in
// src/assets/directions/, and `alt` says what the picture shows.

export const directions = [
  {
    image: 'network-science',
    alt: 'A cartoon of the researcher drawing on a folded map of the brain, a brain network in his thoughts',
    title: 'Understanding the brain through network science',
    text: 'Applying computational algorithms, network science and statistical modelling to map the intricate connections of the human brain, uncover the principles governing its organisation and understand how these are altered in neurological and psychiatric conditions.',
    tag: 'connectomics',
    more: 'Explore connectomics',
  },
  {
    image: 'open-software',
    alt: 'A cartoon of the researcher holding a laptop with code and a chart, and an open box of software tools',
    title: 'Developing open methods and research software',
    text: 'Developing novel computational methods and translating them into accessible, open-source software. Through transparent implementations, tutorials and reproducible examples, these tools enable researchers to explore new questions and build on existing discoveries.',
    tag: 'software',
    more: 'Explore software and tools',
  },
  {
    image: 'learning-behaviour',
    alt: 'A cartoon of the researcher at a whiteboard, drawing a neural network from brain images to speech, movement, ideas, vision and memory, beside a small robot',
    title: 'Linking brain organisation to cognition and behaviour',
    text: 'Harnessing machine learning and artificial intelligence to uncover complex relationships between brain structure, function and behaviour. Predictive models offer a window into how differences in brain connectivity relate to the cognitive abilities and behavioural traits that distinguish individuals.',
    tag: 'machine-learning',
    more: 'Explore machine learning and AI',
  },
  {
    image: 'clinical-care',
    alt: 'A cartoon of the researcher showing a brain chart on a tablet, beside a smiling brain sitting in an MRI scanner',
    title: 'Advancing personalised approaches to clinical care',
    text: 'Drawing on large-scale neuroimaging datasets to develop normative models and brain charts that capture the diversity of healthy brains across the lifespan. These tools can reveal individual patterns of brain abnormalities, paving the way towards more personalised assessment and care.',
    tag: 'normative-modeling',
    more: 'Explore normative modelling',
  },
] as const;
