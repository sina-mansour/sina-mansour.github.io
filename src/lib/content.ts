import { getCollection } from 'astro:content';
import { tagsOf, type Tag } from '../data/tags';
import { resources } from '../data/resources';

// ITEMS: publications, talks, posters, workshops and software as one list,
// newest first, each with its address, kind and tags. A workshop is a talk
// of an educational kind, so it counts as a talk too: it carries both kinds.
// Workshops come from two places: talks whose `type` is Workshop, and
// teaching entries whose `type` is Workshop or Hackathon. Software comes
// from the Resources tab's list (src/data/resources.ts) and has no page of
// its own: its row leads to that tab.

export type Kind = 'publication' | 'talk' | 'poster' | 'workshop' | 'software';

export const kindLabels: Record<Kind, { one: string; many: string }> = {
  publication: { one: 'Publication', many: 'Publications' },
  talk: { one: 'Talk', many: 'Talks' },
  poster: { one: 'Poster', many: 'Posters' },
  workshop: { one: 'Workshop', many: 'Workshops' },
  software: { one: 'Software', many: 'Software' },
};

export interface Item {
  id: string;
  collection: 'publications' | 'talks' | 'teaching' | 'resources';
  kind: Kind;
  kinds: Kind[];
  href: string;
  title: string;
  date: Date;
  year: number;
  // What to show for the date when only the year is known.
  when?: string;
  venue: string;
  location?: string;
  excerpt?: string;
  paperurl?: string;
  citation?: string;
  tags: Tag[];
  text: string;
  authorship?: Authorship;
  weight: number;
  // The Markdown entry behind the item; software has none.
  entry?: any;
}

// AUTHORSHIP: where the site's author stands in a publication's author list,
// and how long the list is. `author_position` and `author_count` in the front
// matter state it. Where they are missing it is read from the citation: a
// citation that lists every author gives both; one shortened with "et al."
// gives first author when it begins with the author's name, and otherwise
// nothing, which counts as a middle author of a list of unknown length.
export interface Authorship {
  position: 'first' | 'second' | 'last' | 'middle';
  count?: number;
  known: boolean;
}

const FAMILY_NAME = /Mansour/i;

