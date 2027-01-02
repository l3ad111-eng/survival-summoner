window.WarpMap=(()=>{
 const D=WarpLayout,N=D.W/16,M=D.H/16,dir=[-1,1,N,-N],cell=(x,y)=>Math.floor(y/16)*N+Math.floor(x/16),point=i=>[i%N*16+8,(i/N|0)*16+8]
 const root='assets/warp/',pending=new Set();
 const image=async id=>{
  const a=new Image();pending.add(a);a.src=root+id+'.webp';
  try{await a.decode();return a}finally{pending.delete(a)}
 };
 let map,controller,atlas,epoch=0
 function release(){epoch++;controller?.abort();for(const a of pending)a.src='';pending.clear();
  if(map?.tiles){for(const t of map.tiles.values())if(t.img)t.img.src='';map.tiles.clear()}
  if(map?.mini){map.mini.width=0;map.mini.height=0}
  map=null;atlas=null
 }
 // HD pairs are an atomic visual resource. No mismatched atlas/background,
 // no half-loaded state, and an old request cannot publish a new zone.
 async function terrain(id,gen,json){
  try{
   const [bg,props,native]=await Promise.all([image(id+'-hd'),image(id+'-props-native'),json(id+'-props-native')])
   if(gen!==epoch)return null
   if(bg.naturalWidth!==D.W||bg.naturalHeight!==D.H||native?.version!==1||
      props.naturalWidth!==native.width||props.naturalHeight!==native.height||
      props.naturalWidth>4096||props.naturalHeight>4096||
      !Array.isArray(native.slots)||native.slots.length!==48||native.slots.some(r=>!Array.isArray(r)||r.length!==8||!r.every(Number.isFinite)||r[0]<0||r[1]<0||r[2]<=0||r[3]<=0||r[0]+r[2]>native.width||r[1]+r[3]>native.height||r[4]<0||r[5]<0||r[6]<=0||r[7]<=0||r[4]+r[6]>160||r[5]+r[7]>208))throw Error('Warp native atlas metadata')
   // Atomically decode original-source refined props before publishing a zone.
   // A failed optional art revision retains the existing approved native atlas.
   let refined=null,extraPropsAtlas=null
   try{
    const [extra,meta]=await Promise.all([image(id+'-props-refined-topic3'),json(id+'-props-refined-topic3')])
    if(gen!==epoch)return null
    const valid=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isInteger)&&r[0]>=0&&r[1]>=0&&r[2]>0&&r[3]>0&&r[0]+r[2]<=meta.width&&r[1]+r[3]<=meta.height
    if(meta?.version!==1||meta.width!==extra.naturalWidth||meta.height!==extra.naturalHeight||meta.width>4096||meta.height>4096||!meta.slots||!Object.entries(meta.slots).every(([k,r])=>/^\d+$/.test(k)&&+k>=0&&+k<48&&valid(r))||!Object.values(meta.gather||{}).every(valid))throw Error('Warp refined native metadata')
    for(const [k,r] of Object.entries(meta.slots))native.slots[+k].push(r)
    refined=meta;extraPropsAtlas=extra
   }catch(e){if(gen!==epoch)return null}
   return {bg,props,step:1,native,refined,extraPropsAtlas}
  }catch(e){
   if(gen!==epoch)return null
   const [bg,props]=await Promise.all([image(id),image(id+'-props')])
   if(gen!==epoch)return null
   if(bg.naturalWidth!==D.W/2||bg.naturalHeight!==D.H/2||props.naturalWidth!==640||props.naturalHeight!==624)throw Error('Warp base dimensions')
   return {bg,props,step:2,native:null}
  }
 }
 // One active zone, original-resolution ground tiles. No full-map HD
 // intermediate canvas, no per-sprite cache, bounded tile decode memory.
 const TILE=512,TILE_MAX=8,TILE_PENDING=3;
 function tileCoords(x,y,w,h){
  const a=[];const tx0=Math.max(0,Math.floor(x/TILE)),tx1=Math.min(Math.ceil(D.W/TILE)-1,Math.floor((x+w)/TILE)),
  ty0=Math.max(0,Math.floor(y/TILE)),ty1=Math.min(Math.ceil(D.H/TILE)-1,Math.floor((y+h)/TILE));
  for(let ty=ty0;ty<=ty1;ty++)for(let tx=tx0;tx<=tx1;tx++)a.push([tx,ty,(tx*TILE+TILE/2-x-w/2)**2+(ty*TILE+TILE/2-y-h/2)**2])
  return a.sort((a,b)=>a[2]-b[2]).slice(0,TILE_MAX)
 }
 function tileLoad(m,tx,ty){
  if(map!==m||!m.native)return Promise.resolve(null)
  const key=tx+'-'+ty,old=m.tiles.get(key);if(old)return old.promise||Promise.resolve(old)
  if((m.tileFails.get(key)||0)>Date.now())return Promise.resolve(null)
  if(m.tiles.size>=TILE_MAX){
   const drop=[...m.tiles.entries()].filter(([k,v])=>!v.loading&&!m.tileWanted.has(k)).sort((a,b)=>a[1].last-b[1].last)[0]
   if(!drop)return Promise.resolve(null)
   if(drop[1].img)drop[1].img.src='';m.tiles.delete(drop[0]);
  }
  const r={tx,ty,last:++m.tileClock,loading:true,img:null,promise:null};m.tiles.set(key,r)
  r.promise=image(m.id+'-ground-native/'+key).then(im=>{
   const w=Math.min(TILE,D.W-tx*TILE),h=Math.min(TILE,D.H-ty*TILE)
   if(map!==m||m.tiles.get(key)!==r){im.src='';return null}
   if(im.naturalWidth!==w*2||im.naturalHeight!==h*2)throw Error('Warp ground tile dimensions')
   r.img=im;r.loading=false;return r
  }).catch(()=>{if(map===m&&m.tiles.get(key)===r){m.tiles.delete(key);m.tileFails.set(key,Date.now()+30000)}return null})
  return r.promise
 }
 function drawTiles(c,m,x,y,w,h,dx=0,dy=0){
  if(!m?.native||map!==m||Math.abs(c.getTransform().a)<1.25)return;
  const want=tileCoords(x,y,w,h);m.tileWanted=new Set(want.map(([tx,ty])=>tx+'-'+ty))
  let inflight=0;for(const r of m.tiles.values())if(r.loading)inflight++
  for(const [tx,ty] of want){const key=tx+'-'+ty,r=m.tiles.get(key)
   if(r?.img){r.last=++m.tileClock;const ww=Math.min(TILE,D.W-tx*TILE),hh=Math.min(TILE,D.H-ty*TILE);c.drawImage(r.img,0,0,r.img.naturalWidth,r.img.naturalHeight,tx*TILE+dx,ty*TILE+dy,ww,hh)}
   else if(!r&&inflight<TILE_PENDING&&(m.tileFails.get(key)||0)<=Date.now()){inflight++;tileLoad(m,tx,ty)}
  }
 }
 async function preloadTiles(m){
  // Initial portal viewport, capped to a small decode set. Network failure
  // leaves the already-loaded original-resolution overview terrain available.
  const [px,py]=D.zones[m.id].portal,vsw=Math.max(280,Math.min(720,innerWidth||390)),vsh=Math.max(280,Math.min(1300,innerHeight||844)),k=Math.min(vsw/380,vsh/345)*1.18,w=vsw/k,h=vsh/k;
  const q=tileCoords(px-w/2,py+40-h/2,w,h);m.tileWanted=new Set(q.map(([tx,ty])=>tx+'-'+ty));
  for(let i=0;i<q.length;i+=TILE_PENDING){if(map!==m)return;await Promise.all(q.slice(i,i+TILE_PENDING).map(([tx,ty])=>tileLoad(m,tx,ty)))}
 }
 // Native source rect [sx,sy,sw,sh] is independent of world placement
 // [left,top,width,height]. The original source pixels reach the final
 // device canvas directly; no resize to a 160x208 sprite cell.
 function drawFit(c,src,a,x,y,w,h){
  const k=Math.min(w/a[2],h/a[3]),dw=a[2]*k,dh=a[3]*k
  c.drawImage(src,a[0],a[1],a[2],a[3],x+(w-dw)/2,y+h-dh,dw,dh)
 }
 function drawNativeProp(c,src,r,x,y){
  // The original slot/world box, foot, culling and interaction geometry never
  // change. Refined masters draw at the exact existing logical slot rectangle,
  // without intermediate resizing or fit-based shrink; original atlas rows remain intact.
  if(r[8]&&map?.extraPropsAtlas&&map.propsAtlas===src)return c.drawImage(map.extraPropsAtlas,...r[8],x+r[4],y+r[5],r[6],r[7])
  c.drawImage(src,r[0],r[1],r[2],r[3],x+r[4],y+r[5],r[6],r[7])
 }
 async function load(id){
  release();let gen=epoch;controller=new AbortController()
  const json=k=>fetch(root+k+'.json',{signal:controller.signal}).then(r=>r.json())
  let [data,art,sprites,fauna,arena]=await Promise.all([json(id),terrain(id,gen,json),image('fauna'),json('fauna'),image(id+'-arena')])
  if(gen!==epoch||!art)return false
  const {bg,props,step,native,refined,extraPropsAtlas}=art
  const mini=document.createElement('canvas');mini.width=224;mini.height=166;
  const mc=mini.getContext('2d');mc.imageSmoothingEnabled=true;mc.drawImage(bg,0,0,224,166)
  let rows=new Map();fauna.rows.forEach(([n,sh,c],i)=>{rows.set(n+c,i);rows.set(n,i);if(!rows.has(sh))rows.set(sh,i)})
  atlas={sprites,rows}
  map={...data,id,bg,arena,propsAtlas:props,buckets:[],artStep:step,native,refined,extraPropsAtlas,mini,tiles:new Map(),tileFails:new Map(),tileWanted:new Set(),tileClock:0}
  for(let pr of data.props)(map.buckets[pr[2]>>7]??=[]).push(pr)
  if(native)await preloadTiles(map);return gen===epoch
 }
 const safe=(x,y)=>!!map&&x>=0&&x<D.W&&y>=0&&y<D.H&&map.nav[cell(x,y)]>'0'
 function path(a,b){
  if(!map||!a||!b||!safe(...a)||!safe(...b))return null
  let s=cell(...a),t=cell(...b),prev=new Int32Array(N*M).fill(-1),q=[s],nav=map.nav
  prev[s]=s
  // Dial queue with a small integer cost for unpaved ground.
  let bins=[q],best=new Int32Array(N*M).fill(1e8);best[s]=0
  search:for(let k=0;k<bins.length;k++)for(const u of bins[k]||[]){
   if(u===t)break search
   if(k>best[u])continue
   for(let d of dir){let v=u+d;if(!+nav[v])continue
    let w=k+(nav[v]==='2'?1:4)
    if(best[v]>w){best[v]=w;prev[v]=u;(bins[w]??=[]).push(v)}
   }
  }
  if(prev[t]<0)return null
  let r=[b];for(let v=t;v!==s;v=prev[v])r.push(point(v));r.push(point(s),a);r.reverse()
  let out=[a],last=0
  while(last<r.length-1){let j=Math.min(last+9,r.length-1);for(;j>last+1;j--)if(line(r[last],r[j]))break;out.push(r[j]);last=j}
  return out
 }
 function line(a,b){let dx=b[0]-a[0],dy=b[1]-a[1],n=Math.ceil(Math.hypot(dx,dy));for(let k=1;k<n;k++)if(!safe(a[0]+dx*k/n,a[1]+dy*k/n))return false;return true}
 function world(c,x,y,w,h,now,E,vis,team){
  if(!map)return
  const step=map.artStep||2
  let sx=Math.max(0,Math.floor(x/step)),sy=Math.max(0,Math.floor(y/step)),sw=Math.min(map.bg.width-sx,Math.ceil(w/step)+2),sh=Math.min(map.bg.height-sy,Math.ceil(h/step)+2)
  if(sw>0&&sh>0)c.drawImage(map.bg,sx,sy,sw,sh,step*sx,step*sy,step*sw,step*sh)
  if(map.native)drawTiles(c,map,x,y,w,h)
  c.fillStyle=['#9cffff','#ffbf6a','#fff7d0'][['inner','outer','prime'].indexOf(map.id)]
  for(let [u,v]of map.foam)if(vis(u,v)){c.globalAlpha=.35+.27*Math.sin(u+now/480);c.fillRect(u+Math.round(Math.sin(v+now/800)*4),v,8,1)}
  c.globalAlpha=1
  const props=map.propsAtlas,bb=map.native?.slots||null
  for(let j=Math.max(0,(y-30)>>7);j<=((y+h+192)>>7);j++)for(let [i,u,v]of map.buckets[j]||[])if(vis(u,v,182)){
   const b=bb&&bb[i]
   // Keep an extra 12 world units for camera shake and fractional clipping.
   // All collision and the depth/hero transparency decision stay unchanged.
   if(b&&(u-80+b[4]>x+w+12||u-80+b[4]+b[6]<x-12||v-188+b[5]>y+h+12||v-188+b[5]+b[7]<y-12))continue
   E.push([v,()=>{if(team.some(t=>t.y<v&&t.y>v-140&&Math.abs(t.x-u)<46))c.globalAlpha=.46
    if(b)drawNativeProp(c,props,b,u-80,v-188);else c.drawImage(props,i%8*160/step,(i>>3)*208/step,160/step,208/step,u-80,v-188,160,208)
    c.globalAlpha=1}])
  }
 }
 // Dynamic resource nodes keep their original interactive radius and foot
 // position; only the tiny visible glyph uses the new environment art.
 function gatherProp(c,k,x,y,now){
  if(!map||map.id!=='inner'||!map.native)return false
  if(k==='spring'){
   const a=map.refined?.gather?.spring
   if(a&&map.extraPropsAtlas){drawFit(c,map.extraPropsAtlas,a,x-6,y-4,12,5)
    // Preserve the original 240ms glint phase, but draw a fine pixel
    // sparkle rather than a coarse solid rectangle over the new water.
    const gx=x-3+((now/240|0)%3)
    c.fillStyle='#86d7e8';c.fillRect(gx,y-2,1.5,.25);c.fillRect(gx+.625,y-2.375,.25,1)
    c.fillStyle='#def8ff';c.fillRect(x+2,y-1,.35,.35);return true}
   c.fillStyle='#1d2c38';c.fillRect(x-6,y-2,12,3);c.fillRect(x-4,y-4,8,5)
   c.fillStyle='#657f89';c.fillRect(x-4,y-3,8,1);c.fillRect(x-6,y-2,2,2)
   c.fillStyle='#245777';c.fillRect(x-4,y-2,8,2)
   c.fillStyle='#86d7e8';c.fillRect(x-3+((now/240|0)%3),y-2,3,1)
   c.fillStyle='#def8ff';c.fillRect(x+2,y-1,1,1);return true
  }
  if(k!=='berry'&&k!=='herb')return false
  const i=k==='herb'?24:25,r=map.native.slots[i]
  const a=map.refined?.gather?.[k]
  if(a&&map.extraPropsAtlas){drawFit(c,map.extraPropsAtlas,a,x-6,y-8,12,8)
   // The new masters explicitly encode the original berry-red/herb-gold
   // resource distinction; retain tiny color accents at the same anchors.
   c.fillStyle=k==='herb'?'#d9e9a2':'#dc5f5e';c.fillRect(x-2.75,y-3.75,.5,.5);c.fillRect(x+2.25,y-5.75,.5,.5);return true}
  else c.drawImage(map.propsAtlas,r[0],r[1],r[2],r[3],x-6,y-8,12,8)
  c.fillStyle=k==='herb'?'#d9e9a2':'#dc5f5e'
  c.fillRect(x-3,y-4,1,1);c.fillRect(x+2,y-6,1,1)
  return true
 }
 function air(c,now,vis){
  for(let [x,y] of map.lights)if(vis(x,y,72)){
   c.globalAlpha=.35+.22*Math.sin(now/390+x);c.fillStyle=map.id==='outer'?'#ffaa55':'#fff3b1'
   for(let i=0;i<5;i++)c.fillRect(x+Math.round(Math.sin(i*27+now/900)*14),y-((now/42+x+i*21)%52|0),2,2)
  }c.globalAlpha=1
 }
 function beast(c,m,t,b,sc=1){
  if(!atlas)return false
  let {rows,sprites}=atlas,k=m.sh||m.k,name=m.n?.replace(/^จ่าฝูง/,''),row=rows.get(name+m.col)??rows.get(name)??rows.get(k)
  if(row==null)return false
  let q=b?.cur?.a?.u===m?b.cur:null,phase=q?q.t/Math.max(.001,q.hit):0,fly=/bat|gargoyle|harpy|eye|elem|wraith|banshee/.test(k)
  let run=m.raid||q?.mode==='dash',move=run||m.mv||b?.ph==='walk'||b?.ph==='enter'||m.walk||Math.abs(m.vx||0)>1,fr=m.hit>0?9:q?(phase>=1?7:q.mode==='cast'?8:phase<.5?4:6):((run?4:move?2:0)+((t/(move?135:fly?210:510)+row)|0)%2)
  let u=m.x,v=m.y,scale=sc*(m.k?(k==='rab'?.36:.59):b?.cur||b?.hs?(m.kind==='boss'?1.09:.86):m.kind==='boss'?1.35:.69)
  let death=0
  if(m.dead){if(!m.d0)m.d0=performance.now();death=Math.min(1,(performance.now()-m.d0)/850);if(death===1)return true;fr=9}
  c.save();c.imageSmoothingEnabled=false;c.translate(u,v);c.fillStyle='#0b071878';c.beginPath();c.ellipse(0,0,13*scale,3*scale,0,0,7);c.fill()
  const facing=(m.dir>0||m.vx>0)?-1:1;c.scale(facing*scale,scale)
  let col=m.col||'#ffcb6c'
  if(m.el||m.kind==='mini'||m.kind==='boss'){
   c.strokeStyle=m.kind==='boss'?'#ffc364':col;c.lineWidth=1;c.beginPath();c.ellipse(0,-1,17,4,0,0,7);c.stroke()
   // Rank marks are materialized on the actor transform, outside the hit logic.
   const ruler=m.kind==='boss',leader=m.kind==='mini'
   c.save();c.globalAlpha*=1-death
   for(let side of [-1,1]){
    c.fillStyle=ruler?'#ffc56b':leader?'#99f8ff':'#fe5265'
    for(let j=0;j<4;j++){
     const x=side*(13+j*2),y=-7-j*2-Math.round(1.7*Math.sin(row+t/233+j*.4))
     c.fillRect(x-1,y,2,3)
     if(leader||ruler)c.fillRect(x-3,y-3-j,2,4)
     if(ruler)c.fillRect(x-2,y-8,2,1)
    }
   }
   const crest=ruler?['.....x.....','x...xxx...x','xx...x...xx','xxx.xxx.xxx','..xxxxxxx..','...xxxxx...']:leader?['...x...','..xxx..','xx.x.xx','.xxxxx.','...x...']:['x...x','xx.xx','.xxx.','..x..']
   crest.forEach((line,y)=>{for(let x=0;x<line.length;x++)if(line[x]==='x'){c.fillStyle=y===1?'#fffbdd':ruler?'#ffc56b':leader?'#99f8ff':'#ff6274';c.fillRect(x-(line.length>>1),y-44,1,1)}})
   c.restore()
  }
  if(m.dodge>0)c.translate(2,-Math.round(Math.sin(Math.min(1,m.dodge/.28)*Math.PI)*5));if(fly)c.translate(0,Math.round(-4+Math.sin(t/230)*2))
  if(death){c.globalAlpha=1-death;c.rotate(death*1.44);c.translate(0,death*9)}
  else if(m.hit>0){c.translate(2,0);c.rotate(.12)}
  if(q&&!death){let T=q.T||b.hs.find(a=>!a.ko)
   if(T&&phase<=1.4){
    let x=(T.x-u)*facing/scale,y=(T.y-v-19)/scale+(fly?Math.round(4-Math.sin(t/230)*2):0),p=Math.min(1,Math.max(0,(phase-.4)/.6))
    c.save();c.strokeStyle=col;c.fillStyle=col;c.globalAlpha=Math.min(1,Math.max(0,(1.4-phase)*3));c.lineWidth=1.6
    const a=-10+(x+10)*p,h=-15+(y+15)*p-Math.sin(p*Math.PI)*(row%4)*3
    if(q.mode==='cast'||/elem|naga|tentacle|eye|lich|imp|drake|shroom/.test(k)){
     for(let j=0;j<7;j++){c.globalAlpha*=.84;c.fillRect(a+2*j,h+Math.sin(j+row)*2,5-j/2,4-j/3)}
     c.fillStyle='#fffada';c.fillRect(a,h,3,3)
    }else if(phase>.64){for(let j=0;j<2+row%3;j++){c.beginPath();c.moveTo(a-7,h+j*3-5);c.lineTo(a+5,h+j*3+4);c.stroke()}}
    if(q.done&&T.hit>0)for(let i=0;i<8;i++){let d=4+16*(phase-1);c.fillRect(x+d*Math.sin(i*.8),y+d*Math.cos(i*.8),2,2)}
    c.restore()
   }}
  c.drawImage(sprites,fr*56,row*48,56,48,-28,-44,56,48);c.restore();return true
 }
 return {load,release,safe,path,world,air,beast,line,gatherProp,drawNativeProp,drawTiles,get map(){return map}}
})()
