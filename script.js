/* ==========================================================================
   Hydro-Alert 2.0 - script.js
   One file, organized in clearly labeled sections (search for the banner titles):
     1  config.js ....... settings and constants          8  login and sign-up screens
     2  store ........... helpers, saved data, CRUD        9  Home page and announcements feed
     3  alerts .......... siren, toasts, rain level       10  Weather page (sensor, calibration)
     4  auth ............ log in / out, who is online      11  Flood Monitor page
     5  weather ......... live weather API, sensor        12  Alert Center, Notifications, History, Profile
     6  flood ........... flood risk engine               13  Admin pages (Announcements, Reports, Users)
     7  screen layout ... router, menu, forms, pop-ups    14  startup
   ========================================================================== */

/* ==========================================================================
   config.js - settings and constants for Hydro-Alert 2.0
   Everything that is a fixed setting (roles, barangays, thresholds, pages)
   lives here, so it is easy to change in one place.
   ========================================================================== */

const APP = { name: 'Hydro-Alert', version: '2.0' };

// ---- Roles and school levels ----
const ADMIN = 'School Administrator';
const SELF_ROLES = ['Student', 'Parent/Guardian', 'Teacher'];   // roles people can pick when they sign up
const ALL_ROLES = [ADMIN, ...SELF_ROLES];                        // roles the administrator can assign
const LEVELS = ['Elementary', 'Junior High', 'Senior High', 'College'];
const SEXES = ['Male', 'Female', 'Prefer not to say'];

// ---- Mamburao, Occidental Mindoro ----
const MAMBURAO = { lat: 13.2233, lon: 120.596, name: 'Mamburao, Occidental Mindoro' };
const OUTSIDE = 'Outside Mamburao';
const BARANGAYS = [
  'Poblacion 1', 'Poblacion 2', 'Poblacion 3', 'Poblacion 4',
  'Poblacion 5', 'Poblacion 6', 'Poblacion 7', 'Poblacion 8',
  'Balansay', 'Fatima', 'Payompon', 'San Luis (Ligang)',
  'Talabaan', 'Tangkalan', 'Tayamaan'
];

// ---- Rainfall alert levels (mm per hour) ----
const RAIN_ORANGE = 15;
const RAIN_RED = 30;
const LBL = { green: 'Normal', orange: 'Orange - Warning', red: 'Red - Critical Warning' };
const COL = { green: 'var(--g)', orange: 'var(--o)', red: 'var(--r)' };

// ---- Flood (baha) settings ----
const SUSC = { Low: 0.8, Moderate: 1, High: 1.25 };   // flood susceptibility multiplier
// Starting values from public reports: Balansay and Tayamaan sit at the Mamburao River mouth,
// Talabaan is in the Pagbahan River floodplain. Replace with the official MDRRMO hazard-map ratings.
const SUSC_DEFAULT = { Balansay: 'High', Tayamaan: 'High', Talabaan: 'High' };
const DEPTHS = [
  ['No flood', 0], ['Ankle-deep (~10 cm)', 10], ['Gutter-deep (~20 cm)', 20],
  ['Knee-deep (~50 cm)', 50], ['Waist-deep (~100 cm)', 100], ['Chest-deep (~130 cm)', 130]
];
const FLBL = { green: 'Low', orange: 'Warning', red: 'Danger' };

// ---- Reactions on announcements ----
const REACTS = [['like', '👍', 'Like'], ['love', '❤️', 'Love'], ['wow', '😮', 'Wow'], ['thanks', '🙏', 'Thanks']];

// ---- Thermistor defaults: 10k NTC, 10k series resistor, 10-bit ADC (Arduino) ----
const THERM = { beta: 3950, r0: 10000, t0: 25, rs: 10000, adc: 1023, off: 0 };

// ---- Menu pages (admin: true = only the School Administrator can open it) ----
const PAGES = {
  home:          { icon: '🏠', label: 'Home' },
  weather:       { icon: '🌤️', label: 'Weather' },
  flood:         { icon: '🌊', label: 'Flood Monitor' },
  alerts:        { icon: '🚨', label: 'Alert Center' },
  notifications: { icon: '🔔', label: 'Notifications' },
  history:       { icon: '🕘', label: 'History' },
  profile:       { icon: '👤', label: 'My Profile' },
  announcements: { icon: '📢', label: 'Announcements', admin: true },
  reports:       { icon: '📝', label: 'Flood Reports', admin: true },
  users:         { icon: '🛡️', label: 'Users', admin: true }
};

// ---- Demo accounts (sample information only) ----
const DEMO_USERS = [
  { key: 'admin', email: 'admin@hydroalert.ph', pw: 'admin123', name: 'Maria Santos', role: ADMIN, level: 'All', section: '', org: 'Central College', age: 42, sex: 'Female', contact: '09170000001', barangay: 'Poblacion 1', street: '', idno: 'ADM-0001', emName: 'Jose Santos', emContact: '09170000011', status: 'verified' },
  { key: 'teacher', email: 'teacher@hydroalert.ph', pw: 'teacher123', name: 'Ana Lopez', role: 'Teacher', level: 'College', section: 'BSIT 1-E', org: 'Central College', age: 35, sex: 'Female', contact: '09170000002', barangay: 'Poblacion 3', street: '', idno: 'EMP-0123', emName: 'Ben Lopez', emContact: '09170000012', status: 'verified' },
  { key: 'student', email: 'student@hydroalert.ph', pw: 'student123', name: 'Pedro Reyes', role: 'Student', level: 'College', section: 'BSIT 1-E', org: 'Central College', age: 18, sex: 'Male', contact: '09170000003', barangay: 'Talabaan', street: '', idno: '2026-0001', emName: 'Rosa Reyes', emContact: '09170000004', status: 'verified' },
  { key: 'parent', email: 'parent@hydroalert.ph', pw: 'parent123', name: 'Rosa Reyes', role: 'Parent/Guardian', level: 'College', section: 'BSIT 1-E', org: 'Parent of Pedro Reyes', age: 45, sex: 'Female', contact: '09170000004', barangay: 'Talabaan', street: '', idno: '2026-0001', emName: 'Pedro Reyes', emContact: '09170000003', status: 'verified' }
];


/* ==========================================================================
   store.js - helpers, saved data and the CRUD layer
   All data is saved in the browser (localStorage). Every list below has the
   four CRUD operations:  create / read (all, get) / update / remove.
   Each operation returns { ok: true, ... } or { ok: false, error: '...' }.
   ========================================================================== */

// ---------- small helpers ----------
const $ = id => document.getElementById(id);
const str = v => String(v ?? '').trim();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = prefix => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fmt = ts => ts ? new Date(ts).toLocaleString() : '';
const val = id => { const el = $(id); return el ? String(el.value ?? '') : ''; };

function ld(key, fallback) {
  try { const v = localStorage.getItem('ha_' + key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
}
function sv(key, value) {
  try { localStorage.setItem('ha_' + key, JSON.stringify(value)); } catch (e) {}
}

// ---------- text matching and validation ----------
const normName = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9ñ\s]/g, ' ').replace(/\s+/g, ' ').trim();
const digits = s => String(s ?? '').replace(/\D/g, '').slice(-10);                 // last 10 digits: 0917... = +63917...
const validPhone = s => /^\+?\d{10,13}$/.test(String(s ?? '').replace(/[\s-]/g, ''));
const validEmail = s => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(str(s));
function normEmail(e) {   // Gmail ignores dots and +tags, so treat them as the same address
  const v = str(e).toLowerCase(), [local, domain] = v.split('@');
  if (!domain) return v;
  return (domain === 'gmail.com' || domain === 'googlemail.com') ? local.split('+')[0].replace(/\./g, '') + '@gmail.com' : v;
}
function nameMatches(typed, stored) {   // "Pauline Aguilar" matches "Pauline B. Aguilar"
  const t = normName(typed).split(' ').filter(Boolean), s = normName(stored).split(' ').filter(Boolean);
  return t.length >= Math.min(2, s.length) && t.every(w => s.includes(w));
}
const fullAddr = (street, b) => [str(street), b === OUTSIDE ? '' : b + ', Mamburao, Occidental Mindoro'].filter(Boolean).join(', ');
const depthLabel = cm => (DEPTHS.find(d => d[1] === +cm) || DEPTHS[0])[0];

function validateUser(r, opts = {}) {   // returns an error message, or '' when everything is fine
  if (!str(r.name)) return 'Please enter the full name.';
  if (!(+r.age >= 5 && +r.age <= 99)) return 'Please enter a valid age (5 to 99).';
  if (!SEXES.includes(r.sex)) return 'Please choose the sex.';
  if (!validPhone(r.contact)) return 'Please enter a valid contact number (10 to 13 digits).';
  if (opts.creating && !validEmail(r.email)) return 'Please enter a valid email or Gmail address.';
  if (![...BARANGAYS, OUTSIDE].includes(r.barangay)) return 'Please choose a barangay.';
  if (!ALL_ROLES.includes(r.role)) return 'Please choose a role.';
  if (r.role !== ADMIN && !LEVELS.includes(r.level)) return 'Please choose an education level.';
  if (!str(r.org)) return 'Please enter the school or organization.';
  if (!str(r.idno)) return 'Please enter the ID number.';
  if (!str(r.emName) || !validPhone(r.emContact)) return 'Please enter an emergency contact name and a valid number.';
  if ((opts.creating || r.pw) && String(r.pw || '').length < 6) return 'Password must be at least 6 characters.';
  return '';
}

// ---------- first run and upgrade from version 1 ----------
function bootstrapData() {
  if (!ld('v2', false)) {
    const accounts = ld('accounts', {}), profiles = ld('profiles', {});          // data saved by version 1
    DEMO_USERS.forEach(u => {
      const { key, email, ...rec } = u;
      if (!accounts[email]) accounts[email] = { ...rec, address: fullAddr(rec.street, rec.barangay), registeredAt: Date.now() };
    });
    Object.keys(profiles).forEach(e => { if (accounts[e]) Object.assign(accounts[e], profiles[e]); });
    sv('accounts', accounts); sv('v2', true);
  }
  ['anns', 'notifs', 'hist'].forEach(k => {   // older records had no id
    const list = ld(k, []); let changed = false;
    list.forEach(x => { if (!x.id) { x.id = uid(k[0]); changed = true; } });
    if (changed) sv(k, list);
  });
}
bootstrapData();

// ---------- app state ----------
const S = {
  user: ld('user', null),
  sound: ld('sound', true),
  sim: ld('sim', null),          // administrator's test rainfall (null = use live weather)
  manual: ld('manual', null),    // administrator's manual weather (null = automatic)
  w: { rain: 0, temp: 0, feels: 0, hum: 0, wind: 0, cloud: 0, level: 'green', cond: '', icon: '🌡️', place: '', liveRain: 0, hourly: [], src: 'none', updated: 0, ...ld('w', {}) },
  fx: ld('fx', { src: 'none', rain: { now: 0, past24: 0, next24: 0, max6: 0 }, river: null, updated: 0 }),
  fl: {}, hz: {},                // flood result per barangay + hazard parts
  sensor: { on: false, temp: null, base: null, raw: null, at: 0 }
};
if (S.w.src === 'live') S.w.src = 'cached';   // saved data from the last visit until fresh data arrives
if (!Array.isArray(S.w.hourly)) S.w.hourly = [];

// ---------- CRUD: users ----------
const Users = {
  all: () => ld('accounts', {}),
  get: email => Users.all()[email] || null,
  list: () => Object.entries(Users.all()).map(([email, u]) => ({ email, ...u })),
  find: typed => { const n = normEmail(typed); return Object.keys(Users.all()).find(k => normEmail(k) === n) || null; },
  admins: () => Users.list().filter(u => u.role === ADMIN),

  create(rec) {
    const email = str(rec.email).toLowerCase();
    const err = validateUser({ ...rec, email }, { creating: true });
    if (err) return { ok: false, error: err };
    if (Users.find(email)) return { ok: false, error: 'That email is already registered.' };
    const all = Users.all();
    const { email: _skip, pw2, ...data } = rec;
    all[email] = { ...data, level: rec.role === ADMIN ? 'All' : rec.level, address: fullAddr(rec.street, rec.barangay), status: rec.status || 'pending', registeredAt: Date.now() };
    sv('accounts', all);
    return { ok: true, email };
  },
  update(email, patch, actor) {
    const all = Users.all(), old = all[email];
    if (!old) return { ok: false, error: 'That account no longer exists.' };
    const next = { ...old, ...patch };
    if (patch.role === ADMIN) next.level = 'All';
    if (!patch.pw) next.pw = old.pw;                                   // empty password box = keep the old password
    const err = validateUser({ ...next, email }, {});
    if (err) return { ok: false, error: err };
    if (old.role === ADMIN && next.role !== ADMIN && Users.admins().length <= 1) return { ok: false, error: 'There must always be at least one School Administrator.' };
    if (patch.status && patch.status !== old.status) { next.verifiedAt = Date.now(); next.verifiedBy = actor || ''; }
    next.address = fullAddr(next.street, next.barangay);
    all[email] = next; sv('accounts', all);
    return { ok: true };
  },
  remove(email) {
    const all = Users.all(), old = all[email];
    if (!old) return { ok: false, error: 'That account no longer exists.' };
    if (old.role === ADMIN && Users.admins().length <= 1) return { ok: false, error: 'You cannot delete the only School Administrator.' };
    delete all[email]; sv('accounts', all);
    // remove their reactions and comments, and their login records
    const anns = Anns.all();
    anns.forEach(a => { delete (a.reacts || {})[email]; a.comments = (a.comments || []).filter(c => c.email !== email); });
    sv('anns', anns);
    ['act', 'stats'].forEach(k => { const o = ld(k, {}); delete o[email]; sv(k, o); });
    return { ok: true };
  }
};
const me = () => S.user ? (Users.get(S.user) ? { email: S.user, ...Users.get(S.user) } : null) : null;
const isAdmin = () => !!me() && me().role === ADMIN;
const isVerified = () => !!me() && me().status === 'verified';
if (S.user && (!Users.get(S.user) || Users.get(S.user).status === 'rejected')) { S.user = null; sv('user', null); }

