from playwright.sync_api import sync_playwright
import sys
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for w,h,n in ((390,780,'p'),(1100,620,'l')):
        if len(sys.argv)>1 and n not in sys.argv[1]: continue
        pg=b.new_page(viewport={'width':w,'height':h}); pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:errs.append(m.text[:600]) if m.type=='error' else None)
        pg.goto('file:///home/claude/essai3d/index.html#arret'); pg.wait_for_function('window.demo',timeout=90000)
        def s(k): pg.evaluate("()=>{demo.draw()}"); pg.screenshot(path=f'/home/claude/work/t3_{n}{k}.png',timeout=90000)
        pg.evaluate("()=>{for(let i=0;i<60;i++)demo.tick(.033)}"); s(0)
        pg.evaluate("()=>{demo.keys.ArrowUp=1;for(let i=0;i<48;i++)demo.tick(.033)}"); s(1)
        pg.evaluate("()=>{demo.keys.ArrowUp=0;demo.hero.root.position.set(5,1,-3.5);demo.hero.root.rotation.y=1.57;demo.snap();demo.keys.ArrowRight=1;for(let i=0;i<20;i++)demo.tick(.033);demo.keys.ArrowRight=0;}"); s(2)
        pg.evaluate("()=>{demo.hero.root.position.set(-2,0,1);demo.hero.root.rotation.y=2.6;demo.snap();for(let i=0;i<30;i++)demo.tick(.033);demo.cast();for(let i=0;i<27;i++)demo.tick(.033)}"); s(3);pg.evaluate("()=>{demo.hero.root.position.set(-2.5,0,-8);demo.hero.root.rotation.y=.4;demo.snap();for(let i=0;i<80;i++)demo.tick(.033)}");s(4)
        print(n,pg.evaluate("[demo.tufts,demo.info.render.triangles,demo.info.render.calls]"))
    print(errs[:4])
