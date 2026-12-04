// Fetches each collection's SmugMug folder (albums, photos, image sizes, camera data)
// into src/data/smugmug/<slug>.json. Runs before every build on GitHub Actions.
// Needs SMUGMUG_API_KEY; without it, or if SmugMug is unreachable, the saved snapshot is used.
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { normalizeAlbum, normalizeImage, isPhoto } from './smugmug-normalize.mjs';

const KEY = process.env.SMUGMUG_API_KEY;
const USER = 'karthikraja';
const API = 'https://api.smugmug.com';
const dir = new URL('../src/data/smugmug/', import.meta.url);

async function get(path, params = {}) {
  const u = new URL(API + path);
  u.searchParams.set('APIKey', KEY);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v));
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(u, { headers: { Accept: 'application/json' } });
    if (r.ok) return r.json();
    if (attempt >= 4 || (r.status < 500 && r.status !== 429)) throw new Error(`SmugMug answered ${r.status} for ${path}`);
    await new Promise((res) => setTimeout(res, 1500 * attempt));
  }
}

async function albumImages(albumKey) {
  const out = [];
  for (let start = 1; ; start += 100) {
    const d = await get(`/api/v2/album/${albumKey}!images`, { start, count: 100, _expand: 'ImageSizeDetails,ImageMetadata' });
    const ex = d.Expansions || {};
    for (const img of d.Response.AlbumImage || []) {
      if (!isPhoto(img)) continue;
      const sd = ex[img.Uris?.ImageSizeDetails?.Uri]?.ImageSizeDetails;
      const md = ex[img.Uris?.ImageMetadata?.Uri]?.ImageMetadata;
      out.push(normalizeImage(img, sd, md));
    }
    if (!d.Response.Pages?.NextPage) break;
  }
  return out;
}

const collections = JSON.parse(await readFile(new URL('../src/data/collections.json', import.meta.url), 'utf8'));
await mkdir(dir, { recursive: true });
for (const c of collections) {
  const file = new URL(`${c.slug}.json`, dir);
  const saved = await access(file).then(() => true, () => false);
  if (!KEY) {
    if (!saved) throw new Error(`No SMUGMUG_API_KEY and no saved snapshot for ${c.slug}`);
    console.log(`[smugmug] ${c.slug}: no API key, using the saved snapshot`);
    continue;
  }
  try {
    let list;
    if (c.folder) list = (await get(`/api/v2/folder/user/${USER}${c.folder}!albums`, { count: 100 })).Response.Album || [];
    else list = await Promise.all(c.albums.map(async ({ path }) => {
      const a = (await get(`/api/v2/user/${USER}!urlpathlookup`, { urlpath: path })).Response.Album;
      if (!a) throw new Error(`No SmugMug gallery at ${path}`);
      return a;
    }));
    const albums = [];
    for (const a of list) albums.push(normalizeAlbum(a, await albumImages(a.AlbumKey)));
    await writeFile(file, JSON.stringify({ folder: c.folder, albums }, null, 1) + '\n');
    console.log(`[smugmug] ${c.slug}: ${albums.length} galleries, ${albums.reduce((n, a) => n + a.images.length, 0)} photos`);
  } catch (e) {
    if (!saved) throw e;
    console.warn(`::warning::[smugmug] ${c.slug}: ${e.message}. Using the saved snapshot.`);
  }
}

// Single photos used outside the galleries (the About page portrait and the like),
// listed by SmugMug image key in src/data/extras.json.
{
  const want = JSON.parse(await readFile(new URL('../src/data/extras.json', import.meta.url), 'utf8'));
  const file = new URL('extras.json', dir);
  if (KEY) {
    try {
      const out = {};
      for (const [name, key] of Object.entries(want)) {
        if (name.startsWith('_')) continue;
        const d = await get(`/api/v2/image/${key}-0`, { _expand: 'ImageSizeDetails,ImageMetadata' });
        const img = d.Response.Image, ex = d.Expansions || {};
        out[name] = normalizeImage(img, ex[img.Uris?.ImageSizeDetails?.Uri]?.ImageSizeDetails, ex[img.Uris?.ImageMetadata?.Uri]?.ImageMetadata);
      }
      await writeFile(file, JSON.stringify(out, null, 1) + '\n');
      console.log(`[smugmug] extras: ${Object.keys(out).length} photos`);
    } catch (e) {
      console.warn(`::warning::[smugmug] extras: ${e.message}. Using the saved snapshot if there is one.`);
    }
  }
}
