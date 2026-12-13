import * as E from './engine.js';
import { docThumb, renderDoc, sampleScore, readUpload } from './docs.js';

const KEY = 'docsdesk-demo-v1';
const hooks = { score: s => sampleScore(s) };
let S = load();
let hero = null, autoTimer = null;

// ---------- persistence ----------
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return s; } catch (e) {}
  return E.createState();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Browser storage full: Reset dabaiye', 'warn'); } }
function commit(rerender = true) { save(); if (rerender) renderDemo(); }

// ---------- utils ----------
const $ = (sel, el = document) => el.querySelector(sel);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nl = t => esc(t).replace(/\n/g, '<br>');
const rupee = n => '₹' + Math.round(n).toLocaleString('en-IN');
const ROLE_NAMES = { staff: 'Staff', owner: 'CA / Owner', super: 'Super-admin (aap)' };
const PERSONA = { manual: 'Aap chala rahe hain', prompt: 'Jaldi bhejta hai', slow: '2 reminder ke baad', partial: 'Aadha bhejta hai', blurry: 'Dhundhli photo', ghost: 'Jawab nahi deta' };
const STATUS = {
  not_started: ['Shuru nahi hua', 'n'], reminding: ['Reminder chal raha', 'a'], unclear: ['Saaf photo maangi', 'b'],
  call: ['Call karna hai', 'r'], ready: ['Filing ke liye ready', 'g'], filed: ['File ho gaya', 'g2'], paid: ['Fees mil gayi', 'p'],
};
const ORDER = ['call', 'unclear', 'reminding', 'ready', 'not_started', 'filed', 'paid'];
const canOwner = () => S.ui.role !== 'staff';
const isSuper = () => S.ui.role === 'super';

function toast(text, kind = 'info') {
  const box = $('#toasts'); if (!box) return;
  const t = document.createElement('div'); t.className = `toast ${kind}`; t.textContent = text; box.appendChild(t);
  requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, 3200);
}

function fileThumb(f, cls = '') {
  if (!f) return '';
  if (f.kind === 'pdf' && !f.sample) return `<div class="pdf ${cls}"><span>PDF</span></div>`;
  if (f.sample) return `<img class="${cls}" src="${docThumb(f.sample, 200)}" alt="${esc(f.name)}">`;
  if (f.thumb) return `<img class="${cls}" src="${f.thumb}" alt="${esc(f.name)}">`;
  return `<div class="pdf ${cls}"><span>FILE</span></div>`;
}

// ---------- router ----------
function route() {
  const demo = location.hash.startsWith('#/demo');
  document.body.classList.toggle('in-demo', demo);
  $('#landing').hidden = demo; $('#demo').hidden = !demo;
  if (demo) {
    if (hero) { hero.dispose(); hero = null; }
    renderDemo();
    window.scrollTo(0, 0);
  } else {
    stopAuto();
    startLanding();
  }
}

async function startLanding() {
  if (hero) return;
  const box = $('#hero3d');
  try { const m = await import('./hero3d.js'); if (!hero && !document.body.classList.contains('in-demo')) hero = m.startHero(box); }
  catch (e) { console.warn('3D load failed', e); box.classList.add('no-webgl'); }
}

// ---------- demo shell ----------
function renderDemo() {
  const s = E.stats(S);
  $('#d-date').innerHTML = `<b>${E.fmtDate(S.today)} 2026</b><small>${S.today < '2026-12-03' ? 'kal checklist jaayegi' : 'aaj ka din'}</small>`;
  $('#d-role').value = S.ui.role;
  $('#d-auto').classList.toggle('on', !!autoTimer);
  $('#d-auto').innerHTML = autoTimer ? '⏸ Rokiye' : '▶ Auto-play';
  const nav = [
    ['dash', 'Dashboard', svgI('grid')],
    ['inbox', `Inbox${s.inbox ? ` <em>${s.inbox}</em>` : ''}`, svgI('chat')],
    ['folders', 'Folders', svgI('folder')],
    ...(canOwner() ? [['clients', 'Clients', svgI('users')], ['settings', 'Settings', svgI('gear')]] : []),
    ...(isSuper() ? [['admin', 'Super-admin', svgI('shield')]] : []),
  ];
  if (!nav.some(n => n[0] === S.ui.view)) S.ui.view = 'dash';
  $('#d-nav').innerHTML = nav.map(([k, l, i]) => `<button class="${S.ui.view === k ? 'on' : ''}" data-act="view" data-v="${k}">${i}<span>${l}</span></button>`).join('')
    + `<div class="nav-foot"><b>${esc(E.FIRM.name)}</b><span>${ROLE_NAMES[S.ui.role]}</span></div>`;
  const views = { dash: viewDash, inbox: viewInbox, folders: viewFolders, clients: viewClients, settings: viewSettings, admin: viewAdmin };
  $('#d-main').innerHTML = views[S.ui.view]();
  document.body.dataset.mtab = S.ui.mobileTab; // before renderPhone, so the chat is visible when it scrolls to the newest message
  renderPhone();
  renderDrawer();
}

