# Photographie le monde 3D vu du ciel : art/lieux/carte.webp (la carte) et art3d/ombres.webp (les ombres, peintes à l'avance pour la fluidité).
# À relancer si la carte ou un bâtiment change (MAP_VERSION). Deux passages, dans cet ordre : « ombres » en argument (les ombres), puis sans argument (la carte, qui s'en sert).
# Demande WebKitGTK (webkit2gtk-driver, xvfb), selenium, Pillow et un serveur local : python3 -m http.server 8125
#   WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1 xvfb-run -a python3 tools/carte.py
import base64, glob, io, sys, time
from PIL import Image
from selenium import webdriver
from selenium.webdriver.webkitgtk.options import Options
from selenium.webdriver.webkitgtk.service import Service
ONLY = 'ombres' in sys.argv; N, PX = (20, 320)
o = Options(); o.binary_location = glob.glob('/usr/lib/x86_64-linux-gnu/webkit2gtk-4.*/MiniBrowser')[0]; o.add_argument('--automation')
d = webdriver.WebKitGTK(options=o, service=Service('/usr/bin/WebKitWebDriver')); d.set_script_timeout(120)
R = lambda js, *a: d.execute_async_script("const k=arguments[arguments.length-1],A=arguments;(async()=>{" + js + "})().then(k,e=>k('ERR '+e+e.stack))", *a)
try:
    d.get('http://localhost:8125/README.md')
    print(R("""document.body.innerHTML='<canvas id=c></canvas>'; await (await import('/js/ui3d/load.js')).load(); const m = await import('/js/ui3d/world3d.js'); m.start(document.querySelector('#c')); m.hold(1); m.size(A[0], A[0]); window.m3 = m; window.WC = await import('/js/data/world-config.js'); window.WO = await import('/js/systems/world.js'); return 'pret'""", PX))
    for mask in ([True] if ONLY else [False]):
        out = Image.new('RGB', (N * PX, N * PX)); t = time.time()
        for r in range(N):
            for c in range(N):
                for i in range(2):   # la première passe attend les textures
                    u = R("""const [n, c, r, m] = A; for (const t of WC.PLACES) m3.place('b' + t.id, t.x, t.y, 1, 0); for (const [k, x, y, a, s] of WC.HAMLET) m3.place(k, WC.CAMP.x + x, WC.CAMP.y + y, s, a); for (const l of WO.landmarks) m3.place('m' + l.id, l.x, l.y, 1.05); for (const q of WO.map().props) m3.place('p' + q.kind, q.x, q.y, q.s, 0); return m3.photo(n, c, r, m);""", N, c, r, mask)
                    if r or c: break
                if u.startswith('ERR'): raise SystemExit(u)
                print(r, c, round(time.time() - t), R("return JSON.stringify(m3.stats())"), flush=True)
                out.paste(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB').resize((PX, PX)), (c * PX, r * PX))
        out.resize((2600, 2600), 3).save('art/lieux/carte.webp', quality=78, method=6) if not mask else out.convert('L').resize((4096, 4096), 3).save('art3d/ombres.webp', quality=55, method=6); print(round(time.time() - t), 's')
finally: d.quit()
