// Нийтлэгдсэн зөвлөгөө бүрийн хандалт, reaction, сэтгэгдэл, шэйрийг цуглуулж tips/stats.json-д хадгална.
// tips/posted.log мөр бүр: "YYYY-MM-DD №NNN <fb_post_id> [ig_media_id]"
// Эрх дутвал (read_insights, instagram_manage_insights) тухайн хэмжүүрийг алгасна.
import { readFile, writeFile } from 'node:fs/promises';

const V = process.env.GRAPH_VERSION || 'v23.0';
const GRAPH = `https://graph.facebook.com/${V}`;
let TOKEN = process.env.FB_PAGE_TOKEN;
if (!TOKEN) { console.log('FB_PAGE_TOKEN алга — алгаслаа'); process.exit(0); }

const get = async (path) => {
  const r = await fetch(`${GRAPH}/${path}${path.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(TOKEN)}`);
  return r.json();
};

// Хэрэглэгчийн token байвал Page token руу шилжинэ
const acc = await get('me/accounts?fields=id,name,access_token');
if (!acc.error && acc.data && acc.data.length) {
  const pg = acc.data.find(p => /mister\s*key/i.test(p.name)) || acc.data[0];
  TOKEN = pg.access_token;
}

const groups = JSON.parse(await readFile('tips/tips.json', 'utf8'));
// Page-ийн постуудын шэйр, reaction, сэтгэгдлийг нэг дор (pages_read_engagement эрхээр) авна
const pageId = (await get('me?fields=id')).id;
const fbMap = {};
let next = `${pageId}/published_posts?fields=id,shares,reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0)&limit=100`;
for (let i = 0; i < 5 && next; i++) {
  const r = await get(next);
  if (r.error) { console.error('published_posts:', r.error.message); break; }
  for (const p of r.data || []) fbMap[p.id] = p;
  next = r.paging && r.paging.next ? r.paging.next.replace(/^https:\/\/graph\.facebook\.com\/v[\d.]+\//, '').replace(/&?access_token=[^&]*/, '') : null;
}
let log = '';
try { log = await readFile('tips/posted.log', 'utf8'); } catch { process.exit(0); }

const stats = {};
for (const line of log.trim().split('\n')) {
  const [date, numStr, fbId, igId] = line.trim().split(/\s+/);
  if (!fbId || !numStr.startsWith('№')) continue;
  const d = parseInt(numStr.replace('№', ''), 10);
  const g = groups[(d - 1) % groups.length];
  const tip = g.tips[Math.floor((d - 1) / groups.length) % g.tips.length];
  const row = { date, day: d, cat: g.cat, title: tip.t.replace('|', ' '), fb: {}, ig: {} };

  const p = fbMap[fbId] || { error: { message: 'жагсаалтад олдсонгүй' } };
  if (!p.error) {
    row.fb.shares = p.shares ? p.shares.count : 0;
    row.fb.reactions = p.reactions ? p.reactions.summary.total_count : 0;
    row.fb.comments = p.comments ? p.comments.summary.total_count : 0;
  } else row.fb.error = p.error.message;

  const ins = await get(`${fbId}/insights?metric=post_impressions_unique,post_clicks`);
  if (!ins.error && ins.data) for (const m of ins.data) row.fb[m.name] = m.values?.[0]?.value ?? null;

  if (igId) {
    const m = await get(`${igId}?fields=like_count,comments_count`);
    if (!m.error) { row.ig.likes = m.like_count; row.ig.comments = m.comments_count; }
    const mi = await get(`${igId}/insights?metric=reach,saved,shares`);
    if (!mi.error && mi.data) for (const x of mi.data) row.ig[x.name] = x.values?.[0]?.value ?? x.total_value?.value ?? null;
  }
  // Нэгтгэсэн оноо: шэйр, хадгалалт хамгийн их жинтэй
  row.score = (row.fb.shares || 0) * 5 + (row.ig.shares || 0) * 5 + (row.ig.saved || 0) * 4 +
              (row.fb.comments || 0) * 3 + (row.ig.comments || 0) * 3 + (row.fb.reactions || 0) + (row.ig.likes || 0);
  stats[`№${String(d).padStart(3, '0')}_${date}`] = row;
}

await writeFile('tips/stats.json', JSON.stringify({ updated: new Date().toISOString(), posts: stats }, null, 1));
const top = Object.values(stats).sort((a, b) => b.score - a.score).slice(0, 5);
console.log('Шилдэг 5:', top.map(r => `№${r.day} ${r.cat} (${r.score})`).join(' | '));
