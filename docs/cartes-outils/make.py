import json,subprocess,html
from data import *
from pose import Q
from tenue import W
from geste import H
C={c['id']:c for c in json.loads(subprocess.run(['node','-e',"import('/home/claude/aetherdex/js/data/characters.js').then(m=>console.log(JSON.stringify(m.CHARACTERS.map(c=>({id:c.id,name:c.name,title:c.title,el:c.types[0],cls:c.cls,rarity:c.rarity})))))"],capture_output=True,text=True).stdout)}
L=[l.split('|',1) for l in D.strip().split('\n')]; assert len(L)==60 and all(int(i) in C for i,_ in L)
STYLE="Original fantasy character illustration for a mobile game. Technique: hand-painted digital gouache, flat soft shapes, subtle painterly texture, very thin colored lines, muted palette, soft cool shadows, luminous clean face, expressive eyes, stylized adult anatomy, never chibi. No text, no logo, no signature, no frame."
NOTE="Portrait format 2:3. Full body visible from head to feet with a little margin, dynamic three-quarter pose, character fills the image."
RR={'commun':'Simple, humble costume with one memorable detail.','rare':'Well-crafted costume with a few special ornaments.','epique':'Refined costume with magical ornaments and one spectacular element.','legendaire':'Spectacular costume, precious materials, visible aura, powerful presence.','mythique':'Legendary being: breathtaking costume, floating elements around the body, overwhelming presence, the most impressive image of the whole collection.'}
P=[]
def add(sec,t,sub,p,f): P.append(dict(s=sec,t=t,b=sub,p=p,f=f))
MAG='bright magenta (#FF00FF)'; GRE='bright green (#00FF00)'
KEY=lambda c: MAG if c['el'] in('terre','air','eau') or c['id']==559 else GRE
RR.update(commun='Simple everyday clothes with one memorable object.',rare='Well-made practical outfit with one unusual accessory.',epique='Striking outfit with one spectacular magical element.',legendaire='Unforgettable outfit built around one single big idea, powerful presence.',mythique='The most impressive image of the collection: one single monumental idea, overwhelming presence, solemn and majestic.')
PEUPLE={}
for ids,t in (("508 558 516","slender elf with long pointed ears"),("513 556","very tall dark-skinned elf with long pointed ears"),("543 549","shadow elf, ashen or black skin, long sharp ears"),
 ("521 536","dwarf man, 4 heads tall, extremely broad, huge beard"),("505 525","dwarf woman, 4 heads tall, sturdy and curvy, strong arms"),("531 512","dwarf, 4 heads tall, barrel body, thick neck"),
 ("504 534","giant, 9 heads tall, colossal muscles, small head, enormous fists"),("510 529","gentle giant, 9 heads tall, very fat, big round belly, thick arms"),("541","ogre-sized giant, crooked back, enormous arms"),("551","giant warrior woman, very muscular, thick legs and shoulders"),
 ("507 520 559","halfling, 4.5 heads tall, adult, big bare or booted feet, round body"),("515 526 555","gnome, 4 heads tall, adult, big nose, big ears, wrinkles"),
 ("530 519","very fat cheerful woman, round belly, big arms, full of energy"),("548 524","heavy fighter, thick waist, broad belly under the muscles"),
 ("545 546","horned night folk, curved horns, claws, humanoid"),("522 523","ember folk, humanoid, small horns, glowing cracks on the skin"),("532 538","sea folk, humanoid, gills, scales on the temples, fin-shaped ears"),
 ("506 560 550","very old thin human, wrinkled, bony, bent"),("509","root folk, humanoid, bark on the shoulders, small branches in the hair"),("553 552","dawn folk, humanoid, skin with luminous golden lines")):
    for q in ids.split(): PEUPLE[int(q)]=t
