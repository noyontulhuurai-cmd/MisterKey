{
const PHONE = '99991067', PHONE_TXT = '9999-1067', FB = 'https://facebook.com/amga.zorig';
const IMG = f => `https://cdn.gryphtech.com/userimages/119/Large/L_${f}.jpg`;
const PAGE = 24, CMP_MAX = 4;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat('mn-MN');
const money = v => v >= 1e9 ? (v / 1e9).toLocaleString('mn-MN', { maximumFractionDigits: 2 }) + ' тэрбум ₮'
  : v >= 1e6 ? (v / 1e6).toLocaleString('mn-MN', { maximumFractionDigits: 1 }) + ' сая ₮' : nf.format(Math.round(v)) + ' ₮';
const ymd = ts => { if (!ts) return ''; const d = new Date(ts * 1000); return `${String(d.getFullYear()).slice(2)}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; };
const toast = m => { const t = $('#toast'); const dOpen = [...document.querySelectorAll('dialog')].find(x => x.open); (dOpen || document.body).appendChild(t); t.textContent = m; t.classList.add('on'); clearTimeout(t.h); t.h = setTimeout(() => t.classList.remove('on'), 1800); };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } };
const median = a => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const norm = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
function hashB(s, n) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % n; }

// Ангилал: remax-ийн төрлийн нэрээс
const CATS = [['apt', 'Орон сууц', /орон сууц|апартмент|студи|пентхаус|дуплекс|condo|apartment/i],
  ['house', 'Хаус', /хаус|амины|вилла|таун|house|villa/i],
  ['yard', 'Хашаа байшин', /хашаа|байшин|гэр/i],
  ['retail', 'Үйлчилгээний талбай', /үйлчилгээ|жижиглэн|худалдаа|ресторан|retail|shop/i],
  ['office', 'Оффис', /оффис|office/i],
  ['land', 'Газар', /газар|land|plot/i],
  ['park', 'Зогсоол', /зогсоол|гараж|parking|garage/i],
  ['object', 'Объект', /объект|барилга|үйлдвэр|зочид|буудал|hotel|factory|building/i],
  ['store', 'Агуулах', /агуулах|warehouse/i]];
const catOf = name => /барилга/i.test(name) ? 'object' : (CATS.find(c => c[2].test(name)) || ['other'])[0];
const CITY_ABBR = { 'худ': 'Хан-Уул', 'бзд': 'Баянзүрх', 'сбд': 'Сүхбаатар', 'чд': 'Чингэлтэй', 'бгд': 'Баянгол', 'схд': 'Сонгинохайрхан', 'нд': 'Налайх' };

let REQ_T = '';
let ALL = [], VIEW = [], shown = 0, META = {};
const favs = new Set(store.get('mk_favs', [])), hidden = new Set(store.get('mk_hid', [])), cmp = new Set(store.get('mk_cmp', [])), col = new Set(store.get('mk_col', []));
const COL_MAX = 100;
// Харилцагчид илгээсэн холбоос: ?s=КОД,КОД&t=гарчиг
const QP = new URLSearchParams(location.search);
const IS_REPORT = !!QP.get('r');
const SHARE = (QP.get('s') || QP.get('r') || '').split(',').map(x => x.trim().toUpperCase()).filter(x => /^[A-Z0-9]{7}$/.test(x)).slice(0, COL_MAX);
const SHARE_T = (QP.get('t') || '').slice(0, 60);
if (SHARE.length) document.body.classList.add('shared');
if (IS_REPORT && SHARE.length) document.body.classList.add('report');
let AGENTS = null;
const loadAgents = async () => { if (AGENTS) return AGENTS; try { AGENTS = await (await fetch('data/agents.json')).json(); } catch { AGENTS = {}; } return AGENTS; };
const S0 = () => ({ q: '', deal: '', cats: [], floors: [], cities: [], rooms: [], date: '', since: '', pmin: '', pmax: '', amin: '', amax: '', sort: 'new', mine: false, fav: false, hid: false, map: false, ex: '', st: '', drop: '', zones: [], loc: [] });
let S = Object.assign(S0(), store.get('mk_s3', {}), { map: false });
const detailCache = {};
const byId = new Map();

async function load(force) {
  if (!force) $('#grid').innerHTML = Array.from({ length: 8 }, () => '<div class="skel"></div>').join('');
  try {
    const r = await fetch('data/listings.json' + (force ? '?t=' + Date.now() : ''), { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    META = await r.json();
  } catch (e) {
    $('#grid').innerHTML = '<div class="empty">Зар ачаалж чадсангүй. Хуудсаа дахин ачаална уу, эсвэл 9999-1067 руу залгаарай.</div>';
    $('#upd').textContent = ''; return;
  }
  const C = Object.fromEntries(META.cols.map((c, i) => [c, i]));
  const now = Date.now() / 1000;
  byId.clear();
  ALL = META.rows.map(r => {
    const o = {}; for (const k in C) o[k] = r[C[k]];
    o.tname = META.types[o.type] || '';
    o.cat = catOf(o.tname);
    o.ub = o.prov === 'Улаанбаатар';
    o.ppm = !o.rent && o.area > 10 && o.price > 0 && o.cat === 'apt' ? o.price / o.area : 0;
    o.gone = o.gone || 0; o.act = !o.gone && ![167, 168, 169].includes(o.st);
    o.stTxt = o.gone ? 'Жагсаалтаас хасагдсан' : ({ 167: 'Түрээслэгдсэн', 168: 'Тохиролцоо хийгдсэн', 169: 'Зарагдсан' })[o.st] || '';
    o.drop = !!o.pd && o.act; o.fs = o.fs || o.listed || 0;
    o.days = o.listed ? Math.max(0, Math.floor((now - o.listed) / 86400)) : 9999;
    o.fl = o.floor == null ? null : (o.floors && o.floor >= o.floors && o.floors >= 5 && o.cat === 'apt') ? 'ph' : o.floor >= 10 ? '10' : o.floor < 1 ? 'b' : String(o.floor);
    o.rm = o.rooms ? (o.rooms >= 5 ? '5' : String(o.rooms)) : null;
    o.s = norm([o.title, o.complex, o.city, o.zone, o.prov, o.tname, o.id, o.mls || '', o.rooms ? o.rooms + ' өрөө' : ''].join(' '));
    byId.set(o.id, o);
    return o;
  });
  computeHot();
  buildChips();
  const d = new Date(META.updated);
  const t = `Шинэчилсэн ${d.toLocaleDateString('mn-MN')} ${d.toLocaleTimeString('mn-MN', { hour: '2-digit', minute: '2-digit' })} · өдөрт 4 удаа`;
  $('#upd').textContent = t; $('#fUpd').textContent = t;
  const NA = ALL.filter(o => o.act).length; META.nAct = NA;
  $('#nAll').textContent = nf.format(NA);
  $('#nNew').textContent = nf.format(ALL.filter(o => o.act && o.days <= 7).length);
  { const now = Date.now() / 1000, nN = ALL.filter(o => o.act && now - o.fs < 86400).length, nG = ALL.filter(o => o.gone && now - o.gone < 86400).length; $('#dayChip').innerHTML = `<b class="up">+${nN}</b> / <b class="dn">−${nG}</b>`; $('#dayChip').title = `Сүүлийн 24 цагт: ${nN} шинэ зар нэмэгдсэн, ${nG} зар жагсаалтаас хасагдсан`; }
  $('#nToday').textContent = nf.format(ALL.filter(o => o.act && o.days < 1).length);
  if (SHARE.length) {
    const L = SHARE.map(id => byId.get(id)).filter(Boolean);
    $('#shead').hidden = false; $('#sFoot').hidden = false; document.querySelector('.logo').removeAttribute('href');
    $('#sTitle').textContent = SHARE_T || (IS_REPORT ? 'Үнийн судалгаа' : 'Танд зориулсан сонголт');
    if (IS_REPORT) { document.querySelector('#shead .eyebrow').hidden = true; renderReport(L); }
    $('#sSub').textContent = L.length ? `${L.length} зар · Үзлэг, нэмэлт мэдээлэл авахаар надад хандаарай.` : 'Энэ холбоосны зарууд олдсонгүй. Шинэ сонголт авахаар залгаарай.';
    document.title = (SHARE_T || (IS_REPORT ? 'Үнийн судалгаа' : 'Танд зориулсан сонголт')) + ' — Mister Key';
    const l = $('#landing'); if (l) l.remove();
  }
  syncUI(); apply();
  if (!force) openFromHash();
}

function computeHot() {
  const g = {}; const add = (k, v) => (g[k] = g[k] || []).push(v);
  for (const o of ALL) if (o.ppm && o.act) { if (o.complex) add('c|' + norm(o.complex), o.ppm); add('z|' + o.city + o.zone, o.ppm); add('d|' + o.city, o.ppm); }
  const med = {}; for (const k in g) med[k] = { m: median(g[k]), n: g[k].length };
  for (const o of ALL) {
    if (!o.ppm || !o.act) continue;
    const c = o.complex && med['c|' + norm(o.complex)], z = med['z|' + o.city + o.zone], d = med['d|' + o.city];
    const m = (c && c.n >= 4 && c) || (z && z.n >= 6 && z) || (d && d.n >= 6 && d);
    if (m) { o.off = Math.round((1 - o.ppm / m.m) * 100); o.hot = o.off >= 15 && o.off < 60; o.avg = m.m; }
  }
}

// ---- Шүүлтүүрийн chip-үүд ----
const chipHTML = (key, items, multi) => items.map(([v, label, n]) => `<button class="chip" type="button" data-k="${key}" data-v="${esc(v)}" ${multi ? 'data-m="1"' : ''} aria-pressed="false">${esc(label)}${n != null ? ` <small>(${nf.format(n)})</small>` : ''}</button>`).join('');
function buildChips() {
  const cnt = f => { const m = {}; for (const o of ALL) { const k = f(o); if (k != null) m[k] = (m[k] || 0) + 1; } return m; };
  $('#cDeal').innerHTML = chipHTML('deal', [['', 'Бүгд'], ['0', 'Худалдах'], ['1', 'Түрээслэх']]);
  const cc = cnt(o => o.cat);
  $('#cCat').innerHTML = chipHTML('cats', [['', 'Бүгд'], ...CATS.filter(c => cc[c[0]]).map(c => [c[0], c[1]]), ...(cc.other ? [['other', 'Бусад']] : [])], true);
  const fc = cnt(o => o.fl);
  const fl = [['b', 'B1'], ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => [String(n), String(n)]), ['10', '10+'], ['ph', 'Пентхаус']].filter(([v]) => fc[v]);
  $('#cFloor').innerHTML = chipHTML('floors', [['', 'Бүгд'], ...fl.map(([v, l]) => [v, l, fc[v]])], true);
  const dc = cnt(o => o.ub ? o.city : '__rural');
  const ds = Object.entries(dc).filter(([k]) => k !== '__rural' && k).sort((a, b) => b[1] - a[1]);
  $('#cCity').innerHTML = chipHTML('cities', [['', 'Бүгд'], ...ds.map(([k]) => [k, k]), ...(dc.__rural ? [['__rural', 'Орон нутаг']] : [])], true);
  $('#cDate').innerHTML = chipHTML('date', [['', 'Бүгд'], ['7', '7 хоног'], ['30', '1 сар'], ['90', '3 сар'], ['since', 'Огнооноос хойш']]);
  const rc = cnt(o => o.rm);
  $('#cRooms').innerHTML = chipHTML('rooms', [['', 'Бүгд'], ...['1', '2', '3', '4', '5'].filter(v => rc[v]).map(v => [v, v === '5' ? '5+' : v, rc[v]])], true);
  const sc = cnt(o => o.act ? '1' : '0');
  $('#cSt').innerHTML = chipHTML('st', [['', 'Бүгд'], ['1', 'Идэвхтэй', sc['1'] || 0], ['0', 'Идэвхгүй', sc['0'] || 0]]);
  $('#cDrop').innerHTML = chipHTML('drop', [['', 'Бүгд'], ['1', '↓ Үнэ буурсан', ALL.filter(o => o.drop).length]]);
  const ec = cnt(o => o.act ? (o.ex ? '1' : '0') : null);
  $('#cEx').innerHTML = chipHTML('ex', [['', 'Бүгд'], ['1', 'Онцгой гэрээ', ec['1'] || 0], ['0', 'Энгийн гэрээ', ec['0'] || 0]]);
}

// Сонгосон дүүргийн хороонууд
function zoneChips() {
  const cities = S.cities.filter(c => c !== '__rural');
  $('#zBox').hidden = !cities.length;
  if (!cities.length) { if (S.zones.length) S.zones = []; return; }
  const m = {};
  for (const o of ALL) if (o.ub && o.zone && cities.includes(o.city)) { const k = o.city + '|' + o.zone; m[k] = (m[k] || 0) + 1; }
  S.zones = S.zones.filter(z => m[z]);
  const num = z => parseInt(z.split('|')[1]) || 999;
  const items = Object.entries(m).sort((a, b) => a[0].split('|')[0].localeCompare(b[0].split('|')[0]) || num(a[0]) - num(b[0]))
    .map(([k, n]) => [k, (cities.length > 1 ? k.split('|')[0] + ' · ' : '') + k.split('|')[1], n]);
  $('#cZone').innerHTML = chipHTML('zones', [['', 'Бүгд'], ...items], true);
}
function syncUI() {
  zoneChips();
  document.querySelectorAll('#fcard .chip[data-k]').forEach(b => {
    const k = b.dataset.k, v = b.dataset.v, val = S[k];
    b.setAttribute('aria-pressed', Array.isArray(val) ? (v === '' ? !val.length : val.includes(v)) : String(val) === v);
  });
  $('#q').value = S.q; $('#fSort').value = S.sort;
  [['pMin', 'pmin'], ['pMax', 'pmax'], ['aMin', 'amin'], ['aMax', 'amax'], ['fSince', 'since']].forEach(([id, k]) => $('#' + id).value = S[k]);
  $('#fSince').hidden = S.date !== 'since';
  $('#bMine').setAttribute('aria-pressed', S.mine); $('#bFav').setAttribute('aria-pressed', S.fav); $('#bHid').setAttribute('aria-pressed', S.hid); $('#bMap').setAttribute('aria-pressed', S.map);
  $('#nFav').textContent = favs.size; $('#nHid').textContent = hidden.size;
  cmpBar(); colBar();
  if (S.drop || S.st || S.ex || S.zones.length || S.cities.length || S.floors.length || S.rooms.length || S.date || S.amin || S.amax) showMore(true);
}

function apply() {
  const q = norm(S.q), toks = q ? q.split(' ') : [];
  const pmin = (+S.pmin || 0) * 1e6, pmax = (+S.pmax || 0) * 1e6 || Infinity, amin = +S.amin || 0, amax = +S.amax || Infinity;
  const since = S.date === 'since' && S.since ? new Date(S.since).getTime() / 1000 : 0;
  const maxDays = ['7', '30', '90'].includes(S.date) ? +S.date : Infinity;
  const cats = new Set(S.cats), floors = new Set(S.floors), cities = new Set(S.cities), rooms = new Set(S.rooms), zones = new Set(S.zones);
  if (SHARE.length) { VIEW = SHARE.map(id => byId.get(id)).filter(Boolean); shown = 0; $('#grid').innerHTML = ''; more(); $('#count').textContent = ''; if (IS_REPORT) $('#lTitle').textContent = 'Зарууд'; return; }
  VIEW = ALL.filter(o => (S.hid ? hidden.has(o.id) : !hidden.has(o.id))
    && (S.deal === '' || o.rent === +S.deal) && (!cats.size || cats.has(o.cat)) && (!floors.size || floors.has(o.fl))
    && (!cities.size || cities.has(o.ub ? o.city : '__rural')) && (!zones.size || zones.has(o.city + '|' + o.zone)) && (!rooms.size || rooms.has(o.rm)) && (S.st === '' || (S.st === '1') === o.act) && (!S.drop || o.drop) && (S.ex === '' || (S.ex === '1') === !!o.ex)
    && o.days <= maxDays && (!since || o.listed >= since)
    && o.price >= pmin && o.price <= pmax && (!S.amin && !S.amax || (o.area >= amin && o.area <= amax))
    && (!S.mine || o.mine) && (!S.fav || favs.has(o.id))
    && toks.every(w => o.s.includes(w)) && (!S.loc?.length || S.loc.some(w => (o.sk ??= skel(o.s)).includes(w))));
  const cmpf = { new: (a, b) => b.act - a.act || b.mine - a.mine || b.listed - a.listed, pa: (a, b) => a.price - b.price, pd: (a, b) => b.price - a.price,
    ma: (a, b) => (a.ppm || 9e15) - (b.ppm || 9e15), ar: (a, b) => (b.area || 0) - (a.area || 0) }[S.sort] || ((a, b) => b.listed - a.listed);
  VIEW.sort(cmpf);
  shown = 0; $('#grid').innerHTML = ''; more();
  $('#lTitle').textContent = S.hid ? 'Хассан зарууд' : S.fav ? 'Хадгалсан зарууд' : S.mine ? 'Миний зарууд' : REQ_T || 'Листингүүд';
  $('#count').textContent = `${nf.format(VIEW.length)} үр дүн · ${nf.format(META.nAct ?? ALL.length)} идэвхтэй`;
  priceStats();
  if (S.map) drawMap();
  store.set('mk_s3', S);
}

const WM = '<div class="wm" aria-hidden="true"><b>MISTER KEY</b><span>99991067</span></div>';
const ttl = o => {
  const where = o.complex || [o.city, o.zone].filter(Boolean).join(', ');
  const what = [o.area ? `${o.area} м²` : '', o.rooms ? `${o.rooms} өрөө` : '', (o.tname || '').toLowerCase()].filter(Boolean).join(' ');
  return (where ? where + ' — ' : '') + what + (o.rent ? ' түрээс' : '');
};
const addrOf = o => [o.complex, o.zone, o.city ? o.city + (o.ub ? ' дүүрэг' : '') : '', o.ub ? '' : o.prov].filter(Boolean).join(', ');
const fl = o => o.floor ? (o.floors && o.floor !== o.floors ? `${o.floor}/${o.floors} давхарт` : `${o.floor} давхарт`) : '';
// Сонгосон дүүрэг/хорооны м²-ийн үнэ: доод (10%), дунд (медиан), дээд (90%)
// ---- Үнийн судалгаа (харилцагчид илгээх тайлан) ----
function renderReport(all) {
  const box = $('#report'); if (!all.length) return;
  all = all.slice().sort((a, b) => (a.price || 9e15) - (b.price || 9e15));
  const sale = all.filter(o => !o.rent), rentL = all.filter(o => o.rent);
  const isRent = rentL.length > sale.length, L = isRent ? rentL : sale;
  const qt = (arr, p) => { if (!arr.length) return 0; const v = arr.slice().sort((a, b) => a - b), i = (v.length - 1) * p, lo = Math.floor(i); return v[lo] + (v[Math.ceil(i)] - v[lo]) * (i - lo); };
  const fm = v => isRent ? money(v) : money(v);
  const fpp = v => isRent ? nf.format(Math.round(v / 1000) * 1000) + ' ₮' : (v / 1e6).toLocaleString('mn-MN', { maximumFractionDigits: 2 }) + ' сая ₮';
  const A = L.filter(o => o.area > 0 && o.price > 0), pp = A.map(o => o.price / o.area), prices = L.filter(o => o.price > 0).map(o => o.price);
  const mid = qt(pp, .5), lo = Math.min(...pp), hi = Math.max(...pp), mx = hi || 1;
  const areas = A.map(o => o.area);
  const label = o => esc(o.complex || [o.city, o.zone].filter(Boolean).join(', ') || o.tname);
  const idx = new Map(all.map((o, i) => [o.id, i + 1]));
  const sorted = A.slice().sort((a, b) => a.price / a.area - b.price / b.area);
  const d = new Date(META.updated);
  box.innerHTML = `
  <div class="rbox">
    <h3>Дүгнэлт</h3>
    <div class="rsum">
      <div><span>Харьцуулсан зар</span><b>${L.length}</b><small>${isRent ? 'түрээсийн' : 'худалдаалж буй'} зар</small></div>
      <div class="k"><span>м²-ийн дундаж үнэ${isRent ? ' (сард)' : ''}</span><b>${pp.length ? fpp(mid) : '—'}</b><small>${pp.length ? `хамгийн хямд ${fpp(lo)} · хамгийн үнэтэй ${fpp(hi)}` : ''}</small></div>
    </div>
  </div>
  ${A.length >= 2 ? `<div class="rbox">
    <h3>м²-ийн үнийн харьцуулалт${isRent ? ' (сард)' : ''}</h3>
    <div class="rbars"><div class="rbar mh"><span class="l"></span><span class="tr"><span class="mlab" style="left:${(mid / mx * 100).toFixed(1)}%">Дундаж ${fpp(mid)}</span></span><span class="v"></span></div>${sorted.map(o => { const v = o.price / o.area, cls = v <= qt(pp, .25) ? 'lo' : v >= qt(pp, .75) ? 'hi' : ''; return `<div class="rbar ${cls}" data-open="${esc(o.id)}"><span class="l"><b>#${idx.get(o.id)}</b>${label(o)} · ${o.area} м²</span><span class="tr"><span class="fl" style="display:block;width:${(v / mx * 100).toFixed(1)}%"></span><span class="md" style="left:${(mid / mx * 100).toFixed(1)}%"></span></span><span class="v">${fpp(v)}</span></div>`; }).join('')}</div>
    <div class="rleg"><span><i style="background:#3fb27f"></i>Хямд хэсэг</span><span><i style="background:#FFBF00"></i>Дундаж</span><span><i style="background:#d6533f"></i>Үнэтэй хэсэг</span><span><i style="background:#fff;width:2px"></i>Дундаж (медиан) ${fpp(mid)}</span></div>
  </div>` : ''}
  <div class="rbox">
    <h3>Харьцуулсан хүснэгт</h3>
    <div class="scrollx"><table class="rtab"><thead><tr><th>#</th><th></th><th class="t">Байршил</th><th>Талбай</th><th>Өрөө</th><th>Давхар</th><th>Он</th><th>Үнэ</th><th>м² үнэ</th><th>Медианаас</th></tr></thead><tbody>
    ${all.map((o, i) => { const v = o.area > 0 && o.price > 0 && !!o.rent === isRent ? o.price / o.area : 0, dv = v && mid ? Math.round((v / mid - 1) * 100) : null;
      return `<tr data-open="${esc(o.id)}"><td class="n">${i + 1}</td><td>${o.img ? `<img src="${IMG(esc(o.img))}" alt="" loading="lazy">` : ''}</td><td class="t">${label(o)}<br><span class="note">${esc([o.zone, o.city].filter(Boolean).join(', '))}${o.rent ? ' · түрээс' : ''}${o.act ? '' : ' · ' + esc(o.stTxt || 'идэвхгүй')}</span></td><td>${o.area ? o.area + ' м²' : '—'}</td><td>${o.rooms || '—'}</td><td>${o.floor ? o.floor + (o.floors ? '/' + o.floors : '') : '—'}</td><td>${o.year || '—'}</td><td class="n">${o.price ? money(o.price) + (o.rent ? '/сар' : '') : '—'}</td><td>${v ? fpp(v) : '—'}</td><td class="${dv > 0 ? 'up' : dv < 0 ? 'dn' : ''}">${dv == null ? '—' : (dv > 0 ? '+' : '') + dv + '%'}</td></tr>`; }).join('')}
    </tbody></table></div>
    <p class="note">${isRent && sale.length ? 'Худалдааны зарууд м²-ийн тооцоонд ороогүй. ' : !isRent && rentL.length ? 'Түрээсийн зарууд м²-ийн тооцоонд ороогүй. ' : ''}Эх сурвалж: remax.mn-ийн зарууд, ${d.toLocaleDateString('mn-MN')}-ний байдлаар. Зарын үнэ нь санал болгож буй үнэ юм.</p>
    <p class="rwarn"><b>Анхааруулга:</b> Энэ дүн нь давхар, цонхны харах зүг, байрны засал, үлдээх тавилга, засвар зэргээс хамаарч өөр байж болно. Ихэнх тохиолдолд зарын үнээс 5–10%-иар буурч зарагддаг.</p>
    <div class="ract"><button class="btn gold pill" type="button" id="rPrint">PDF болгох / Хэвлэх</button></div>
  </div>`;
  box.hidden = false;
  $('#rPrint').onclick = () => window.print();
  box.addEventListener('click', e => { const r = e.target.closest('[data-open]'); if (r) openListing(r.dataset.open); });
}

function priceStats() {
  const box = $('#pStat');
  if (SHARE.length || (!S.cities.length && !S.zones.length)) { box.hidden = true; return; }
  const rent = S.deal === '1';
  const cats = S.cats.length ? new Set(S.cats) : new Set(['apt']);
  const pool = VIEW.filter(o => o.act && !!o.rent === rent && o.area >= 10 && o.price > 0 && cats.has(o.cat));
  const pp = o => o.price / o.area;
  const qt = (arr, p) => { if (!arr.length) return 0; const v = arr.slice().sort((a, b) => a - b), i = (v.length - 1) * p, lo = Math.floor(i); return v[lo] + (v[Math.ceil(i)] - v[lo]) * (i - lo); };
  const fmt = v => rent ? nf.format(Math.round(v / 1000) * 1000) + ' ₮' : (v / 1e6).toLocaleString('mn-MN', { maximumFractionDigits: 2 }) + ' сая ₮';
  const where = S.zones.length ? S.zones.map(z => z.split('|')[1] + (S.cities.length > 1 ? ' (' + z.split('|')[0] + ')' : '')).join(', ')
    : S.cities.map(c => c === '__rural' ? 'Орон нутаг' : c + ' дүүрэг').join(', ');
  const catTxt = S.cats.length ? CATS.filter(c => cats.has(c[0])).map(c => c[1].toLowerCase()).join(', ') : 'орон сууц';
  $('#psEy').textContent = rent ? 'Түрээсийн м²-ийн үнэ (сард)' : 'Худалдах м²-ийн үнэ';
  $('#psTitle').textContent = where;
  box.hidden = false;
  if (pool.length < 3) {
    ['psLo', 'psMid', 'psHi'].forEach(id => $('#' + id).textContent = '—');
    $('#psN').textContent = ''; $('#psZ').hidden = true; $('#psRange').style.display = 'none';
    $('#psNote').textContent = `Дүн гаргахад хангалттай зар алга (${catTxt}, 3-аас доош). Шүүлтүүрээ сулруулна уу.`; return;
  }
  const v = pool.map(pp), lo = qt(v, .1), mid = qt(v, .5), hi = qt(v, .9);
  $('#psLo').textContent = fmt(lo); $('#psMid').textContent = fmt(mid); $('#psHi').textContent = fmt(hi);
  $('#psN').textContent = `${nf.format(pool.length)} идэвхтэй зараар · ${catTxt}`;
  $('#psRange').style.display = ''; $('#psRange').style.left = Math.max(0, Math.min(100, (mid - lo) / ((hi - lo) || 1) * 100)) + '%';
  $('#psNote').textContent = `${rent ? 'Түрээс' : 'Худалдах'} · ${catTxt} · талбай 10 м²-ээс дээш зарууд. Үнийн шүүлтүүр, өрөө, давхар зэрэг таны сонголт тооцоонд орсон.`;
  // хороо тус бүр (дүүрэг сонгосон, хороо сонгоогүй үед ч, сонгосон үед ч)
  const g = {};
  for (const o of pool) if (o.zone) { const k = o.city + '|' + o.zone; (g[k] = g[k] || []).push(pp(o)); }
  const rows = Object.entries(g).filter(([, a]) => a.length >= 2).map(([k, a]) => ({ k, n: a.length, lo: qt(a, .1), mid: qt(a, .5), hi: qt(a, .9) })).sort((a, b) => b.mid - a.mid);
  $('#psZ').hidden = rows.length < 2;
  $('#psRows').innerHTML = rows.map(r => `<tr data-z="${esc(r.k)}"><td>${esc(r.k.split('|')[1])}${S.cities.length > 1 ? ' · ' + esc(r.k.split('|')[0]) : ''}</td><td>${r.n}</td><td>${fmt(r.lo)}</td><td class="m">${fmt(r.mid)}</td><td>${fmt(r.hi)}</td></tr>`).join('');
}
$('#psRows').addEventListener('click', e => { const tr = e.target.closest('tr[data-z]'); if (!tr) return; S.zones = [tr.dataset.z]; syncUI(); apply(); });

function card(o) {
  const sz = [o.area ? `${o.area} м²` : '', fl(o)].filter(Boolean).join(' · ');
  const isH = hidden.has(o.id);
  return `<article class="card${o.mine ? ' mine' : ''}${isH ? ' hidden-card' : ''}${o.act ? '' : ' gone'}" data-id="${esc(o.id)}" tabindex="0">
  <div class="ph">${o.img ? `<img loading="lazy" decoding="async" src="${IMG(esc(o.img))}" alt="">` : '<div class="none"><svg><use href="#key"/></svg></div>'}
    <div class="badges">${o.act ? '' : `<span class="bd off">${esc(o.stTxt || 'Идэвхгүй')}</span>`}${o.rent ? '<span class="bd rentb">Түрээслэх</span>' : '<span class="bd sale">Худалдах</span>'}${o.rooms ? `<span class="bd rm">${o.rooms} өрөө</span>` : ''}${o.ex ? '<span class="bd exc">Онцгой</span>' : ''}${o.drop ? `<span class="bd drop">↓${o.pd > 0 ? ' ' + Math.round((1 - o.price / o.pd) * 100) + '%' : ' Үнэ буурсан'}</span>` : ''}</div>
    ${o.mine && o.act ? '<span class="bd vip">✦ VIP</span>' : ''}
    <div class="side">
      <button type="button" data-act="fav" aria-pressed="${favs.has(o.id)}" aria-label="Хадгалах"><svg><use href="#heart"/></svg></button>
      <button type="button" data-act="col" aria-pressed="${col.has(o.id)}" aria-label="Сонгох" title="Сонгох (харьцуулах, холбоос, PDF)">+</button>
      <button type="button" data-act="hide" aria-pressed="${isH}" aria-label="${isH ? 'Буцааж нэмэх' : 'Жагсаалтаас хасах'}" title="${isH ? 'Буцааж нэмэх' : 'Хасах'}">${isH ? '↺' : '−'}</button>
    </div></div>
  <div class="cb">
    <div class="crumb">${esc([o.tname, o.city].filter(Boolean).join(' · '))}</div>
    <div class="tt">${esc(ttl(o))}</div>
    <div class="addr">${esc(addrOf(o))}</div>
    <div class="idl"><span>ID: ${esc(SHARE.length ? o.id : (o.mls || o.id))}</span><span>${ymd(o.listed)}</span></div>
    <div class="pr">${o.price ? money(o.price) : 'Үнэ тохиролцоно'}${o.rent ? '<small> / сар</small>' : ''}</div>
    <div class="sz">${sz}</div>
  </div></article>`;
}

function more() {
  const g = $('#grid');
  if (!VIEW.length) { $('#shown').textContent = ''; g.innerHTML = `<div class="empty">${S.hid ? 'Хассан зар алга.' : S.fav ? 'Хадгалсан зар алга. Зарын ♡ дээр дарж хадгална.' : 'Таарах зар олдсонгүй. Шүүлтүүрээ сулруулаад үзээрэй, эсвэл <a href="tel:99991067">9999-1067</a> руу залгаж хүсэлтээ хэлээрэй.'}</div>`; $('#more').hidden = true; return; }
  g.insertAdjacentHTML('beforeend', VIEW.slice(shown, shown + PAGE).map(card).join(''));
  shown = Math.min(shown + PAGE, VIEW.length); $('#more').hidden = shown >= VIEW.length;
  $('#more').textContent = `Дараагийн ${Math.min(PAGE, VIEW.length - shown) || PAGE} зарыг үзэх`;
  $('#shown').textContent = `${nf.format(shown)} / ${nf.format(VIEW.length)} харуулж байна`;
}

// ---- Хадгалах / харьцуулах / хасах ----
function toggle(set, key, id, max) {
  if (set.has(id)) set.delete(id); else { if (max && set.size >= max) { toast(set === col ? `Нэг холбоост хамгийн ихдээ ${max} зар` : `Хамгийн ихдээ ${max} зар харьцуулна`); return false; } set.add(id); }
  store.set(key, [...set]); return true;
}
function act(kind, id, btn) {
  if (kind === 'fav') { toggle(favs, 'mk_favs', id); toast(favs.has(id) ? 'Хадгаллаа' : 'Хадгалснаас хаслаа'); }
  if (kind === 'cmp') { if (!toggle(cmp, 'mk_cmp', id, CMP_MAX)) return; toast(cmp.has(id) ? 'Харьцуулахад нэмлээ' : 'Харьцуулалтаас хаслаа'); }
  if (kind === 'col') { if (!toggle(col, 'mk_col', id, COL_MAX)) return; toast(col.has(id) ? `Сонголтод нэмлээ (${col.size})` : 'Сонголтоос хаслаа'); colBar(); }
  if (kind === 'hide') {
    toggle(hidden, 'mk_hid', id); toast(hidden.has(id) ? 'Жагсаалтаас хаслаа — "Хассан" хэсгээс буцааж болно' : 'Буцааж нэмлээ');
    const c = document.querySelector(`.card[data-id="${CSS.escape(id)}"]`); if (c) c.remove();
    VIEW = VIEW.filter(o => o.id !== id); $('#count').textContent = `${nf.format(VIEW.length)} үр дүн · ${nf.format(META.nAct ?? ALL.length)} идэвхтэй`;
  }
  document.querySelectorAll(`[data-id="${CSS.escape(id)}"] [data-act="${kind}"], #dlg [data-act="${kind}"]`).forEach(b => b.setAttribute('aria-pressed', kind === 'fav' ? favs.has(id) : kind === 'cmp' ? cmp.has(id) : kind === 'col' ? col.has(id) : hidden.has(id)));
  $('#nFav').textContent = favs.size; $('#nHid').textContent = hidden.size; cmpBar();
}
function colBar() {
  const n = [...col].filter(id => byId.has(id)).length;
  $('#colBar').hidden = !n || SHARE.length > 0;
  $('#colTxt').textContent = `${n} зар`;
}
let colMode = 's';
const colLink = () => { const t = $('#colName').value.trim(); return location.origin + location.pathname + '?' + colMode + '=' + [...col].filter(id => byId.has(id)).join(',') + (t ? '&t=' + encodeURIComponent(t) : ''); };
function colRender() {
  const L = [...col].map(id => byId.get(id)).filter(Boolean);
  $('#colList').innerHTML = L.map(o => `<div>${o.img ? `<img src="${IMG(esc(o.img))}" alt="">` : '<span class="ni"></span>'}<p style="margin:0"><b>${esc(ttl(o))}</b><span>${o.price ? money(o.price) + (o.rent ? ' / сар' : '') : ''}</span></p><button type="button" data-rmcol="${esc(o.id)}" aria-label="Хасах">✕</button></div>`).join('') || '<p class="note">Зар сонгоогүй байна.</p>';
  const url = colLink(); $('#colUrl').value = url; $('#colGo').href = url;
  const n = L.length, bad = colMode === 'r' && (n < 3 || n > 10);
  $('#colWarn').textContent = bad ? `Үнийн судалгаанд 3–10 зар сонгоно уу (одоо ${n}).` : '';
  ['colCopy', 'colShare'].forEach(id => $('#' + id).disabled = bad); $('#colGo').style.pointerEvents = bad ? 'none' : ''; $('#colGo').style.opacity = bad ? .4 : '';
  document.querySelectorAll('#colMode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === colMode));
}
$('#colMode').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; colMode = b.dataset.m; colRender(); });
$('#ctOpen').onclick = () => $('#ctDlg').showModal();
$('#ctDlg').addEventListener('click', e => { if (e.target === $('#ctDlg') || e.target.closest('[data-close]')) $('#ctDlg').close(); });
$('#colOpen').onclick = () => { colRender(); $('#colDlg').showModal(); };
$('#colClear').onclick = () => { col.clear(); store.set('mk_col', []); document.querySelectorAll('[data-act="col"]').forEach(b => b.setAttribute('aria-pressed', false)); colBar(); };
$('#colName').addEventListener('input', () => colRender());
$('#colList').addEventListener('click', e => { const b = e.target.closest('[data-rmcol]'); if (!b) return; act('col', b.dataset.rmcol); colRender(); if (!col.size) $('#colDlg').close(); });
$('#colCopy').onclick = async () => { try { await navigator.clipboard.writeText($('#colUrl').value); toast('Холбоос хуулагдлаа'); } catch { $('#colUrl').select(); document.execCommand('copy'); toast('Холбоос хуулагдлаа'); } };
$('#colUrl').addEventListener('click', () => { if (!$('#colCopy').disabled) $('#colCopy').click(); });
$('#colShare').onclick = async () => { const url = $('#colUrl').value; try { await navigator.clipboard.writeText(url); } catch { $('#colUrl').select(); try { document.execCommand('copy'); } catch {} } toast('Холбоос хуулагдлаа — илгээхэд бэлэн'); if (navigator.share && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) { try { await navigator.share({ title: 'Mister Key — сонгосон зарууд', text: $('#colName').value || 'Танд зориулсан үл хөдлөх хөрөнгийн сонголт', url }); } catch {} } };
$('#colDlg').addEventListener('click', e => { if (e.target === $('#colDlg') || e.target.closest('[data-close]')) $('#colDlg').close(); });
function cmpBar() {}
function openCompare() {
  const L = [...col].map(id => byId.get(id)).filter(Boolean);
  if (L.length < 2) { toast('Харьцуулахад 2-оос дээш зар сонгоно уу'); return; }
  const best = (f, dir) => { const v = L.map(f).filter(x => x > 0); if (v.length < 2) return null; return dir < 0 ? Math.min(...v) : Math.max(...v); };
  const ppx = o => o.area > 0 && o.price > 0 ? o.price / o.area : 0;
  const R = [
    ['Нийт үнэ', o => o.price ? money(o.price) + (o.rent ? ' / сар' : '') : '—', o => o.price, -1, 'Хамгийн хямд'],
    ['Үнэ / м²', o => ppx(o) ? nf.format(Math.round(ppx(o))) + ' ₮' : '—', ppx, -1, 'Хямд м²'],
    ['Талбай', o => o.area ? o.area + ' м²' : '—', o => o.area, 1, 'Хамгийн том'],
    ['Өрөө', o => o.rooms ? o.rooms + ' өрөө' : '—', o => o.rooms, 1, 'Олон өрөө'],
    ['Давхар', o => fl(o) || '—'], ['Ашиглалтад', o => o.year || '—', o => +o.year || 0, 1, 'Шинэ барилга'],
    ['Байршил', o => esc([o.city, o.zone].filter(Boolean).join(', '))],
    ['Гэрээ', o => o.ex ? 'Онцгой' : 'Энгийн'],
    ['Үнэ буурсан', o => o.drop ? (o.pd > 0 ? `↓ ${Math.round((1 - o.price / o.pd) * 100)}%` : '↓ Тийм') : '—', o => o.drop ? 1 : 0, 1, 'Үнэ буурсан'],
    ['Төлөв', o => o.act ? 'Идэвхтэй' : esc(o.stTxt || 'Идэвхгүй')],
    ['Зарласан', o => ymd(o.listed), o => o.listed, 1, 'Хамгийн шинэ']];
  const stars = new Map(L.map(o => [o.id, 0]));
  const cells = R.map(([h, f, g, dir, tag]) => {
    const b = g ? best(g, dir) : null;
    return `<tr><th>${h}</th>${L.map(o => { const win = b != null && g(o) === b && g(o) > 0; if (win) stars.set(o.id, stars.get(o.id) + 1); return `<td class="${win ? 'win' : ''}">${f(o)}${win ? `<small>★ ${tag}</small>` : ''}</td>`; }).join('')}</tr>`;
  }).join('');
  const head = `<tr><th></th>${L.map(o => `<td class="cp">${o.img ? `<div class="ci"><img src="${IMG(esc(o.img))}" alt=""><span class="st">★ ${stars.get(o.id)}</span></div>` : `<span class="st">★ ${stars.get(o.id)}</span>`}<div class="crumb">${o.rent ? 'Түрээслэх' : 'Худалдах'} · ${esc(o.tname)}</div><b>${esc(ttl(o))}</b><button class="link" data-open="${esc(o.id)}">Дэлгэрэнгүй ›</button> <button class="link" data-rm="${esc(o.id)}">Хасах</button></td>`).join('')}</tr>`;
  $('#cmpBody').innerHTML = `<p class="eyebrow">${L.length} зар хажуу хажууд</p><h2>Харьцуулалт</h2><div class="scrollx"><table class="cmpt">${head}${cells}</table></div>
    <p class="note">★ тэмдэг: тухайн мөрөнд хамгийн давуу зар (хямд үнэ, том талбай, шинэ зар г.м.). Зураг дээрх тоо нь нийт давуу талын тоо.</p>`;
  $('#cmpDlg').showModal();
}

// ---- PDF: сонгосон зарыг хямдаас үнэтэй рүү харьцуулж жагсаана ----
function printList(L, title) {
  if (!L.length) { toast('Зар сонгоогүй байна'); return; }
  const sale = L.filter(o => !o.rent).sort((a, b) => (a.price || 9e15) - (b.price || 9e15)), rent = L.filter(o => o.rent).sort((a, b) => (a.price || 9e15) - (b.price || 9e15));
  const d = new Date(META.updated || Date.now());
  const ppx = o => o.area > 0 && o.price > 0 ? o.price / o.area : 0;
  const med = a => { const v = a.filter(Boolean).sort((x, y) => x - y); if (!v.length) return 0; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
  const block = (arr, label) => { if (!arr.length) return ''; const m = med(arr.map(ppx));
    return `<h3>${label} · ${arr.length} зар <small>хямдаас үнэтэй рүү</small></h3>
    <table class="pt"><thead><tr><th>#</th><th></th><th>Байршил</th><th>Талбай</th><th>Өрөө</th><th>Давхар</th><th>Он</th><th>Үнэ</th><th>м² үнэ</th><th>Дунджаас</th></tr></thead><tbody>
    ${arr.map((o, i) => { const v = ppx(o), dv = v && m ? Math.round((v / m - 1) * 100) : null; return `<tr><td>${i + 1}</td><td>${o.img ? `<img src="${IMG(esc(o.img))}" alt="">` : ''}</td><td><b>${esc(o.complex || [o.city, o.zone].filter(Boolean).join(', ') || o.tname)}</b><br><small>${esc([o.zone, o.city].filter(Boolean).join(', '))} · ${esc(o.tname)}${o.ex ? ' · Онцгой' : ''}${o.drop ? ' · ↓ үнэ буурсан' : ''}</small></td><td>${o.area ? o.area + ' м²' : '—'}</td><td>${o.rooms || '—'}</td><td>${o.floor ? o.floor + (o.floors ? '/' + o.floors : '') : '—'}</td><td>${o.year || '—'}</td><td><b>${o.price ? money(o.price) + (o.rent ? '/сар' : '') : '—'}</b></td><td>${v ? (o.rent ? nf.format(Math.round(v)) + ' ₮' : (v / 1e6).toFixed(2) + ' сая') : '—'}</td><td>${dv == null ? '—' : (dv > 0 ? '+' : '') + dv + '%'}</td></tr>`; }).join('')}
    </tbody></table>${m ? `<p class="pm">м²-ийн дундаж (медиан): <b>${o0(m, arr[0].rent)}</b></p>` : ''}`; };
  const o0 = (v, r) => r ? nf.format(Math.round(v)) + ' ₮' : (v / 1e6).toFixed(2) + ' сая ₮';
  $('#printView').innerHTML = `<div class="ph1"><div><h1>${esc(title)}</h1><p>${d.toLocaleDateString('mn-MN')} · remax.mn-ийн зарын мэдээлэл</p></div><div class="pc">З. Амгалан<br><b>9999-1067</b></div></div>
    ${block(sale, 'Худалдах')}${block(rent, 'Түрээслэх')}
    <p class="pw"><b>Анхааруулга:</b> Үнэ нь давхар, цонхны харах зүг, байрны засал, үлдээх тавилга, засвар зэргээс хамаарч өөр байж болно. Ихэнх тохиолдолд зарын үнээс 5–10%-иар буурч зарагддаг.</p>
    <p class="pw">Та бусад үл хөдлөх хөрөнгийн мэдээлэл авахыг хүсвэл 99991067 дугаарт холбогдоорой. Баярлалаа.</p>`;
  document.body.classList.add('printing');
  const imgs = [...document.querySelectorAll('#printView img')];
  const go = () => { window.print(); setTimeout(() => document.body.classList.remove('printing'), 500); };
  Promise.all(imgs.map(im => im.complete ? 1 : new Promise(r => { im.onload = im.onerror = r; setTimeout(r, 4000); }))).then(go);
}

// ---- Дэлгэрэнгүй ----
const dlg = $('#dlg');
let gImgs = [], gI = 0, dId = null;
async function openListing(id, tab = 'info') {
  const o = byId.get(id); if (!o) return;
  dId = id;
  const b = hashB(id, META.buckets || 256);
  let d = {};
  try { detailCache[b] = detailCache[b] || await (await fetch(`data/d/${b}.json`)).json(); d = detailCache[b][id] || {}; } catch {}
  gImgs = d.i?.length ? d.i : (o.img ? [o.img] : []); gI = 0;
  const addr = [o.complex, o.zone, o.city ? o.city + (o.ub ? ' дүүрэг' : '') : '', o.ub ? '' : o.prov].filter(Boolean).join(', ');
  const msg = encodeURIComponent(`Сайн байна уу, ${o.id} дугаартай зарыг сонирхож байна.`);
  const extra = [['Төрөл', o.tname], ['Унтлагын өрөө', d.b], ['Ариун цэврийн өрөө', d.w], ['Ашиглалтад орсон', o.year], ['Хотхон', o.complex]].filter(x => x[1]);
  $('#dWrap').innerHTML = `<button class="x" data-close aria-label="Хаах">✕</button>
  <div class="dhead">
    <div class="crumb">${o.act ? '' : `${esc(o.stTxt || 'Идэвхгүй')} · `}${o.rent ? 'Түрээслэх' : 'Худалдах'} · ${esc(o.tname)} · ${esc(o.city)}${o.ex ? ' · <b>Онцгой гэрээ</b>' : ''}</div>
    <h2>${esc(ttl(o))}</h2>
    <div class="addr">${esc(addr)}</div>
    <div class="idl">${SHARE.length ? `ID: ${esc(o.id)}` : `MLS: ${esc(o.mls || o.id)}`} · Зарласан: ${ymd(o.listed)}</div>
    <div class="dacts">
      <button class="chip" type="button" data-tab="info" aria-pressed="${tab === 'info'}">Ерөнхий & Зураг</button>
      ${SHARE.length ? '' : `${o.lat ? `<button class="chip" type="button" data-tab="loc" aria-pressed="${tab === 'loc'}">Байршил</button>` : ''}
      <button class="chip ic" type="button" data-act="col" aria-pressed="${col.has(id)}" title="Сонгох (харьцуулах, холбоос, PDF)">+</button>
      <button class="chip ic" type="button" data-act="fav" aria-pressed="${favs.has(id)}" title="Хадгалах"><svg><use href="#heart"/></svg></button>
      <button class="chip ic" type="button" id="dShare" title="Холбоос хуулах"><svg><use href="#share"/></svg></button>
      <button class="chip ic" type="button" data-act="hide" aria-pressed="${hidden.has(id)}" title="Жагсаалтаас хасах">−</button>`}
    </div>
  </div>
  <div class="dgrid" id="tInfo" ${tab === 'info' ? '' : 'hidden'}>
    <div>
      <div class="gmain" id="gMain"></div>
      <div class="thumbs" id="thumbs">${gImgs.map((f, i) => `<button type="button" data-g="${i}" aria-label="Зураг ${i + 1}"><img loading="lazy" src="${IMG(esc(f))}" alt=""></button>`).join('')}</div>
    </div>
    <div class="dside">
      <div class="pr">${o.price ? money(o.price) : 'Үнэ тохиролцоно'}${o.rent ? '<small> / сар</small>' : ''}</div>
      ${o.drop && o.pd > 0 ? `<div class="oldp"><s>${money(o.pd)}</s> <b>↓ ${Math.round((1 - o.price / o.pd) * 100)}%</b> · ${ymd(o.pdt)}-нд буурсан</div>` : o.drop ? '<div class="oldp"><b>↓ Үнэ буурсан</b></div>' : ''}
      ${o.ppm ? `<div class="ppm">${nf.format(Math.round(o.ppm))} ₮/м²</div>` : ''}
      ${o.act ? '' : `<div class="gonebox"><b>${esc(o.stTxt || 'Идэвхгүй')}</b> — ${o.gone ? `${ymd(o.gone)}-нд жагсаалтаас хасагдсан. ` : ''}Энэ зар идэвхгүй байна. Ижил төстэй сонголт авахаар залгаарай.</div>`}
      <a class="btn gold callbtn" href="tel:${PHONE}"><svg class="i"><use href="#phone"/></svg>Залгах · ${PHONE_TXT}</a>
      ${SHARE.length ? '' : '<div class="agent" id="agBox"><span class="lbl">Зар оруулсан агент</span><span class="ni"></span><div class="ao">Ачаалж байна…</div></div>'}
      <div class="boxes"><div>Талбай<b>${o.area ? o.area + ' м²' : '—'}</b></div><div>Давхар<b>${fl(o) || '—'}</b></div><div>Бүтэц<b>${o.rooms ? o.rooms + ' өрөө' : '—'}</b></div></div>
      ${extra.length ? `<div class="spec">${extra.map(([k, v]) => `<div>${k}<b>${esc(v)}</b></div>`).join('')}</div>` : ''}
      ${d.d ? `<div class="desc">${esc(d.d)}</div>` : ''}
      ${(() => { const p = [[o.city ? o.city + (o.ub ? ' дүүрэг' : '') : '', o.zone].filter(Boolean).join(', '), ...(d.f || []), o.year ? `${o.year} онд ашиглалтад орсон` : ''].filter(Boolean); return p.length ? `<div class="fpills">${p.map(f => `<span>${esc(f)}</span>`).join('')}</div>` : ''; })()}
      <div class="dmore"><a class="btn ghost pill" href="${FB}" target="_blank" rel="noopener"><svg class="i"><use href="#fb"/></svg>Facebook</a><a class="btn ghost pill" href="sms:${PHONE}?body=${msg}">SMS илгээх</a></div>
      <p class="note">Үзлэг, нэмэлт мэдээлэл, үнийн хэлэлцээрийг Ноён Түлхүүр (З. Амгалан) зохион байгуулна.</p>
    </div>
  </div>
  <div class="dgrid" id="tLoc" ${tab === 'loc' ? '' : 'hidden'}>
    <div class="dmap" id="dMap"></div>
    <div class="dside"><h3>Байршил</h3><div class="desc">${esc(addr)}</div>${d.l ? `<div class="desc">${esc(d.l)}</div>` : ''}
      ${o.lat ? `<a class="btn ghost pill" href="https://www.google.com/maps?q=${o.lat},${o.lng}" target="_blank" rel="noopener">Google Maps-д нээх</a>` : ''}
      <a class="btn gold callbtn" href="tel:${PHONE}"><svg class="i"><use href="#phone"/></svg>Залгах · ${PHONE_TXT}</a></div>
  </div>`;
  gShow(0);
  if (!SHARE.length) loadAgents().then(A => {
    const box = $('#agBox'); if (!box || dId !== id) return;
    const a = A[o.ag];
    if (!a) { box.innerHTML = '<span class="lbl">Зар оруулсан агент</span><div class="ao" style="grid-column:1/-1">Агентын мэдээлэл олдсонгүй.</div>'; return; }
    const [nm, ph, of, oph, pic] = a, tel = s => String(s || '').replace(/[^\d+]/g, '');
    box.innerHTML = `<span class="lbl">Зар оруулсан агент</span>${pic ? `<img src="https://cdn.gryphtech.com/userimages/119/${esc(pic)}" alt="" loading="lazy">` : '<span class="ni"></span>'}
      <div><div class="an">${esc(nm)}</div><div class="ao">${esc(of)}</div><div class="ap">${ph ? `<a href="tel:${esc(tel(ph))}">${esc(ph)}</a>` : ''}${oph ? `<a href="tel:${esc(tel(oph))}">Оффис: ${esc(oph)}</a>` : ''}</div></div>`;
  });
  if ($('#dShare')) $('#dShare').onclick = async () => { try { await navigator.clipboard.writeText(location.origin + location.pathname + '?s=' + id); toast('Холбоос хуулагдлаа'); } catch { toast('Хуулж чадсангүй'); } };
  if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id);
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  if (tab === 'loc') showLoc(o);
}
function gShow(i) {
  const n = gImgs.length, m = $('#gMain'); if (!m) return;
  if (!n) { m.innerHTML = '<div class="none"><svg width="80" height="80"><use href="#key"/></svg></div>'; return; }
  gI = (i + n) % n;
  m.innerHTML = `<img src="${IMG(esc(gImgs[gI]))}" alt="Зураг ${gI + 1}">${gI === 0 ? WM : ''}${n > 1 ? '<button class="garr l" type="button" data-gs="-1" aria-label="Өмнөх">‹</button><button class="garr r" type="button" data-gs="1" aria-label="Дараах">›</button>' : ''}<span class="gcount">${gI + 1} / ${n}</span>`;
  document.querySelectorAll('#thumbs button').forEach((b, k) => b.setAttribute('aria-current', k === gI));
  const t = document.querySelector(`#thumbs button[data-g="${gI}"]`); if (t) t.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (n > 1) { const pre = new Image(); pre.src = IMG(gImgs[(gI + 1) % n]); }
}
dlg.addEventListener('click', e => {
  if (e.target === dlg || e.target.closest('[data-close]')) return dlg.close();
  const gs = e.target.closest('[data-gs]'); if (gs) return gShow(gI + +gs.dataset.gs);
  const g = e.target.closest('[data-g]'); if (g) return gShow(+g.dataset.g);
  const a = e.target.closest('[data-act]'); if (a) return act(a.dataset.act, dId, a);
  const t = e.target.closest('[data-tab]');
  if (t) { const loc = t.dataset.tab === 'loc'; $('#tInfo').hidden = loc; $('#tLoc').hidden = !loc; document.querySelectorAll('#dlg [data-tab]').forEach(b => b.setAttribute('aria-pressed', b === t)); if (loc) showLoc(byId.get(dId)); }
});
dlg.addEventListener('close', () => { if (/^#[A-Z0-9]{7}$/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); });
document.addEventListener('keydown', e => { if (!dlg.open) return; if (e.key === 'ArrowRight') gShow(gI + 1); if (e.key === 'ArrowLeft') gShow(gI - 1); });
function openFromHash() { const h = decodeURIComponent(location.hash.slice(1)); if (/^[A-Z0-9]{7}$/.test(h)) openListing(h); }
window.addEventListener('hashchange', openFromHash);
['#cmpDlg', '#aiDlg'].forEach(s => $(s).addEventListener('click', e => { if (e.target === $(s) || e.target.closest('[data-close]')) $(s).close(); }));
$('#cmpBody').addEventListener('click', e => {
  const o = e.target.closest('[data-open]'); if (o) { $('#cmpDlg').close(); openListing(o.dataset.open); }
  const r = e.target.closest('[data-rm]'); if (r) { act('col', r.dataset.rm); col.size > 1 ? openCompare() : $('#cmpDlg').close(); }
});
$('#selCmp').onclick = openCompare;
$('#selPdf').onclick = () => printList([...col].map(id => byId.get(id)).filter(Boolean), 'Сонгосон зарууд');
if ($('#sPdf')) $('#sPdf').onclick = () => printList(VIEW.slice(), SHARE_T || (IS_REPORT ? 'Үнийн судалгаа' : 'Танд зориулсан сонголт'));

// ---- Газрын зураг: MapLibre + OpenFreeMap (түлхүүргүй), maison маягийн алтан загвар ----
let ML_ready = null, map = null, mapReady = null, popup = null;
function loadML() {
  if (ML_ready) return ML_ready;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css'; document.head.appendChild(l);
  ML_ready = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js'; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
  return ML_ready;
}
async function goldStyle() {
  const st = await (await fetch('https://tiles.openfreemap.org/styles/dark')).json();
  const ROAD = /road|highway|street|transport|bridge|tunnel|path|motorway|primary|secondary|trunk|minor|service/;
  for (const ly of st.layers) {
    const id = ly.id.toLowerCase(), p = ly.paint = ly.paint || {};
    if (ly.type === 'background') p['background-color'] = '#0A0A0F';
    else if (ly.type === 'fill') p['fill-color'] = /water/.test(id) ? '#0c1118' : /building/.test(id) ? '#141922' : '#0e1218', p['fill-opacity'] = /building/.test(id) ? .7 : 1, delete p['fill-pattern'], delete p['fill-outline-color'];
    else if (ly.type === 'fill-extrusion') ly.layout = { ...(ly.layout || {}), visibility: 'none' };
    else if (ly.type === 'line') {
      if (/water|river|stream/.test(id)) p['line-color'] = '#141c26';
      else if (/rail/.test(id)) p['line-color'] = 'rgba(255,191,0,.12)';
      else if (ROAD.test(id)) p['line-color'] = /motorway|trunk|primary/.test(id) ? 'rgba(255,191,0,.75)' : /secondary|tertiary/.test(id) ? 'rgba(255,191,0,.5)' : 'rgba(255,191,0,.28)';
      else p['line-color'] = 'rgba(255,191,0,.14)';
      delete p['line-pattern'];
    } else if (ly.type === 'symbol') {
      if (ly.layout?.['text-field']) ly.layout['text-field'] = ['coalesce', ['get', 'name:mn'], ['get', 'name']];
      p['text-color'] = /city|town|capital/.test(id) ? '#FFD24D' : '#8d8167';
      p['text-halo-color'] = '#0A0A0F'; p['text-halo-width'] = 1.4;
      if (/poi|shield|icon/.test(id)) ly.layout = { ...(ly.layout || {}), visibility: 'none' };
    }
  }
  return st;
}
const popHTML = o => `<div class="mpop">${o.img ? `<img src="${IMG(esc(o.img))}" alt="">` : ''}<div><span class="p">${o.price ? money(o.price) : 'Үнэ тохиролцоно'}${o.rent ? ' / сар' : ''}</span><span class="t">${esc(ttl(o))}</span><span class="s">${esc(addrOf(o))}</span><button data-open="${esc(o.id)}">Дэлгэрэнгүй</button></div></div>`;
async function initMap() {
  await loadML();
  const style = await goldStyle();
  map = new maplibregl.Map({ container: 'map', style, center: [106.917, 47.918], zoom: 11.3, attributionControl: { compact: true } });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
  await new Promise(r => map.on('load', r));
  map.addSource('ls', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterRadius: 44, clusterMaxZoom: 15 });
  map.addLayer({ id: 'cl', type: 'circle', source: 'ls', filter: ['has', 'point_count'], paint: { 'circle-color': 'rgba(255,191,0,.2)', 'circle-stroke-color': 'rgba(255,191,0,.6)', 'circle-stroke-width': 1, 'circle-radius': ['step', ['get', 'point_count'], 22, 10, 27, 50, 33, 200, 40] } });
  map.addLayer({ id: 'cn', type: 'symbol', source: 'ls', filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-size': 12, 'text-font': ['Noto Sans Bold'] }, paint: { 'text-color': '#f1d9a3' } });
  map.addLayer({ id: 'pr', type: 'circle', source: 'ls', filter: ['!', ['has', 'point_count']], paint: { 'circle-color': 'rgba(255,191,0,.16)', 'circle-stroke-color': 'rgba(255,191,0,.55)', 'circle-stroke-width': 1, 'circle-radius': 20 } });
  map.addLayer({ id: 'pd', type: 'circle', source: 'ls', filter: ['!', ['has', 'point_count']], paint: { 'circle-color': '#e2c27f', 'circle-radius': 4.5, 'circle-blur': .15 } });
  map.on('click', 'cl', async e => { const f = e.features[0]; const z = await map.getSource('ls').getClusterExpansionZoom(f.properties.cluster_id); map.easeTo({ center: f.geometry.coordinates, zoom: z }); });
  map.on('click', 'pr', e => { const o = byId.get(e.features[0].properties.id); if (!o) return; if (popup) popup.remove(); popup = new maplibregl.Popup({ offset: 18, maxWidth: '260px' }).setLngLat(e.features[0].geometry.coordinates).setHTML(popHTML(o)).addTo(map); });
  for (const l of ['cl', 'pr']) { map.on('mouseenter', l, () => map.getCanvas().style.cursor = 'pointer'); map.on('mouseleave', l, () => map.getCanvas().style.cursor = ''); }
}
async function drawMap() {
  try { mapReady = mapReady || initMap(); await mapReady; } catch (e) { mapReady = null; $('#map').innerHTML = '<div class="empty" style="margin:120px 20px">Газрын зураг ачаалж чадсангүй. Интернэт холболтоо шалгаад дахин оролдоорой.</div>'; return; }
  const inMN = o => o.lat > 41.5 && o.lat < 52.2 && o.lng > 87.5 && o.lng < 120;
  const pts = VIEW.filter(o => o.lat && o.lng && inMN(o));
  map.getSource('ls').setData({ type: 'FeatureCollection', features: pts.map(o => ({ type: 'Feature', properties: { id: o.id }, geometry: { type: 'Point', coordinates: [o.lng, o.lat] } })) });
  $('#mN').textContent = nf.format(VIEW.length);
  $('#mNo').textContent = VIEW.length - pts.length ? ` · ${nf.format(VIEW.length - pts.length)} нь байршилгүй` : '';
  $('#mQ').value = S.q;
  document.querySelectorAll('#mDeal button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.deal));
  map.resize();
  // Захын цөөн цэгт хэт жижигрэхгүйн тулд 3–97% хувиар хүрээ тогтооно
  const q = (arr, p) => { const v = arr.slice().sort((x, y) => x - y); return v[Math.min(v.length - 1, Math.max(0, Math.round((v.length - 1) * p)))]; };
  if (pts.length > 1 && pts.length < 3000) {
    const lo = pts.length > 30 ? .03 : 0, hi = 1 - lo, xs = pts.map(o => o.lng), ys = pts.map(o => o.lat);
    map.fitBounds([[q(xs, lo), q(ys, lo)], [q(xs, hi), q(ys, hi)]], { padding: 90, maxZoom: 15, duration: 600 });
  } else if (pts.length === 1) map.easeTo({ center: [pts[0].lng, pts[0].lat], zoom: 15 });
  else map.easeTo({ center: [106.917, 47.918], zoom: 11.3 });
}
function openMap() { S.map = true; $('#mapFs').hidden = false; document.body.classList.add('mapopen'); drawMap(); }
function closeMap() { S.map = false; $('#mapFs').hidden = true; document.body.classList.remove('mapopen'); syncUI(); }
$('#mBack').onclick = closeMap;
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.map && !document.querySelector('dialog[open]')) closeMap(); });
let mt; $('#mQ').addEventListener('input', () => { clearTimeout(mt); mt = setTimeout(() => { S.q = $('#mQ').value; $('#q').value = S.q; apply(); }, 250); });
$('#mDeal').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.deal = b.dataset.v; syncUI(); apply(); });
document.addEventListener('click', e => { const b = e.target.closest('.mpop [data-open]'); if (b) openListing(b.dataset.open); });
let dmap = null;
async function showLoc(o) {
  if (!o?.lat) return;
  const el = $('#dMap'); if (!el || el.dataset.done) return;
  el.dataset.done = 1;
  el.innerHTML = `<iframe class="gframe" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://maps.google.com/maps?q=${o.lat},${o.lng}&z=16&hl=mn&output=embed" title="Google Maps"></iframe>`;
}

// ---- Ухаалаг хайлт (энгийн хэлнээс шүүлтүүр гаргах) ----
const AI_EX = ['Зайсанд 3 өрөө 500 сая хүртэл', 'Хан-Уулд түрээсийн 2 өрөө 3 сая хүртэл', 'Хямд байр 250 сая хүртэл', 'Шинэ зар оффис түрээс', 'Газар 1 тэрбум хүртэл', '80-120 м² 4 өрөө Сүхбаатар'];
$('#aiEx').innerHTML = AI_EX.map(x => `<button type="button">${x}</button>`).join('');
$('#aiEx').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { $('#aiQ').value = b.textContent; $('#aiForm').requestSubmit(); } });
function smartParse(txt) {
  let t = ' ' + txt.toLowerCase().replace(/,/g, ' ') + ' ';
  const s = S0(); const got = [];
  const take = re => { const m = t.match(re); if (m) t = t.replace(m[0], ' '); return m; };
  const mult = u => /тэрбум|тэр/.test(u || '') ? 1000 : 1;
  if (take(/түрээс\S*|хөлсл\S*|rent/)) { s.deal = '1'; got.push('Түрээс'); } else if (take(/худалд\S*|зарна|авна|sale/)) { s.deal = '0'; got.push('Худалдах'); }
  let m;
  if ((m = take(/(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)\s*(м2|м²|мкв|кв)/))) { s.amin = m[1].replace(',', '.'); s.amax = m[2].replace(',', '.'); got.push(`${m[1]}–${m[2]} м²`); }
  else if ((m = take(/(\d+(?:[.,]\d+)?)\s*(м2|м²|мкв|кв)\S*\s*(?:-аас|аас|ээс|оос)?\s*(дээш|их)?/))) { s.amin = m[1].replace(',', '.'); got.push(`${m[1]}+ м²`); }
  if ((m = take(/(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)\s*(сая|тэрбум|тэр)/))) { const k = mult(m[3]); s.pmin = String(parseFloat(m[1].replace(',', '.')) * k); s.pmax = String(parseFloat(m[2].replace(',', '.')) * k); got.push(`${m[1]}–${m[2]} ${m[3]}`); }
  else if ((m = take(/(\d+(?:[.,]\d+)?)\s*(сая|тэрбум|тэр)\S*\s*(хүртэл|доош|хүртэлх|-с доош)?\s*(дээш|илүү)?/))) { const v = String(parseFloat(m[1].replace(',', '.')) * mult(m[2])); if (m[4]) { s.pmin = v; got.push(`${m[1]} ${m[2]}-аас дээш`); } else { s.pmax = v; got.push(`${m[1]} ${m[2]} хүртэл`); } }
  while ((m = take(/(\d)\s*(?:\+)?\s*өрөө\S*/))) { const v = +m[1] >= 5 ? '5' : m[1]; if (!s.rooms.includes(v)) s.rooms.push(v); got.push(m[1] + ' өрөө'); }
  for (const [k, c] of Object.entries(CITY_ABBR)) if (take(new RegExp('(^|\\s)' + k + '(\\s|$)'))) { s.cities.push(c); got.push(c); }
  const DST = [['Хан-Уул', /хан[- ]?уул\S*/], ['Баянзүрх', /баянзүрх\S*/], ['Сүхбаатар', /сүхбаатар\S*/], ['Чингэлтэй', /чингэлтэй\S*/], ['Баянгол', /баянгол\S*/], ['Сонгинохайрхан', /сонгино\S*/], ['Налайх', /налайх\S*/], ['Багануур', /багануур\S*/]];
  for (const [c, re] of DST) if (take(re)) { if (!s.cities.includes(c)) s.cities.push(c); got.push(c); }
  const catW = [['apt', /байр|орон сууц|апартмент/], ['house', /хаус|амины/], ['yard', /хашаа|байшин/], ['retail', /үйлчилгээ\S*|дэлгүүр|лангуу/], ['office', /оффис/], ['land', /газар/], ['park', /зогсоол|гараж/], ['store', /агуулах/], ['object', /объект|барилга/]];
  for (const [c, re] of catW) if (take(re)) { s.cats.push(c); got.push(CATS.find(x => x[0] === c)[1]); }
  if (take(/шинэ\s*зар|сүүлийн|шинээр/)) { s.date = '7'; got.push('Сүүлийн 7 хоног'); }
  if (take(/хямд\S*|дунджаас доош/)) { s.sort = 'pa'; got.push('Хямдаас нь эхэлж'); }
  if (take(/пентхаус/)) { s.floors.push('ph'); got.push('Пентхаус'); }
  const rest = norm(t.replace(/\b(хайж|байна|хэрэгтэй|надад|авах|юм|уу|үү|нь|ба|болон|дотор|орчим|ойр|хотхонд|хотхон|дүүрэг|дүүрэгт|-д|д|т)\b/g, ' ')).split(' ').filter(w => w.length > 2 && !/^\d+$/.test(w)).map(w => w.length > 5 ? w.replace(/(ийн|ын|ад|эд|од|өд|д|т)$/, '') : w);
  s.q = rest.join(' ');
  if (s.q) got.push(`"${s.q}"`);
  return { s, got };
}
// ---- Богино хүсэлт: "bzd 2 uruu 100-200", "HUD 3uruu 1,5-2 say rent" (латин/кирилл) ----
const fmtM = v => v >= 1000 ? +(v / 1000).toFixed(2) + ' тэрбум' : +(+v).toFixed(2) + ' сая';
const CYR2LAT = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', ө: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: 'i', э: 'e', ю: 'yu', я: 'ya' };
const skel = x => String(x || '').toLowerCase().replace(/[а-яёөү]/g, c => CYR2LAT[c] ?? c).replace(/kh/g, 'h').replace(/w/g, 'v').replace(/ch/g, '§').replace(/ts|tz|c/g, 'ts').replace(/§/g, 'ch').replace(/y/g, 'i').replace(/u/g, 'o').replace(/(.)\1+/g, '$1').replace(/[^a-z0-9]+/g, ' ').trim();
const RQ_STOP = new Set(('avna avah avii avya zarna zarah uzne uzeh uzuuleh uzuulne belen belend ipotek ipoteek hiine hiih bichleg list ahin mar ued process bank duun ah ahn egch umnu omno oir oiroltsoo havitsaa havisaa hurtel hurtl deesh horoolol horoo duureg bair bairand uruu oroo sai sa tug tugrug mnt shine huuchin zaaval yaraltai tsag heleegui heleh ihgui ihgvi zaluu zalu avsan bankaar bankar zarad zarna hun horoolold odoo aav eej eejn deerh deer dahi neg nar bd hiisen geree gereelne tolbor').split(' ').map(w => skel(w)));
const RQ_D = [['Хан-Уул', /^(худ|hud|khud|xud|ху|хануул|хан-уул|khanuul|khan-uul|hanuul|han-uul)$/], ['Баянзүрх', /^(бзд|bzd|баянзүрх|bayanzurkh|bayanzurh|bayanzvrh)$/], ['Сүхбаатар', /^(сбд|sbd|сүхбаатар|sukhbaatar|suhbaatar|svhbaatar)$/],
  ['Чингэлтэй', /^(чд|chd|чингэлтэй|chingeltei)$/], ['Баянгол', /^(бгд|bgd|баянгол|bayangol)$/], ['Сонгинохайрхан', /^(схд|shd|skhd|sxd|сонгинохайрхан|songinokhairkhan|songino)$/], ['Налайх', /^(нд|nd|налайх|nalaikh|nalaih)$/]];
