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
  // The image a page is shared with when it has none of its own (see Base.astro).
  shareImage: '/images/share/home.jpg',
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

// PROFILES, in the order they are listed on the Online tab. `icon` names a
// mark in icons.ts; `home` puts the link on the home page and in the footer
// too, `foot` in the footer only. An empty href means the address is still to
// come; the entry is then left out everywhere.
export const profiles = [
  {
    name: 'Google Scholar',
    handle: 'Publications and citations',
    href: 'https://scholar.google.com/citations?user=GVoC568AAAAJ&hl=en&oi=ao',
    icon: 'googlescholar',
    home: true,
  },
  { name: 'ORCID', handle: '0000-0002-5695-5696', href: 'https://orcid.org/0000-0002-5695-5696', icon: 'orcid', home: true },
  { name: 'GitHub', handle: 'sina-mansour', href: 'https://github.com/sina-mansour', icon: 'github', home: true },
  {
    name: 'Bluesky',
    handle: '@sinamansourl.bsky.social',
    href: 'https://bsky.app/profile/sinamansourl.bsky.social',
    icon: 'bluesky',
    home: true,
  },
  { name: 'X', handle: '@Sina_Mansour_L', href: 'https://x.com/Sina_Mansour_L', icon: 'x', home: true },
  {
    name: 'LinkedIn',
    handle: 'Professional profile',
    href: 'https://www.linkedin.com/in/sina-mansour-l-a8502159/',
    icon: 'linkedin',
    home: false,
    foot: true,
  },
  {
    name: 'NUS',
    handle: 'National University of Singapore public academic profile (NUS Discovery page)',
    href: 'https://discovery.nus.edu.sg/24587-sina-mansour-lakouraj',
    icon: 'profile',
    home: false,
  },
  {
    name: 'Unimelb',
    handle: 'University of Melbourne public academic profile (Find an Expert page)',
    href: 'https://findanexpert.unimelb.edu.au/profile/887017',
    icon: 'profile',
    home: false,
  },
  {
    name: 'OpenAlex',
    handle: 'Open index of publications and citations',
    href: 'https://openalex.org/authors/a5056249695',
    icon: 'profile',
    home: false,
  },
  {
    name: 'Semantic Scholar',
    handle: 'Publications and citations',
    href: 'https://www.semanticscholar.org/author/Sina-L.-Mansour/2285392824',
    icon: 'profile',
    home: false,
  },
  // Not kept up to date, so not listed: give it its address back to list it again.
  // https://www.researchgate.net/profile/Sina_Mansour_Lakouraj
  { name: 'ResearchGate', handle: 'Sina Mansour Lakouraj', href: '', icon: 'profile', home: false },
];

export const listedProfiles = profiles.filter((profile) => profile.href);
export const homeProfiles = listedProfiles.filter((profile) => profile.home);
export const footProfiles = listedProfiles.filter((profile) => profile.home || profile.foot);