function svgI(n) {
  const p = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    folder: '<path d="M3 7h7l2 2h9v10H3z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.5c2.4.2 4 1.8 4.5 4.5"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.2 5.2l2.1 2.1M16.7 16.7l2.1 2.1M5.2 18.8l2.1-2.1M16.7 7.3l2.1-2.1"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/>',
  }[n];
  return `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${p}</svg>`;
}

// ---------- dashboard ----------
function tourSteps() {
  const me = S.clients.find(c => c.persona === 'manual');
  const myFiles = S.files.filter(f => me && f.clientId === me.id && !f.sample?.type?.startsWith('ack')).length;
  return [
    { done: S.today >= '2026-12-03', t: '"Agla din" dabaiye', d: '3 Dec ko 10:00 baje sab clients ko apne aap checklist jaati hai.', act: S.today < '2026-12-03' ? '<button class="btn sm" data-act="next">Agla din ▶</button>' : '' },
    { done: myFiles > 0, t: `Phone mein ${me ? esc(me.name) : 'client'} bankar document bhejiye`, d: 'Dhundhli photo bhej ke dekhiye: system turant dobara maangta hai.', act: `<button class="btn sm ghost" data-act="chat" data-id="${me?.id}">Phone kholiye</button>` },
    { done: S.cycles.some(y => y.status === 'call'), t: '"+3 din" se reminders dekhiye', d: '3 reminder ke baad bhi chup clients "Call karna hai" mein aa jaate hain.', act: '<button class="btn sm ghost" data-act="next3">+3 din ⏩</button>' },
    { done: S.cycles.some(y => y.filedOn), t: 'Ready client ko "File karein" dabaiye', d: 'Ack PDF aur fees ka UPI link client ko apne aap jaata hai.', act: '' },
  ];
}

function viewDash() {
  const s = E.stats(S);
  const f = S.ui.filter;
  const tour = tourSteps();
  const rows = S.cycles.map(y => ({ y, c: E.client(S, y.clientId) }))
    .filter(({ y }) => f === 'all' || (f === 'done' ? ['ready', 'filed', 'paid'].includes(y.status) : y.status === f))
    .sort((a, b) => ORDER.indexOf(a.y.status) - ORDER.indexOf(b.y.status) || a.c.name.localeCompare(b.c.name));
  const kpi = (k, v, l, cls) => `<button class="kpi ${cls} ${f === k ? 'on' : ''}" data-act="filter" data-f="${k}"><b>${v}</b><span>${l}</span></button>`;
  return `
  ${S.ui.tourHidden ? '' : `<section class="tour">
    <div class="tour-h"><b>Demo kaise chalayein</b><button class="x" data-act="tour-hide" title="Band karein">×</button></div>
    <ol>${tour.map((t, i) => `<li class="${t.done ? 'done' : ''}"><span class="tick">${t.done ? '✓' : i + 1}</span><div><b>${t.t}</b><p>${t.d}</p></div>${t.done ? '' : t.act}</li>`).join('')}</ol>
  </section>`}
  <div class="kpis">
    ${kpi('done', s.done, 'Poore documents aa gaye', 'k1')}
    ${kpi('reminding', s.reminding, 'Reminder chal raha', 'k2')}
    ${kpi('unclear', s.unclear, 'Saaf photo maangi', 'k4')}
    ${kpi('call', s.call, 'Call karna hai', 'k3')}
    <div class="kpi k5"><b>${rupee(s.collected)}</b><span>Fees UPI se mili</span></div>
  </div>
  ${s.inbox ? `<button class="alert" data-act="view" data-v="inbox">💬 ${s.inbox} client ne message kiya hai. Jawab dijiye →</button>` : ''}
  <section class="card">
    <div class="card-h">
      <div><h3>Pending documents · ${E.PERIOD}</h3><p>${s.total} clients · sabse upar wahi jinka kaam ruka hai</p></div>
      <div class="chips">
        ${[['all', 'Sab'], ['call', 'Call'], ['unclear', 'Photo'], ['reminding', 'Reminder'], ['done', 'Aa gaye']].map(([k, l]) => `<button class="chip ${f === k ? 'on' : ''}" data-act="filter" data-f="${k}">${l}</button>`).join('')}
        ${S.cycles.some(y => y.status === 'ready') ? `<button class="btn sm" data-act="file-all">Ready wale file karein</button>` : ''}
      </div>
    </div>
    <div class="table-wrap"><table class="tbl dash-tbl">
      <thead><tr><th>Client</th><th>Documents</th><th>Baaki</th><th>Reminders</th><th>Last date</th><th>Status</th><th></th></tr></thead>
      <tbody>${rows.map(({ y, c }) => rowHtml(y, c)).join('') || `<tr><td colspan="7" class="empty">Is filter mein koi client nahi.</td></tr>`}</tbody>
    </table></div>
  </section>
  <section class="card">
    <div class="card-h"><div><h3>Aaj kya hua</h3><p>System ne apne aap kya kiya</p></div></div>
    <ul class="feed">${S.log.slice(0, 10).map(l => `<li class="${l.kind}"><span>${E.fmtDate(l.date)}</span>${esc(l.text)}</li>`).join('')}</ul>
  </section>`;
}