// ---------- CRUD: announcements, reactions and comments ----------
const Anns = {
  all: () => ld('anns', []),
  get: id => Anns.all().find(a => a.id === id) || null,
  scopeText: (levels, details) => (levels.includes('All') ? 'All levels' : levels.join(', ')) + (str(details) ? ' - ' + str(details) : ''),
  validate(d) {
    if (!str(d.title)) return 'Please enter a title.';
    if (!str(d.reason)) return 'Please enter the reason for the suspension.';
    if (!d.levels || !d.levels.length) return 'Choose at least one affected level.';
    return '';
  },
  create(d, by) {
    const err = Anns.validate(d); if (err) return { ok: false, error: err };
    const list = Anns.all(); list.forEach(a => { a.active = false; });          // only one suspension is active at a time
    const item = { id: uid('a'), title: str(d.title), reason: str(d.reason), levels: d.levels, details: str(d.details), scope: Anns.scopeText(d.levels, d.details), by, at: Date.now(), active: true, reacts: {}, comments: [] };
    list.unshift(item); sv('anns', list);
    return { ok: true, item };
  },
  update(id, d) {
    const err = Anns.validate(d); if (err) return { ok: false, error: err };
    const list = Anns.all(), a = list.find(x => x.id === id); if (!a) return { ok: false, error: 'That announcement no longer exists.' };
    Object.assign(a, { title: str(d.title), reason: str(d.reason), levels: d.levels, details: str(d.details), scope: Anns.scopeText(d.levels, d.details), editedAt: Date.now() });
    sv('anns', list); return { ok: true, item: a };
  },
  setActive(id, on) {
    const list = Anns.all(), a = list.find(x => x.id === id); if (!a) return { ok: false, error: 'That announcement no longer exists.' };
    if (on) list.forEach(x => { x.active = false; });
    a.active = !!on; sv('anns', list); return { ok: true, item: a };
  },
  remove(id) {
    const list = Anns.all(); if (!list.some(a => a.id === id)) return { ok: false, error: 'That announcement no longer exists.' };
    sv('anns', list.filter(a => a.id !== id)); return { ok: true };
  },
  react(id, email, kind) {   // same reaction again = remove it
    if (!REACTS.some(r => r[0] === kind)) return { ok: false, error: 'Unknown reaction.' };
    const list = Anns.all(), a = list.find(x => x.id === id); if (!a) return { ok: false, error: 'That announcement no longer exists.' };
    a.reacts = a.reacts || {};
    if (a.reacts[email] === kind) delete a.reacts[email]; else a.reacts[email] = kind;
    sv('anns', list); return { ok: true, item: a };
  },
  addComment(id, user, text) {
    const t = str(text).slice(0, 300); if (!t) return { ok: false, error: 'Please write a comment first.' };
    const list = Anns.all(), a = list.find(x => x.id === id); if (!a) return { ok: false, error: 'That announcement no longer exists.' };
    const c = { id: uid('c'), email: user.email, name: user.name, role: user.role, text: t, at: Date.now() };
    (a.comments = a.comments || []).push(c); sv('anns', list); return { ok: true, item: a, comment: c };
  },
  editComment(id, cid, email, text) {   // only the author can edit
    const t = str(text).slice(0, 300); if (!t) return { ok: false, error: 'A comment cannot be empty.' };
    const list = Anns.all(), a = list.find(x => x.id === id), c = a && (a.comments || []).find(x => x.id === cid);
    if (!c) return { ok: false, error: 'That comment no longer exists.' };
    if (c.email !== email) return { ok: false, error: 'You can only edit your own comments.' };
    c.text = t; c.editedAt = Date.now(); sv('anns', list); return { ok: true, item: a };
  },
  removeComment(id, cid, email, adminUser) {   // the author or the administrator can delete
    const list = Anns.all(), a = list.find(x => x.id === id), c = a && (a.comments || []).find(x => x.id === cid);
    if (!c) return { ok: false, error: 'That comment no longer exists.' };
    if (c.email !== email && !adminUser) return { ok: false, error: 'You can only delete your own comments.' };
    a.comments = a.comments.filter(x => x.id !== cid); sv('anns', list); return { ok: true, item: a };
  }
};

// ---------- CRUD: flood reports (what barangay officials actually see) ----------
const Reports = {
  all: () => ld('reports', []),
  get: id => Reports.all().find(r => r.id === id) || null,
  validate(d) {
    if (!BARANGAYS.includes(d.barangay)) return 'Please choose a barangay.';
    if (!DEPTHS.some(x => x[1] === +d.depth)) return 'Please choose the flood depth.';
    return '';
  },
  create(d, by) {
    const err = Reports.validate(d); if (err) return { ok: false, error: err };
    const list = Reports.all(), item = { id: uid('r'), barangay: d.barangay, depth: +d.depth, note: str(d.note).slice(0, 200), status: 'active', by, at: Date.now() };
    list.unshift(item); sv('reports', list); return { ok: true, item };
  },
  update(id, d) {
    const err = Reports.validate(d); if (err) return { ok: false, error: err };
    const list = Reports.all(), r = list.find(x => x.id === id); if (!r) return { ok: false, error: 'That report no longer exists.' };
    Object.assign(r, { barangay: d.barangay, depth: +d.depth, note: str(d.note).slice(0, 200), updatedAt: Date.now() });
    sv('reports', list); return { ok: true, item: r };
  },
  setStatus(id, status) {
    const list = Reports.all(), r = list.find(x => x.id === id); if (!r) return { ok: false, error: 'That report no longer exists.' };
    r.status = status === 'resolved' ? 'resolved' : 'active'; r.updatedAt = Date.now(); sv('reports', list); return { ok: true, item: r };
  },
  remove(id) {
    const list = Reports.all(); if (!list.some(r => r.id === id)) return { ok: false, error: 'That report no longer exists.' };
    sv('reports', list.filter(r => r.id !== id)); return { ok: true };
  },
  depthFor: b => Math.max(0, ...Reports.all().filter(r => r.barangay === b && r.status === 'active').map(r => r.depth))   // deepest active report
};

// ---------- CRUD: notifications and history ----------
const Notifs = {
  all: () => ld('notifs', []),
  unread: () => Notifs.all().filter(n => !n.read).length,
  add(type, text, level) {
    const list = [{ id: uid('n'), type, text, level: level || '', at: Date.now(), read: false }, ...Notifs.all()].slice(0, 100);
    sv('notifs', list);
  },
  markAllRead() { const list = Notifs.all(); list.forEach(n => { n.read = true; }); sv('notifs', list); },
  remove(id) { sv('notifs', Notifs.all().filter(n => n.id !== id)); return { ok: true }; },
  clear() { sv('notifs', []); return { ok: true }; }
};
const Hist = {
  all: () => ld('hist', []),
  add(type, level, note) {
    const list = [{ id: uid('h'), at: Date.now(), type, level, rain: (+S.w.rain || 0).toFixed(1), note }, ...Hist.all()].slice(0, 200);
    sv('hist', list);
  },
  remove(id) { sv('hist', Hist.all().filter(h => h.id !== id)); return { ok: true }; },
  clear() { sv('hist', []); return { ok: true }; }
};


/* ==========================================================================
   alerts.js - the alarm (siren + voice), the full-screen warning, toast
   messages, and the rainfall alert level
   ========================================================================== */

// ---------- toast messages (small pop-ups after every action) ----------
let toasts = [];
function toast(message, kind = 'ok') {
  const t = { id: uid('t'), message, kind };
  toasts.push(t); drawToasts();
  const timer = setTimeout(() => { toasts = toasts.filter(x => x.id !== t.id); drawToasts(); }, 3500);
  if (timer && timer.unref) timer.unref();
}
function drawToasts() {
  const el = $('toasts');
  if (el) el.innerHTML = toasts.map(t => `<div class="toast ${t.kind}">${t.kind === 'err' ? '⚠️' : '✅'} ${esc(t.message)}</div>`).join('');
}

// ---------- siren, voice and the full-screen warning ----------
let audioCtx, oscillator, sirenTimer;
function siren(on, level) {
  try {
    clearInterval(sirenTimer); if (oscillator) { oscillator.stop(); oscillator = null; }
    if (!on || !S.sound) return;
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain(); gain.gain.value = 0.3;
    oscillator.type = 'square'; oscillator.connect(gain); gain.connect(audioCtx.destination); oscillator.start();
    let high = false;
    sirenTimer = setInterval(() => { high = !high; oscillator.frequency.value = high ? 950 : 600; }, level === 'red' ? 300 : 650);
  } catch (e) {}
}
function speak(text) {
  try { if (S.sound) { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(text)); } } catch (e) {}
}
function stopAlarm() {
  siren(false);
  try { speechSynthesis.cancel(); } catch (e) {}
  const o = $('ov'); if (o) o.style.display = 'none';
}
function showOverlay(level, message) {
  if (!S.user) return;
  const o = $('ov'); o.className = level; o.style.display = 'flex';
  o.innerHTML = `<div class="ov-icon">${level === 'red' ? '🚨' : '⚠️'}</div><h1>${level === 'red' ? 'RED ALERT' : 'ORANGE ALERT'}</h1><p>${esc(message)}</p><button data-act="stop-alarm">I Understand</button>`;
  siren(true, level); speak(message);
}

// ---------- notifications + history helpers ----------
function notify(type, text, level) { Notifs.add(type, text, level); }
function record(type, level, note) { Hist.add(type, level, note); }

// ---------- rainfall alert level ----------
const levelOf = r => r >= RAIN_RED ? 'red' : r >= RAIN_ORANGE ? 'orange' : 'green';
const effectiveRain = () => S.sim !== null ? S.sim : (S.w.liveRain || 0);   // simulated rain wins while the administrator is testing

function setRain(r) {
  const w = S.w; w.rain = Math.max(0, Math.min(70, r));
  const next = levelOf(w.rain);
  if (next !== w.level) {
    const prev = w.level; w.level = next;
    const msg = next === 'green' ? 'Rainfall is back to normal levels.' : `${LBL[next]}: rainfall at ${w.rain.toFixed(1)} mm/hr. Prepare for possible class suspension.`;
    notify('alert', msg, next); record('alert', next, `Changed from ${prev} to ${next}`);
    if (next === 'green') stopAlarm(); else showOverlay(next, msg);
    if (!typing()) render(); else sideHtml();
  }
  sv('w', w); paint();
}


/* ==========================================================================
   auth.js - log in, sign up, log out, and who is online
   Login needs four things that must all belong to the same account:
   full name, phone number, email (or Gmail) and password.
   ========================================================================== */

function authenticate(name, phone, email, password) {
  if (![name, phone, email, password].every(x => str(x))) {
    return { error: 'Please fill in all four boxes: full name, phone number, email and password.' };
  }
  if (digits(phone).length < 10) return { error: 'Please enter a valid phone number (at least 10 digits).' };
  const key = Users.find(email);
  if (!key) return { error: 'We could not find an account with that email. Check the spelling, or tap "Create an account".' };
  const u = Users.get(key);
  if (!nameMatches(name, u.name)) return { error: 'The full name does not match the name on this account.' };
  if (digits(phone) !== digits(u.contact)) return { error: 'The phone number does not match this account.' };
  if (password !== u.pw) return { error: 'The password is incorrect. If you forgot it, ask the School Administrator to reset it.' };
  if (u.status === 'rejected') return { error: 'Your registration was not approved. Please contact the School Administrator.' };
  return { email: key };
}

function enter(email) {   // start a session
  S.user = email; sv('user', email); page = 'home';
  track(email, 'login');
  try { new (window.AudioContext || window.webkitAudioContext)().resume(); } catch (e) {}   // allow sound after this click
  render(); startWeather();
  if (S.w.level !== 'green') showOverlay(S.w.level, `${LBL[S.w.level]} is active. Rainfall ${S.w.rain.toFixed(1)} mm/hr.`);
}
function logout() {
  track(S.user, 'logout'); stopAlarm(); closeModal();
  S.user = null; sv('user', null); page = 'home'; authMode = 'login'; render();
}

// ---------- who is online (the administrator sees this on the Users page) ----------
function track(email, event) {
  const u = Users.get(email); if (!u) return;
  const logins = ld('logins', []), stats = ld('stats', {}), act = ld('act', {});
  logins.unshift({ t: Date.now(), email, name: u.name, role: u.role, ev: event });
  if (event === 'login') { const s = stats[email] || { count: 0 }; s.count++; s.last = Date.now(); stats[email] = s; act[email] = Date.now(); }
  else act[email] = 0;
  sv('logins', logins.slice(0, 300)); sv('stats', stats); sv('act', act);
}
function beat() {   // "I am still online" - called every few seconds
  if (!S.user) return;
  const a = ld('act', {}); a[S.user] = Date.now(); sv('act', a);
}


/* ==========================================================================
   WEATHER - live weather for Mamburao (Open-Meteo API), temperature
   calibration, the thermistor sensor, manual weather and the simulator
   ========================================================================== */

