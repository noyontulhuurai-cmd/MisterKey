// remax.mn-ээс Монголын бүх идэвхтэй зарыг татаж, агентын мэдээллийг цэвэрлээд site/data руу бичнэ.
// Ажиллуулах: node scripts/sync.mjs   (тест: node scripts/sync.mjs --fixture scripts/fixture.json)
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const BASE = 'https://www.remax.mn';
const API = BASE + '/search/listing-search/docs/search';
const MY_AGENT_ID = 119082006; // З. Амгалан
const FILTER = 'content/IsFindable eq true and content/IsViewable eq true and content/CountryID eq 119';
const FIELDS = ['MLSID', 'AgentId', 'TransactionTypeUID', 'PropertyTypeUID', 'ListingPrice', 'ListingPriceEuro',
  'ListingCurrency', 'RentalPriceGranularityUID', 'TotalArea', 'LotSize2', 'TotalNumOfRooms', 'NumberOfBedrooms',
  'NumberOfBathrooms', 'FloorLevelNumber', 'NumberOfFloors', 'Province', 'City', 'LocalZone', 'StreetName',
  'YearBuilt', 'OrigListingDate', 'ListingImages', 'ListingDescriptions', 'Location', 'ListingFeatures', 'ContractTypeUID', 'ListingStatusUID', 'MarketStatusUID'];
const OUT = 'site/data';
const BUCKETS = 256;
const HEADERS = {
  'Content-Type': 'application/json',
  'Accept': 'application/json',
  'Origin': BASE,
  'Referer': BASE + '/listings',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36',
};

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function post(body, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(API, { method: 'POST', headers: HEADERS, body: JSON.stringify(body) });
      if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (await r.text()).slice(0, 200));
      return await r.json();
    } catch (e) {
      if (i >= tries) throw e;
      console.warn('retry', i, e.message);
      await sleep(2000 * i);
    }
  }
}

async function fetchAll() {
  const select = FIELDS.map(f => 'content/' + f).join(',');
  const first = await post({ search: '*', filter: FILTER, top: 0, count: true });
  const total = first['@odata.count'];
  console.log('remax.mn нийт:', total);
  const seen = new Map();
  for (let skip = 0; skip < total + 1000; skip += 1000) {
    const j = await post({ search: '*', filter: FILTER, top: 1000, skip, select, orderby: 'content/OrigListingDate desc' });
    const v = j.value || [];
    for (const x of v) if (x.content?.MLSID) seen.set(x.content.MLSID, x.content);
    console.log('  татсан', skip + v.length);
    if (v.length < 1000) break;
    await sleep(400);
  }
  if (seen.size < total * 0.9) throw new Error(`Дутуу татагдлаа: ${seen.size}/${total}`);
  return [...seen.values()];
}

