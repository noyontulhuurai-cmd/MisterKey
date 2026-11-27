{
const PHONE = '99991067', PHONE_TXT = '9999-1067', FB = 'https://facebook.com/amga.zorig';
const IMG = f => `https://cdn.gryphtech.com/userimages/119/LargeWM/L_${f}.jpg`;
const PAGE = 24;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat('mn-MN');
const money = v => v >= 1e9 ? (v / 1e9).toLocaleString('mn-MN', { maximumFractionDigits: 2 }) + ' тэрбум ₮'
  : v >= 1e6 ? (v / 1e6).toLocaleString('mn-MN', { maximumFractionDigits: 1 }) + ' сая ₮' : nf.format(Math.round(v)) + ' ₮';
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t.h); t.h = setTimeout(() => t.classList.remove('on'), 1800); };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } };

// Төрлийг ангилалд хуваах
const CATS = [['apt', 'Орон сууц', /орон сууц|апартмент|студи|пентхаус|дуплекс|condo|apartment/i],
  ['house', 'Хаус, хашаа байшин', /хаус|амины|хашаа|байшин|вилла|таун|house|villa|гэр/i],
  ['land', 'Газар', /газар|land|plot/i],
  ['com', 'Оффис, үйлчилгээ, объект', /оффис|үйлчилгээ|жижиглэн|худалдаа|агуулах|үйлдвэр|ресторан|зочид|объект|барилга|office|retail|commercial|warehouse|hotel/i],
  ['park', 'Зогсоол, гараж', /зогсоол|гараж|parking|garage/i]];
const catOf = name => (CATS.find(c => c[2].test(name)) || ['other'])[0];

let ALL = [], VIEW = [], shown = 0, META = {}, favs = new Set(store.get('mk_favs', [])), deal = '';
const detailCache = {};

function hashB(s, n) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % n; }
const median = a => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const norm = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