// ---------- network helper: every request has a time limit, failures retry later ----------
async function getJSON(url, ms = 8000) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), ms) : 0;
  try {
    const r = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!r.ok) throw new Error('bad response');
    return await r.json();
  } finally { clearTimeout(timer); }
}
let retryTimer = 0;
function scheduleRetry() {   // when the internet is down, try again after 30 seconds
  if (retryTimer) return;
  retryTimer = setTimeout(() => { retryTimer = 0; if (S.user) startWeather(); }, 30000);
  if (retryTimer && retryTimer.unref) retryTimer.unref();
}

// ---------- weather codes -> words and pictures (like Google's weather card) ----------
function condOf(code, isDay) {
  if (code === 0) return isDay ? ['Sunny', '☀️'] : ['Clear', '🌙'];
  if (code === 1) return isDay ? ['Mostly sunny', '🌤️'] : ['Mostly clear', '🌙'];
  if (code === 2) return ['Partly cloudy', '⛅'];
  if (code === 3) return ['Cloudy', '☁️'];
  if (code === 45 || code === 48) return ['Foggy', '🌫️'];
  if (code >= 51 && code <= 57) return ['Drizzle', '🌦️'];
  if (code >= 61 && code <= 67) return ['Rainy', '🌧️'];
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ['Snow', '❄️'];
  if (code >= 80 && code <= 82) return ['Rain showers', '🌧️'];
  if (code >= 95) return ['Thunderstorm', '⛈️'];
  return ['Unknown', '🌡️'];
}

// ---------- the place we show weather for (default: Mamburao) ----------
const place = () => ld('loc', { lat: MAMBURAO.lat, lon: MAMBURAO.lon, name: MAMBURAO.name });
let locMsg = 'Showing weather for Mamburao, Occidental Mindoro. Press "Use my location" to use where you are now.';
function setLocMsg(m) { locMsg = m; const el = $('locMsg'); if (el) el.textContent = m; }

async function fetchWeather() {   // refreshed automatically every 10 minutes
  if (S.manual) { applyManualToW(); setRain(effectiveRain()); return; }
  const loc = place();
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}`
      + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,precipitation,weather_code,cloud_cover,wind_speed_10m'
      + '&hourly=temperature_2m,weather_code,precipitation_probability&forecast_hours=12&timezone=auto';
    const j = await getJSON(url), c = j.current, [cond, icon] = condOf(c.weather_code, c.is_day);
    const h = j.hourly || { time: [] };
    const hourly = h.time.map((t, i) => {   // next 12 hours
      const hr = +t.slice(11, 13);
      return { label: (hr % 12 || 12) + (hr < 12 ? ' AM' : ' PM'), temp: h.temperature_2m[i], icon: condOf(h.weather_code[i], hr >= 6 && hr < 18)[1], pop: h.precipitation_probability ? (h.precipitation_probability[i] ?? 0) : 0 };
    });
    Object.assign(S.w, {
      temp: c.temperature_2m, feels: c.apparent_temperature ?? c.temperature_2m, hum: c.relative_humidity_2m, wind: c.wind_speed_10m,
      cloud: c.cloud_cover, cond, icon, liveRain: c.precipitation || 0, hourly, src: 'live', updated: Date.now(), place: loc.name
    });
  } catch (e) { S.w.src = 'offline'; scheduleRetry(); }
  setRain(effectiveRain());
}

function locate() {   // ask the browser where the user is
  if (!navigator.geolocation) { setLocMsg('Location is not supported here. Search your city instead.'); fetchWeather(); return; }
  setLocMsg('Getting your location...');
  navigator.geolocation.getCurrentPosition(async pos => {
    const lat = +pos.coords.latitude.toFixed(4), lon = +pos.coords.longitude.toFixed(4);
    let name = `${lat}, ${lon}`;
    try {
      const j = await getJSON(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`);
      name = [j.city || j.locality, j.principalSubdivision].filter(Boolean).join(', ') || name;
    } catch (e) {}
    sv('loc', { lat, lon, name }); setLocMsg('Using your location: ' + name); fetchWeather();
  }, err => { setLocMsg('Could not get your location (' + err.message + '). Showing the default place. Search a city instead.'); fetchWeather(); }, { timeout: 10000 });
}
async function searchPlace(q) {
  try {
    const j = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1`), p = j.results && j.results[0];
    if (!p) return setLocMsg('Place not found. Try another name.');
    const name = [p.name, p.admin1, p.country].filter(Boolean).join(', ');
    sv('loc', { lat: p.latitude, lon: p.longitude, name }); setLocMsg('Using: ' + name); fetchWeather();
  } catch (e) { setLocMsg('Search failed. Check your internet connection.'); }
}

// ---------- temperature calibration: make the number match Google or a real thermometer ----------
const tempOffset = () => +ld('toff', 0) || 0;
function calibrateTemp(reference) {
  if (S.w.src === 'none' || S.manual) return { ok: false, error: 'Wait until the online weather has loaded, then try again.' };
  if (!isFinite(reference) || reference < -10 || reference > 60) return { ok: false, error: 'Enter a temperature between -10 and 60 °C.' };
  const off = Math.max(-10, Math.min(10, +(reference - S.w.temp).toFixed(1)));
  sv('toff', off); return { ok: true, off };
}
const resetCalibration = () => sv('toff', 0);

// ---------- local temperature sensor: NTC thermistor on an Arduino / ESP32, read over USB (Web Serial) ----------
const therm = () => ({ ...THERM, ...ld('therm', {}) });
function thermistorC(adc, c) {   // thermistor to GND, fixed resistor to Vcc:  R = Rs*ADC/(ADCmax-ADC), then the Beta equation
  if (!(adc > 0 && adc < c.adc)) return null;
  const r = c.rs * adc / (c.adc - adc);
  return 1 / (1 / (c.t0 + 273.15) + Math.log(r / c.r0) / c.beta) - 273.15;
}
const sensorFresh = () => S.sensor.temp !== null && Date.now() - S.sensor.at < 60000;   // a reading newer than one minute
let sensorMsg = 'Plug in an Arduino or ESP32 with a thermistor, then press "Connect sensor".', sensorBuf = '', serialPort = null, serialReader = null;
function setSensorMsg(m) { sensorMsg = m; const el = $('sMsg'); if (el) el.textContent = m; }

function sensorLine(line) {   // understands  ADC:512  /  T:29.5  /  temp=29.5  /  29.5
  let base = null, raw = null, m;
  if ((m = line.match(/adc\s*[:=]\s*(\d+(?:\.\d+)?)/i))) { raw = +m[1]; base = thermistorC(raw, therm()); }
  else if ((m = line.match(/^\s*(?:t|temp|temperature)\s*[:=]\s*(-?\d+(?:\.\d+)?)/i)) || (m = line.match(/^\s*(-?\d+(?:\.\d+)?)\s*$/))) base = +m[1];
  if (base === null || !isFinite(base) || base < -40 || base > 125) return;   // ignore garbage
  Object.assign(S.sensor, { base: +base.toFixed(2), temp: +(base + therm().off).toFixed(1), raw, at: Date.now() });
  paint();
}
function feedSensor(chunk) {   // serial data arrives in pieces, so collect it into complete lines
  sensorBuf += chunk; let i;
  while ((i = sensorBuf.search(/[\r\n]/)) >= 0) {
    const line = sensorBuf.slice(0, i).trim(); sensorBuf = sensorBuf.slice(i + 1);
    if (line) sensorLine(line);
  }
  if (sensorBuf.length > 200) sensorBuf = '';
}
async function connectSensor() {
  if (!('serial' in navigator)) { setSensorMsg('Your browser cannot connect to USB sensors. Use Chrome or Edge on a computer, or ask the administrator to enter the temperature by hand.'); return; }
  try {
    serialPort = await navigator.serial.requestPort(); await serialPort.open({ baudRate: 9600 });
    S.sensor.on = true; setSensorMsg('Sensor connected. Waiting for readings...'); paint();
    const decoder = new TextDecoderStream(); serialPort.readable.pipeTo(decoder.writable).catch(() => {});
    serialReader = decoder.readable.getReader();
    for (;;) { const { value, done } = await serialReader.read(); if (done) break; feedSensor(value); }
  } catch (e) { setSensorMsg('Could not connect to the sensor: ' + (e && e.message ? e.message : e)); }
  S.sensor.on = false; paint();
}
async function disconnectSensor() {
  try { if (serialReader) await serialReader.cancel(); if (serialPort) await serialPort.close(); } catch (e) {}
  serialReader = serialPort = null; sensorBuf = '';
  Object.assign(S.sensor, { on: false, temp: null, base: null, raw: null }); setSensorMsg('Sensor disconnected.'); paint();
}
function calibrateSensor(reference) {   // make the sensor match a reference thermometer
  if (S.sensor.base === null) return { ok: false, error: 'Connect the sensor and wait for a reading first.' };
  if (!isFinite(reference) || reference < -10 || reference > 60) return { ok: false, error: 'Enter a temperature between -10 and 60 °C.' };
  const off = +(reference - S.sensor.base).toFixed(1);
  sv('therm', { ...therm(), off }); S.sensor.temp = +(S.sensor.base + off).toFixed(1);
  return { ok: true, off };
}

// ---------- manual weather station (administrator): for when the internet is down or you have your own readings ----------
const SKY = { 0: 5, 2: 50, 3: 90, 63: 100, 95: 100 };   // sky condition code -> cloud cover %
function applyManualToW() {
  const m = S.manual, [cond, icon] = condOf(m.code, 1);
  Object.assign(S.w, { temp: m.temp, feels: m.temp, hum: m.hum, wind: m.wind, cloud: SKY[m.code] ?? 50, cond, icon, liveRain: m.rain, hourly: [], src: 'manual', updated: m.at, place: 'Manual entry (administrator)' });
}
function applyManual(m) {   // ADMIN ONLY (null = back to automatic weather)
  if (!isAdmin()) return { ok: false, error: 'Only the School Administrator can do this.' };
  if (m === null) { S.manual = null; sv('manual', null); S.w.src = 'none'; fetchWeather(); return { ok: true }; }
  const bad = !isFinite(m.temp) || !isFinite(m.hum) || m.temp < -10 || m.temp > 60 || m.hum < 0 || m.hum > 100 || m.wind < 0 || m.wind > 250 || m.rain < 0 || m.rain > 200;
  if (bad) return { ok: false, error: 'Please enter a temperature (-10 to 60 °C) and a humidity (0 to 100 %). Wind and rainfall cannot be negative.' };
  S.manual = m; sv('manual', m); applyManualToW(); setRain(effectiveRain()); evalFlood();
  return { ok: true };
}

// ---------- administrator's rainfall simulator (for testing the alerts) ----------
function applySim(v) {   // ADMIN ONLY (null = back to live weather)
  if (!isAdmin()) return { ok: false, error: 'Only the School Administrator can do this.' };
  if (v === null) { S.sim = null; sv('sim', null); setRain(S.w.liveRain || 0); }
  else { S.sim = Math.max(0, Math.min(70, +v || 0)); sv('sim', S.sim); setRain(S.sim); }
  evalFlood(); return { ok: true };
}

const startWeather = () => { fetchWeather(); fetchFlood(); };
const shownTemp = () => sensorFresh() ? S.sensor.temp : (S.w.src !== 'none' ? S.w.temp + tempOffset() : null);

// ---------- paint: fill in every live number on the screen ----------
function paint() {
  const w = S.w, has = w.src !== 'none', off = tempOffset(), sf = sensorFresh();
  const set = (id, html) => { const el = $(id); if (el) el.innerHTML = html; };
  let cond = w.cond, icon = w.icon;
  if (S.sim !== null) {   // simulated rain changes the picture
    [cond, icon] = S.sim >= RAIN_RED ? ['Torrential rain (simulated)', '⛈️'] : S.sim >= RAIN_ORANGE ? ['Heavy rain (simulated)', '🌧️'] : S.sim > 0.5 ? ['Light rain (simulated)', '🌦️'] : [w.cond, w.icon];
  }
  const t = shownTemp();
  set('place', w.place ? '📍 ' + esc(w.place) : '');
  set('temp', t === null ? '--' : t.toFixed(1) + '<small>°C</small>');
  set('tempTag', sf ? '🌡️ from your thermistor sensor' : has && off ? `online weather, adjusted ${off > 0 ? '+' : ''}${off.toFixed(1)} °C` : has ? 'online weather' : '');
  set('condIcon', has ? icon : '⏳'); set('cond', has ? esc(cond) : 'Loading weather...');
  set('feels', has ? `Feels like ${(w.feels + off).toFixed(1)}°C` : '');
  set('rainV', w.rain.toFixed(1) + ' <small>mm/hr</small>');
  set('hum', has ? Math.round(w.hum) + '%' : '--'); set('wind', has ? Math.round(w.wind) + ' km/h' : '--'); set('cloud', has ? Math.round(w.cloud) + '%' : '--');
  set('hourly', w.hourly.length
    ? w.hourly.map(h => `<div class="hr"><span class="mu">${h.label}</span><span class="hi">${h.icon}</span><b>${Math.round(h.temp + off)}°</b><span class="mu">💧${h.pop}%</span></div>`).join('')
    : '<span class="mu">The hourly forecast is not available right now.</span>');
  set('tempApi', sf && has ? `Online weather: ${(w.temp + off).toFixed(1)}°C` : '');
  set('sensorSt', sf ? S.sensor.temp.toFixed(1) + '°C' + (S.sensor.raw !== null ? ` <small>(ADC ${S.sensor.raw})</small>` : '') : S.sensor.on ? 'Waiting for readings...' : 'Not connected');
  set('calSt', off ? `The online temperature is adjusted by ${off > 0 ? '+' : ''}${off.toFixed(1)} °C.` : 'No adjustment. Showing the online value.');
  const time = new Date(w.updated).toLocaleTimeString();
  set('src', S.sim !== null ? `⚠️ Admin test mode: rainfall is SIMULATED at ${S.sim.toFixed(1)} mm/hr. Other weather is live.`
    : w.src === 'live' ? `✅ Live weather · updated ${time} (refreshes every 10 minutes)`
    : w.src === 'manual' ? `✍️ Manual weather entered by the administrator at ${time}`
    : w.src === 'cached' ? `🕘 Showing saved weather from ${time}. Updating...`
    : w.src === 'offline' ? '⚠️ Cannot reach the weather service. Showing the last data and retrying every 30 seconds. Check your internet, or ask the administrator to enter the weather by hand.'
    : 'Loading weather...');
  set('simSt', S.sim !== null ? `Simulation is ON (${S.sim.toFixed(1)} mm/hr)` : 'Using live weather');
  set('fsrc', S.fx.src === 'live' ? `✅ Live data from the Open-Meteo Weather and Flood APIs · updated ${new Date(S.fx.updated).toLocaleTimeString()} (refreshes every 10 minutes)`
    : S.fx.src === 'offline' ? '⚠️ Cannot reach the flood data service. Showing the last data.' : 'Loading flood data...');
  const m = $('meter'); if (m) { m.style.width = Math.min(100, w.rain / 60 * 100) + '%'; m.style.background = COL[w.level]; }
  const l = $('lvl'); if (l) { l.className = 'pill ' + w.level; l.textContent = LBL[w.level]; }
  if (me()) {
    const sa = Anns.all().find(a => a.active), u = me();
    set('susp', sa ? (affects(sa) ? '<span class="pill red">CLASSES SUSPENDED</span>' : '<span class="pill green">Not affected</span>') + `<div class="mu" style="margin-top:6px"><b>${esc(sa.title)}</b><br>${esc(sa.scope)}<br>${esc(sa.by)}</div>` : '<span class="pill green">Classes as scheduled</span>');
    const f = S.fl[u.barangay], tot = { red: 0, orange: 0, green: 0 };
    BARANGAYS.forEach(b => { if (S.fl[b]) tot[S.fl[b].level]++; });
    set('flmine', (f ? `<b>${esc(u.barangay)}</b> <span class="pill ${f.level}">${FLBL[f.level]}</span><div class="mu">Risk index ${f.idx}/100</div>` : '<span class="mu">Choose your barangay in My Profile to see your area.</span>')
      + `<div class="mu" style="margin-top:6px">Mamburao: ${tot.red} Danger · ${tot.orange} Warning</div>`);
  }
}
// does an announcement apply to the logged-in user's education level?
const affects = a => !a.levels || a.levels.includes('All') || me().level === 'All' || a.levels.includes(me().level);


/* ==========================================================================
   FLOOD (baha) RISK for each of the 15 barangays of Mamburao
   Data: Open-Meteo Weather API (rain now / last 24 h / next 24 h) and the
   Open-Meteo Flood API (river discharge, GloFAS). Flood reports typed in by
   the administrator can raise a barangay's level.
   ========================================================================== */

const barangaySettings = name => ({ susc: SUSC_DEFAULT[name] || 'Moderate', ...(ld('brgy', {})[name] || {}) });

function setSusceptibility(name, level) {   // UPDATE one barangay's flood susceptibility (administrator)
  if (!BARANGAYS.includes(name) || !SUSC[level]) return { ok: false, error: 'Unknown barangay or level.' };
  const all = ld('brgy', {}); all[name] = { ...(all[name] || {}), susc: level }; sv('brgy', all);
  evalFlood(); return { ok: true };
}

async function fetchFlood() {
  const { lat, lon } = MAMBURAO, fx = S.fx; let ok = false;
  try {   // 1) rainfall: the past 24 hours and the next 24 hours
    const j = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=precipitation&current=precipitation&past_days=1&forecast_days=2&timezone=auto`);
    const times = j.hourly.time, rain = j.hourly.precipitation.map(x => x || 0);
    let now = times.indexOf(String(j.current.time).slice(0, 13) + ':00'); if (now < 0) now = Math.min(23, rain.length - 1);
    const sum = (a, b) => rain.slice(Math.max(0, a), Math.max(0, b)).reduce((s, x) => s + x, 0);
    fx.rain = { now: j.current.precipitation || 0, past24: +sum(now - 23, now + 1).toFixed(1), next24: +sum(now + 1, now + 25).toFixed(1), max6: Math.max(0, ...rain.slice(now + 1, now + 7)) };
    ok = true;
  } catch (e) {}
  try {   // 2) river discharge: the last 30 days and the next 3 days
    const q = (await getJSON(`https://flood-api.open-meteo.com/v1/flood?latitude=${lat}&longitude=${lon}&daily=river_discharge&past_days=30&forecast_days=3`)).daily.river_discharge;
    const past = q.slice(0, 30).filter(x => x != null), future = q.slice(30).filter(x => x != null);
    if (past.length > 5 && future.length) {
      const mean = past.reduce((s, x) => s + x, 0) / past.length, peak = Math.max(...future);
      fx.river = { mean: +mean.toFixed(2), peak: +peak.toFixed(2), ratio: mean > 0 ? +(peak / mean).toFixed(2) : null };
    } else fx.river = null;
  } catch (e) { fx.river = null; }
  fx.src = ok ? 'live' : 'offline'; if (!ok) scheduleRetry();
  fx.updated = Date.now(); sv('fx', fx); evalFlood();
}

