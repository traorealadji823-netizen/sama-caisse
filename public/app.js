/* ===== Compréhension du wolof des commerçants ===== */
const c = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/(\d)[ .](\d{3})\b/g, '$1$2').replace(/[^a-z0-9 ]/g, ' ').replace(/([a-z])\1+/g, '$1');
const mk = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [c(k), v]));
const NUM = mk({ benn: 1, ñaar: 2, ñaari: 2, ñett: 3, ñetti: 3, ñeent: 4, ñeenti: 4, juróom: 5, juróomi: 5 });
const MW = mk({ téeméer: 500, junni: 5000, fukk: 50, fukki: 50, juróom: 25 });
const UNIT = mk({ kilo: 'kg', kil: 'kg', kg: 'kg', saaku: 'sac', saak: 'sac', sac: 'sac', litr: 'L', litre: 'L', boite: 'boîte', tas: 'tas', sachet: 'sachet', paquet: 'paquet', pes: 'pièce', piece: 'pièce', douzaine: 'douzaine' });
const PROD = mk({ ceeb: 'riz', riz: 'riz', diwlin: 'huile', huile: 'huile', soble: 'oignon', oignon: 'oignon', patas: 'patate douce', kanja: 'gombo', gombo: 'gombo',
  jaxatu: 'aubergine', jahatu: 'aubergine', aubergine: 'aubergine', kani: 'piment', piment: 'piment', bissap: 'bissap', oseille: 'bissap', jën: 'poisson', poisson: 'poisson',
  yapp: 'viande', viande: 'viande', pobar: 'poivre', poivre: 'poivre', djedje: 'poisson sec', jeje: 'poisson sec', yet: 'crustacés', sipach: 'crevettes', crevettes: 'crevettes',
  poivron: 'poivron', ail: 'ail', moutarde: 'moutarde', sukar: 'sucre', sucre: 'sucre', xorom: 'sel', sel: 'sel', tomaat: 'tomate', tomate: 'tomate', mburu: 'pain', pain: 'pain',
  meew: 'lait', lait: 'lait', gerte: 'arachide', arachide: 'arachide', mil: 'mil', saabu: 'savon', savon: 'savon', attaya: 'thé', the: 'thé', cafe: 'café' });
const SELL = new Set(['jaina', 'jayna', 'jaynaa', 'diana', 'dyana', 'jena', 'jai', 'vendu', 'vendre', 'vend', 'vente', 'vendus']);
const BUY = new Set(['jenda', 'jendna', 'achete', 'acheter', 'achat', 'achats', 'achetes']);
const IGN = new Set(['a', 'pour', 'avec', 'je', 'j', 'ai', 'fait', 'naa', 'na', 'ma', 'tey', 'fcfa', 'franc', 'francs', 'cfa', 'f', 'et', 'de', 'du', 'des', 'la', 'le', 'les', 'un', 'une', 'moo', 'mo', 'ba', 'ni', 'bi', 'yi', 'ci', 'ko', 'dina', 'am']);
const prodOf = w => w && (PROD[w] || (w.length > 3 && w.endsWith('s') ? PROD[w.slice(0, -1)] : undefined));
const isNum = t => /^\d+$/.test(t);
const BOKK = c('bokk'), ENDSEG = c('bon');