function fromCitation(citation: string | undefined): Authorship {
  const unknown: Authorship = { position: 'middle', known: false };
  // The authors come first, up to the quoted title or the year in brackets.
  const authors = plain(citation)
    .replace(/<[^>]+>/g, '')
    .split(/\s["“(]/)[0];
  if (!authors) return unknown;
  if (/et al/i.test(authors)) {
    return /^\s*Mansour/i.test(authors) ? { position: 'first', known: true } : unknown;
  }
  const pieces = authors
    .replace(/\.\s*$/, '')
    .split(/,\s*/)
    .map((piece) => piece.replace(/^(and|&)\s+/, '').trim())
    .filter(Boolean);
  const at = pieces.findIndex((piece) => FAMILY_NAME.test(piece));
  if (at < 0) return unknown;
  // "Family, I., Family, I." takes two pieces for each author; "Family, Given,
  // Given Family, and Given Family" takes two for the first author only.
  const initials = /^([A-Z]\.\s?)+$/.test(pieces[1] || '');
  const count = initials ? Math.round(pieces.length / 2) : pieces.length - 1;
  const mine = initials ? Math.floor(at / 2) + 1 : Math.max(1, at);
  if (count < 1 || mine > count) return unknown;
  const position = mine === 1 ? 'first' : mine === count ? 'last' : mine === 2 ? 'second' : 'middle';
  return { position, count, known: true };
}

function authorshipOf(data: { author_position?: string; author_count?: number; citation?: string }): Authorship {
  const stated = data.author_position;
  if (stated === 'first' || stated === 'second' || stated === 'last' || stated === 'middle') {
    return { position: stated, count: data.author_count, known: true };
  }
  const read = fromCitation(data.citation);
  return { ...read, count: data.author_count ?? read.count };
}

// SELECTION WEIGHT: how likely a publication is to be shown on the home page.
// It is the product of two parts.
//   Recency: exp(-(age / 2.2)^2) with age in years, so about 0.81 after one
//   year, 0.44 after two, 0.16 after three, 0.04 after four and under 0.01
//   after five.
//   Authorship: 1 for first author, 0.7 for last, 0.6 for second; a middle
//   author gets 0.3 x (5 / authors)^0.7 for lists longer than five, so 0.18
//   among ten authors and 0.06 among fifty. An unknown length counts as 12.
export function selectionWeight(date: Date, authorship: Authorship, now = new Date()): number {
  const age = Math.max(0, (now.getTime() - date.getTime()) / (365.25 * 24 * 3600 * 1000));
  const recency = Math.exp(-((age / 2.2) ** 2));
  const share = { first: 1, last: 0.7, second: 0.6, middle: 0.3 }[authorship.position];
  const crowd = authorship.position === 'middle' ? Math.min(1, 5 / (authorship.count || 12)) ** 0.7 : 1;
  return recency * share * crowd;
}

const ENTITIES: Record<string, string> = {
  '&quot;': '"',
  '&amp;': '&',
  '&#39;': "'",
  '&lt;': '<',
  '&gt;': '>',
};

export function plain(text: string | undefined): string {
  return (text || '').replace(/&(quot|amp|#39|lt|gt);/g, (entity) => ENTITIES[entity]);
}

export function stripMarkup(text: string | undefined): string {
  return plain(text)
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#*_`>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function summary(text: string | undefined, length = 200): string {
  const clean = stripMarkup(text);
  if (clean.length <= length) return clean;
  return clean.slice(0, clean.lastIndexOf(' ', length)).replace(/[,;:.]$/, '') + '…';
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function monthYear(date: Date): string {
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function fullDate(date: Date): string {
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

function kindOf(type: string | undefined): Kind {
  const lowered = (type || '').toLowerCase();
  if (lowered === 'poster') return 'poster';
  if (lowered === 'workshop') return 'workshop';
  return 'talk';
}

let cache: Item[] | undefined;

export async function allItems(): Promise<Item[]> {
  if (cache) return cache;
  const publications = await getCollection('publications');
  const talks = await getCollection('talks');
  const teaching = await getCollection('teaching');
  const items: Item[] = [];
  for (const entry of publications) {
    const text = stripMarkup(`${entry.data.title} ${entry.data.excerpt || ''} ${entry.body || ''}`);
    items.push({
      id: entry.id,
      collection: 'publications',
      kind: 'publication',
      kinds: ['publication'],
      href: `/publication/${entry.id}`,
      title: plain(entry.data.title),
      date: entry.data.date,
      year: entry.data.date.getUTCFullYear(),
      venue: plain(entry.data.venue),
      excerpt: plain(entry.data.excerpt),
      paperurl: entry.data.paperurl,
      citation: entry.data.citation,
      tags: tagsOf(`/publication/${entry.id}`),
      text,
      authorship: authorshipOf(entry.data),
      weight: selectionWeight(entry.data.date, authorshipOf(entry.data)),
      entry,
    });
  }
  for (const entry of talks) {
    const text = stripMarkup(`${entry.data.title} ${entry.body || ''}`);
    const kind = kindOf(entry.data.type);
    items.push({
      id: entry.id,
      collection: 'talks',
      kind,
      kinds: kind === 'workshop' ? ['workshop', 'talk'] : [kind],
      href: `/talks/${entry.id}`,
      title: plain(entry.data.title),
      date: entry.data.date,
      year: entry.data.date.getUTCFullYear(),
      venue: plain(entry.data.venue),
      location: entry.data.location,
      tags: tagsOf(`/talks/${entry.id}`),
      text,
      weight: 0,
      entry,
    });
  }
  for (const entry of teaching) {
    if (!/^(workshop|hackathon)$/i.test(entry.data.type)) continue;
    const text = stripMarkup(`${entry.data.title} ${entry.body || ''}`);
    items.push({
      id: entry.id,
      collection: 'teaching',
      kind: 'workshop',
      kinds: ['workshop', 'talk'],
      href: `/teaching/${entry.id}`,
      title: plain(entry.data.title),
      date: entry.data.date,
      year: entry.data.date.getUTCFullYear(),
      venue: plain(entry.data.venue),
      location: entry.data.location,
      tags: tagsOf(`/teaching/${entry.id}`),
      text,
      weight: 0,
      entry,
    });
  }
  for (const resource of resources.find((group) => group.id === 'software')?.entries || []) {
    items.push({
      id: resource.id,
      collection: 'resources',
      kind: 'software',
      kinds: ['software'],
      href: '/resources/#software',
      title: resource.name,
      // Only the year is known: the item is placed at the end of its year.
      date: new Date(Date.UTC(resource.year, 11, 31)),
      year: resource.year,
      when: String(resource.year),
      venue: resource.text,
      tags: tagsOf(`/software/${resource.id}`),
      text: `${resource.name} ${resource.text}`,
      weight: 0,
    });
  }
  items.sort((a, b) => b.date.getTime() - a.date.getTime() || a.title.localeCompare(b.title));
  cache = items;
  return items;
}

// OLD ADDRESSES: `redirect_from` in an entry's front matter lists earlier
// addresses of the same work; each gets a small page that forwards to it.
export function forwards(entries: { id: string; data: { redirect_from?: string[] } }[], prefix: string) {
  const list: { from: string; to: string }[] = [];
  for (const entry of entries) {
    for (const old of entry.data.redirect_from || []) {
      if (old.startsWith(prefix)) list.push({ from: old.slice(prefix.length), to: `${prefix}${entry.id}` });
    }
  }
  return list;
}
