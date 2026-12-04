import { defineConfig } from 'astro/config';

// Static site. Set `site` to the real domain once it is connected.
export default defineConfig({
  output: 'static',
  trailingSlash: 'always',
});