function computeFlood() {
  const rn = S.fx.rain || { now: 0, past24: 0, next24: 0, max6: 0 }, rv = S.fx.river, sim = S.sim !== null, nowRain = effectiveRain();
  const intensity = Math.min(100, Math.max(nowRain, sim ? nowRain : rn.max6) / 30 * 100);                   // rain intensity: 30 mm/hr = 100
  const day = sim ? Math.min(100, nowRain * 6) : Math.min(100, Math.max(rn.past24, rn.next24));              // 24-hour rain: 100 mm = 100 (a simulation is assumed to last 6 hours)
  const river = (!sim && rv && rv.ratio != null) ? Math.max(0, Math.min(100, (rv.ratio - 1) / 2 * 100)) : null;   // river: average = 0, 3x average = 100
  const hazard = river !== null ? 0.3 * intensity + 0.4 * day + 0.3 * river : 0.4 * intensity + 0.6 * day;
  S.hz = { H: Math.round(hazard), inten: Math.round(intensity), acc: Math.round(day), riv: river === null ? null : Math.round(river) };
  const rank = { green: 0, orange: 1, red: 2 };
  BARANGAYS.forEach(b => {
    const s = barangaySettings(b), depth = Reports.depthFor(b);
    const idx = Math.min(100, Math.round(hazard * (SUSC[s.susc] || 1)));
    const model = idx >= 70 ? 'red' : idx >= 40 ? 'orange' : 'green';
    const seen = depth >= 50 ? 'red' : depth >= 10 ? 'orange' : 'green';       // flood depth reported by barangay officials
    S.fl[b] = { idx, model, level: rank[seen] > rank[model] ? seen : model, depth, susc: s.susc };
  });
}

function evalFlood() {   // recompute, then send an alert when a barangay changes level
  computeFlood();
  const before = ld('flvl', {}), now = {}, changed = { red: [], orange: [], green: [] };
  BARANGAYS.forEach(b => { const level = S.fl[b].level; now[b] = level; if (level !== (before[b] || 'green')) changed[level].push(b); });
  sv('flvl', now);
  if (changed.red.length) {
    const msg = `FLOOD DANGER (Red) in Mamburao: ${changed.red.join(', ')}. Move to higher ground and follow your barangay officials.`;
    notify('flood', msg, 'red'); record('flood', 'red', 'Red: ' + changed.red.join(', ')); showOverlay('red', msg);
  }
  if (changed.orange.length) { notify('flood', `Flood warning (Orange) in Mamburao: ${changed.orange.join(', ')}. Be ready to evacuate.`, 'orange'); record('flood', 'orange', 'Orange: ' + changed.orange.join(', ')); }
  if (changed.green.length) { notify('flood', `Flood risk is low again in: ${changed.green.join(', ')}.`, 'green'); record('flood', 'green', 'Low: ' + changed.green.join(', ')); }
  paint();
  if (S.user && !typing() && ['home', 'flood'].includes(route())) render();
}


/* ==========================================================================
   SCREEN LAYOUT - page router, left menu, form pieces, pop-up windows
   Pages register themselves in three tables:
     VIEWS[name]   returns the page's HTML
     BINDERS[name] runs after the page is drawn (optional)
     ACTIONS[name] handles a click on any element that has data-act="name"
   ========================================================================== */

let page = 'home';
let authMode = 'login';
const VIEWS = {}, BINDERS = {}, ACTIONS = {};

const typing = () => { const a = document.activeElement; return !!a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.type !== 'range'; };
function route() {   // pages marked admin: true are blocked for everyone else
  const p = PAGES[page] ? page : 'home';
  return PAGES[p].admin && !isAdmin() ? 'home' : p;
}
function go(p) {
  page = p; document.body.classList.remove('menu'); render();
  try { window.scrollTo(0, 0); } catch (e) {}
}

function render() {
  if (S.user && !me()) { S.user = null; sv('user', null); }          // the account was deleted
  if (!S.user) { document.body.classList.remove('in', 'menu'); $('app').innerHTML = VIEWS.auth(); return; }
  sideHtml();
  const r = route();
  $('app').innerHTML = VIEWS[r]();
  paint();
  if (BINDERS[r]) BINDERS[r]();
}

function sideHtml() {
  const u = me(), cur = route(), unread = Notifs.unread();
  const pending = isAdmin() ? Object.values(Users.all()).filter(x => x.status === 'pending').length : 0;
  const link = k => `<a href="#" data-act="go" data-p="${k}" class="${k === cur ? 'on' : ''}"><span class="ic">${PAGES[k].icon}</span><span>${esc(PAGES[k].label)}</span>`
    + `${k === 'notifications' && unread ? `<span class="badge">${unread}</span>` : ''}${k === 'users' && pending ? `<span class="badge">${pending}</span>` : ''}</a>`;
  const keys = Object.keys(PAGES);
  $('side').innerHTML = `<div class="sb-brand"><span class="logo"><img src="assets/logo-icon.png" alt="Hydro-Alert logo"></span><div><b>${APP.name}</b><span class="ver">v${APP.version}</span></div></div>
    <div class="menu">${keys.filter(k => !PAGES[k].admin).map(link).join('')}${isAdmin() ? '<div class="sep">Admin only</div>' + keys.filter(k => PAGES[k].admin).map(link).join('') : ''}</div>
    <div class="who"><div class="mu">Signed in as</div><b>${esc(u.name)}</b><div class="mu">${esc(u.role)}${u.status !== 'verified' ? ' · unverified' : ''}</div><button class="sec" data-act="logout">🚪 Log out</button></div>`;
  document.body.classList.add('in');
}

