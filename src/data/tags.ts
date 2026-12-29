// TAGS: the tags shown on the Research tab.
//
// The vocabulary is tags.json: each tag has an id (kept for good once in
// use, since addresses carry it), a short label, a group, and `about`, one
// sentence that says when the tag applies. Which item carries which tags is
// item-tags.json, keyed by the item's address without its leading slash.
// Nothing else decides an item's tags.

import vocabulary from './tags.json';
import assignments from './item-tags.json';

export interface Tag {
  id: string;
  label: string;
  group: string;
  about: string;
}

export const tagGroups: string[] = vocabulary.groups;
export const tags: Tag[] = vocabulary.tags;
export const tagById = new Map(tags.map((tag) => [tag.id, tag]));

const assigned = assignments as Record<string, string[]>;
const warned = new Set<string>();

// The tags of the item at `href` (such as /publication/2023-12-01), in the order of the vocabulary.
export function tagsOf(href: string): Tag[] {
  const key = href.replace(/^\//, '');
  const ids = assigned[key];
  if (!ids) {
    if (!warned.has(key)) console.warn(`[tags] no tags assigned to ${key} in src/data/item-tags.json`);
    warned.add(key);
    return [];
  }
  for (const id of ids) {
    if (!tagById.has(id) && !warned.has(`${key} ${id}`)) {
      console.warn(`[tags] ${key} carries the unknown tag "${id}"`);
      warned.add(`${key} ${id}`);
    }
  }
  return tags.filter((tag) => ids.includes(tag.id));
}
