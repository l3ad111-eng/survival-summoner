/* Survival Summoner native-master rendering. All master art is decoded at its original cropped pixel dimensions. */
(function(G){'use strict';
const DATA=G.SSTowerArtData,IDS=new Set(Object.keys(DATA?.maps||{}).map(Number)),TS=512,SCALE=2;
const BASE=(()=>{const p=new URLSearchParams(location.search).get('assets');if(p)return p.replace(/\/?$/,'/')+'tower/';if(G.SS_ASSET_BASE)return String(G.SS_ASSET_BASE).replace(/\/?$/,'/')+'tower/';try{return new URL('./assets/tower/',document.currentScript.src).href}catch(e){return 'assets/tower/'}})();
const MAX=8,MAXP=12*1024*1024,MAXLOAD=3,MAXM=24*1024*1024,MAXML=3;
let id=0,epoch=0,entries=new Map(),props=new Map(),propBytes=0,masters=new Map(),masterBytes=0,screenCache=null,lastScreenKey='',paths=new Map(),detailWanted=new Set(),active=[],activeArt=new Map(),requests=0,failures=0;
function removeProp(k){const p=props.get(k);if(!p)return;propBytes-=p.c.width*p.c.height*4;p.c.width=p.c.height=0;props.delete(k)}
function dispose(e){if(e.im){e.im.onload=e.im.onerror=null;e.im.removeAttribute('src');e.im=null}}
function freeMaster(k){const e=masters.get(k);if(e){masterBytes-=e.w*e.h*4;dispose(e);masters.delete(k)}}
function clearScreen(){if(screenCache){screenCache.cv.width=screenCache.cv.height=0;screenCache=null}lastScreenKey=''}
function clear(){++epoch;clearScreen();for(const e of entries.values())dispose(e);entries.clear();for(const k of props.keys())removeProp(k);for(const k of masters.keys())freeMaster(k);paths.clear();detailWanted.clear();active=[];activeArt.clear();id=0}
function load(e,master=false){
 if(e.state==='loading'||e.state==='ready'||(e.state==='failed'&&(e.tries>=3||performance.now()<e.retry)))return;
 const im=e.im=new Image(),token=epoch,cache=master?masters:entries;e.state='loading';e.tries++;requests++;im.decoding='async';
 const end=ok=>{if(token!==epoch||cache.get(e.key)!==e)return;im.onload=im.onerror=null;const w=master?e.w:e.w*SCALE,h=master?e.h:e.h*SCALE;
  if(ok&&im.naturalWidth===w&&im.naturalHeight===h){e.state='ready';return}e.state='failed';e.retry=performance.now()+Math.pow(2,e.tries)*1500;failures++;dispose(e)};
 im.onload=()=>end(true);im.onerror=()=>end(false);im.src=BASE+(master?'master/'+e.key+'.webp':'ground/'+id+'/'+e.x/TS+'-'+e.y/TS+'.webp')+'?v='+encodeURIComponent(master?(DATA.master[e.key]?.[3]||'native1'):(DATA.groundVersion?.[id+'/'+e.key]||'native1'));
}
function box(x,y,w,h,W,H,pad=0){const res=[],x0=Math.max(0,Math.floor((x-pad)/TS)),y0=Math.max(0,Math.floor((y-pad)/TS)),x1=Math.min(Math.ceil(W/TS)-1,Math.floor((x+w+pad-.001)/TS)),y1=Math.min(Math.ceil(H/TS)-1,Math.floor((y+h+pad-.001)/TS));for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++)res.push(i+'-'+j);return res}
function visible(md,keys,x,y,w,h,pad=0){const a=DATA.maps[id];if(!a)return[];const vis=new Set();for(const k of keys)for(const p of a.bins[k]||[])vis.add(p);
 const ret=[];for(const p of vis){const q=a.placements[p];if(q[2]<x+w+pad&&q[3]<y+h+pad&&q[2]+q[4]>x-pad&&q[3]+q[5]>y-pad)ret.push(q)}
 return ret.sort((a,b)=>a[6]-b[6]||a[0]-b[0])}
function masterQueue(want,pref){
 const need=new Set(want),keep=new Set(want);
 // Visibility and current gameplay state determine what is decoded. No atlas-wide eager decoding.
 for(const n of pref)if(DATA.master[n]&&masters.has(n))keep.add(n);
 for(const [k,e] of masters)if(!keep.has(k))freeMaster(k);
 let pending=[...masters.values()].filter(e=>e.state==='loading').length;
 for(const n of [...want,...pref]){const m=DATA.master[n];if(!m)continue;
  let e=masters.get(n);if(!e){const bytes=m[0]*m[1]*4;for(const k of masters.keys())if(masterBytes+bytes>MAXM&&!need.has(k))freeMaster(k);
   if(masterBytes+bytes>MAXM)continue;e={key:n,w:m[0],h:m[1],state:'idle',tries:0,retry:0,im:null};masters.set(n,e);masterBytes+=bytes}
  if(pending<MAXML&&(e.state==='idle'||e.state==='failed'&&e.tries<3&&performance.now()>=e.retry)){load(e,true);if(e.state==='loading')pending++}
 }
 return [...need].every(n=>{const e=masters.get(n);return e?.state==='ready'});
}
function drawNative(c,q){
 const e=masters.get(q[1]);if(!e||e.state!=='ready'||!e.im)return false;
 const im=e.im,ox=q[2],oy=q[3],w=q[4],h=q[5];
 // Native artwork is a complete transparent sprite. Legacy silhouette rectangles are kept for audit,
 // but must not cut through the replacement. Position, size, depth anchor and actual navigation are unchanged.
 c.drawImage(im,0,0,e.w,e.h,ox,oy,w,h);
 return true
}
function frame(c,mapId,md,vx,vy,vw,vh,field,baseReady){
 if(field||!IDS.has(mapId)||!md||md.ms&&md.ms!==2){if(id)clear();return false}
 if(id!==mapId){clear();id=mapId}
 const need=box(vx,vy,vw,vh,md.W,md.H),pref=box(vx,vy,vw,vh,md.W,md.H,120),keep=new Set(need);
 activeArt.clear();
 if(need.length>MAX){active=[];return false}
 const cx=vx+vw/2,cy=vy+vh/2;pref.sort((a,b)=>{const d=k=>{const [x,y]=k.split('-').map(Number);return Math.hypot((x+.5)*TS-cx,(y+.5)*TS-cy)};return d(a)-d(b)});
 for(const k of pref)if(keep.size<MAX)keep.add(k);
 for(const [k,e] of entries)if(!keep.has(k)){dispose(e);entries.delete(k)}
 for(const k of keep)if(!entries.has(k)){const [i,j]=k.split('-').map(Number),x=i*TS,y=j*TS;entries.set(k,{key:k,x,y,w:Math.min(TS,md.W-x),h:Math.min(TS,md.H-y),state:'idle',tries:0,retry:0,im:null})}
 let pending=[...entries.values()].filter(e=>e.state==='loading').length;
 for(const k of [...need,...pref]){if(pending>=MAXLOAD)break;const e=entries.get(k);if(e&&(e.state==='idle'||e.state==='failed'&&e.tries<3&&performance.now()>=e.retry)){load(e);if(e.state==='loading')pending++}}
 const vis=visible(md,need,vx,vy,vw,vh),pv=visible(md,pref,vx,vy,vw,vh,120);
 const wanted=[...new Set(vis.map(x=>x[1]))],extra=[...new Set(['campfire-0','d2-redbed','d2-supplies','d-sack',...detailWanted,...pv.map(x=>x[1]),'well','palisade'])].filter(n=>!wanted.includes(n));
 detailWanted.clear();const mr=masterQueue(wanted,extra);active=need.map(k=>entries.get(k)).filter(e=>e?.state==='ready');
 if(!baseReady||!mr||active.length!==need.length||!active.length){active=[];clearScreen();return false}
 // Reuse the exact device-pixel raster ONLY when camera transform, physical canvas dimensions, visible source tiles and masters are unchanged.
 // Never use a lower-res or fixed-world-density cache; any movement, zoom or new art invalidates it.
 const tr=c.getTransform(),cw=c.canvas.width,ch=c.canvas.height;
 const key=[id,cw,ch,tr.a,tr.b,tr.c,tr.d,tr.e,tr.f,active.map(e=>e.key).join(','),vis.map(q=>q[0]+':'+masters.get(q[1])?.state).join(',')].join('|');
 const stable=key===lastScreenKey;
 if(screenCache?.key===key){c.save();c.setTransform(1,0,0,1,0,0);c.imageSmoothingEnabled=false;c.drawImage(screenCache.cv,0,0);c.restore();for(const q of vis)if(masters.get(q[1])?.state==='ready')activeArt.set(q[0],q);return true}
 if(screenCache)clearScreen();lastScreenKey=key;
 for(const e of active){
  const x0=Math.max(e.x,Math.floor(vx)-1),y0=Math.max(e.y,Math.floor(vy)-1),x1=Math.min(e.x+e.w,Math.ceil(vx+vw)+1),y1=Math.min(e.y+e.h,Math.ceil(vy+vh)+1);
  if(x1>x0&&y1>y0)c.drawImage(e.im,(x0-e.x)*SCALE,(y0-e.y)*SCALE,(x1-x0)*SCALE,(y1-y0)*SCALE,x0,y0,x1-x0,y1-y0)
 }
 for(const q of vis)if(drawNative(c,q))activeArt.set(q[0],q);
 if(stable&&cw*ch*4<=8*1024*1024){try{const cv=document.createElement('canvas');cv.width=cw;cv.height=ch;const g=cv.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(c.canvas,0,0);screenCache={cv,key}}catch(e){clearScreen()}}
 return true;
}
function occ(i,o,map,mask,ms){
 if(!active.length||!o||ms!==2||!map||!mask||mask.complete===false||!(mask.naturalWidth||mask.width))return null;
 const x=o[4],y=o[5],w=o[2]*ms,h=o[3]*ms,bytes=w*h*SCALE*SCALE*4;if(!(w>0&&h>0&&bytes<=MAXP))return null;
 const es=active.filter(e=>e.x<x+w&&e.y<y+h&&e.x+e.w>x&&e.y+e.h>y);if(!es.length)return null;
 const key=i+':'+es.map(e=>e.key).join(','),old=props.get(key);
 if(old){props.delete(key);props.set(key,old);return old.c}
 const cv=document.createElement('canvas');cv.width=w*SCALE;cv.height=h*SCALE;const g=cv.getContext('2d');if(!g){cv.width=cv.height=0;return null}g.imageSmoothingEnabled=false;
 try{
  g.drawImage(map,x/ms,y/ms,o[2],o[3],0,0,w*SCALE,h*SCALE);
  for(const e of es){const x0=Math.max(x,e.x),y0=Math.max(y,e.y),x1=Math.min(x+w,e.x+e.w),y1=Math.min(y+h,e.y+e.h);
   g.drawImage(e.im,(x0-e.x)*SCALE,(y0-e.y)*SCALE,(x1-x0)*SCALE,(y1-y0)*SCALE,(x0-x)*SCALE,(y0-y)*SCALE,(x1-x0)*SCALE,(y1-y0)*SCALE)}
  g.globalCompositeOperation='destination-in';g.drawImage(mask,o[0],o[1],o[2],o[3],0,0,w*SCALE,h*SCALE);
 }catch(e){cv.width=cv.height=0;return null}
 while(props.size&&(propBytes+bytes>MAXP||props.size>=64))removeProp(props.keys().next().value);
 props.set(key,{c:cv});propBytes+=bytes;return cv
}
function depth(c,i){const q=activeArt.get(i);return q?drawNative(c,q):false}
function prop(c,n,x,y,w,h){if(!id||!active.length)return false;detailWanted.add(n);const e=masters.get(n);if(!e||e.state!=='ready')return false;c.drawImage(e.im,0,0,e.w,e.h,x,y,w,h);return true}
function campfire(c,x,y,now){if(!id||!active.length)return false;for(let j=0;j<6;j++)detailWanted.add('campfire-'+j);const i=((Math.floor(now/125)%6)+6)%6;const n='campfire-'+i,base='campfire-0',e=masters.get(n)?.state==='ready'?masters.get(n):masters.get(base);if(!e||e.state!=='ready')return false;const big=id===1&&Math.abs(x-1400)<2&&Math.abs(y-560)<2,w=big?52:30,h=w*e.h/e.w;c.drawImage(e.im,0,0,e.w,e.h,x-w/2,y+(big?10:8)-h,w,h);return true}
const FULL=Symbol('native-prop-replaced');
function propFit(c,n,x,y,w,h){if(!hasProp(n))return false;const e=masters.get(n),sc=Math.min(w/e.w,h/e.h),dw=e.w*sc,dh=e.h*sc;c.drawImage(e.im,0,0,e.w,e.h,x+(w-dw)/2,y+h-dh,dw,dh);return true}
const DETAIL={chest:'d2-chest',box:'d-box',sack:'d-sack',bed:'d2-redbed',lantern:'d2-lantern',grave:'d-grave',book:'d-book',scroll:'d-scroll',candle:'d-candle',gear:'d-gear',chain:'d-chain',log:'d-log',rune:'d2-rune',
 skull:'d2-skull',rose:'d2-rose',leaf:'d2-leaf',feather:'d2-feather',gem:'d2-gem',heart:'d2-heart',eye:'d2-eye',crown:'d2-crown',bell:'d2-bell',urn:'d2-urn',berry:'d2-berry',egg:'d2-egg',mush:'d2-mush',nest:'d2-nest',drop:'d2-drop',lock:'d2-lock',key:'d2-key',glass:'d2-glass',flask:'d2-flask',ingot:'d2-ingot',flag:'d2-flag',vent:'d2-vent',brass:'d2-brass',iron:'d2-iron',trap:'d2-trap',plate:'d2-plate',ring:'d2-ring',grille:'d2-grille',hive:'d2-hive',bat:'d2-bat',briar:'d2-briar',foot:'d2-foot',gate:'d2-gate',bar:'d2-shield'};
function detail(c,name,x,y,w,h,hue){if(!id||!active.length||!DETAIL[name])return false;
 let n=DETAIL[name],variant=n+'-'+(hue||'wine');if(DATA.master[variant])n=variant;
 detailWanted.add(n);const e=masters.get(n);if(!e||e.state!=='ready')return false;
 // Original logical frame and bottom-center pivot are preserved; fit the native source without stretching it.
 const fit=(xx,yy,ww,hh)=>{const sc=Math.min(ww/e.w,hh/e.h),dw=e.w*sc,dh=e.h*sc;c.drawImage(e.im,0,0,e.w,e.h,xx+(ww-dw)/2,yy+hh-dh,dw,dh)};
 if(name==='bar'){for(let j=0;j<5;j++)fit(x+j*w/5,y,w/5,h)}else fit(x,y,w,h);return true
}
function hasProp(n){if(!id||!active.length||!DATA.master[n])return false;detailWanted.add(n);return masters.get(n)?.state==='ready'}
function campfireReady(){if(!id||!active.length)return false;for(let j=0;j<6;j++)detailWanted.add('campfire-'+j);return masters.get('campfire-0')?.state==='ready'}
G.SSTowerArt={frame,occ,depth,clear,prop,propFit,FULL,hasProp,detail,campfire,campfireReady,stats:()=>({map:id,tiles:entries.size,ready:[...entries.values()].filter(e=>e.state==='ready').length,loading:[...entries.values()].filter(e=>e.state==='loading').length,active:active.length,propBytes,masterBytes,masters:masters.size,masterLoading:[...masters.values()].filter(e=>e.state==='loading').length,activeArt:activeArt.size,screenCacheBytes:screenCache?screenCache.cv.width*screenCache.cv.height*4:0,requests,failures})};
})(window);
