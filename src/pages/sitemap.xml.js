// Lists every page for search engines. Built with the site, so it always matches what is published.
import stories from '../data/stories.json';
import { collections, siteUrl } from '../lib/galleries.js';

export function GET() {
  const day = (iso) => (iso || '').slice(0, 10);
  const pages = [
    { loc: '/' }, { loc: '/stories/' }, { loc: '/galleries/' }, { loc: '/about/' },
    ...stories.map((s) => ({ loc: `/stories/${s.slug}/`, mod: day(s.published) })),
    ...collections.flatMap((c) => [
      { loc: `/galleries/${c.slug}/` },
      ...c.galleries.map((g) => ({ loc: `/galleries/${c.slug}/${g.slug}/` })),
    ]),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages
    .map((p) => `  <url><loc>${siteUrl}${p.loc}</loc>${p.mod ? `<lastmod>${p.mod}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml' } });
}