function parseReq(txt) {
  const s = S0(), got = []; s.st = '1';
  let t = ' ' + txt.toLowerCase().replace(/\b\d{8,11}\b/g, ' ').replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, ' ').replace(/(\d),(\d)/g, '$1.$2').replace(/[,;:/]+/g, ' ').replace(/[–—]/g, '-').replace(/\s*-\s*/g, '-') + ' ';
  const take = re => { const m = t.match(re); if (m) t = t.replace(m[0], ' '); return m; };
  let m;
  if (take(/\s(rent|түрээс\S*|түр|tur|turees\S*|t[uü]r[eө]{0,2}s\S*)(?=\s)/)) { s.deal = '1'; got.push('Түрээслэх'); } else { s.deal = '0'; got.push('Худалдан авах'); take(/\s(sale|buy|авна|худалд\S*)(?=\s)/); }
  // Талбай: "50m2 ihgui" = 50 м²-ээс ихгүй, "60m2 deesh" = 60+ м², "60-80m2" = муж, дангаар "70m2" = ±10%
  if ((m = take(/\s(\d+(?:\.\d+)?)(?:-(\d+(?:\.\d+)?))?\s*(?:m2|м2|м²|мкв|mkv|mkb|кв|kv|sqm|metr|метр)(?:\s+(ihgui|ихгүй|ihgvi|hurtel|hurtl|хүртэл|dooshoo|doosh|доош|baga|бага|max|deesh|дээш|ihees|илүү|ilvv|ilu|min))?(?=\s)/))) {
    const w = m[3] || '';
    if (m[2]) { s.amin = m[1]; s.amax = m[2]; got.push(`${m[1]}–${m[2]} м²`); }
    else if (/^(ihgui|ихгүй|ihgvi|hurtel|hurtl|хүртэл|dooshoo|doosh|доош|baga|бага|max)$/.test(w)) { s.amax = m[1]; got.push(`${m[1]} м²-ээс ихгүй`); }
    else if (w) { s.amin = m[1]; got.push(`${m[1]} м²-ээс дээш`); }
    else { s.amin = String(Math.round(m[1] * 0.9)); s.amax = String(Math.round(m[1] * 1.1)); got.push(`~${m[1]} м² (±10%)`); }
  }
  t = t.replace(/\s(neg|нэг)\s+(?=(uruu|өрөө|oroo))/g, ' 1 ').replace(/\s(hoyor|hoyr|хоёр)\s+(?=(uruu|өрөө|oroo))/g, ' 2 ').replace(/\s(gurav|gurvan|гурав|гурван)\s+(?=(uruu|өрөө|oroo))/g, ' 3 ').replace(/\s(duruv|durvun|дөрөв|дөрвөн)\s+(?=(uruu|өрөө|oroo))/g, ' 4 ');
  while ((m = take(/\s([1-9])(?:\s*[-/ ]\s*([1-9]))?\s*(?:uruu\S*|өрөө\S*|oroo\S*|urru\S*|room\S*|өр|ur|ө|o|r)(?=\s)/))) { for (let i = +m[1]; i <= +(m[2] || m[1]); i++) s.rooms.push(i >= 5 ? '5' : String(i)); s.rooms = [...new Set(s.rooms)]; got.push((m[2] ? m[1] + '–' + m[2] : m[1]) + ' өрөө'); }
  const hl = []; t = t.replace(/\s(\d{1,2})\s*-?\s*(?:р|r)?\s*(?:хороолол\S*|horoolol\S*|horolol\S*)(?=\s)/g, (a, n) => { hl.push(n + ' r horolol'); return ' '; });
  // дүүрэг (+ хороо: bzd26, бзд-26, 26-р хороо / 26khoroo)
  let city = '';
  t = t.replace(/\s(\S+?)-?(\d{1,2})?(?=\s)/g, (all, w, n) => { if (city) return all; const d = RQ_D.find(([, re]) => re.test(w)); if (!d) return all; city = d[0]; if (n) s.zones.push(`${city}|${+n}-р хороо`); return ' '; });
  if (city) { s.cities = [city]; if ((m = take(/\s(\d{1,2})-?(?:р|r)?\s*(?:хороо|khoroo|horoo|x|х)(?=\s)/))) s.zones.push(`${city}|${+m[1]}-р хороо`); got.push(city + (s.zones.length ? ', ' + s.zones.map(z => z.split('|')[1]).join(', ') : '')); }
  const cw = [['house', /\s(хаус|haus|house|амины|aminy)(?=\s)/], ['land', /\s(газар|gazar|land)(?=\s)/], ['office', /\s(оффис|office|ofis)(?=\s)/], ['yard', /\s(хашаа|hashaa|байшин|baishin)(?=\s)/]];
  for (const [c, re] of cw) if (take(re)) s.cats.push(c);
  if (!s.cats.length) s.cats = ['apt']; got.push(s.cats.map(c => CATS.find(x => x[0] === c)[1]).join('/'));
  if (take(/\s(↓|buursan|буурсан)(?=\s)/)) { s.drop = '1'; got.push('үнэ буурсан'); }
  // үнэ: тоо = сая (тэрбум: t/т/тэрбум). "100-200", "1.5-2 say", "300с", "1.2t"
  if ((m = take(/\s(\d+(?:\.\d+)?)(?:-(\d+(?:\.\d+)?))?\s*(say|sayd|saind|сая|саяд|сайд|сая-д|saya|s|с|сд|д|d|sd|тэрбум|тэрбумд|тэр|terbum|terbumd|tr|t|т|тд|td|tbd|сая₮|₮)?(?=\s)/))) {
    let k = /^(тэрбум|тэрбумд|тэр|terbum|terbumd|tr|t|т|тд|td|tbd)$/.test(m[3] || '') ? 1000 : 1, a = +m[1], b = m[2] != null ? +m[2] : null;
    // "700-1t": эхний тоо хоёр дахь тэрбумаас их бол эхнийх нь сая (700 сая – 1 тэрбум)
    let ka = k; if (k === 1000 && b != null && a > b) ka = 1;
    if (!m[3] && a >= 1e5) { a /= 1e6; if (b != null) b /= 1e6; } // 1500000-2000000 гэж бичвэл
    if (b != null) { s.pmin = String(a * ka); s.pmax = String(b * k); got.push(`${fmtM(a * ka)}–${fmtM(b * k)}${s.deal === '1' ? '/сар' : ''}`); }
    else { s.pmax = String(a * k); got.push(`${fmtM(a * k)} хүртэл${s.deal === '1' ? '/сар' : ''}`); }
    // 20 саяас бага үнэтэй байр худалдахгүй → түрээс гэж үзнэ
    if (s.deal === '0' && +s.pmax && +s.pmax < 20) { s.deal = '1'; got[0] = 'Түрээслэх'; got[got.length - 1] += '/сар'; }
  }
  // үлдсэн үгс = байршил/хотхоны сэжүүр (латин/кирилл), аль нэг нь таарвал болно
  s.loc = [...hl, ...new Set(skel(t).split(' ').filter(w => w.length >= 4 && !/\d/.test(w) && !RQ_STOP.has(w)))].slice(0, 4);
  if (s.loc.length) got.push('📍 ' + s.loc.map(w => w.replace(' r horolol', '-р хороолол')).join('/'));
  got.splice(0, got.length, ...new Set(got));
  return { s, got };
}
$('#aiForm').addEventListener('submit', e => {
  e.preventDefault();
  const v = $('#aiQ').value || ''; let { s, got } = parseReq(v); if (isReqF(v, s)) { s.date = '90'; got.push('сүүлийн 3 сар'); } else ({ s, got } = smartParse(v));
  s.sort = s.sort || 'new'; S = s; syncUI(); apply();
  $('#aiRes').innerHTML = `Ойлгосон: <b class="g">${got.map(esc).join(' · ') || '—'}</b> → ${nf.format(VIEW.length)} зар`;
  setTimeout(() => { $('#aiDlg').close(); $('#listings').scrollIntoView(); }, 700);
});
const openAI = () => { $('#aiRes').textContent = ''; $('#aiDlg').showModal(); $('#aiQ').focus(); };
$('#fab').onclick = openAI; $('#stSmart').onclick = openAI;

