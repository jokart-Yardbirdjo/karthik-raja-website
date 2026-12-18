// Fetches the latest Instagram posts for the home page strip, at build time.
// Uses the official Instagram API (Instagram Login) with the INSTAGRAM_TOKEN secret.
// Each post's picture is downloaded into public/instagram/, so the live site serves
// its own copies: visitors' browsers never load anything from Instagram or Meta.
// Writes src/data/instagram.json. Without a token, or if Instagram fails, it writes
// nothing and the home page shows the plain "Follow on Instagram" link instead.
// It never fails the build.
import { writeFile, mkdir, rm } from 'node:fs/promises';

const TOKEN = process.env.INSTAGRAM_TOKEN;
const COUNT = 6;
const API = 'https://graph.instagram.com';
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

async function main() {
  if (!TOKEN) { console.log('[instagram] no INSTAGRAM_TOKEN, skipping (home page shows the follow link only)'); return; }
  const u = new URL(`${API}/me/media`);
  u.searchParams.set('fields', 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,alt_text');
  u.searchParams.set('limit', String(COUNT * 2));
  u.searchParams.set('access_token', TOKEN);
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
      await writeFile(new URL(file, imgDir), Buffer.from(await r.arrayBuffer()));
      posts.push({
        id: m.id,
        type: m.media_type, // IMAGE, CAROUSEL_ALBUM or VIDEO
        img: `instagram/${file}`,
        url: m.permalink,
        date: m.timestamp,
        text: short(m.caption),
        alt: m.alt_text || short(m.caption) || 'Photograph on Instagram',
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
