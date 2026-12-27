// SITE: names, affiliations, menu and profile links used across the pages.

export const site = {
  name: 'Sina Mansour L.',
  title: 'Sina Mansour L.',
  description:
    'Computational neuroscience, brain networks and open science: research, publications, talks and software by Sina Mansour L.',
  role: 'Postdoctoral research fellow',
  caption: 'Network science enthusiast admiring the brain',
  cv: '/files/sina_mansour_cv_recent.pdf',
  // Written the way the earlier site wrote it, so that it is not collected by machines.
  contact: 'sina [dot] mansour [dot] lakouraj [at] gmail',
  shareImage: '/images/high-res-tracts.png',
};

export const affiliations = [
  {
    group: 'Computational Brain Imaging Group',
    link: 'https://sites.google.com/view/yeolab',
    place: 'National University of Singapore',
  },
  {
    group: 'Systems lab',
    link: 'http://www.sysneuro.org/',
    place: 'The University of Melbourne',
  },
];

export const menu = [
  { label: 'Home', href: '/' },
  { label: 'Research', href: '/research/' },
  { label: 'Resources', href: '/resources/' },
  { label: 'Network', href: '/network/' },
  { label: 'Online', href: '/online/' },
  { label: 'About', href: '/about/' },
];

// An empty href means the address is still to come; the entry is then left out.
export const profiles = [
  {
    name: 'Google Scholar',
    handle: 'Publications and citations',
    href: 'https://scholar.google.com/citations?user=GVoC568AAAAJ&hl=en&oi=ao',
  },
  { name: 'ORCID', handle: '0000-0002-5695-5696', href: 'https://orcid.org/0000-0002-5695-5696' },
  { name: 'GitHub', handle: 'sina-mansour', href: 'https://github.com/sina-mansour' },
  { name: 'X', handle: '@Sina_Mansour_L', href: 'https://x.com/Sina_Mansour_L' },
  { name: 'LinkedIn', handle: '', href: '' },
  { name: 'Bluesky', handle: '', href: '' },
  // Not kept up to date, so not listed: give it its address back to list it again.
  // https://www.researchgate.net/profile/Sina_Mansour_Lakouraj
  { name: 'ResearchGate', handle: 'Sina Mansour Lakouraj', href: '' },
];

export const listedProfiles = profiles.filter((profile) => profile.href);
