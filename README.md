# sina-mansour.github.io

The source of my personal academic website: <https://sina-mansour.github.io/>

It is a static site built with [Astro](https://astro.build/) and served by GitHub Pages.

## Where things are

| Path | Holds |
|---|---|
| `_publications/`, `_talks/`, `_teaching/` | One Markdown file for each publication, talk and teaching entry |
| `src/pages/` | The pages: home, Research, Resources, Network, Online, About |
| `src/content/about/` | The sections of the About page |
| `src/data/` | Profile links, tags, the Resources entries and the data behind the Network page |
| `src/layouts/`, `src/components/`, `src/styles/`, `src/scripts/` | Layout, styles and scripts |
| `images/`, `files/`, `public/` | Files served as they are |

## Building

Needs Node 22.12 or later; the published build uses Node 24.

```
npm ci
npm run dev      # a local copy that follows changes
npm run build    # the site, with its search index, in dist/
```

A push to `master` builds the site and publishes it (`.github/workflows/pages.yml`). A push to `preview` only builds. Once a month a second workflow follows the site's links and reports broken ones.

## Licence

The code is under the MIT License and the texts under CC BY 4.0; pictures and material from publications are not covered. The details are in [LICENSE](LICENSE).

## History

Until December 2026 the site was built with Jekyll from the [Academic Pages](https://academicpages.github.io/) template. That version is kept as the tag `jekyll-final`.
