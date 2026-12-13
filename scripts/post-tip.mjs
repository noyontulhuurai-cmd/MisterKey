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

const SCHEDULE_DAYS = +(process.env.SCHEDULE_DAYS || 7); // Facebook дээр урьдчилан хуваарьлах хоног
const POST_TIME = process.env.POST_TIME || '09:17';         // Улаанбаатарын цагаар
const addDays = (date, n) => new Date(Date.parse(date) + n * 86400e3).toISOString().slice(0, 10);
const ubDateOf = (iso) => new Date(Date.parse(iso) + 8 * 3600e3).toISOString().slice(0, 10);

function dayNumber(date) {
  if (process.env.DAY) return +process.env.DAY;
  const start = process.env.TIP_START_DATE;
  if (!start) throw new Error('TIP_START_DATE тохируулаагүй байна (ж: 2026-12-01)');
  const diff = Math.round((Date.parse(date) - Date.parse(start)) / 86400e3);
  if (diff < 0) return 0;
  // Баярын өдрүүдэд зөвлөгөө гарахгүй тул дарааллыг тасалдуулахгүйн тулд хасна
  const skipped = holidays.filter(h => h.date >= start && h.date < date).length;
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


function holidayCaption(h) {
  return [
    `🎉${h.title}`,
    ``,
    ...h.letter.flatMap((l, i) => i ? ['', l] : [l]),
    ``,
    `${h.sign} 🔑`,
    ``,
    `🔁 ${h.cta}`,
    `📲 Утас: 9999 1067`,
    ``,
    `${h.tags} #Ноёнтүлхүүр #MrKey #Үлхөдлөххөрөнгө`,
  ].join('\n');
}

// Тухайн өдөр юу нийтлэхийг тодорхойлно
function itemFor(date) {
  const h = process.env.DAY ? null : holidays.find(x => x.date === date);
  if (h) {
    const text = holidayCaption(h);
    return { date, label: 'БАЯР-' + h.key, text, img: `holiday-${h.date}.jpg`, marker: text.split('\n')[0] };
  }
  const d = dayNumber(date);
  if (!d) return null;
  const num = String(d).padStart(3, '0');
  return { date, label: '№' + num, text: caption(d), img: `${num}.jpg`, marker: `Өдрийн зөвлөгөө №${num}` };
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
const get = async (path) => (await fetch(`${GRAPH}/${path}${path.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(FB_PAGE_TOKEN)}`)).json();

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

const todayItem = itemFor(ubToday());
if (!todayItem) { console.log('Эхлэх өдөр болоогүй байна'); process.exit(0); }
console.log(`--- ${todayItem.label} (${todayItem.date}) ---\n${todayItem.text}\n`);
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

// Facebook: нийтлэгдсэн ба хуваарьт постууд
const published = (await get(`${FB_PAGE_ID}/published_posts?fields=id,message,created_time&limit=25`)).data || [];
const schedRes = await get(`${FB_PAGE_ID}/scheduled_posts?fields=id,message,scheduled_publish_time&limit=100`);
if (schedRes.error) console.error('Хуваарьт пост уншиж чадсангүй:', schedRes.error.message);
const scheduled = schedRes.data || [];
const has = (list, marker) => list.find(p => (p.message || '').includes(marker));
console.log(`Facebook-ийн хуваарьт пост: ${scheduled.length}`);
// Өмнө хуваарьлагдсаныг өөрсдийн тэмдэглэлээс ч шалгана (давхардлаас сэргийлэх 2 дахь хамгаалалт)
let schedLog = '';
try { schedLog = await readFile('tips/scheduled.log', 'utf8'); } catch {}
const loggedDates = new Set(schedLog.split('\n').map(l => l.split(' ')[0]).filter(Boolean));

// 1) Өнөөдрийн Facebook пост: хуваарьт пост нийтлэгдсэн эсвэл аль хэдийн байгаа бол давтахгүй
let fbId = '';
const pubToday = published.find(p => (p.message || '').includes(todayItem.marker) && ubDateOf(p.created_time) === todayItem.date);
const schedToday = has(scheduled, todayItem.marker);
if (pubToday) { fbId = pubToday.id; console.log('Facebook — өнөөдрийнх аль хэдийн нийтлэгдсэн', fbId); }
else if (schedToday) { console.log('Facebook — өнөөдрийнх хуваарьт байна, цагтаа гарна'); }
else {
  const fb = await graph(`${FB_PAGE_ID}/photos`, { message: todayItem.text, published: true }, await readFile(`site/tips/${todayItem.img}`));
  fbId = fb.post_id || fb.id; console.log('Facebook ✔', fbId);
}

// 2) Instagram (API нь хуваарь дэмждэггүй тул ажил ажиллах үед нийтэлнэ)
let igId = '';
if (IG_USER_ID) {
  try {
    const media = (await get(`${IG_USER_ID}/media?fields=id,caption,timestamp&limit=10`)).data || [];
    const igToday = media.find(m => (m.caption || '').includes(todayItem.marker) && ubDateOf(m.timestamp) === todayItem.date);
    if (igToday) { igId = igToday.id; console.log('Instagram — өнөөдрийнх аль хэдийн нийтлэгдсэн'); }
    else { const ig = await postInstagram(todayItem.img, todayItem.text); igId = ig.id; console.log('Instagram ✔', igId); }
  } catch (e) { console.error('Instagram ✖', e.message); process.exitCode = 1; }
}

// 3) Ирэх өдрүүдийн Facebook постыг яг ${POST_TIME}-д гарахаар урьдчилан хуваарьлана
for (let i = 1; i <= SCHEDULE_DAYS; i++) {
  const it = itemFor(addDays(ubToday(), i));
  if (!it || has(scheduled, it.marker) || loggedDates.has(it.date)) continue;
  const when = Math.floor(Date.parse(`${it.date}T${POST_TIME}:00+08:00`) / 1000);
  try {
    const img = await readFile(`site/tips/${it.img}`);
    const r = await graph(`${FB_PAGE_ID}/photos`, { message: it.text, published: false, scheduled_publish_time: when }, img);
    console.log(`Хуваарьт ✔ ${it.date} ${POST_TIME} ${it.label}`, r.id);
    await appendFile('tips/scheduled.log', `${it.date} ${it.label} ${r.id}\n`);
  } catch (e) { console.error(`Хуваарьт ✖ ${it.date} ${it.label}:`, e.message); process.exitCode = 1; }
}

// 4) Тэмдэглэл (статистикт ашиглана)
let log = '';
try { log = await readFile('tips/posted.log', 'utf8'); } catch {}
if (fbId && !log.includes(fbId)) await appendFile('tips/posted.log', `${todayItem.date} ${todayItem.label} ${fbId} ${igId}`.trim() + '\n');
