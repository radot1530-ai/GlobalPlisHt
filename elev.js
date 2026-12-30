import { db, auth } from './firebase-j.js';
import { ref, push, onValue } from 'https://www.gstatic.com/firebasejs/12.15.0/firebase-database.js';
const { queue, load, save, esc } = window.gp;
const h = s => document.createRange().createContextualFragment(s);
document.head.append(h(`<style>.el-tabs{display:flex;gap:8px;margin-bottom:12px}.el-tabs .on{background:var(--primary);color:#fff}.el-row{display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid var(--border);font-size:.86rem}</style>`));
$('view-fomasyon').after(h(`<main id="view-elev" class="view"><h2 class="section-title">Espas Elèv</h2>
<div class="el-tabs"><button class="btn btn-outline on" data-t="tab">Tablo</button><button class="btn btn-outline" data-t="gwp">Gwoup</button><button class="btn btn-outline" data-t="pwj">Pwojè</button></div>
<div id="el-lock" class="card">Espas sa a pou elèv ki konekte epi ki peye.</div>
<div id="el-body"><section id="el-tab"></section>
<section id="el-gwp" class="card" hidden><div id="gMsgs" class="chat-box"></div><form id="gForm"><input id="gText" maxlength="500" placeholder="Mesaj pou gwoup la" required><button class="btn btn-primary btn-block">Voye</button></form></section>
<section id="el-pwj" hidden><form id="pForm" class="card"><label>Non pwojè<input id="pTit" maxlength="80" required></label><label>Kisa li dwe fè<textarea id="pDesc" rows="3" maxlength="1000"></textarea></label><label>Lyen (GitHub, sit, Drive)<input id="pLink" type="url"></label><label>Etap<select id="pStep"><option>Lide</option><option>Plan</option><option>Ap konstwi</option><option>Tès</option><option>Fini</option></select></label><button class="btn btn-gold btn-block">Sovgade pwojè</button></form>
<div class="card"><h3>Konsèy ak kesyon</h3><div id="pMsgs" class="chat-box"></div><form id="cForm"><input id="cText" maxlength="1000" placeholder="Poze yon kesyon" required><button class="btn btn-primary btn-block">Voye</button></form></div></section></div></main>`));
document.querySelector('#view-fomasyon .section-title').after(h(`<button class="btn btn-primary btn-block" style="margin-bottom:12px" onclick="goView('elev')">Louvri Espas Elèv: tablo, gwoup, pwojè</button>`));
all('.el-tabs button').forEach(b => b.onclick = () => all('.el-tabs button').forEach(x => { x.classList.toggle('on', x === b); $('el-' + x.dataset.t).hidden = x !== b; }));

let uid = null, stops = [];
const msgs = (box, a) => { $(box).innerHTML = a.map(m => `<div class="msg ${m.uid === uid ? 'msg-user' : 'msg-admin'}"><b>${esc(m.non)}${m.admin ? ' (Fòmatè)' : ''}</b><br>${esc(m.text)}<br><small>${new Date(m.dat).toLocaleString()}</small></div>`).join('') || 'Poko gen mesaj.'; $(box).scrollTop = 1e6; };
const list = s => Object.values(s.val() || {}).sort((a, b) => a.dat - b.dat);
const fill = p => { $('pTit').value = p?.tit || ''; $('pDesc').value = p?.desc || ''; $('pLink').value = p?.link || ''; $('pStep').value = p?.etap || 'Lide'; };
function tablo() {
  const sc = { ...load('gp_profile', {}).d?.scores, ...load('gp_scores_' + uid, {}) };
  const next = SESSION_TITLES.findIndex((_, i) => !passedSessions.includes(i + 1));
  const vals = Object.values(sc);
  $('el-tab').innerHTML = `<div class="card"><b>${passedSessions.length}/12 seyans valide</b><br>Mwayèn tès: ${vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) + '%' : 'poko gen nòt'}<br>Pwochen etap: ${next < 0 ? 'Ou fini 12 seyans yo' : `Seyans ${next + 1}, ${SESSION_TITLES[next]}`}</div>` +
    [0, 1, 2, 3].map(w => `<div class="card"><h3>Semèn ${w + 1}</h3>${[1, 2, 3].map(k => { const n = w * 3 + k; return `<div class="el-row"><span>${n}. ${SESSION_TITLES[n - 1]}</span><b>${passedSessions.includes(n) ? 'Valide' + (sc[n] ? ' ' + sc[n] + '%' : '') : isSessionUnlocked(n) ? 'Ouvri' : 'Bloke'}</b></div>`; }).join('')}</div>`).join('');
}
window.gpElev = () => {
  const ok = currentUser && isPaidMember, id = ok ? currentUser.uid : null;
  $('el-lock').hidden = !!ok; $('el-body').hidden = !ok;
  if (ok) tablo();
  if (id === uid) return;
  stops.forEach(f => f()); stops = []; uid = id; fill(); msgs('gMsgs', []); msgs('pMsgs', []);
  if (!id) return;
  tablo();
  const watch = (path, key, draw, get) => { draw(load(key, get({ val: () => null }))); stops.push(onValue(ref(db, path), s => { const v = get(s); save(key, v); draw(v); }, e => console.warn(e))); };
  watch('group_chat', 'gp_group', a => msgs('gMsgs', a), list);
  watch(`projects/${id}/info`, 'gp_proj_' + id, fill, s => s.val());
  watch(`projects/${id}/comments`, 'gp_com_' + id, a => msgs('pMsgs', a), list);
};
const send = (node, extra) => queue(`${node}/${push(ref(db, node)).key}`, { uid, non: currentUser.non, admin: isAdmin, dat: Date.now(), ...extra }, false, uid);
$('gForm').onsubmit = e => { e.preventDefault(); send('group_chat', { text: $('gText').value.trim() }); $('gText').value = ''; };
$('cForm').onsubmit = e => { e.preventDefault(); send(`projects/${uid}/comments`, { text: $('cText').value.trim() }); $('cText').value = ''; };
$('pForm').onsubmit = e => { e.preventDefault(); queue(`projects/${uid}/info`, { tit: $('pTit').value.trim(), desc: $('pDesc').value.trim(), link: $('pLink').value.trim(), etap: $('pStep').value, non: currentUser.non }, false, uid); toast('Pwojè anrejistre.'); };
$('submitQuizBtn').addEventListener('click', () => {
  if (!uid || Object.keys(userAnswers).length < activeQuizQuestions.length) return;
  const score = Math.round(activeQuizQuestions.filter((q, i) => userAnswers[i] === q.answer).length / activeQuizQuestions.length * 100);
  const sc = load('gp_scores_' + uid, {}); sc[activeQuizNum] = Math.max(score, sc[activeQuizNum] || 0); save('gp_scores_' + uid, sc);
  queue('users/' + uid, { ['scores/' + activeQuizNum]: sc[activeQuizNum] }, true, uid); tablo();
});
window.gpElev();