// ---------- small HTML pieces ----------
const field = (id, label, attrs = '', value = '') => `<div class="f"><label for="${id}">${label}</label><input id="${id}" value="${esc(value)}" ${attrs}></div>`;
function pick(id, label, options, value = '', attrs = '') {
  const opts = options.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(t)}</option>`; }).join('');
  return `<div class="f"><label for="${id}">${label}</label><select id="${id}" ${attrs}>${opts}</select></div>`;
}
const levelPill = l => `<span class="pill ${l}">${FLBL[l]}</span>`;
const statusPill = s => s === 'verified' ? '<span class="pill green">Verified</span>' : s === 'pending' ? '<span class="pill orange">Pending</span>' : '<span class="pill red">Rejected</span>';
const pageHead = (icon, title, subtitle, actions = '') => `<div class="page-head"><div><h2>${icon} ${esc(title)}</h2><p class="mu">${subtitle}</p></div><div class="head-actions">${actions}</div></div>`;
const emptyState = (icon, title, text, action = '') => `<div class="empty"><div class="empty-icon">${icon}</div><b>${esc(title)}</b><p class="mu">${text}</p>${action}</div>`;
const levelChecks = (selected = []) => ['All', ...LEVELS].map((l, i) => `<label class="check"><input type="checkbox" id="lv${i}" ${selected.includes(l) ? 'checked' : ''}> ${l === 'All' ? 'All levels' : l}</label>`).join('');
const readLevels = () => ['All', ...LEVELS].filter((l, i) => { const el = $('lv' + i); return el && el.checked; });

// The person form is used everywhere: sign up, administrator "add user" and "edit user", and My Profile.
function userForm(p, u = {}, o = {}) {
  const roles = o.roles || SELF_ROLES, levels = o.allowAll ? ['All', ...LEVELS] : LEVELS;
  return `<div class="fgrid">
    ${field(p + '_name', 'Full name', 'autocomplete="name" placeholder="Juan Dela Cruz"', u.name)}
    ${field(p + '_age', 'Age', 'type="number" min="5" max="99" placeholder="e.g. 18"', u.age)}
    ${pick(p + '_sex', 'Sex', SEXES, u.sex)}
    ${field(p + '_contact', 'Contact number', 'type="tel" placeholder="09XXXXXXXXX"', u.contact)}
    ${field(p + '_email', 'Email or Gmail', 'type="email" autocomplete="email" placeholder="name@gmail.com"' + (o.emailLocked ? ' disabled' : ''), u.email)}
    ${pick(p + '_brgy', 'Barangay (Mamburao)', [...BARANGAYS, OUTSIDE], u.barangay)}
    ${field(p + '_street', 'Street / purok / sitio (optional)', 'placeholder="e.g. Purok 3"', u.street)}
    ${pick(p + '_role', 'Role', roles, u.role, o.roleLocked ? 'disabled' : '')}
    ${pick(p + '_level', "Education level (parent: your child's level)", levels, u.level, o.levelLocked ? 'disabled' : '')}
    ${field(p + '_section', 'Section / grade (optional)', 'placeholder="e.g. BSIT 1-E"', u.section)}
    ${field(p + '_org', 'School / organization', 'placeholder="e.g. Central College"', u.org)}
    ${field(p + '_idno', "Student / employee ID number (parent: child's ID)", 'placeholder="e.g. 2026-0001"' + (o.idLocked ? ' disabled' : ''), u.idno)}
    ${field(p + '_emname', 'Emergency contact name', 'placeholder="Parent or guardian"', u.emName)}
    ${field(p + '_emcontact', 'Emergency contact number', 'type="tel" placeholder="09XXXXXXXXX"', u.emContact)}
    ${field(p + '_pw', o.pwLabel || 'Password (at least 6 characters)', 'type="password" autocomplete="new-password"')}
    ${o.pw2 ? field(p + '_pw2', 'Confirm password', 'type="password" autocomplete="new-password"') : ''}
    ${o.status ? pick(p + '_status', 'Verification status', [['verified', 'Verified'], ['pending', 'Pending verification'], ['rejected', 'Rejected']], u.status || 'verified') : ''}
  </div>`;
}
function readUserForm(p) {
  const role = val(p + '_role');
  return {
    name: val(p + '_name'), age: val(p + '_age'), sex: val(p + '_sex'), contact: val(p + '_contact'), email: val(p + '_email'),
    barangay: val(p + '_brgy'), street: val(p + '_street'), role, level: role === ADMIN ? 'All' : val(p + '_level'), section: val(p + '_section'),
    org: val(p + '_org'), idno: val(p + '_idno'), emName: val(p + '_emname'), emContact: val(p + '_emcontact'), pw: val(p + '_pw'), status: val(p + '_status')
  };
}

// ---------- pop-up windows (used for every create / edit / delete) ----------
let modalSave = null;
function openModal(title, body, onSave, saveLabel = 'Save', danger = false) {
  modalSave = onSave;
  $('modal').innerHTML = `<div class="modal-back" data-act="modal-back"><div class="modal" role="dialog" aria-modal="true"><h3>${esc(title)}</h3>
    <div class="modal-body">${body}</div><div class="err" id="mErr" role="alert"></div>
    <div class="actions"><button class="sec" data-act="modal-close">Cancel</button><button class="${danger ? 'danger' : ''}" data-act="modal-save">${esc(saveLabel)}</button></div></div></div>`;
  $('modal').style.display = 'block';
}
function closeModal() { modalSave = null; const m = $('modal'); if (m) { m.innerHTML = ''; m.style.display = 'none'; } }
function confirmBox(title, text, onYes, yesLabel = 'Delete') { openModal(title, `<p>${esc(text)}</p>`, () => { onYes(); return ''; }, yesLabel, true); }

ACTIONS['modal-close'] = closeModal;
ACTIONS['modal-back'] = (d, el, e) => { if (e.target === el) closeModal(); };
ACTIONS['modal-save'] = () => {
  if (!modalSave) return;
  const error = modalSave();
  if (error) { const el = $('mErr'); if (el) el.textContent = error; } else closeModal();
};
ACTIONS.go = d => go(d.p);
ACTIONS.logout = () => logout();
ACTIONS['stop-alarm'] = () => stopAlarm();


/* ==========================================================================
   LOG IN and SIGN UP screens
   ========================================================================== */

const brandHtml = () => '<div class="logoBig"><img src="assets/logo-full.png" alt="Hydro Alert logo"></div>';
const DEMO_LABELS = { admin: '🛡️ Administrator', teacher: '👩‍🏫 Teacher', student: '🎓 Student', parent: '👪 Parent' };

VIEWS.auth = () => authMode === 'register' ? registerView() : loginView();

function loginView() {
  return `<div class="auth">
    <aside class="auth-hero">
      ${brandHtml()}
      <h1>${APP.name} <span class="ver">${APP.version}</span></h1>
      <p>Live weather, flood (baha) alerts and official class suspensions for Mamburao, Occidental Mindoro.</p>
      <ul class="feat">
        <li>🌤️ Live temperature and weather for Mamburao</li>
        <li>🌊 Flood risk for all 15 barangays</li>
        <li>📢 Official announcements with reactions and comments</li>
        <li>🌡️ Optional thermistor temperature sensor</li>
      </ul>
    </aside>
    <section class="auth-card card">
      <h2>Welcome back 👋</h2>
      <p class="mu">Log in to see alerts for your barangay.</p>
      ${field('l_name', 'Full name', 'autocomplete="name" placeholder="Juan Dela Cruz" data-enter="login"')}
      ${field('l_phone', 'Phone number', 'type="tel" autocomplete="tel" placeholder="09XXXXXXXXX" data-enter="login"')}
      ${field('l_email', 'Email or Gmail', 'type="email" autocomplete="email" placeholder="name@gmail.com" data-enter="login"')}
      ${field('l_pw', 'Password', 'type="password" autocomplete="current-password" placeholder="Your password" data-enter="login"')}
      <label class="check"><input type="checkbox" data-chg="toggle-pw"> Show password</label>
      <div class="err" id="err" role="alert"></div>
      <button class="wide" data-act="login">Log in</button>
      <p class="mu center">New here? <a href="#" data-act="auth-mode" data-mode="register">Create an account</a></p>
      <div class="demo-box"><div class="mu">Try a demo account (tap one to fill in the form):</div>
        <div class="chips">${DEMO_USERS.map(u => `<button class="chip" data-act="demo" data-key="${u.key}">${DEMO_LABELS[u.key]}</button>`).join('')}</div></div>
      <p class="mu small">Forgot your password? Ask the School Administrator to reset it for you.</p>
    </section>
  </div>`;
}

function registerView() {
  return `<div class="auth single"><section class="auth-card card wide">
    ${brandHtml()}
    <h2>Create your account</h2>
    <p class="mu">Fill in your information. The School Administrator will verify it. You can start using ${APP.name} right away.</p>
    ${userForm('r', {}, { pw2: true })}
    <label class="check"><input type="checkbox" id="r_ok"> I confirm the information is true and I agree that the School Administrator can view it to verify my account.</label>
    <div class="err" id="err" role="alert"></div>
    <button class="wide" data-act="register">Create account</button>
    <p class="mu center"><a href="#" data-act="auth-mode" data-mode="login">I already have an account</a></p>
  </section></div>`;
}

const authError = m => { const el = $('err'); if (el) el.textContent = m; };

ACTIONS['auth-mode'] = d => { authMode = d.mode; render(); };
ACTIONS['toggle-pw'] = (d, el) => { const pw = $('l_pw'); if (pw) pw.type = el.checked ? 'text' : 'password'; };
ACTIONS.demo = d => {
  const u = DEMO_USERS.find(x => x.key === d.key); if (!u) return;
  $('l_name').value = u.name; $('l_phone').value = u.contact; $('l_email').value = u.email; $('l_pw').value = u.pw;
  authError('');
};
ACTIONS.login = () => {
  const r = authenticate(val('l_name'), val('l_phone'), val('l_email'), val('l_pw'));
  if (r.error) { authError(r.error); return; }
  enter(r.email);
};
ACTIONS.register = () => {
  const f = readUserForm('r');
  if (f.pw !== val('r_pw2')) { authError('The two passwords do not match.'); return; }
  if (!$('r_ok').checked) { authError('Please confirm that your information is true.'); return; }
  const r = Users.create({ ...f, status: 'pending' });
  if (!r.ok) { authError(r.error); return; }
  authMode = 'login'; enter(r.email);
  toast('Account created. Welcome to Hydro-Alert!');
};


/* ==========================================================================
   HOME - weather card (like Google), alert status, and the announcements feed
   with reactions and comments
   ========================================================================== */

// The big weather card, shown on Home and on the Weather page.
function heroHtml() {
  return `<section class="hero">
    <div class="hero-top">
      <div>
        <div class="hero-place" id="place"></div>
        <div class="hero-temp"><span class="hero-icon" id="condIcon"></span><span id="temp"></span></div>
        <div class="hero-cond" id="cond"></div>
        <div class="hero-sub" id="feels"></div>
        <div class="hero-sub" id="tempTag"></div>
      </div>
      <div class="hero-stats">
        <div><span>💧 Rain now</span><b id="rainV"></b></div>
        <div><span>💦 Humidity</span><b id="hum"></b></div>
        <div><span>🌬️ Wind</span><b id="wind"></b></div>
        <div><span>☁️ Clouds</span><b id="cloud"></b></div>
      </div>
    </div>
    <div class="hourly" id="hourly"></div>
    <div class="hero-foot">
      <span id="src"></span>
      <span><a href="https://www.google.com/search?q=temperature+in+Mamburao+Occidental+Mindoro" target="_blank" rel="noopener">Compare with Google ↗</a>
      <button class="sec sm" data-act="refresh-weather">↻ Refresh</button></span>
    </div>
  </section>`;
}

function verifyBanner() {
  const u = me();
  if (isAdmin()) {
    const n = Object.values(Users.all()).filter(x => x.status === 'pending').length;
    return n ? `<div class="banner info">🛡️ <b>${n}</b> account${n > 1 ? 's are' : ' is'} waiting for your verification. <a href="#" data-act="go" data-p="users">Review now</a></div>` : '';
  }
  return u.status === 'pending'
    ? '<div class="banner warn">⏳ <b>Your account is waiting for verification.</b> The School Administrator will check your information. Until then you can read announcements, but you cannot react or comment.</div>' : '';
}

VIEWS.home = () => {
  computeFlood();
  const u = me(), posts = Anns.all().slice(0, 20);
  return `${pageHead('🏠', 'Home', `Welcome, ${esc(u.name)} (${esc(u.role)}${u.level !== 'All' ? ' · ' + esc(u.level) + (u.section ? ' ' + esc(u.section) : '') : ''})`)}
    ${verifyBanner()}
    ${heroHtml()}
    <div class="grid">
      <div class="card"><h3>🚦 Rain alert level</h3><span id="lvl"></span><div class="meter"><i id="meter"></i></div></div>
      <div class="card"><h3>🏫 Class suspension (for you)</h3><div id="susp"></div></div>
      <div class="card"><h3>🌊 Flood risk (baha)</h3><div id="flmine"></div></div>
    </div>
    <h3 class="sec-h">📢 Official announcements</h3>
    ${posts.length ? posts.map(a => `<article class="card post" id="post-${a.id}">${postHtml(a)}</article>`).join('')
      : emptyState('📭', 'No announcements yet', 'Official class suspension notices will appear here.')}`;
};

function commentHtml(a, c) {
  const mine = c.email === S.user, tools = (mine || isAdmin()) ? ` <span class="c-tools">${mine ? `<a href="#" data-act="cm-edit" data-id="${a.id}" data-cid="${c.id}">edit</a>` : ''}<a href="#" class="del" data-act="cm-delete" data-id="${a.id}" data-cid="${c.id}">delete</a></span>` : '';
  return `<div class="c"><span class="av">${esc((c.name || '?')[0].toUpperCase())}</span><div><b>${esc(c.name)}</b> <span class="mu">${esc(c.role)} · ${esc(fmt(c.at))}${c.editedAt ? ' · edited' : ''}</span>${tools}<div>${esc(c.text)}</div></div></div>`;
}
function postHtml(a) {
  const reacts = a.reacts || {}, mine = reacts[S.user], comments = a.comments || [];
  const count = k => Object.values(reacts).filter(x => x === k).length;
  const tools = isAdmin() ? `<span class="post-tools"><button class="sec sm" data-act="ann-edit" data-id="${a.id}">✏️ Edit</button><button class="sec sm danger-t" data-act="ann-delete" data-id="${a.id}">🗑️ Delete</button></span>` : '';
  return `<div class="post-head"><div><b>${esc(a.title)}</b> ${a.active ? '<span class="pill red">ACTIVE</span>' : '<span class="pill off">LIFTED</span>'}</div>${tools}</div>
    <div class="mu">📢 Official: ${esc(a.by)} · ${esc(fmt(a.at) || a.time || '')}${a.editedAt ? ' · edited' : ''}</div>
    <div class="post-body">Affected: ${esc(a.scope)}${a.active && !affects(a) ? ' <span class="mu">(not for your level)</span>' : ''}<br>Reason: ${esc(a.reason)}</div>
    <div class="rbar">${REACTS.map(([k, e, l]) => `<button class="rbtn ${mine === k ? 'on' : ''}" data-act="react" data-id="${a.id}" data-v="${k}" title="${l}">${e} ${count(k) || ''}</button>`).join('')}
      <span class="mu">${Object.keys(reacts).length} reaction(s) · ${comments.length} comment(s)</span></div>
    <div class="cm">${comments.length ? comments.map(c => commentHtml(a, c)).join('') : '<div class="mu">No comments yet. Be the first to comment.</div>'}</div>
    <div class="cin"><input id="ci-${a.id}" data-enter="comment" data-id="${a.id}" maxlength="300" placeholder="Write a comment..."><button data-act="comment" data-id="${a.id}">Post</button></div>`;
}
function refreshPost(id) {   // redraw one post only, so half-typed comments in other posts are kept
  const el = $('post-' + id), a = Anns.get(id); if (!el || !a) return render();
  const old = $('ci-' + id), draft = old ? old.value : '';
  el.innerHTML = postHtml(a);
  const input = $('ci-' + id); if (input) input.value = draft;
}
function requireVerified() {
  if (isVerified()) return true;
  toast('Your account must be verified by the School Administrator before you can react or comment.', 'err');
  return false;
}

ACTIONS['refresh-weather'] = () => { setLocMsg('Refreshing...'); startWeather(); toast('Refreshing the weather...'); };
ACTIONS.react = d => {
  if (!requireVerified()) return;
  const r = Anns.react(d.id, S.user, d.v); if (r.ok) refreshPost(d.id); else toast(r.error, 'err');
};
ACTIONS.comment = d => {   // CREATE a comment
  if (!requireVerified()) return;
  const input = $('ci-' + d.id), r = Anns.addComment(d.id, me(), input ? input.value : '');
  if (!r.ok) { toast(r.error, 'err'); return; }
  if (input) input.value = '';
  refreshPost(d.id); toast('Comment posted.');
};
ACTIONS['cm-edit'] = d => {   // UPDATE your own comment
  const a = Anns.get(d.id), c = a && (a.comments || []).find(x => x.id === d.cid); if (!c) return;
  openModal('Edit your comment', `<div class="f"><label for="cm_text">Your comment</label><textarea id="cm_text" rows="3" maxlength="300">${esc(c.text)}</textarea></div>`, () => {
    const r = Anns.editComment(d.id, d.cid, S.user, val('cm_text')); if (!r.ok) return r.error;
    refreshPost(d.id); toast('Comment updated.'); return '';
  });
};
ACTIONS['cm-delete'] = d => {   // DELETE a comment (the author or the administrator)
  confirmBox('Delete this comment?', 'This cannot be undone.', () => {
    const r = Anns.removeComment(d.id, d.cid, S.user, isAdmin());
    if (r.ok) { refreshPost(d.id); toast('Comment deleted.'); } else toast(r.error, 'err');
  });
};


/* ==========================================================================
   WEATHER page - location, temperature matching, thermistor sensor,
   and the administrator's manual weather station
   ========================================================================== */

VIEWS.weather = () => {
  const t = therm();
  return `${pageHead('🌤️', 'Weather', 'Live weather for Mamburao, a temperature sensor, and tools to match Google or your thermometer.')}
    ${heroHtml()}

    <div class="card section"><h3>📍 Weather location</h3>
      <div class="mu" id="locMsg">${esc(locMsg)}</div>
      <div class="row"><button data-act="loc-use">📍 Use my location</button>
        <input id="q" placeholder="Or search a city, e.g. Batangas City" data-enter="loc-search"><button class="sec" data-act="loc-search">Search</button></div></div>

    <div class="card section"><h3>🎯 Match Google or your thermometer</h3>
      <p class="mu">Online weather can differ from Google by a degree or two. Type the temperature you see on Google (or on your own thermometer) and Hydro-Alert will adjust its number to match.</p>
      <p><a href="https://www.google.com/search?q=temperature+in+Mamburao+Occidental+Mindoro" target="_blank" rel="noopener">Open Google's temperature for Mamburao ↗</a></p>
      ${field('cal_ref', 'Temperature you see (°C)', 'type="number" step="0.1" placeholder="e.g. 31" data-enter="cal-apply"')}
      <div class="row"><button data-act="cal-apply">Match this temperature</button><button class="sec" data-act="cal-reset">Reset</button></div>
      <div class="mu" id="calSt"></div><div class="err" id="calErr"></div></div>

    <div class="card section"><h3>🌡️ Local temperature sensor (thermistor)</h3>
      <div class="big" id="sensorSt"></div><div class="mu" id="sMsg">${esc(sensorMsg)}</div>
      <div class="mu" id="tempApi"></div>
      <div class="row"><button data-act="sensor-connect">🔌 Connect sensor (USB)</button><button class="sec" data-act="sensor-disconnect">Disconnect</button></div>
      <details class="how"><summary>Thermistor settings and test calculator</summary>
        <div class="fgrid">${field('t_beta', 'Beta (B) value', 'type="number"', t.beta)}${field('t_r0', 'Resistance at 25 °C (ohms)', 'type="number"', t.r0)}
          ${field('t_rs', 'Series resistor (ohms)', 'type="number"', t.rs)}${field('t_adc', 'ADC maximum (1023 Arduino, 4095 ESP32)', 'type="number"', t.adc)}</div>
        <button class="sec" data-act="therm-save">Save settings</button>
        <div class="row">${field('t_test', 'Test: type a raw ADC reading', 'type="number" placeholder="e.g. 512"')}<button class="sec" data-act="therm-calc">Convert to °C</button><b id="tRes"></b></div>
        <div class="row">${field('s_ref', 'Make the sensor match a thermometer (°C)', 'type="number" step="0.1" placeholder="e.g. 30.5"')}<button class="sec" data-act="sensor-cal">Match sensor</button></div></details>
      <details class="how"><summary>Arduino / ESP32 code that sends the readings</summary>