def body(t): return t.split(';')[0]
def char(i):
    c=C[int(i)]; e=EL[c['el']]; p=Q[int(i)]
    return f"""Create a completely NEW character. The attached image is only a reference for the painting technique: do not reuse any face, body, costume or shape from it or from earlier images in this conversation.

PEOPLE AND BODY (most important, exaggerate it): {PEUPLE.get(c['id'],"human, ordinary imperfect body, not a model")}.
POSE: calm presentation pose, standing still with both feet on the ground, body in slight three-quarter view, camera at waist height, looking toward the viewer; {H.get(c['id'],'')}. No running, no jumping, no falling, no action, clothes and hair at rest. Every character of the collection shares this same calm framing.
SILHOUETTE: comes only from the body type, the outfit and the object; recognizable as a solid black shape.
FACE: {p[2]}.
OUTFIT AND OBJECT (exactly this, nothing added): {W.get(c['id'],'')}.
CHARACTER: {c['name']}, {'an' if CL[c['cls']][0] in 'aeiou' else 'a'} {CL[c['cls']]} of {e[0]}. {body(dict(L)[i])}.
OWN COLORS: {p[3]}. {RR[c['rarity']]}

If two details contradict each other, follow PEOPLE, POSE, SILHOUETTE, FACE, OUTFIT and OWN COLORS.
Forbidden: robe, gown, long coat reaching the ground, layered skirts, hanging fabric panels, cape (unless OUTFIT names one). Avoid, unless written above: gold trim everywhere, crown, floating ribbons, jewel on the chest, wide sleeves, long flowing hair, horns, model-like face.

{STYLE}

Portrait format 2:3, whole body visible with a small margin. Background: one single flat uniform bright green (#00FF00), edge to edge, never a checkerboard, no gradient, no ground, no shadow, no scenery. Hair, veils and effects are opaque: the green never shows through them and never tints them."""
key=lambda x:{'mythique':0,'legendaire':1,'epique':2,'rare':3,'commun':4}[C[int(x[0])]['rarity']]
S=sorted(L,key=key); FR={'commun':'Commun','rare':'Rare','epique':'Épique','legendaire':'Légendaire','mythique':'Mythique'}; EF=dict(terre='Terre',air='Air',feu='Feu',eau='Eau',ombre='Ombre',lumiere='Lumière')

for k,e in EL.items(): add('5. Fonds (déjà faits)','Fond '+EF[k],'Sans personnage. Il servira à toutes les cartes de cet élément.',f"Same painting style as the reference image. Original fantasy background, hand-painted digital gouache, flat soft shapes, subtle painterly texture, no black outlines. No character, no creature, no text, no frame.\n\nPortrait format 2:3. The center stays calmer and lighter so a character can stand in front; the richest details are on the sides, the top and the bottom. Strong depth with clear foreground, middle ground and background.\n\nScene, theme of {e[0]}: {e[2]}.\nColors: {e[1]}. Grand, mysterious, immersive.",'fond-'+k)
n=0
FAIT={501,518,524,539,546}
assert set(W)==set(H) and set(W)|FAIT==set(int(i) for i,_ in L) and not set(W)&FAIT
for i,_ in S:
    if int(i) in FAIT: continue
    c=C[int(i)]; add('1. Personnages '+FR[c['rarity']].lower()+'s',c['name'],f"{c['title']} · {EF[c['el']]}",char(i),'carte-'+i)
