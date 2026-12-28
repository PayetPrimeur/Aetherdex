# Allège les modèles KayKit (CC0) : un fichier par personnage sans animation, un seul fichier d'animations partagé.
import json,struct,base64,sys
D='/home/claude/kaykit/pack/addons/kaykit_character_pack_adventures/Characters/gltf/'
WANT=['Idle','Unarmed_Idle','2H_Melee_Idle','Walking_A','Running_A','Running_B','1H_Melee_Attack_Slice_Diagonal','2H_Melee_Attack_Spin','Spellcast_Raise','Spellcast_Shoot','1H_Ranged_Shoot','Throw','Cheer','1H_Melee_Attack_Chop']
def load(f):
    b=open(D+f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; return json.loads(b[20:20+n]), b[20+n+8:]
def save(g,bin,f,views):
    out=b''; nv=[]; m={}
    for v in sorted(views):
        o=dict(g['bufferViews'][v]); s=o.get('byteOffset',0); d=bin[s:s+o['byteLength']]
        while len(out)%4: out+=b'\0'
        o['byteOffset']=len(out); o['buffer']=0; out+=d; m[v]=len(nv); nv.append(o)
    while len(out)%4: out+=b'\0'
    g['bufferViews']=nv; g['buffers']=[{'byteLength':len(out)}]
    for a in g['accessors']: a['bufferView']=m[a['bufferView']]
    for i in g.get('images',[]): i['bufferView']=m[i['bufferView']]
    j=json.dumps(g,separators=(',',':')).encode(); j+=b' '*(-len(j)%4)
    r=struct.pack('<III',0x46546C67,2,28+len(j)+len(out))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(out),0x004E4942)+out
    open(f,'wb').write(r); print(f,len(r))
def remap(g,acc):
    k=sorted(acc); m={a:i for i,a in enumerate(k)}; g['accessors']=[dict(g['accessors'][a]) for a in k]; return m
names=None
for f in ['Knight','Barbarian','Mage','Rogue','Rogue_Hooded']:
    g,b=load(f+'.glb'); g.pop('animations'); acc=set()
    for me in g['meshes']:
        for p in me['primitives']: acc|=set(p['attributes'].values())|{p['indices']}
    acc|={s['inverseBindMatrices'] for s in g['skins']}; m=remap(g,acc)
    for me in g['meshes']:
        for p in me['primitives']: p['attributes']={k:m[v] for k,v in p['attributes'].items()}; p['indices']=m[p['indices']]
    for s in g['skins']: s['inverseBindMatrices']=m[s['inverseBindMatrices']]
    print(f,[n['name'] for n in g['nodes'] if 'mesh' in n], sorted(n['name'] for n in g['nodes'] if 'mesh' not in n)==(names or sorted(n['name'] for n in g['nodes'] if 'mesh' not in n)))
    names=names or sorted(n['name'] for n in g['nodes'] if 'mesh' not in n)
    for k in ['images','textures','samplers']: g.pop(k,None)
    for mt in g['materials']: mt['pbrMetallicRoughness'].pop('baseColorTexture',None)
    save(g,b,'models/'+f+'.glb',{a['bufferView'] for a in g['accessors']})
g,b=load('Knight.glb'); BONE={'hips','spine','chest','head','root'}|{a+s for a in ['upperarm','lowerarm','wrist','hand','handslot','upperleg','lowerleg','foot','toes'] for s in ('.l','.r')}
A=[]; acc=set()
for a in g['animations']:
    if a['name'] not in WANT: continue
    ch=[]; sa=[]
    for c in a['channels']:
        if g['nodes'][c['target']['node']]['name'] in BONE and c['target']['path']!='scale': sa.append(a['samplers'][c['sampler']]); ch.append({'sampler':len(sa)-1,'target':c['target']}); acc|={sa[-1]['input'],sa[-1]['output']}
    A.append({'name':a['name'],'channels':ch,'samplers':sa}); print(a['name'],round(max(g['accessors'][s['input']]['max'][0] for s in sa),2),end=' ')
