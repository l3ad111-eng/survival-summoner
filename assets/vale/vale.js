/* Starfall Vale | private scene adapter for 2.92.32. No save state. */
window.VALE=(()=>{
'use strict'
const data=window.VALE_MAP, atlas=window.VALE_ATLAS, base=new URL('.',document.currentScript.src)
const pages=Object.create(null), tries=Object.create(null), retryAt=Object.create(null), round=Math.round, sin=Math.sin, low=matchMedia('(prefers-reduced-motion:reduce)')
const outdoor=['gardens','village'], indoor=['halls','rooms']
function fetchPage(id){
 let im=pages[id]
 if(im&&(!im.complete||im.naturalWidth||tries[id]>=3||performance.now()<(retryAt[id]||0)))return im
 if(!im)tries[id]=0
 const n=tries[id]=1+(tries[id]||0);im=new Image();pages[id]=im;im.decoding='async'
 im.onerror=()=>{retryAt[id]=performance.now()+1000*n}
 im.src=new URL(id+'.webp',base).href+(n>1?'?retry='+n:'')
 return im
}
function ready(id){let a=pages[id];if(a&&a.complete&&!a.naturalWidth)a=fetchPage(id);return !!(a&&a.complete&&a.naturalWidth)}
function warm(){
 const ims=outdoor.map(fetchPage);ims.push(IMG,window.LOBBY_GRI)
 data.busy=true
 Promise.allSettled([...ims.map(a=>a.decode()),window.SSFacade39?.warm(S.b)]).then(()=>{data.busy=false})
}
function open(){indoor.forEach(fetchPage)}
const breadth={hen:14,goat:23,boar:22,cow:29,sheep:20,ostr:18,deer:23,hcow:30,phx:22,rab:13,turt:15,qilin:24,drake:24}
function animal(c,id,k,w){
 const a=atlas[id],width=breadth[k],height=round(width*a.rect[3]/a.rect[2])
 c.save();c.translate(round(w.x),round(w.y));if(w.f<0)c.scale(-1,1)
 shadow(c,0,0,width*.34,width*.08);sprite(c,id,0,0,width,height);c.restore()
}
function crop(k,stage){
 const b=document.createElement('canvas');b.width=180;b.height=114
 const c=b.getContext('2d');c.scale(3,3);c.imageSmoothingEnabled=true;const id='grow_'+(stage===3?k:'leaf'+(stage+1)),size=[6,9,12,15][stage]
 for(let y=0;y<3;y++)for(let x=0;x<4;x++){
  const u=7+14*x+(y%2)*2,v=15+y*10+(x%2)
  shadow(c,u,v,size*.36,1);sprite(c,id,u,v,size,size)
 }
 return b
}
function farmOpen(){open();outdoor.forEach(fetchPage);fetchPage('husbandry');fetchPage('farm-ground')}
function close(fromFarm){if(window.FARMX?.on)return;
 delete pages.husbandry;delete pages['farm-ground'];if(fromFarm&&window.INS?.k)return;for(const p of indoor)delete pages[p]
 window.SSRoom39?.clear()
}
function sprite(c,id,x,y,w,h,t,active=true){
 const a=atlas[id];if(!a||!ready(a.page))return false
 const r=a.rect,xx=round(x-w*.5),yy=round(y-h),ww=round(w),hh=round(h);if(!window.SSProp39?.draw(c,id,pages[a.page],r,xx,yy,ww,hh,t,active,x+y))c.drawImage(pages[a.page],r[0],r[1],r[2],r[3],xx,yy,ww,hh)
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
 const l=S.b[k],i=tier(l),p=PL[k],d=bdim(k),g=window.SSFacade39?.geometry(k,l,d,p)
 if(!i||!g)return
 const {x,y,w,h}=g;shadow(c,p[0],p[1]+3,d.hw+2,d.hh)
 SSFacade39.image(c,k,l,x,y,w,h,sprite)
 BTX=1;try{lbl('Lv'+l,x,Math.max(7,y-h-5),6.5,i>4?'#ffe5a4':'#efeaff');lbl(BL[k][0],x,y+8,6,'#ffe8cd')}finally{BTX=0}
}
function torch(c,x,y,t,l){let i=tier(l);if(!i)return;let h=15+i*1.5;sprite(c,'torch'+i,x,y,8+i,h)}
function castle(c,t){
 const p=data.plan?.landmarks?.castle,l=S.b.lobby||1,g=window.SSFacade39?.castleGeometry(l,p)
 if(!g)return;shadow(c,p[0],p[1]+4,35,17);SSFacade39.image(c,'lobby',l,g.x,g.y,g.w,g.h,sprite)
 BTX=1;try{lbl('Lv'+l,g.x,Math.max(7,g.y-g.h-5),6.5,'#ffdc90');lbl('ล็อบบี้หลัก',g.x,g.y+8,6,'#eee4ff')}finally{BTX=0}
}
function lobby(c,t,noCry){
 const [x,y]=LBP,lv=S.b.lobby||1,z=lv>=20?3:lv>=10?2:1
 shadow(c,x,y+3,14,7);sprite(c,'sundial',x,y+11,38,17)
 if(!noCry)sprite(c,'crys'+z,x,y+6,26+4*z,42+z*4,t)
 if(!noCry)lbl('แท่นเดินทางลอบบี้รวม',x,y+18,5.5,'#eee4ff')
 return true
}
function gate(c,t){let [x,y]=WG();shadow(c,x,y,24,9);sprite(c,'gate',x,y+3,51,61);lbl('ประตูวาร์ป',x,y-65,6,'#f4e0ff');return true}
function fountain(c,t){let [x,y]=LC;shadow(c,x,y+3,30,12);sprite(c,'font',x,y+12,56,48);lbl('น้ำพุ',x,y+19,5.5,'#eee4ff')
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
 }]]
}
const table=data.props.map(item)
const shade=data.props.map(([k,x,y,w,h,z,f,rx,ry])=>[-1e5,()=>{if(k==='arch'){shadow(ctx,x-rx,y,5,2.5);shadow(ctx,x+rx,y,5,2.5)}else if(k!=='pier')shadow(ctx,x+.5,y+.25,rx*1.08,ry)}])
function props(c,it,t,l,u,r,b){
 ctx=c;clock=t
 const cp=data.plan?.landmarks?.castle;if(cp&&cp[0]>l-60&&cp[0]<r+60&&cp[1]>u-25&&cp[1]<b+110)it.push([cp[1]+17,()=>castle(ctx,t)])
 for(const [j,P] of (data.plan?.parcels||[]).entries()){const [x,y]=P.center;if(x>l-30&&x<r+30&&y>u-15&&y<b+15)it.push([-10,()=>lbl('ที่ดินสำรอง '+(j+1),x,y,5,'#d4c698')])}
 for(let i=0;i<table.length;i++){
 const p=data.props[i];if(p[1]+p[3]*.5<l||p[1]-p[3]*.5>r||p[2]+p[4]*.28<u||p[2]-p[4]>b)continue
 if(data.props[i][7])it.push(shade[i]);it.push(table[i][0]);if(table[i][1])it.push(table[i][1])
 }
}
const ids={
 blkH:'coverWhite',blkC:'coverGold',blkW:'coverGold',quiltSl:'coverBlue',quilt4:'coverRed',bed4:'velvetBed',bedH:'wardBed',bedSl:'grayBed',bedW:'grayBed',benchBed:'cot',benchT:'benchIn',benchW:'benchIn',bench:'benchIn',banq:'tableCloth',tableC:'tableCloth',table:'rtable',booth:'pew',kneeler:'stool',chairD:'chair',backbar:'kegRack',barrel:'barrel',basinStand:'basin',boots:'armor',robes:'wardrobe',curtain:'screen',display:'wardrobe',gearTable:'workbench',arm:'seat',armorRep:'armor',shieldStand:'shieldStand',tally:'files',barStool:'stool',rtab:'rtable',larder:'pantry',armchair:'seat',pack:'sack',sacks:'sack',pallet:'bedroll',crates:'cargo',ore:'rock',coldChest:'chest',chestR:'chest',showcase:'safe',bottles:'potions',dryRack:'herbs',scuttle:'bucket',pot:'cauldron',quench:'tub',stove:'stove',range:'stove',range2:'cauldron',oven2:'stove',forgeBig:'forge',firepit:'fire',heater:'brazier',grinder:'grind',prep:'workbench',pass:'counter',island:'workbench',woodpile:'firewood',ledger:'files',artifact:'crys4',brazG:'torch2',candleRack:'candelabra',candleSteps:'candle',cageH:'cage',crystal:'crys1',bonePile:'bones',lantern:'lamp',leak:'bucket',books:'bookcase',mop:'broom',medTable:'tableCloth',menuStand:'notice',mortarT:'alembic',night:'desk',post:'pillar',podium:'lectern',offer:'bowl',dummyS:'dummy',pell:'practice',quintain:'dummyA',trainRack:'rack',rackW:'rack',rackT:'rack',rope:'bag',ropeRing:'basket',rugBear:'pelt',sarcoS:'sarco',scaleP:'scale',tubB:'tub',tubF:'tub',wash:'basin',wax:'candle',altarM:'altarT',altarB:'shrine'
}
function name(k,args){let id=ids[k]||k;if(k==='rackT')id=({grain:'pantry',food:'pantry',water:'kegRack',gear:'cargo',weapon:'rack',armor:'armorD'})[args?.[0]]||'pantry';return atlas[id]?id:null}
function inside(c,k,D){
 if(!ready('halls')||!ready('rooms')||!window.SSRoom39){open();return false}
 for(const it of D.items)if(!it.vale)it.vale=name(it.s.valeKey,it.s.valeArgs)
 return SSRoom39.draw(c,k,D,performance.now())
}
function furn(c,o,dx,t,D){
 let s=o.s,x=o.x+dx
 o.vale=o.vale||name(s.valeKey,s.valeArgs);if(!o.vale)return
 if((s.valeKey==='tubB'||s.valeKey==='tubF')&&ready(atlas.tub.page)&&window.SSProp39?.tub(c,pages[atlas.tub.page],atlas.tub.rect,x,o.y,s.w,s.h,s.valeKey==='tubF',t,x))return;
 if(o.vale==='backbar'||o.vale==='kegRack'||o.vale==='benchL'||o.vale==='rack'||o.vale==='bookcase'||o.vale==='pantry'){
 const n=Math.max(1,round(s.w/Math.max(14,s.h*1.8)))
 for(let i=0;i<n;i++)sprite(c,o.vale,x-s.w*.5+s.w/n*(i+.5),o.y,s.w/n,s.h)
 }else if(o.vale==='cot'||o.vale==='bedroll'){c.save();c.translate(x,o.y-s.h/2);c.rotate(-Math.PI/2);sprite(c,o.vale,0,s.w/2,s.h,s.w,t);c.restore()}else sprite(c,o.vale,x,o.y,s.w,s.h,t,window.SSProp39?.busy(D,o,o.vale)??true)
}
function farm(n,plots){
 // HD terrain is painted in a single rural coordinate system. Sprite anchors remain logical world feet.
 const v=document.createElement('canvas');v.width=720;v.height=1200;const c=v.getContext('2d')
 c.scale(3,3);c.imageSmoothingEnabled=true;c.drawImage(pages['farm-ground'],0,0,240,400)
 const items=[]
 function prop(id,x,y,w,h){const a=atlas[id];if(!a)return;items.push({id,x,y,w,h:h||Math.round(w*a.rect[3]/a.rect[2])})}
 prop('stable',45,72,63);prop('mine'+tier(S.b.mine),192,73,65)
 prop('hay',79,60,21);prop('barrel',92,65,15);prop('well',134,63,26)
 prop('cart',158,69,24);prop('sack',171,69,11);prop('flower',10,34,16);prop('oak',16,70,29);prop('bush',231,71,19)
 // Back fence only: pasture boundaries are outside animal movement. The south gate stays open.
 for(const x of [19,44,69,94,146,171,196,221]){prop('fence',x,83,27,20);prop('fence',x,196,27,20)}
 prop('trough',40,99,31,20);prop('hay',203,99,17,16)
 prop('bush',10,125,18);prop('flower',230,132,15);prop('bush',8,177,14);prop('bush',233,171,14)
 prop('barrel',14,207,13);prop('sack',28,207,12);prop('sign',213,208,17);prop('flower',232,208,14)
 prop('bush',5,239,10);prop('flower',236,279,9);prop('flower',4,316,10);prop('bush',236,357,12)
 prop('flower',13,388,17);prop('bush',228,389,16)
 items.sort((a,b)=>a.y-b.y)
 for(const q of items){shadow(c,q.x,q.y-1,Math.max(2,q.w*.29),Math.max(1,q.h*.09));sprite(c,q.id,q.x,q.y,q.w,q.h)}
 // Locked plots retain their real positions; distinguish visually without showing fake crops.
 plots.forEach((p,j)=>{if(j>=n){c.fillStyle='rgba(40,36,29,.38)';c.fillRect(p.x,p.y,60,30)
 sprite(c,'stones',p.x+30,p.y+24,24,13)}})
 return v
}
function grave(c,x,y,V,t){
 shadow(c,x,y,32,14)
 for(let s of [-1,1]){
 sprite(c,'wall',x+s*20,y-3,31,17)
 sprite(c,'pillar',x+s*31,y+8,10,21)
 sprite(c,'candle',x+s*29,y+9,7,11)
 }
 for(let i=0;i<V.length;i++){
 const a=x-21+i%4*14+(i>>2)%2*3,b=y-4+(i>>2)*7
 sprite(c,'tomb',a,b,10,14)
 if(V[i].fl||V[i].heir)sprite(c,'flower',a+2,b+1,6,4)
 }
 sprite(c,'arch',x,y+17,23,21)
}
let barge; function ship(){if(barge)return barge;let s=document.createElement("canvas");s.width=58;s.height=26;s.ax=29;s.ay=17;s.eng=[[0,13],[0,11]];s.cells=[];let g=s.getContext("2d");if(sprite(g,"airship",29,26,58,26)){let d=g.getImageData(0,0,58,26).data;for(let y=0;y<26;y+=3)for(let x=0;x<58;x+=3)if(d[(y*58+x)*4+3])s.cells.push([x,y]);barge=s}return s}
return {animal,crop,farmOpen,grave,ship,sprite,tier,build,torch,lobby,gate,fountain,props,open,close,warm,inside,furn,farm,name,ready}
})()
