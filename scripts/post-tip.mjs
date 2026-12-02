// Өдрийн зөвлөгөөний постерыг Facebook Page (болон Instagram) руу автоматаар нийтэлнэ.
// Орчны хувьсагч (GitHub → Settings → Secrets and variables → Actions):
//   FB_PAGE_ID, FB_PAGE_TOKEN       — заавал (Page-ийн хугацаагүй access token)
//   IG_USER_ID                      — Instagram-д давхар нийтлэх бол (сонголттой)
//   TIP_START_DATE                  — №001 нийтлэгдэх өдөр, ж: 2026-12-01 (Variables)
//   PUBLIC_BASE                     — постер зургийн нийтийн хаяг (Instagram-д хэрэгтэй)
//   DAY                             — гараар тодорхой өдрийн дугаар нийтлэх (сонголттой)
//   DRY_RUN=1                       — нийтлэхгүй, зөвхөн текстийг харуулна
import { readFile, appendFile } from 'node:fs/promises';

const V = process.env.GRAPH_VERSION || 'v23.0';
const GRAPH = `https://graph.facebook.com/${V}`;
let { FB_PAGE_ID, FB_PAGE_TOKEN, IG_USER_ID } = process.env;
const PUBLIC_BASE = (process.env.PUBLIC_BASE || 'https://noyontulhuurai-cmd.github.io/MisterKey').replace(/\/$/, '');
const DRY = process.env.DRY_RUN === '1';

const HASHTAGS = '#Үлхөдлөххөрөнгө #Ноёнтүлхүүр #Noyontulkhuur #realestate #MrKey #оронсууц #өдрийнзөвлөгөө';

const groups = JSON.parse(await readFile('tips/tips.json', 'utf8'));
let holidays = [];
try { holidays = JSON.parse(await readFile('tips/holidays.json', 'utf8')); } catch {}
const today = process.env.TODAY || null; // туршилтад: TODAY=2026-12-29
const total = groups.reduce((s, g) => s + g.tips.length, 0);

// Улаанбаатарын өнөөдрийн огноо (UTC+8)
const ubToday = () => process.env.TODAY || new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);

function dayNumber() {
  if (process.env.DAY) return +process.env.DAY;
  const start = process.env.TIP_START_DATE;
  if (!start) throw new Error('TIP_START_DATE тохируулаагүй байна (ж: 2026-12-01)');
  const diff = Math.round((Date.parse(ubToday()) - Date.parse(start)) / 86400e3);
  if (diff < 0) { console.log('Эхлэх өдөр болоогүй байна:', start); process.exit(0); }
  // Баярын өдрүүдэд зөвлөгөө гарахгүй тул дарааллыг тасалдуулахгүйн тулд хасна
  const skipped = holidays.filter(h => h.date >= start && h.date < ubToday()).length;
  return ((diff - skipped) % total) + 1; // 35 хоногийн дараа №001-ээс дахин эхэлнэ
}

function caption(d) {
  const g = groups[(d - 1) % groups.length];
  const tip = g.tips[Math.floor((d - 1) / groups.length)];
  const num = String(d).padStart(3, '0');
  return [
    `📌${g.cat} — Өдрийн зөвлөгөө №${num}`,
    ``,
    `💡${tip.t.replace('|', ' ')}`,
    ...tip.p.map(x => `▪️${x}`),
    ``,
    `📖${tip.e || ''}`,
    ``,
    `💾 Хадгалаад аваарай`,
    `🔁 Байр сонирхож буй найздаа шэйрлээд, таг хийгээрэй`,
    `➕ Өдөр бүрийн зөвлөгөөг алгасахгүй бол дагаарай`,
    ``,
    `🔑 Ноён Түлхүүр · Mr. Key`,
    `📲 Утас: 9999 1067`,
    ``,
    `${HASHTAGS} ${g.tag}`,
  ].join('\n');
}

async function graph(path, params, file) {
  const body = new FormData();
  for (const [k, v] of Object.entries(params)) body.append(k, String(v));
  if (file) body.append('source', new Blob([file], { type: 'image/jpeg' }), 'poster.jpg');
  body.append('access_token', FB_PAGE_TOKEN);
  const r = await fetch(`${GRAPH}/${path}`, { method: 'POST', body });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(`${path}: ${JSON.stringify(j.error || j)}`);
  return j;
}

// Өнөөдөр энэ дугаар аль хэдийн нийтлэгдсэн эсэх (давхар постоос сэргийлнэ)
async function alreadyPosted(marker) {
  const u = `${GRAPH}/${FB_PAGE_ID}/published_posts?fields=message,created_time&limit=10&access_token=${encodeURIComponent(FB_PAGE_TOKEN)}`;
  const j = await (await fetch(u)).json();
  return (j.data || []).some(p => (p.message || '').includes(marker)
    && new Date(Date.parse(p.created_time) + 8 * 3600e3).toISOString().slice(0, 10) === ubToday());
}