m=remap(g,acc)
for a in A: a['samplers']=[{**s,'input':m[s['input']],'output':m[s['output']]} for s in a['samplers']]
g['animations']=A
for k in ['meshes','skins','images','textures','materials','samplers']: g.pop(k,None)
for n in g['nodes']: n.pop('mesh',None); n.pop('skin',None)
save(g,b,'models/anims.glb',{a['bufferView'] for a in g['accessors']})

# Couleurs d'AetherDex : chaque case du nuancier est repeinte (clair, sombre), en gardant ses ombres.
import numpy as np
from PIL import Image
T=D.replace('Characters/gltf/','Textures/'); STEEL=('#f2f6f8','#8796a8'); GOLD=('#ffe09a','#b06f24')
P={'Knight':('knight',{'03':('#ee6a55','#82202e'),'07':GOLD,'06':('#9a6846','#4d2e24'),'17':('#7a5441','#3d2822'),'10':('#cf4038','#5a1526'),'11':('#fff4dc','#d9b98a'),'12':GOLD,'04':('#7a5441','#3d2822'),'01':('#a4663c','#54301f'),'13':STEEL,'15':GOLD,'16':('#fff4dc','#d9b98a')}),
'Barbarian':('barbarian',{'10':('#e0a955','#83491f'),'11':('#fff1d6','#c9a27a'),'12':('#fff1d6','#b3906c'),'07':('#b98f63','#5f4230'),'06':('#93583a','#4b2a20'),'23':('#93683f','#4d3222'),'01':('#e07f3e','#83381a'),'13':STEEL,'22':('#7fa05a','#3b5a35')}),
'Mage':('mage',{'10':('#c64a55','#4f1833'),'11':('#a93a50','#3f1230'),'12':('#ffb85c','#b04a22'),'05':GOLD,'23':('#7a4a44','#3b2126'),'01':('#fff0d4','#c09f7c'),'26':('#ffe27a','#ff5a1e'),'22':('#8f2f48','#4a1730')}),
'Rogue':('rogue',{'10':('#8fd3cc','#2c6b7c'),'11':('#fffaf0','#a5c4c0'),'05':('#e9cf9b','#9a7444'),'01':('#ffdf93','#c08a3e'),'23':('#b98a5c','#6b4630'),'25':('#b98a5c','#6b4630'),'12':STEEL}),
'Rogue_Hooded':('rogue',{'10':('#6a5ca0','#261d45'),'11':('#8a70cc','#2f1d5c'),'05':('#c9a7ff','#6a4bb0'),'23':('#4b4166','#251f38'),'25':('#4b4166','#251f38'),'06':('#5a4a66','#2b2236')})}
rgb=lambda h: np.array([int(h[i:i+2],16) for i in (1,3,5)],float)
for f,(tx,pal) in P.items():
    a=np.asarray(Image.open(T+tx+'_texture.png').convert('RGB').resize((256,256),1)).astype(float).copy()
    for k,(hi,lo) in pal.items():
        y,x=int(k[0])*64,int(k[1])*32; c=a[y:y+64,x:x+32]; l=c.mean(2); q=((l-l.min())/max(1,l.max()-l.min()))[...,None]; a[y:y+64,x:x+32]=rgb(lo)*(1-q)+rgb(hi)*q
    Image.fromarray(a.round().astype('uint8')).save('models/'+f+'.png')
    # Matières : acier et or brillent, le reste est mat (vert = rugosité, bleu = métal)
    r=np.zeros((4,8,3),'uint8'); r[...,1]=205
    for k,c in {**{k:v for k,v in pal.items()},'13':STEEL}.items():
        if c in (STEEL,GOLD): r[int(k[0]),int(k[1])]=(0,70,120)
    if f!='Knight': r[0,3]=(0,80,110)
    Image.fromarray(r).save('models/'+f+'_mat.png')
