# Photographie le monde 3D vu du ciel et l'enregistre dans art/lieux/carte.webp. À relancer si la carte change (MAP_VERSION).
# Demande WebKitGTK (webkit2gtk-driver, xvfb), selenium, Pillow et un serveur local : python3 -m http.server 8125
#   WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1 xvfb-run -a python3 tools/carte.py
import base64, glob, io, time
from PIL import Image
from selenium import webdriver
from selenium.webdriver.webkitgtk.options import Options
from selenium.webdriver.webkitgtk.service import Service
N, PX = 6, 340
o = Options(); o.binary_location = glob.glob('/usr/lib/x86_64-linux-gnu/webkit2gtk-4.*/MiniBrowser')[0]; o.add_argument('--automation')
d = webdriver.WebKitGTK(options=o, service=Service('/usr/bin/WebKitWebDriver')); d.set_script_timeout(120)
R = lambda js, *a: d.execute_async_script("const k=arguments[arguments.length-1],A=arguments;(async()=>{" + js + "})().then(k,e=>k('ERR '+e+e.stack))", *a)
try:
    d.get('http://localhost:8125/README.md')
    print(R("""document.body.innerHTML='<canvas id=c></canvas>'; await (await import('/js/ui3d/load.js')).load(); const m = await import('/js/ui3d/world3d.js'); m.start(document.querySelector('#c')); m.hold(1); m.size(A[0], A[0]); window.m3 = m; window.WC = await import('/js/data/world-config.js'); window.WO = await import('/js/systems/world.js'); return 'pret'""", PX))
    out = Image.new('RGB', (N * PX, N * PX)); t = time.time()
    for r in range(N):
        for c in range(N):
            for i in range(2):   # la première passe attend les textures
                u = R("""const [n, c, r] = A; for (const t of WC.PLACES) m3.place('b' + t.id, t.x, t.y, 1, 0); for (const [k, x, y, a, s] of WC.HAMLET) m3.place(k, WC.CAMP.x + x, WC.CAMP.y + y, s, a); for (const l of WO.landmarks) m3.place('m' + l.id, l.x, l.y, 1.05); for (const q of WO.map().props) m3.place('p' + q.kind, q.x, q.y, q.s, 0); return m3.photo(n, c, r);""", N, c, r)
                if r or c: break
            if u.startswith('ERR'): raise SystemExit(u)
            print(r, c, round(time.time() - t), R("return JSON.stringify(m3.stats())"), flush=True)
            out.paste(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB').resize((PX, PX)), (c * PX, r * PX))
    out.save('art/lieux/carte.webp', quality=80, method=6); print(round(time.time() - t), 's')
finally: d.quit()