I=["Five legendary heroes seen from behind on a windy cliff, facing a colossal shadow titan that is eating the sun.","Close, dynamic view of the five heroes unleashing their powers together: stone, fire, wind, water and dawn light colliding toward the viewer.","The titan swallows the last sunrise; the five heroes dissolve into glowing echoes that fall like stars into glass spheres.","A lone young man in an ordinary modern street during a blackout at night, one distant warm lantern glowing at the far end.","The same young man waking up in a misty teal forest at dawn, wearing his modern clothes, an old lantern glowing beside him."]
for k,x in enumerate(I): add('2. Introduction',f'Scène {k+1}','Je l’animerai en profondeur.',"Same painting style as the reference image. Cinematic fantasy illustration, hand-painted digital gouache, no black outlines, no text, no frame. Original characters only.\n\nPortrait format 2:3, strong depth with clear foreground, middle ground and background.\n\nScene: "+x+"\nColors: muted teal and night blue, one warm gold light.",f'intro-{k+1}')
add('3. Après validation d’un personnage','Planche pour le modèle 3D','À demander juste après une carte réussie, dans la même conversation.',"Using exactly the same character as the image above, same face, same costume, same colors: create a clean model sheet on a plain light grey background. Three full-body views side by side at the same scale: front, side, back. Relaxed A-pose, arms slightly away from the body, empty hands, neutral expression, flat even lighting, no effects, no aura. The weapon is drawn separately on the right. No text, no labels.",'planche-NUMERO')
add('3. Après validation d’un personnage','Image de l’ultime','La même personne en pleine action, pour l’animation de son ultime.',"Using exactly the same character as the image above, same face, same costume, same colors: create a spectacular ultimate attack illustration. Extreme dynamic pose, dramatic low camera angle, foreshortened hand or weapon toward the viewer, intense eyes, hair and clothes in motion, swirling elemental energy matching the character. Portrait format 2:3. Background: the same single flat uniform color as the image above, never a checkerboard, no text, no frame.",'ultime-NUMERO')
P.sort(key=lambda p:p['s'][0])
P=[p for p in P if not p['f'].startswith('fond-')]
sec={}
for p in P: sec.setdefault(p['s'],[]).append(p)
body=''.join(f"<section><h2>{html.escape(s)}</h2>"+''.join(f"<article data-f='{p['f']}'><label><input type='checkbox' aria-label='{html.escape(p['t'],quote=True)} terminé'><span><b>{html.escape(p['t'])}</b><small>{html.escape(p['b'])}</small></span></label><button>Copier</button><details><summary>Voir le texte</summary><pre>{html.escape(p['p'])}</pre></details></article>" for p in l)+'</section>' for s,l in sec.items())
open('AetherDex script des cartes.html','w').write("""<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>AetherDex, script des cartes</title><style>
body{margin:0;background:#16292d;color:#f3ead6;font:16px/1.5 system-ui,sans-serif}main{max-width:640px;margin:auto;padding:24px 16px 80px}h1{font-size:26px;margin:0 0 8px}h2{font-size:19px;margin:32px 0 10px;color:#f0c880}p,li{color:#d3dccf}
article{display:grid;grid-template-columns:1fr auto;gap:4px 12px;align-items:center;padding:12px 0;border-bottom:1px solid #ffffff1f}label{display:flex;gap:12px;align-items:center}input{width:22px;height:22px;accent-color:#f0c880;flex:none}b,small{display:block}small{color:#a9bdb4}button{min-height:44px;padding:0 18px;border:0;border-radius:8px;background:#f0c880;color:#2b1d10;font:600 15px system-ui}button.ok{background:#9ccf9a}details{grid-column:1/-1}summary{color:#a9bdb4;font-size:14px;padding:4px 0}pre{white-space:pre-wrap;font:14px/1.5 system-ui;background:#0e1d20;padding:12px;border-radius:8px;user-select:all;-webkit-user-select:all}article:has(input:checked) b{opacity:.5;text-decoration:line-through}
</style></head><body><main><h1>AetherDex, script des cartes</h1><ol><li>Ouvre une <b style='display:inline'>nouvelle conversation</b> dans ChatGPT, et recommence une conversation neuve tous les 3 ou 4 personnages.</li><li>Joins seulement le <b style='display:inline'>fond de l’élément</b> du personnage (Terre, Air, Feu…). Ne joins plus Orsalde ni aucun autre personnage.</li><li>Touche « Copier », colle, enregistre l’image.</li><li>Le fond vert vif est voulu : il sert à découper.</li><li>Si le personnage bouge, réponds : « Same character, standing still in a calm pose, both feet on the ground ».</li></ol>"""+body+"""</main><script>
const K='aetherdex-cartes-3';let done=[];try{done=JSON.parse(localStorage.getItem(K)||'[]')}catch{}
document.querySelectorAll('article').forEach(a=>{const c=a.querySelector('input'),b=a.querySelector('button'),t=a.querySelector('pre');c.checked=done.includes(a.dataset.f);c.onchange=()=>{done=done.filter(x=>x!==a.dataset.f);if(c.checked)done.push(a.dataset.f);try{localStorage.setItem(K,JSON.stringify(done))}catch{}};
b.onclick=async()=>{let ok=false;try{await navigator.clipboard.writeText(t.textContent);ok=true}catch{const x=document.createElement('textarea');x.value=t.textContent;document.body.append(x);x.select();try{ok=document.execCommand('copy')}catch{}x.remove()}if(!ok)a.querySelector('details').open=true;b.textContent=ok?'Copié':'Copie-le';b.className=ok?'ok':'';setTimeout(()=>{b.textContent='Copier';b.className=''},1600)}})
</script></body></html>""")
print(len(P),{s:len(l) for s,l in sec.items()}); print([p['p'] for p in P if p['t']=='Liorelle'][0])
