// Galleries come straight from SmugMug: src/data/smugmug/<slug>.json is written by
// scripts/fetch-smugmug.mjs before each build. Photos are served from SmugMug, never from this repo.
import config from '../data/collections.json';
import stories from '../data/stories.json';
import site from '../data/site.json';

const snapshots = {};
for (const [path, mod] of Object.entries(import.meta.glob('../data/smugmug/*.json', { eager: true })))
  snapshots[path.split('/').pop().replace('.json', '')] = mod.default ?? mod;
import { storyChapters } from './stories.js';
import { cleanCaption } from './captions.js';

export const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export const siteUrl = (import.meta.env.SITE || '').replace(/\/$/, '') + base;
// Largest size shown is X4 (2048 px), see scripts/smugmug-normalize.mjs.
const ORDER = ['S', 'M', 'L', 'XL', 'X2', 'X3', 'X4'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function when(iso) {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(iso || '');
  if (!m) return '';
  const h = +m[4];
  return `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}, ${h % 12 || 12}:${m[5]} ${h < 12 ? 'am' : 'pm'}`;
}

function camera(x) {
  const body = x.model && x.make && !x.model.toLowerCase().includes(x.make.toLowerCase()) ? `${x.make} ${x.model}` : x.model;
  const pretty = (body || '').replace(/^LEICA /, 'Leica ');
  return [pretty, x.focal, x.aperture, x.shutter, x.iso].filter(Boolean).join(' · ');
}

// Picks the smallest SmugMug size at least `min` pixels wide (or the largest there is).
function sized(sizes, min) {
  const have = ORDER.filter((k) => sizes[k]);
  const k = have.find((k) => sizes[k][1] >= min) ?? have.at(-1);
  return sizes[k][0];
}

function toPhoto(img, album, c, slug) {
  // SmugMug titles read "Title, Place, Country" (a trailing year is dropped).
  const [title, ...rest] = img.title.replace(/,?\s+\d{4}$/, '').split(', ');
  const chapter = c.story ? storyChapters(c.story).byN[img.n] : undefined;
  const srcset = ORDER.filter((k) => img.sizes[k]).map((k) => `${img.sizes[k][0]} ${img.sizes[k][1]}w`).join(', ');
  return {
    n: img.n, key: img.key, title: title || c.title, place: rest.join(', ') || c.title,
    caption: c.cleanCaptions ? cleanCaption(img.caption) : img.caption, camera: camera(img.exif), time: when(img.exif.taken),
    keywords: (img.keywords || []).filter((k) => !/^(hero|printready|instagram|stock potential|story essential|wanderlust)$/i.test(k)),
    w: img.w, h: img.h, srcset,
    thumb: sized(img.sizes, 600), src: sized(img.sizes, 1600), full: sized(img.sizes, 2000),
    buy: `${img.webUri}/buy`, chapter, share: `${siteUrl}/galleries/${c.slug}/${slug}/#p-${img.key}`, storyHref: chapter && chapter !== 'top' ? `${base}/stories/${c.story}/#${chapter}` : null,
  };
}

const slugOf = (urlName, prefix) => urlName.replace(new RegExp(`^${prefix}-`, 'i'), '').toLowerCase();
// A collection lists either a SmugMug folder or its albums ({ path, slug }) in order.
const slugFor = (c, a) => c.albums?.find((x) => x.path.split('/').pop() === a.urlName)?.slug ?? slugOf(a.urlName, c.title);

// Photo numbers come from file names. Where a trip has several file series that each
// start at 1, `numberOffsets` ({ "file name prefix": offset }) keeps them unique.
const renumber = (c, img) => {
  const hit = Object.entries(c.numberOffsets || {}).find(([prefix]) => img.file.startsWith(prefix));
  return hit && img.n != null ? { ...img, n: img.n + hit[1] } : img;
};

// Newest trip first, by the trip date of each collection's story.
const tripOf = (c) => stories.find((s) => s.slug === c.story)?.trip ?? '';
export const collections = [...config].sort((a, b) => tripOf(b).localeCompare(tripOf(a))).filter((c) => snapshots[c.slug]).map((c) => {
  const snap = snapshots[c.slug];
  const galleries = snap.albums.filter((a) => a.images.length).map((a) => {
    const slug = slugFor(c, a);
    const photos = a.images.map((img) => toPhoto(renumber(c, img), a, c, slug));
    return { slug, title: a.title, description: a.description, smugmugUrl: a.webUri, photos, cover: photos[0] };
  });
  const all = galleries.flatMap((g) => g.photos);
  const byN = Object.fromEntries(all.filter((p) => p.n != null).map((p) => [p.n, p]));
  return { ...c, galleries, all, byN, total: all.length, cover: byN[c.cover] ?? all[0],
    smugmugUrl: c.folder ? site.smugmugSite + c.folder : galleries[0]?.smugmugUrl };
});

export function storyFor(collection) {
  return stories.find((s) => s.slug === collection.story);
}

// Photo n of a story's trip, for pages that feature specific pictures.
export function storyPhoto(storySlug, n) {
  return collections.find((c) => c.story === storySlug)?.byN[n];
}