function money1(t, i) {
  const a = t[i], b = t[i + 1];
  if (a === undefined) return null;
  if (isNum(a)) {
    if (b in MW) return [+a * MW[b], 2];
    if (b in UNIT || b in PROD) return null;
    return [+a, 1];
  }
  if (a in NUM && b in MW) return [NUM[a] * MW[b], 2];
  if (a === c('fukki') && b === c('dërëm')) return [50, 2];
  if (a === c('téeméer') || a === c('junni') || a === c('fukk') || a === c('fukki') || a === c('juróom')) return [MW[a], 1];
  return null;
}
function money(t, i) {
  let r = money1(t, i); if (!r) return null;
  let total = r[0], j = i + r[1];
  for (;;) {
    let k = j; if (t[k] === 'ak') k++;
    if (k === j && isNum(t[k])) break;           // deux nombres collés sans « ak » : pas une somme
    const n = money1(t, k); if (!n) break;
    total += n[0]; j = k + n[1];
  }
  return [total, j - i];
}
const cap = n => n ? n[0].toUpperCase() + n.slice(1) : '?';
function parseSegment(t) {
  const y = t.findIndex(x => x.startsWith('yor'));
  if (y >= 0) {                                   // « Moussa yorel na ma junni » = Moussa me doit 5 000 F
    const name = t.slice(0, y).filter(x => !IGN.has(x) && x !== 'ak' && !(x in PROD)).slice(-1)[0];
    for (let i = y + 1; i < t.length; i++) { const m = money(t, i); if (m) return [{ type: 'dette', name: cap(name), amount: m[0] }]; }
    return [{ type: 'dette', name: cap(name), amount: 0 }];
  }
  let type = t.includes('jend') ? 'achat' : 'vente';
  const items = []; let cur = null, last = 0, share = false;
  const fresh = () => (cur = { type, product: '', qty: '', amount: 0, priced: false }, items.push(cur), cur);
  for (let i = 0; i < t.length; i++) {
    const w = t[i];
    if (w === 'jay' || w === 'jend' || w === 'ak' || IGN.has(w)) continue;
    if (w === BOKK) { share = true; if (last) items.forEach(x => { if (!x.priced) { x.amount = last; x.priced = true; } }); continue; }
    const nextUnit = t[i + 1] in UNIT, qtyWord = isNum(w) || (w in NUM && !(t[i + 1] in MW));
    if (qtyWord && (nextUnit || prodOf(t[i + 1]))) {
      const n = isNum(w) ? +w : NUM[w];
      if (!cur || cur.product || cur.priced || cur.qty) fresh();
      cur.qty = n + (nextUnit ? ' ' + UNIT[t[i + 1]] : ''); if (nextUnit) i++; continue;
    }
    if (prodOf(w)) { if (!cur || cur.product) fresh(); cur.product = prodOf(w); continue; }
    const m = money(t, i);
    if (m) {
      let tgt = [...items].reverse().find(x => !x.priced) || fresh();
      tgt.amount = m[0]; tgt.priced = true; last = m[0];
      if (share) items.forEach(x => { if (!x.priced) { x.amount = m[0]; x.priced = true; } });
      i += m[1] - 1; cur = null; continue;
    }
    if (/^[a-z]{2,}$/.test(w) && !(w in NUM) && !(w in MW) && !(w in UNIT)) {   // produit inconnu : on garde le mot dit
      if (!cur || cur.priced) fresh();
      cur.product = cur.product ? cur.product + ' ' + w : w;
    }
  }
  return items.filter(x => x.product || x.amount);
}
function parse(text) {
  const t = c(text).split(' ').filter(Boolean).map(w => SELL.has(w) ? 'jay' : BUY.has(w) ? 'jend' : (w.endsWith('s') && w.slice(0, -1) in UNIT) ? w.slice(0, -1) : w);
  const segs = [[]]; t.forEach(w => w === ENDSEG ? segs.push([]) : segs[segs.length - 1].push(w));
  return segs.flatMap(s => parseSegment(s));
}
window.__parse = parse;   // utile pour tester dans la console

/* ===== Outils ===== */
const $ = id => document.getElementById(id);
const F = n => new Intl.NumberFormat('fr-FR').format(n) + ' F';
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => localStorage.setItem(k, JSON.stringify(v)) };
let S = { token: store.get('token', null), user: store.get('user', null) };
let draft = [];

async function api(path, body) {
  const r = await fetch('/api/' + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...(S.token ? { authorization: 'Bearer ' + S.token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({ error: 'Réponse invalide' }));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Erreur'), { status: r.status });
  return j;
}
const show = id => { ['auth', 'main', 'pay', 'admin'].forEach(x => $(x).hidden = x !== id); $('fab').hidden = id !== 'main'; if (id !== 'main') $('chat').hidden = true; window.scrollTo(0, 0); };
const toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 3500); };
const daysLeft = () => Math.ceil(((S.user?.expires || 0) - Date.now()) / 86400000);
const active = () => (S.user?.expires || 0) > Date.now();

/* ===== Compte ===== */
const deviceId = () => { let d = localStorage.getItem('device'); if (!d) { d = (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(16).slice(2)); localStorage.setItem('device', d); } return d; };
let mode = 'login';
function setMode(m) {
  mode = m; $('name-row').hidden = m === 'login';
  $('auth-go').textContent = m === 'login' ? 'Se connecter' : 'Créer mon compte (7 jours gratuits)';
  $('auth-switch').textContent = m === 'login' ? 'Pas de compte ? Créer un compte' : 'J’ai déjà un compte';
}
$('auth-switch').onclick = () => setMode(mode === 'login' ? 'register' : 'login');
$('auth-go').onclick = async () => {
  $('auth-go').disabled = true; $('auth-err').textContent = '';
  try {
    const j = await api(mode, { phone: $('phone').value, pin: $('pin').value, name: $('uname').value, email: $('email').value, device: deviceId() });
    S = { token: j.token, user: j.user }; store.set('token', j.token); store.set('user', j.user); if (j.note) toast(j.note); enter();
  } catch (e) { $('auth-err').textContent = e.message; }
  $('auth-go').disabled = false;
};
$('logout').onclick = () => { localStorage.removeItem('token'); localStorage.removeItem('user'); S = { token: null, user: null }; show('auth'); };