async function postInstagram(imgName, text) {
  const image_url = `${PUBLIC_BASE}/tips/${imgName}`;
  const { id } = await graph(`${IG_USER_ID}/media`, { image_url, caption: text });
  for (let i = 0; i < 20; i++) { // зураг боловсруулагдахыг хүлээнэ
    const s = await (await fetch(`${GRAPH}/${id}?fields=status_code&access_token=${encodeURIComponent(FB_PAGE_TOKEN)}`)).json();
    if (s.status_code === 'FINISHED') break;
    if (s.status_code === 'ERROR') throw new Error('Instagram зураг боловсруулж чадсангүй');
    await new Promise(r => setTimeout(r, 3000));
  }
  return graph(`${IG_USER_ID}/media_publish`, { creation_id: id });
}

const holiday = process.env.DAY ? null : holidays.find(h => h.date === ubToday());
if (holiday) {
  const [a, b] = holiday.title.split('|');
  const text = [
    `🎉${a} ${b || ''}`.trim(),
    ``,
    holiday.sub,
    `✨${holiday.wish}`,
    ``,
    `🔁 ${holiday.cta}`,
    ``,
    `🔑 Ноён Түлхүүр · Mr. Key`,
    `📲 Утас: 9999 1067`,
    ``,
    `${holiday.tags} #Ноёнтүлхүүр #MrKey #Үлхөдлөххөрөнгө`,
  ].join('\n');
  globalThis.__holidayText = text;
}
const d = holiday ? 0 : dayNumber();
const num = holiday ? 'BAYR' : String(d).padStart(3, '0');
const text = holiday ? globalThis.__holidayText : caption(d);
const imgName = holiday ? `holiday-${holiday.date}.jpg` : `${num}.jpg`;
const marker = holiday ? text.split('\n')[0] : `Өдрийн зөвлөгөө №${num}`;
console.log(`--- ${holiday ? 'Баяр ' + holiday.date : '№' + num} ---\n${text}\n`);
if (!FB_PAGE_TOKEN) { if (DRY) process.exit(0); throw new Error('FB_PAGE_TOKEN secret дутуу'); }

// Token-оос Page-ийг автоматаар тодорхойлно (хэрэглэгчийн token бол Page token-ыг нь авна)
async function resolvePage() {
  const get = async (path) => (await fetch(`${GRAPH}/${path}${path.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(FB_PAGE_TOKEN)}`)).json();
  const acc = await get('me/accounts?fields=id,name,access_token,instagram_business_account&limit=100');
  if (!acc.error && Array.isArray(acc.data) && acc.data.length) {
    const pg = acc.data.find(p => p.id === FB_PAGE_ID) || acc.data.find(p => /mister\s*key/i.test(p.name)) || acc.data[0];
    FB_PAGE_ID = pg.id; FB_PAGE_TOKEN = pg.access_token;
    if (!IG_USER_ID && pg.instagram_business_account) IG_USER_ID = pg.instagram_business_account.id;
    return pg.name + ' (хэрэглэгчийн token-оор)';
  }
  const me = await get('me?metadata=1&fields=id,name');
  if (me.error) throw new Error('Token ✖ ' + me.error.message);
  const cat = await get('me?fields=category'); // зөвхөн Page-д category талбар байдаг
  if (cat.error || !cat.category) {
    throw new Error(`Token ✖ Энэ бол "${me.name}" хэрэглэгчийн token, Page-ийн эрхгүй байна. ` +
      `me/accounts: ${acc.error ? acc.error.message : 'Page олдсонгүй (pages_show_list, pages_manage_posts эрх хэрэгтэй)'}`);
  }
  FB_PAGE_ID = me.id;
  const ig = await get(`${me.id}?fields=instagram_business_account`);
  if (!IG_USER_ID && ig.instagram_business_account) IG_USER_ID = ig.instagram_business_account.id;
  return me.name;
}
const pageName = await resolvePage();
console.log(`Token ✔ Page: ${pageName}${IG_USER_ID ? ' · Instagram холбогдсон' : ''}`);
if (DRY) process.exit(0);

if (await alreadyPosted(marker)) { console.log('Өнөөдөр аль хэдийн нийтлэгдсэн — алгаслаа'); process.exit(0); }

const img = await readFile(`site/tips/${imgName}`);
const fb = await graph(`${FB_PAGE_ID}/photos`, { message: text, published: true }, img);
console.log('Facebook ✔', fb.post_id || fb.id);

let igId = '';
if (IG_USER_ID) {
  try { const ig = await postInstagram(imgName, text); igId = ig.id; console.log('Instagram ✔', ig.id); }
  catch (e) { console.error('Instagram ✖', e.message); process.exitCode = 1; }
}
await appendFile('tips/posted.log', `${ubToday()} ${holiday ? 'БАЯР-' + holiday.key : '№' + num} ${fb.post_id || fb.id} ${igId}`.trim() + '\n');