function rowHtml(y, c) {
  const got = y.items.filter(i => i.status === 'received').length;
  const pend = E.pendingItems(y);
  const [sl, sc] = STATUS[y.status];
  let act = `<button class="btn sm ghost" data-act="open" data-id="${y.id}">Dekhiye</button>`;
  if (y.status === 'ready') act = `<button class="btn sm" data-act="file" data-id="${y.id}">File karein</button>`;
  if (y.status === 'call') act = `<button class="btn sm warn" data-act="open" data-id="${y.id}">📞 Call</button>`;
  return `<tr data-act="open" data-id="${y.id}" class="${c.paused ? 'paused' : ''}">
    <td><b>${esc(c.name)}</b><small>${esc(y.ret)}${c.paused ? ' · <i>VIP: reminders paused</i>' : ''}${!c.consent ? ' · <i>STOP kiya</i>' : ''}</small></td>
    <td><div class="prog"><i style="width:${(got / y.items.length) * 100}%"></i></div><small>${got}/${y.items.length}</small></td>
    <td class="pend">${pend.length ? pend.map(i => `<span class="${i.status === 'unclear' ? 'u' : ''}">${esc(i.name)}</span>`).join('') : '<span class="ok">Kuch nahi</span>'}</td>
    <td><div class="dots">${[1, 2, 3].map(n => `<i class="${y.reminders >= n ? 'on' : ''}"></i>`).join('')}</div></td>
    <td>${E.fmtDate(E.lastDateFor(y.ret))}</td>
    <td><span class="st ${sc}">${sl}</span></td>
    <td class="act">${act}</td>
  </tr>`;
}

// ---------- drawer (client detail) ----------
function renderDrawer() {
  const el = $('#drawer');
  const y = S.cycles.find(x => x.id === S.ui.drawer);
  el.classList.toggle('open', !!y);
  if (!y) { el.innerHTML = ''; return; }
  const c = E.client(S, y.clientId);
  const [sl, sc] = STATUS[y.status];
  const files = S.files.filter(f => f.clientId === c.id);
  el.innerHTML = `
    <div class="dr-h"><div><h3>${esc(c.name)}</h3><p>${esc(c.contact)} · ${esc(c.phone)} · ${esc(y.ret)} · fees ${rupee(c.fee)}</p></div><button class="x" data-act="close">×</button></div>
    <div class="dr-b">
      <div class="row"><span class="st ${sc}">${sl}</span>${y.reminders ? `<span class="muted">${y.reminders} reminder gaye</span>` : ''}${c.persona !== 'manual' ? `<span class="muted">Demo behaviour: ${PERSONA[c.persona]}</span>` : ''}</div>
      <h4>Checklist</h4>
      <ul class="chk">${y.items.map(i => {
        const fs = i.fileIds.map(id => S.files.find(f => f.id === id));
        return `<li class="${i.status}"><span class="ic">${i.status === 'received' ? '✓' : i.status === 'unclear' ? '!' : '•'}</span><b>${esc(i.name)}</b><em>${i.status === 'received' ? 'Mil gaya' : i.status === 'unclear' ? 'Saaf photo maangi' : 'Baaki'}</em>
          <div class="th">${fs.map(f => `<button data-act="preview" data-id="${f.id}">${fileThumb(f)}</button>`).join('')}</div></li>`;
      }).join('')}</ul>
      <div class="actions">
        ${y.status === 'ready' ? `<button class="btn" data-act="file" data-id="${y.id}">Return file karein + ack bhejiye</button>` : ''}
        ${y.status === 'call' ? `<button class="btn warn" data-act="called" data-id="${y.id}">📞 Call ho gaya (note likhiye)</button><button class="btn ghost" data-act="restart" data-id="${y.id}">Reminders dobara shuru</button>` : ''}
        <button class="btn ghost" data-act="chat" data-id="${c.id}">Chat dekhiye</button>
        ${canOwner() ? `<label class="tog"><input type="checkbox" data-act="pause" data-id="${c.id}" ${c.paused ? 'checked' : ''}> Reminders pause (VIP)</label>` : ''}
      </div>
      ${y.notes.length ? `<h4>Call notes</h4><ul class="notes">${y.notes.map(n => `<li><span>${E.fmtDate(n.date)}</span>${esc(n.text)}</li>`).join('')}</ul>` : ''}
      <h4>Saari files (${files.length})</h4>
      <div class="files">${files.map(f => `<button class="file ${f.flag || ''}" data-act="preview" data-id="${f.id}">${fileThumb(f)}<span>${esc(f.path ? f.path.split('/').slice(-2).join('/') : f.name)}</span></button>`).join('') || '<p class="muted">Abhi koi file nahi.</p>'}</div>
    </div>`;
}

// ---------- inbox ----------
function viewInbox() {
  const items = S.inbox;
  return `<section class="card"><div class="card-h"><div><h3>Client messages</h3><p>Jo bhi client likhta hai ("call me", sawaal), woh yahan aata hai. System inka jawab khud nahi deta.</p></div></div>
  ${items.length ? `<ul class="inbox">${items.map(i => {
    const c = E.client(S, i.clientId);
    return `<li class="${i.done ? 'done' : ''}"><div><b>${esc(c.name)}</b><span>${E.fmtDate(i.date)}</span><p>"${esc(i.text)}"</p></div>
      ${i.done ? '<em>Jawab diya ✓</em>' : `<form data-act="reply" data-id="${i.id}"><input name="t" value="Namaste ${esc(c.contact.split(' ')[0])} ji, main aapko aaj shaam 5 baje call karti hoon 🙏" required><button class="btn sm">Bhejiye</button></form>`}</li>`;
  }).join('')}</ul>` : `<p class="empty-big">Abhi koi message nahi.<br><small>Phone mein client bankar "call me" likh ke dekhiye.</small></p>`}</section>`;
}

