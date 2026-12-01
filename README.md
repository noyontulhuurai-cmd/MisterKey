# Ноён Түлхүүр · Mr. Key

З. Амгалангийн үл хөдлөх хөрөнгийн вэб сайт.

- `scripts/sync.mjs` — remax.mn-ээс Монголын бүх идэвхтэй зарыг татаж, агентын нэр, утас, холбоосыг цэвэрлээд `site/data/` руу бичнэ.
- `.github/workflows/sync.yml` — Улаанбаатарын цагаар 00:00, 06:00, 12:00, 18:00-д автоматаар татаж, GitHub Pages руу байршуулна. Actions → "Зар татах ба сайт шинэчлэх" → "Run workflow" дарж гараар ч ажиллуулж болно.
- `site/` — сайт (index.html, style.css, app.js). Холбоо барих бүх товч 9999-1067 болон facebook.com/amga.zorig руу явна.

Тест: `node scripts/sync.mjs --fixture scripts/fixture.json`

## Өдрийн зөвлөгөө — автомат пост

- `tips/tips.json` — 35 өдрийн зөвлөгөө (7 ангилал ээлжилнэ: хөрөнгө оруулалт, барилгын хийц, түрээс, худалдах, худалдан авах, хууль, санхүүжилт). `tips/poster.html` — постерын загвар.
- `site/tips/NNN.jpg` — бэлэн постерууд. Зөвлөгөө өөрчилсний дараа: `python3 scripts/render-tips.py`.
- `.github/workflows/daily-tip.yml` — өдөр бүр 09:17 (УБ)-д тухайн өдрийн постерыг Page руу (тохируулсан бол Instagram руу ч) нийтэлнэ. 35 хоногийн дараа №001-ээс дахин эхэлнэ. Нэг өдөр давхар нийтлэхгүй.

Тохиргоо (Settings → Secrets and variables → Actions):
- Secrets: `FB_PAGE_ID`, `FB_PAGE_TOKEN` (Page-ийн хугацаагүй token), `IG_USER_ID` (сонголттой)
- Variables: `TIP_START_DATE` (ж: 2026-12-01 — №001 гарах өдөр)

Шалгах: Actions → "Өдрийн зөвлөгөө нийтлэх" → Run workflow → dry_run = 1.
