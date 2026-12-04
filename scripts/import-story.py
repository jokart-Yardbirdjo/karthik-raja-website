#!/usr/bin/env python3
"""Copy a finished story from the writing project into src/stories/<slug>.html,
removing the writer's draft tools (draft marks, the toggle button and its script).
Usage: python3 scripts/import-story.py <story.html> <slug>
Photos are not copied: story-images/<name>-NNN.jpg references are swapped for the
SmugMug photo with the same number at build time."""
import re, sys, pathlib

src, slug = sys.argv[1], sys.argv[2]
html = pathlib.Path(src).read_text(encoding='utf-8')
html = re.sub(r'<body class="show-guesses">', '<body>', html)
html = re.sub(r'\s+title="Draft text, check"', '', html)
html = re.sub(r'\bclass="guess"\s*', '', html)
html = re.sub(r'(class="[^"]*?)\s*\bguess\b([^"]*")', r'\1\2', html)
html = re.sub(r'<button class="drafttoggle"[^>]*>.*?</button>\s*', '', html, flags=re.S)
html = re.sub(r'\n\s*// draft marks toggle.*?(?=\n\}\)\(\);)', '', html, flags=re.S)
out = pathlib.Path(__file__).resolve().parent.parent / 'src' / 'stories' / f'{slug}.html'
out.write_text(html, encoding='utf-8')
left = [w for w in ('show-guesses', 'drafttoggle"', 'draftBtn', 'Draft text') if w in html.split('<style>')[-1].split('</style>')[-1]]
print(f'wrote {out}', '| leftover draft bits: ' + ', '.join(left) if left else '| clean')