// ---------- folders ----------
function viewFolders() {
  const sel = S.ui.folder || S.clients[0].id;
  const c = E.client(S, sel) || S.clients[0];
  const files = S.files.filter(f => f.clientId === c.id && f.path);
  const groups = {};
  files.forEach(f => { const dir = f.path.split('/').slice(0, -1).join(' / '); (groups[dir] = groups[dir] || []).push(f); });
  return `<section class="card folders">
    <div class="card-h"><div><h3>Auto folders</h3><p>Har file apne aap: client / saal / mahina / document. (Asli setup mein ye aapke Google Drive ya India server pe.)</p></div></div>
    <div class="fold">
      <ul class="tree">${S.clients.map(x => { const n = S.files.filter(f => f.clientId === x.id && f.path).length; return `<li><button class="${x.id === c.id ? 'on' : ''}" data-act="folder" data-id="${x.id}">📁 ${esc(x.name)}<em>${n}</em></button></li>`; }).join('')}</ul>
      <div class="fgrid">${Object.keys(groups).length ? Object.entries(groups).map(([dir, fs]) => `<div class="fgroup"><h5>📂 ${esc(dir)}</h5><div class="files">${fs.map(f => `<button class="file ${f.flag || ''}" data-act="preview" data-id="${f.id}">${fileThumb(f)}<span>${esc(f.path.split('/').pop())}</span></button>`).join('')}</div></div>`).join('') : `<p class="empty-big">${esc(c.name)} ka folder abhi khaali hai.</p>`}</div>
    </div></section>`;
}

// ---------- clients (owner) ----------
function viewClients() {
  return `<section class="card"><div class="card-h"><div><h3>Clients (${S.clients.length})</h3><p>Owner yahan clients jodta hai, VIP ke reminders pause karta hai. Staff ko ye page nahi dikhta.</p></div></div>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>Client</th><th>WhatsApp</th><th>Return</th><th>Fees</th><th>Consent</th><th>Reminders</th><th>Demo behaviour</th></tr></thead><tbody>
    ${S.clients.map(c => `<tr><td><b>${esc(c.name)}</b><small>${esc(c.contact)}</small></td><td>${esc(c.phone)}</td><td>${esc(c.ret)}</td><td>${rupee(c.fee)}</td>
      <td>${c.consent ? '<span class="st g">Haan</span>' : '<span class="st r">STOP</span>'}</td>
      <td><label class="tog"><input type="checkbox" data-act="pause" data-id="${c.id}" ${c.paused ? '' : 'checked'}> ${c.paused ? 'Paused' : 'Chalu'}</label></td>
      <td class="muted">${PERSONA[c.persona]}</td></tr>`).join('')}
    </tbody></table></div></section>
  <div class="two">
    <section class="card"><h3>Naya client jodiye</h3>
      <form class="form" data-act="add-client">
        <label>Business ka naam<input name="name" required placeholder="Jaise: Patel Kirana Store"></label>
        <label>Contact person<input name="contact" placeholder="Jaise: Jignesh Patel"></label>
        <label>WhatsApp number<input name="phone" required placeholder="99999 12345"></label>
        <label>Return<select name="ret">${Object.entries(E.RETURNS).map(([k, r]) => `<option value="${k}">${r.label}</option>`).join('')}</select></label>
        <label>Monthly fees (₹)<input name="fee" type="number" min="0" placeholder="1500"></label>
        <button class="btn">Client jodiye</button>
        <p class="hint">Naye client ko pehle consent message jaata hai. Checklist agle din 10:00 baje.</p>
      </form></section>
    <section class="card"><h3>Excel / Tally se import</h3>
      <p class="hint">CSV columns: name, phone, return (GSTR-3B / GSTR-1 / ITR), fee</p>
      <form class="form" data-act="import">
        <textarea name="csv" rows="6">name,phone,return,fee
Patel Kirana Store,99999 22001,GSTR-3B,1200
Shah Opticals,99999 22002,GSTR-1,800</textarea>
        <div class="row"><label class="btn ghost file-in">CSV file chuniye<input type="file" accept=".csv,text/csv" data-act="csv-file" hidden></label><button class="btn">Import karein</button></div>
      </form></section>
  </div>`;
}

