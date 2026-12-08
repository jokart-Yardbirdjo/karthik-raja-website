// Google Analytics 4 tag, added to every page when site.json analytics.googleMeasurementId is set.
import site from '../data/site.json';

const id = (site.analytics?.googleMeasurementId || '').trim();

export const analyticsHead = /^G-[A-Z0-9]+$/i.test(id)
  ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${id}');</script>`
  : '';
