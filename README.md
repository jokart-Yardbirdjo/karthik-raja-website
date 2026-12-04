# Karthik Raja · travel stories and photographs

Static site built with [Astro](https://astro.build).

## Sections
- **Home** (`src/pages/index.astro`): latest story, story cards, link to Photos.
- **Stories** (`src/pages/stories/`): list of stories from `src/data/stories.json`.
  Each story is a self-contained page in `public/stories/<slug>/index.html` with its images in `story-images/`.
- **Photos** (`src/pages/photos/`): SmugMug galleries (being connected).

## Adding a story
1. Put the finished story at `public/stories/<slug>/index.html` with images in `public/stories/<slug>/story-images/`.
2. Add an entry to `src/data/stories.json` (slug, title, place, dates, published, dek, cover, coverSmall, coverAlt, photos).
3. Preview, get approval, then merge to `main`.

## Run locally
```
npm install
npm run dev
```