// ---------- settings (owner) ----------
function viewSettings() {
  return `<div class="two">
  <section class="card"><h3>Plan</h3><p class="hint">Plan badal ke dekhiye: Starter mein photo check aur UPI link band ho jaate hain.</p>
    <div class="plans">
      ${[['starter', 'Starter', '₹25,000 + ₹2,000/mo', ['Checklist + auto reminders', 'Pending dashboard', 'Auto folders']], ['complete', 'Complete', '₹45,000 + ₹3,000/mo', ['Starter ka sab kuch', 'Blurry photo check', 'Filing ack + UPI fees link']]]
        .map(([k, n, p, f]) => `<button class="plan ${S.plan === k ? 'on' : ''}" data-act="plan" data-v="${k}"><b>${n}</b><span>${p}</span><ul>${f.map(x => `<li>${x}</li>`).join('')}</ul></button>`).join('')}
    </div></section>
  <section class="card"><h3>Staff logins</h3>
    <ul class="staff">${S.staff.map(u => `<li><b>${esc(u.name)}</b><span class="st ${u.role === 'Owner' ? 'p' : 'n'}">${u.role}</span>${u.role !== 'Owner' ? `<button class="x" data-act="del-staff" data-id="${u.id}" title="Hataiye">×</button>` : ''}</li>`).join('')}</ul>
    <form class="form inline" data-act="add-staff"><input name="name" placeholder="Naam" required><button class="btn sm">Staff jodiye</button></form>
  </section></div>
  <section class="card"><h3>Document checklists</h3><p class="hint">Har return type ke liye ek line = ek document. Badlav naye clients pe lagega.</p>
    <form class="form checklists" data-act="save-checklists">
      ${Object.keys(E.RETURNS).map(k => `<label>${E.RETURNS[k].label}<textarea name="${k}" rows="4">${esc(S.checklists[k].join('\n'))}</textarea></label>`).join('')}
      <button class="btn">Save karein</button>
    </form></section>
  <section class="card"><h3>Kaun kya kar sakta hai</h3>
    <div class="table-wrap"><table class="tbl perm"><thead><tr><th></th><th>Staff</th><th>CA / Owner</th><th>Super-admin (aap)</th></tr></thead><tbody>
    ${[['Pending list, call list, files dekhna', 1, 1, 1], ['Ack upload karke file mark karna', 1, 1, 1], ['Client messages ka jawab', 1, 1, 1], ['Clients jodna / import', 0, 1, 1], ['VIP ke reminders pause', 0, 1, 1], ['Checklist aur staff logins', 0, 1, 1], ['WhatsApp number, Meta templates', 0, 0, 1], ['Payment keys, reminder schedule', 0, 0, 1], ['Saari firms, message log, usage', 0, 0, 1]]
      .map(([t, ...r]) => `<tr><td>${t}</td>${r.map(v => `<td>${v ? '<span class="yes">✓</span>' : '<span class="no">—</span>'}</td>`).join('')}</tr>`).join('')}
    </tbody></table></div></section>`;
}

// ---------- super-admin ----------
function viewAdmin() {
  const s = E.stats(S);
  const log = S.messages.filter(m => m.dir === 'out').slice(-40).reverse();
  return `<div class="kpis">
    <div class="kpi k4"><b>3</b><span>Firms</span></div>
    <div class="kpi k1"><b>${S.messages.length}</b><span>WhatsApp messages</span></div>
    <div class="kpi k2"><b>${s.templates}</b><span>Business templates (paid)</span></div>
    <div class="kpi k5"><b>₹${s.cost.toFixed(2)}</b><span>Meta charges (approx)</span></div>
  </div>
  <section class="card"><h3>Firms</h3><div class="table-wrap"><table class="tbl"><thead><tr><th>Firm</th><th>Plan</th><th>Clients</th><th>Number</th><th>Status</th></tr></thead><tbody>
    <tr><td><b>${esc(E.FIRM.name)}</b><small>${E.FIRM.city} · ye demo</small></td><td>${S.plan === 'complete' ? 'Complete' : 'Starter'}</td><td>${S.clients.length}</td><td>+91 99999 00001</td><td><span class="st g">Live</span></td></tr>
    <tr><td><b>Iyer &amp; Co.</b><small>Pune · sample</small></td><td>Starter</td><td>86</td><td>+91 99999 00002</td><td><span class="st g">Live</span></td></tr>
    <tr><td><b>Khanna Tax Consultants</b><small>Delhi · sample</small></td><td>Complete</td><td>142</td><td>Meta verification</td><td><span class="st a">Setup</span></td></tr>
  </tbody></table></div></section>
  <div class="two">
  <section class="card"><h3>WhatsApp templates (Meta)</h3><p class="hint">Template wording sirf super-admin badalta hai: Meta approval chahiye hota hai.</p>
    <ul class="tmpl">${E.TEMPLATES.map(t => `<li><code>${t.name}</code><span>${t.purpose}</span><em class="st ${t.status === 'Approved' ? 'g' : 'a'}">${t.status}</em></li>`).join('')}</ul></section>
  <section class="card"><h3>Photo check sensitivity</h3><p class="hint">Sharpness score is number se kam ho toh photo "dhundhli" maani jaati hai.</p>
    <div class="slider"><input type="range" min="50" max="1500" step="10" value="${E.BLUR_THRESHOLD}" data-act="thresh"><b id="thv">${E.BLUR_THRESHOLD}</b></div>
    <p class="hint">Sample saaf document ≈ ${Math.round(sampleScore({ type: 'invoice', client: 'X', item: 'Sales bills', blurry: false, seed: 9 }))} · dhundhli photo ≈ ${Math.round(sampleScore({ type: 'invoice', client: 'X', item: 'Sales bills', blurry: true, seed: 9 }))}</p>
  </section></div>
  <section class="card"><h3>Message log (latest 40)</h3><div class="table-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Client</th><th>Type</th><th>Message</th><th>Cost</th></tr></thead><tbody>
    ${log.map(m => `<tr><td>${E.fmtDate(m.date)} ${m.time}</td><td>${esc(E.client(S, m.clientId)?.name)}</td><td>${m.template ? `<code>${m.template}</code>` : '<span class="muted">session reply</span>'}</td><td class="msg">${esc((m.text || '').slice(0, 70))}</td><td>${m.template ? '₹' + E.MSG_COST.toFixed(2) : 'free'}</td></tr>`).join('')}
  </tbody></table></div></section>`;
}

