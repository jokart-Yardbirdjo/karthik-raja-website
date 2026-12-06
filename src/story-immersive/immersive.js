// Immersive reading, added to every story by src/pages/stories/[slug].astro.
(() => {
  const root = document.documentElement;
  root.classList.add('imm');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const io = (fn, opts) => new IntersectionObserver((es) => es.forEach(fn), opts);

  // Titles rise word by word: wrap each word of the text in a span.
  const split = (el) => {
    let i = 0;
    const walk = (node) => {
      for (const n of [...node.childNodes]) {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) return frag.append(part);
            const s = document.createElement('span');
            s.className = 'w'; s.style.setProperty('--i', i++); s.textContent = part;
            frag.append(s);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      }
    };
    walk(el);
    el.classList.add('w-rise');
  };
  const titles = [...document.querySelectorAll('.hero h1, .chapter h2, .part-t')];
  titles.forEach(split);
  const hero = document.querySelector('.hero');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    hero?.classList.add('lit');
    hero?.querySelector('h1')?.classList.add('lit');
  }));
  const seeTitle = io((e) => { if (e.isIntersecting) { e.target.classList.add('lit'); seeTitle.unobserve(e.target); } }, { rootMargin: '0px 0px -12% 0px' });
  titles.forEach((t) => t.closest('.hero') || seeTitle.observe(t));

  // Pinned chapter openers: --p runs 0 to 1 while the opener scrolls past.
  const pinned = [...document.querySelectorAll('.ch-scrolly')];
  const live = new Set();
  const seePinned = io((e) => e.isIntersecting ? live.add(e.target) : live.delete(e.target));
  pinned.forEach((el) => seePinned.observe(el));
  let queued = false;
  const frame = () => {
    queued = false;
    const vh = innerHeight;
    for (const el of live) {
      const r = el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh)));
      el.style.setProperty('--p', p.toFixed(3));
    }
  };
  if (!still) {
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(frame); } }, { passive: true });
    addEventListener('resize', frame);
    frame();
  }

  // Lights down while a full-width photograph holds the middle of the screen.
  const lit = new Set();
  const seeFull = io((e) => {
    e.target.classList.toggle('lit', e.isIntersecting);
    e.isIntersecting ? lit.add(e.target) : lit.delete(e.target);
    document.body.classList.toggle('lights-down', lit.size > 0);
  }, { rootMargin: '-30% 0px -30% 0px' });
  document.querySelectorAll('.f-full').forEach((f) => seeFull.observe(f));

  // Camera settings on hover, for pointers that can hover.
  if (matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('main img[data-x]').forEach((img) => {
      if (img.closest('.ch-open, .toc')) return;
      const wrap = document.createElement('span');
      wrap.className = 'ph';
      img.replaceWith(wrap);
      const chip = document.createElement('span');
      chip.className = 'ph-x';
      chip.textContent = img.dataset.x;
      wrap.append(img, chip);
    });
  }
  // Maps: Leaflet and map tiles load only when a map comes near the screen.
  const maps = [...document.querySelectorAll('.map[data-pts], .map[data-route]')];
  if (maps.length) {
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    let leaflet;
    const load = () => leaflet ??= new Promise((ok, fail) => {
      const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', integrity: 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=', crossOrigin: '' });
      const js = Object.assign(document.createElement('script'), { src: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js', integrity: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=', crossOrigin: '', onload: () => ok(window.L), onerror: fail });
      document.head.append(css, js);
    });
    const showPhoto = (n) => {
      const img = document.querySelector(`main img[data-n="${n}"]`);
      const fig = img?.closest('figure, .ch-open');
      if (!fig) return;
      fig.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' });
      fig.classList.remove('flash'); void fig.offsetWidth; fig.classList.add('flash');
    };
    const draw = (L, el) => {
      const map = L.map(el, { scrollWheelZoom: false, zoomControl: true, attributionControl: true });
      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        subdomains: 'abcd', maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
      }).addTo(map);
      map.attributionControl.setPrefix(false);
      const marks = [];
      if (el.dataset.route) {
        const stops = JSON.parse(el.dataset.route);
        L.polyline(stops.map((s) => [s[0], s[1]]), { color: '#c2522d', weight: 2, dashArray: '4 6', opacity: .8 }).addTo(map);
        stops.forEach(([lat, lng, i, title, id]) => {
          const m = L.marker([lat, lng], { icon: L.divIcon({ className: 'pin-n', html: String(i), iconSize: null }), title, riseOnHover: true }).addTo(map);
          m.on('click', () => { location.hash = id; });
          marks.push([lat, lng]);
        });
      } else {
        JSON.parse(el.dataset.pts).forEach(([lat, lng, n, title, place]) => {
          const m = L.circleMarker([lat, lng], { radius: 7, color: '#fff', weight: 2, fillColor: '#c2522d', fillOpacity: 1 }).addTo(map);
          const box = document.createElement('div');
          box.innerHTML = `<b>${esc(title)}</b>${place ? `<small>${esc(place)}</small>` : ''}<button type="button">See the photo</button>`;
          box.querySelector('button').onclick = () => showPhoto(n);
          m.bindPopup(box);
          marks.push([lat, lng]);
        });
      }
      map.fitBounds(L.latLngBounds(marks).pad(.25), { maxZoom: el.closest('.one') ? 14 : 16 });
    };
    const seeMap = io((e) => {
      if (!e.isIntersecting) return;
      seeMap.unobserve(e.target);
      load().then((L) => draw(L, e.target)).catch(() => e.target.closest('.ch-map, .route')?.remove());
    }, { rootMargin: '600px 0px' });
    maps.forEach((m) => seeMap.observe(m));
  }
})();