async function load() {
  grid.innerHTML = Array.from({ length: 8 }, () => '<div class="skel"></div>').join('');
  try {
    const r = await fetch('data/listings.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    META = await r.json();
  } catch (e) {
    grid.innerHTML = '<div class="empty">Зар ачаалж чадсангүй. Хуудсаа дахин ачаална уу, эсвэл 9999-1067 руу залгаарай.</div>';
    $('#upd').textContent = ''; return;
  }
  const C = Object.fromEntries(META.cols.map((c, i) => [c, i]));
  const now = Date.now() / 1000;
  ALL = META.rows.map(r => {
    const o = {}; for (const k in C) o[k] = r[C[k]];
    o.tname = META.types[o.type] || '';
    o.cat = catOf(o.tname);
    o.ppm = !o.rent && o.area > 10 && o.price > 0 && (o.cat === 'apt') ? o.price / o.area : 0;
    o.days = o.listed ? Math.max(0, Math.floor((now - o.listed) / 86400)) : null;
    o.s = norm([o.title, o.complex, o.city, o.zone, o.prov, o.tname, o.id, o.rooms ? o.rooms + ' өрөө' : ''].join(' '));
    return o;
  });
  computeHot();
  setup();
  const d = new Date(META.updated);
  const t = `${nf.format(ALL.length)} зар · сүүлд шинэчилсэн ${d.toLocaleDateString('mn-MN')} ${d.toLocaleTimeString('mn-MN', { hour: '2-digit', minute: '2-digit' })}`;
  $('#upd').textContent = t + ' · өдөрт 4 удаа шинэчлэгдэнэ';
  $('#fUpd').textContent = t;
  $('#hCount').textContent = nf.format(ALL.length);
  restoreFilters(); apply(); bars(); calc(); openFromHash();
}

// Хямд зар: м² үнэ нь хотхон (≥4 зар), эс бөгөөс хороо (≥6), эс бөгөөс дүүргийн медианаас 15%+ доогуур
function computeHot() {
  const groups = {};
  const add = (k, v) => (groups[k] = groups[k] || []).push(v);
  for (const o of ALL) if (o.ppm) { if (o.complex) add('c|' + norm(o.complex), o.ppm); add('z|' + o.city + o.zone, o.ppm); add('d|' + o.city, o.ppm); }
  const med = {}; for (const k in groups) med[k] = { m: median(groups[k]), n: groups[k].length };
  for (const o of ALL) {
    if (!o.ppm) continue;
    const g = (o.complex && med['c|' + norm(o.complex)]?.n >= 4 && med['c|' + norm(o.complex)])
      || (med['z|' + o.city + o.zone]?.n >= 6 && med['z|' + o.city + o.zone]) || (med['d|' + o.city]?.n >= 6 && med['d|' + o.city]);
    if (g) { o.off = Math.round((1 - o.ppm / g.m) * 100); o.hot = o.off >= 15 && o.off < 60; }
  }
}

function setup() {
  const cats = CATS.filter(c => ALL.some(o => o.cat === c[0]));
  $('#fCat').insertAdjacentHTML('beforeend', cats.map(c => `<option value="${c[0]}">${c[1]}</option>`).join('') + (ALL.some(o => o.cat === 'other') ? '<option value="other">Бусад</option>' : ''));
  const cityCount = {}; for (const o of ALL) if (o.city) cityCount[o.city] = (cityCount[o.city] || 0) + 1;
  const cities = Object.entries(cityCount).sort((a, b) => b[1] - a[1]);
  $('#fCity').insertAdjacentHTML('beforeend', cities.map(([c, n]) => `<option value="${esc(c)}">${esc(c)} (${nf.format(n)})</option>`).join(''));
  const Q = [['Худалдах', { deal: '0' }], ['Түрээс', { deal: '1' }], ['Орон сууц', { cat: 'apt' }], ['Хаус', { cat: 'house' }], ['Газар', { cat: 'land' }], ['Оффис, үйлчилгээ', { cat: 'com' }], ['Дунджаас хямд', { hot: true }]];
  $('#quick').innerHTML = Q.map((q, i) => `<button class="chip" type="button" data-i="${i}">${q[0]}</button>`).join('');
  $('#quick').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return; const q = Q[b.dataset.i][1];
    const keepQ = $('#q').value; resetFilters(false); $('#q').value = keepQ;
    if (q.deal) setDeal(q.deal); if (q.cat) $('#fCat').value = q.cat; if (q.hot) { $('#fHot').checked = true; showMore(true); }
    apply(); $('#listings').scrollIntoView();
  });
  $('#favN').textContent = favs.size;
}

