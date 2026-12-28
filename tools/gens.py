# Prépare les gens d'AetherDex. Corps, têtes, coiffures, tenues, animations : Quaternius (CC0). Armes : KayKit (CC0).
import json,struct,base64,gzip,numpy as np
from PIL import Image
Q='/home/claude/quat/'; O=Q+'O/'
CT={5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def load(f):
    if f.endswith('.glb'): b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; return json.loads(b[20:20+n]),b[20+n+8:]
    g=json.load(open(f)); return g,open(f.rsplit('/',1)[0]+'/'+g['buffers'][0]['uri'].replace('%20',' '),'rb').read()
def acc(g,b,i):
    a=g['accessors'][i]; v=g['bufferViews'][a['bufferView']]; t=np.dtype(CT[a['componentType']]); n=NC[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); s=v.get('byteStride') or t.itemsize*n
    r=np.lib.stride_tricks.as_strided(np.frombuffer(b,'u1',s*(a['count']-1)+t.itemsize*n,o),(a['count'],t.itemsize*n),(s,1)).copy().view(t).reshape(a['count'],n)
    return r.astype('f4')/{5121:255,5123:65535}.get(a['componentType'],1) if a.get('normalized') else r
g0,b0=load(O+'Head_Male.gltf'); sk=g0['skins'][0]; names=[g0['nodes'][j]['name'] for j in sk['joints']]; par={}
for n in g0['nodes']:
    for c in n.get('children',[]): par[g0['nodes'][c]['name']]=n['name']
order=[]; 
def visit(n):
    order.append(n); [visit(c) for c in names if par.get(c)==n]
visit('root'); ibm=acc(g0,b0,sk['inverseBindMatrices']); nd={n['name']:n for n in g0['nodes']}; T0=dict(translation=[0,0,0],rotation=[0,0,0,1])
SK={}
for sx,f in (('m','Outfit_Male_Ranger'),('f','Outfit_Female_Ranger')):
    g,b=load(O+f+'.gltf'); k=g['skins'][0]; im=acc(g,b,k['inverseBindMatrices']); q={n['name']:n for n in g['nodes']}; nm=[g['nodes'][x]['name'] for x in k['joints']]
    SK[sx]=[dict(t=[round(x,6) for x in q[n].get('translation',[0,0,0])],r=[round(x,6) for x in q[n].get('rotation',[0,0,0,1])],i=[round(float(x),6) for x in im[nm.index(n)]]) for n in order]
bones=[dict(n=n,p=order.index(par[n]) if par.get(n) in order else -1,m=SK['m'][k],f=SK['f'][k]) for k,n in enumerate(order)]
bin=b''; parts=[]
def put(a):
    global bin
    while len(bin)%4: bin+=b'\0'
    o=len(bin); bin+=a.tobytes(); return o
SX='m'
def part(name,mat,pos,nor,idx,uv=None,ji=None,jw=None,col=None):
    lo=pos.min(0); s=float((pos.max(0)-lo).max()); d=dict(n=name,m=mat,s2=SX,v=len(pos),c=idx.size,lo=[round(float(x),6) for x in lo],s=s,p=put(np.round((pos-lo)/s*65535).astype('<u2')),o=put(np.round(nor*127).astype('i1')),x=put(idx.astype('<u2').ravel()))
    if uv is not None: d['u']=put(np.round((uv%1.00001)*65535).astype('<u2'))
    if ji is not None: d['j']=put(ji.astype('u1')); w=np.round(jw/jw.sum(1,keepdims=True)*255); w[np.arange(len(w)),w.argmax(1)]+=255-w.sum(1); d['w']=put(w.astype('u1'))
    if col is not None: d['k']=put(np.round(col*255).astype('u1'))
    parts.append(d); return len(pos),idx.size//3
def skinned(f,pre):
    global SX; SX='f' if ('Female' in f or 'Long' in f or 'Buns' in f) else 'm'
    g,b=load(O+f); s=g['skins'][0]; m=np.array([order.index(g['nodes'][j]['name']) for j in s['joints']]); print(f)
    for n in g['nodes']:
        if 'mesh' not in n: continue
        for p in g['meshes'][n['mesh']]['primitives']:
            A=p['attributes']; mat=g['materials'][p['material']]['name']; print('  ',n['name'],mat,part(pre+'/'+n['name'].split('_',1)[-1] if pre[0]=='t' else pre+'/'+n['name'],mat,acc(g,b,A['POSITION']),acc(g,b,A['NORMAL']),acc(g,b,p['indices']),acc(g,b,A['TEXCOORD_0']),m[acc(g,b,A['JOINTS_0'])],acc(g,b,A['WEIGHTS_0'])))
for f,p in [('Head_Male.gltf','tete_m'),('Head_Female.gltf','tete_f'),('Outfit_Male_Peasant.gltf','tenue_m_paysan'),('Outfit_Female_Peasant.gltf','tenue_f_paysan'),('Outfit_Male_Ranger.gltf','tenue_m_rodeur'),('Outfit_Female_Ranger.gltf','tenue_f_rodeur')]+[(f'Hair_{h}.gltf','coiffe_'+h) for h in ['SimpleParted','Long','Buns','Buzzed','BuzzedFemale','Beard']]: skinned(f,p)
# Corps entier, sans la tete : sert aux personnages qui montrent leur peau
g,b=load(O+'Superhero_Female_FullBody.gltf'); SX='f'
for n in g['nodes']:
    if n.get('name')!='Superhero_Female' and not('mesh' in n and g['meshes'][n['mesh']]['name']=='Superhero_Female'): continue
    k=g['skins'][n['skin']]; m=np.array([order.index(g['nodes'][j]['name']) if g['nodes'][j]['name'] in order else order.index('Head') for j in k['joints']]); im=acc(g,b,k['inverseBindMatrices']); 
    d=max(float(np.abs(im[i]-np.array(SK['f'][m[i]]['i'])).max()) for i in range(len(m)) if g['nodes'][k['joints'][i]]['name'] in order); print('ecart de squelette',d)
    p=g['meshes'][n['mesh']]['primitives'][0]; A=p['attributes']; P,N,U,J,W=[acc(g,b,A[x]) for x in('POSITION','NORMAL','TEXCOORD_0','JOINTS_0','WEIGHTS_0')]; I=acc(g,b,p['indices']).reshape(-1,3); keep=(P[I][:,:,1]<1.5).all(1)|(np.abs(P[I][:,:,0])>.12).all(1); I=I[keep]; u,inv=np.unique(I,return_inverse=True); print('corps',part('corps_f/Superhero','MI_Superhero_Female',P[u],N[u],inv.reshape(-1,3),U[u],m[J[u]],W[u]))
# Armes, couleur prise sur leur nuancier
for f,ws in [('Knight',['1H_Sword','2H_Sword','Badge_Shield']),('Barbarian',['2H_Axe','1H_Axe']),('Mage',['2H_Staff','1H_Wand']),('Rogue_Hooded',['1H_Crossbow','Knife'])]:
    g,b=load('models/'+f+'.glb'); im=np.asarray(Image.open('models/'+f+'.png').convert('RGB')).astype('f4')/255
    for n in g['nodes']:
        if n['name'] in ws and 'mesh' in n:
            p=g['meshes'][n['mesh']]['primitives'][0]; A=p['attributes']; uv=acc(g,b,A['TEXCOORD_0']); c=im[(uv[:,1]*255).astype(int).clip(0,255),(uv[:,0]*255).astype(int).clip(0,255)]; c=np.concatenate([c**2.2,np.ones((len(c),1))],1); part('arme/'+n['name'],'arme',acc(g,b,A['POSITION']),acc(g,b,A['NORMAL']),acc(g,b,p['indices']),col=c)
# Animations : rotations de chaque os et hauteur du bassin
WANT={1:['Dance_Loop','Idle_Loop','Walk_Loop','Jog_Fwd_Loop','Sword_Idle','Sword_Attack','Spell_Simple_Shoot','Spell_Simple_Idle_Loop','Pistol_Shoot','Idle_Talking_Loop','Hit_Chest','Death01'],2:['OverhandThrow','Sword_Regular_A','Sword_Regular_B','Sword_Heavy_Combo','TreeChopping_Loop','Melee_Hook','Idle_FoldArms_Loop','Idle_Shield_Loop','Yes']}; clips=[]
for k,W in WANT.items():
    g,b=load(Q+f'ual/UAL{k}_Standard.glb')
    for a in g['animations']:
        if a['name'] not in W: continue
        tr=[]; D=0
        for c in a['channels']:
            bn=g['nodes'][c['target']['node']]['name']; pa=c['target']['path']
            if bn not in order or 'leaf' in bn or not(pa=='rotation' or (pa=='translation' and bn=='pelvis')): continue
            s=a['samplers'][c['sampler']]; t=acc(g,b,s['input'])[:,0]; v=acc(g,b,s['output']); D=max(D,float(t[-1]))
            if s.get('interpolation')=='CUBICSPLINE': v=v.reshape(len(t),3,-1)[:,1]
            keep=np.arange(0,len(t),1 if len(t)<3 else 2); 
            if keep[-1]!=len(t)-1: keep=np.append(keep,len(t)-1)
            if len(t)>2 and np.abs(v-v[0]).max()<1e-3: keep=keep[:1]
            t,v=t[keep],v[keep]; tr.append([order.index(bn),0 if pa=='rotation' else 1,len(t),put(np.round(t/max(D,1e-6)*65535 if D else t).astype('<u2')) if False else put(t.astype('<f4')),put(np.round(v*32767).astype('<i2')) if pa=='rotation' else put(v.astype('<f4'))])
        clips.append(dict(n=a['name'],d=D,t=tr))
j=json.dumps(dict(b=bones,p=parts,a=clips),separators=(',',':')).encode(); j+=b' '*(-len(j)%4); z=gzip.compress(struct.pack('<I',len(j))+j+bin,9,mtime=0); open('models/gens.bin','wb').write(z); print('total',len(z),'clips',[c['n'] for c in clips])
