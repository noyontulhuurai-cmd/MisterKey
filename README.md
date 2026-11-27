# Ноён Түлхүүр · Mr. Key

З. Амгалангийн үл хөдлөх хөрөнгийн вэб сайт.

- `scripts/sync.mjs` — remax.mn-ээс Монголын бүх идэвхтэй зарыг татаж, агентын нэр, утас, холбоосыг цэвэрлээд `site/data/` руу бичнэ.
- `.github/workflows/sync.yml` — Улаанбаатарын цагаар 00:00, 06:00, 12:00, 18:00-д автоматаар татаж, GitHub Pages руу байршуулна. Actions → "Зар татах ба сайт шинэчлэх" → "Run workflow" дарж гараар ч ажиллуулж болно.
- `site/` — сайт (index.html, style.css, app.js). Холбоо барих бүх товч 9999-1067 болон facebook.com/amga.zorig руу явна.

Тест: `node scripts/sync.mjs --fixture scripts/fixture.json`
