// Fetches the latest Instagram posts for the home page strip, at build time.
// Uses the official Instagram API with Unified Login: INSTAGRAM_TOKEN is a system-user
// access token from Karthik's Meta business portfolio. It does not expire.
// Each post's picture is downloaded into public/instagram/, so the live site serves
// its own copies: visitors' browsers never load anything from Instagram or Meta.
// Writes src/data/instagram.json. Without a token, or if Instagram fails, it writes
// nothing and the home page shows the plain "Follow on Instagram" link instead.
// It never fails the build.
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';

const TOKEN = process.env.INSTAGRAM_TOKEN;
const COUNT = 6;
const MAX = 1080; // longest side of the saved copy; tiles are small, and full-size originals stay off the site
const API = 'https://graph.facebook.com/v26.0';
// Optional: the Instagram account's id. Without it, the account assigned to the token
// whose username matches site.json's Instagram handle is used.
const IG_ID = process.env.INSTAGRAM_USER_ID;
const imgDir = new URL('../public/instagram/', import.meta.url);
const dataFile = new URL('../src/data/instagram.json', import.meta.url);

async function get(url) {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(url);
    if (r.ok) return r;
    // Instagram's error body names the problem (expired token and the like) but never echoes the token.
    const why = await r.text().then((t) => { try { return JSON.parse(t).error?.message || t; } catch { return t; } }, () => '');
    if (attempt >= 3 || (r.status < 500 && r.status !== 429)) throw new Error(`Instagram answered ${r.status}: ${String(why).slice(0, 200)}`);
    await new Promise((res) => setTimeout(res, 1500 * attempt));
  }
}

// First line of the caption, without hashtags or mentions, for alt text and the hover line.
function short(caption = '') {
  const line = caption.split('\n').map((s) => s.trim()).find((s) => s && !/^[#@.\s]+$/.test(s) && !s.startsWith('#')) || '';
  return line.replace(/(^|\s)[#@][\w.]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 140);
}

// Shrinks each picture to MAX px on its longest side. Without sharp, only small files are kept.
let sharp = null;
try { sharp = (await import('sharp')).default; } catch {}
async function shrink(buf) {
  if (sharp) return sharp(buf).rotate().resize(MAX, MAX, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  if (buf.length > 400_000) throw new Error('picture too large to keep without resizing (sharp is not installed)');
  return buf;
}

async function main() {
  if (!TOKEN) { console.log('[instagram] no INSTAGRAM_TOKEN, skipping (home page shows the follow link only)'); return; }
  const api = (path, params = {}) => {
    const u = new URL(`${API}/${path}`);
    for (const [k, v] of Object.entries({ ...params, access_token: TOKEN })) u.searchParams.set(k, String(v));
    return u;
  };
  let id = IG_ID;
  if (!id) {
    // A system-user token's /me is the system user, not the Instagram account, so find the account:
    // first the accounts assigned to it, else the Instagram accounts the token's permissions name.
    const site = JSON.parse(await readFile(new URL('../src/data/site.json', import.meta.url), 'utf8'));
    const handle = (site.instagram?.handle || '').toLowerCase();
    let accts = [];
    try { accts = (await (await get(api('me/assigned_instagram_accounts', { fields: 'id,username' }))).json()).data || []; } catch {}
    if (!accts.length) {
      const dbg = (await (await get(api('debug_token', { input_token: TOKEN }))).json()).data || {};
      const ids = [...new Set((dbg.granular_scopes || []).filter((g) => /^instagram_/.test(g.scope)).flatMap((g) => g.target_ids || []))];
      for (const x of ids) {
        try { accts.push(await (await get(api(x, { fields: 'id,username' }))).json()); } catch {}
      }
    }
    const acct = accts.find((a) => (a.username || '').toLowerCase() === handle) || (accts.length === 1 ? accts[0] : null);
    if (!acct) throw new Error(`the token has no Instagram account @${handle} (found ${accts.map((a) => '@' + a.username).join(', ') || 'none'}); set INSTAGRAM_USER_ID`);
    id = acct.id;
    console.log(`[instagram] using @${acct.username} (${id})`);
  }
  const u = api(`${id}/media`);
  u.searchParams.set('fields', 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp');
  u.searchParams.set('limit', String(COUNT * 2));
  const list = (await (await get(u)).json()).data || [];

  await rm(imgDir, { recursive: true, force: true });
  await mkdir(imgDir, { recursive: true });
  const posts = [];
  for (const m of list) {
    if (posts.length >= COUNT) break;
    // Videos and reels use their cover frame; reels with licensed music may have no media_url at all.
    const src = m.media_type === 'VIDEO' ? m.thumbnail_url : m.media_url;
    if (!src || !m.permalink) continue;
    try {
      const r = await get(src);
      if (!/^image\//.test(r.headers.get('content-type') || '')) continue;
      const file = `${m.id}.jpg`;
      await writeFile(new URL(file, imgDir), await shrink(Buffer.from(await r.arrayBuffer())));
      posts.push({
        id: m.id,
        type: m.media_type, // IMAGE, CAROUSEL_ALBUM or VIDEO
        img: `instagram/${file}`,
        url: m.permalink,
        date: m.timestamp,
        text: short(m.caption),
        alt: short(m.caption) || 'Photograph on Instagram',
      });
    } catch (e) {
      console.warn(`::warning::[instagram] skipped one post: ${e.message}`);
    }
  }
  if (!posts.length) throw new Error('no posts with a picture came back');
  await writeFile(dataFile, JSON.stringify({ fetched: new Date().toISOString(), posts }, null, 1) + '\n');
  console.log(`[instagram] ${posts.length} latest posts saved`);
}

main().catch((e) => console.warn(`::warning::[instagram] ${e.message}. The home page shows the follow link only.`));
