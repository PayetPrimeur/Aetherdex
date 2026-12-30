// Les sept gestes du Hameau : une page s'envole, une lame rougit, une rune se trace…  Dessinés par ChatGPT pour Romain (31 déc.), relus et branchés par js/ui/hameau-view.js.
/*
 * AetherDex · Les gestes du Hameau
 * Calque transparent, repère logique 941 × 1672. Aucune dépendance.
 * Le décor, le texte et les cibles du jeu restent en place.
 */
const W=941, H=1672, PI=Math.PI, TAU=2*PI;
const {sin,cos,abs,min,max,sqrt}=Math;
const clamp=x=>max(0,min(1,x)), smooth=x=>(x=clamp(x),x*x*(3-2*x));
const mix=(a,b,t)=>a+(b-a)*t, fade=(t,a,b,d,e)=>smooth((t-a)/(b-a))*smooth((e-t)/(e-d));
const rnd=i=>{const x=sin(i*49.326+4.719)*54387.223;return x-Math.floor(x)};
const zones=[
  {id:'echos',nom:'Échos',x:192,y:474,w:86,info:'Découvre tes Échos et leurs souvenirs'},
  {id:'equipement',nom:'Équipement',x:761,y:574,w:137,info:'Équipe et forge tes huit pièces'},
  {id:'runes',nom:'Runes',x:440,y:971,w:86,info:'Place jusqu’à trois runes par Écho'},
  {id:'camp',nom:'Camp',x:193,y:1115,w:86,info:'Renforce ton équipe et ton coffre'},
  {id:'recompenses',nom:'Récompenses',x:743,y:1120,w:148,info:'Retrouve le coffre et le cadeau du jour'},
  {id:'boutique',nom:'Boutique',x:204,y:1540,w:111,info:'Consulte les offres de la boutique'},
  {id:'evenements',nom:'Événements',x:737,y:1546,w:138,info:'Découvre les événements en cours'}
];
const long=1.86, step=2.10, tour=step*zones.length;
const cream='#fff8d5', honey='#ffba50';
function paint(c,zone,u,options={}){
  const z=typeof zone==='number'?zone:zones.findIndex(m=>m.id===zone);
  if (!zones[z]) return;
  u=clamp(u);
  const {x:lx,y:ly,w:lw}=zones[z];
  const env=fade(u,0,.2,.72,1);
  const alpha=(a,fn)=>{if(a<.003)return;c.save();c.globalAlpha*=clamp(a);fn();c.restore()};
  function drawPoly(pts,co,line,width=1,closed=true){
    c.beginPath();c.moveTo(...pts[0]);for(let j=1;j<pts.length;j++)c.lineTo(...pts[j]);
    if(closed)c.closePath();if(co){c.fillStyle=co;c.fill()}
    if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke()}
  }
  function line(pts,co=cream,w=1){drawPoly(pts,null,co,w,false)}
  function circle(x,y,r,co){c.fillStyle=co;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
  function light(x,y,w,h,co,a,angle=0){
    if(a<=.001||w<.05||h<.05)return;
    c.save();c.globalCompositeOperation='screen';c.globalAlpha*=clamp(a);
    c.translate(x,y);if(angle)c.rotate(angle);c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,co);g.addColorStop(.24,co+'c6');g.addColorStop(.59,co+'4a');g.addColorStop(1,co+'00');
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  function glint(x,y,r,a,co=honey,ang=0){
    if(r<=.1||a<.01)return;
    light(x,y,r*2.9,r*2.9,co,a*.88);
    alpha(a,()=>{c.translate(x,y);c.rotate(ang);c.beginPath();
      c.moveTo(0,-r*1.25);
      for(let i=0;i<4;i++){c.quadraticCurveTo(r*.12,-r*.12,(i%2?1.25:.84)*r,0);c.rotate(PI/2)}
      c.fillStyle='#fffee6';c.fill()
    })
  }
  function path(q,t){
    const k=1-t;return [0,1].map(a=>k*k*k*q[0][a]+3*k*k*t*q[1][a]+3*t*t*k*q[2][a]+t*t*t*q[3][a]);
  }
  function trace(fn,head,tail,w,co,a,shine=0){
    let l=max(0,head-tail),h=min(head,1);if(l>=h||a<=0)return;
    const left=[],right=[];
    for(let j=0;j<=32;j++){
      const s=mix(l,h,j/32),[x,y]=fn(s),[px,py]=fn(s+.002);
      const t=Math.atan2(py-y,px-x),r=w*clamp((s-head+tail)/tail)**.85;
      left.push([x-r*sin(t),y+r*cos(t)]);right.unshift([x+r*sin(t),y-r*cos(t)])
    }
    alpha(a,()=>drawPoly([...left,...right],co));
    if(shine&&head<1){const [x,y]=fn(h);glint(x,y,shine,a*smooth((1-head)*10),co,head*.7)}
  }
  function leaf(x,y,sz,theta,co,inner){
    c.save();c.translate(x,y);c.rotate(theta);c.scale(sz,sz);
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(.36,-.43,1,0);c.quadraticCurveTo(.33,.31,0,0);c.fillStyle=co;c.fill();
    if(inner)drawPoly([[0,0],[.85,-.016],[.33,.12]],inner);c.restore()
  }
  // Un seul signe de sélection, posé sur le filet qui existe déjà sous le mot.
  function accent(){
    const a=options.repos?1:fade(u,0,.11,.84,.995);
    const open=options.repos?1:fade(u,-.04,.30,.71,1);
    if(a<.002)return;
    const L=44+(lw-44)*open, x=lx, y=ly;
    light(x,y-10,L*1.48,48,'#ffb041',.32*a);
    light(x,y,L*1.15,10,'#ffc156',.58*a);
    alpha(a,()=>{
      c.translate(x,y);
      for(let dir of [1,-1]){
        c.save();c.scale(dir,1);
        let grad=c.createLinearGradient(0,0,L+2,0);
        grad.addColorStop(0,'#fffada');grad.addColorStop(.63,'#ffe184');grad.addColorStop(1,'#ffbc47');
        c.beginPath();c.moveTo(2,-1.7);c.quadraticCurveTo(L*.67,-1.8,L-5,-2.4);
        c.quadraticCurveTo(L*.73,2,L*.31,1.8);c.lineTo(1,2);c.closePath();c.fillStyle=grad;c.fill();
        const s=smooth((open-.32)/.62);
        if(s>.001){
          leaf(L-14,-1,s*22,-.69,'#ffda78','#fff4ba');
          leaf(L-24,-1,s*14,-.96,'#eaa742','#fff2be');
          leaf(L-9,-1,s*20,-.16,'#ffe587','#fff5d0');
          leaf(L-20,1,s*13,.45,'#f8b94e','#ffde76');
        }
        if(!options.repos)glint(L-3,-2,4.7+4*sin(PI*clamp(u/.38)),.96-.45*s,'#ffbf35',.1);
        c.restore()
      }
      drawPoly([[-12,0],[0,-8],[12,0],[0,8]],'#ffc557','#fff5bc',1.5);
      drawPoly([[-6,0],[0,-4],[6,0],[0,4]],'#fffbe0');
    });
    if(!options.repos)glint(x,y,12,fade(u,.045,.16,.17,.36),'#ffc031',.1);
  }
  // Feuillet courbé. Le pli et la rotation changent ensemble pendant la montée.
  function paper(x,y,w,t,a){
    alpha(a,()=>{
      c.translate(x,y);c.rotate(-.27-.44*sin(t*TAU-.75)-.68*t);
      c.scale(w,w);
      const f=.28+.73*abs(cos(PI*(t*1.32-.09))), b=.15*sin(t*TAU*1.4);
      const at=(s,k)=>[s-.5+k*.12,k*.57*f+.13*sin((s*1.4-t*1.8)*PI)+b*(s-.5)];
      for(let j=0;j<20;j++){
        const a=j/20,h=(j+1)/20,br=.5-.5*cos((a*1.4-t*1.8)*PI);
        const co='rgb('+Math.round(227+28*br)+','+Math.round(209+42*br)+','+Math.round(183+47*br)+')';
        drawPoly([at(a,-.5),at(h,-.5),at(h,.5),at(a,.5)],co,co,.014)
      }
      for(const [k,col] of [[-.5,'#fffce7'],[.47,'#d79854']])
        line(Array.from({length:22},(_,j)=>at(j/21,k)),col,.022);
      drawPoly([at(.26,0),at(.49,-.29),at(.73,0),at(.49,.29)],null,'#d39343',.027);
      line([at(.16,0),at(.84,0)],'#d39343',.026);
    })
  }
  function echos(){
    const arc=[[288,318],[385,274],[284,241],[368,182]];
    const glow=fade(u,0,.23,.49,.82);
    light(292,310,110,56,'#ffa326',.87*glow,-.17);
    light(354,219,126,150,'#51fbff',.52*fade(u,.15,.57,.65,.95));
    const s=clamp((u-.04)/.86),a=fade(s,0,.14,.67,.95),[x,y]=path(arc,s);
    trace(t=>path(arc,t),s+.045,.51,3.8,'#92ffff',a*.7);
    trace(t=>path(arc,t),s+.045,.46,1.5,'#fffee0',a);
    for(let i=0;i<8;i++){
      const j=clamp((s-i*.043)*1.3),p=path(arc,j),k=sin(PI*j);
      glint(p[0]+sin(14*j+i*8)*26*k,p[1]+(rnd(i)-.6)*26,2+rnd(i+3)*4,k*.9,'#94ecfb',i+s)
    }
    light(x,y,60,55,'#8effff',a*.68);
    paper(x,y,68*(.4+.6*sin(PI*s)),s,a);
    trace(t=>path([[327,154],[319,99],[409,83],[442,145]],t),(u-.34)*2.65,.53,1.9,'#dbffff',env,8);
    trace(t=>path([[286,274],[246,328],[235,251],[390,234]],t),(u-.04)*1.85,.56,1.6,'#ebffff',glow,6);
    glint(288,315,14,fade(u,.02,.14,.2,.41));
  }
  function forge(){
    const imp=fade(u,.035,.15,.20,.53);
    light(743,424,154,100,'#ff7220',imp*.66);
    light(814,433,158,31,'#ffba31',.79*env,.05);
    light(748,390,45,91,'#ff9818',imp*.55,.2);
    const shift=clamp((u-.13)/.57);
    trace(t=>path([[698,432],[769,421],[850,444],[908,436]],t),shift*1.5,.72,3.7,'#fffce8',env,15);
    for(let i=0;i<16;i++){
      let t=(u-.073-rnd(i+12)*.15)/(.44+.29*rnd(i));if(t<=0||t>=1)continue;
      const vx=(i%2?1:-1)*(35+95*rnd(i+27)),vy=112+263*rnd(i+1);
      const pos=b=>[740+vx*b,425-b*vy+314*b*b];
      const [x,y]=pos(t);const v=sin(clamp(t*2)*PI*.5)*smooth((1-t)*1.9)*smooth((488-y)/74);
      const l=(2+2*rnd(i+56))*v;
      light(x,y,l*4,l*4,'#ff781b',v*.91);
      alpha(v,()=>{line([pos(t-.046),pos(t)],'#ffae24',l*1.35);line([pos(t-.036),pos(t)],'#ffffbf',l*.68)})
    }
    glint(739,421,21,imp*.85,'#ffa022',u);
    glint(866,438,12,fade(u,.33,.41,.42,.67),'#ffe587',.3);
  }
  function runes(){
    const a=fade(u,.03,.25,.71,.96);
    light(440,711,168,170,'#19d7f0',a*.52);
    const pts=[[446,624],[493,699],[480,744],[440,799],[419,768],[383,700],[402,668]];
    for(let j=0;j<pts.length;j++){
      const n=(j+4)%pts.length,v=fade(u,.035+.069*j,.2+.069*j,.24+.069*j,.53+.069*j);
      alpha(v*.34,()=>drawPoly([pts[n],pts[(n+1)%pts.length],[444,706]],n%2?'#e1fff6':'#81f5ff'))
    }
    // La traînée disparaît derrière le cristal à la fin de sa révolution.
    const orbit=t=>{
      const q=PI*.81+PI*1.40*t,xx=147*cos(q),yy=-49*sin(q);
      return [440+.961*xx+.276*yy,706-.276*xx+.961*yy]
    };
    trace(orbit,(u-.03)*1.43,.34,5,'#67f6ff',env*.82);
    trace(orbit,(u-.03)*1.43,.31,1.95,'#f4fff5',env,13);
    const seq=[[445,676],[464,695],[423,722],[445,741],[445,675]];
    for(let i=0;i<4;i++){
      const b=smooth((u-.10-i*.095)/.15),p=seq[i],q=seq[i+1];
      if(!b)continue;
      const e=[mix(p[0],q[0],b),mix(p[1],q[1],b)];
      alpha(a,()=>{line([p,e],'#ffb743b8',10);line([p,e],'#fff9cc',5)});
      light(...e,28,30,'#ffea76',a*.8)
    }
    [[364,666],[392,779],[548,725],[527,646]].forEach(([x,y],j)=>{
      const b=fade(u,.17+j*.105,.25+j*.105,.32+j*.105,.57+j*.105);
      light(x,y,38,47,'#ffbf41',b);glint(x,y,10,b,'#ffdb68',-.17)
    });
    glint(444,685,18,fade(u,.4,.55,.57,.9),'#ffdf67',.2);
  }
  function camp(){
    let f=env*(.90+.06*sin(31*u)+.04*sin(42*u+.4));
    light(291,1030,145,85,'#ff7b13',f*.88);
    light(299,990,60,47,'#ffa220',.59*f);
    light(180,902,109,118,'#ffa83a',.26*f);
    for(let j=0;j<7;j++){
      const x=260+j*10.6,y=1048+3*sin(j),k=j*1.65+u*19,w=7+4*sin(k+.2);
      const l=21+14*(1+sin(k))+9*cos(k*.73),dx=9*sin(k+.7);
      alpha(f*.72,()=>{
        c.translate(x,y);c.beginPath();c.moveTo(-w,0);
        c.bezierCurveTo(-w-4,-l*.37,dx+2,-l*.84,dx,-l);
        c.bezierCurveTo(dx+2,-l*.67,w+6,-l*.4,w,0);
        let g=c.createLinearGradient(0,0,0,-l);g.addColorStop(0,'#fff8cd10');g.addColorStop(.24,'#fff8cdfa');g.addColorStop(.34,'#ffdf65');g.addColorStop(1,'#ff822812');
        c.fillStyle=g;c.fill()
      })
    }
    for(let j=0;j<3;j++){
      const b=(u-.115*j)/.77;
      if(b<0||b>1)continue;
      const p=t=>[296-7*j+(-19+10*j)*t+15*sin(8*t-j*.6+3*b),961-112*t];
      const v=sin(PI*b)*.79;
      trace(p,b*1.19,.82,8.5,'#fff4d5',v*.4);
      trace(p,b*1.19,.75,3.15,'#fff1c8',v*.68)
    }
    for(let j=0;j<9;j++){
      const b=(u-rnd(j)*.41)/.59;if(b<0||b>1)continue;
      const x=293+(j%2?1:-1)*(35+23*rnd(j+1))+12*sin(b*6+j),y=1031-108*b;
      const v=sin(b*PI);light(x,y,14,14,'#ff8b1e',v);
      alpha(v,()=>drawPoly([[x-2,y+4],[x+2,y-5],[x+3,y+1]],'#fff5aa'))
    }
  }
  // Oiseau plié. Les deux ailes tournent autour du pli central.
  function oiseau(x,y,k,t,a){
    alpha(a,()=>{
      c.translate(x,y);c.rotate(-.30+.24*sin(t*TAU));c.scale(k,k);
      const flap=.43+1.06*cos(PI*5*t);
      const wing=(dir)=>{
        const dx=dir*cos(flap)*16,dy=-sin(flap)*39+dir*cos(flap)*9;
        const root=[-4,-2], back=[-21,-1],tip=[-18+dx,dy-5],fold=[-7+dx*.7,dy*.43-4];
        drawPoly([back,tip,fold,root],dir<0?'#ead6c8':'#ffe6c6','#ffffed',1.25);
        drawPoly([root,tip,fold,[6,-3]],dir<0?'#fff5de':'#fffdf4');
        line([root,tip],'#fffef8',.85)
      };
      wing(-1);
      drawPoly([[-37,-9],[-6,0],[12,-5],[-5,9]],'#edbe85','#fffbe7',1.2);
      drawPoly([[-35,-7],[-13,0],[3,0],[-13,4]],'#fff9ef');
      drawPoly([[-8,8],[20,-17],[28,-6],[19,-10],[12,0]],'#fff8e6','#fffaf6',1.15);
      drawPoly([[19,-16],[28,-6],[19,-10]],'#ffba4c');
      wing(1);
    })
  }
  function recompenses(){
    const a=fade(u,.02,.22,.52,.86);
    light(688,845,92,72,'#ffb329',a*.42);
    light(678,831,41,44,'#fffebe',a*.38);
    for(const d of [-1,1])trace(t=>path([[683,831],[673+42*d,805],[678+43*d,835],[683,831]],t),(u-.02)*3.49,.74,2.1,'#ffeda1',a);
    glint(684,831,13,fade(u,.08,.23,.27,.54),'#ffc333',.2);
    const b=clamp((u-.15)/.84),s=fade(b,0,.17,.77,1);
    const flying=t=>path([[674,834],[557,854],[575,735],[662,735]],t);
    const [x,y]=flying(b);
    trace(flying,b,.41,1.9,'#ffdf84',s*.84);
    for(let j=0;j<7;j++){
      const w=b-j*.048;if(w<0)continue;
      const [px,py]=flying(w);
      glint(px-11+rnd(j)*24,py+20*sin(j*4+b*3),3.7,s*.82,'#ffc844',b)
    }
    light(x,y,52,48,'#ffd57d',s*.65);
    oiseau(x,y+5*sin(b*5*PI),.45+.70*sin(b*PI),b,s);
  }
  function piece(x,y,t,k,a){
    alpha(a,()=>{
      c.translate(x,y);c.rotate(-.32+.46*t);c.scale(k,k);
      const turns=1.44*TAU*t-.92, xScale=.07+.93*abs(cos(turns)),gap=sin(turns)*5;
      for(let j=5;j>=0;j--){
        c.save();c.translate(gap*j/5,0);c.scale(xScale,1);
        circle(0,0,20,j===0?'#ffe87e':(j===5?'#884218':'#be5d1b'));c.restore()
      }
      c.scale(xScale,1);
      circle(0,0,17.4,'#b7601b');circle(0,0,15.4,'#ffbd42');
      drawPoly([[-12,0],[-4,-3],[0,-14],[4,-3],[12,0],[4,3],[0,14],[-4,3]],'#984916');
      drawPoly([[-11,-1],[-3,-4],[0,-14],[4,-4],[12,-1],[3,2],[0,11],[-3,2]],'#fff1a3');
      circle(0,-1,2.4,'#ffbb36');
      c.beginPath();c.arc(0,0,18.3,-2.9,-1.2);c.strokeStyle='#ffffdb';c.lineWidth=2.8;c.stroke()
    })
  }
  function boutique(){
    const a=fade(u,.01,.26,.65,.95),b=clamp((u-.02)/.94);
    light(353,1268,85,80,'#ffb91e',a*.60);
    light(353,1268,35,32,'#ffde52',a*.52);
    for(let i=0;i<8;i++){
      const t=TAU*b*(i%2?.83:1.15)+i*2.7;
      const x=353+sin(t)*(13+8*rnd(i)),y=1269+14*cos(t)+6*sin(3*t);
      alpha(a,()=>leaf(x,y,10,t,'#fff6b8','#ffa934'))
    }
    const c1=fade(b,.06,.22,.78,.99), x=353-12*sin(b*TAU), y=1222-51*4*b*(1-b);
    light(x,y,51,48,'#ffb638',.7*c1);
    piece(x,y,b,.6+.49*sin(b*PI),c1);
    glint(x+13,y-12,9,fade(b,.32,.43,.45,.65),'#fff37b');
    trace(t=>path([[325,1286],[302,1233],[380,1225],[382,1268]],t),b*1.63,.37,2.7,'#fffbe6',a,8);
    glint(351,1229,13,fade(u,.65,.82,.84,1),'#ffc43c',.4)
  }
  function lanterne(x,y,k,t,a){
    light(x,y,64*k,69*k,'#ff8b23',a*.7);
    alpha(a,()=>{
      c.translate(x,y);c.rotate(-.18+.23*sin(6.5*t));c.scale(k,k);
      const g=c.createLinearGradient(0,-26,0,22);g.addColorStop(0,'#e16826');g.addColorStop(.42,'#ffaf39');g.addColorStop(1,'#ffe992');
      drawPoly([[-16,-26],[13,-26],[19,-18],[15,17],[11,22],[-13,22],[-17,17],[-20,-18]],g,'#ffe68a',1.45);
      drawPoly([[-16,-26],[13,-26],[19,-18],[-20,-18]],'#ac4225');
      drawPoly([[-20,-18],[-10,-18],[-8,20],[-13,22],[-17,17]],'#ca562c77');
      line([[-10,-18],[-8,20],[9,20],[12,-18]],'#ffec93',1.23);
      drawPoly([[-14,20],[0,18],[14,20],[11,24],[-11,24]],'#ffba56','#ffe39a',1);
      drawPoly([[0,-12],[3,-5],[8,-2],[3,1],[0,10],[-3,1],[-8,-2],[-3,-5]],'#fff9bb');
      glint(0,16,6+sin(t*19),.95,'#ffbe31');
      c.beginPath();c.moveTo(-10,22);c.bezierCurveTo(-11,34,8*sin(9*t),32,-20+9*cos(t*8),40);
      c.strokeStyle='#f49750';c.lineWidth=2;c.stroke()
    })
  }
  function evenements(){
    const a=fade(u,.025,.19,.59,.9);
    light(844,1211,115,124,'#ff9227',a*.49);
    light(839,1234,70,62,'#ffda51',a*.65);
    light(734,1254,115,56,'#ec9036',a*.36,-.17);
    const b=clamp((u-.045)/.95),v=fade(b,.02,.2,.77,1);
    const [x,y]=path([[809,1248],[770,1234],[765,1200],[782,1152]],b);
    for(let i=0;i<8;i++){
      const t=(b-rnd(i)*.45)/.55;if(t<0||t>1)continue;
      const px=806-30*t+26*sin(i*3.1+2*t),py=1265-94*t;
      alpha(v*sin(PI*t),()=>leaf(px,py,12,8*t+i,'#ffe69a','#ffbd32'))
    }
    glint(818,1248,12,fade(u,.03,.17,.23,.53),'#ffb926',.2);
    lanterne(x,y,1.12-.40*b,b,v);
    for(const [x,y,i] of [[744,1180,0],[683,1211,1],[595,1208,2],[558,1268,3]]){
      const f=fade(u,.3+.079*i,.53+.07*i,.61+.06*i,.8+.063*i);
      light(x,y,36,39,'#ffaf35',f*.85);
      light(x,y,12,17,'#ffe666',f*.95)
    }
  }
  c.save();
  c.lineCap='round';c.lineJoin='round';
  if(!options.repos)[echos,forge,runes,camp,recompenses,boutique,evenements][z]();
  accent();
  c.restore()
}