async function refresh() {
  if (!S.token) return;
  try { S.user = await api('me'); store.set('user', S.user); }
  catch (e) { if (e.status === 401) { S = { token: null, user: null }; localStorage.removeItem('token'); } }
}
async function enter() {
  if (!S.token) return show('auth');
  await refresh(); if (!S.token) return show('auth');
  $('hello').textContent = S.user.name;
  $('admin-btn').hidden = S.user.role === 'user';
  $('coadmin-tag').hidden = S.user.role !== 'coadmin';
  renderStatus(); renderLedger();
  if (!active()) { openPay(); } else show('main');
}
function renderStatus() {
  const d = daysLeft(), el = $('status');
  el.className = 'status ' + (d <= 0 ? 'bad' : d <= 3 ? 'warn' : '');
  el.textContent = d <= 0 ? 'Abonnement terminé' : d === 1 ? 'Il reste 1 jour' : `Il reste ${d} jours`;
}
function openPay() {
  $('pay-price').textContent = F(S.user.price || 1000); $('pay-num').textContent = (S.user.payNumber || '').replace(/(\d{2})(\d{3})(\d{2})(\d{2})/, '$1 $2 $3 $4');
  const msg = encodeURIComponent(`Bonjour, j'ai payé l'abonnement Sama Caisse (${S.user.price || 1000} F). Mon numéro : ${S.user.phone}. Nom : ${S.user.name}.`);
  $('pay-wa').href = `https://wa.me/221${S.user.payNumber}?text=${msg}`;
  $('pay-back').hidden = !active(); show('pay');
}
$('pay-btn').onclick = openPay; $('pay-back').onclick = () => show('main');
$('pay-check').onclick = async () => { await refresh(); if (active()) { toast('Abonnement actif. Merci !'); enter(); } else toast('Paiement pas encore validé. Réessaie dans quelques minutes.'); };

/* ===== Voix ===== */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, listening = false;
function say(text) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'fr-FR'; u.rate = .9; speechSynthesis.speak(u); } catch {} }
$('mic').onclick = () => {
  if (!active()) return openPay();
  if (!SR) return toast('La dictée n’est pas disponible sur ce navigateur. Utilise Chrome, ou écris dans la case.');
  if (listening) return rec.stop();
  rec = new SR(); rec.lang = 'fr-FR'; rec.interimResults = true; rec.continuous = true;
  rec.onstart = () => { listening = true; $('mic').classList.add('on'); $('mic-label').textContent = 'Je t’écoute… (touche pour arrêter)'; };
  rec.onresult = e => { $('text').value = [...e.results].map(r => r[0].transcript).join(' '); };
  rec.onerror = e => { toast(e.error === 'not-allowed' ? 'Autorise le micro pour parler.' : 'Le micro a eu un problème. Réessaie.'); };
  rec.onend = () => { listening = false; $('mic').classList.remove('on'); $('mic-label').textContent = 'Touche pour parler'; if ($('text').value.trim()) understand(); };
  rec.start();
};
$('understand').onclick = () => { if (!active()) return openPay(); understand(); };
function understand() {
  const txt = $('text').value.trim(); if (!txt) return toast('Dis ou écris d’abord quelque chose.');
  draft = parse(txt);
  if (!draft.length) { $('draft').hidden = true; return toast('Je n’ai rien compris. Essaie : « jaay naa 2 kilo ceeb ñaari téeméer ».'); }
  renderDraft();
  const lines = draft.map(x => x.type === 'dette' ? `${x.name} te doit ${x.amount} francs` : `${x.type === 'achat' ? 'Achat' : 'Vente'} : ${x.qty ? x.qty + ' de ' : ''}${x.product || 'produit'}, ${x.amount} francs`);
  say('J’ai compris. ' + lines.join('. ') + '. C’est bon ?');
}
function renderDraft() {
  $('draft').hidden = false;
  $('draft-list').innerHTML = draft.map((x, i) => x.type === 'dette'
    ? `<li><b>Dette</b> <input data-i="${i}" data-k="name" value="${x.name}"> doit <input data-i="${i}" data-k="amount" inputmode="numeric" value="${x.amount}"> F</li>`
    : `<li><select data-i="${i}" data-k="type"><option value="vente"${x.type === 'vente' ? ' selected' : ''}>Vente</option><option value="achat"${x.type === 'achat' ? ' selected' : ''}>Achat</option></select>
       <input data-i="${i}" data-k="qty" placeholder="quantité" value="${x.qty}"> <input data-i="${i}" data-k="product" placeholder="produit" value="${x.product}">
       <input data-i="${i}" data-k="amount" inputmode="numeric" value="${x.amount}"> F</li>`).join('');
  $('draft-list').querySelectorAll('[data-k]').forEach(el => el.onchange = () => { const x = draft[el.dataset.i]; x[el.dataset.k] = el.dataset.k === 'amount' ? (parseInt(el.value.replace(/\D/g, '')) || 0) : el.value; });
}
$('repeat').onclick = understand;
$('cancel').onclick = () => { draft = []; $('draft').hidden = true; speechSynthesis.cancel(); };
$('confirm').onclick = () => {
  const led = store.get('ledger', []); const now = Date.now();
  draft.forEach(x => led.push({ ...x, t: now, id: now + Math.random() }));
  store.set('ledger', led); draft = []; $('draft').hidden = true; $('text').value = ''; renderLedger(); toast('Enregistré ✔'); say('C’est enregistré.');
};

