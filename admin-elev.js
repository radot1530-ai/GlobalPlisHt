import { db, auth } from './firebase-j.js';
import { ref, push, get, onValue } from 'https://www.gstatic.com/firebasejs/12.15.0/firebase-database.js';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js';
const el = (tag, text, fn) => { const e = document.createElement(tag); e.textContent = text; if (fn) e.onclick = fn; return e; };
const say = (node) => { const text = prompt('Mesaj ou'); if (text) push(ref(db, node), { uid: auth.currentUser.uid, non: 'Global Plis', admin: true, text, dat: Date.now() }).catch(e => alert(e.message)); };
let on;
onAuthStateChanged(auth, async u => {
  if (!u || on || (await get(ref(db, `users/${u.uid}/role`))).val() !== 'admin') return;
  on = true;
  const box = title => { const s = el('section', ''), d = el('div', ''); s.append(el('h3', title), d); document.getElementById('app').prepend(s); return d; };
  const pj = box('Pwojè elèv'), gr = box('Gwoup elèv');
  onValue(ref(db, 'group_chat'), s => gr.replaceChildren(...Object.values(s.val() || {}).sort((a, b) => a.dat - b.dat).slice(-15).map(m => el('p', `${m.non}: ${m.text}`)), el('button', 'Ekri nan gwoup la', () => say('group_chat'))));
  onValue(ref(db, 'projects'), s => pj.replaceChildren(...Object.entries(s.val() || {}).map(([id, p]) => {
    const d = el('div', ''), i = p.info || {}; d.className = 'r';
    d.append(el('b', `${i.non || id}: ${i.tit || 'San tit'} (${i.etap || '?'})`), el('p', `${i.desc || ''} ${i.link || ''}`), ...Object.values(p.comments || {}).sort((a, b) => a.dat - b.dat).slice(-4).map(m => el('p', `${m.non}: ${m.text}`)), el('button', 'Bay konsèy', () => say(`projects/${id}/comments`)));
    return d;
  })));
});
