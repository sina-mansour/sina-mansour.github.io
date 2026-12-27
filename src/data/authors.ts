// AUTHORS: the full list of authors of each publication, as the registries
// (Crossref, DataCite) give it. authors.json is written by
// code/scripts/fill_authorship_claude.py in the control repository; its keys
// are entry addresses without the first slash (`publication/2021-04-01`).
// A publication without a list simply shows none.

import lists from './authors.json';
import { site } from './site';

const all = lists as Record<string, string[]>;

export interface AuthorLine {
  names: string[];
  // Positions shown while the list is folded, in order; the others hide behind dots.
  shown: number[];
  self: number;
}

const WHOLE = 8; // up to this many people are all shown
const FIRST = 3;
const LAST = 2;
// A consortium in the list is not a person: the names shown are people's,
// so the last author shown is the last person, and consortia stay behind
// the dots.
const GROUP = /\b(Initiative|Consortium|Study|Collaboration|Investigators)\b/;

export function authorsOf(address: string): AuthorLine | undefined {
  const names = all[address.replace(/^\//, '')];
  if (!names?.length) return undefined;
  const self = names.indexOf(site.name);
  // Consortia are set aside: what counts is the number of people.
  const people = names.map((_, index) => index).filter((index) => !GROUP.test(names[index]));
  const shown = new Set<number>();
  if (people.length <= WHOLE) {
    for (const index of people.length ? people : names.keys()) shown.add(index);
  } else {
    for (const index of people.slice(0, FIRST)) shown.add(index);
    for (const index of people.slice(-LAST)) shown.add(index);
    if (self >= 0) shown.add(self);
  }
  return { names, shown: [...shown].sort((a, b) => a - b), self };
}
