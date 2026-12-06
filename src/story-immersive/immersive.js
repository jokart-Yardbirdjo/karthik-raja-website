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
})();