<pre>// NTC 10k thermistor between A0 and GND, 10k resistor between A0 and 5V
void setup() { Serial.begin(9600); }

void loop() {
  Serial.print("ADC:");
  Serial.println(analogRead(A0));
  delay(1000);
}</pre></details>
      <p class="mu small">Browsers cannot read a phone's or computer's internal temperature sensor, so Hydro-Alert uses an external thermistor connected by USB (Chrome or Edge on a computer). While it is connected, the sensor reading replaces the online temperature on this device.</p></div>

    ${isAdmin() ? manualCard() : ''}`;
};

const manualCard = () => `<div class="card section"><h3>🛡️ Admin: manual weather station</h3>
  <p class="mu">Use this when the internet is down, or when you have readings from your own thermometer or rain gauge. Everyone sees these values until you switch back to automatic weather.</p>
  <div class="fgrid">${field('m_temp', 'Temperature (°C)', 'type="number" step="0.1" placeholder="e.g. 29.5"')}${field('m_hum', 'Humidity (%)', 'type="number" placeholder="e.g. 80"')}
    ${field('m_wind', 'Wind speed (km/h)', 'type="number" placeholder="e.g. 12"')}${field('m_rain', 'Rainfall (mm/hr)', 'type="number" step="0.1" placeholder="e.g. 0"')}
    ${pick('m_cond', 'Sky condition', [['0', 'Sunny'], ['2', 'Partly cloudy'], ['3', 'Cloudy'], ['63', 'Rainy'], ['95', 'Thunderstorm']])}</div>
  <div class="err" id="mMsg" role="alert"></div>
  <div class="row"><button data-act="manual-apply">Apply manual weather</button><button class="sec" data-act="manual-auto">Back to automatic weather</button></div></div>`;

ACTIONS['loc-use'] = () => locate();
ACTIONS['loc-search'] = () => { const q = str(val('q')); if (q) searchPlace(q); };

ACTIONS['cal-apply'] = () => {
  const r = calibrateTemp(parseFloat(val('cal_ref')));
  const el = $('calErr'); if (el) el.textContent = r.ok ? '' : r.error;
  if (r.ok) { paint(); toast(`Temperature matched (adjusted by ${r.off > 0 ? '+' : ''}${r.off} °C).`); }
};
ACTIONS['cal-reset'] = () => { resetCalibration(); paint(); toast('Temperature adjustment reset.'); };

ACTIONS['sensor-connect'] = () => connectSensor();
ACTIONS['sensor-disconnect'] = () => disconnectSensor();
ACTIONS['therm-save'] = () => {
  const c = { beta: +val('t_beta'), r0: +val('t_r0'), rs: +val('t_rs'), adc: +val('t_adc') };
  if (!(c.beta > 0 && c.r0 > 0 && c.rs > 0 && c.adc > 1)) { setSensorMsg('Please enter positive numbers in all four settings.'); return; }
  sv('therm', { ...therm(), ...c }); setSensorMsg('Thermistor settings saved.'); toast('Thermistor settings saved.');
};
ACTIONS['therm-calc'] = () => {
  const t = thermistorC(+val('t_test'), therm()), el = $('tRes');
  if (el) el.textContent = t === null ? 'Enter a value between 1 and ' + (therm().adc - 1) : (t + therm().off).toFixed(1) + ' °C';
};
ACTIONS['sensor-cal'] = () => {
  const r = calibrateSensor(parseFloat(val('s_ref')));
  if (r.ok) { paint(); setSensorMsg(`Sensor matched (adjusted by ${r.off > 0 ? '+' : ''}${r.off} °C).`); toast('Sensor matched.'); } else setSensorMsg(r.error);
};

ACTIONS['manual-apply'] = () => {   // administrator only
  const r = applyManual({ temp: val('m_temp') === '' ? NaN : +val('m_temp'), hum: val('m_hum') === '' ? NaN : +val('m_hum'), wind: +val('m_wind') || 0, rain: +val('m_rain') || 0, code: +val('m_cond'), at: Date.now() });
  const el = $('mMsg'); if (el) el.textContent = r.ok ? '' : r.error;
  if (r.ok) toast('Manual weather applied.');
};
ACTIONS['manual-auto'] = () => { const r = applyManual(null); if (r.ok) toast('Back to automatic weather.'); else toast(r.error, 'err'); };


/* ==========================================================================
   FLOOD MONITOR page - risk for each of the 15 barangays of Mamburao
   ========================================================================== */

VIEWS.flood = () => {
  computeFlood();
  const fx = S.fx, rn = fx.rain || {}, rv = fx.river, mine = me().barangay, count = { red: 0, orange: 0, green: 0 };
  BARANGAYS.forEach(b => count[S.fl[b].level]++);
  const tile = b => {
    const f = S.fl[b];
    return `<div class="card tile t-${f.level} ${b === mine ? 'mine' : ''}"><div><b>${esc(b)}</b>${b === mine ? ' <span class="mu">📍 your barangay</span>' : ''}</div>
      ${levelPill(f.level)}<div class="bar"><i style="width:${f.idx}%;background:${COL[f.level]}"></i></div>
      <div class="mu">Risk index ${f.idx}/100 · Susceptibility: ${esc(f.susc)}${f.depth ? `<br>Reported depth: ${esc(depthLabel(f.depth))}` : ''}</div></div>`;
  };
  const admin = isAdmin() ? `<h3 class="sec-h">🛡️ Admin: flood susceptibility of each barangay</h3>
    <div class="table card"><table><thead><tr><th>Barangay</th><th>Flood susceptibility</th><th>Risk now</th></tr></thead><tbody>
    ${BARANGAYS.map(b => `<tr><td>${esc(b)}</td><td><select data-chg="susc" data-b="${esc(b)}">${Object.keys(SUSC).map(x => `<option ${x === S.fl[b].susc ? 'selected' : ''}>${x}</option>`).join('')}</select></td><td>${levelPill(S.fl[b].level)}</td></tr>`).join('')}
    </tbody></table></div>
    <p class="mu">To record the flood depth officials actually see, open <a href="#" data-act="go" data-p="reports">Flood Reports</a>.</p>` : '';
  return `${pageHead('🌊', 'Flood Monitor: Mamburao', 'Estimated flood (baha) risk for each of the 15 barangays of Mamburao, Occidental Mindoro.')}
    <div class="grid">
      <div class="card"><h3>Barangays at risk</h3><span class="pill red">${count.red} Danger</span> <span class="pill orange">${count.orange} Warning</span> <span class="pill green">${count.green} Low</span></div>
      <div class="card"><h3>Rain now</h3><div class="big">${(+effectiveRain()).toFixed(1)} <small>mm/hr</small></div><div class="mu">Peak in the next 6 h: ${(+rn.max6 || 0).toFixed(1)} mm/hr</div></div>
      <div class="card"><h3>Rain: last 24 h / next 24 h</h3><div class="big">${(+rn.past24 || 0).toFixed(0)} / ${(+rn.next24 || 0).toFixed(0)} <small>mm</small></div></div>
      <div class="card"><h3>River flow (next 3 days)</h3>${rv && rv.ratio != null ? `<div class="big">${rv.ratio.toFixed(1)}× <small>average</small></div><div class="mu">Peak ${rv.peak} vs 30-day average ${rv.mean} m³/s</div>` : '<div class="mu">No river data for this location.</div>'}</div>
    </div>
    <p class="mu" id="fsrc"></p>
    <details class="how"><summary>ℹ️ How Hydro-Alert measures flood risk</summary>
      <p>Every 10 minutes Hydro-Alert reads live data from two free APIs (Open-Meteo Weather and Open-Meteo Flood) for Mamburao and scores three things from 0 to 100:</p>
      <ol><li><b>Rain intensity:</b> rain now, or the heaviest hour expected in the next 6 hours (30 mm/hr = 100).</li>
        <li><b>24-hour rain:</b> the larger of the rain in the last 24 hours and the rain expected in the next 24 hours (100 mm = 100).</li>
        <li><b>River rise:</b> forecast river flow in the next 3 days compared with the last 30 days' average (average = 0, 3 times the average = 100).</li></ol>
      <p><b>Hazard score</b> = 30% intensity + 40% 24-hour rain + 30% river rise. If river data is missing: 40% + 60%.</p>
      <p><b>Barangay risk</b> = hazard score × the barangay's flood susceptibility (Low ×0.8, Moderate ×1.0, High ×1.25). From 40 it is <b>Warning (Orange)</b>, from 70 it is <b>Danger (Red)</b>.</p>
      <p><b>Flood reports:</b> the administrator can record the flood depth barangay officials actually see. About 10 cm or more makes the barangay at least Warning, and 50 cm or more makes it Danger.</p>
      <p><b>Please note:</b> this is an estimate, not a measured water level. Real water depth needs river gauges or sensors. The starting susceptibility is High for Balansay and Tayamaan (the Mamburao River mouth is between them) and for Talabaan (the Pagbahan River floodplain), and Moderate for the rest, based on public reports. Replace these with the official MDRRMO hazard-map ratings. Always follow the advisories of the MDRRMO, PDRRMO and PAGASA.</p></details>
    <div class="tiles">${BARANGAYS.map(tile).join('')}</div>${admin}`;
};

ACTIONS.susc = (d, el) => {   // UPDATE a barangay's flood susceptibility (administrator only)
  if (!isAdmin()) return;
  const r = setSusceptibility(d.b, el.value);
  if (r.ok) { toast(`${d.b}: susceptibility set to ${el.value}.`); render(); } else toast(r.error, 'err');
};


/* ==========================================================================
   ALERT CENTER, NOTIFICATIONS, HISTORY and MY PROFILE pages
   ========================================================================== */

// ---------- Alert Center ----------
VIEWS.alerts = () => {
  const card = (k, title, text) => `<div class="card" style="border-color:${S.w.level === k ? COL[k] : 'var(--bd)'}"><span class="pill ${k}">${title}</span><p class="mu">${text}</p>${S.w.level === k ? '<b>● Current status</b>' : ''}</div>`;
  const sim = isAdmin() ? `<div class="card section"><h3>🛡️ Admin: rainfall simulator</h3>
      <p class="mu">Only administrators can use this. It overrides the live rainfall for everyone so you can test the alerts. The flood estimate uses it too (assuming the rain lasts 6 hours). Switch back to live weather when you are done.</p>
      <label for="sim">Simulated rainfall: <b id="simV"></b> mm/hr (Orange ≥ ${RAIN_ORANGE}, Red ≥ ${RAIN_RED})</label>
      <input type="range" id="sim" min="0" max="60" step="0.5" value="${S.sim !== null ? S.sim : S.w.rain}">
      <div class="row"><button data-act="sim-apply">Apply simulation</button><button class="sec" data-act="sim-off">Use live weather</button></div><div class="mu" id="simSt"></div></div>`
    : '<div class="card section"><h3>Rainfall simulator</h3><p class="mu" style="margin:0">🔒 Only the School Administrator can use the simulator. Everyone else sees live weather.</p></div>';
  return `${pageHead('🚨', 'Alert Center', 'What each alert level means, plus sound and test controls.')}
    <div class="grid">${card('green', 'Green: Normal', `Below ${RAIN_ORANGE} mm/hr. Normal classes.`)}${card('orange', 'Orange: Warning', `${RAIN_ORANGE}-${RAIN_RED - 0.1} mm/hr. Heavy rain. Be ready for suspension.`)}${card('red', 'Red: Critical Warning', `${RAIN_RED} mm/hr or more. Torrential rain. Stay home.`)}</div>
    <div class="card section"><h3>🔊 Alarm sound and full-screen alert</h3>
      <label class="check"><input type="checkbox" data-chg="sound" ${S.sound ? 'checked' : ''}> Enable alarm sound and voice advisory</label>
      <div class="row"><button class="orange" data-act="test-orange">Test Orange alert</button><button class="red" data-act="test-red">Test Red alert</button><button class="sec" data-act="stop-alarm">Stop alarm</button></div>
      <p class="mu small">The tests only show the warning and play the sound. They do not change any real alert level.</p></div>${sim}`;
};
BINDERS.alerts = () => {
  const slider = $('sim'); if (!slider) return;
  const show = () => { $('simV').textContent = (+slider.value).toFixed(1); };
  show(); slider.oninput = show;
};
ACTIONS.sound = (d, el) => { S.sound = el.checked; sv('sound', S.sound); if (!S.sound) siren(false); };
ACTIONS['test-orange'] = () => showOverlay('orange', 'TEST: Orange Alert. Heavy rainfall warning.');
ACTIONS['test-red'] = () => showOverlay('red', 'TEST: Red Alert. Critical rainfall. Stay indoors.');
ACTIONS['sim-apply'] = () => { const r = applySim(+val('sim')); if (r.ok) toast('Simulation applied.'); else toast(r.error, 'err'); };
ACTIONS['sim-off'] = () => { const r = applySim(null); if (r.ok) toast('Back to live weather.'); else toast(r.error, 'err'); };

// ---------- Notifications (read, delete one, clear all) ----------
VIEWS.notifications = () => {
  const list = Notifs.all();
  const actions = list.length ? '<button class="sec" data-act="notif-read">Mark all as read</button><button class="sec danger-t" data-act="notif-clear">Clear all</button>' : '';
  return `${pageHead('🔔', 'Notifications', 'Alerts, flood warnings and official suspension notices sent to you.', actions)}
    ${list.length ? list.map(n => `<div class="item ${n.level || n.type} ${n.read ? '' : 'unread'}"><div class="item-row"><div>${esc(n.text)}<div class="mu">${esc(n.type.toUpperCase())} · ${esc(fmt(n.at) || n.time || '')}</div></div>
        <button class="x" data-act="notif-delete" data-id="${n.id}" title="Delete this notification" aria-label="Delete this notification">✕</button></div></div>`).join('')
      : emptyState('🎉', 'You are all caught up', 'New alerts and notices will appear here.')}`;
};
BINDERS.notifications = () => {
  const timer = setTimeout(() => { if (route() === 'notifications' && S.user) { Notifs.markAllRead(); sideHtml(); } }, 1500);
  if (timer && timer.unref) timer.unref();
};
ACTIONS['notif-read'] = () => { Notifs.markAllRead(); render(); toast('All notifications marked as read.'); };
ACTIONS['notif-delete'] = d => { Notifs.remove(d.id); render(); toast('Notification deleted.'); };
ACTIONS['notif-clear'] = () => confirmBox('Clear all notifications?', 'All notifications will be removed.', () => { Notifs.clear(); render(); toast('Notifications cleared.'); }, 'Clear all');

// ---------- History (read, delete one, clear all) ----------
let histFilter = 'all';
VIEWS.history = () => {
  const rows = Hist.all().filter(h => histFilter === 'all' || h.level === histFilter || h.type === histFilter);
  const opt = (v, t) => `<option value="${v}" ${histFilter === v ? 'selected' : ''}>${t}</option>`;
  return `${pageHead('🕘', 'History', 'A record of weather alerts, flood reports and announcements.', '<button class="sec danger-t" data-act="hist-clear">Clear history</button>')}
    <select data-chg="hist-filter" style="max-width:240px" aria-label="Filter the history">${opt('all', 'All records')}${opt('green', 'Green')}${opt('orange', 'Orange')}${opt('red', 'Red')}${opt('announcement', 'Announcements')}${opt('flood', 'Flood reports')}</select>
    <div class="table card"><table><thead><tr><th>Date &amp; time</th><th>Type</th><th>Level</th><th>Rain (mm/hr)</th><th>Details</th><th></th></tr></thead><tbody>
    ${rows.length ? rows.map(h => `<tr><td>${esc(fmt(h.at))}</td><td>${esc(h.type)}</td><td><span class="pill ${esc(h.level)}">${esc(h.level)}</span></td><td>${esc(h.rain)}</td><td>${esc(h.note)}</td>
        <td><button class="x" data-act="hist-delete" data-id="${h.id}" title="Delete this record" aria-label="Delete this record">✕</button></td></tr>`).join('')
      : '<tr><td colspan="6" class="mu">No records yet. Alerts and announcements will be listed here.</td></tr>'}</tbody></table></div>`;
};
ACTIONS['hist-filter'] = (d, el) => { histFilter = el.value; render(); };
ACTIONS['hist-delete'] = d => { Hist.remove(d.id); render(); toast('Record deleted.'); };
ACTIONS['hist-clear'] = () => confirmBox('Clear the history?', 'All history records will be removed.', () => { Hist.clear(); render(); toast('History cleared.'); }, 'Clear history');

// ---------- My Profile (read, update, delete my account) ----------
VIEWS.profile = () => {
  const u = me();
  return `${pageHead('👤', 'My Profile', 'Check and update your information. Only you and the School Administrator can see it.')}
    <div class="card section"><p>Verification status: ${statusPill(u.status)}${u.status === 'pending' ? ' <span class="mu">The administrator has not verified your account yet.</span>' : ''}</p>
      ${userForm('p', u, { roleLocked: true, levelLocked: isAdmin(), emailLocked: true, idLocked: true, allowAll: isAdmin(), pwLabel: 'New password (leave empty to keep your current one)' })}
      <div class="err" id="perr" role="alert"></div>
      <div class="row"><button data-act="profile-save">💾 Save changes</button><button class="sec danger-t" data-act="profile-delete">🗑️ Delete my account</button></div></div>`;
};
ACTIONS['profile-save'] = () => {
  const u = me(), f = readUserForm('p');
  const patch = { ...f, role: u.role, level: u.role === ADMIN ? 'All' : f.level, idno: u.idno };
  delete patch.email; delete patch.status; if (!patch.pw) delete patch.pw;
  const r = Users.update(S.user, patch, u.name), el = $('perr');
  if (!r.ok) { if (el) el.textContent = r.error; return; }
  if (el) el.textContent = ''; sideHtml(); toast('Profile saved.');
};
ACTIONS['profile-delete'] = () => confirmBox('Delete your account?', 'Your account, your reactions and your comments will be removed. This cannot be undone.', () => {
  const r = Users.remove(S.user);
  if (!r.ok) { toast(r.error, 'err'); return; }
  logout(); toast('Your account was deleted.');
}, 'Delete my account');


/* ==========================================================================
   ADMIN PAGES (School Administrator only), each with full CRUD
     Announcements - create, read, update, activate/lift, delete
     Flood Reports - create, read, update, resolve, delete
     Users         - create, read, update (including password reset), verify, delete
   ========================================================================== */

// ======================= ANNOUNCEMENTS =======================
function announcementForm(a = {}) {
  return `<div class="f"><label for="an_title">Announcement title</label><input id="an_title" value="${esc(a.title || '')}" placeholder="e.g. Class suspension due to heavy rainfall"></div>
    <div class="f"><label>Affected levels</label><div class="checks">${levelChecks(a.levels || [])}</div></div>
    <div class="f"><label for="an_details">Affected sections / details (optional)</label><input id="an_details" value="${esc(a.details || '')}" placeholder="e.g. All sections, including evening classes"></div>
    <div class="f"><label for="an_reason">Reason for the suspension</label><textarea id="an_reason" rows="3" placeholder="Rainfall level and hazards">${esc(a.reason || '')}</textarea></div>`;
}
const annData = () => ({ title: val('an_title'), reason: val('an_reason'), details: val('an_details'), levels: readLevels() });

VIEWS.announcements = () => {
  const list = Anns.all();
  return `${pageHead('📢', 'Announcements', 'Create, edit, activate or delete official suspension notices. Everyone reads them on their Home page.', '<button data-act="ann-new">➕ New announcement</button>')}
    ${list.length ? list.map(a => `<div class="card item-card"><div class="post-head"><div><b>${esc(a.title)}</b> ${a.active ? '<span class="pill red">ACTIVE</span>' : '<span class="pill off">LIFTED</span>'}</div>
        <span class="post-tools"><button class="sec sm" data-act="ann-edit" data-id="${a.id}">✏️ Edit</button>
        <button class="sec sm" data-act="ann-toggle" data-id="${a.id}" data-on="${a.active ? '0' : '1'}">${a.active ? '⏹ Lift suspension' : '▶ Make active'}</button>
        <button class="sec sm danger-t" data-act="ann-delete" data-id="${a.id}">🗑️ Delete</button></span></div>
        <div>Affected: ${esc(a.scope)}</div><div>Reason: ${esc(a.reason)}</div>
        <div class="mu">${esc(fmt(a.at) || a.time || '')} · ${esc(a.by)} · ${Object.keys(a.reacts || {}).length} reaction(s) · ${(a.comments || []).length} comment(s)</div></div>`).join('')
      : emptyState('📭', 'No announcements yet', 'Press "New announcement" to post the first official notice.')}`;
};

ACTIONS['ann-new'] = () => {   // CREATE
  const lv = S.w.level, suggestion = lv === 'green' ? {} : { title: `Class suspension due to ${lv === 'red' ? 'critical' : 'heavy'} rainfall`, reason: `${LBL[lv]} - rainfall at ${S.w.rain.toFixed(1)} mm/hr` };
  openModal('New announcement', announcementForm(suggestion), () => {
    const u = me(), r = Anns.create(annData(), `${u.name}, ${u.role}`); if (!r.ok) return r.error;
    notify('suspension', `OFFICIAL: ${r.item.title}. Affected: ${r.item.scope}. Reason: ${r.item.reason}`, '');
    record('announcement', S.w.level, `${r.item.title} (${u.role})`);
    speak(`Official suspension announcement: ${r.item.title}. Affected: ${r.item.scope}.`);
    render(); toast('Announcement posted.'); return '';
  }, 'Post announcement');
};
ACTIONS['ann-edit'] = d => {   // UPDATE
  const a = Anns.get(d.id); if (!a) return;
  openModal('Edit announcement', announcementForm(a), () => {
    const r = Anns.update(d.id, annData()); if (!r.ok) return r.error;
    render(); toast('Announcement updated.'); return '';
  });
};
ACTIONS['ann-toggle'] = d => {   // UPDATE the status: lift or make active again
  const on = d.on === '1', r = Anns.setActive(d.id, on); if (!r.ok) { toast(r.error, 'err'); return; }
  notify('suspension', on ? `OFFICIAL: ${r.item.title} is active again.` : 'OFFICIAL: Suspension has been lifted. Classes resume as scheduled.', '');
  record('announcement', S.w.level, on ? `${r.item.title} (activated)` : 'Suspension lifted');
  render(); toast(on ? 'Announcement is active.' : 'Suspension lifted.');
};
ACTIONS['ann-delete'] = d => confirmBox('Delete this announcement?', 'The announcement, its reactions and its comments will be removed.', () => {   // DELETE
  const r = Anns.remove(d.id); if (r.ok) { render(); toast('Announcement deleted.'); } else toast(r.error, 'err');
});

// ======================= FLOOD REPORTS =======================
function reportForm(r = {}) {
  return `${pick('rp_b', 'Barangay', BARANGAYS, r.barangay)}${pick('rp_d', 'Flood depth seen', DEPTHS.map(([l, cm]) => [cm, l]), r.depth ?? 0)}
    <div class="f"><label for="rp_n">Note (optional)</label><input id="rp_n" value="${esc(r.note || '')}" maxlength="200" placeholder="e.g. Road near the river is flooded"></div>`;
}
const reportData = () => ({ barangay: val('rp_b'), depth: val('rp_d'), note: val('rp_n') });

VIEWS.reports = () => {
  const list = Reports.all();
  return `${pageHead('📝', 'Flood Reports', 'Record the flood depth barangay officials actually see. An active report raises that barangay\'s flood level when it is higher than the estimate.', '<button data-act="rp-new">➕ New report</button>')}
    <div class="table card"><table><thead><tr><th>Date &amp; time</th><th>Barangay</th><th>Depth</th><th>Note</th><th>Status</th><th>By</th><th></th></tr></thead><tbody>
    ${list.length ? list.map(r => `<tr><td>${esc(fmt(r.at))}</td><td>${esc(r.barangay)}</td><td>${esc(depthLabel(r.depth))}</td><td>${esc(r.note || '-')}</td>
        <td>${r.status === 'active' ? '<span class="pill orange">Active</span>' : '<span class="pill off">Resolved</span>'}</td><td>${esc(r.by)}</td>
        <td class="nowrap"><button class="sec sm" data-act="rp-edit" data-id="${r.id}">✏️</button> <button class="sec sm" data-act="rp-status" data-id="${r.id}" data-s="${r.status === 'active' ? 'resolved' : 'active'}">${r.status === 'active' ? '✔ Resolve' : '↺ Reopen'}</button> <button class="sec sm danger-t" data-act="rp-delete" data-id="${r.id}">🗑️</button></td></tr>`).join('')
      : '<tr><td colspan="7" class="mu">No flood reports yet. Press "New report" to add one.</td></tr>'}</tbody></table></div>`;
};
ACTIONS['rp-new'] = () => openModal('New flood report', reportForm({ barangay: BARANGAYS[0] }), () => {   // CREATE
  const r = Reports.create(reportData(), me().name); if (!r.ok) return r.error;
  evalFlood(); render(); toast('Flood report saved.'); return '';
}, 'Save report');
ACTIONS['rp-edit'] = d => {   // UPDATE
  const r0 = Reports.get(d.id); if (!r0) return;
  openModal('Edit flood report', reportForm(r0), () => {
    const r = Reports.update(d.id, reportData()); if (!r.ok) return r.error;
    evalFlood(); render(); toast('Flood report updated.'); return '';
  });
};
ACTIONS['rp-status'] = d => { const r = Reports.setStatus(d.id, d.s); if (r.ok) { evalFlood(); render(); toast(d.s === 'resolved' ? 'Report marked as resolved.' : 'Report reopened.'); } else toast(r.error, 'err'); };
ACTIONS['rp-delete'] = d => confirmBox('Delete this flood report?', 'This cannot be undone.', () => {   // DELETE
  const r = Reports.remove(d.id); if (r.ok) { evalFlood(); render(); toast('Flood report deleted.'); } else toast(r.error, 'err');
});

// ======================= USERS =======================
let viewUser = null;
function infoGrid(u, email) {
  const rows = [['Full name', u.name], ['Age', u.age], ['Sex', u.sex], ['Contact number', u.contact], ['Email', email], ['Barangay', u.barangay], ['Address', u.address],
    ['Role', u.role], ['Education level', u.level === 'All' ? 'All levels' : u.level], ['Section / grade', u.section], ['School / organization', u.org], ['ID number', u.idno],
    ['Emergency contact', [u.emName, u.emContact].filter(Boolean).join(' · ')], ['Registered', fmt(u.registeredAt)], ['Status', u.status + (u.verifiedBy ? ' (by ' + u.verifiedBy + ')' : '')]];
  return `<div class="kv">${rows.map(([k, v]) => `<div><span class="mu">${k}</span><br><b>${esc(v || '-')}</b></div>`).join('')}</div>`;
}
function userButtons(email, u) {
  return (u.status !== 'verified' ? `<button class="green sm" data-act="user-verify" data-email="${esc(email)}" data-s="verified">✔ Approve</button>` : '')
    + (u.status !== 'rejected' ? `<button class="red sm" data-act="user-verify" data-email="${esc(email)}" data-s="rejected">${u.status === 'verified' ? 'Revoke access' : '✖ Reject'}</button>` : '');
}

VIEWS.users = () => {
  const list = Users.list(), act = ld('act', {}), stats = ld('stats', {}), logins = ld('logins', []);
  const online = e => Date.now() - (act[e] || 0) < 20000, pending = list.filter(u => u.status === 'pending'), today = new Date().toDateString();
  const detail = viewUser && Users.get(viewUser) ? `<div class="card section" style="border-color:var(--acc)"><h3>Personal information: ${esc(Users.get(viewUser).name)}</h3>${infoGrid(Users.get(viewUser), viewUser)}
      <div class="row">${userButtons(viewUser, Users.get(viewUser))}<button class="sec sm" data-act="user-close">Close</button></div></div>` : '';
  return `${pageHead('🛡️', 'Users', 'Add, view, edit, verify or delete accounts. Personal information is private to you and each account owner.', '<button data-act="user-new">➕ Add user</button>')}
    <div class="grid"><div class="card"><h3>Registered users</h3><div class="big">${list.length}</div></div><div class="card"><h3>Waiting for verification</h3><div class="big">${pending.length}</div></div>
      <div class="card"><h3>Online now</h3><div class="big">${list.filter(u => online(u.email)).length}</div></div>
      <div class="card"><h3>Logins today</h3><div class="big">${logins.filter(l => l.ev === 'login' && new Date(l.t).toDateString() === today).length}</div></div></div>
    <h3 class="sec-h">⏳ Verification requests (${pending.length})</h3>
    ${pending.length ? pending.map(u => `<div class="card item-card">${infoGrid(u, u.email)}<div class="row">${userButtons(u.email, u)}</div></div>`).join('') : '<p class="mu">No accounts are waiting for verification.</p>'}
    ${detail}
    <h3 class="sec-h">All accounts</h3>
    <div class="table card"><table><thead><tr><th>Name</th><th>Role</th><th>Email</th><th>Barangay</th><th>Status</th><th>Last login</th><th>Logins</th><th></th></tr></thead><tbody>
    ${list.map(u => { const s = stats[u.email]; return `<tr><td>${esc(u.name)}</td><td>${esc(u.role)}</td><td>${esc(u.email)}</td><td>${esc(u.barangay || '-')}</td>
        <td>${statusPill(u.status)} ${online(u.email) ? '<span class="pill green">Online</span>' : ''}</td><td>${s ? esc(fmt(s.last)) : 'Never'}</td><td>${s ? s.count : 0}</td>
        <td class="nowrap"><button class="sec sm" data-act="user-view" data-email="${esc(u.email)}">View</button> <button class="sec sm" data-act="user-edit" data-email="${esc(u.email)}">✏️ Edit</button> <button class="sec sm danger-t" data-act="user-delete" data-email="${esc(u.email)}">🗑️</button></td></tr>`; }).join('')}</tbody></table></div>
    <h3 class="sec-h">Login activity (latest 50)</h3>
    <div class="table card"><table><thead><tr><th>Date &amp; time</th><th>Name</th><th>Role</th><th>Email</th><th>Event</th></tr></thead><tbody>
    ${logins.length ? logins.slice(0, 50).map(l => `<tr><td>${esc(fmt(l.t))}</td><td>${esc(l.name)}</td><td>${esc(l.role)}</td><td>${esc(l.email)}</td><td>${l.ev === 'login' ? '<span class="pill green">Logged in</span>' : '<span class="pill off">Logged out</span>'}</td></tr>`).join('')
      : '<tr><td colspan="5" class="mu">No logins recorded yet.</td></tr>'}</tbody></table></div>`;
};

ACTIONS['user-view'] = d => { viewUser = d.email; render(); };
ACTIONS['user-close'] = () => { viewUser = null; render(); };
ACTIONS['user-verify'] = d => {   // UPDATE the verification status
  const r = Users.update(d.email, { status: d.s }, me().name);
  if (r.ok) { render(); toast(d.s === 'verified' ? 'Account approved.' : d.s === 'rejected' ? 'Account rejected.' : 'Status updated.'); } else toast(r.error, 'err');
};
ACTIONS['user-new'] = () => openModal('Add a user', userForm('u', { role: 'Student', status: 'verified' }, { roles: ALL_ROLES, allowAll: true, status: true }), () => {   // CREATE
  const f = readUserForm('u'), r = Users.create({ ...f, status: f.status || 'verified' }); if (!r.ok) return r.error;
  render(); toast('User added.'); return '';
}, 'Add user');
ACTIONS['user-edit'] = d => {   // UPDATE (including a password reset)
  const u = Users.get(d.email); if (!u) return;
  openModal('Edit user', userForm('u', { ...u, email: d.email }, { roles: ALL_ROLES, allowAll: true, status: true, emailLocked: true, pwLabel: 'New password (leave empty to keep the old one)' }), () => {
    const f = readUserForm('u'); delete f.email; if (!f.pw) delete f.pw;
    const r = Users.update(d.email, f, me().name); if (!r.ok) return r.error;
    render(); toast('User updated.'); return '';
  });
};
ACTIONS['user-delete'] = d => {   // DELETE
  if (d.email === S.user) { toast('Use "My Profile" to delete your own account.', 'err'); return; }
  confirmBox('Delete this user?', 'The account, its reactions and its comments will be removed. This cannot be undone.', () => {
    const r = Users.remove(d.email); if (r.ok) { if (viewUser === d.email) viewUser = null; render(); toast('User deleted.'); } else toast(r.error, 'err');
  });
};

// ======================= SAFETY =======================
// Every action above is for the School Administrator only. This is enforced here in the code,
// not just by hiding the buttons, so nobody else can trigger them.
['ann-new', 'ann-edit', 'ann-toggle', 'ann-delete', 'rp-new', 'rp-edit', 'rp-status', 'rp-delete',
 'user-view', 'user-close', 'user-verify', 'user-new', 'user-edit', 'user-delete'].forEach(name => {
  const action = ACTIONS[name];
  ACTIONS[name] = (d, el, e) => {
    if (!isAdmin()) { toast('Only the School Administrator can do this.', 'err'); return; }
    action(d, el, e);
  };
});


/* ==========================================================================
   STARTUP - connect clicks, typing and timers, then draw the first screen
   ========================================================================== */

// One click handler for the whole app: any element with data-act="name" runs ACTIONS[name].
function onClick(e) {
  const el = e.target.closest && e.target.closest('[data-act]'); if (!el) return;
  const fn = ACTIONS[el.dataset.act]; if (!fn) return;
  e.preventDefault(); fn(el.dataset, el, e);
}
// Dropdowns and checkboxes with data-chg="name", and Enter in boxes with data-enter="name".
function onChange(e) {
  const el = e.target; if (!el || !el.dataset || !el.dataset.chg) return;
  const fn = ACTIONS[el.dataset.chg]; if (fn) fn(el.dataset, el, e);
}
function onKey(e) {
  const el = e.target; if (e.key !== 'Enter' || !el || !el.dataset || !el.dataset.enter) return;
  const fn = ACTIONS[el.dataset.enter]; if (fn) fn(el.dataset, el, e);
}
['app', 'side', 'modal', 'ov'].forEach(id => { $(id).onclick = onClick; });
['app', 'modal'].forEach(id => { $(id).onchange = onChange; $(id).onkeydown = onKey; });
$('mb').onclick = () => document.body.classList.toggle('menu');
$('scrim').onclick = () => document.body.classList.remove('menu');
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
document.addEventListener('click', () => { if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume(); });

// Timers
setInterval(() => {   // every 3 seconds: stay "online", refresh numbers, keep the Users page fresh
  if (!S.user) return;
  beat(); paint();
  if (route() === 'users' && !typing() && !modalSave) render();
}, 3000);
setInterval(() => { if (S.user) startWeather(); }, 10 * 60 * 1000);   // automatic weather + flood update every 10 minutes

// Go!
beat();
render();
if (S.user) startWeather();
