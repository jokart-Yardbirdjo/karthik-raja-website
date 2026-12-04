// Search index for /search/: stories, their chapters, galleries and every photograph.
// Built with the site, so it always matches what is published.
import stories from '../data/stories.json';
import { collections, storyPhoto, base } from '../lib/galleries.js';
import { storyHtml, storyChapters } from '../lib/stories.js';

const plain = (html) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"')
  .replace(/\s+/g, ' ').trim();
// Unique words only: enough to match on, much smaller than the full text.
const words = (text) => [...new Set(text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .match(/[a-z0-9']{2,}/g) || [])].join(' ');

export function GET() {
  const items = [];
  for (const s of stories) {
    const cover = typeof s.cover === 'number' ? storyPhoto(s.slug, s.cover) : null;
    const html = storyHtml[s.slug] || '';
    items.push({ t: 'story', title: s.title, sub: `${s.place} · ${s.dates}`, desc: s.dek, url: `${base}/stories/${s.slug}/`,
      img: cover?.thumb, words: words(`${s.title} ${s.place} ${s.dek}`) });
    // One entry per chapter, matched on its full text.
    const { chapters } = storyChapters(s.slug);
    chapters.forEach((ch, i) => {
      const start = html.indexOf(`<section class="chapter" id="${ch.id}"`);
      const nextAt = i + 1 < chapters.length ? html.indexOf(`<section class="chapter" id="${chapters[i + 1].id}"`) : html.indexOf('</main>', start);
      const text = plain(html.slice(start, nextAt > -1 ? nextAt : undefined));
      const n = (html.slice(start, nextAt).match(/data-n="(\d+)"/) || [])[1];
      items.push({ t: 'chapter', title: ch.title, sub: `${s.title} · ${s.place}`, url: `${base}/stories/${s.slug}/#${ch.id}`,
        img: n ? storyPhoto(s.slug, +n)?.thumb : undefined, words: words(`${ch.title} ${text}`) });
    });
  }
  for (const c of collections) {
    items.push({ t: 'collection', title: `${c.title} galleries`, sub: `${c.galleries.length} galleries · ${c.total} photographs`,
      url: `${base}/galleries/${c.slug}/`, img: c.cover?.thumb, words: words(`${c.title} ${c.galleries.map((g) => g.title).join(' ')}`) });
    for (const g of c.galleries) {
      items.push({ t: 'gallery', title: g.title, sub: `${c.title} · ${g.photos.length} photographs`, url: `${base}/galleries/${c.slug}/${g.slug}/`,
        img: g.cover?.thumb, words: words(`${g.title} ${c.title} ${g.description}`) });
      for (const p of g.photos) {
        items.push({ t: 'photo', title: p.title, sub: p.place, url: `${base}/galleries/${c.slug}/${g.slug}/#p-${p.key}`, img: p.thumb,
          words: words(`${p.title} ${p.place} ${c.title} ${g.title} ${p.caption} ${(p.keywords || []).join(' ')}`) });
      }
    }
  }
  return new Response(JSON.stringify(items), { headers: { 'Content-Type': 'application/json' } });
}
