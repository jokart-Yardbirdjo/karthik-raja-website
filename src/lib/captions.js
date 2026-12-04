// Some SmugMug captions carry photo-review notes after the description: a [Critique]
// section, ratings, comparisons with other files. Pages show only the description.
import filter from '../data/caption-filter.json';

const judge = new RegExp(filter.pattern, 'i');

export function cleanCaption(text) {
  const head = (text || '').split(/\[critique\]|critique:/i)[0].trim();
  const seen = new Set();
  return head.split(/(?<=[.!])(?<!St\.)\s+/)
    .filter((s) => s && !judge.test(s))
    .filter((s) => { const k = s.toLowerCase().slice(0, 40); return !seen.has(k) && seen.add(k); })
    .join(' ')
    .replace(/\s+\?\s+|\s+--\s+/g, ', ');
}
