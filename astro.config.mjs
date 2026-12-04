import { defineConfig } from 'astro/config';

// Hosted on GitHub Pages. Until the custom domain is connected the site lives
// under /karthik-raja-website/. When the domain is live, set `site` to it and
// remove `base`.
export default defineConfig({
  output: 'static',
  site: 'https://jokart-yardbirdjo.github.io',
  base: '/karthik-raja-website',
  trailingSlash: 'always',
});
