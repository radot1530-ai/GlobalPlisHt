import { db, auth, provider } from './firebase-j.js';
import { ref, push, set, update, remove, get, onValue } from 'https://www.gstatic.com/firebasejs/12.15.0/firebase-database.js';
import { signInWithPopup, onAuthStateChanged, signOut, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification } from 'https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js';

const VAPID = 'METE_KLE_VAPID_OU_LA'; // Firebase > Project settings > Cloud Messaging
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { toast('Memwa telefòn nan plen.'); } };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const list = s => { const a = []; s.forEach(c => { a.push({ id: c.key, ...c.val() }); }); return a; };
const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.register('./sw.js').catch(() => null) : null;
navigator.storage?.persist?.();

/* Fil datant: sa ki fèt offline rete sovgade, menm si telefòn nan etenn */
let flushing = false;
async function flush() {
  if (flushing || !navigator.onLine) return;
  flushing = true;
  for (const j of load('gp_outbox', [])) {
    if (j.uid && j.uid !== auth.currentUser?.uid) continue;
    const done = () => save('gp_outbox', load('gp_outbox', []).filter(x => x.id !== j.id));
    (j.merge ? update : set)(ref(db, j.path), j.data).then(done).catch(e => /permission/i.test(e.message) && done());
  }
  flushing = false;
}
function queue(path, data, merge = false, uid = null) {
  save('gp_outbox', [...load('gp_outbox', []), { id: crypto.randomUUID(), path, data, merge, uid }]);
  flush();
}
const add = (node, data) => queue(`${node}/${push(ref(db, node)).key}`, data);
addEventListener('online', () => { flush(); toast('Koneksyon tounen.'); });
addEventListener('offline', () => toast('Ou offline. Done sovgade yo ap parèt.'));

window.gpSaveEnroll = d => add('enskripsyon_fomasyon', { ...d, uid: currentUser?.uid || null, dat: Date.now() });
window.gpSyncUser = o => currentUser && queue('users/' + currentUser.uid, o, true, currentUser.uid);

/* Panyen */
cart = load('gp_cart', []);
window.drawCart = () => {
  save('gp_cart', cart);
  $('cartItems').replaceChildren(...cart.map((p, i) => {
    const d = document.createElement('div');
    d.innerHTML = `<span>${esc(p.name)} (${esc(p.price)} HTG)</span> <button>✖</button>`;
    d.querySelector('button').onclick = () => { cart.splice(i, 1); drawCart(); };
    return d;
  }));
  $('totalPrice').textContent = `Total: ${cart.reduce((t, p) => t + Number(p.price), 0)} HTG`;
  $('cartCount').textContent = cart.length;
};
drawCart();

/* Store */
let turn = 0;
function card(p) {
  const c = document.createElement('div'); c.className = 'product-card';
  c.innerHTML = `<a href="store/pwodui/produit.html?id=${esc(p.id)}" style="text-decoration:none;color:inherit"><div class="image-container"><img src="${esc(p.img)}" loading="lazy" class="async-image" alt=""></div><b>${esc(p.name)}</b></a><div><b>${esc(p.price)} HTG</b></div><button class="big-btn">Ajoute</button>`;
  c.querySelector('.big-btn').onclick = () => { cart.push(p); drawCart(); toast(p.name + ' ajoute!'); };
  if (isAdmin) { const b = document.createElement('button'); b.textContent = '❌'; b.onclick = () => confirm('Efase?') && remove(ref(db, 'products/' + p.id)); c.append(b); }
  return c;
}
const filter = () => { const q = $('searchService').value.toLowerCase(); all('.product-card').forEach(c => c.style.display = c.textContent.toLowerCase().includes(q) ? '' : 'none'); };
function renderStore() {
  const by = c => products.filter(p => p.category === c).sort((a, b) => b.time - a.time);
  [['macheRow','Mache'],['immobilierRow','Immobilier'],['abimanRow','Abiman & Tekstil'],['zoutiRow','Zouti']].forEach(([i, c]) => $(i).replaceChildren(...by(c).map(card)));
  const s = by('Sponsorisé');
  $('sponsoriseRow').replaceChildren(...s.map((_, i) => s[(i + turn) % s.length]).slice(0, 4).map(card));
  filter();
}
setInterval(() => { if (!$('searchService').value) { turn++; renderStore(); } }, 5000);
$('searchService').oninput = filter;
products = load('gp_products', []); renderStore();
onValue(ref(db, 'products'), s => { products = list(s); save('gp_products', products); renderStore(); });