function setDeal(v) { deal = v; document.querySelectorAll('#deal button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); }

function apply() {
  const q = norm($('#q').value), toks = q ? q.split(' ') : [];
  const roomTok = q.match(/(\d)\s*өрөө/); const rq = roomTok ? +roomTok[1] : null;
  const words = toks.filter(t => !/^\d$/.test(t) || !rq).filter(t => t !== 'өрөө');
  const cat = $('#fCat').value, city = $('#fCity').value, rooms = $('#fRooms').value;
  const [bA, bB] = ($('#fBudget').value || '-').split('-');
  const mn = (parseFloat($('#fMin').value) || parseFloat(bA) || 0) * 1e6, mx = (parseFloat($('#fMax').value) || parseFloat(bB)) * 1e6 || Infinity, ar = parseFloat($('#fArea').value) || 0;
  const hot = $('#fHot').checked, photo = $('#fPhoto').checked, mine = $('#fMine').checked, fav = $('#fFav').checked;
  VIEW = ALL.filter(o => (deal === '' || o.rent === +deal) && (!cat || o.cat === cat) && (!city || o.city === city)
    && (!rooms || (rooms === '5' ? o.rooms >= 5 : o.rooms === +rooms)) && (!rq || o.rooms === rq)
    && o.price >= mn && o.price <= mx && (!ar || o.area >= ar) && (!hot || o.hot) && (!photo || o.imgs > 0)
    && (!mine || o.mine) && (!fav || favs.has(o.id)) && words.every(w => o.s.includes(w)));
  const s = $('#fSort').value;
  const cmp = { new: (a, b) => b.mine - a.mine || b.listed - a.listed, pa: (a, b) => a.price - b.price, pd: (a, b) => b.price - a.price,
    ma: (a, b) => (a.ppm || 9e15) - (b.ppm || 9e15), ar: (a, b) => (b.area || 0) - (a.area || 0), hot: (a, b) => (b.off ?? -999) - (a.off ?? -999) }[s];
  VIEW.sort(cmp);
  shown = 0; grid.innerHTML = ''; more();
  $('#count').textContent = VIEW.length ? `${nf.format(VIEW.length)} зар олдлоо` : '';
  saveFilters();
}

function card(o) {
  const per = o.rent ? `<small> / ${esc(o.per || 'сар')}</small>` : '';
  const meta = [o.area ? `${o.area} м²` : '', o.rooms ? `${o.rooms} өрөө` : '', o.floor ? `${o.floor}${o.floors ? '/' + o.floors : ''} давхар` : '', o.ppm ? `${(o.ppm / 1e6).toFixed(2)} сая/м²` : ''].filter(Boolean);
  return `<article class="card${o.mine ? ' mine' : ''}" data-id="${esc(o.id)}" tabindex="0" role="button" aria-label="${esc(o.title || o.tname)}">
  <div class="ph">${o.img ? `<img loading="lazy" decoding="async" src="${IMG(esc(o.img))}" alt="">` : '<div class="none"><svg><use href="#key"/></svg></div>'}
    <div class="badges">${o.mine ? '<span class="bd mine">Ноён Түлхүүр</span>' : ''}${o.hot ? `<span class="bd hot">−${o.off}% дунджаас</span>` : ''}${o.rent ? '<span class="bd rent">Түрээс</span>' : ''}${o.days !== null && o.days <= 3 ? '<span class="bd">Шинэ</span>' : ''}</div>
    <button class="fav" type="button" data-fav="${esc(o.id)}" aria-pressed="${favs.has(o.id)}" aria-label="Хадгалах"><svg><use href="#heart"/></svg></button>
    ${o.imgs > 1 ? `<span class="pc">${o.imgs} зураг</span>` : ''}</div>
  <div class="cb"><div class="pr">${o.price ? money(o.price) : 'Үнэ тохиролцоно'}${per}</div>
    <div class="tt">${esc(o.title || o.tname)}</div>
    <div class="meta"><span>${esc([o.complex, o.city, o.zone].filter(Boolean).join(' · '))}</span></div>
    <div class="meta k">${meta.map(m => `<span>${m}</span>`).join('')}</div>
    <div class="meta"><span>${esc(o.tname)}</span>${o.days !== null ? `<span>${o.days ? o.days + ' хоногийн өмнө' : 'Өнөөдөр'}</span>` : ''}</div>
  </div></article>`;
}

function more() {
  if (!VIEW.length) { grid.innerHTML = '<div class="empty">Таарах зар олдсонгүй. Шүүлтүүрээ сулруулаад үзээрэй, эсвэл <a href="tel:99991067">9999-1067</a> руу залгаж хүсэлтээ хэлээрэй. Таарах зар гармагц мэдэгдье.</div>'; $('#more').hidden = true; return; }
  grid.insertAdjacentHTML('beforeend', VIEW.slice(shown, shown + PAGE).map(card).join(''));
  shown += PAGE; $('#more').hidden = shown >= VIEW.length;
  $('#more').textContent = `Цааш үзэх (${nf.format(VIEW.length - Math.min(shown, VIEW.length))})`;
}

// Дэлгэрэнгүй
const dlg = $('#dlg');
async function openListing(id) {
  const o = ALL.find(x => x.id === id); if (!o) return;
  const b = hashB(id, META.buckets || 256);
  let d = {};
  try { detailCache[b] = detailCache[b] || await (await fetch(`data/d/${b}.json`)).json(); d = detailCache[b][id] || {}; } catch {}
  const imgs = d.i?.length ? d.i : (o.img ? [o.img] : []);
  $('#gal').innerHTML = imgs.length ? imgs.map((f, i) => `<img src="${IMG(esc(f))}" alt="Зураг ${i + 1}" ${i > 1 ? 'loading="lazy"' : ''}>`).join('') : '<div class="none"><svg width="80" height="80"><use href="#key"/></svg></div>';
  $('#gIdx').textContent = imgs.length ? `1 / ${imgs.length}` : '';
  const spec = [['Төрөл', o.tname], ['Талбай', o.area && o.area + ' м²'], ['Өрөө', o.rooms], ['Унтлагын өрөө', d.b], ['Ариун цэврийн өрөө', d.w],
    ['Давхар', o.floor && (o.floor + (o.floors ? ' / ' + o.floors : ''))], ['Ашиглалтад орсон', o.year], ['м²-ийн үнэ', o.ppm && money(o.ppm)],
    ['Байршил', [o.city, o.zone].filter(Boolean).join(', ')], ['Хотхон', o.complex], ['Зарын дугаар', o.id]].filter(x => x[1]);
  const msg = encodeURIComponent(`Сайн байна уу, ${o.id} дугаартай зарыг сонирхож байна.`);
  $('#dBody').innerHTML = `
    <div class="pr">${o.price ? money(o.price) : 'Үнэ тохиролцоно'}${o.rent ? `<small> / ${esc(o.per || 'сар')}</small>` : ''}</div>
    <h2 style="font-size:22px;margin:0">${esc(o.title || o.tname)}</h2>
    ${o.hot ? `<p class="g" style="margin:0;font-weight:700">Энэ байршлын дундаж м² үнээс ${o.off}% хямд</p>` : ''}
    <div class="spec">${spec.map(([k, v]) => `<div>${k}<b>${esc(v)}</b></div>`).join('')}</div>
    ${d.d ? `<div class="desc">${esc(d.d)}</div>` : ''}
    ${d.l ? `<h3>Орчин тойрон</h3><div class="desc">${esc(d.l)}</div>` : ''}
    ${o.lat ? `<a class="link" href="https://www.google.com/maps?q=${o.lat},${o.lng}" target="_blank" rel="noopener">Газрын зураг дээр харах →</a>` : ''}
    <p class="note">Үзлэг, нэмэлт мэдээлэл, үнийн хэлэлцээрийг Ноён Түлхүүр (З. Амгалан) зохион байгуулна.</p>
    <div class="dcta"><a class="btn gold" href="tel:${PHONE}"><svg class="i"><use href="#phone"/></svg>Залгах ${PHONE_TXT}</a>
      <a class="btn ghost" href="${FB}" target="_blank" rel="noopener"><svg class="i"><use href="#fb"/></svg>Facebook</a>
      <button class="btn ghost" type="button" id="share">Холбоос хуулах</button>
      <a class="btn ghost" href="sms:${PHONE}?body=${msg}">SMS илгээх</a></div>`;
  $('#share').onclick = async () => { try { await navigator.clipboard.writeText(location.origin + location.pathname + '#' + id); toast('Холбоос хуулагдлаа'); } catch { toast(location.href); } };
  if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id);
  if (!dlg.open) dlg.showModal();
  $('#gal').scrollTo(0, 0);
}
function closeDlg() { if (dlg.open) dlg.close(); }
dlg.addEventListener('close', () => { if (/^#[A-Z0-9]{7}$/.test(location.hash)) history.replaceState(null, '', location.pathname); });
dlg.addEventListener('click', e => { if (e.target === dlg) closeDlg(); });
$('#dClose').onclick = closeDlg;
const gStep = d => { const g = $('#gal'); g.scrollBy({ left: d * g.clientWidth, behavior: 'smooth' }); };
$('#gPrev').onclick = () => gStep(-1); $('#gNext').onclick = () => gStep(1);
$('#gal').addEventListener('scroll', () => { const g = $('#gal'), n = g.children.length; if (n) $('#gIdx').textContent = `${Math.round(g.scrollLeft / g.clientWidth) + 1} / ${n}`; }, { passive: true });
document.addEventListener('keydown', e => { if (dlg.open && e.key === 'ArrowRight') gStep(1); if (dlg.open && e.key === 'ArrowLeft') gStep(-1); });
function openFromHash() { const h = decodeURIComponent(location.hash.slice(1)); if (/^[A-Z0-9]{7}$/.test(h)) openListing(h); }
window.addEventListener('hashchange', openFromHash);

// Үйлдлүүд
const grid = $('#grid');
grid.addEventListener('click', e => {
  const f = e.target.closest('[data-fav]');
  if (f) { e.stopPropagation(); const id = f.dataset.fav; favs.has(id) ? favs.delete(id) : favs.add(id); store.set('mk_favs', [...favs]); f.setAttribute('aria-pressed', favs.has(id)); $('#favN').textContent = favs.size; toast(favs.has(id) ? 'Хадгаллаа' : 'Хадгалснаас хаслаа'); return; }
  const c = e.target.closest('.card'); if (c) openListing(c.dataset.id);
});
grid.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('card')) openListing(e.target.dataset.id); });
$('#more').onclick = more;
let tmr; $('#q').addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(apply, 220); });
$('#sForm').addEventListener('submit', e => { e.preventDefault(); apply(); $('#listings').scrollIntoView(); });
document.querySelectorAll('.fbar select,.fmore input,#fFav').forEach(el => el.addEventListener('change', apply));
$('#fBudget').addEventListener('change', () => { const o = $('#fBudget').selectedOptions[0]; if (o.value) setDeal(o.textContent.startsWith('Түрээс') ? '1' : '0'); $('#fMin').value = ''; $('#fMax').value = ''; apply(); });
function showMore(open) { $('#fMoreBox').hidden = !open; $('#moreF').setAttribute('aria-expanded', open); }
$('#moreF').onclick = () => showMore($('#fMoreBox').hidden);
$('#deal').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; setDeal(b.dataset.v); apply(); });
function resetFilters(run = true) { $('#q').value = ''; document.querySelectorAll('.fbar select').forEach(s => s.value = s.id === 'fSort' ? 'new' : ''); document.querySelectorAll('.fmore input[type=number]').forEach(i => i.value = ''); document.querySelectorAll('.fmore input[type=checkbox],#fFav').forEach(i => i.checked = false); setDeal(''); if (run) apply(); }
$('#reset').onclick = () => resetFilters();
const FKEYS = ['q', 'fCat', 'fCity', 'fBudget', 'fRooms', 'fMin', 'fMax', 'fArea', 'fSort'];
function saveFilters() { store.set('mk_f', { d: deal, ...Object.fromEntries(FKEYS.map(k => [k, $('#' + k).value])) }); }
function restoreFilters() { const f = store.get('mk_f', null); if (!f) return; FKEYS.forEach(k => { if (f[k] != null) $('#' + k).value = f[k]; }); if ($('#fSort').value === '') $('#fSort').value = 'new'; setDeal(f.d || ''); if (f.fMin || f.fMax || f.fArea) showMore(true); }

