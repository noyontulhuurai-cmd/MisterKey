// Microsoft To Do → харилцагчийн хүсэлт → шинэ зартай тулгах → To Do сануулгаар (push) мэдэгдэх.
// Синкийн дараа ажиллана. Мөр бүр: "bzd 2 uruu 100-200", "HUD 3uruu 1,5-2 say rent" гэх мэт.
// Нэвтрэх токен шифрлэгдсэн (AES-256-GCM, ENC_KEY нууц түлхүүрээр) data/ms.enc файлд хадгалагдана.
import fs from 'node:fs';
import crypto from 'node:crypto';

const ROOT = new URL('..', import.meta.url).pathname;
const DATA = ROOT + 'site/data/';
const SITE = process.env.SITE_URL || 'https://noyontulhuurai-cmd.github.io/MisterKey/';
const PREV = process.env.PREV_URL || SITE + 'data/';
const CLIENT = (process.env.MS_CLIENT_ID || (fs.existsSync(ROOT + 'scripts/ms-client.txt') ? fs.readFileSync(ROOT + 'scripts/ms-client.txt', 'utf8') : '')).trim();
const KEY = process.env.ENC_KEY ? crypto.createHash('sha256').update(process.env.ENC_KEY).digest() : null;
const LOGIN = process.env.MS_LOGIN === 'true';
const AUTH = 'https://login.microsoftonline.com/consumers/oauth2/v2.0/';
const SCOPE = 'Tasks.ReadWrite offline_access';
const G = 'https://graph.microsoft.com/v1.0';
const SUM = process.env.GITHUB_STEP_SUMMARY;
const log = (...a) => { console.log(...a); if (SUM) fs.appendFileSync(SUM, a.join(' ') + '\n\n'); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const H = s => crypto.createHash('sha256').update('mk-todo:' + s).digest('base64url').slice(0, 12);

const enc = txt => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', KEY, iv); const d = Buffer.concat([c.update(txt, 'utf8'), c.final()]); return Buffer.concat([iv, c.getAuthTag(), d]).toString('base64'); };
const dec = b64 => { const b = Buffer.from(b64, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', KEY, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'); };
const prevFile = async n => { try { const r = await fetch(PREV + n + '?t=' + Date.now()); return r.ok ? await r.text() : null; } catch { return null; } };
const form = async (u, p) => (await fetch(AUTH + u, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(p) })).json();

async function deviceLogin() {
  const d = await form('devicecode', { client_id: CLIENT, scope: SCOPE });
  if (!d.device_code) throw new Error('devicecode: ' + JSON.stringify(d));
  log(`## 🔑 Microsoft To Do холбох\n\n1. ${d.verification_uri} хаягийг нээ\n2. Код: **${d.user_code}**\n3. To Do-той бүртгэлээрээ нэвтэрч зөвшөөр (${Math.round(d.expires_in / 60)} минутын дотор)`);
  const end = Date.now() + d.expires_in * 1000;
  while (Date.now() < end) {
    await sleep((d.interval || 5) * 1000);
    const t = await form('token', { client_id: CLIENT, grant_type: 'urn:ietf:params:oauth:grant-type:device_code', device_code: d.device_code });
    if (t.access_token) { log('✅ To Do холбогдлоо'); return t; }
    if (t.error && t.error !== 'authorization_pending' && t.error !== 'slow_down') throw new Error(t.error_description || t.error);
  }
  throw new Error('Код хугацаа дууссан');
}

// ---- Сайтын ижил тулгах логик (app.js-ээс шууд авна → нэг эх үүсвэр) ----
let LG;
function loadLogic() {
  const src = fs.readFileSync(ROOT + 'site/app.js', 'utf8');
  const cut = (a, b) => { const i = src.indexOf(a); const j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error('app.js: ' + a); return src.slice(i, j); };
  const code = [cut('const norm =', '\n'), cut('const CATS =', 'const catOf'), cut('const catOf', '\n'), cut('const S0 =', '\n'), cut('const CYR2LAT', "$('#aiForm')")].join('\n');
  return LG = new Function(code + '\nreturn { norm, CATS, catOf, S0, parseReq, skel };')();
}

