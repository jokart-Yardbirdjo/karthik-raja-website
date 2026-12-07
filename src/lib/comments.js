// Browser side of the story comments (see src/components/Comments.astro and firestore.rules).
import { initializeApp } from 'firebase/app';
import {
  getFirestore, connectFirestoreEmulator, collection, query, where, getDocs,
  doc, writeBatch, updateDoc, serverTimestamp,
} from 'firebase/firestore/lite';

const EMU = import.meta.env.PUBLIC_FIREBASE_EMULATOR; // e.g. "127.0.0.1" for local previews only

export async function initComments(box) {
  const conf = JSON.parse(box.dataset.config);
  const story = box.dataset.story;
  const app = initializeApp(conf.firebase);
  if (conf.appCheckKey && !EMU) {
    const { initializeAppCheck, ReCaptchaV3Provider } = await import('firebase/app-check');
    initializeAppCheck(app, { provider: new ReCaptchaV3Provider(conf.appCheckKey), isTokenAutoRefreshEnabled: true });
  }
  const db = getFirestore(app);
  if (EMU) connectFirestoreEmulator(db, EMU, 8080);

  let authMod, auth;
  const getAuthMod = async () => {
    if (!auth) {
      authMod = await import('firebase/auth');
      auth = authMod.getAuth(app);
      if (EMU) {
        authMod.connectAuthEmulator(auth, `http://${EMU}:9099`, { disableWarnings: true });
        window.__krAuth = { auth, m: authMod }; // local test hook, emulator builds only
      }
      await auth.authStateReady();
    }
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
        ? query(collection(db, 'comments'), where('story', '==', story))
        : query(collection(db, 'comments'), where('story', '==', story), where('status', '==', 'published'));
      const snap = await getDocs(q);
      comments = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));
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

  // Load when the reader gets near the end of the story, not on page open.
  new IntersectionObserver((entries, io) => {
    if (entries.some((e) => e.isIntersecting)) { io.disconnect(); load(); }
  }, { rootMargin: '800px 0px' }).observe(box);

  const saved = localStorage.getItem('kr-comment-name');
  if (saved) form.name.value = saved;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (form.website.value) return; // bots fill the hidden field
    const name = form.name.value.trim();
    const text = form.text.value.trim();
    if (!name) return say('Please add your name.', true);
    if (text.length < 2) return say('Please write a comment.', true);
    const btn = form.querySelector('button');
    btn.disabled = true;
    say('Posting…');
    try {
      const m = await getAuthMod();
      if (!auth.currentUser) await m.signInAnonymously(auth);
      const uid = auth.currentUser.uid;
      const ref = doc(collection(db, 'comments'));
      const batch = writeBatch(db);
      batch.set(ref, { story, name, text, status: 'published', uid, createdAt: serverTimestamp() });
      batch.set(doc(db, 'rate', uid), { last: serverTimestamp() });
      await batch.commit();
      localStorage.setItem('kr-comment-name', name);
      comments.push({ id: ref.id, story, name, text, status: 'published', createdAt: null });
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
