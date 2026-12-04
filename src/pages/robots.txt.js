// Search engines read this only at the root of a domain, so it takes effect once
// the custom domain is connected. Until then the sitemap link in each page's head does the job.
import { siteUrl } from '../lib/galleries.js';

export function GET() {
  return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`, { headers: { 'Content-Type': 'text/plain' } });
}