// Дүүргийн м² үнэ
let cityMed = [];
function bars() {
  const g = {}; for (const o of ALL) if (o.ppm && o.prov === 'Улаанбаатар' && o.city) (g[o.city] = g[o.city] || []).push(o.ppm);
  cityMed = Object.entries(g).filter(([, a]) => a.length >= 10).map(([c, a]) => ({ c, m: median(a), n: a.length })).sort((a, b) => b.m - a.m);
  const mx = cityMed[0]?.m || 1;
  $('#bars').innerHTML = cityMed.map(x => `<button class="bar" type="button" data-c="${esc(x.c)}"><span><b>${esc(x.c)}</b> <span class="n">· ${nf.format(x.n)} зар</span></span><div class="tr"><div class="fl" data-w="${(x.m / mx * 100).toFixed(1)}"></div></div><span class="v">${(x.m / 1e6).toFixed(2)} сая ₮/м²</span></button>`).join('') || '<p class="mut">Өгөгдөл хүрэлцэхгүй байна.</p>';
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { document.querySelectorAll('.fl').forEach(f => f.style.width = f.dataset.w + '%'); io.disconnect(); } });
  io.observe($('#bars'));
  $('#bars').addEventListener('click', e => { const b = e.target.closest('.bar'); if (!b) return; resetFilters(false); setDeal('0'); $('#fCat').value = 'apt'; $('#fCity').value = b.dataset.c; apply(); $('#listings').scrollIntoView(); });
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
