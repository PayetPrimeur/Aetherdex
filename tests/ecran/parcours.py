# Les parcours de navigation, joués au doigt dans Chromium : python3 -m http.server 8125, puis python3 tests/ecran/parcours.py 390 844 (aussi 320 568 et 430 932).
import os, sys
from playwright.sync_api import sync_playwright
W,H=(int(x) for x in (sys.argv[1:3] or (390,844))); ok=0; bad=[]
EQ=open(os.path.join(os.path.dirname(__file__), 'partie.js')).read()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=b.new_page(viewport={'width':W,'height':H},has_touch=True,is_mobile=True,service_workers='block'); g.set_default_timeout(8000)
    errs=[]; g.on('pageerror',lambda e:errs.append(str(e)[:200]))
    def J(s):
        try: return JJ(s)
        except Exception as e: bad.append('JS '+s[:70]+' → '+str(e).split('\n')[0][:120])
    JJ=lambda s:g.evaluate("async()=>{const A=(await import('/js/ui/dom.js')).action,S=(await import('/js/core/state.js')).S,N=await import('/js/ui/nav.js'),$=q=>document.querySelector(q);"+s+"}")
    def boot():
        g.goto('http://localhost:8125/',timeout=90000); g.wait_for_function("!document.querySelector('#boot')",timeout=90000)
    boot()
    for s,t in(('[data-act=proSkip]',1500),('#carton [data-act=proSkip]',1000),('[data-act=introSkip]',800)): g.evaluate("s=>document.querySelector(s)?.click()",s); g.wait_for_timeout(t)
    g.evaluate("()=>{const e=document.querySelector('#hero-name');if(e){e.value='Romain';e.dispatchEvent(new Event('input',{bubbles:true}))};document.querySelector('[data-act=introName]')?.click()}"); g.wait_for_timeout(800); g.evaluate("document.querySelector('[data-act=introEnd]')?.click()"); g.wait_for_timeout(1500)
    J("S.settings.tips=false;document.querySelectorAll('.coach').forEach(n=>n.remove())")
    def t(nom,cond,info=''):
        global ok
        if cond: ok+=1
        else: bad.append(f'{nom} {info}')
    where=lambda:J("return N.here()"); dlg=lambda:J("return $('#dialog').open ? $('#dialog .dlg').innerText.replace(/\\s+/g,' ').slice(0,60) : null")
    
    def tap(q):
        try: g.locator(q).first.tap(timeout=4000)
        except Exception as e: bad.append(f'TOUCHER {q} | ouvert : {where()} | {dlg()} | '+next((l.strip() for l in str(e).split(chr(10)) if 'intercept' in l or 'visible' in l and 'not' in l or 'outside' in l),'')[:160])
        g.wait_for_timeout(450)
    wait=lambda ms=450:g.wait_for_timeout(ms)
    # Partie neuve : collection vide, lieux verrouillés
    J("(await import('/js/ui/dom.js')).closeDialogs()"); wait(); tap('#dock [data-to=collection]'); t('équipe vide', '+' in g.inner_text('#view'),repr(g.inner_text('#view')[:80])+str(where())); J("N.leaveAll()"); wait()
    tap('#dock [data-to=hameau]'); t('menu',where()=='hameau'); tap('.lieu[data-k=boutique]'); t('verrou',where()=='hameau' and 'Boutique' in g.inner_text('#toasts'),g.inner_text('#toasts')); tap('.ham-top [data-act=back]'); t('retour monde',where() is None and not J("return document.body.classList.contains('panel')"))
    # Verrou de l'expédition
    J(EQ); wait(2500); pos=J("return JSON.stringify([S.world.x,S.world.y])")
    t('lanterne sans action', J("return !$('#dock .deco').closest('button') && getComputedStyle($('#dock .deco')).pointerEvents")=='none')
    t('quatre accès', J("return [...document.querySelectorAll('#dock button')].map(b=>b.innerText.trim()).join()")=='Équipe,Combats,Invoquer,Menu')
    t('cibles 44', J("return [...document.querySelectorAll('#dock button,#fold,#compass,#mini')].filter(b=>{const r=b.getBoundingClientRect(),h=r.height+(b.id==='compass'?18:0);return r.width<44||h<40}).map(b=>b.id||b.dataset.to).join()")=='',J("return [...document.querySelectorAll('#dock button,#fold,#compass,#mini')].map(b=>{const r=b.getBoundingClientRect();return (b.id||b.dataset.to)+Math.round(r.width)+'x'+Math.round(r.height)}).join()"))
    # Sept lieux
    for k,v in (('echos','echos'),('equipement','equipement'),('runes','runes'),('camp','camp'),('recompenses','arene'),('boutique','boutique')):
        tap('#dock [data-to=hameau]'); tap(f'.lieu[data-k={k}]'); t(k,where()==v,where()); tap('.panel-top [data-act=back]'); t(k+' retour',where()=='hameau',where()); tap('.ham-top [data-act=back]'); t(k+' monde',where() is None)
    tap('#dock [data-to=hameau]'); tap('.lieu[data-k=evenements]'); t('événements','Événements' in (dlg() or '')); tap('.dlg-x'); t('événements retour',where()=='hameau' and dlg() is None); tap('.ham-top [data-act=settings]'); t('réglages','Réglages' in (dlg() or '')); g.go_back(); wait(); t('retour téléphone ferme la fenêtre',where()=='hameau' and dlg() is None); g.go_back(); wait(); t('retour téléphone ferme le menu',where() is None)
    # Équipe → Fiche → Runes → Retour
    tap('#dock [data-to=collection]'); f=J("return JSON.stringify(S.team)"); tap('.rangs .t0 .card'); a=dlg(); tap('.sock button'); t('runes de la fiche',dlg()!=a,dlg()); tap('.dlg-x'); t('fiche retrouvée',dlg()==a,dlg()); tap('.ring8 .cell'); t('pièces de la fiche',dlg()!=a); tap('.dlg-x'); t('fiche retrouvée 2',dlg()==a); tap('.dlg-x'); t('formation intacte',where()=='collection' and dlg() is None and J("return JSON.stringify(S.team)")==f); tap('.panel-top [data-act=back]')
    # Équipe : glisser une carte sur une autre échange les places
    tap('#dock [data-to=collection]'); wait(500); f=J("return JSON.stringify(S.team)"); a=g.locator('.rangs .t0 .card').bounding_box(); b2=g.locator('.rangs .t3 .card').bounding_box(); c=g.context.new_cdp_session(g); P=lambda q:[{'x':q[0],'y':q[1]}]; A0=(a['x']+a['width']/2,a['y']+a['height']/2); B0=(b2['x']+b2['width']/2,b2['y']+b2['height']/2); c.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':P(A0)})
    for i in range(1,11): c.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':P((A0[0]+(B0[0]-A0[0])*i/10,A0[1]+(B0[1]-A0[1])*i/10))}); wait(30)
    c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); wait(500); t('glisser échange',J("return JSON.stringify([S.team[3],S.team[1],S.team[2],S.team[0],S.team[4]])")==f,f+J("return JSON.stringify(S.team)")); J("(await import('/js/ui/dom.js')).closeDialogs();N.leaveAll()"); wait()
    # Synergies : le détail s'ouvre, le tri par élément ne montre que lui, la force affichée est celle de l'équipe
    tap('#dock [data-to=collection]'); wait(400); tap('.liens'); t('synergies','Synergies' in (dlg() or '') and J("return document.querySelectorAll('.syns li').length")>3); tap('.dlg-x')
    if H>640: tap('.tri [data-t=feu]'); t('tri par élément',J("const C=await import('/js/data/characters.js');return [...document.querySelectorAll('#banc [data-id]')].every(b=>C.byId(Number(b.dataset.id)).types.includes('feu'))")); tap('.tri [data-t=""]')
    J("N.leaveAll()"); wait()
    # Échos → manquant, filtre gardé
    tap('#dock [data-to=hameau]'); tap('.lieu[data-k=echos]'); tap('[data-act=scope][data-v=missing]'); tap('.card.locked'); d=J("return [...$('#dialog').querySelectorAll('[data-act]')].map(b=>b.dataset.act).join()"); t('manquant sans équiper',not any(x in d for x in('level','fuse','break','autoAll','toggleTeam')),d); tap('.dlg-x'); t('filtre gardé',J("return $('[data-v=missing]').getAttribute('aria-pressed')")=='true'); J("N.leaveAll()"); wait()
    # Combats : cinq modes, donjons derrière
    tap('#dock [data-to=donjons]'); t('cinq combats',J("return [...document.querySelectorAll('.portal')].map(b=>b.dataset.k).join()")=='donjons,vague,tour,raid,exped'); tap('.portal[data-k=exped]'); tap('[data-act=expedOpen]'); t('expédition','Ravine' in (dlg() or ''),dlg()); tap('.dlg-x'); tap('.portal[data-k=donjons]'); tap('.camp-note .btn.main'); t('trois donjons',where()=='caves' and J("return document.querySelectorAll('.portal').length")==3); tap('.panel-top [data-act=back]'); t('retour combats',where()=='donjons'); J("N.leaveAll()"); wait()
    # Défaite → Équipe → Retour
    J("const B=await import('/js/ui/battle-view.js');B.prepare('tour',S.tower.floor)"); wait(1500); J("A.run('engage')"); wait(800); J("const {C}=await import('/js/systems/combat.js');C.battle.t=9999;"); 
    try: g.wait_for_selector('.bt-end.lost [data-act=fixTeam]',timeout=60000); wait(800); J("$('[data-act=fixTeam]').click()"); wait(900); t('défaite vers équipe',where()=='collection'); tap('.panel-top [data-act=back]'); wait(900); t('même défi',J("return !!$('#battle .prep') && $('#battle').innerText.includes('Tour')"),J("return $('#battle').innerText.slice(0,60)")); t('rien ne se lance',J("const {C}=await import('/js/systems/combat.js');return !C.battle")); g.go_back(); wait(700); t('préparation quittée',J("return !$('#battle').open"))
    except Exception as e: bad.append('défaite '+str(e)[:120]); J("A.run('leave')")
    J("S.campaign.best=40;N.leaveAll()"); wait(900)
    for _ in range(16):
        wait(560); J("$('.arrival')?.click()"); wait(420)

    # Ramasser : marcher dessus ne prend rien, la bulle oui
    J("const W=await import('/js/systems/world.js');const n=W.map().nodes.find(k=>k.zone===0&&k.kind==='fleur'&&W.isReady(k));window.fl=n;window.av=[S.world.x,S.world.y];S.world.x=n.x+90;S.world.y=n.y"); wait(500); J("S.world.x=window.fl.x+4;S.world.y=window.fl.y"); wait(900); t('fleur gardée',J("const W=await import('/js/systems/world.js');return W.isReady(window.fl)")); t('bulle Cueillir','Cueillir' in g.inner_text('#prompt'),g.inner_text('#prompt')); g.evaluate("document.querySelector('#prompt').click()"); wait(700); t('fleur cueillie',J("const W=await import('/js/systems/world.js');return !W.isReady(window.fl)")); J("[S.world.x,S.world.y]=window.av"); wait(500)
    # Journal : mêmes quêtes partout
    tap('#compass'); t('journal',where()=='quetes' and J("return [...document.querySelectorAll('.onglets button')].length")==4); tap('[data-act=qTab][data-k=jour]'); n=J("return document.querySelectorAll('.poster-q.ready').length"); J("A.run('claimAll')"); wait(700); t('gain unique',J("return document.querySelectorAll('.poster-q.ready').length")==0,n); J("N.leaveAll()"); wait(2600); t('alerte retirée',J("return $('#compass .pip').hidden"))
    # Récompenses : collecter, double appui
    tap('#dock [data-to=hameau]'); tap('.lieu[data-k=recompenses]'); a=J("return S.res.gold"); J("$('#view [data-act=chest].btn').click();$('#view [data-act=chest].btn').click()"); wait(700); t('coffre ouvert une fois',J("return S.res.gold")>a); tap('#dialog .btn.main'); t('butin refermé',where()=='arene' and dlg() is None,dlg()); J("N.leaveAll()"); wait()
    # Briser : annuler puis double validation
    J("const m=Object.values(S.mons)[0];m.copies=3;A.run('mon',{id:m.id});const f=S.res.frags;window.f0=f"); wait(); J("A.run('fuseInfo')"); wait(); 
    J("(await import('/js/ui/dom.js')).ask('Test ?','Oui',()=>{window.fois=(window.fois||0)+1})"); wait(); J("const y=$('[data-act=yes]');y.click();y.click()"); wait(); t('une seule validation',J("return window.fois")==1); J("(await import('/js/ui/dom.js')).ask('Test ?','Oui',()=>{window.fois=9})"); wait(); tap('#dialog .btn.line'); t('annulation',J("return window.fois")==1 and 'Test' not in (dlg() or '')); J("N.leaveAll()"); wait()
    # Invoquer : le premier appui ne dépense rien
    k=J("return S.res.cles"); tap('#dock [data-to=spheres]'); t('invoquer sans dépense',where()=='spheres' and J("return S.res.cles")==k and J("return $('.pulls').innerText.includes('1')")); J("N.leaveAll()"); wait()
    tap('#mini'); t('carte','Carte' in (dlg() or ''),dlg()); tap('.dlg-x'); tap('#fold'); t('héros','Romain' in (dlg() or '')); tap('.dlg-x')
    t('position gardée',J("return JSON.stringify([S.world.x,S.world.y])")==pos)
    # Rechargement
    J("(await import('/js/core/state.js')).save(true)"); av=J("return JSON.stringify([S.campaign.best,S.team,Object.keys(S.mons).length,S.res.gold])"); boot(); wait(1500); t('partie gardée',J("return JSON.stringify([S.campaign.best,S.team,Object.keys(S.mons).length,S.res.gold])")==av)
    # Textes coupés du Hameau
    J("N.go('hameau')"); wait(800); t('noms entiers',J(f"return [...document.querySelectorAll('.nom,.ham-top button')].filter(n=>{{const r=n.getBoundingClientRect();return r.left<0||r.right>{W}||r.top<0}}).map(n=>n.innerText+Math.round(n.getBoundingClientRect().left)).join()")=='',J("return [...document.querySelectorAll('.nom,.ham-top button')].map(n=>n.innerText+Math.round(n.getBoundingClientRect().left)+'/'+Math.round(n.getBoundingClientRect().right)+'/'+Math.round(n.getBoundingClientRect().top)).join()"))
    b.close()
print(f'{W}x{H} : {ok} réussis, {len(bad)} ratés'); [print('  ✗',x) for x in bad]; [print('  !',x) for x in dict.fromkeys(errs)]