/* ===== Cahier du jour ===== */
function renderLedger() {
  const led = store.get('ledger', []), today = new Date().toDateString();
  const day = led.filter(x => new Date(x.t).toDateString() === today);
  const sum = t => day.filter(x => x.type === t).reduce((a, x) => a + (+x.amount || 0), 0);
  const v = sum('vente'), a = sum('achat');
  $('s-v').textContent = F(v); $('s-a').textContent = F(a); $('s-b').textContent = F(v - a);
  $('s-b').parentElement.classList.toggle('neg', v - a < 0);
  const debts = led.filter(x => x.type === 'dette' && !x.paid);
  $('debts').innerHTML = debts.length ? debts.map(x => `<li><span>${x.name}</span><b>${F(x.amount)}</b><button data-pay="${x.id}">Payé</button></li>`).join('') : '<li class="empty">Aucune dette.</li>';
  $('debts').querySelectorAll('[data-pay]').forEach(b => b.onclick = () => { const l = store.get('ledger', []); const x = l.find(y => String(y.id) === b.dataset.pay); if (x) x.paid = true; store.set('ledger', l); renderLedger(); });
  $('today').innerHTML = day.length ? [...day].reverse().map(x => `<li class="${x.type}"><span>${x.type === 'dette' ? 'Dette · ' + x.name : (x.qty ? x.qty + ' · ' : '') + (x.product || '—')}</span><b>${x.type === 'achat' ? '−' : x.type === 'vente' ? '+' : ''}${F(x.amount)}</b><button class="del" data-del="${x.id}" aria-label="Supprimer">✕</button></li>`).join('') : '<li class="empty">Rien aujourd’hui. Touche le micro.</li>';
  $('today').querySelectorAll('[data-del]').forEach(b => b.onclick = () => { store.set('ledger', store.get('ledger', []).filter(y => String(y.id) !== b.dataset.del)); renderLedger(); });
}