// ---- Үйлдлүүд ----
$('#fcard').addEventListener('click', e => {
  const b = e.target.closest('.chip[data-k]'); if (!b) return;
  const k = b.dataset.k, v = b.dataset.v;
  if (b.dataset.m) { if (v === '') S[k] = []; else { const a = new Set(S[k]); a.has(v) ? a.delete(v) : a.add(v); S[k] = [...a]; } }
  else S[k] = v;
  syncUI(); apply();
});
$('#grid').addEventListener('click', e => {
  const a = e.target.closest('[data-act]');
  if (a) { e.stopPropagation(); act(a.dataset.act, a.closest('.card').dataset.id, a); return; }
  const c = e.target.closest('.card'); if (c) openListing(c.dataset.id);
});
$('#grid').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('card')) openListing(e.target.dataset.id); });
$('#more').onclick = more;
let tmr; $('#q').addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => searchText($('#q').value), 220); });
// Хайлтын мөрөнд "bzd 2 uruu 200", "hud 3 uruu 1t" гэх мэт бичвэл шүүлтүүр болгон ойлгоно (тоо = сая, t = тэрбум)
function searchText(v) {
  const { s: f, got } = parseReq(v || '');
  if (v && isReqF(v, f)) { const keep = { map: S.map, sort: S.sort }; S = Object.assign(S0(), f, keep, { date: '90' }); REQ_T = 'Хайлт: ' + got.join(' · ') + ' · сүүлийн 3 сар'; syncUI(); $('#q').value = v; apply(); return; }
  if (REQ_T) { const keep = { map: S.map, sort: S.sort }; S = Object.assign(S0(), keep); REQ_T = ''; syncUI(); }
  S.q = v; $('#q').value = v; apply();
}
$('#fSort').addEventListener('change', () => { S.sort = $('#fSort').value; apply(); });
[['pMin', 'pmin'], ['pMax', 'pmax'], ['aMin', 'amin'], ['aMax', 'amax'], ['fSince', 'since']].forEach(([id, k]) => $('#' + id).addEventListener('change', () => { S[k] = $('#' + id).value; apply(); }));
const tg = (k, ex) => () => { S[k] = !S[k]; if (S[k]) ex.forEach(x => S[x] = false); syncUI(); apply(); };
$('#bMine').onclick = tg('mine', ['fav', 'hid']); $('#bFav').onclick = tg('fav', ['mine', 'hid']); $('#bHid').onclick = tg('hid', ['mine', 'fav']);
$('#bMap').onclick = openMap;
$('#bReset').onclick = () => { REQ_T = ''; const m = S.map; S = S0(); S.map = m; syncUI(); apply(); };
function showMore(open) { $('#fExtra').hidden = !open; $('#bMore').setAttribute('aria-expanded', open); }
$('#bMore').onclick = () => showMore($('#fExtra').hidden);
$('#refresh').onclick = async () => { $('#refresh').disabled = true; await load(true); $('#refresh').disabled = false; toast('Шинэчиллээ'); };

