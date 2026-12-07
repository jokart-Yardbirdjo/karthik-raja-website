// One Firebase connection per page, shared by comments and hearts (see firestore.rules).
import { initializeApp } from 'firebase/app';
import {
  getFirestore, connectFirestoreEmulator, doc, getDoc, writeBatch, increment,
} from 'firebase/firestore/lite';
import site from '../data/site.json';

const EMU = import.meta.env.PUBLIC_FIREBASE_EMULATOR; // e.g. "127.0.0.1" for local previews only
const conf = site.comments;
let fire;

// The owner previews with ?admin; while comments.ownerOnly is set, visitors see nothing.
export const enabled = () => !!conf?.firebase && (!conf.ownerOnly
  || new URLSearchParams(location.search).has('admin') || !!localStorage.getItem('kr-admin'));

export function getFire() {
  if (fire) return fire;
  const app = initializeApp(conf.firebase);
  if (conf.appCheckKey && !EMU) {
    import('firebase/app-check').then(({ initializeAppCheck, ReCaptchaV3Provider }) =>
      initializeAppCheck(app, { provider: new ReCaptchaV3Provider(conf.appCheckKey), isTokenAutoRefreshEnabled: true }));
  }
  const db = getFirestore(app);
  if (EMU) connectFirestoreEmulator(db, EMU, 8080);
  let authP;
  // Firebase Auth loads only when needed: posting, a heart, or the owner's sign-in.
  const auth = () => authP ??= import('firebase/auth').then(async (m) => {
    const a = m.getAuth(app);
    if (EMU) {
      m.connectAuthEmulator(a, `http://${EMU}:9099`, { disableWarnings: true });
      window.__krAuth = { auth: a, m }; // local test hook, emulator builds only
    }
    await a.authStateReady();
    return { auth: a, m };
  });
  const visitor = async () => {
    const { auth: a, m } = await auth();
    if (!a.currentUser) await m.signInAnonymously(a);
    return a.currentUser.uid;
  };
  fire = { app, db, auth, visitor };
  return fire;
}

// Hearts: a public count per page id, each visitor's heart counted once.
const hKey = (id) => 'kr-heart-' + id;
export const hearted = (id) => !!localStorage.getItem(hKey(id));

export async function heartCount(id) {
  const d = await getDoc(doc(getFire().db, 'hearts', id));
  return d.exists() ? d.data().count : 0;
}

export async function heartTap(id) {
  if (hearted(id)) return false;
  localStorage.setItem(hKey(id), '1');
  const { db, visitor } = getFire();
  try {
    const uid = await visitor();
    const batch = writeBatch(db);
    batch.set(doc(db, 'hearts', id, 'by', uid), {});
    batch.set(doc(db, 'hearts', id), { count: increment(1) }, { merge: true });
    await batch.commit();
    return true;
  } catch (e) {
    // A refusal means this visitor already hearted it: keep it shown as hearted.
    if (!String(e?.code || e?.message).includes('permission')) localStorage.removeItem(hKey(id));
    throw e;
  }
}

// Renders a heart button's state: ♡/♥ and the count.
export function paintHeart(btn, id, count) {
  const on = hearted(id);
  btn.setAttribute('aria-pressed', on);
  btn.querySelector('.kh-ic').textContent = on ? '♥' : '♡';
  btn.querySelector('.kh-n').textContent = count ? String(count) : '';
}
