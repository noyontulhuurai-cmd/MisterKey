{
const PHONE = '99991067', PHONE_TXT = '9999-1067', FB = 'https://facebook.com/amga.zorig';
const IMG = f => `https://cdn.gryphtech.com/userimages/119/LargeWM/L_${f}.jpg`;
const PAGE = 24, CMP_MAX = 4;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat('mn-MN');
const money = v => v >= 1e9 ? (v / 1e9).toLocaleString('mn-MN', { maximumFractionDigits: 2 }) + ' тэрбум ₮'
  : v >= 1e6 ? (v / 1e6).toLocaleString('mn-MN', { maximumFractionDigits: 1 }) + ' сая ₮' : nf.format(Math.round(v)) + ' ₮';
const ymd = ts => { if (!ts) return ''; const d = new Date(ts * 1000); return `${String(d.getFullYear()).slice(2)}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; };
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t.h); t.h = setTimeout(() => t.classList.remove('on'), 1800); };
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
const catOf = name => (CATS.find(c => c[2].test(name)) || ['other'])[0];
const CITY_ABBR = { 'худ': 'Хан-Уул', 'бзд': 'Баянзүрх', 'сбд': 'Сүхбаатар', 'чд': 'Чингэлтэй', 'бгд': 'Баянгол', 'схд': 'Сонгинохайрхан', 'нд': 'Налайх' };

let ALL = [], VIEW = [], shown = 0, META = {};
const favs = new Set(store.get('mk_favs', [])), hidden = new Set(store.get('mk_hid', [])), cmp = new Set(store.get('mk_cmp', []));
const S0 = () => ({ q: '', deal: '', cats: [], floors: [], cities: [], rooms: [], date: '', since: '', pmin: '', pmax: '', amin: '', amax: '', sort: 'new', mine: false, fav: false, hid: false, map: false, hot: false });
let S = Object.assign(S0(), store.get('mk_s2', {}), { map: false });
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
    o.days = o.listed ? Math.max(0, Math.floor((now - o.listed) / 86400)) : 9999;
    o.fl = o.floor == null ? null : (o.floors && o.floor >= o.floors && o.floors >= 5 && o.cat === 'apt') ? 'ph' : o.floor >= 10 ? '10' : o.floor < 1 ? 'b' : String(o.floor);
    o.rm = o.rooms ? (o.rooms >= 5 ? '5' : String(o.rooms)) : null;
    o.s = norm([o.title, o.complex, o.city, o.zone, o.prov, o.tname, o.id, o.rooms ? o.rooms + ' өрөө' : ''].join(' '));
    byId.set(o.id, o);
    return o;
  });
  computeHot();
  buildChips();
  const d = new Date(META.updated);
  const t = `Шинэчилсэн ${d.toLocaleDateString('mn-MN')} ${d.toLocaleTimeString('mn-MN', { hour: '2-digit', minute: '2-digit' })} · өдөрт 4 удаа`;
  $('#upd').textContent = t; $('#fUpd').textContent = t;
  $('#nAll').textContent = nf.format(ALL.length);
  $('#nNew').textContent = nf.format(ALL.filter(o => o.days <= 7).length);
  syncUI(); apply(); bars(); calc();
  if (!force) openFromHash();
}

function computeHot() {
  const g = {}; const add = (k, v) => (g[k] = g[k] || []).push(v);
  for (const o of ALL) if (o.ppm) { if (o.complex) add('c|' + norm(o.complex), o.ppm); add('z|' + o.city + o.zone, o.ppm); add('d|' + o.city, o.ppm); }
  const med = {}; for (const k in g) med[k] = { m: median(g[k]), n: g[k].length };
  for (const o of ALL) {
    if (!o.ppm) continue;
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
}

function syncUI() {
  document.querySelectorAll('#fgrid .chip').forEach(b => {
    const k = b.dataset.k, v = b.dataset.v, val = S[k];
    b.setAttribute('aria-pressed', Array.isArray(val) ? (v === '' ? !val.length : val.includes(v)) : String(val) === v);
  });
  $('#q').value = S.q; $('#fSort').value = S.sort;
  [['pMin', 'pmin'], ['pMax', 'pmax'], ['aMin', 'amin'], ['aMax', 'amax'], ['fSince', 'since']].forEach(([id, k]) => $('#' + id).value = S[k]);
  $('#fSince').hidden = S.date !== 'since';
  $('#bMine').setAttribute('aria-pressed', S.mine); $('#bFav').setAttribute('aria-pressed', S.fav); $('#bHid').setAttribute('aria-pressed', S.hid); $('#bMap').setAttribute('aria-pressed', S.map);
  $('#nFav').textContent = favs.size; $('#nHid').textContent = hidden.size;
  cmpBar();
}

function apply() {
  const q = norm(S.q), toks = q ? q.split(' ') : [];
  const pmin = (+S.pmin || 0) * 1e6, pmax = (+S.pmax || 0) * 1e6 || Infinity, amin = +S.amin || 0, amax = +S.amax || Infinity;
  const since = S.date === 'since' && S.since ? new Date(S.since).getTime() / 1000 : 0;
  const maxDays = ['7', '30', '90'].includes(S.date) ? +S.date : Infinity;
  const cats = new Set(S.cats), floors = new Set(S.floors), cities = new Set(S.cities), rooms = new Set(S.rooms);
  VIEW = ALL.filter(o => (S.hid ? hidden.has(o.id) : !hidden.has(o.id))
    && (S.deal === '' || o.rent === +S.deal) && (!cats.size || cats.has(o.cat)) && (!floors.size || floors.has(o.fl))
    && (!cities.size || cities.has(o.ub ? o.city : '__rural')) && (!rooms.size || rooms.has(o.rm))
    && o.days <= maxDays && (!since || o.listed >= since)
    && o.price >= pmin && o.price <= pmax && (!S.amin && !S.amax || (o.area >= amin && o.area <= amax))
    && (!S.mine || o.mine) && (!S.fav || favs.has(o.id)) && (!S.hot || o.hot)
    && toks.every(w => o.s.includes(w)));
  const cmpf = { new: (a, b) => b.mine - a.mine || b.listed - a.listed, pa: (a, b) => a.price - b.price, pd: (a, b) => b.price - a.price,
    ma: (a, b) => (a.ppm || 9e15) - (b.ppm || 9e15), ar: (a, b) => (b.area || 0) - (a.area || 0), hot: (a, b) => (b.off ?? -999) - (a.off ?? -999) }[S.sort] || ((a, b) => b.listed - a.listed);
  VIEW.sort(cmpf);
  shown = 0; $('#grid').innerHTML = ''; more();
  $('#lTitle').textContent = S.hid ? 'Хассан зарууд' : S.fav ? 'Хадгалсан зарууд' : S.mine ? 'Миний зарууд' : 'Листингүүд';
  $('#count').textContent = `${nf.format(VIEW.length)} үр дүн · ${nf.format(ALL.length)} идэвхтэй`;
  if (S.map) drawMap();
  store.set('mk_s2', S);
}

function card(o) {
  const addr = [o.complex, o.zone, o.city ? o.city + (o.ub ? ' дүүрэг' : '') : '', o.ub ? '' : o.prov].filter(Boolean).join(', ');
  const sz = [o.area ? `${o.area} м²` : '', o.floor ? `${o.floor}${o.floors ? '/' + o.floors : ''} давхарт` : ''].filter(Boolean).join(' · ');
  const isH = hidden.has(o.id);
  return `<article class="card${o.mine ? ' mine' : ''}${isH ? ' hidden-card' : ''}" data-id="${esc(o.id)}" tabindex="0">
  <div class="ph">${o.img ? `<img loading="lazy" decoding="async" src="${IMG(esc(o.img))}" alt="">` : '<div class="none"><svg><use href="#key"/></svg></div>'}
    <div class="badges">${o.rent ? '<span class="bd rentb">Түрээслэх</span>' : '<span class="bd sale">Худалдах</span>'}${o.rooms ? `<span class="bd rm">${o.rooms} өрөө</span>` : ''}${o.mine ? '<span class="bd mine">Mr. Key</span>' : ''}${o.hot ? `<span class="bd hot">−${o.off}%</span>` : ''}</div>
    <div class="side">
      <button type="button" data-act="fav" aria-pressed="${favs.has(o.id)}" aria-label="Хадгалах"><svg><use href="#heart"/></svg></button>
      <button type="button" data-act="cmp" aria-pressed="${cmp.has(o.id)}" aria-label="Харьцуулахад нэмэх" title="Харьцуулах">+</button>
      <button type="button" data-act="hide" aria-pressed="${isH}" aria-label="${isH ? 'Буцааж нэмэх' : 'Жагсаалтаас хасах'}" title="${isH ? 'Буцааж нэмэх' : 'Хасах'}">${isH ? '↺' : '−'}</button>
    </div>
    ${o.imgs > 1 ? `<span class="pc">${o.imgs} зураг</span>` : ''}</div>
  <div class="cb">
    <div class="crumb">${esc([o.tname, o.city].filter(Boolean).join(' · '))}</div>
    <div class="tt">${esc(o.title || o.tname)}</div>
    <div class="addr">${esc(addr)}</div>
    <div class="idl"><span>ID: ${esc(o.id)}</span><span>${ymd(o.listed)}</span></div>
    <div class="pr">${o.price ? money(o.price) : 'Үнэ тохиролцоно'}${o.rent ? '<small> / сар</small>' : ''}</div>
    <div class="sz">${sz}</div>
  </div></article>`;
}

function more() {
  const g = $('#grid');
  if (!VIEW.length) { g.innerHTML = `<div class="empty">${S.hid ? 'Хассан зар алга.' : S.fav ? 'Хадгалсан зар алга. Зарын ♡ дээр дарж хадгална.' : 'Таарах зар олдсонгүй. Шүүлтүүрээ сулруулаад үзээрэй, эсвэл <a href="tel:99991067">9999-1067</a> руу залгаж хүсэлтээ хэлээрэй.'}</div>`; $('#more').hidden = true; return; }
  g.insertAdjacentHTML('beforeend', VIEW.slice(shown, shown + PAGE).map(card).join(''));
  shown += PAGE; $('#more').hidden = shown >= VIEW.length;
  $('#more').textContent = `Цааш үзэх (${nf.format(Math.max(0, VIEW.length - shown))})`;
}

// ---- Хадгалах / харьцуулах / хасах ----
function toggle(set, key, id, max) {
  if (set.has(id)) set.delete(id); else { if (max && set.size >= max) { toast(`Хамгийн ихдээ ${max} зар харьцуулна`); return false; } set.add(id); }
  store.set(key, [...set]); return true;
}
function act(kind, id, btn) {
  if (kind === 'fav') { toggle(favs, 'mk_favs', id); toast(favs.has(id) ? 'Хадгаллаа' : 'Хадгалснаас хаслаа'); }
  if (kind === 'cmp') { if (!toggle(cmp, 'mk_cmp', id, CMP_MAX)) return; toast(cmp.has(id) ? 'Харьцуулахад нэмлээ' : 'Харьцуулалтаас хаслаа'); }
  if (kind === 'hide') {
    toggle(hidden, 'mk_hid', id); toast(hidden.has(id) ? 'Жагсаалтаас хаслаа — "Хассан" хэсгээс буцааж болно' : 'Буцааж нэмлээ');
    const c = document.querySelector(`.card[data-id="${CSS.escape(id)}"]`); if (c) c.remove();
    VIEW = VIEW.filter(o => o.id !== id); $('#count').textContent = `${nf.format(VIEW.length)} үр дүн · ${nf.format(ALL.length)} идэвхтэй`;
  }
  document.querySelectorAll(`[data-id="${CSS.escape(id)}"] [data-act="${kind}"], #dlg [data-act="${kind}"]`).forEach(b => b.setAttribute('aria-pressed', kind === 'fav' ? favs.has(id) : kind === 'cmp' ? cmp.has(id) : hidden.has(id)));
  $('#nFav').textContent = favs.size; $('#nHid').textContent = hidden.size; cmpBar();
}
function cmpBar() {
  const ids = [...cmp].filter(id => byId.has(id));
  $('#cmpBar').hidden = !ids.length;
  $('#cmpTxt').textContent = `${ids.length} зар сонгосон`;
}
function openCompare() {
  const L = [...cmp].map(id => byId.get(id)).filter(Boolean);
  if (!L.length) return;
  const minOf = f => Math.min(...L.map(f).filter(v => v > 0));
  const rows = [
    ['', o => o.img ? `<img src="${IMG(esc(o.img))}" alt="">` : ''],
    ['Зар', o => `<b>${esc(o.title || o.tname)}</b><br><button class="link" data-open="${esc(o.id)}">Дэлгэрэнгүй</button> · <button class="link" data-rm="${esc(o.id)}">Хасах</button>`],
    ['Үнэ', o => `<span class="${o.price === minOf(x => x.price) ? 'best' : ''}">${o.price ? money(o.price) + (o.rent ? ' / сар' : '') : '—'}</span>`],
    ['м²-ийн үнэ', o => o.ppm ? `<span class="${o.ppm === minOf(x => x.ppm) ? 'best' : ''}">${money(o.ppm)}</span>` : '—'],
    ['Талбай', o => o.area ? o.area + ' м²' : '—'], ['Өрөө', o => o.rooms || '—'],
    ['Давхар', o => o.floor ? o.floor + (o.floors ? '/' + o.floors : '') : '—'], ['Ашиглалтад', o => o.year || '—'],
    ['Төрөл', o => esc(o.tname)], ['Байршил', o => esc([o.complex, o.zone, o.city].filter(Boolean).join(', '))],
    ['Дунджаас', o => o.off != null ? (o.off > 0 ? `<span class="best">${o.off}% хямд</span>` : `${-o.off}% үнэтэй`) : '—']];
  $('#cmpBody').innerHTML = `<p class="eyebrow">Харьцуулалт</p><h2>${L.length} зарыг харьцуулах</h2><table class="cmpt">${rows.map(([h, f]) => `<tr><th>${h}</th>${L.map(o => `<td>${f(o)}</td>`).join('')}</tr>`).join('')}</table>
    <div class="cta" style="justify-content:flex-start;margin-top:18px"><a class="btn gold pill" href="tel:${PHONE}"><svg class="i"><use href="#phone"/></svg>Үзлэг товлох ${PHONE_TXT}</a></div>`;
  $('#cmpDlg').showModal();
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
    <div class="crumb">${o.rent ? 'Түрээслэх' : 'Худалдах'} · ${esc(o.tname)} · ${esc(o.city)}</div>
    <h2>${esc(o.title || o.tname)}</h2>
    <div class="addr">${esc(addr)}</div>
    <div class="idl">ID: ${esc(o.id)} · Зарласан: ${ymd(o.listed)}</div>
    <div class="dacts">
      <button class="chip" type="button" data-tab="info" aria-pressed="${tab === 'info'}">Ерөнхий & Зураг</button>
      ${o.lat ? `<button class="chip" type="button" data-tab="loc" aria-pressed="${tab === 'loc'}">Байршил</button>` : ''}
      <button class="chip ic" type="button" data-act="cmp" aria-pressed="${cmp.has(id)}" title="Харьцуулах">+</button>
      <button class="chip ic" type="button" data-act="fav" aria-pressed="${favs.has(id)}" title="Хадгалах"><svg><use href="#heart"/></svg></button>
      <button class="chip ic" type="button" id="dShare" title="Холбоос хуулах"><svg><use href="#share"/></svg></button>
      <button class="chip ic" type="button" data-act="hide" aria-pressed="${hidden.has(id)}" title="Жагсаалтаас хасах">−</button>
    </div>
  </div>
  <div class="dgrid" id="tInfo" ${tab === 'info' ? '' : 'hidden'}>
    <div>
      <div class="gmain" id="gMain"></div>
      <div class="thumbs" id="thumbs">${gImgs.map((f, i) => `<button type="button" data-g="${i}" aria-label="Зураг ${i + 1}"><img loading="lazy" src="${IMG(esc(f))}" alt=""></button>`).join('')}</div>
    </div>
    <div class="dside">
      <div class="pr">${o.price ? money(o.price) : 'Үнэ тохиролцоно'}${o.rent ? '<small> / сар</small>' : ''}</div>
      ${o.ppm ? `<div class="ppm">${nf.format(Math.round(o.ppm))} ₮/м²${o.off != null ? ` · ${o.off > 0 ? `<span class="g">дунджаас ${o.off}% хямд</span>` : `дунджаас ${-o.off}% үнэтэй`}` : ''}</div>` : ''}
      <a class="btn gold callbtn" href="tel:${PHONE}"><svg class="i"><use href="#phone"/></svg>Залгах · ${PHONE_TXT}</a>
      <div class="boxes"><div>Талбай<b>${o.area ? o.area + ' м²' : '—'}</b></div><div>Давхар<b>${o.floor ? o.floor + (o.floors ? '/' + o.floors : '') + ' давхарт' : '—'}</b></div><div>Бүтэц<b>${o.rooms ? o.rooms + ' өрөө' : '—'}</b></div></div>
      ${extra.length ? `<div class="spec">${extra.map(([k, v]) => `<div>${k}<b>${esc(v)}</b></div>`).join('')}</div>` : ''}
      ${d.d ? `<div class="desc">${esc(d.d)}</div>` : ''}
      ${(d.f || []).length ? `<div class="fpills">${d.f.map(f => `<span>${esc(f)}</span>`).join('')}</div>` : ''}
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
  $('#dShare').onclick = async () => { try { await navigator.clipboard.writeText(location.origin + location.pathname + '#' + id); toast('Холбоос хуулагдлаа'); } catch { toast('Хуулж чадсангүй'); } };
  if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id);
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  if (tab === 'loc') showLoc(o);
}
function gShow(i) {
  const n = gImgs.length, m = $('#gMain'); if (!m) return;
  if (!n) { m.innerHTML = '<div class="none"><svg width="80" height="80"><use href="#key"/></svg></div>'; return; }
  gI = (i + n) % n;
  m.innerHTML = `<img src="${IMG(esc(gImgs[gI]))}" alt="Зураг ${gI + 1}">${n > 1 ? '<button class="garr l" type="button" data-gs="-1" aria-label="Өмнөх">‹</button><button class="garr r" type="button" data-gs="1" aria-label="Дараах">›</button>' : ''}<span class="gcount">${gI + 1} / ${n}</span>`;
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
dlg.addEventListener('close', () => { if (/^#[A-Z0-9]{7}$/.test(location.hash)) history.replaceState(null, '', location.pathname); });
document.addEventListener('keydown', e => { if (!dlg.open) return; if (e.key === 'ArrowRight') gShow(gI + 1); if (e.key === 'ArrowLeft') gShow(gI - 1); });
function openFromHash() { const h = decodeURIComponent(location.hash.slice(1)); if (/^[A-Z0-9]{7}$/.test(h)) openListing(h); }
window.addEventListener('hashchange', openFromHash);
['#cmpDlg', '#aiDlg'].forEach(s => $(s).addEventListener('click', e => { if (e.target === $(s) || e.target.closest('[data-close]')) $(s).close(); }));
$('#cmpBody').addEventListener('click', e => {
  const o = e.target.closest('[data-open]'); if (o) { $('#cmpDlg').close(); openListing(o.dataset.open); }
  const r = e.target.closest('[data-rm]'); if (r) { act('cmp', r.dataset.rm); cmp.size ? openCompare() : $('#cmpDlg').close(); }
});
$('#cmpOpen').onclick = openCompare;
$('#cmpClear').onclick = () => { cmp.clear(); store.set('mk_cmp', []); document.querySelectorAll('[data-act="cmp"]').forEach(b => b.setAttribute('aria-pressed', false)); cmpBar(); };

// ---- Газрын зураг (Leaflet, хэрэгтэй үед ачаална) ----
let L_ready = null, map = null, cluster = null;
function loadLeaflet() {
  if (L_ready) return L_ready;
  const css = h => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = h; document.head.appendChild(l); };
  const js = h => new Promise((res, rej) => { const s = document.createElement('script'); s.src = h; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  css('https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css');
  css('https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.min.css');
  L_ready = js('https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js').then(() => js('https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.min.js'));
  return L_ready;
}
const tiles = () => L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { maxZoom: 19, attribution: '© OpenStreetMap © CARTO' });
async function drawMap() {
  const el = $('#map'); el.hidden = false;
  try { await loadLeaflet(); } catch { el.innerHTML = '<div class="empty">Газрын зураг ачаалж чадсангүй.</div>'; return; }
  if (!map) { map = L.map(el, { zoomControl: true }).setView([47.918, 106.917], 12); tiles().addTo(map); }
  if (cluster) map.removeLayer(cluster);
  cluster = L.markerClusterGroup({ chunkedLoading: true, showCoverageOnHover: false, maxClusterRadius: 50 });
  const icon = L.divIcon({ className: '', html: '<div class="mk"></div>', iconSize: [14, 14] });
  const pts = VIEW.filter(o => o.lat && o.lng);
  for (const o of pts) {
    const m = L.marker([o.lat, o.lng], { icon });
    m.bindPopup(() => `<b>${o.price ? money(o.price) : 'Үнэ тохиролцоно'}${o.rent ? ' / сар' : ''}</b><br>${esc(o.title || o.tname)}<br><span style="color:#8f97a6">${esc([o.area ? o.area + ' м²' : '', o.rooms ? o.rooms + ' өрөө' : ''].filter(Boolean).join(' · '))}</span><br><button data-open="${esc(o.id)}">Дэлгэрэнгүй</button>`);
    cluster.addLayer(m);
  }
  map.addLayer(cluster);
  setTimeout(() => map.invalidateSize(), 50);
  if (pts.length && pts.length < ALL.length) map.fitBounds(cluster.getBounds(), { padding: [30, 30], maxZoom: 15 });
}
$('#map').addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (b) openListing(b.dataset.open); });
let dmap = null;
async function showLoc(o) {
  if (!o?.lat) return;
  await loadLeaflet();
  if (dmap) { dmap.remove(); dmap = null; }
  dmap = L.map('dMap').setView([o.lat, o.lng], 15); tiles().addTo(dmap);
  L.marker([o.lat, o.lng], { icon: L.divIcon({ className: '', html: '<div class="mk"></div>', iconSize: [14, 14] }) }).addTo(dmap);
  setTimeout(() => dmap.invalidateSize(), 60);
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
  if (take(/хямд\S*|дунджаас доош/)) { s.hot = true; s.sort = 'hot'; got.push('Дунджаас хямд'); }
  if (take(/пентхаус/)) { s.floors.push('ph'); got.push('Пентхаус'); }
  const rest = norm(t.replace(/\b(хайж|байна|хэрэгтэй|надад|авах|юм|уу|үү|нь|ба|болон|дотор|орчим|ойр|хотхонд|хотхон|дүүрэг|дүүрэгт|-д|д|т)\b/g, ' ')).split(' ').filter(w => w.length > 2 && !/^\d+$/.test(w)).map(w => w.length > 5 ? w.replace(/(ийн|ын|ад|эд|од|өд|д|т)$/, '') : w);
  s.q = rest.join(' ');
  if (s.q) got.push(`"${s.q}"`);
  return { s, got };
}
$('#aiForm').addEventListener('submit', e => {
  e.preventDefault();
  const { s, got } = smartParse($('#aiQ').value || '');
  s.sort = s.sort || 'new'; S = s; syncUI(); apply();
  $('#aiRes').innerHTML = `Ойлгосон: <b class="g">${got.map(esc).join(' · ') || '—'}</b> → ${nf.format(VIEW.length)} зар`;
  setTimeout(() => { $('#aiDlg').close(); $('#listings').scrollIntoView(); }, 700);
});
const openAI = () => { $('#aiRes').textContent = ''; $('#aiDlg').showModal(); $('#aiQ').focus(); };
$('#fab').onclick = openAI; $('#stSmart').onclick = openAI;

// ---- Үйлдлүүд ----
$('#fgrid').addEventListener('click', e => {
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
let tmr; $('#q').addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => { S.q = $('#q').value; apply(); }, 220); });
$('#fSort').addEventListener('change', () => { S.sort = $('#fSort').value; apply(); });
[['pMin', 'pmin'], ['pMax', 'pmax'], ['aMin', 'amin'], ['aMax', 'amax'], ['fSince', 'since']].forEach(([id, k]) => $('#' + id).addEventListener('change', () => { S[k] = $('#' + id).value; apply(); }));
const tg = (k, ex) => () => { S[k] = !S[k]; if (S[k]) ex.forEach(x => S[x] = false); syncUI(); apply(); };
$('#bMine').onclick = tg('mine', ['fav', 'hid']); $('#bFav').onclick = tg('fav', ['mine', 'hid']); $('#bHid').onclick = tg('hid', ['mine', 'fav']);
$('#bMap').onclick = () => { S.map = !S.map; syncUI(); if (S.map) drawMap(); else $('#map').hidden = true; };
$('#bReset').onclick = () => { const m = S.map; S = S0(); S.map = m; syncUI(); apply(); };
$('#bFilters').onclick = () => { const f = $('#fcard'); f.classList.toggle('open'); $('#bFilters').setAttribute('aria-expanded', f.classList.contains('open')); };
$('#stAll').onclick = () => { const m = S.map; S = S0(); S.map = m; syncUI(); apply(); $('#listings').scrollIntoView(); };
$('#stNew').onclick = () => { S.date = '7'; S.sort = 'new'; syncUI(); apply(); $('#listings').scrollIntoView(); };
$('#refresh').onclick = async () => { $('#refresh').disabled = true; await load(true); $('#refresh').disabled = false; toast('Шинэчиллээ'); };

// Дүүргийн м² үнэ
let cityMed = [];
function bars() {
  const g = {}; for (const o of ALL) if (o.ppm && o.ub && o.city) (g[o.city] = g[o.city] || []).push(o.ppm);
  cityMed = Object.entries(g).filter(([, a]) => a.length >= 10).map(([c, a]) => ({ c, m: median(a), n: a.length })).sort((a, b) => b.m - a.m);
  const mx = cityMed[0]?.m || 1;
  $('#bars').innerHTML = cityMed.map(x => `<button class="bar" type="button" data-c="${esc(x.c)}"><span><b>${esc(x.c)}</b> <span class="n">· ${nf.format(x.n)} зар</span></span><div class="tr"><div class="fl" data-w="${(x.m / mx * 100).toFixed(1)}"></div></div><span class="v">${(x.m / 1e6).toFixed(2)} сая ₮/м²</span></button>`).join('') || '<p class="mut">Өгөгдөл хүрэлцэхгүй байна.</p>';
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { document.querySelectorAll('.fl').forEach(f => f.style.width = f.dataset.w + '%'); io.disconnect(); } });
  io.observe($('#bars'));
  if (!bars.bound) { bars.bound = 1; $('#bars').addEventListener('click', e => { const b = e.target.closest('.bar'); if (!b) return; const m = S.map; S = S0(); S.map = m; S.deal = '0'; S.cats = ['apt']; S.cities = [b.dataset.c]; syncUI(); apply(); $('#listings').scrollIntoView(); }); }
  $('#bCity').innerHTML = cityMed.map(x => `<option value="${esc(x.c)}">${esc(x.c)}</option>`).join('');
}