/* addProduct te manke nan kòd la */
window.addProduct = async () => {
  const name = $('pname').value.trim(), price = Number($('pprice').value), file = $('pfile').files[0];
  if (!name || !(price > 0) || !file) return toast('Mete non, pri ak foto.');
  const bmp = await createImageBitmap(file), k = Math.min(1, 600 / bmp.width), cv = document.createElement('canvas');
  cv.width = bmp.width * k; cv.height = bmp.height * k; cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
  await push(ref(db, 'products'), { name, price, description: $('description').value.trim(), category: $('pcategory').value, img: cv.toDataURL('image/jpeg', .7), time: Date.now() });
  toast('Pwodui ajoute!');
};

/* Avis */
function reviews(a) {
  if (a.length) $('reviewsList').innerHTML = a.sort((x, y) => y.dat - x.dat).map(r => { const n = Math.min(5, Math.max(1, r.stars | 0)); return `<div class="review-item"><b>${esc(r.non)}</b> <span class="review-stars">${'★'.repeat(n)}</span><p>${esc(r.text)}</p></div>`; }).join('');
}
reviews(load('gp_reviews', []));
onValue(ref(db, 'avis_piblik'), s => { const a = list(s); save('gp_reviews', a); reviews(a); });
$('reviewForm').onsubmit = e => { e.preventDefault(); add('avis_piblik', { non: $('revName').value.trim(), text: $('revText').value.trim(), stars: selectedStars, dat: Date.now() }); $('revText').value = ''; toast('Avis anrejistre.'); };

/* Chat: yon sèl "listener" alafwa */
let stopChat;
const chatId = () => { if (currentUser) return currentUser.uid; let g = load('gp_guest', null); if (!g) save('gp_guest', g = 'guest_' + crypto.randomUUID()); return g; };
function bindChat() {
  stopChat?.();
  const id = chatId(), draw = a => { $('supportChatBox').innerHTML = '<div class="msg msg-admin">Bonjou! Ki jan nou ka ede w?</div>' + a.map(m => `<div class="msg ${m.sender === 'admin' ? 'msg-admin' : 'msg-user'}">${esc(m.text)}</div>`).join(''); $('supportChatBox').scrollTop = 1e6; };
  draw(load('gp_chat_' + id, []));
  stopChat = onValue(ref(db, 'support_chats/' + id), s => { const a = list(s); save('gp_chat_' + id, a); draw(a); });
}
$('supportForm').onsubmit = e => { e.preventDefault(); const text = $('supportMsg').value.trim(); if (!text) return; add('support_chats/' + chatId(), { text, sender: 'user', non: currentUser?.non || 'Vizitè', dat: Date.now() }); $('supportMsg').value = ''; };

/* Notifikasyon */
const bell = document.createElement('button');
bell.className = 'icon-btn'; bell.textContent = '🔔'; bell.setAttribute('aria-label', 'Aktive notifikasyon');
document.querySelector('.header-actions').prepend(bell);
async function pushToken() {
  if (!reg || !currentUser || window.Notification?.permission !== 'granted') return;
  try {
    const { getMessaging, getToken } = await import('https://www.gstatic.com/firebasejs/12.15.0/firebase-messaging.js');
    const t = await getToken(getMessaging(), { vapidKey: VAPID, serviceWorkerRegistration: await navigator.serviceWorker.ready });
    await set(ref(db, `fcm_tokens/${currentUser.uid}/${t}`), true); save('gp_token', t);
  } catch (e) { console.warn(e); }
}
bell.onclick = async () => {
  if (!window.Notification) return toast('Telefòn sa a pa sipòte notifikasyon.');
  if (await Notification.requestPermission() !== 'granted') return toast('Notifikasyon yo bloke.');
  if (!currentUser) return toast('Konekte pou resevwa mesaj lè app la fèmen.');
  await pushToken(); toast('Notifikasyon aktive.');
};
onValue(ref(db, 'notifications'), async s => {
  const last = load('gp_seen', Date.now()), a = list(s);
  save('gp_seen', Math.max(last, ...a.map(n => n.dat)));
  if (reg && window.Notification?.permission === 'granted')
    for (const n of a.filter(n => n.dat > last)) (await navigator.serviceWorker.ready).showNotification(n.title, { body: n.body, tag: n.id, icon: 'icon-192.png' });
});