// ---------- phone ----------
function renderPhone() {
  const id = S.ui.chat || S.clients[0].id;
  const c = E.client(S, id) || S.clients[0];
  const msgs = S.messages.filter(m => m.clientId === c.id);
  $('#p-select').innerHTML = S.clients.map(x => `<option value="${x.id}" ${x.id === c.id ? 'selected' : ''}>${esc(x.name)}${x.persona === 'manual' ? ' (aap)' : ''}</option>`).join('');
  $('#p-sub').textContent = c.persona === 'manual' ? 'Aap is client ke roop mein chat kar rahe hain' : `Ye client demo mein khud chalta hai (${PERSONA[c.persona]}). Aap bhi bhej sakte hain.`;
  let lastDate = '';
  const html = msgs.map(m => {
    let out = '';
    if (m.date !== lastDate) { lastDate = m.date; out += `<div class="day">${E.fmtDate(m.date)}</div>`; }
    return out + bubble(m);
  }).join('');
  const chat = $('#p-chat');
  chat.innerHTML = html || `<div class="empty-chat">Abhi koi message nahi.<br>3 Dec ko 10:00 baje checklist aayegi.<br><button class="btn sm" data-act="next">Agla din ▶</button></div>`;
  chat.scrollTop = chat.scrollHeight;
  const y = E.cycleOf(S, c.id);
  const pend = y ? E.pendingItems(y) : [];
  $('#p-sheet').innerHTML = `
    <div class="sh-h"><b>Document bhejiye</b><button class="x" data-act="sheet-close">×</button></div>
    ${pend.length && y.checklistOn ? pend.map(i => `<div class="sh-row"><div class="sh-th">${`<img src="${docThumb({ type: E.docTypeFor(i.name), client: c.name, item: i.name, blurry: false, seed: c.name.length * 3 + i.name.length }, 120)}" alt="">`}</div><div><b>${esc(i.name)}</b><div class="row">
      <button class="btn sm" data-act="send-sample" data-item="${esc(i.name)}" data-blur="0">Saaf photo</button>
      <button class="btn sm ghost" data-act="send-sample" data-item="${esc(i.name)}" data-blur="1">Dhundhli photo</button></div></div></div>`).join('')
      : `<p class="hint">${y && y.checklistOn ? 'Saare documents bhej diye gaye hain.' : 'Checklist abhi aayi nahi. Pehle "Agla din" dabaiye.'}</p>`}
    <label class="btn ghost full">📎 Apni photo / PDF chuniye<input type="file" accept="image/*,application/pdf" data-act="upload" hidden></label>
    <p class="hint">Asli photo ka bhi sharpness check hota hai, browser mein hi. Kuch upload nahi hota.</p>`;
}

function bubble(m) {
  const cls = m.dir === 'out' ? 'out' : 'in'; // out = from firm (left, white); in = from client (right, green)
  const tick = m.dir === 'in' ? ' <i class="tk">✓✓</i>' : '';
  const t = `<span class="t">${m.time}${tick}</span>`;
  const tag = m.template && isSuper() ? `<span class="tpl">template · ${m.template}</span>` : '';
  if (m.kind === 'doc' || (m.fileId && m.kind === 'template')) {
    const f = S.files.find(x => x.id === m.fileId);
    const img = f && (f.sample || f.thumb) && f.kind === 'image';
    return `<div class="b ${cls}">${tag}<button class="att ${img ? 'img' : ''}" data-act="preview" data-id="${f?.id}">${img ? fileThumb(f) : `<span class="pdfic">PDF</span><span>${esc(f?.name)}</span>`}</button>${m.text ? `<div>${nl(m.text)}</div>` : ''}${t}</div>`;
  }
  if (m.kind === 'buttons') {
    return `<div class="b ${cls}">${nl(m.text)}${t}<div class="btns">${m.buttons.map(b => `<button class="${m.chosen === b ? 'chosen' : ''}" ${m.chosen ? 'disabled' : ''} data-act="choose" data-id="${m.id}" data-item="${esc(b)}">${esc(b)}</button>`).join('')}</div></div>`;
  }
  if (m.kind === 'pay') {
    return `<div class="b ${cls}">${tag}${nl(m.text)}${t}<div class="btns"><button ${m.paid ? 'disabled class="chosen"' : ''} data-act="pay" data-id="${m.id}">${m.paid ? 'Paid ✓' : 'UPI se pay karein'}</button></div></div>`;
  }
  return `<div class="b ${cls} ${m.isTap ? 'tap' : ''} ${m.byStaff ? 'staff' : ''}">${tag}${nl(m.text)}${t}</div>`;
}