/* ===== Assistant (Sama Xarit) ===== */
let chat = [];
const bubble = (t, who) => { const d = document.createElement('div'); d.className = 'm ' + who; d.textContent = t; $('msgs').appendChild(d); $('msgs').scrollTop = 1e6; return d; };
function dayContext() {
  const l = store.get('ledger', []).filter(x => new Date(x.t).toDateString() === new Date().toDateString());
  const s = t => l.filter(x => x.type === t).reduce((a, x) => a + (+x.amount || 0), 0);
  const dettes = store.get('ledger', []).filter(x => x.type === 'dette' && !x.paid);
  return `ventes ${s('vente')} F, achats ${s('achat')} F, dettes à recevoir ${dettes.reduce((a, x) => a + (+x.amount || 0), 0)} F (${dettes.length} personnes)`;
}
$('fab').onclick = () => {
  $('chat').hidden = false;
  if (!$('msgs').children.length) bubble('Salaam ! Je suis Sama Xarit, ton assistant. Demande-moi comment utiliser l’appli ou un conseil pour ta boutique.', 'a');
  $('chat-q').focus();
};
$('chat-x').onclick = () => { $('chat').hidden = true; speechSynthesis.cancel(); };
async function ask() {
  const q = $('chat-q').value.trim(); if (!q) return;
  if (!active()) { $('chat').hidden = true; return openPay(); }
  $('chat-q').value = ''; bubble(q, 'u'); chat.push({ role: 'user', content: q });
  const wait = bubble('…', 'a'); $('chat-go').disabled = true;
  try {
    const j = await api('assistant', { messages: chat, context: dayContext() });
    wait.textContent = j.reply; chat.push({ role: 'assistant', content: j.reply }); say(j.reply);
  } catch (e) { wait.textContent = e.message; chat.pop(); }
  $('chat-go').disabled = false;
}
$('chat-go').onclick = ask; $('chat-q').onkeydown = e => { if (e.key === 'Enter') ask(); };
$('chat-mic').onclick = () => {
  if (!SR) return toast('La dictée n’est pas disponible ici. Écris ta question.');
  const r = new SR(); r.lang = 'fr-FR'; r.onresult = e => { $('chat-q').value = e.results[0][0].transcript; ask(); }; r.onerror = () => toast('Le micro a eu un problème.'); r.start();
};

/* ===== Administration (admin + co-administrateur) ===== */
$('admin-btn').onclick = async () => { show('admin'); loadUsers(); };
$('admin-back').onclick = () => show('main');
async function loadUsers() {
  $('users').innerHTML = '<li class="empty">Chargement…</li>';
  try {
    const { users } = await api('admin/users');
    $('users').innerHTML = users.map(u => {
      const d = Math.ceil((u.expires - Date.now()) / 86400000);
      return `<li><div><b>${u.name}</b> ${u.role !== 'user' ? `<em>${u.role === 'admin' ? 'admin' : 'co-admin'}</em>` : ''}<br><small>${u.phone}${u.email ? ' · ' + u.email : ''} · ${d > 0 ? d + ' j restants' : 'expiré'} · payé ${u.paid} fois</small></div>
      <div class="act"><button data-act="30" data-p="${u.phone}">+1 mois payé</button>
      ${S.user.role === 'admin' && u.role !== 'admin' ? `<button data-co="${u.role === 'coadmin' ? 0 : 1}" data-p="${u.phone}">${u.role === 'coadmin' ? 'Retirer co-admin' : 'Co-admin'}</button>` : ''}</div></li>`;
    }).join('') || '<li class="empty">Aucun utilisateur.</li>';
    $('users').querySelectorAll('[data-act]').forEach(b => b.onclick = async () => { await api('admin/activate', { phone: b.dataset.p, days: +b.dataset.act }); toast('Activé ✔'); loadUsers(); });
    $('users').querySelectorAll('[data-co]').forEach(b => b.onclick = async () => { await api('admin/coadmin', { phone: b.dataset.p, on: b.dataset.co === '1' }); toast('Mis à jour ✔'); loadUsers(); });
  } catch (e) { $('users').innerHTML = `<li class="empty">${e.message}</li>`; }
}
$('co-add').onclick = async () => {
  try { await api('admin/coadmin', { phone: $('co-phone').value, on: true }); toast('Co-administrateur ajouté ✔'); $('co-phone').value = ''; loadUsers(); }
  catch (e) { toast(e.message); }
};

/* ===== Installation sur le téléphone ===== */
let deferred = null;
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; if (!standalone) $('install').hidden = false; });
window.addEventListener('appinstalled', () => { $('install').hidden = true; toast('Sama Caisse est installée sur ton téléphone ✔'); });
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
if (!standalone && ios) { $('install').hidden = false; }
$('install-btn').onclick = async () => {
  if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; $('install').hidden = true; }
  else if (ios) alert('Sur iPhone : touche le bouton Partager (carré avec une flèche) puis « Sur l’écran d’accueil ».');
  else alert('Ouvre le menu ⋮ de Chrome puis touche « Installer l’application ».');
};
$('share-wa').onclick = () => { const m = encodeURIComponent('Sama Caisse : ton cahier de caisse en wolof. Installe-la ici : ' + location.origin + '/?src=wa'); location.href = 'https://wa.me/?text=' + m; };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
setMode(new URLSearchParams(location.search).get('src') ? 'register' : 'login');
enter();
