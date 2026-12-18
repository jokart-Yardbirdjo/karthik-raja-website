// Three ways to read a story: Blog (the normal page), Magazine (pages you flip) and Text (words only).
// Added to every story by src/pages/stories/[slug].astro. Magazine and Text are built in the
// browser from the story page itself, so every story gets them with no extra markup.
// Page turning uses StPageFlip (page-flip on npm, MIT), loaded on demand as window.St.
(() => {
  const KEY = 'kr-read-mode';
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  // Titles are split into word spans by the immersive script; read them back as plain HTML.
  const clean = (el) => {
    if (!el) return '';
    const c = el.cloneNode(true);
    c.querySelectorAll('span.w').forEach((s) => s.replaceWith(s.textContent));
    return c.innerHTML.replace(/\s+/g, ' ').trim();
  };
  const txt = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');

  // ---------- 1. Read the story into a simple model ----------
  const img = (el) => el && {
    src: el.getAttribute('src'), srcset: el.getAttribute('srcset') || '', alt: el.getAttribute('alt') || '',
    w: +el.getAttribute('width') || 3, h: +el.getAttribute('height') || 2, x: el.dataset.x || '', buy: el.dataset.buy || '',
  };
  const cap = (fc) => {
    if (!fc) return null;
    const c = fc.cloneNode(true);
    const head = txt($('.cap-h', c)); const place = txt($('.cap-p', c));
    c.querySelectorAll('.cap-h,.cap-p').forEach((s) => s.remove());
    return { head, place, html: c.innerHTML.trim() };
  };
  const hero = $('header.hero');
  const story = {
    kicker: txt($('.kicker', hero)), title: clean($('h1', hero)), titleText: txt($('h1', hero)), dek: clean($('.dek', hero)),
    cover: img($('.hero-img', hero)), by: txt($('.ab-by')) || 'By Karthik Raja', when: txt($('.ab-when')),
    intro: $$('.standfirst .intro p').map((p) => p.innerHTML),
    blocks: [], galleries: [], closing: null,
  };
  const figOf = (f) => {
    const i = $('img', f);
    return i ? { t: 'fig', img: img(i), cap: cap($('figcaption', f)), kind: f.classList.contains('f-pano') ? 'pano' : f.classList.contains('f-full') ? 'full' : (+i.getAttribute('height') > +i.getAttribute('width') * 1.05) ? 'tall' : 'col' } : null;
  };
  for (const el of $$('main > *')) {
    if (el.classList.contains('part')) {
      story.blocks.push({ t: 'part', num: txt($('.part-num', el)), title: clean($('.part-t', el)), sub: clean($('.part-sub', el)) });
      continue;
    }
    if (!el.matches('section.chapter')) continue;
    const head = $('header', el);
    const ch = {
      t: 'chapter', id: el.id, num: txt($('.ch-num', head)), day: txt($('.ch-day', head)), title: clean($('h2', head)), titleText: txt($('h2', head)),
      date: txt($('.ch-date', head)), lede: clean($('.lede', el)), img: img($('.ch-open-img img', head)), openerCap: null, items: [],
    };
    story.blocks.push(ch);
    for (const c of [...el.children]) {
      if (c === head || c.matches('nav.ch-foot')) continue;
      if (c.matches('.part')) { story.blocks.splice(story.blocks.indexOf(ch), 0, { t: 'part', num: txt($('.part-num', c)), title: clean($('.part-t', c)), sub: clean($('.part-sub', c)) }); continue; }
      if (c.matches('figure.opener-cap')) { ch.openerCap = cap($('figcaption', c)); continue; }
      if (c.matches('figure.cover-cap')) { ch.items.push({ t: 'note', label: txt($('.cover-label', c)) || 'On the cover', cap: cap($('figcaption', c)) }); continue; }
      if (c.matches('.f-grid')) { const figs = $$('figure', c).map(figOf).filter(Boolean); if (figs.length) ch.items.push({ t: 'grid', figs }); continue; }
      if (c.matches('figure')) { const f = figOf(c); if (f) ch.items.push(f); continue; }
      if (c.matches('.ch-intro') && !ch.lede) { ch.lede = c.innerHTML; continue; }
      if (c.matches('ul,ol')) { $$('li', c).forEach((li) => ch.items.push({ t: 'p', cls: 'mg-li', html: li.innerHTML })); continue; }
      const ps = c.matches('p') ? [c] : $$('p', c);
      ps.forEach((p) => p.textContent.trim() && ch.items.push({ t: 'p', cls: p.classList.contains('tip') ? 'mg-tip' : '', html: p.innerHTML }));
    }
  }
  story.galleries = $$('.gal-all li a').map((a) => ({ href: a.href, title: txt($('span', a)), thumb: $('img', a)?.getAttribute('src') }));
  const ci = $('.closing-in');
  if (ci) story.closing = { title: txt($('h3', ci)), paras: $$(':scope > p', ci).map((p) => p.innerHTML) };
  const chapters = story.blocks.filter((b) => b.t === 'chapter');
  const backHref = $('.hero-top a')?.getAttribute('href') || '../';
  const galHref = $('.hero-top span:last-child a')?.getAttribute('href') || '';

  // ---------- 2. The mode switch ----------
  const MODES = [['blog', 'Blog'], ['magazine', 'Magazine'], ['text', 'Text']];
  const switchHtml = `<span class="rm-l">Read as</span><span class="rm-seg" role="group" aria-label="Reading mode">${MODES.map(([k, l]) => `<button type="button" data-mode="${k}" aria-pressed="false">${l}</button>`).join('')}</span>`;
  const bar = $('.actbar');
  if (bar) { const s = h('div', 'rm-switch', switchHtml); bar.insertBefore(s, $('.ab-act', bar)); }
  // In the blog, a small floating switch appears once the reader is past the opening.
  const chip = h('div', 'rm-switch rm-float', switchHtml);
  document.body.append(chip);
  const io = new IntersectionObserver(([e]) => chip.classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < 0));
  if (bar) io.observe(bar);

  let mode = 'blog';
  const setMode = (m, save = true) => {
    if (!MODES.some(([k]) => k === m)) m = 'blog';
    if (m === mode && m !== 'blog') return;
    const from = mode; mode = m;
    root.dataset.read = m;
    $$('.rm-seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
    // A switch is remembered for this visit only, so the next visit opens in the device's default.
    if (save) try { sessionStorage.setItem(KEY, m); } catch {}
    if (m === 'magazine') Magazine.open(); else Magazine.close();
    if (m === 'text') Text.open(); else Text.close();
    if (m === 'blog' && from !== 'blog') window.dispatchEvent(new Event('resize'));
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.rm-seg button');
    if (b) { e.preventDefault(); setMode(b.dataset.mode); }
  });

  // ---------- 3. Text: just the words ----------
  const Text = (() => {
    let view = null; let size = 0;
    const build = () => {
      const words = [];
      const out = [];
      const capP = (c) => c && (c.head || c.html) ? `<p class="tx-cap">${c.head ? `<b>${esc(c.head)}${c.place ? `, ${esc(c.place)}` : ''}.</b> ` : ''}${c.html}</p>` : '';
      out.push(`<header class="tx-head"><p class="tx-k">${esc(story.kicker)}</p><h1>${story.title}</h1><p class="tx-dek">${story.dek}</p><p class="tx-by">${esc(story.by)} · ${esc(story.when)} · <span class="tx-min"></span></p></header>`);
      out.push(`<div class="tx-intro">${story.intro.map((p) => `<p>${p}</p>`).join('')}</div>`);
      for (const b of story.blocks) {
        if (b.t === 'part') { out.push(`<div class="tx-part"><p>${esc(b.num)}</p><h2>${b.title}</h2>${b.sub ? `<p class="tx-ps">${b.sub}</p>` : ''}</div>`); continue; }
        out.push(`<section class="tx-ch" id="tx-${b.id}"><p class="tx-day">${esc(b.num)} · ${esc(b.day)}</p><h2>${b.title}</h2><p class="tx-date">${esc(b.date)}</p>${b.lede ? `<p class="tx-lede">${b.lede}</p>` : ''}${capP(b.openerCap)}`);
        for (const it of b.items) {
          if (it.t === 'p') out.push(`<p class="${it.cls === 'mg-tip' ? 'tx-tip' : ''}">${it.html}</p>`);
          else if (it.t === 'fig') out.push(capP(it.cap));
          else if (it.t === 'grid') it.figs.forEach((f) => out.push(capP(f.cap)));
          else if (it.t === 'note') out.push(`<p class="tx-note">${esc(it.label)}</p>${capP(it.cap)}`);
        }
        out.push('</section>');
      }
      if (story.closing) out.push(`<section class="tx-end"><h2>${esc(story.closing.title)}</h2>${story.closing.paras.map((p) => `<p>${p}</p>`).join('')}</section>`);
      out.push(`<p class="tx-fin">The photographs are in the <button type="button" data-mode="blog" class="tx-link">Blog</button> and <button type="button" data-mode="magazine" class="tx-link">Magazine</button> views${galHref ? `, and all of them are in <a href="${esc(galHref)}">the galleries</a>` : ''}.</p>`);
      view = h('div', 'tx-view');
      view.innerHTML = `<div class="rv-bar"><a class="rv-back" href="${esc(backHref)}">← Stories</a><span class="rv-t">${esc(story.titleText)}</span><div class="rm-switch">${switchHtml}</div><span class="tx-size"><button type="button" data-d="-1" aria-label="Smaller text">A−</button><button type="button" data-d="1" aria-label="Larger text">A+</button></span></div><article class="tx-body">${out.join('')}</article><div class="tx-prog"><i></i></div>`;
      document.body.append(view);
      const n = view.querySelector('.tx-body').textContent.trim().split(/\s+/).length;
      view.querySelector('.tx-min').textContent = `${Math.max(1, Math.round(n / 230))} min read`;
      try { size = +localStorage.getItem('kr-text-size') || 0; } catch {}
      const apply = () => view.style.setProperty('--tx-fs', `${19 + size * 1.5}px`);
      apply();
      view.querySelector('.tx-size').addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        size = Math.max(-2, Math.min(4, size + +b.dataset.d)); apply();
        try { localStorage.setItem('kr-text-size', size); } catch {}
      });
      view.querySelector('.tx-fin').addEventListener('click', (e) => { const b = e.target.closest('[data-mode]'); if (b) setMode(b.dataset.mode); });
      const bar = view.querySelector('.tx-prog i');
      view.addEventListener('scroll', () => { bar.style.transform = `scaleX(${view.scrollTop / Math.max(1, view.scrollHeight - view.clientHeight)})`; }, { passive: true });
    };
    return {
      open() { if (!view) build(); view.hidden = false; view.scrollTop = 0; root.classList.add('rv-lock'); $$('.rm-seg button', view).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === 'text'))); view.focus?.(); },
      close() { if (view && !view.hidden) { view.hidden = true; if (mode === 'blog') root.classList.remove('rv-lock'); } },
    };
  })();

  // ---------- 4. Magazine: pages you flip ----------
  const Magazine = (() => {
    let view, stage, book, flip, fstate = 'read', toc = [], last = null, built = false, startAnchor = null, hintShown = false;
    const PF_SRC = window.KR_PAGEFLIP_SRC; // set by the page; the library is fetched the first time a reader opens Magazine

    const loadLib = () => window.St ? Promise.resolve() : new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = PF_SRC; s.onload = res; s.onerror = rej; document.head.append(s);
    });

    // Book size from the window: two pages side by side on a computer or a landscape iPad,
    // one page on a phone or a portrait tablet.
    const measure = () => {
      const W = innerWidth, H = innerHeight;
      const barH = W < 700 ? 96 : 56;
      const availH = H - barH - (W < 700 ? 16 : 40);
      const availW = W - (W < 700 ? 16 : 140);
      const r = 0.7;
      let two = W >= 820 && availW >= availH * r * 2 * 0.82;
      let pw, ph;
      if (two) { ph = Math.min(availH, availW / (2 * r)); pw = ph * r; }
      else { pw = Math.min(availW, availH * r, 560); ph = Math.min(availH, pw / 0.56); }
      return { two, w: Math.floor(pw), h: Math.floor(ph) };
    };

    // --- splitting a block of text at a word ---
    const cutPoint = (el, k) => {
      const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let n = 0, node;
      while ((node = tw.nextNode())) {
        const re = /\S+/g; let m;
        while ((m = re.exec(node.data))) { if (++n === k) return [node, m.index + m[0].length]; }
      }
      return null;
    };
    const wordCount = (el) => (el.textContent.match(/\S+/g) || []).length;
    const splitAt = (el, k) => {
      const [node, off] = cutPoint(el, k);
      const r1 = document.createRange(); r1.setStart(el, 0); r1.setEnd(node, off);
      const r2 = document.createRange(); r2.setStart(node, off); r2.setEnd(el, el.childNodes.length);
      const a = el.cloneNode(false); a.append(r1.cloneContents());
      const b = el.cloneNode(false); b.append(r2.cloneContents()); b.classList.add('cont');
      // trim the leading space of the second half
      const t = document.createTreeWalker(b, NodeFilter.SHOW_TEXT).nextNode(); if (t) t.data = t.data.replace(/^\s+/, '');
      return [a, b];
    };

    const paginate = (P) => {
      const fs = Math.max(12.5, Math.min(17, P.w / 31));
      const meas = h('div', 'mg-measure');
      meas.style.cssText = `--pw:${P.w}px;--ph:${P.h}px;--fs:${fs}px`;
      stage.append(meas);
      const pages = []; // {el, kind:'flow'|'bleed'|'hard', anchor}
      let cur = null; let anchor = null; let runHead = '';
      const idx = () => pages.length;
      const isLeft = (i) => i % 2 === 1;
      const close = () => { if (cur) { cur = null; } };
      const addPage = (el, kind) => { el.dataset.anchor = anchor || ''; pages.push({ el, kind, anchor }); meas.append(el); return el; };
      const newFlow = (cls = '') => {
        close();
        const el = h('div', `mg-page mg-flow ${cls}`);
        el.innerHTML = `<div class="mg-in"><div class="mg-run"></div><div class="mg-body"></div><div class="mg-fol"></div></div>`;
        addPage(el, 'flow');
        el._run = runHead;
        cur = { el, body: el.querySelector('.mg-body') };
        return cur;
      };
      const fits = () => cur.body.scrollHeight <= cur.body.clientHeight + 1;
      const used = () => { const l = cur.body.lastElementChild; return l ? l.offsetTop + l.offsetHeight : 0; };
      const room = () => cur.body.clientHeight - used();
      const empty = () => !cur.body.firstElementChild;
      // Unsplittable block: goes on this page, or starts the next.
      const put = (el) => {
        if (!cur) newFlow();
        cur.body.append(el);
        if (fits()) return;
        el.remove();
        if (empty()) { cur.body.append(el); return; }
        newFlow(); cur.body.append(el);
      };
      // Text that may run on over the page.
      const flowText = (el) => {
        if (!cur) newFlow();
        for (;;) {
          cur.body.append(el);
          if (fits()) return;
          el.remove();
          const total = wordCount(el);
          let lo = 0, hi = total - 1;
          while (lo < hi) {
            const mid = Math.ceil((lo + hi) / 2);
            const [a] = splitAt(el, mid); cur.body.append(a);
            const ok = fits(); a.remove();
            if (ok) lo = mid; else hi = mid - 1;
          }
          // Keep at least a few words on each side so nothing is left stranded.
          if (lo < 6 || total - lo < 4) {
            if (empty()) { cur.body.append(el); return; }
            // A heading or photo never ends a page on its own: it moves over with its text.
            const carry = [];
            while (cur.body.lastElementChild?.matches('.mg-caph,.mg-chhead,.mg-k,.mg-fig:not(.mg-float)') && cur.body.children.length > carry.length + 1) carry.unshift(cur.body.lastElementChild);
            carry.forEach((c) => c.remove());
            newFlow(); carry.forEach((c) => cur.body.append(c));
            continue;
          }
          const [a, b] = splitAt(el, lo);
          cur.body.append(a);
          newFlow(); el = b;
        }
      };
      const capEls = (c, label) => {
        if (!c) return [];
        const out = [];
        if (c.head || label) out.push(h('p', 'mg-caph', `${label ? `<span class="mg-lab">${esc(label)}</span>` : ''}${c.head ? `<b>${esc(c.head)}</b>` : ''}${c.place ? ` <span>${esc(c.place)}</span>` : ''}`));
        if (c.html) out.push(h('p', 'mg-capt', c.html));
        return out;
      };
      const flowCap = (c, label) => { const [hd, ...rest] = capEls(c, label); if (!hd) return; put(hd); rest.forEach(flowText); };
      const picture = (im, width, cls = '') => {
        const e = h('img', cls);
        e.alt = im.alt; e.loading = 'lazy'; e.decoding = 'async';
        if (im.srcset) { e.srcset = im.srcset; e.sizes = `${Math.round(width)}px`; }
        e.src = im.src;
        if (im.x) e.title = im.x;
        if (im.buy) e.dataset.buy = im.buy;
        return e;
      };
      const bleed = (im, overlay, cls = '') => {
        close();
        const el = h('div', `mg-page mg-bleed ${cls}`);
        el.append(picture(im, P.w));
        if (overlay) el.append(h('div', 'mg-ov', overlay));
        return addPage(el, 'bleed');
      };
      // A photo inside the text column, sized to the room left on the page.
      const inlineFig = (f) => {
        if (!cur) newFlow();
        const bw = cur.body.clientWidth, bh = cur.body.clientHeight;
        const nat = bw * f.img.h / f.img.w;
        const max = Math.min(nat, bh * (f.kind === 'tall' ? 0.78 : 0.62));
        const minH = Math.min(max, nat * 0.72);
        const line = fs * 1.55;
        let r = room();
        if (!empty() && r < minH + line * 4) { newFlow(); r = room(); }
        const hgt = Math.max(minH, Math.min(max, empty() ? max : r - line * 4));
        const wrap = h('figure', `mg-fig${f.kind === 'tall' ? ' mg-tallfig' : ''}`);
        const pic = picture(f.img, bw);
        if (f.kind === 'tall') { pic.style.height = `${hgt}px`; pic.style.width = `${Math.min(bw, hgt * f.img.w / f.img.h)}px`; }
        else pic.style.height = `${hgt}px`;
        wrap.append(pic);
        cur.body.append(wrap);
        flowCap(f.cap);
      };
      const gridFig = (g) => {
        if (!cur) newFlow();
        const bw = cur.body.clientWidth, bh = cur.body.clientHeight;
        const n = Math.min(g.figs.length, 3), gap = 8;
        const cw = (bw - gap * (n - 1)) / n;
        let hgt = Math.min(...g.figs.slice(0, n).map((f) => cw * f.img.h / f.img.w));
        hgt = Math.min(hgt, bh * 0.45);
        const line = fs * 1.55;
        if (!empty() && room() < hgt + line * 3) newFlow();
        for (let i = 0; i < g.figs.length; i += n) {
          const row = g.figs.slice(i, i + n);
          const wrap = h('figure', 'mg-grid'); wrap.style.setProperty('--n', row.length);
          row.forEach((f, j) => { const p = picture(f.img, cw); p.style.height = `${hgt}px`; wrap.append(p); });
          put(wrap);
          row.forEach((f, j) => flowCap(f.cap, row.length > 1 ? ['Left', 'Middle', 'Right'][row.length === 2 && j === 1 ? 2 : j] : ''));
        }
      };
      // An upright photo floats at the side of its caption; if the page has little room left,
      // it gets a page of its own and the caption follows.
      const tallFig = (f) => {
        if (!cur) newFlow();
        const bw = cur.body.clientWidth, bh = cur.body.clientHeight, line = fs * 1.55;
        const fw = bw * 0.5, nat = fw * f.img.h / f.img.w;
        let r = empty() ? bh : room() - line * 0.5;
        if (r < nat * 0.8) {
          if (r > bh * 0.3) { bleed(f.img, `<span>${esc(f.cap?.head || '')}</span>`, 'mg-tag'); newFlow(); flowCap(f.cap); return; }
          newFlow(); r = bh;
        }
        const hgt = Math.min(nat, r - 2);
        const wrap = h('figure', 'mg-fig mg-float');
        const pic = picture(f.img, fw); pic.style.height = `${hgt}px`; pic.style.width = `${hgt * f.img.w / f.img.h}px`;
        wrap.append(pic); cur.body.append(wrap);
        flowCap(f.cap);
        cur && cur.body.append(h('div', 'mg-clear'));
      };
      // A landscape photo across both pages, starting on a left-hand page.
      const spread = (f) => {
        close();
        const mk = (side) => {
          const el = h('div', `mg-page mg-bleed mg-spread mg-sp-${side}`);
          const p = picture(f.img, P.w * 2); el.append(p);
          return addPage(el, 'bleed');
        };
        mk('l'); const right = mk('r');
        const c = f.cap;
        if (c) {
          // The whole caption sits on the photo if it fits; otherwise the title does and the text follows.
          const card = h('div', 'mg-card'); capEls(c).forEach((e) => card.append(e));
          right.append(card);
          if (card.scrollHeight > P.h * 0.5) { card.querySelector('.mg-capt')?.remove(); card.classList.add('mg-card-s'); card.querySelector('.mg-caph')?.insertAdjacentHTML('beforeend', ' <span class="mg-lab">continued overleaf</span>'); flowText(capEls(c)[1]); }
        }
      };
      const fig = (f) => {
        // A wide photo becomes a two-page spread when the next new page is a left-hand page.
        if (f.kind === 'full' && P.two && isLeft(idx())) return spread(f);
        if (f.kind === 'tall') return tallFig(f);
        inlineFig(f);
      };

      // Cover
      const cov = h('div', 'mg-page mg-bleed mg-cover');
      if (story.cover) cov.append(picture(story.cover, P.w));
      cov.insertAdjacentHTML('beforeend', `<div class="mg-mast"><b>Karthik Raja</b><span>#BeautifulWorld · Travel stories</span></div><div class="mg-covtxt"><p class="mg-k">${esc(story.kicker)}</p><h1>${story.title}</h1><p class="mg-dek">${story.dek}</p><p class="mg-cby">${esc(story.by)}</p></div>`);
      cov.dataset.density = 'hard';
      addPage(cov, 'hard');

      // Contents
      anchor = 'contents'; runHead = 'Contents';
      newFlow('mg-toc');
      put(h('div', 'mg-toch', `<p class="mg-k">In this issue</p><h2>${story.title}</h2>`));
      toc = [];
      for (const b of story.blocks) {
        if (b.t === 'part') { put(h('p', 'mg-tocp', `${esc(b.num)} · ${b.title}`)); continue; }
        const row = h('button', 'mg-tocr', `<span class="mg-tn">${esc(b.num)}</span><span class="mg-tt">${b.title}<small>${esc(b.day)}</small></span><span class="mg-tpg"></span>`);
        row.type = 'button'; row.dataset.go = b.id; toc.push(row); put(row);
      }
      // Introduction
      anchor = 'intro'; runHead = story.titleText;
      newFlow('mg-introp');
      put(h('p', 'mg-k mg-introk', 'Introduction'));
      story.intro.forEach((p, i) => flowText(h('p', i === 0 ? 'mg-p mg-drop' : 'mg-p', p)));
      put(h('p', 'mg-sig', `${esc(story.by)}<br><span>${esc(story.when)}</span>`));

      for (const b of story.blocks) {
        if (b.t === 'part') {
          anchor = `part-${b.num}`; close();
          const el = h('div', 'mg-page mg-partp', `<div><p class="mg-k">${esc(b.num)}</p><h2>${b.title}</h2>${b.sub ? `<p>${b.sub}</p>` : ''}</div>`);
          addPage(el, 'flow');
          continue;
        }
        anchor = b.id; runHead = b.titleText;
        const headHtml = `<p class="mg-chn">${esc(b.num)}</p><p class="mg-k">${esc(b.day)}</p><h2>${b.title}</h2><p class="mg-date">${esc(b.date)}</p>`;
        if (b.img) {
          bleed(b.img, headHtml, 'mg-opener');
          newFlow();
          if (b.lede) flowText(h('p', 'mg-p mg-drop mg-lede', b.lede));
          if (b.openerCap) flowCap(b.openerCap);
        } else {
          newFlow();
          put(h('div', 'mg-chhead', headHtml));
          if (b.lede) flowText(h('p', 'mg-p mg-drop mg-lede', b.lede));
          if (b.openerCap) flowCap(b.openerCap);
        }
        for (const it of b.items) {
          if (it.t === 'p') flowText(h('p', `mg-p ${it.cls || ''}`, it.html));
          else if (it.t === 'fig') fig(it);
          else if (it.t === 'grid') { if (it.figs.length === 1) fig(it.figs[0]); else gridFig(it); }
          else if (it.t === 'note') flowCap(it.cap, it.label);
        }
        // End-of-chapter mark at the end of the last line, as magazines do.
        const last = cur?.body.lastElementChild;
        if (last?.matches('p')) { const m = h('span', 'mg-endm', '■'); last.append(' ', m); if (!fits()) m.remove(); }
      }

      // End matter
      anchor = 'end'; runHead = story.titleText;
      if (story.closing) {
        newFlow();
        put(h('p', 'mg-k', esc(story.closing.title)));
        story.closing.paras.forEach((p) => flowText(h('p', 'mg-p', p)));
      }
      if (story.galleries.length) {
        newFlow('mg-gals');
        put(h('div', 'mg-toch', `<p class="mg-k">See every photograph</p><h2>The galleries</h2>`));
        story.galleries.forEach((g) => { const a = h('a', 'mg-gal', `<img src="${esc(g.thumb)}" alt="" loading="lazy"><span>${esc(g.title)}</span>`); a.href = g.href; put(a); });
      }
      close();
      // With a cover and a back cover, the pages between them must come in pairs.
      if ((pages.length + 1) % 2 === 1) { const f = h('div', 'mg-page mg-flow mg-blank', '<div class="mg-body"><p>#BeautifulWorld</p></div>'); addPage(f, 'flow'); }
      anchor = 'back';
      const back = h('div', 'mg-page mg-back', `<div><p class="mg-k">Travel stories</p><h2>Karthik Raja</h2><p class="mg-bq">“Every part of this world is beautiful. Go and see this #BeautifulWorld for yourself, and you'll realize we are all #MoreAlike than different.”</p><p class="mg-blinks"><a href="${esc(backHref)}">More stories</a>${galHref ? ` · <a href="${esc(galHref)}">The galleries</a>` : ''}</p><span class="mg-bact"><button type="button" data-blog=".kr-engage">♡ Love &amp; comments</button><button type="button" data-blog=".kd-story">Join the Dispatch</button></span><button type="button" class="mg-again" data-go="0">↺ Back to the cover</button></div>`);
      back.dataset.density = 'hard';
      addPage(back, 'hard');

      // Running heads and page numbers; contents page numbers.
      pages.forEach((p, i) => {
        const run = p.el.querySelector('.mg-run'); const fol = p.el.querySelector('.mg-fol');
        if (run) run.textContent = i % 2 === 1 && P.two ? story.titleText : (p.el._run || story.titleText);
        if (fol) fol.textContent = String(i);
        p.el.classList.add(P.two ? (i % 2 === 1 ? 'mg-left' : 'mg-right') : 'mg-single');
      });
      toc.forEach((row) => { const i = pages.findIndex((p) => p.anchor === row.dataset.go); row.querySelector('.mg-tpg').textContent = i; row.dataset.go = i; });
      meas.remove();
      return pages;
    };

    const counter = () => {
      if (!flip) return;
      const i = flip.getCurrentPageIndex(), n = flip.getPageCount();
      const two = flip.getOrientation() === 'landscape';
      const label = i === 0 ? 'Cover' : i === n - 1 ? 'Back cover' : two && i < n - 1 && i % 2 === 1 ? `Pages ${i}–${i + 1}` : `Page ${i}`;
      view.querySelector('.mg-count').textContent = `${label} of ${n - 1}`;
      view.querySelector('.mg-prev').disabled = i === 0;
      view.querySelector('.mg-next').disabled = i >= n - (two ? 2 : 1);
      // Load the photos on the pages around this one.
      $$('.mg-page', book).forEach((p, j) => { if (Math.abs(j - i) <= 4) p.querySelectorAll('img[loading="lazy"]').forEach((im) => { im.loading = 'eager'; }); });
      const p = $$('.mg-page', book)[i];
      if (p) startAnchor = p.dataset.anchor;
    };

    const render = () => {
      const P = measure();
      // Small height changes (a phone's address bar showing or hiding) keep the pages as they are;
      // only a real change of size sets the pages again.
      if (built && last && P.two === last.two && Math.abs(P.w - last.w) < 2 && Math.abs(P.h - last.h) < last.h * 0.15) { relayout(); return; }
      last = P;
      const keep = startAnchor;
      if (flip) { try { flip.destroy(); } catch {} flip = null; }
      stage.innerHTML = '';
      book = h('div', 'mg-book');
      stage.append(book);
      stage.style.setProperty('--pw', `${P.w}px`); stage.style.setProperty('--ph', `${P.h}px`);
      const pages = paginate(P);
      pages.forEach((p) => book.append(p.el));
      book.style.setProperty('--fs', `${Math.max(12.5, Math.min(17, P.w / 31))}px`);
      let start = 0;
      if (keep) { const i = pages.findIndex((p) => p.anchor === keep); if (i > 0) start = i; }
      if (!P.two) {
        flip = soloBook(book, pages.map((p) => p.el), start);
        fstate = 'read';
        flip.on('flip', counter);
        built = true; counter();
        return;
      }
      flip = new window.St.PageFlip(book, {
        width: P.w, height: P.h, size: 'fixed', showCover: true, usePortrait: !P.two, autoSize: true,
        maxShadowOpacity: 0.3, flippingTime: P.two ? 750 : 550, mobileScrollSupport: false, startPage: start, drawShadow: true,
        // On touch screens the book takes no touches itself: taps and swipes below turn the pages,
        // which is smoother on phones. With a mouse, click a page or drag its corner.
        useMouseEvents: !touchy, disableFlipByClick: false,
      });
      flip.loadFromHTML($$('.mg-page', book));
      fstate = 'read';
      flip.on('changeState', (e) => { fstate = e.data; });
      flip.on('flip', counter);
      flip.on('changeOrientation', counter);
      built = true;
      counter();
    };

    // The book measures itself from the screen; while the Blog or Text view is showing it is hidden
    // and measures nothing, so measure again whenever it is shown.
    const touchy = matchMedia('(pointer: coarse)').matches;

    // One page at a time (phones, portrait tablets): the page turns over on its left edge like a
    // magazine page, using only transforms so the phone's graphics chip does the work, and it
    // follows the finger while dragging.
    const soloBook = (bookEl, pages, start) => {
      let i = Math.max(0, Math.min(start, pages.length - 1)), busy = false, drag = null;
      const subs = [];
      bookEl.classList.add('mg-solo');
      const set = (p, deg) => { p.style.transform = `rotateY(${deg}deg)`; p.style.setProperty('--shade', String(Math.min(1, Math.abs(deg) / 90) * 0.35)); };
      const show = () => pages.forEach((p, j) => {
        const near = j >= i - 1 && j <= i + 1;
        p.style.display = near ? '' : 'none';
        p.style.zIndex = j === i ? 3 : j === i - 1 ? 4 : 2;
        set(p, j < i ? -180 : 0);
      });
      const emit = () => subs.forEach((f) => f({ data: i }));
      const animate = (p, to, done) => {
        busy = true;
        p.classList.add('mg-anim');
        requestAnimationFrame(() => set(p, to));
        let ended = false;
        const end = () => { if (ended) return; ended = true; p.classList.remove('mg-anim'); busy = false; done(); };
        p.addEventListener('transitionend', end, { once: true });
        setTimeout(end, 700);
      };
      const next = () => { if (busy || i >= pages.length - 1) return; animate(pages[i], -180, () => { i++; show(); emit(); }); };
      const prev = () => { if (busy || i <= 0) return; animate(pages[i - 1], 0, () => { i--; show(); emit(); }); };
      show();
      return {
        flipNext: next, flipPrev: prev,
        flip: (k) => { k = Math.max(0, Math.min(+k, pages.length - 1)); if (k === i + 1) return next(); if (k === i - 1) return prev(); i = k; show(); emit(); },
        turnToPage: (k) => { i = k; show(); emit(); },
        getCurrentPageIndex: () => i, getPageCount: () => pages.length, getOrientation: () => 'portrait',
        on: (ev, f) => { if (ev === 'flip') subs.push(f); }, getUI: () => ({ update() {} }), destroy() {},
        busy: () => busy,
        // Dragging: dir 1 turns forward, -1 back; f runs 0 to 1.
        drag(dir, f) {
          if (busy) return false;
          const j = dir > 0 ? i : i - 1;
          if (j < 0 || (dir > 0 && i >= pages.length - 1)) return false;
          drag = { dir, p: pages[j] };
          set(drag.p, dir > 0 ? -180 * f : -180 + 180 * f);
          return true;
        },
        release(go) {
          if (!drag) return;
          const { dir, p } = drag; drag = null;
          if (go) dir > 0 ? animate(p, -180, () => { i++; show(); emit(); }) : animate(p, 0, () => { i--; show(); emit(); });
          else animate(p, dir > 0 ? 0 : -180, () => {});
        },
      };
    };
    const relayout = () => {
      if (!flip) return;
      requestAnimationFrame(() => {
        try { flip.getUI().update(); } catch {}
        // If the book still has the wrong shape (one page where two belong, or the reverse), set it again.
        if (!flip || (flip.getOrientation() === 'landscape') !== last.two) { built = false; render(); }
      });
    };
    const go = (n) => { if (flip) flip.flip(+n); };
    const build = () => {
      view = h('div', 'mg-view');
      view.innerHTML = `<div class="rv-bar"><a class="rv-back" href="${esc(backHref)}">← Stories</a><span class="rv-t">${esc(story.titleText)}</span><div class="rm-switch">${switchHtml}</div><button type="button" class="mg-tocb" data-go="1">Contents</button></div>
<div class="mg-stage"><p class="mg-loading">Setting the pages…</p></div>
<div class="mg-nav"><button type="button" class="mg-prev" aria-label="Previous page">‹</button><span class="mg-count"></span><button type="button" class="mg-next" aria-label="Next page">›</button></div>
<p class="mg-hint" hidden>${matchMedia('(pointer: coarse)').matches ? 'Tap the right or left side, or swipe, to turn the page.' : 'Click a page, drag its corner, or use the ← → keys to turn the page.'}</p>`;
      document.body.append(view);
      stage = view.querySelector('.mg-stage');
      view.addEventListener('click', (e) => {
        const bl = e.target.closest('[data-blog]');
        if (bl) { e.preventDefault(); e.stopPropagation(); setMode('blog'); const to = () => { const t = document.querySelector(bl.dataset.blog); if (t) scrollTo({ top: t.getBoundingClientRect().top + scrollY - 70, behavior: 'instant' }); }; setTimeout(to, 60); setTimeout(to, 500); return; }
        const g = e.target.closest('[data-go]');
        if (g) { e.preventDefault(); e.stopPropagation(); if (g.classList.contains('mg-tocb')) go(1); else go(g.dataset.go); return; }
        if (e.target.closest('.mg-prev')) flip?.flipPrev(); else if (e.target.closest('.mg-next')) flip?.flipNext();
      });
      // Touch screens, and the one-page book with any pointer: tap the left side to go back and
      // the right side to go forward, or drag the page over.
      let down = null;
      const solo = () => flip && flip.drag;
      stage.addEventListener('pointerdown', (e) => {
        if (e.button > 0 || (!touchy && !solo()) || e.target.closest('a,button')) { down = null; return; }
        down = { x: e.clientX, y: e.clientY, t: Date.now(), dragging: 0 };
      });
      stage.addEventListener('pointermove', (e) => {
        const d = down; if (!d || !solo()) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (!d.dragging) {
          if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return;
          const dir = dx < 0 ? 1 : -1;
          if (!flip.drag(dir, 0)) { down = null; return; }
          d.dragging = dir;
          try { stage.setPointerCapture(e.pointerId); } catch {}
        }
        const w = stage.querySelector('.mg-solo')?.offsetWidth || 360;
        flip.drag(d.dragging, Math.max(0, Math.min(1, (d.dragging > 0 ? -dx : dx) / w)));
      });
      const up = (e, cancel) => {
        const d = down; down = null;
        if (!d || !flip) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y, dt = Date.now() - d.t;
        if (d.dragging) {
          const w = stage.querySelector('.mg-solo')?.offsetWidth || 360;
          const f = (d.dragging > 0 ? -dx : dx) / w;
          flip.release(!cancel && (f > 0.3 || (f > 0.08 && dt < 300)));
          return;
        }
        if (cancel || e.target.closest('a,button')) return;
        let dir = 0;
        if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) dir = dx < 0 ? 1 : -1;
        else if (Math.hypot(dx, dy) < 12 && dt < 500) {
          const r = stage.getBoundingClientRect();
          dir = e.clientX < r.left + r.width * (flip.getOrientation() === 'landscape' ? 0.5 : 0.35) ? -1 : 1;
        }
        if (!dir || fstate === 'flipping' || flip.busy?.()) return;
        dir > 0 ? flip.flipNext() : flip.flipPrev();
      };
      stage.addEventListener('pointerup', (e) => up(e, false));
      stage.addEventListener('pointercancel', (e) => up(e, true));
      let t;
      addEventListener('resize', () => { if (mode !== 'magazine') return; clearTimeout(t); t = setTimeout(render, 250); });
      document.addEventListener('keydown', (e) => {
        if (mode !== 'magazine' || e.target.closest('input,textarea')) return;
        if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); flip?.flipNext(); }
        else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); flip?.flipPrev(); }
        else if (e.key === 'Home') go(0); else if (e.key === 'End') go(flip.getPageCount() - 1);
        else if (e.key === 'Escape') setMode('blog');
      });
    };
    return {
      open() {
        if (!view) build();
        view.hidden = false; root.classList.add('rv-lock');
        $$('.rm-seg button', view).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === 'magazine')));
        (document.fonts ? document.fonts.ready : Promise.resolve()).then(loadLib).then(() => {
          render();
          if (!hintShown) { hintShown = true; const hn = view.querySelector('.mg-hint'); hn.hidden = false; setTimeout(() => hn.classList.add('off'), 4500); }
        }).catch(() => { stage.innerHTML = '<p class="mg-loading">The magazine view could not load. Please try the Blog view.</p>'; });
      },
      close() { if (view && !view.hidden) { view.hidden = true; if (mode === 'blog') root.classList.remove('rv-lock'); } },
    };
  })();

  // ---------- 5. Start in the reader's mode ----------
  // A ?read= link or the reader's switch during this visit wins. Otherwise: Magazine on computers
  // and tablets, Blog on phones (a phone is a screen under 600px on its short side).
  let want = new URL(location.href).searchParams.get('read');
  if (!want) try { want = sessionStorage.getItem(KEY); localStorage.removeItem(KEY); } catch {}
  if (!want) want = Math.min(screen.width, screen.height) >= 600 ? 'magazine' : 'blog';
  root.dataset.read = 'blog';
  $$('.rm-seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === 'blog')));
  if (want && want !== 'blog') setMode(want, false);
})();