/* Ce contrôleur ne gère que les effets visuels. Les boutons conservent leurs actions. */
function monter(canvas,options={}){
  const c=canvas.getContext('2d',{alpha:true});
  const mq=window.matchMedia('(prefers-reduced-motion: reduce)');
  let raf=0,timer=0,mode=null,prev=-100,lastId=-1;
  const reduit=()=>mq.matches||!!options.reduit;
  const clear=()=>c.clearRect(0,0,W,H);
  function stop(){
    if(raf)cancelAnimationFrame(raf);
    clearTimeout(timer);
    raf=timer=0;mode=null;clear();lastId=-1
  }
  function resize(){
    const w=canvas.getBoundingClientRect().width;
    const ratio=min(1.25,(w||W)*min(window.devicePixelRatio||1,2.5)/W);
    canvas.width=Math.round(W*ratio);
    canvas.height=Math.round(H*ratio);
    c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0)
  }
  function tick(now){
    if(!mode)return;
    if(now-prev<1000/30-1.6){raf=requestAnimationFrame(tick);return}
    prev=now;
    const t=(now-mode.start)/1000;
    const i=mode.tour?Math.floor(t/step):mode.i;
    const local=mode.tour?t-step*i:t;
    clear();
    if((mode.tour?t>=tour:t>=mode.duree)||document.hidden){stop();return}
    if(local<mode.duree){
      paint(c,i,local/mode.duree);
      if(i!==lastId){lastId=i;if(options.onChange)options.onChange(zones[i])}
    }
    raf=requestAnimationFrame(tick)
  }
  function start(i,all,duree){
    stop();
    if(document.hidden||!zones[i])return;
    if(reduit()){
      if(!all){
        paint(c,i,.5,{repos:true});
        if(options.onChange)options.onChange(zones[i]);
        timer=setTimeout(stop,650)
      }
      return
    }
    prev=-100;
    mode={i,tour:all,duree,start:performance.now()-(all?0:80)};
    tick(performance.now())
  }
  const change=()=>stop();
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  document.addEventListener('visibilitychange',change);
  mq.addEventListener('change',change);
  resize();
  return {
    jouer:(id,duree=1.48)=>start(zones.findIndex(m=>m.id===id),false,max(.24,duree)),
    visite:()=>start(0,true,long),
    arreter:stop,
    detruire(){stop();observer.disconnect();document.removeEventListener('visibilitychange',change);mq.removeEventListener('change',change)}
  }
}
export const Gestes={largeur:W,hauteur:H,zones,peindre:paint,monter,duree:long,intervalle:step,tour};
