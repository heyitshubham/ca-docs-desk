// Docs Desk demo engine: data model, scheduler and simulated clients.
// Pure logic, no DOM. Everything lives in one state object saved to localStorage by app.js.

export const FIRM = { name: 'Mehta & Associates', city: 'Ahmedabad' };
export const PERIOD = 'Nov 2026';
export const MONTH = 'Nov';
export const FY = 'FY 2026-27';
export const START_DATE = '2026-12-02';
export const END_DATE = '2026-12-31';
export const MSG_COST = 0.13; // approx Rs per business-initiated template message (Meta, India)

export const RETURNS = {
  'GSTR-3B': { label: 'GSTR-3B (monthly)', due: '2026-12-20', fee: 1500 },
  'GSTR-1': { label: 'GSTR-1', due: '2026-12-11', fee: 800 },
  'ITR': { label: 'ITR (belated)', due: '2026-12-31', fee: 2500 },
};

export const DEFAULT_CHECKLISTS = {
  'GSTR-3B': ['Sales bills', 'Purchase bills', 'Bank statement'],
  'GSTR-1': ['Sales bills', 'Credit / debit notes'],
  'ITR': ['Form 16', 'Bank statement', '80C proof'],
};

export const TEMPLATES = [
  { name: 'consent_optin', purpose: 'Onboarding pe WhatsApp updates ki permission', category: 'Utility', status: 'Approved' },
  { name: 'checklist_request', purpose: 'Mahine ki document list', category: 'Utility', status: 'Approved' },
  { name: 'reminder_pending', purpose: 'Har 3 din, sirf baaki documents', category: 'Utility', status: 'Approved' },
  { name: 'filing_ack', purpose: 'Return file hone pe acknowledgement PDF', category: 'Utility', status: 'Approved' },
  { name: 'fee_payment', purpose: 'Professional fees ka UPI link', category: 'Utility', status: 'Approved' },
  { name: 'year_end_notice', purpose: 'Saal ke aakhir ki deadlines (draft)', category: 'Utility', status: 'In review' },
];

// persona = how a simulated client behaves. 'manual' = you play this client in the phone.
const SEED_CLIENTS = [
  ['Sharma Traders', 'Rakesh Sharma', 'GSTR-3B', 'manual'],
  ['Gupta Hardware', 'Mahesh Gupta', 'GSTR-3B', 'ghost'],
  ['Verma Medicos', 'Sunil Verma', 'GSTR-1', 'blurry'],
  ['R.K. Textiles', 'Ravi Kumar', 'GSTR-3B', 'prompt'],
  ['Anita Singh', 'Anita Singh', 'ITR', 'slow'],
  ['Bansal & Sons', 'Deepak Bansal', 'GSTR-1', 'prompt'],
  ['Kapoor Electronics', 'Vikas Kapoor', 'GSTR-3B', 'partial'],
  ['Joshi Sweets', 'Hemant Joshi', 'GSTR-3B', 'slow'],
  ['Dr. Neha Rao', 'Neha Rao', 'ITR', 'prompt'],
  ['Malik Auto Parts', 'Imran Malik', 'GSTR-3B', 'ghost'],
  ['Singh Dairy', 'Gurpreet Singh', 'GSTR-1', 'partial'],
  ['Arora Pharma', 'Nitin Arora', 'GSTR-3B', 'blurry'],
  ['Agarwal Exports', 'Pawan Agarwal', 'GSTR-3B', 'prompt', true], // VIP, reminders paused
];