// ---------- modal ----------
function openModal(html) { const m = $('#modal'); m.innerHTML = `<div class="mbox">${html}</div>`; m.classList.add('open'); }
function closeModal() { const m = $('#modal'); m.classList.remove('open'); m.innerHTML = ''; }

function previewFile(id) {
  const f = S.files.find(x => x.id === id); if (!f) return;
  const c = E.client(S, f.clientId);
  let media = '';
  if (f.sample) media = `<img src="${renderDoc(f.sample, 520).toDataURL('image/jpeg', 0.9)}" alt="">`;
  else if (f.thumb) media = `<img src="${f.thumb}" alt="">`;
  else media = `<div class="pdf big"><span>PDF</span></div>`;
  openModal(`<button class="x" data-act="modal-close">×</button><div class="prev">${media}<div>
    <h3>${esc(f.name)}</h3><p class="muted">${esc(c.name)} · ${E.fmtDate(f.date)}</p>
    <p><b>Folder:</b><br><code>${esc(f.path || '—')}</code></p>
    ${f.kind === 'image' ? `<p><b>Sharpness score:</b> ${Math.round(f.blur)} ${f.blur < E.BLUR_THRESHOLD ? '<span class="st r">Dhundhli</span>' : '<span class="st g">Saaf</span>'}</p>` : '<p class="muted">PDF: photo check ki zarurat nahi.</p>'}
  </div></div>`);
}

function upiSheet(msgId) {
  const m = S.messages.find(x => x.id === msgId); if (!m || m.paid) return;
  openModal(`<button class="x" data-act="modal-close">×</button><div class="upi">
    <div class="upi-h">UPI · demo</div><p class="muted">Pay to</p><h3>${esc(E.FIRM.name)}</h3>
    <div class="amt">${rupee(m.amount)}</div><p class="muted">${E.PERIOD} professional fees</p>
    <button class="btn full" data-act="pay-confirm" data-id="${m.id}">Pay karein</button>
    <p class="hint">Ye sirf demo hai. Koi asli payment nahi hota. Asli system mein Razorpay ka UPI link aata hai.</p></div>`);
}

// ---------- actions ----------
function setChat(id) { S.ui.chat = id; S.ui.mobileTab = 'phone'; }
function runEvents(ev) { ev.filter(Boolean).forEach((e, i) => setTimeout(() => toast(e, 'good'), i * 250)); }

function next(n = 1) {
  for (let i = 0; i < n; i++) runEvents(E.advanceDay(S, hooks));
  commit();
}
function stopAuto() { if (autoTimer) { clearInterval(autoTimer); autoTimer = null; } }
function toggleAuto() {
  if (autoTimer) { stopAuto(); renderDemo(); return; }
  autoTimer = setInterval(() => { if (S.today >= E.END_DATE) { stopAuto(); renderDemo(); return; } next(1); }, 1600);
  next(1);
}

async function sendUpload(file) {
  const id = S.ui.chat;
  try {
    const r = await readUpload(file);
    if (r.kind === 'image' && r.thumb && r.thumb.length > 400000) throw new Error('big');
    const res = E.clientSendsFile(S, id, { name: file.name.slice(0, 40), kind: r.kind, thumb: r.thumb, blur: r.blur });
    S.ui.sheet = false; $('#p-sheet').classList.remove('open');
    commit();
    if (r.kind === 'image') toast(`Aapki photo ka sharpness score: ${Math.round(r.blur)} (limit ${E.BLUR_THRESHOLD})`);
    return res;
  } catch (e) { toast('Ye file padh nahi paaye. Koi aur photo try kariye.', 'warn'); }
}