new IntersectionObserver(([e]) => document.body.classList.toggle('onland', e.isIntersecting && e.intersectionRatio > .35), { threshold: [0, .35, 1] }).observe($('#landing'));
// ---- ▤ Зах зээл: дүүрэг → хороо, хотхон; өмнөх сартай харьцуулалт ----
let MKT = null, mk = { d: 's', c: 'apt' };
const loadMkt = async () => { if (MKT) return MKT; try { MKT = await (await fetch('data/market.json', { cache: 'no-cache' })).json(); } catch { MKT = { months: {} }; } return MKT; };
const mkCat = o => o.cat === 'apt' ? 'apt' : /хаус|амины|вилла|таун|house|villa/i.test(o.tname) ? 'house' : null;
function mkMed(a) { const v = a.slice().sort((x, y) => x - y), m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; }
async function openMarket() {
  await loadMkt();
  $('#mktDlg').showModal(); renderMarket();
}
function renderMarket() {
  const rent = mk.d === 'r';
  document.querySelectorAll('#mkDeal button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === mk.d));
  document.querySelectorAll('#mkCat button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === mk.c));
  $('#mkTitle').textContent = `${mk.c === 'apt' ? 'Орон сууц' : 'Хаус / вилла'} · ${rent ? 'Түрээс' : 'Худалдаа'}`;
  const months = Object.keys(MKT.months || {}).sort(), cur = months[months.length - 1], prevKey = (() => { const n = new Date(Date.now() + 8 * 3600e3); n.setUTCDate(1); n.setUTCMonth(n.getUTCMonth() - 1); return n.toISOString().slice(0, 7); })();
  const P = (MKT.months || {})[prevKey] || null;
  $('#mkSub').innerHTML = `Одоо идэвхтэй байгаа зарын дундаж (медиан) 1 м²-ийн үнэ${rent ? ' (сард)' : ''}. Хувь нь өмнөх сарын эцсийн дүнтэй харьцуулсан: <span class="up">↑ өссөн</span>, <span class="dn">↓ буурсан</span>.${P ? '' : ' Өмнөх сарын дүн хуримтлагдаж байна — харьцуулалт дараа сараас гарна.'} Шинэчилсэн: ${ymd(Date.parse(META.updated) / 1000)}.`;
  const fpp = v => rent ? nf.format(Math.round(v / 1000) * 1000) + ' ₮' : (v / 1e6).toFixed(2) + ' сая ₮';
  const chg = (k, v) => { const p = P && P[`${mk.d}|${mk.c}|${k}`]; if (!p || !p[0]) return '<span class="ch">—</span>'; const d = (v / p[0] - 1) * 100; return Math.abs(d) < .05 ? '<span class="ch">—</span>' : `<span class="ch ${d > 0 ? 'up' : 'dn'}">${d > 0 ? '↑' : '↓'} ${Math.abs(d).toFixed(1)}%</span>`; };
  const pool = ALL.filter(o => o.act && !!o.rent === rent && o.area >= 10 && o.price > 0 && mkCat(o) === mk.c);
  const q = norm($('#mkQ').value);
  if (q) {
    const g = {};
    for (const o of pool) if (o.complex && norm(o.complex).includes(q)) { const k = o.complex.trim(); (g[k] = g[k] || { a: [], o }).a.push(o.price / o.area); }
    const L = Object.entries(g).map(([k, x]) => ({ k, n: x.a.length, m: mkMed(x.a), o: x.o })).sort((a, b) => b.n - a.n).slice(0, 40);
    $('#mkList').innerHTML = L.length ? L.map(r => `<button class="mrow" type="button" data-cx="${esc(r.k)}"><span class="mn"><b>${esc(r.k)}</b><small>${esc([r.o.city, r.o.zone].filter(Boolean).join(', '))} · ${r.n} идэвхтэй зар</small></span><span class="mv">${fpp(r.m)}</span>${chg('#' + r.k.toLowerCase(), r.m)}<span class="ar">›</span></button>`).join('')
      : `<p class="note">Энэ ангилалд «${esc($('#mkQ').value)}» нэртэй хотхон олдсонгүй.</p>`;
    return;
  }
  const g = {};
  for (const o of pool) if (o.ub && o.city) { (g[o.city] = g[o.city] || { a: [], z: {} }).a.push(o.price / o.area); if (o.zone) (g[o.city].z[o.zone] = g[o.city].z[o.zone] || []).push(o.price / o.area); }
  const L = Object.entries(g).map(([c, x]) => ({ c, n: x.a.length, m: mkMed(x.a), z: x.z })).filter(r => r.n >= 3).sort((a, b) => b.m - a.m);
  const mx = L[0]?.m || 1;
  $('#mkList').innerHTML = L.map(r => `<details class="mcity"><summary><span class="mn"><b>${esc(r.c)}</b><small>${nf.format(r.n)} зар дээр тооцсон</small></span><span class="mv">${fpp(r.m)}</span>${chg(r.c, r.m)}<span class="ar">▾</span><i class="mb" style="width:${(r.m / mx * 100).toFixed(1)}%"></i></summary>
    <div class="mz"><p class="note">Хороогоор · дараах тэр хорооны зарууд гарна</p>${Object.entries(r.z).filter(([, a]) => a.length >= 2).map(([z, a]) => ({ z, n: a.length, m: mkMed(a) })).sort((a, b) => b.m - a.m).map(x => `<button class="zr" type="button" data-c="${esc(r.c)}" data-z="${esc(x.z)}"><span>${esc(x.z)} <small>· ${x.n} зар</small></span>${chg(r.c + '|' + x.z, x.m)}<b>${fpp(x.m)}</b></button>`).join('')}</div></details>`).join('') || '<p class="note">Өгөгдөл хүрэлцэхгүй.</p>';
}
$('#bMkt').onclick = openMarket;
$('#mkDeal').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { mk.d = b.dataset.v; renderMarket(); } });
$('#mkCat').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { mk.c = b.dataset.v; renderMarket(); } });
let mkt; $('#mkQ').addEventListener('input', () => { clearTimeout(mkt); mkt = setTimeout(renderMarket, 200); });
$('#mktDlg').addEventListener('click', e => {
  if (e.target === $('#mktDlg') || e.target.closest('[data-close]')) return $('#mktDlg').close();
  const base = () => { const m = S.map; S = S0(); S.map = m; S.deal = mk.d === 'r' ? '1' : '0'; S.cats = [mk.c]; S.st = '1'; };
  const z = e.target.closest('[data-z]'); if (z) { base(); S.cities = [z.dataset.c]; S.zones = [z.dataset.c + '|' + z.dataset.z]; syncUI(); apply(); $('#mktDlg').close(); $('#listings').scrollIntoView(); return; }
  const cx = e.target.closest('[data-cx]'); if (cx) { base(); S.q = cx.dataset.cx; syncUI(); apply(); $('#mktDlg').close(); $('#listings').scrollIntoView(); }
});