// Тооцоолуур
const val = id => Math.max(0, parseFloat($('#' + id).value) || 0);
function calc() {
  const c = cityMed.find(x => x.c === $('#bCity').value);
  if (c) { const m2 = val('bAmt') * 1e6 / c.m; $('#bRes').textContent = m2 ? Math.round(m2) + ' м²' : '—'; $('#bSub').textContent = `${c.c}: дунджаар ${(c.m / 1e6).toFixed(2)} сая ₮/м² · ойролцоогоор ${m2 < 45 ? '1' : m2 < 65 ? '2' : m2 < 95 ? '3' : '4+'} өрөө`; }
  const P = val('lP') * 1e6, D = Math.min(val('lD'), 100) / 100, r = val('lR') / 1200, n = +$('#lT').value * 12, L = P * (1 - D);
  const pm = r ? L * r / (1 - (1 + r) ** -n) : L / n;
  $('#lRes').textContent = L ? nf.format(Math.round(pm)) + ' ₮' : '—';
  $('#lSub').textContent = L ? `Зээлийн дүн ${money(L)} · нийт төлөх ${money(pm * n)}` : '';
}
document.querySelectorAll('.tool input,.tool select').forEach(el => el.addEventListener('input', calc));


// Изометр алтан шугаман хот (санамсаргүй боловч тогтмол үр)
function city() {
  const svg = $('#city'); if (!svg) return;
  const W = 1600, H = 1000; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const T = 26, ox = W / 2 + 290, oy = 40; // изометр нэгж
  const P = (x, y, z) => [ox + (x - y) * T * 0.866, oy + (x + y) * T * 0.5 - z * T];
  const pts = a => a.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');
  const bs = [];
  for (let gx = -16; gx < 22; gx += 3) for (let gy = -6; gy < 42; gy += 3) {
    if (rnd() < 0.18) continue;
    const w = 1.2 + rnd() * 1.4, d = 1.2 + rnd() * 1.4, cen = Math.hypot(gx - 3, gy - 15);
    const h = (rnd() < 0.12 ? 9 + rnd() * 10 : 1 + rnd() * 5) * (cen < 6 ? 0.6 : 1);
    bs.push({ x: gx + rnd(), y: gy + rnd(), w, d, h });
  }
  bs.sort((a, b) => (a.x + a.y) - (b.x + b.y));
  const out = bs.map((b, i) => {
    const { x, y, w, d, h } = b;
    const top = [P(x, y, h), P(x + w, y, h), P(x + w, y + d, h), P(x, y + d, h)];
    const left = [P(x, y + d, 0), P(x + w, y + d, 0), P(x + w, y + d, h), P(x, y + d, h)];
    const right = [P(x + w, y, 0), P(x + w, y + d, 0), P(x + w, y + d, h), P(x + w, y, h)];
    let lines = '';
    for (let z = 0.6; z < h; z += 0.6) { const a = P(x, y + d, z), c = P(x + w, y + d, z), e = P(x + w, y, z); lines += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${c[0].toFixed(1)} ${c[1].toFixed(1)}L${e[0].toFixed(1)} ${e[1].toFixed(1)}`; }
    for (let k = 0.5; k < w; k += 0.5) { const a = P(x + k, y + d, 0), c = P(x + k, y + d, h); lines += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${c[0].toFixed(1)} ${c[1].toFixed(1)}`; }
    for (let k = 0.5; k < d; k += 0.5) { const a = P(x + w, y + k, 0), c = P(x + w, y + k, h); lines += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${c[0].toFixed(1)} ${c[1].toFixed(1)}`; }
    return `<g class="b" style="animation-delay:${(i * 18) % 1400}ms"><polygon points="${pts(left)}" fill="#0d1118"/><polygon points="${pts(right)}" fill="#0a0d13"/><polygon points="${pts(top)}" fill="#10151d"/><path d="${lines}" stroke="#C8A951" stroke-opacity=".35" stroke-width=".6" fill="none"/><polygon points="${pts(left)}" fill="none" stroke="#C8A951" stroke-opacity=".8" stroke-width=".9"/><polygon points="${pts(right)}" fill="none" stroke="#C8A951" stroke-opacity=".8" stroke-width=".9"/><polygon points="${pts(top)}" fill="none" stroke="#C8A951" stroke-width="1"/></g>`;
  }).join('');
  // газрын тор ба муруй цамхаг
  let grid = '';
  for (let k = -20; k <= 46; k += 3) { const a = P(k, -8, 0), b = P(k, 46, 0), c = P(-20, k, 0), d = P(26, k, 0); grid += `M${a[0].toFixed(0)} ${a[1].toFixed(0)}L${b[0].toFixed(0)} ${b[1].toFixed(0)}M${c[0].toFixed(0)} ${c[1].toFixed(0)}L${d[0].toFixed(0)} ${d[1].toFixed(0)}`; }
  const tower = (cx, cy, r, h) => { let p = ''; const seg = 14; for (let z = 0; z <= h; z += 0.45) { let d = ''; for (let i = 0; i <= seg; i++) { const t = -Math.PI * 0.15 + i / seg * Math.PI * 1.1; const q = P(cx + Math.cos(t) * r, cy + Math.sin(t) * r, z); d += (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); } p += d; }
    for (let i = 0; i <= seg; i++) { const t = -Math.PI * 0.15 + i / seg * Math.PI * 1.1; const a = P(cx + Math.cos(t) * r, cy + Math.sin(t) * r, 0), b = P(cx + Math.cos(t) * r, cy + Math.sin(t) * r, h); p += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`; }
    return `<g class="b"><path d="${p}" stroke="#C8A951" stroke-opacity=".55" stroke-width=".7" fill="none"/></g>`; };
  svg.innerHTML = `<path d="${grid}" stroke="#C8A951" stroke-opacity=".08" stroke-width="1" fill="none"/>` + out + tower(-10, 6, 1.8, 24) + tower(17, 2, 1.4, 17);
}
city();
load();
}
