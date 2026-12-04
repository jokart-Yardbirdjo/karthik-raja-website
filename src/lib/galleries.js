import collections from '../data/galleries.json';
import stories from '../data/stories.json';

// Photo metadata (captions, camera settings, sizes) per story, keyed by story slug.
const photoFiles = import.meta.glob('../data/photos/*.json', { eager: true });
const meta = {};
for (const mod of Object.values(photoFiles)) {
  const d = mod.default ?? mod;
  meta[d.story] = { country: d.country, byN: Object.fromEntries(d.photos.map((p) => [p.n, p])) };
}

export const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export function photo(collection, gallery, entry) {
  const m = meta[collection.story]?.byN[entry.n] ?? {};
  return {
    ...m,
    ...entry,
    placeFull: m.place ? `${m.place}, ${meta[collection.story].country}` : collection.title,
    buy: `${gallery.smugmugUrl}/i-${entry.id}`,
    storyHref: entry.chapter ? `${base}/stories/${collection.story}/#${entry.chapter}` : null,
  };
}

export function cover(collection, n) {
  return meta[collection.story]?.byN[n];
}

export function storyFor(collection) {
  return stories.find((s) => s.slug === collection.story);
}

export { collections };
