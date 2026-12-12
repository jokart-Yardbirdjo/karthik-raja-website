// Browser side of the comments (see src/components/Comments.astro and firestore.rules).
import {
  collection, query, where, getDocs, doc, writeBatch, updateDoc, serverTimestamp,
} from 'firebase/firestore/lite';
import { getFire, heartCount, heartTap, paintHeart } from './firebase-site.js';

export async function initComments(box) {
  const page = box.dataset.page;
  const { db, auth: getAuth, visitor } = getFire();
  let auth, authMod;
  const getAuthMod = async () => {
    ({ auth, m: authMod } = await getAuth());
    return authMod;
  };

  const list = box.querySelector('.kc-list');
  const form = box.querySelector('.kc-form');
  const msg = box.querySelector('.kc-msg');
  const adminBar = box.querySelector('.kc-admin');
  const fmt = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  let isAdmin = false;
  let comments = [];

  const say = (t, err) => { msg.textContent = t; msg.classList.toggle('err', !!err); };

  function render() {
    list.replaceChildren();
    const shown = comments.filter((c) => c.status === 'published' || isAdmin);
    if (!shown.length) {
      const li = document.createElement('li');
      li.className = 'kc-empty';
      li.textContent = 'No comments yet. Be the first to say something.';
      list.append(li);
      return;
    }
    for (const c of shown) {
      const li = document.createElement('li');
      if (c.status === 'hidden') li.className = 'kc-hidden';
      const head = document.createElement('p');
      head.className = 'kc-head';
      const name = document.createElement('b');
      name.textContent = c.name;
      const when = document.createElement('time');
      const d = c.createdAt?.toDate ? c.createdAt.toDate() : new Date();
      when.dateTime = d.toISOString();
      when.textContent = fmt.format(d);
      head.append(name, when);
      if (isAdmin && c.email) {
        const a = document.createElement('a');
        a.className = 'kc-email';
        a.href = 'mailto:' + c.email;
        a.textContent = c.email;
        head.append(a);
      }
      if (isAdmin) {
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'kc-del';
        del.textContent = c.status === 'hidden' ? 'Restore' : 'Delete';
        del.onclick = async () => {
          del.disabled = true;
          const status = c.status === 'hidden' ? 'published' : 'hidden';
          try { await updateDoc(doc(db, 'comments', c.id), { status }); c.status = status; render(); }
          catch (e) { del.disabled = false; alert('Could not change this comment: ' + e.message); }
        };
        head.append(del);
      }
      const body = document.createElement('p');
      body.className = 'kc-body';
      body.textContent = c.text;
      li.append(head, body);
      list.append(li);
    }
  }

  async function load() {
    try {
      const q = isAdmin
        ? query(collection(db, 'comments'), where('page', '==', page))
        : query(collection(db, 'comments'), where('page', '==', page), where('status', '==', 'published'));
      const snap = await getDocs(q);
      comments = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));
      if (isAdmin) {
        const em = await getDocs(query(collection(db, 'commentEmails'), where('page', '==', page)));
        const byId = Object.fromEntries(em.docs.map((d) => [d.id, d.data().email]));
        for (const c of comments) c.email = byId[c.id];
      }
      render();
    } catch (e) {
      if (isAdmin) { // signed in with a Google account that isn't the owner's
        isAdmin = false;
        adminBar.firstChild?.replaceWith?.(`${auth.currentUser.email} can't manage comments. `);
        return load();
      }
      list.innerHTML = '<li class="kc-empty">Comments could not be loaded right now.</li>';
      console.warn('comments', e);
    }
  }

  // Hearts for this page.
  const hBtn = box.querySelector('.kh-btn');
  let hCount = 0;
  const loadHearts = async () => {
    try { hCount = await heartCount(page); } catch (e) { console.warn('hearts', e); }
    paintHeart(hBtn, page, hCount);
  };
  paintHeart(hBtn, page, 0);
  hBtn.addEventListener('click', async () => {
    try {
      const p = heartTap(page);
      hCount += 1; hBtn.classList.add('pop'); paintHeart(hBtn, page, hCount);
      if (!(await p)) { hCount -= 1; paintHeart(hBtn, page, hCount); }
    } catch (e) { console.warn('hearts', e); await loadHearts(); }
  });

  // Load when the reader gets near the end of the page, not on page open. On a story the action bar
  // under the cover shows the love and comment counts too, so load as soon as that bar is in view.
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { io.disconnect(); load(); loadHearts(); }
  }, { rootMargin: '800px 0px' });
  io.observe(box);
  const bar = document.querySelector('.actbar');
  if (bar) io.observe(bar);

  const saved = localStorage.getItem('kr-comment-name');
  if (saved) form.name.value = saved;
  form.email.value = localStorage.getItem('kr-comment-email') || '';

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (form.website.value) return; // bots fill the hidden field
    const name = form.name.value.trim();
    const text = form.text.value.trim();
    const email = form.email.value.trim();
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return say('That email doesn\'t look right. Leave it empty if you prefer.', true);
    if (!name) return say('Please add your name.', true);
    if (text.length < 2) return say('Please write a comment.', true);
    const btn = form.querySelector('button');
    btn.disabled = true;
    say('Posting…');
    try {
      const uid = await visitor();
      const ref = doc(collection(db, 'comments'));
      const batch = writeBatch(db);
      batch.set(ref, { page, name, text, status: 'published', uid, createdAt: serverTimestamp() });
      batch.set(doc(db, 'rate', uid), { last: serverTimestamp() });
      if (email) batch.set(doc(db, 'commentEmails', ref.id), { page, email, uid });
      await batch.commit();
      localStorage.setItem('kr-comment-name', name);
      if (email) localStorage.setItem('kr-comment-email', email);
      comments.push({ id: ref.id, page, name, text, email, status: 'published', createdAt: null });
      render();
      form.text.value = '';
      say('Thank you. Your comment is up.');
    } catch (err) {
      const denied = String(err?.code || err?.message).includes('permission');
      say(denied ? 'Please wait a minute before posting again.' : 'Something went wrong. Please try again.', true);
      console.warn('comments', err);
    } finally {
      btn.disabled = false;
    }
  });

  // Owner sign-in: shown when the page URL has ?admin, or once already signed in.
  const wantsAdmin = new URLSearchParams(location.search).has('admin');
  async function showAdmin() {
    const m = await getAuthMod();
    const u = auth.currentUser;
    adminBar.hidden = false;
    adminBar.replaceChildren();
    if (u && !u.isAnonymous) {
      isAdmin = true;
      const out = document.createElement('button');
      out.textContent = 'Sign out';
      out.onclick = async () => { await m.signOut(auth); isAdmin = false; showAdmin(); load(); };
      adminBar.append(`Signed in as ${u.email}. Delete hides a comment from visitors; Restore brings it back. `, out);
    } else {
      isAdmin = false;
      const inBtn = document.createElement('button');
      inBtn.textContent = 'Sign in with Google to manage comments';
      inBtn.onclick = async () => {
        try { await m.signInWithPopup(auth, new m.GoogleAuthProvider()); await showAdmin(); load(); }
        catch (e) { alert('Sign-in failed: ' + e.message); }
      };
      adminBar.append(inBtn);
    }
  }
  if (wantsAdmin || localStorage.getItem('kr-admin')) {
    if (wantsAdmin) localStorage.setItem('kr-admin', '1');
    showAdmin().then(load);
  }
}