// Монголын агентууд (зарын дэлгэрэнгүйд нэр, утас, оффис харуулах)
const AGENT_API = BASE + '/search/agent-search/docs/search';
async function fetchAgents() {
  const out = {};
  const sel = ['AgentId', 'AgentName', 'AgentPhone', 'OfficeName', 'OfficePhone', 'AgentPhotoId'].map(f => 'content/' + f).join(',');
  try {
    for (let skip = 0; skip < 20000; skip += 1000) {
      const r = await fetch(AGENT_API, { method: 'POST', headers: HEADERS, body: JSON.stringify({ search: '*', filter: 'content/RegionId eq 119', top: 1000, skip, select: sel }) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const v = (await r.json()).value || [];
      for (const { content: a } of v) if (a?.AgentId) out[a.AgentId] = [String(a.AgentName || '').replace(/\s+/g, ' ').trim(), a.AgentPhone || '', a.OfficeName || '', a.OfficePhone || '', a.AgentPhotoId || ''];
      if (v.length < 1000) break;
    }
    console.log('Агент:', Object.keys(out).length);
  } catch (e) { console.warn('Агентын жагсаалт алга:', e.message); }
  return out;
}

async function fetchLookups() {
  const get = async f => (await fetch(BASE + '/locales_v2/mn-MN/' + f, { headers: { 'User-Agent': HEADERS['User-Agent'] } })).json();
  let lk = {};
  try { lk = Object.fromEntries((await get('lookups.json')).map(x => [String(x.ItemName), x.Translation])); } catch (e) { console.warn('lookups алга:', e.message); }
  try { lk.__tr = await get('translate.json'); } catch (e) { console.warn('translate алга:', e.message); lk.__tr = {}; }
  return lk;
}

// --- Цэвэрлэгээ: агент, оффис, утас, холбоос ---
// Монгол утас: 8 оронтой, 6-9-өөр эхэлнэ. "0000"-ээр төгссөн тоо (үнэ) хасагдахгүй.
const PHONE = /(\+?\s?976[\s.-]?)?(?<!\d)(?![6-9]\d[\s.-]?\d{2}[\s.-]?00[\s.-]?00(?!\d))[6-9]\d[\s.-]?\d{2}[\s.-]?\d{2}[\s.-]?\d{2}(?!\d)/g;
const BAD_LINE = /агент|утас|утсаар|холбоо\s*бари|холбогд|залга|phone|call|viber|whatsapp|telegram|wechat|facebook|instagram|fb\b|remax|ре\s?макс|ри\s?макс|брокер|оффис\s*:|имэйл|e-?mail|☎|📞|📱/i;
const URL = /https?:\/\/\S+|www\.\S+|\S+@\S+\.\S+/gi;

export function clean(html) {
  if (!html) return '';
  let t = String(html)
    .replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\r/g, '').replace(/\*\*/g, '');
  const phone1 = new RegExp(PHONE.source), url1 = new RegExp(URL.source, 'i');
  // Холбоо барих мөрийг бүхэлд нь хасна; урт догол мөрөөс зөвхөн утас/холбоосыг арилгана.
  t = t.split('\n').filter(l => {
    const contact = BAD_LINE.test(l) || phone1.test(l) || url1.test(l);
    return !contact || l.length > 120;
  }).map(l => l.replace(/[☎📞📱]/gu, '')).join('\n');
  t = t.replace(URL, '').replace(PHONE, '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n\s*\n+/g, '\n\n');
  return t.trim();
}

const pick = (descs, type) => {
  const all = (descs || []).filter(d => String(d.DescriptionTypeUID) === type);
  return (all.find(d => /mn/i.test(d.ISOLanguageCode || d.LanguageCode)) || all[0] || {}).Description || '';
};

function hash(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % BUCKETS; }
const num = v => (v === null || v === undefined || v === '' || isNaN(+v)) ? null : +v;
// Нийтэд харагдах код: remax-ийн дугаараас (агентын код агуулдаг) гаргасан, буцааж тайлах боломжгүй богино код
const code = id => createHash('sha256').update('mrkey:' + id).digest('base64url').replace(/[-_]/g, '').slice(0, 7).toUpperCase();
const img = f => (f || '').replace(/^L_/, '').replace(/\.jpg$/i, '');

export function transform(list, lk) {
  // Валют хөрвүүлэх ханш: MNT зарын ListingPrice/ListingPriceEuro медиан
  const rates = list.filter(c => c.ListingCurrency === 'MNT' && c.ListingPriceEuro > 0).map(c => c.ListingPrice / c.ListingPriceEuro).sort((a, b) => a - b);
  const eurToMnt = rates.length ? rates[rates.length >> 1] : 3960;
  const tr = lk.__tr || {};
  // Санхүүгийн нөхцөлийн онцлогуудыг remax буруу орчуулсан тул хасна
  const SKIP_F = /Needs Redevelopment|Needs Renovation|No Co-Maker Loan/;
  const feat = fs => (fs || []).filter(f => !SKIP_F.test(f.FeatureName)).map(f => tr[f.FeatureName] || String(f.FeatureName || '').replace(/^PropertyFeatures_/, '')).filter(Boolean).slice(0, 24);
  const types = {}, rows = [], details = Array.from({ length: BUCKETS }, () => ({}));
  for (const c of list) {
    const id = code(c.MLSID);
    const imgs = (c.ListingImages || []).slice().sort((a, b) => (+a.Order) - (+b.Order)).map(i => img(i.FileName)).filter(Boolean);
    const desc = clean(pick(c.ListingDescriptions, '629') || pick(c.ListingDescriptions, '5685'));
    const loc = clean(pick(c.ListingDescriptions, '3139'));
    let title = clean(pick(c.ListingDescriptions, '1113')).split('\n')[0];
    if (!title) title = desc.split('\n')[0];
    title = title.replace(/^[^\p{L}\p{N}]+/u, '').slice(0, 90);
    const pt = c.PropertyTypeUID;
    if (pt != null && !types[pt]) types[pt] = lk[String(pt)] || ('Төрөл ' + pt);
    const price = c.ListingCurrency === 'MNT' ? c.ListingPrice : Math.round((c.ListingPriceEuro || 0) * eurToMnt);
    const rent = c.TransactionTypeUID === 260 ? 1 : 0;
    const coords = c.Location?.coordinates || [];
    rows.push([
      id, rent, pt ?? 0, price || 0,
      num(c.TotalArea) || num(c.LotSize2), num(c.TotalNumOfRooms), num(c.FloorLevelNumber), num(c.NumberOfFloors),
      c.Province || '', c.City || '', c.LocalZone || '', (c.StreetName || '').trim(),
      num(c.YearBuilt), c.OrigListingDate || 0, imgs[0] || '', imgs.length,
      c.AgentId === MY_AGENT_ID ? 1 : 0, title,
      coords[1] ? +(+coords[1]).toFixed(5) : null, coords[0] ? +(+coords[0]).toFixed(5) : null,
      rent ? 'сар' : '', 0, c.AgentId || 0, c.ContractTypeUID === 25 ? 1 : 0, c.MLSID, c.ListingStatusUID || 160, c.MarketStatusUID === 5521 ? -1 : 0, 0, 0, c.ListingCurrency && c.ListingCurrency !== 'MNT' ? (c.ListingPrice || 0) : 0, // 0 = идэвхтэй; remax.mn-ийн хугацааны шошго буруу байдаг тул бүх түрээсийг сараар харуулна
    ]);
    details[hash(id)][id] = { d: desc.slice(0, 4000), l: loc.slice(0, 1500), i: imgs, b: num(c.NumberOfBedrooms), w: num(c.NumberOfBathrooms), f: feat(c.ListingFeatures) };
  }
  rows.sort((a, b) => b[13] - a[13]);
  return { types, rows, details };
}

const COLS = ['id', 'rent', 'type', 'price', 'area', 'rooms', 'floor', 'floors', 'prov', 'city', 'zone', 'complex', 'year', 'listed', 'img', 'imgs', 'mine', 'title', 'lat', 'lng', 'per', 'gone', 'ag', 'ex', 'mls', 'st', 'pd', 'pdt', 'fs', 'np'];
const GONE = COLS.indexOf('gone');
const KEEP_DAYS = 180; // идэвхгүй болсон зарыг хэдэн хоног хадгалах
const PREV_URL = process.env.PREV_URL || 'https://noyontulhuurai-cmd.github.io/MisterKey/data/';

// Зах зээлийн сарын агшин (дүүрэг/хороо/хотхоны м²-ийн медиан) — өмнөх сартай харьцуулахад
const MKT = { apt: /орон сууц|апартмент|студи|пентхаус|дуплекс|condo|apartment/i, house: /хаус|амины|вилла|таун|house|villa/i };
function marketSnap(rows, types) {
  const ix = c => COLS.indexOf(c), g = {};
  const add = (k, v) => (g[k] = g[k] || []).push(v);
  for (const r of rows) {
    if (r[ix('gone')] || [167, 168, 169].includes(r[ix('st')])) continue;
    const area = r[ix('area')], price = r[ix('price')]; if (!(area >= 10 && price > 0)) continue;
    const tn = types[r[ix('type')]] || ''; const cat = MKT.apt.test(tn) ? 'apt' : MKT.house.test(tn) ? 'house' : null; if (!cat) continue;
    const d = r[ix('rent')] ? 'r' : 's', v = price / area, city = r[ix('city')], zone = r[ix('zone')], cx = String(r[ix('complex')] || '').toLowerCase().trim();
    if (city) add(`${d}|${cat}|${city}`, v);
    if (city && zone) add(`${d}|${cat}|${city}|${zone}`, v);
    if (cx) add(`${d}|${cat}|#${cx}`, v);
  }
  const med = a => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  return Object.fromEntries(Object.entries(g).map(([k, a]) => [k, [Math.round(med(a)), a.length]]));
}

// Өмнөх байршуулалтыг татна (идэвхгүй зарын түүх хадгалахад)
async function loadPrev(src) {
  const get = async f => {
    if (/^https?:/.test(src)) { const r = await fetch(src + f + '?t=' + Date.now()); if (!r.ok) throw new Error(f + ' HTTP ' + r.status); return r.json(); }
    return JSON.parse(await readFile(src + f, 'utf8'));
  };
  const meta = await get('listings.json');
  const details = await Promise.all(Array.from({ length: meta.buckets || BUCKETS }, (_, i) => get(`d/${i}.json`).catch(() => ({}))));
  return { meta, details };
}

// remax.mn-ээс алга болсон зарыг "идэвхгүй" болгон үлдээнэ
function mergeHistory(rows, details, types, prev) {
  const now = Math.floor(Date.now() / 1000);
  const cur = new Set(rows.map(r => r[0]));
  const pc = Object.fromEntries((prev.meta.cols || []).map((c, i) => [c, i]));
  // Үнийн бууралт: өмнөх байршуулалтын үнэтэй харьцуулна
  const PR = COLS.indexOf('price'), PD = COLS.indexOf('pd'), PDT = COLS.indexOf('pdt');
  const pmap = new Map((prev.meta.rows || []).map(r => [r[pc.id], r]));
  let drops = 0;
  const FS = COLS.indexOf('fs'), LI = COLS.indexOf('listed');
  for (const r of rows) {
    const p = pmap.get(r[0]);
    // анх харагдсан хугацаа: шинэ зар бол одоо, өмнө байсан бол хуучнаа (хуучин өгөгдөлд байхгүй бол зарласан огноо)
    r[FS] = p ? (pc.fs != null && p[pc.fs] ? p[pc.fs] : (r[LI] || now)) : now;
    if (!p) continue;
    const pPrice = p[pc.price], pPd = pc.pd != null ? p[pc.pd] : 0, pPdt = pc.pdt != null ? p[pc.pdt] : 0;
    // Валютаар (USD гэх мэт) үнэлсэн зар: ханшийн хэлбэлзлийг бууралт гэж тоолохгүй — өөрийн валютаар нь харьцуулна
    const NP = COLS.indexOf('np'), cNp = r[NP], pNp = pc.np != null ? p[pc.np] : null;
    const fell = cNp ? (pNp > 0 && cNp < pNp * 0.995) : (!pNp && r[PR] > 0 && pPrice > 0 && r[PR] < pPrice * 0.995);
    if (cNp && !(pNp > 0)) { if (pPd > 0 && r[PR] < pPd) { r[PD] = pPd; r[PDT] = pPdt; } continue; }
    if (fell) { r[PD] = Math.max(pPd > 0 ? pPd : 0, pPrice); r[PDT] = now; drops++; }
    else if (pPd > 0 && r[PR] > 0 && r[PR] < pPd) { r[PD] = pPd; r[PDT] = pPdt; }
    else if (pPd === -1 && r[PD] !== -1 && r[PR] === pPrice) { r[PD] = -1; r[PDT] = pPdt; }
  }
  console.log(`Үнэ буурсан (энэ удаа): ${drops}, нийт: ${rows.filter(r => r[PD]).length}`);
  let added = 0, dropped = 0;
  for (const pr of prev.meta.rows || []) {
    const id = pr[pc.id];
    if (cur.has(id)) continue;
    const row = COLS.map(c => pc[c] != null ? pr[pc[c]] : (c === 'gone' ? 0 : null));
    if (!row[GONE]) row[GONE] = now;
    if (now - row[GONE] > KEEP_DAYS * 86400) { dropped++; continue; }
    if (row[2] != null && !types[row[2]] && prev.meta.types?.[row[2]]) types[row[2]] = prev.meta.types[row[2]];
    const d = prev.details.map(b => b[id]).find(Boolean);
    if (d) details[hash(id)][id] = d;
    rows.push(row); cur.add(id); added++;
  }
  console.log(`Түүх: ${added} идэвхгүй зар хадгаллаа, ${dropped} хуучирсныг хаслаа`);
}

async function main() {
  const fx = process.argv.indexOf('--fixture');
  let list, lk, agents = {};
  if (fx > 0) {
    const f = JSON.parse(await readFile(process.argv[fx + 1], 'utf8'));
    list = f.value.map(v => v.content); lk = { ...(f.lookups || {}), __tr: f.translate || {} }; agents = f.agents || {};
  } else {
    [list, lk, agents] = await Promise.all([fetchAll(), fetchLookups(), fetchAgents()]);
  }
  const { types, rows, details } = transform(list, lk);
  const pi = process.argv.indexOf('--prev');
  const prevSrc = pi > 0 ? process.argv[pi + 1] : (fx > 0 ? null : PREV_URL);
  if (prevSrc) {
    try { mergeHistory(rows, details, types, await loadPrev(prevSrc)); }
    catch (e) {
      // Анхны удаа (өмнөх өгөгдөл байхгүй) бол үргэлжлүүлнэ; бусад үед түүх алдагдахаас сэргийлж зогсоно
      if (/HTTP 404/.test(e.message) || process.env.ALLOW_NO_PREV) console.warn('Өмнөх өгөгдөл алга, түүхгүй үргэлжлүүлнэ:', e.message);
      else throw new Error('Өмнөх өгөгдлийг татаж чадсангүй: ' + e.message);
    }
  }
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT + '/d', { recursive: true });
  const updated = new Date().toISOString();
  const active = rows.filter(r => !r[GONE]).length;
  // Зах зээлийн сар бүрийн агшин (сар дуустал дарж бичнэ → сарын эцсийн дүн үлдэнэ)
  let market = { months: {} };
  if (prevSrc) { try { market = /^https?:/.test(prevSrc) ? await (await fetch(prevSrc + 'market.json?t=' + Date.now())).json() : JSON.parse(await readFile(prevSrc + 'market.json', 'utf8')); } catch { market = { months: {} }; } }
  const ub = new Date(Date.now() + 8 * 3600e3), mk = ub.toISOString().slice(0, 7);
  market.months = market.months || {}; market.months[mk] = marketSnap(rows, types);
  for (const k of Object.keys(market.months).sort().slice(0, -14)) delete market.months[k];
  market.updated = new Date().toISOString();
  await writeFile(OUT + '/listings.json', JSON.stringify({ updated, count: rows.length, active, buckets: BUCKETS, cols: COLS, types, rows }));
  await Promise.all(details.map((d, i) => writeFile(`${OUT}/d/${i}.json`, JSON.stringify(d))));
  // Зөвхөн зарт хамаатай агентууд
  const AG = COLS.indexOf('ag'), used = {};
  for (const r of rows) { const a = r[AG]; if (a && agents[a]) used[a] = agents[a]; }
  await writeFile(OUT + '/agents.json', JSON.stringify(used));
  await writeFile(OUT + '/market.json', JSON.stringify(market));
  console.log(`Бичлээ: ${rows.length} зар (${active} идэвхтэй), ${updated}`);
  // Шалгалт: цэвэрлэсний дараа утас шиг тоо үлдсэн эсэх
  const left = /(?<!\d)[6-9]\d{3}[\s.-]?\d{4}(?!\d)/;
  let bad = 0, ex = [];
  for (const d of details) for (const k in d) { const t = d[k].d + '\n' + d[k].l; const m = t.match(left); if (m && !/0000$/.test(m[0].replace(/\D/g, ''))) { bad++; if (ex.length < 5) ex.push(k + ': …' + t.slice(Math.max(0, m.index - 30), m.index + 15).replace(/\n/g, ' ')); } }
  for (const r of rows) if (left.test(r[17])) bad++;
  console.log(`Шалгалт: утас шиг тоотой ${bad} бичлэг`, ex);
  const size = JSON.stringify(rows).length;
  console.log(`listings.json ≈ ${(size / 1e6).toFixed(1)} MB`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e); process.exit(1); });
