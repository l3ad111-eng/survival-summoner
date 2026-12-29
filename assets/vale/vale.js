/* Starfall Vale | private scene adapter for 2.92.32. No save state. */
window.VALE=(()=>{
'use strict'
const data=window.VALE_MAP, atlas=window.VALE_ATLAS, base=new URL('.',document.currentScript.src)
const pages=Object.create(null), round=Math.round, sin=Math.sin, low=matchMedia('(prefers-reduced-motion:reduce)')
const outdoor=['gardens','village'], indoor=['halls','rooms']
function fetchPage(id){
 let im=pages[id]
 if(im)return im
 im=new Image();pages[id]=im; im.decoding='async'
 im.src=new URL(id+'.webp',base).href
 return im
}
function ready(id){const a=pages[id];return !!(a&&a.complete&&a.naturalWidth)}
function warm(){
 const ims=outdoor.map(fetchPage);ims.push(IMG,window.LOBBY_GRI)
 data.busy=true
 Promise.allSettled(ims.map(a=>a.decode())).then(()=>{data.busy=false})
}
function open(){indoor.forEach(fetchPage)}
const breadth={hen:14,goat:23,boar:22,cow:29,sheep:20,ostr:18,deer:23,hcow:30,phx:22,rab:13,turt:15,qilin:24,drake:24}
function animal(c,id,k,w){
 const a=atlas[id],width=breadth[k],height=round(width*a.rect[3]/a.rect[2])
 c.save();c.translate(round(w.x),round(w.y));if(w.f<0)c.scale(-1,1)
 shadow(c,0,0,width*.34,width*.08);sprite(c,id,0,0,width,height);c.restore()
}
function crop(k,stage){
 const b=document.createElement('canvas');b.width=60;b.height=38
 const c=b.getContext('2d'),id='grow_'+(stage===3?k:'leaf'+(stage+1)),size=[6,9,12,15][stage]
 for(let y=0;y<3;y++)for(let x=0;x<4;x++){
  const u=7+14*x+(y%2)*2,v=15+y*10+(x%2)
  shadow(c,u,v,size*.36,1);sprite(c,id,u,v,size,size)
 }
 return b
}
function farmOpen(){open();fetchPage('husbandry')}
function close(fromFarm){if(window.FARMX?.on)return;
 delete pages.husbandry;if(fromFarm&&window.INS?.k)return;for(const p of indoor)delete pages[p]
 if(cache){cache.width=cache.height=1;cache=null}
}
function sprite(c,id,x,y,w,h){
 const a=atlas[id];if(!a||!ready(a.page))return false
 const r=a.rect;c.drawImage(pages[a.page],r[0],r[1],r[2],r[3],round(x-w*.5),round(y-h),round(w),round(h))
 return true
}
function shadow(c,x,y,w,h){
 c.fillStyle='#0c071a8c';c.beginPath();c.ellipse(x,y,w,h,0,0,7);c.fill()
}
function gleam(c,x,y,t,blue,n=4){
 if(low.matches)t=0
 const a=c.globalAlpha;c.fillStyle=blue?'#a7eeff':'#ffe38b'
 for(let i=0;i<n;i++){let p=(t*.00087+i*.377+x*.21)%1;c.globalAlpha=a*(1-p);c.fillRect(round(x+sin(t*.002+i*11)*n*.8),round(y-p*(5+n)),1,i%3===2?2:1)}
 c.globalAlpha=a
}
const tier=l=>l>=31?6:l>=21?5:l>=16?4:l>=11?3:l>=5?2:l>0?1:0
function build(c,k,t){
 let l=S.b[k],i=tier(l),p=PL[k],x=p[0],y=p[1],d=bdim(k),a=atlas[k+i]
 if(!i||!a)return
 let w=round(d.hw*(1.94+i*.067)),h=Math.min(y+d.hh-12,round(w*Math.min(1.09,a.rect[3]/a.rect[2])*.94)),v=y+d.hh
 shadow(c,x,y+3,d.hw+2,d.hh);sprite(c,k+i,x,v,w,h)
 if(k==='smith'||k==='altar'||k==='infirmary')gleam(c,x,v-h*.32,t,k!=='smith',4+i)
 if(!low.matches&&(k==='smith'||k==='restaurant'||k==='inn')){
 let a=c.globalAlpha;c.fillStyle='#d7c7cd'
 for(let j=0;j<5;j++){let q=(t/2900+j*.2)%1;c.globalAlpha=a*(1-q)*.36;let s=1+q*4;c.fillRect(round(x-w*.21+sin(t/750+q)*q*4),round(v-h*.81-q*14),s,s)}
 c.globalAlpha=a}
 BTX=1;try{lbl('Lv'+l,x,Math.max(7,v-h-5),6.5,i>4?'#ffe5a4':'#efeaff');lbl(BL[k][0],x,v+8,6,'#ffe8cd')}finally{BTX=0}
}
function torch(c,x,y,t,l){let i=tier(l);if(!i)return;let h=15+i*1.5;sprite(c,'torch'+i,x,y,8+i,h);gleam(c,x,y-h*.77,t,i>=5,3)}
function lobby(c,t,noCry){
 const [x,y]=LBP,lv=S.b.lobby||1,i=tier(lv),z=lv>=20?3:lv>=10?2:1,w=72+i*4
 shadow(c,x,y+6,45,18);sprite(c,'lobby'+i,x,y-4,w,w*.79)
 sprite(c,'sundial',x,y+17,51,24)
 if(!noCry){sprite(c,'crys'+z,x,y+7-(low.matches?0:sin(t/630)*2),26+4*z,42+z*4);gleam(c,x,y-19,t,true,10)}
 if(window.PETS!==null){lbl('Lv'+lv,x,y-w*.79-10,6.5,'#ffdc90');lbl('ล็อบบี้หลัก',x,y+27,6,'#eee4ff')}
 return true
}
function gate(c,t){let [x,y]=WG();shadow(c,x,y,24,9);sprite(c,'gate',x,y+3,51,61);gleam(c,x,y-10,t,true,10);lbl('ประตูวาร์ป',x,y-65,6,'#f4e0ff');return true}
function fountain(c,t){let [x,y]=LC;shadow(c,x,y+3,30,12);sprite(c,'font',x,y+12,56,48)
 if(low.matches)return
 let a=c.globalAlpha;c.fillStyle='#b5f6ff'
 for(let i=0;i<14;i++){let p=(t*.0012+i*.15)%1;c.globalAlpha=a*(1-p*.57);c.fillRect(round(x+sin(i*23)*p*10),round(y-17+p*p*19),1,2)}
 c.globalAlpha=a
}
function bridge(c,x,y,w,front){
 const row=y;y-=front?0:24
 if(row===156){
  ctx.fillStyle='#4a3541';ctx.fillRect(x-w/2,y-4,w,4)
  ctx.fillStyle='#c48954';ctx.fillRect(x-w/2,y-5,w,1)
  for(let j=-40;j<=40;j+=10){ctx.fillStyle='#382232';ctx.fillRect(x+j,y-8,3,9);ctx.fillStyle='#e3b471';ctx.fillRect(x+j,y-8,3,1)}
  for(let s of [-1,1])sprite(c,'lamp',x+s*(w/2-4),y,8,18)
  return
 }
 if(row===531){for(let j=-36;j<48;j+=24)sprite(c,'railing',x+j,y+1,25,11)
 for(let s of [-1,1])sprite(c,'torch1',x+s*44,y,8,19)
 return}
 c.fillStyle='#1f1625';c.fillRect(x-w/2,y-6,w,6)
 for(let j=0;j<w-2;j+=5){c.fillStyle=j%10?'#645067':'#524760';c.fillRect(x-w/2+j,y-6,4.6,4);c.fillStyle='#b39886';c.fillRect(x-w/2+j,y-6,4.6,1)}
 for(let s of [-1,1]){let u=x+s*(w/2-4);sprite(c,'pillar',u,y+1,9,14);sprite(c,'lamp',u,y-9,6,14)}
}
let ctx,clock
function item(p){
 const [id,x,y,w,h,z,fx,rx,ry,ax,ay]=p
 if(id==='deck')return [[y-24,()=>bridge(ctx,x,y,w,false)],[y+1,()=>bridge(ctx,x,y,w,true)]]
 return [[z,()=>{
 
 sprite(ctx,id,x+w*(.5-ax),y+h*(1-ay),w,h)
 if(fx)gleam(ctx,x,y-h*(fx===1?.72:.45),clock,fx===2,3)
 }]]
}
const table=data.props.map(item)
const shade=data.props.map(([k,x,y,w,h,z,f,rx,ry])=>[-1e5,()=>{if(k==='arch'){shadow(ctx,x-rx,y,5,2.5);shadow(ctx,x+rx,y,5,2.5)}else if(k!=='pier')shadow(ctx,x+.5,y+.25,rx*1.08,ry)}])
function props(c,it,t,l,u,r,b){
 ctx=c;clock=t
 for(let i=0;i<table.length;i++){
 const p=data.props[i];if(p[1]+p[3]*.5<l||p[1]-p[3]*.5>r||p[2]+p[4]*.28<u||p[2]-p[4]>b)continue
 if(data.props[i][7])it.push(shade[i]);it.push(table[i][0]);if(table[i][1])it.push(table[i][1])
 }
}
const ids={
 blkH:'coverWhite',blkW:'coverGold',quiltSl:'coverBlue',quilt4:'coverRed',bed4:'velvetBed',bedH:'wardBed',bedSl:'grayBed',bedW:'grayBed',benchBed:'cot',benchT:'benchIn',benchW:'benchIn',bench:'benchIn',banq:'tableCloth',tableC:'tableCloth',table:'rtable',booth:'pew',kneeler:'stool',chairD:'chair',backbar:'kegRack',barrel:'barrel',basinStand:'basin',boots:'armor',robes:'wardrobe',curtain:'screen',display:'wardrobe',gearTable:'workbench',arm:'seat',armorRep:'armor',shieldStand:'shieldStand',tally:'files',barStool:'stool',rtab:'rtable',larder:'pantry',armchair:'seat',pack:'sack',sacks:'sack',pallet:'cargo',crates:'cargo',ore:'rock',coldChest:'chest',chestR:'chest',showcase:'safe',bottles:'potions',dryRack:'herbs',scuttle:'bucket',pot:'cauldron',quench:'tub',stove:'stove',range:'stove',range2:'stove',oven2:'forge',forgeBig:'forge',firepit:'fire',heater:'brazier',grinder:'grind',prep:'workbench',pass:'counter',island:'workbench',woodpile:'firewood',ledger:'files',artifact:'crys4',brazG:'torch2',candleRack:'candelabra',candleSteps:'candle',cageH:'cage',crystal:'crys1',bonePile:'bones',lantern:'lamp',leak:'bucket',books:'bookcase',mop:'broom',medTable:'tableCloth',menuStand:'notice',mortarT:'alembic',night:'desk',post:'pillar',podium:'lectern',offer:'bowl',dummyS:'dummy',pell:'practice',quintain:'dummyA',trainRack:'rack',rackW:'bookcase',rackT:'rack',rope:'bag',ropeRing:'basket',rugBear:'pelt',sarcoS:'sarco',scaleP:'scale',tubB:'tub',tubF:'tub',wash:'basin',wax:'candle',altarM:'altarT',altarB:'shrine'
}
function name(k){let id=ids[k]||k;return atlas[id]?id:null}
let cache=null,last='',lv=-1
function floor(g,k,z,i,j){
 const {x,y,w,h,wall:b}=z,stone=k==='smith'||k==='altar'||k==='infirmary'
 g.save();g.beginPath();g.rect(x,y,w,h);g.clip()
 sprite(g,'tile'+(stone?0:5),x+w/2,y+h,w,h-b+1)
 g.fillStyle=stone?'#16122859':'#1c122551';g.fillRect(x,y,w,h)
 if(i>=2&&h-b>65&&(!stone||k!=='smith')&&(j===0||j%3===1||k==='altar')){g.globalAlpha=.45+.05*i;sprite(g,k==='altar'?'tile6':'tile7',x+w*.5,y+h-(h-b)*.16,w*(i>=4?.69:.48),(h-b)*.62);g.globalAlpha=1}
 if(b>0){g.save();g.beginPath();g.rect(x,y,w,b);g.clip()
 const parts=Math.max(1,Math.round(w/(b*2.2))),pw=w/parts
 for(let n=0;n<parts;n++){
 let id='hall-'+k
 if(k==='inn'&&z.k==='kit')id='hall-restaurant'
 if(k==='inn'&&z.k==='nursery')id='hall-infirmary'
 if(k==='train'&&z.k==='armory')id='hall-store'
 sprite(g,id,x+pw*(n+.5),y+b,pw+1,Math.max(b,pw*.5))
 }
 g.restore()
 let sh=g.createLinearGradient(0,y+b,0,y+b+28);sh.addColorStop(0,'#110c1999');sh.addColorStop(1,'#110c1900');g.fillStyle=sh;g.fillRect(x,y+b,w,28)
 for(let q of [x+7,x+w-7]){
 sprite(g,'pillar',q,y+b+7,15,b+7)
 if(i>=3)sprite(g,'lamp',q,y+b-7,10,24)
 if(i>=4)sprite(g,'banner',q+(q<x+10?13:-13),y+b*.72,18,b*.65)
 }
 if(i>=5)sprite(g,'stained',x+w*.5,y+b*.6,32,32)
 if(i>=6)sprite(g,'crys4',x+w*.5,y+b*.85,17,28)
 }
 let light=g.createRadialGradient(x+w*.5,y+b,w*.06,x+w*.5,y+b,w*.71);light.addColorStop(0,k==='altar'?'#ad72ff28':'#ffba7026');light.addColorStop(1,'#100a1c4c');g.fillStyle=light;g.fillRect(x,y,w,h)
 g.strokeStyle='#1b1420';g.lineWidth=6;g.strokeRect(x,y,w,h);g.strokeStyle=i>4?'#c69960':'#684337';g.lineWidth=1;g.strokeRect(x+3,y+3,w-6,h-6)
 g.restore()
}
function inside(c,k,D){
 const i=tier(S.b[k])
 if(!ready('halls')||!ready('rooms')){
 open();c.fillStyle='#f7ddab';c.font='bold 12px sans-serif';c.textAlign='center';c.fillText('✦',INS.cam.x,INS.cam.y);return false
 }
 if(!cache||k!==last||i!==lv){
 cache=document.createElement('canvas');cache.width=D.W;cache.height=D.H;last=k;lv=i
 let g=cache.getContext('2d');g.imageSmoothingEnabled=true;g.fillStyle='#0e0a13';g.fillRect(0,0,D.W,D.H)
 const zones=D.zones||[{x:0,y:0,w:D.W,h:D.H,wall:112}]
 zones.forEach((z,j)=>floor(g,k,z,i,j))
 for(let L of D.links||[]){
 let horiz=Math.abs(L.pa[0]-L.pb[0])>Math.abs(L.pa[1]-L.pb[1]),a=zones.find(z=>z.k===L.a),b=zones.find(z=>z.k===L.b),w=L.w||20
 if(!a||!b)continue
 if(horiz){const x=Math.max(a.x,b.x),y=(L.pa[1]+L.pb[1])/2;sprite(g,'tile5',x,y+w/2,11,w)}
 else{let z=a.y>b.y?a:b,x=(L.pa[0]+L.pb[0])/2,y=z.y,h=z.wall+10
 sprite(g,'tile5',x,y+h-5,w,h)
 for(let d of [-1,1]){g.fillStyle='#2d1921';g.fillRect(x+d*w/2-2,y-5,4,h);g.fillStyle='#ae7847';g.fillRect(x+d*w/2,y-5,1,h)}
 if(L.st)for(let j=0;j<h;j+=5){g.fillStyle='#170c1899';g.fillRect(x-w/2,y-5+j,w,2)}
 }}
 sprite(g,'tile7',D.door[0],D.H,29,12)
 for(let it of D.items){it.vale=name(it.s.valeKey);if(it.s.h>=10)shadow(g,it.x,it.y-2,it.s.w*.45,3)}
 }
 c.drawImage(cache,0,0);return true
}
function furn(c,o,dx,t){
 let s=o.s,x=o.x+dx
 if(!o.vale)return
 if(o.vale==='backbar'||o.vale==='kegRack'||o.vale==='benchL'||o.vale==='rack'||o.vale==='bookcase'||o.vale==='pantry'){
 const n=Math.max(1,round(s.w/Math.max(14,s.h*1.8)))
 for(let i=0;i<n;i++)sprite(c,o.vale,x-s.w*.5+s.w/n*(i+.5),o.y,s.w/n,s.h)
 }else sprite(c,o.vale,x,o.y,s.w,s.h)
 if(o.vale==='forge'||o.vale==='fire'||o.vale==='stove'||o.vale==='candelabra')gleam(c,x,o.y-s.h*.36,t,false,4)
}
function farm(n,plots){
 const v=document.createElement('canvas');v.width=240;v.height=400;const c=v.getContext('2d')
 sprite(c,'tile1',120,400,240,400)
 sprite(c,'tile2',120,194,216,120)
 for(let x of [81,159])sprite(c,'tile2',x,383,14,165)
 sprite(c,'tile2',120,220,240,23)
 sprite(c,'stable',49,76,86,72);sprite(c,'mine'+tier(S.b.mine),195,72,83,69);sprite(c,'pillar',206,63,12,47);sprite(c,'hay',106,69,28,23)
 for(let x of [33,65,97,129,161,193,225]){sprite(c,'fence',x,83,32,18);sprite(c,'fence',x,197,32,17)}
 sprite(c,'trough',53,93,35,14);sprite(c,'well',145,66,33,31)
 plots.forEach((p,j)=>{c.fillStyle='#2a1e27';c.fillRect(p.x-2,p.y-2,64,34);sprite(c,j<n?'tile2':'tile4',p.x+30,p.y+30,60,30)
 if(j>=n)sprite(c,'stones',p.x+30,p.y+24,38,16)})
 sprite(c,'tile5',120,400,30,17);return v
}
function grave(c,x,y,V,t){
 shadow(c,x,y,32,14)
 for(let s of [-1,1]){
 sprite(c,'wall',x+s*20,y-3,31,17)
 sprite(c,'pillar',x+s*31,y+8,10,21)
 sprite(c,'candle',x+s*29,y+9,7,11);gleam(c,x+s*29,y+1,t,false,2)
 }
 for(let i=0;i<V.length;i++){
 const a=x-21+i%4*14+(i>>2)%2*3,b=y-4+(i>>2)*7
 sprite(c,'tomb',a,b,10,14)
 if(V[i].fl||V[i].heir)sprite(c,'flower',a+2,b+1,6,4)
 if(V[i].heir||S.time-(V[i].dt||0)<2880)gleam(c,a,b-4,t,false,2)
 }
 sprite(c,'arch',x,y+17,23,21)
}
let barge; function ship(){if(barge)return barge;let s=document.createElement("canvas");s.width=58;s.height=26;s.ax=29;s.ay=17;s.eng=[[0,13],[0,11]];s.cells=[];let g=s.getContext("2d");if(sprite(g,"airship",29,26,58,26)){let d=g.getImageData(0,0,58,26).data;for(let y=0;y<26;y+=3)for(let x=0;x<58;x+=3)if(d[(y*58+x)*4+3])s.cells.push([x,y]);barge=s}return s}
return {animal,crop,farmOpen,grave,ship,sprite,tier,build,torch,lobby,gate,fountain,props,open,close,warm,inside,furn,farm,name,ready}
})()