function buildListings(L) {
  const j = JSON.parse(fs.readFileSync(DATA + 'listings.json', 'utf8'));
  const C = Object.fromEntries(j.cols.map((c, i) => [c, i]));
  return j.rows.map(r => {
    const o = {}; for (const k in C) o[k] = r[C[k]];
    o.tname = j.types[o.type] || ''; o.cat = L.catOf(o.tname); o.ub = o.prov === 'Улаанбаатар';
    o.act = !o.gone && ![167, 168, 169].includes(o.st); o.drop = !!o.pd && o.act; o.fs = o.fs || o.listed || 0;
    o.rm = o.rooms ? (o.rooms >= 5 ? '5' : String(o.rooms)) : null;
    o.s = L.norm([o.title, o.complex, o.city, o.zone, o.prov, o.tname, o.id, o.mls || '', o.rooms ? o.rooms + ' өрөө' : ''].join(' '));
    return o;
  });
}
function match(ALL, S, norm, L = LG) {
  const toks = S.q ? norm(S.q).split(' ') : [];
  const pmin = (+S.pmin || 0) * 1e6, pmax = (+S.pmax || 0) * 1e6 || Infinity, amin = +S.amin || 0, amax = +S.amax || Infinity;
  const cats = new Set(S.cats), cities = new Set(S.cities), rooms = new Set(S.rooms), zones = new Set(S.zones);
  return ALL.filter(o => o.act && (S.deal === '' || o.rent === +S.deal) && (!cats.size || cats.has(o.cat))
    && (!cities.size || cities.has(o.ub ? o.city : '__rural')) && (!zones.size || zones.has(o.city + '|' + o.zone)) && (!rooms.size || rooms.has(o.rm))
    && (!S.loc?.length || S.loc.some(w => (o.sk ??= L.skel(o.s)).includes(w))) && (!S.drop || o.drop) && o.price >= pmin && o.price <= pmax && (!S.amin && !S.amax || (o.area >= amin && o.area <= amax)) && toks.every(w => o.s.includes(w)));
}
// Хүсэлт мөн эсэх: дүүрэг/өрөө + тоо заавал байх (бусад энгийн даалгаврыг алгасна)
const isReq = (t, S) => /\d/.test(t) && (S.cities.length || S.rooms.length) && (S.pmax || S.pmin || S.rooms.length);
const fmtP = (o) => o.price >= 1e9 ? (o.price / 1e9).toFixed(2).replace(/\.?0+$/, '') + ' тэрбум' : Math.round(o.price / 1e5) / 10 + ' сая';
const line = o => `${o.rooms ? o.rooms + 'ө · ' : ''}${[o.city, o.zone].filter(Boolean).join(' ')}${o.complex ? ' · ' + o.complex : ''} · ${fmtP(o)}${o.rent ? '/сар' : ''}${o.area ? ' · ' + o.area + 'м²' : ''}`;
const link = (L, title) => SITE + '?s=' + L.slice(0, 25).map(o => o.id).join(',') + '&t=' + encodeURIComponent(title);