document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const a = t.dataset.act, id = t.dataset.id;
  if (t.tagName === 'INPUT' || t.tagName === 'FORM' || t.tagName === 'SELECT') return;
  if (a === 'scroll') { e.preventDefault(); document.getElementById(t.dataset.to)?.scrollIntoView({ behavior: 'smooth' }); return; }
  if (t.tagName === 'TR' && e.target.closest('button')) return; // row button handles itself
  switch (a) {
    case 'next': next(1); break;
    case 'next3': next(3); break;
    case 'auto': toggleAuto(); break;
    case 'reset':
      if (confirm('Demo reset karein? Saara data shuru se.')) { stopAuto(); S = E.createState(); commit(); toast('Demo reset ho gaya'); }
      break;
    case 'view': S.ui.view = t.dataset.v; S.ui.drawer = null; S.ui.mobileTab = 'dash'; commit(); break;
    case 'filter': S.ui.filter = S.ui.filter === t.dataset.f ? 'all' : t.dataset.f; commit(); break;
    case 'tour-hide': S.ui.tourHidden = true; commit(); break;
    case 'open': S.ui.drawer = id; commit(); break;
    case 'close': S.ui.drawer = null; commit(); break;
    case 'file': E.markFiled(S, id); toast('Ack PDF + fees ka UPI link client ko gaya', 'good'); commit(); break;
    case 'file-all': S.cycles.filter(y => y.status === 'ready').forEach(y => E.markFiled(S, y.id)); toast('Saare ready returns file hue, acks gaye', 'good'); commit(); break;
    case 'called': { const n = prompt('Call note (jaise: "Kal tak bhej denge")', 'Kal tak bhej denge'); if (n !== null) { E.markCalled(S, id, n); commit(); } break; }
    case 'restart': E.restartReminders(S, id); commit(); break;
    case 'chat': if (id) setChat(id); S.ui.drawer = null; commit(); break;
    case 'folder': S.ui.folder = id; commit(); break;
    case 'preview': if (id) previewFile(id); break;
    case 'modal-close': closeModal(); break;
    case 'plan': S.plan = t.dataset.v; toast(`Plan: ${S.plan === 'complete' ? 'Complete' : 'Starter'}`); commit(); break;
    case 'del-staff': S.staff = S.staff.filter(u => u.id !== id); commit(); break;
    case 'sheet': $('#p-sheet').classList.add('open'); break;
    case 'sheet-close': $('#p-sheet').classList.remove('open'); break;
    case 'send-sample': {
      const c = E.client(S, S.ui.chat); const item = t.dataset.item; const blurry = t.dataset.blur === '1';
      const sample = { type: E.docTypeFor(item), client: c.name, item, blurry, seed: c.name.length * 3 + item.length + (blurry ? 0 : S.files.length) };
      const name = blurry ? `IMG_${2231 + S.files.length}.jpg` : `${E.slug(item)}-${E.MONTH.toLowerCase()}.jpg`;
      E.clientSendsFile(S, c.id, { name, kind: 'image', sample, blur: sampleScore(sample) });
      $('#p-sheet').classList.remove('open'); commit();
      toast('Ab chat mein batayiye ki ye kaunsa document hai');
      break;
    }
    case 'choose': E.chooseDocType(S, id, t.dataset.item); commit(); break;
    case 'pay': upiSheet(id); break;
    case 'pay-confirm': E.payFee(S, id); closeModal(); toast('Payment record mein entry ho gayi', 'good'); commit(); break;
    case 'quick': E.clientSendsText(S, S.ui.chat, t.dataset.t); commit(); break;
    case 'mtab': S.ui.mobileTab = t.dataset.v; commit(); break;
  }
});

document.addEventListener('change', async e => {
  const t = e.target; const a = t.dataset.act;
  if (a === 'role') { S.ui.role = t.value; S.ui.drawer = null; toast(`Ab aap: ${ROLE_NAMES[t.value]}`); commit(); }
  if (a === 'pick-chat') { S.ui.chat = t.value; commit(); }
  if (a === 'pause') { const c = E.client(S, t.dataset.id); E.setPaused(S, c.id, t.closest('.drawer') ? t.checked : !t.checked); commit(); }
  if (a === 'upload' && t.files[0]) { await sendUpload(t.files[0]); t.value = ''; }
  if (a === 'csv-file' && t.files[0]) { const txt = await t.files[0].text(); t.closest('form').csv.value = txt; }
});

document.addEventListener('input', e => {
  if (e.target.dataset.act === 'thresh') { E.setBlurThreshold(Number(e.target.value)); $('#thv').textContent = e.target.value; S.blur = Number(e.target.value); save(); }
});

document.addEventListener('submit', e => {
  const f = e.target; const a = f.dataset.act; if (!a) return;
  e.preventDefault();
  const fd = Object.fromEntries(new FormData(f));
  if (a === 'send-text') { const v = (fd.t || '').trim(); if (!v) return; E.clientSendsText(S, S.ui.chat, v); commit(); }
  if (a === 'reply') { E.replyInbox(S, f.dataset.id, fd.t); toast('Jawab client ke WhatsApp pe gaya', 'good'); commit(); }
  if (a === 'add-client') {
    const c = E.addClient(S, { name: fd.name.trim(), contact: (fd.contact || fd.name).trim(), phone: fd.phone.trim(), ret: fd.ret, fee: Number(fd.fee) || undefined });
    toast(`${c.name} jud gaya`, 'good'); commit();
  }
  if (a === 'import') { const r = E.importCSV(S, fd.csv || ''); toast(`${r.added} clients import hue${r.errors.length ? ` · ${r.errors.length} galat rows` : ''}`, r.errors.length ? 'warn' : 'good'); r.errors.forEach(x => toast(x, 'warn')); commit(); }
  if (a === 'add-staff') { S.staff.push({ id: 's' + Date.now(), name: fd.name.trim(), role: 'Staff' }); toast('Staff login bana (demo)', 'good'); commit(); }
  if (a === 'save-checklists') {
    Object.keys(E.RETURNS).forEach(k => { const items = String(fd[k] || '').split('\n').map(x => x.trim()).filter(Boolean); if (items.length) S.checklists[k] = items; });
    toast('Checklists save ho gayi. Naye clients pe lagengi.', 'good'); commit();
  }
});

document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); if (S.ui.drawer) { S.ui.drawer = null; commit(); } } });
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

if (S.blur) E.setBlurThreshold(S.blur);

window.addEventListener('hashchange', route);
route();
