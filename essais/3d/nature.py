# Prépare la végétation : Stylized Nature MegaKit de Quaternius (CC0), textures réduites pour le téléphone.
src=open('gens.py').read().split('g0,b0=')[0]; exec(src)
bin=b''; P=[]
def put(a):
    global bin
    while len(bin)%4: bin+=b'\0'
    o=len(bin); bin+=a.tobytes(); return o
KEEP=['CommonTree_1','CommonTree_2','CommonTree_3','CommonTree_4','CommonTree_5','TwistedTree_1','TwistedTree_3','TwistedTree_5','DeadTree_1','Pine_1','Pine_2','Pine_5','Bush_Common','Bush_Common_Flowers','Fern_1','Flower_3_Group','Flower_4_Group','Clover_1','Clover_2','Grass_Wispy_Short','Grass_Wispy_Tall','Grass_Common_Short','Plant_1','Plant_1_Big','Plant_7_Big','Mushroom_Common','Mushroom_Laetiporus','Rock_Medium_1','Rock_Medium_2','Rock_Medium_3','RockPath_Round_Wide','RockPath_Round_Thin','RockPath_Round_Small_1','RockPath_Square_Small_2','Pebble_Round_1','Pebble_Round_3','Pebble_Square_2']; T={}
for f in KEEP:
    g,b=load(Q+'N/'+f+'.gltf')
    for m in g['meshes']:
        for p in m['primitives']:
            A=p['attributes']; mt=g['materials'][p['material']]; im=g['images'][g['textures'][mt['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['uri']; T[im]=1; pos=acc(g,b,A['POSITION']); lo=pos.min(0); s=float((pos.max(0)-lo).max()); idx=acc(g,b,p['indices'])
            d=dict(n=f,m=im[:-4],v=len(pos),c=idx.size,lo=[round(float(x),5) for x in lo],s=s,p=put(np.round((pos-lo)/s*65535).astype('<u2')),o=put(np.round(acc(g,b,A['NORMAL'])*127).astype('i1')),u=put(acc(g,b,A['TEXCOORD_0']).astype('<f2')),x=put(idx.astype('<u2').ravel()))
            if 'COLOR_0' in A: d['k']=put(np.round(acc(g,b,A['COLOR_0'])[:,:1]*255).astype('u1'))
            P.append(d)
j=json.dumps(P,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); z=gzip.compress(struct.pack('<I',len(j))+j+bin,9,mtime=0); open('models/nature.bin','wb').write(z); print(len(z)); o=Image.new('RGB',(2048,1536),(120,120,160))
for i,im in enumerate(T):
    a=Image.open(Q+'N/'+im); n=512; a=a.convert('RGBA' if a.mode in('RGBA','LA','P') else 'RGB').resize((n,n),Image.LANCZOS); a.save('models/n_'+im[:-4]+'.webp',quality=82,alpha_quality=90); print(im,a.mode,a.size); o.paste(a,(i%4*512,i//4*512),a if a.mode=='RGBA' else None)
o.save('/home/claude/work/nt.png')
