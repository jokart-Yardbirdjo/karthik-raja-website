// Reads the hand-made story pages in src/stories/ to find their chapters and
// which photograph (by number) appears in which chapter.
const files = import.meta.glob('../stories/*.html', { query: '?raw', import: 'default', eager: true });
export const storyHtml = Object.fromEntries(
  Object.entries(files).map(([p, html]) => [p.split('/').pop().replace('.html', ''), html]));

const decode = (s) => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const cache = {};

// { chapters: [{id, title}], byN: {n: chapterId} }. Photos in the cover before
// the first chapter count as 'top'; the contents drawer and closing pages are ignored.
export function storyChapters(slug) {
  if (cache[slug]) return cache[slug];
  const html = storyHtml[slug] || '';
  const heads = [...html.matchAll(/<section class="chapter" id="([^"]+)"(?: data-title="([^"]*)")?/g)];
  const chapters = heads.map((m) => ({ id: m[1], title: decode(m[2] || m[1]), at: m.index }));
  const heroAt = html.search(/<header class="hero"/);
  const endCandidates = ['<section class="gal-all"', '<section class="closing"'].map((s) => html.indexOf(s)).filter((i) => i > -1);
  const end = endCandidates.length ? Math.min(...endCandidates) : html.length;
  const byN = {};
  for (const m of html.matchAll(/data-n="(\d+)"/g)) {
    if (m.index > end || (heroAt > -1 && m.index < heroAt)) continue;
    const ch = chapters.filter((c) => c.at < m.index).at(-1);
    if (ch) byN[m[1]] ??= ch.id;
    else if (heroAt > -1) byN[m[1]] ??= 'top';
  }
  return (cache[slug] = { chapters: chapters.map(({ id, title }) => ({ id, title })), byN });
}