// ---- Миний хайлтууд + харилцагчийн хүсэлт (шинэ зартай тулгах) ----
let REQ = store.get('mk_req', []);
const saveReq = () => { store.set('mk_req', REQ); $('#nSaved').textContent = REQ.length; };
const matchOf = f => { const keep = S; S = Object.assign(S0(), f, { map: false, hid: false, fav: false }); const prevView = VIEW; apply._dry = true; let L;
  try { L = filterOnly(); } finally { S = keep; apply._dry = false; } return L; };
function filterOnly() {
  const q = norm(S.q), toks = q ? q.split(' ') : [];
  const pmin = (+S.pmin || 0) * 1e6, pmax = (+S.pmax || 0) * 1e6 || Infinity, amin = +S.amin || 0, amax = +S.amax || Infinity;
  const maxDays = ['7', '30', '90'].includes(S.date) ? +S.date : Infinity;
  const cats = new Set(S.cats), floors = new Set(S.floors), cities = new Set(S.cities), rooms = new Set(S.rooms), zones = new Set(S.zones);
  return ALL.filter(o => !hidden.has(o.id) && (S.deal === '' || o.rent === +S.deal) && (!cats.size || cats.has(o.cat)) && (!floors.size || floors.has(o.fl))
    && (!cities.size || cities.has(o.ub ? o.city : '__rural')) && (!zones.size || zones.has(o.city + '|' + o.zone)) && (!rooms.size || rooms.has(o.rm))
    && (S.st === '' ? o.act : (S.st === '1') === o.act) && (!S.drop || o.drop) && (S.ex === '' || (S.ex === '1') === !!o.ex) && o.days <= maxDays
    && o.price >= pmin && o.price <= pmax && (!S.amin && !S.amax || (o.area >= amin && o.area <= amax)) && (!S.mine || o.mine) && toks.every(w => o.s.includes(w)) && (!S.loc?.length || S.loc.some(w => (o.sk ??= skel(o.s)).includes(w))));
}
const sumOf = f => { const p = []; if (f.deal) p.push(f.deal === '1' ? 'Түрээслэх' : 'Худалдан авах'); if (f.cats?.length) p.push(f.cats.map(c => (CATS.find(x => x[0] === c) || [, c])[1]).join('/'));
  if (f.rooms?.length) p.push(f.rooms.map(r => r === '5' ? '5+' : r).join(',') + ' өрөө'); if (f.zones?.length) p.push(f.zones.map(z => z.split('|')[1]).join(', ')); else if (f.cities?.length) p.push(f.cities.join(', '));
  if (f.pmin || f.pmax) p.push((f.pmin ? f.pmin : '0') + '–' + (f.pmax || '∞') + ' сая'); if (f.amin || f.amax) p.push((f.amin || 0) + '–' + (f.amax || '∞') + ' м²'); if (f.drop) p.push('үнэ буурсан'); if (f.q) p.push('"' + f.q + '"'); return p.join(' · ') || 'Бүх зар'; };
