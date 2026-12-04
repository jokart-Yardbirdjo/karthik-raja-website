# Karthik Raja · travel stories and photographs

Static site built with [Astro](https://astro.build).

## Sections
- **Home** (`src/pages/index.astro`): rotating hero and three doors: Stories, Galleries, Shop.
- **Stories** (`src/pages/stories/`): list from `src/data/stories.json`. Each story is a hand-made page in
  `src/stories/<slug>.html`, rendered by `src/pages/stories/[slug].astro`.
- **Galleries** (`src/pages/galleries/`): one collection per SmugMug folder listed in `src/data/collections.json`.
- **Shop**: links to the SmugMug shop (`shopUrl` in `src/data/site.json`).

## Photos come from SmugMug
No photographs are stored in this repository. `scripts/fetch-smugmug.mjs` reads each collection's
SmugMug folder (galleries, photos, sizes, captions, camera data) into `src/data/smugmug/<slug>.json`.
- The deploy workflow runs it before every build, and daily, using the `SMUGMUG_API_KEY` repository secret,
  so new uploads and caption edits in SmugMug appear on the site within a day.
- The "Save SmugMug snapshot" workflow refreshes the saved snapshot on working branches for previews.
- Titles are read as "Title, Place, Country". A leading "Story NNN — " in a caption is dropped.
- Photo numbers come from the file name (`Mauritius 2026-14.jpg` is photo 14). Stories refer to photos by number:
  `story-images/<name>-014.jpg` in a story's HTML is swapped for photo 14 from SmugMug at build time.
- `src/data/chapters/<story>.json` maps photo numbers to story chapters, for links between galleries and the story.

## Adding a story
1. Upload its photos to a SmugMug folder, one gallery per part of the trip.
2. Add the folder to `src/data/collections.json` and the story HTML to `src/stories/<slug>.html`.
3. Add an entry to `src/data/stories.json` (slug, title, place, dates, `trip` = the first day of the trip as YYYY-MM-DD, published, dek, cover photo number, coverAlt, chapters). Stories, the home page and the galleries list the newest trip first, by `trip`.
4. Preview, get approval, then merge to `main`.

## Run locally
```
npm install
npm run dev
```