/* Koneksyon */
let signup = false;
const newUser = (u, non) => set(ref(db, 'users/' + u.uid), { non, email: u.email, role: 'user', paid: false, kreyeNan: Date.now() });
$('loginBtn').onclick = async () => {
  if (!currentUser) return $('authModal').style.display = 'flex';
  if (!confirm('Dekonekte?')) return;
  const t = load('gp_token', null);
  if (t && navigator.onLine) await remove(ref(db, `fcm_tokens/${currentUser.uid}/${t}`)).catch(() => {});
  ['gp_profile', 'gp_content', 'gp_passed_sessions', 'gp_paused', 'gp_group', 'gp_proj_' + currentUser.uid, 'gp_com_' + currentUser.uid, 'gp_chat_' + currentUser.uid].forEach(k => localStorage.removeItem(k));
  passedSessions = []; isPaused = false;
  signOut(auth);
};
$('toggleAuthMode').onclick = e => { e.preventDefault(); signup = !signup; $('authTitle').textContent = signup ? 'Kreye yon Kont' : 'Konekte'; $('authName').style.display = signup ? 'block' : 'none'; $('manualAuthBtn').textContent = signup ? 'Enskri' : 'Konekte'; };
$('googleAuthBtn').onclick = async () => {
  try {
    const { user } = await signInWithPopup(auth, provider);
    if (!(await get(ref(db, 'users/' + user.uid))).exists()) await newUser(user, user.displayName || 'Itilizatè');
    $('authModal').style.display = 'none';
  } catch (e) { toast('Erè: ' + e.message); }
};
$('manualAuthBtn').onclick = async () => {
  const m = $('authEmail').value.trim(), pw = $('authPassword').value;
  if (!m || pw.length < 6) return toast('Verifye imel ak modpas.');
  try {
    const { user } = await (signup ? createUserWithEmailAndPassword : signInWithEmailAndPassword)(auth, m, pw);
    if (signup) { await newUser(user, $('authName').value.trim() || 'Itilizatè'); await sendEmailVerification(user); }
    if (!user.emailVerified) { await signOut(auth); toast('Verifye imel ou anvan.'); }
    $('authModal').style.display = 'none';
  } catch { toast('Erè otantifikasyon.'); }
};
function apply(uid, d) {
  currentUser = { uid, non: d.non || 'Itilizatè' };
  isAdmin = d.role === 'admin'; isPaidMember = !!d.paid || isAdmin;
  passedSessions = [...new Set([...passedSessions, ...(d.passed_sessions || [])])];
  save('gp_passed_sessions', passedSessions);
  if (typeof d.fomasyon_kanpe === 'boolean') { isPaused = d.fomasyon_kanpe; localStorage.setItem('gp_paused', isPaused ? '1' : '0'); }
}
function paint() {
  $('loginBtn').textContent = currentUser ? '👤 ' + currentUser.non.split(' ')[0] : '🔒 Konekte';
  $('adminPanel').style.display = isAdmin ? 'block' : 'none';
  renderLMS(); renderStore(); window.gpElev?.();
}
onAuthStateChanged(auth, async u => {
  currentUser = null; isPaidMember = isAdmin = false; protectedContent = {};
  if (u && (u.emailVerified || u.providerData[0]?.providerId === 'google.com')) {
    const c = load('gp_profile', null);
    if (c?.uid === u.uid) { apply(u.uid, c.d); if (isPaidMember) protectedContent = load('gp_content', {}); }
    else { passedSessions = []; apply(u.uid, {}); }
    paint(); bindChat();
    try {
      const d = (await get(ref(db, 'users/' + u.uid))).val() || {};
      apply(u.uid, d); save('gp_profile', { uid: u.uid, d });
      protectedContent = isPaidMember ? (await get(ref(db, 'fomasyon_kontni'))).val() || {} : {};
      save('gp_content', protectedContent);
    } catch (e) { console.warn('Offline:', e); }
    $('revName').value = currentUser.non;
    flush(); pushToken();
  }
  paint(); bindChat();
});
window.gp = { queue, load, save, esc };
await import('./elev.js');