function renderSaved() {
  $('#savedList').innerHTML = REQ.length ? REQ.map((r, i) => { const L = matchOf(r.f), nw = L.filter(o => o.fs > r.seen).length;
    return `<div class="sv"><div class="svm"><b>${esc(r.name || 'Хайлт')}</b>${nw ? `<span class="nw">${nw} шинэ</span>` : ''}<small>${esc(sumOf(r.f))} · ${nf.format(L.length)} тохирох</small></div>
      <div class="sva"><button class="chip" type="button" data-sv="${i}">Харах</button><button class="chip" type="button" data-svl="${i}" title="Тохирох заруудаас холбоос үүсгэх">🔗</button><button class="chip" type="button" data-svx="${i}" title="Устгах">✕</button></div></div>`; }).join('')
    : '<p class="note">Хадгалсан хайлт алга. Дээр харилцагчийн хүсэлтийг бичээд "Хадгалах" дарна уу.</p>';
}
$('#bSaved').onclick = () => { const p = $('#savedP'); p.hidden = !p.hidden; $('#bSaved').setAttribute('aria-expanded', !p.hidden); if (!p.hidden) renderSaved(); };
document.addEventListener('click', e => { if (!$('#savedP').hidden && !e.target.closest('.saved')) { $('#savedP').hidden = true; $('#bSaved').setAttribute('aria-expanded', false); } });
const reqLines = () => $('#reqTxt').value.split(/\n+/).map(l => l.replace(/^\s*([-*•☐☑✓○◯]|\d+[.)])\s*/, '').trim()).filter(l => /\d|[a-zа-яөү]{3}/i.test(l));
$('#reqTxt').addEventListener('input', () => { const L = reqLines(); $('#reqPrev').innerHTML = L.slice(0, 5).map(l => { const { s: f, got } = parseReq(l); return `<span>${esc(l)} → <b>${esc(got.join(' · '))}</b> · ${nf.format(matchOf(f).length)} зар</span>`; }).join('') + (L.length > 5 ? `<span>… нийт ${L.length} мөр</span>` : ''); });
$('#reqAdd').onclick = () => {
  const L = reqLines(); if (!L.length) return;
  const now = Date.now() / 1000; let tot = 0;
  for (const l of L.reverse()) { if (REQ.some(r => r.text === l)) continue; const { s: f } = parseReq(l); REQ.unshift({ name: l, text: l, f, created: now, seen: now }); tot++; }
  saveReq(); $('#reqTxt').value = ''; $('#reqPrev').innerHTML = ''; renderSaved();
  toast(L.length === 1 ? `Хадгаллаа — ${nf.format(matchOf(REQ[0].f).length)} тохирох зар` : `${tot} хүсэлт хадгаллаа`);
};
$('#reqTxt').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !$('#reqTxt').value.includes('\n')) { e.preventDefault(); $('#reqAdd').click(); } });
$('#saveCur').onclick = () => { const f = JSON.parse(JSON.stringify(S)); delete f.map; REQ.unshift({ name: sumOf(f).slice(0, 40), f, created: Date.now() / 1000, seen: Date.now() / 1000 }); saveReq(); renderSaved(); toast('Одоогийн шүүлтүүр хадгалагдлаа'); };
$('#savedList').addEventListener('click', e => {
  const v = e.target.closest('[data-sv]'), l = e.target.closest('[data-svl]'), x = e.target.closest('[data-svx]');
  if (v) { const r = REQ[+v.dataset.sv]; const m = S.map; S = Object.assign(S0(), r.f, { map: m }); r.seen = Date.now() / 1000; saveReq(); syncUI(); apply(); $('#savedP').hidden = true; $('#lTitle').textContent = r.name; $('#listings').scrollIntoView(); }
  if (l) { const r = REQ[+l.dataset.svl]; const L = matchOf(r.f).sort((a, b) => b.listed - a.listed).slice(0, COL_MAX); col.clear(); L.forEach(o => col.add(o.id)); store.set('mk_col', [...col]); colBar(); $('#savedP').hidden = true; colRender(); $('#colName').value = r.name ? `${r.name}-д тохирох сонголт` : ''; colRender(); $('#colDlg').showModal(); }
  if (x) { REQ.splice(+x.dataset.svx, 1); saveReq(); renderSaved(); }
});
$('#nSaved').textContent = REQ.length;

