import { defineConfig } from 'astro/config';

// Hosted on GitHub Pages at the custom domain karthikraja.photography
// (DNS in Squarespace; custom domain set in the repo's Pages settings).
export default defineConfig({
  output: 'static',
  site: 'https://karthikraja.photography',
  trailingSlash: 'always',
});