// ---------- dates ----------
const D = s => new Date(s + 'T00:00:00Z');
export const addDays = (s, n) => { const d = D(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const daysBetween = (a, b) => Math.round((D(b) - D(a)) / 864e5);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fmtDate = s => s ? `${Number(s.slice(8))} ${MONTHS[Number(s.slice(5, 7)) - 1]}` : '';
export const dayOfMonth = s => Number(s.slice(8));
export const lastDateFor = ret => addDays(RETURNS[ret].due, -3);

// ---------- seed ----------
let uid = 0;
const nid = p => `${p}${Date.now().toString(36)}${(uid++).toString(36)}`;

export function createState() {
  const s = {
    v: 1,
    today: START_DATE,
    clock: 0,
    plan: 'complete', // 'starter' | 'complete'
    checklists: JSON.parse(JSON.stringify(DEFAULT_CHECKLISTS)),
    clients: [], cycles: [], messages: [], files: [], payments: [], inbox: [], log: [],
    staff: [
      { id: 's1', name: 'Pooja (Article)', role: 'Staff' },
      { id: 's2', name: 'Amit (Accountant)', role: 'Staff' },
      { id: 's3', name: 'CA Mehta', role: 'Owner' },
    ],
    ui: { role: 'staff', view: 'dash', chat: null, filter: 'all', drawer: null, tourHidden: false, mobileTab: 'dash' },
  };
  SEED_CLIENTS.forEach(([name, contact, ret, persona, paused], i) => {
    addClientInternal(s, { name, contact, phone: `99999 ${String(10001 + i * 7).slice(-5)}`, ret, persona, paused: !!paused });
  });
  s.ui.chat = s.clients[0].id;
  log(s, 'Demo shuru: 13 clients, November 2026 ka cycle.');
  return s;
}

function addClientInternal(s, { name, contact, phone, ret, persona = 'manual', paused = false, fee }) {
  const c = { id: nid('c'), name, contact: contact || name, phone, ret, fee: fee || RETURNS[ret].fee, persona, paused, consent: true, addedOn: s.today };
  s.clients.push(c);
  s.cycles.push({
    id: nid('y'), clientId: c.id, ret, period: PERIOD,
    items: s.checklists[ret].map(n => ({ name: n, status: 'pending', fileIds: [] })),
    status: 'not_started', checklistOn: null, reminders: 0, lastNudge: null, callSince: null,
    readyOn: null, filedOn: null, paidOn: null, lastCall: null, notes: [], sim: {},
  });
  return c;
}

// ---------- helpers ----------
export const client = (s, id) => s.clients.find(c => c.id === id);
export const cycleOf = (s, clientId) => s.cycles.find(y => y.clientId === clientId);
export const pendingItems = y => y.items.filter(i => i.status !== 'received');
const first = c => c.contact.split(' ')[0];

function log(s, text, kind = 'info') { s.log.unshift({ date: s.today, text, kind }); if (s.log.length > 200) s.log.pop(); }

function time(s, base) {
  // base = minutes since midnight for scheduled sends; else a running clock
  if (base != null) { const m = base; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
  s.clock = (s.clock + 3) % 420; const m = 12 * 60 + s.clock;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function push(s, m) {
  const msg = { ...m, id: nid('m'), date: s.today, time: m.time || time(s) };
  s.messages.push(msg);
  return msg;
}

export function recalc(y) {
  if (y.paidOn) return (y.status = 'paid');
  if (y.filedOn) return (y.status = 'filed');
  if (!y.checklistOn) return (y.status = 'not_started');
  const p = pendingItems(y);
  if (!p.length) return (y.status = 'ready');
  if (y.callSince) return (y.status = 'call');
  if (p.some(i => i.status === 'unclear')) return (y.status = 'unclear');
  return (y.status = 'reminding');
}

const pendingText = y => pendingItems(y).map(i => i.status === 'unclear' ? `${i.name} (saaf photo)` : i.name).join(', ');

// ---------- scheduler ----------
export function sendChecklist(s, y, at = 600) {
  const c = client(s, y.clientId);
  const list = y.items.map(i => `• ${i.name}`).join('\n');
  push(s, {
    clientId: c.id, dir: 'out', kind: 'template', template: 'checklist_request', time: time(s, at),
    text: `Namaste ${first(c)} ji 🙏 ${FIRM.name} ki taraf se.\n${PERIOD} ke ${y.ret} ke liye ye documents chahiye:\n${list}\n\nIsi chat mein photo ya PDF bhej dijiye. Last date: ${fmtDate(lastDateFor(y.ret))}.`,
  });
  y.checklistOn = s.today; y.lastNudge = s.today; recalc(y);
}

function sendReminder(s, y) {
  const c = client(s, y.clientId);
  y.reminders += 1; y.lastNudge = s.today;
  push(s, {
    clientId: c.id, dir: 'out', kind: 'template', template: 'reminder_pending', time: time(s, 600 + y.reminders),
    text: `${first(c)} ji, yaad dila rahe hain 🙏 Abhi baaki: ${pendingText(y)}.\nLast date: ${fmtDate(lastDateFor(y.ret))}.`,
    reminderNo: y.reminders,
  });
}

// Runs the 10:00 job for s.today, then simulated clients. Returns a list of event lines for toasts.
export function runDay(s, hooks) {
  const ev = [];
  let sent = 0, rem = 0, calls = 0;
  for (const y of s.cycles) {
    const c = client(s, y.clientId);
    if (!c || c.paused || !c.consent) continue;
    if (!y.checklistOn && dayOfMonth(s.today) >= 3) { sendChecklist(s, y); sent++; continue; }
    if (!['reminding', 'unclear'].includes(y.status)) continue;
    if (daysBetween(y.lastNudge, s.today) < 3) continue;
    if (y.reminders < 3) { sendReminder(s, y); rem++; }
    else if (!y.callSince) { y.callSince = s.today; recalc(y); calls++; log(s, `${c.name}: 3 reminder ke baad bhi documents nahi aaye. Call list mein.`, 'warn'); }
  }
  if (sent) { ev.push(`10:00 · ${sent} clients ko checklist gayi`); log(s, `${sent} clients ko ${PERIOD} ki checklist bheji gayi.`); }
  if (rem) { ev.push(`10:00 · ${rem} polite reminder gaye`); log(s, `${rem} reminder bheje gaye (sirf baaki documents ke).`); }
  if (calls) ev.push(`${calls} client "Call karna hai" list mein`);
  ev.push(...simulateClients(s, hooks));
  return ev;
}

export function advanceDay(s, hooks) {
  if (s.today >= END_DATE) return ['Demo ka mahina khatam. Reset karke dobara chalaiye.'];
  s.today = addDays(s.today, 1);
  s.clock = 0;
  return runDay(s, hooks);
}

// ---------- client actions (shared by you and simulated clients) ----------
export function clientSendsFile(s, clientId, file) {
  const f = { id: nid('f'), clientId, date: s.today, ...file };
  s.files.push(f);
  const msg = push(s, { clientId, dir: 'in', kind: 'doc', fileId: f.id, time: file.time });
  const y = cycleOf(s, clientId);
  const pend = y ? pendingItems(y) : [];
  if (!y || !y.checklistOn || !pend.length || y.filedOn) {
    f.path = `${client(s, clientId).name}/${FY}/${MONTH}/extra/${f.name}`;
    push(s, { clientId, dir: 'out', kind: 'text', text: 'Shukriya 🙏 File save kar li hai. Team dekh legi.' });
    return { file: f, ask: null };
  }
  const ask = push(s, { clientId, dir: 'out', kind: 'buttons', fileId: f.id, text: 'Shukriya! Ye kaunsa document hai?', buttons: pend.map(i => i.name) });
  return { file: f, ask, msg };
}

export function chooseDocType(s, askId, itemName) {
  const ask = s.messages.find(m => m.id === askId);
  if (!ask || ask.chosen) return;
  ask.chosen = itemName;
  const clientId = ask.clientId;
  const y = cycleOf(s, clientId);
  const c = client(s, clientId);
  const f = s.files.find(x => x.id === ask.fileId);
  const item = y.items.find(i => i.name === itemName);
  push(s, { clientId, dir: 'in', kind: 'text', text: itemName, isTap: true });
  const check = s.plan === 'complete' && f.kind === 'image';
  if (check && f.blur < BLUR_THRESHOLD) {
    item.status = 'unclear'; f.flag = 'unclear';
    f.path = `${c.name}/${FY}/${MONTH}/rejected/${f.name}`;
    push(s, { clientId, dir: 'out', kind: 'text', text: `Ye photo thodi dhundhli hai, amount padh nahi pa rahe 🙏 Kripya ${itemName} ki dobara saaf photo bhej dijiye.` });
    log(s, `${c.name}: ${itemName} ki photo dhundhli thi (score ${Math.round(f.blur)}). Dobara maangi.`, 'warn');
  } else {
    item.status = 'received'; item.fileIds.push(f.id); f.item = itemName;
    const ext = f.kind === 'pdf' ? 'pdf' : 'jpg';
    f.path = `${c.name}/${FY}/${MONTH}/${slug(itemName)}${item.fileIds.length > 1 ? '-' + item.fileIds.length : ''}.${ext}`;
    const left = pendingItems(y);
    push(s, {
      clientId, dir: 'out', kind: 'text',
      text: left.length ? `✅ ${itemName} mil gaya.\nAbhi baaki: ${pendingText(y)}` : `✅ ${itemName} mil gaya.\nSaare documents aa gaye, shukriya ${first(c)} ji! Hum ab aapka return taiyaar karenge.`,
    });
    if (!left.length) { y.readyOn = s.today; log(s, `${c.name}: saare documents aa gaye. Filing ke liye ready.`, 'good'); }
  }
  recalc(y);
}

export function clientSendsText(s, clientId, text) {
  const c = client(s, clientId);
  push(s, { clientId, dir: 'in', kind: 'text', text });
  const t = text.trim().toLowerCase();
  if (t === 'stop') {
    c.consent = false;
    push(s, { clientId, dir: 'out', kind: 'text', text: 'Theek hai 🙏 Aapko ab WhatsApp updates nahi aayenge. Dobara shuru karne ke liye START likhiye.' });
    log(s, `${c.name} ne STOP likha. WhatsApp updates band.`, 'warn');
    return;
  }
  if (t === 'start') {
    c.consent = true;
    push(s, { clientId, dir: 'out', kind: 'text', text: 'Shukriya 🙏 WhatsApp updates dobara shuru ho gaye.' });
    return;
  }
  s.inbox.unshift({ id: nid('i'), clientId, text, date: s.today, done: false });
  push(s, { clientId, dir: 'out', kind: 'text', text: 'Aapka message team ko bhej diya hai 🙏 Jaldi jawab denge.' });
  log(s, `${c.name} ka message staff inbox mein: "${text.slice(0, 40)}"`);
}

export function payFee(s, payMsgId) {
  const m = s.messages.find(x => x.id === payMsgId);
  if (!m || m.paid) return;
  const y = cycleOf(s, m.clientId);
  const c = client(s, m.clientId);
  m.paid = true;
  const ref = 'pay_' + Math.random().toString(36).slice(2, 10).toUpperCase();
  s.payments.push({ id: ref, clientId: c.id, amount: m.amount, date: s.today, method: 'UPI' });
  y.paidOn = s.today; recalc(y);
  push(s, { clientId: c.id, dir: 'out', kind: 'text', text: `₹${m.amount.toLocaleString('en-IN')} mil gaye, shukriya 🙏\nReceipt: ${ref}` });
  log(s, `${c.name} ne ₹${m.amount.toLocaleString('en-IN')} fees UPI se pay ki. Record mein entry ho gayi.`, 'good');
}

// ---------- staff / owner actions ----------
export function markFiled(s, cycleId) {
  const y = s.cycles.find(x => x.id === cycleId);
  const c = client(s, y.clientId);
  y.filedOn = s.today;
  const f = { id: nid('f'), clientId: c.id, date: s.today, kind: 'pdf', name: `${y.ret}-${MONTH}-ack.pdf`, sample: { type: 'ack', client: c.name, item: y.ret, blurry: false, seed: c.name.length }, blur: 999 };
  f.path = `${c.name}/${FY}/${MONTH}/${f.name}`;
  s.files.push(f);
  push(s, { clientId: c.id, dir: 'out', kind: 'template', template: 'filing_ack', fileId: f.id, text: `${PERIOD} ka ${y.ret} file ho gaya hai ✅ Acknowledgement attached hai.` });
  if (s.plan === 'complete') {
    push(s, { clientId: c.id, dir: 'out', kind: 'pay', template: 'fee_payment', amount: c.fee, text: `Is mahine ki professional fees: ₹${c.fee.toLocaleString('en-IN')}` });
  }
  recalc(y);
  log(s, `${c.name}: ${y.ret} file hua, ack client ko gaya${s.plan === 'complete' ? ' + fees ka UPI link' : ''}.`, 'good');
}

export function markCalled(s, cycleId, note) {
  const y = s.cycles.find(x => x.id === cycleId);
  y.lastCall = s.today;
  y.notes.unshift({ date: s.today, text: note || 'Call kiya.' });
  log(s, `${client(s, y.clientId).name}: call note: ${note || 'Call kiya.'}`);
}

export function restartReminders(s, cycleId) {
  const y = s.cycles.find(x => x.id === cycleId);
  y.reminders = 0; y.callSince = null; y.lastNudge = s.today; recalc(y);
  log(s, `${client(s, y.clientId).name}: reminders dobara shuru.`);
}

export function replyInbox(s, inboxId, text) {
  const it = s.inbox.find(i => i.id === inboxId);
  if (!it) return;
  it.done = true;
  push(s, { clientId: it.clientId, dir: 'out', kind: 'text', text, byStaff: true });
}

export function addClient(s, data) {
  const c = addClientInternal(s, { ...data, persona: 'manual' });
  log(s, `Naya client joda: ${c.name} (${c.ret}).`);
  if (dayOfMonth(s.today) >= 3) {
    push(s, { clientId: c.id, dir: 'out', kind: 'template', template: 'consent_optin', text: `Namaste ${first(c)} ji 🙏 ${FIRM.name} aapko documents aur filing ki updates WhatsApp pe bhejna chahta hai. Kya ye theek hai? Band karne ke liye kabhi bhi STOP likhiye.` });
  }
  return c;
}

export function importCSV(s, text) {
  const rows = text.split(/\r?\n/).map(r => r.split(',').map(x => x.trim())).filter(r => r.length >= 3 && r[0]);
  let n = 0; const errors = [];
  for (const r of rows) {
    if (/^name$/i.test(r[0])) continue;
    const [name, phone, ret, fee] = r;
    const key = Object.keys(RETURNS).find(k => k.toLowerCase() === String(ret).toLowerCase());
    if (!key) { errors.push(`${name}: return type "${ret}" samajh nahi aaya`); continue; }
    addClient(s, { name, contact: name, phone, ret: key, fee: Number(fee) || undefined });
    n++;
  }
  return { added: n, errors };
}

export function setPaused(s, clientId, paused) {
  const c = client(s, clientId); c.paused = paused;
  log(s, `${c.name}: reminders ${paused ? 'pause kiye (VIP)' : 'dobara chalu'}.`);
}

export const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---------- simulated clients ----------
export let BLUR_THRESHOLD = 300;
export function setBlurThreshold(v) { BLUR_THRESHOLD = v; }

function simSend(s, y, item, blurry, hooks, at) {
  const c = client(s, y.clientId);
  const sample = { type: docTypeFor(item.name), client: c.name, item: item.name, blurry, seed: c.name.length * 7 + item.name.length };
  const name = blurry ? `IMG_${2200 + (sample.seed % 90)}.jpg` : `${slug(item.name)}-${MONTH.toLowerCase()}.${sample.type === 'bank' ? 'pdf' : 'jpg'}`;
  const kind = name.endsWith('.pdf') ? 'pdf' : 'image';
  const blur = hooks && hooks.score ? hooks.score(sample) : (blurry ? 10 : 300);
  const { ask } = clientSendsFile(s, y.clientId, { name, kind, sample, blur, time: at });
  if (ask) chooseDocType(s, ask.id, item.name);
}

function simulateClients(s, hooks) {
  const ev = [];
  let docs = 0, paid = 0;
  for (const y of s.cycles) {
    const c = client(s, y.clientId);
    if (!c || c.persona === 'manual' || c.persona === 'ghost' || !y.checklistOn || !c.consent) continue;
    if (y.filedOn && !y.paidOn && daysBetween(y.filedOn, s.today) >= 1) {
      const pm = [...s.messages].reverse().find(m => m.clientId === c.id && m.kind === 'pay' && !m.paid);
      if (pm) { payFee(s, pm.id); paid++; }
      continue;
    }
    if (['ready', 'filed', 'paid'].includes(y.status)) continue;
    const d = daysBetween(y.checklistOn, s.today);
    const sinceNudge = daysBetween(y.lastNudge, s.today);
    const pend = () => pendingItems(y);
    const before = s.files.length;
    switch (c.persona) {
      case 'prompt':
        if (d >= 1 && !y.sim.all) { y.sim.all = 1; pend().forEach(i => simSend(s, y, i, false, hooks)); }
        break;
      case 'partial':
        if (d >= 1 && !y.sim.p1) { y.sim.p1 = 1; pend().slice(0, Math.max(1, pend().length - 1)).forEach(i => simSend(s, y, i, false, hooks)); }
        else if (y.reminders >= 1 && sinceNudge === 1 && !y.sim.p2) { y.sim.p2 = 1; pend().forEach(i => simSend(s, y, i, false, hooks)); }
        break;
      case 'slow':
        if (y.reminders >= 2 && sinceNudge === 1 && !y.sim.all) { y.sim.all = 1; pend().forEach(i => simSend(s, y, i, false, hooks)); }
        break;
      case 'blurry':
        if (d >= 2 && !y.sim.b1) { y.sim.b1 = 1; simSend(s, y, pend()[0], true, hooks); }
        else if (y.sim.b1 && !y.sim.b2) { y.sim.b2 = 1; pend().forEach(i => simSend(s, y, i, false, hooks)); }
        break;
    }
    docs += s.files.length - before;
  }
  if (docs) ev.push(`Clients ne ${docs} documents bheje`);
  if (paid) ev.push(`${paid} clients ne fees pay ki`);
  return ev;
}

export function docTypeFor(item) {
  const t = item.toLowerCase();
  if (t.includes('purchase')) return 'purchase';
  if (t.includes('bank')) return 'bank';
  if (t.includes('form 16')) return 'form16';
  if (t.includes('80c') || t.includes('proof')) return 'proof';
  if (t.includes('credit') || t.includes('debit')) return 'note';
  return 'invoice';
}

// ---------- derived numbers ----------
export function stats(s) {
  const by = k => s.cycles.filter(y => y.status === k).length;
  const tmpl = s.messages.filter(m => m.template).length;
  return {
    total: s.cycles.length,
    done: by('ready') + by('filed') + by('paid'),
    ready: by('ready'), filed: by('filed'), paid: by('paid'),
    reminding: by('reminding'), call: by('call'), unclear: by('unclear'), notStarted: by('not_started'),
    reminders: s.messages.filter(m => m.template === 'reminder_pending').length,
    templates: tmpl, cost: tmpl * MSG_COST,
    collected: s.payments.reduce((a, p) => a + p.amount, 0),
    inbox: s.inbox.filter(i => !i.done).length,
  };
}