async function main() {
  if (!CLIENT || !KEY) { log('To Do: MS_CLIENT_ID эсвэл ENC_KEY тохируулаагүй — алгаслаа'); return; }
  let tok = null, prevEnc = null;
  if (!LOGIN) {
    const e = prevEnc = await prevFile('ms.enc');
    if (e) {
      try { tok = await form('token', { client_id: CLIENT, grant_type: 'refresh_token', refresh_token: dec(e.trim()), scope: SCOPE }); if (!tok.access_token) { log('To Do токен шинэчилж чадсангүй: ' + (tok.error_description || tok.error)); tok = null; } }
      catch (er) { log('To Do токен тайлж чадсангүй: ' + er.message); }
    }
  }
  if (!tok && !LOGIN && prevEnc) fs.writeFileSync(DATA + 'ms.enc', prevEnc); // түр алдаа бол хуучныг хадгална
  if (!tok) { if (!LOGIN) { log('To Do холбогдоогүй байна — Actions → "Зар татах" → Run workflow → "To Do холбох" сонгоод ажиллуулна уу'); return; } tok = await deviceLogin(); }
  fs.writeFileSync(DATA + 'ms.enc', enc(tok.refresh_token));
  const api = async (p, o = {}) => { const r = await fetch(G + p, { ...o, headers: { authorization: 'Bearer ' + tok.access_token, 'content-type': 'application/json', ...(o.headers || {}) } }); if (!r.ok) throw new Error(p + ' ' + r.status + ' ' + (await r.text()).slice(0, 200)); return r.status === 204 ? {} : r.json(); };

  const L = loadLogic(), ALL = buildListings(L);
  const prevState = JSON.parse((await prevFile('todo.json')) || '{}'); const state = { t: Math.floor(Date.now() / 1000), tasks: { ...(prevState.tasks || {}) } };
  const save = () => fs.writeFileSync(DATA + 'todo.json', JSON.stringify(state));
  try {
  const lists = (await api('/me/todo/lists')).value.filter(l => l.wellknownListName === 'defaultList' || /харилцагч|хүсэлт|client|buyer/i.test(l.displayName));
  let nReq = 0, nNotif = 0;
  for (const l of lists) {
    let url = `/me/todo/lists/${l.id}/tasks?$filter=status ne 'completed'&$top=100&$select=id,title,body`;
    const tasks = [];
    while (url) { const r = await api(url); tasks.push(...r.value); url = r['@odata.nextLink'] ? r['@odata.nextLink'].replace(G, '') : null; }
    for (const t of tasks) {
      const title = (t.title || '').trim(), { s: S, got } = L.parseReq(title);
      if (!isReq(title, S)) continue;
      nReq++;
      const k = H(t.id + '|' + title), prev = prevState.tasks?.[k];
      const M = match(ALL, S, L.norm).sort((a, b) => b.fs - a.fs);
      let note = null;
      if (!prev) note = M.length ? `✓ Хадгаллаа: ${got.join(' · ')}\nОдоо ${M.length} тохирох зар → ${link(M, title)}\nШинэ зар орвол энд мэдэгдэнэ.` : `✓ Хадгаллаа: ${got.join(' · ')}\nОдоогоор тохирох зар алга. Шинэ зар орвол энд мэдэгдэнэ.`;
      else { const N = M.filter(o => o.fs > prev); if (N.length) note = `🆕 ${N.length} шинэ зар (нийт ${M.length}) → ${link(N, title)}\n` + N.slice(0, 8).map(line).join('\n'); }
      state.tasks[k] = state.t;
      if (!note) continue;
      const stamp = new Date(Date.now() + 8 * 3600e3).toISOString().slice(5, 16).replace('T', ' ');
      const old = (t.body?.content || '').trim();
      const body = (`[${stamp}] ${note}\n\n${old}`).split(/\n(?=\[\d\d-\d\d \d\d:\d\d\])/).slice(0, 6).join('\n').slice(0, 6000);
      const patch = { body: { content: body, contentType: 'text' } };
      if (prev) Object.assign(patch, { importance: 'high', isReminderOn: true, reminderDateTime: { dateTime: new Date(Date.now() + 90e3).toISOString().slice(0, 19), timeZone: 'UTC' } });
      await api(`/me/todo/lists/${l.id}/tasks/${t.id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      if (prev) nNotif++;
    }
  }
  } finally { save(); }
  log(`To Do: ${nReq} хүсэлт шалгав, ${nNotif} мэдэгдэл илгээв`);
}
main().catch(e => { log('To Do алдаа: ' + e.message); process.exitCode = 0; });
