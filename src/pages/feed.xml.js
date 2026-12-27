import rss from '@astrojs/rss';
import { allItems, kindLabels, summary } from '../lib/content';
import { site } from '../data/site';

// FEED: publications, talks and posters, newest first.
export async function GET(context) {
  const items = await allItems();
  return rss({
    title: site.name,
    description: site.description,
    site: context.site,
    trailingSlash: false,
    items: items
      .filter((item) => item.entry)
      .map((item) => ({
        title: item.title,
        link: item.href,
        pubDate: item.date,
        description: `${kindLabels[item.kind].one} · ${item.venue}. ${summary(item.excerpt || item.entry.body, 300)}`,
      })),
  });
}
