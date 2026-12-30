const { onValueCreated } = require('firebase-functions/v2/database');
const admin = require('firebase-admin');
admin.initializeApp();
async function send(tokens, id, title, body) {
  for (let i = 0; i < tokens.length; i += 500)
    await admin.messaging().sendEachForMulticast({ tokens: tokens.slice(i, i + 500), data: { id, title, body }, webpush: { headers: { Urgency: 'high' } } });
}
const tokensOf = async path => (await admin.database().ref(path).get()).val() || {};
exports.notifyAll = onValueCreated('/notifications/{id}', async e => {
  const all = await tokensOf('fcm_tokens'), n = e.data.val();
  await send(Object.values(all).flatMap(Object.keys), e.params.id, n.title, n.body);
});
exports.notifyReply = onValueCreated('/support_chats/{cid}/{mid}', async e => {
  const m = e.data.val();
  if (m.sender === 'admin') await send(Object.keys(await tokensOf('fcm_tokens/' + e.params.cid)), e.params.mid, 'Global Plis reponn ou', m.text);
});

async function members(filter, except) {
  const users = await tokensOf('users'), toks = await tokensOf('fcm_tokens');
  return Object.keys(toks).filter(u => u !== except && users[u] && filter(users[u])).flatMap(u => Object.keys(toks[u]));
}
exports.notifyGroup = onValueCreated('/group_chat/{mid}', async e => {
  const m = e.data.val();
  await send(await members(u => u.paid || u.role === 'admin', m.uid), e.params.mid, 'Gwoup: ' + m.non, m.text);
});
exports.notifyProject = onValueCreated('/projects/{uid}/comments/{mid}', async e => {
  const m = e.data.val();
  const t = m.admin ? Object.keys(await tokensOf('fcm_tokens/' + e.params.uid)) : await members(u => u.role === 'admin', m.uid);
  await send(t, e.params.mid, m.admin ? 'Konsèy sou pwojè w' : 'Kesyon sou pwojè: ' + m.non, m.text);
});
