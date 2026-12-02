# tips/tips.json-ийн бүх зөвлөгөөг постер зураг (site/tips/NNN.jpg) болгон гаргана.
# Ажиллуулах: pip install playwright && python3 scripts/render-tips.py
# (Chrome суусан бол browser татах шаардлагагүй. Үгүй бол: python3 -m playwright install chromium)
import functools, http.server, json, os, shutil, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TIPS = os.path.join(ROOT, 'tips')
OUT = os.path.join(ROOT, 'site', 'tips')
os.makedirs(OUT, exist_ok=True)
shutil.copy(os.path.join(TIPS, 'tips.json'), os.path.join(OUT, 'tips.json'))
if os.path.exists(os.path.join(TIPS, 'holidays.json')):
    shutil.copy(os.path.join(TIPS, 'holidays.json'), os.path.join(OUT, 'holidays.json'))

groups = json.load(open(os.path.join(TIPS, 'tips.json'), encoding='utf-8'))
total = sum(len(g['tips']) for g in groups)

handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=TIPS)
handler.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
port = srv.server_address[1]

with sync_playwright() as p:
    chrome = shutil.which('google-chrome') or shutil.which('chromium')
    browser = p.chromium.launch(executable_path=chrome) if chrome else p.chromium.launch()
    page = browser.new_page(viewport={'width': 1080, 'height': 1350})
    for d in range(1, total + 1):
        page.goto(f'http://127.0.0.1:{port}/poster.html?day={d}')
        page.wait_for_selector('body[data-ready="1"]')
        page.screenshot(path=os.path.join(OUT, f'{d:03d}.jpg'), type='jpeg', quality=92,
                        clip={'x': 0, 'y': 0, 'width': 1080, 'height': 1350})
        print('ok', d)
    # Баярын постерууд
    hp = os.path.join(TIPS, 'holidays.json')
    holidays = json.load(open(hp, encoding='utf-8')) if os.path.exists(hp) else []
    for h in holidays:
        page.goto(f'http://127.0.0.1:{port}/holiday.html?key={h["key"]}')
        page.wait_for_selector('body[data-ready="1"]')
        page.screenshot(path=os.path.join(OUT, f'holiday-{h["date"]}.jpg'), type='jpeg', quality=92,
                        clip={'x': 0, 'y': 0, 'width': 1080, 'height': 1350})
        print('ok holiday', h['date'])
    browser.close()
srv.shutdown()