// ---- To Do тулгалт: #todo=<мөрүүд> (Claude-ын хуваарьт ажил To Do-оос уншаад нээнэ) ----
const linkify = t => esc(t).replace(/(https?:\/\/[^\s<]+)/g, u => `<a href="${u}"${u.includes('#req=') ? '' : ' target="_blank" rel="noopener"'}>${u.includes('#req=') ? 'жагсаалт ↓' : 'холбоос ↗'}</a>`);
const isReqF = (t, f) => /\d/.test(t) && (f.cities.length || f.rooms.length) && (f.pmax || f.pmin || f.rooms.length);
function runTodo() {
  const h = location.hash.match(/^#todo=(.*)$/s); if (!h) return;
  let raw = decodeURIComponent(h[1]).split(/\n+/).map(l => l.trim()); const ci = raw.findIndex(l => /^(completed|дууссан)$/i.test(l)); if (ci >= 0) raw = raw.slice(0, ci);
  const lines = [...new Set(raw.filter(Boolean))];
  const st = store.get('mk_todo', { seen: {} }), now = Date.now() / 1000, seen = {};
  const R = [];
  for (const l of lines) {
    const { s: f, got } = parseReq(l); if (!isReqF(l, f)) continue;
    R.push({ l, f, got, prev: st.seen[l], M: matchOf({ ...f, date: '' }).sort((a, b) => b.fs - a.fs) }); seen[l] = now;
    if (!REQ.some(r => r.text === l)) REQ.push({ name: l, text: l, f, src: 'todo', created: now, seen: now });
  }
  REQ = REQ.filter(r => r.src !== 'todo' || lines.includes(r.text)); saveReq();
  store.set('mk_todo', { seen, t: now });
  const ign = lines.length - R.length;
  const lk = (L, l) => location.origin + location.pathname + '?s=' + L.slice(0, COL_MAX).map(o => o.id).join(',') + '&t=' + encodeURIComponent(l.replace(/\b\d{8,11}\b/g, '').trim().slice(0, 60));
  const box = document.createElement('section'); box.id = 'todoOut'; box.className = 'todoout';
  let per = 90; // анхдагч: сүүлийн 3 сар (0 = бүгд)
  const render = () => {
    let nNew = 0, nFresh = 0;
    const out = R.map(r => {
      const M = per ? r.M.filter(o => o.days <= per) : r.M, N = r.prev ? M.filter(o => o.fs > r.prev) : [];
      if (!r.prev) nFresh++; nNew += N.length;
      const head = !r.prev ? '📌 ШИНЭ ХҮСЭЛТ' : N.length ? `🆕 ${N.length} ШИНЭ ЗАР` : '✓';
      const all = location.origin + location.pathname + '#req=' + encodeURIComponent(r.l) + (per ? '&per=' + per : '');
      let blk = `${head} · ${r.l}\n   ${r.got.join(' · ')}\n   ${per ? `Сүүлийн ${per === 7 ? '7 хоногт' : per === 30 ? '1 сард' : '3 сард'} зарласан` : 'Нийт'} ${M.length} тохирох зар${M.length ? `\n   Бүгдийг харах (${M.length}) → ${all}\n   Харилцагчид илгээх${M.length > COL_MAX ? ` (эхний ${COL_MAX})` : ` (${M.length})`} → ${lk(M, r.l)}` : ''}`;
      if (N.length) blk += '\n' + N.slice(0, 5).map(o => `   • ${o.rooms ? o.rooms + 'ө · ' : ''}${[o.city, o.zone, o.complex].filter(Boolean).join(', ')} · ${money(o.price)}${o.rent ? '/сар' : ''}${o.area ? ' · ' + o.area + 'м²' : ''}`).join('\n') + `\n   Шинэ зарууд → ${lk(N, r.l)}`;
      return { blk, w: N.length ? 0 : !r.prev ? 1 : 2 };
    }).sort((a, b) => a.w - b.w);
    box.dataset.new = nNew; box.dataset.req = R.length; box.dataset.items = nNew + nFresh;
    box.innerHTML = `<button class="tdx" type="button" title="Хаах — хүсэлтүүдийг цэвэрлэнэ" aria-label="Хаах">−</button>
      <h3>To Do тулгалт · ${R.length} хүсэлт${nNew ? ` · 🆕 ${nNew} шинэ зар` : ''}${nFresh ? ` · 📌 ${nFresh} шинэ хүсэлт` : ''}</h3>
      <div class="tdper">${[[0, 'Бүгд'], [7, 'Сүүлийн 7 хоног'], [30, '1 сар'], [90, '3 сар']].map(([v, t]) => `<button class="chip" type="button" data-per="${v}" aria-pressed="${per === v}">${t}</button>`).join('')}</div>
      <pre>${linkify(out.map(x => x.blk).join('\n\n') || 'To Do-д хүсэлт олдсонгүй. Мөрөнд дүүрэг эсвэл өрөө + үнэ бичнэ үү (жишээ: bzd 2 uruu 100-200).')}</pre>${ign ? `<p class="note">${ign} мөр хүсэлт биш тул алгаслаа (дүүрэг/өрөө/үнэ алга).</p>` : ''}`;
  };
  render();
  box.addEventListener('click', e => {
    const p = e.target.closest('[data-per]'); if (p) { per = +p.dataset.per; render(); return; }
    if (e.target.closest('.tdx')) { REQ = REQ.filter(r => r.src !== 'todo'); saveReq(); box.remove(); toast('To Do тулгалтыг хаалаа'); }
  });
  document.querySelector('#listings').before(box); box.scrollIntoView();
  history.replaceState(null, '', location.pathname);
}

function runReq() {
  const h = location.hash.match(/^#req=([^&]*)(?:&per=(\d+))?$/); if (!h) return;
  const l = decodeURIComponent(h[1]), per = +h[2] || 0, { s: f, got } = parseReq(l);
  S = Object.assign(S0(), f, { date: per ? String(per) : '' }); REQ_T = 'Хүсэлт: ' + got.join(' · ') + (per ? ` · сүүлийн ${per === 7 ? '7 хоног' : per === 30 ? '1 сар' : '3 сар'}` : '');
  syncUI(); apply(); $('#listings').scrollIntoView();
}
window.addEventListener('hashchange', runReq);
load().then(() => { runTodo(); runReq(); });
}
