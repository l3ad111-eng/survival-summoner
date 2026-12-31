/* Survival Summoner — Arena environment art, native-master edition. Static raster maps, visual only. */
(function(G){
'use strict';
if(G.SSArenaArt)return;
const script=document.currentScript?.src||new URL('assets/arena/visual-v1.js',location.href).href;
const dir=new URL('./',script);
const spec={modern:['court-hd.webp',1402,1122],legacy:['legacy-hd.webp',1619,971],side:['side-hd.webp',1619,971]};
// Exact source-pixel landmarks -> original logical world boundaries.
// Retains original native art pixels, source dimensions, and all game coordinates.
// Old pre-registration version used the same world landmarks but baked a reduced bitmap.
const geometry={
 modern:{sx:[0,120,700,1290,1402],sy:[0,235,570,942,1027,1122],
         wx:[0,70,320,570,640],wy:[0,116,280,444,472,520]},
 legacy:{sx:[0,365,810,1251,1619],sy:[0,556,612,971],
         wx:[0,90,200,310,400],wy:[0,140,150,240]},
 side:{sx:[0,149,232,590,672,1024,1110,1450,1550,1619],sy:[0,340,612,971],
       wx:[0,35,55,145,165,255,275,365,385,400],wy:[0,88,150,240]}
};
const rec={};
function lookup(name){
 const def=spec[name];if(!def)return null;
 const r=rec[name]||(rec[name]={image:null,ready:false,retry:0,waiter:null});
 if(r.ready)return r.image;
 if(r.image||Date.now()<r.retry)return null;
 const im=new Image();r.image=im;im.decoding='async';
 im.onload=()=>{
  if(r.image!==im)return;
  if(im.naturalWidth!==def[1]||im.naturalHeight!==def[2]){fail();return}
  const done=()=>{if(r.image!==im)return;r.ready=true;const cb=r.waiter;r.waiter=null;if(cb)try{cb(im)}catch(e){}};
  if(typeof im.decode==='function')im.decode().then(done,fail);else done();
 };
 const fail=()=>{if(r.image!==im)return;r.image=null;r.ready=false;r.waiter=null;r.retry=Date.now()+15000};
 im.onerror=fail;
 im.src=new URL(def[0]+'?v=arena-native-v2',dir).href;
 return null
}
function onReady(name,cb){
 const im=lookup(name);if(im){cb(im);return}
 if(rec[name]?.image)rec[name].waiter=cb
}
// Render only viewport-intersecting pieces, sampling original master texels directly.
// Snap adjacent shared edges to the same device pixel to avoid one-pixel seams.
function mesh(c,im,name,vx,vy,vw,vh,smooth){
 const q=geometry[name],m=c.getTransform(),axis=m.b===0&&m.c===0&&m.a!==0&&m.d!==0;
 const tx=x=>axis?(Math.round(x*m.a+m.e)-m.e)/m.a:x;
 const ty=y=>axis?(Math.round(y*m.d+m.f)-m.f)/m.d:y;
 const right=vx+vw,bottom=vy+vh;
 c.imageSmoothingEnabled=!!smooth;c.imageSmoothingQuality='low';
 for(let j=0;j<q.sy.length-1;j++){
  if(q.wy[j+1]<vy-.5||q.wy[j]>bottom+.5)continue;
  const y=ty(q.wy[j]),h=ty(q.wy[j+1])-y;if(h<=0)continue;
  for(let i=0;i<q.sx.length-1;i++){
   if(q.wx[i+1]<vx-.5||q.wx[i]>right+.5)continue;
   const x=tx(q.wx[i]),w=tx(q.wx[i+1])-x;if(w<=0)continue;
   c.drawImage(im,q.sx[i],q.sy[j],q.sx[i+1]-q.sx[i],q.sy[j+1]-q.sy[j],x,y,w,h)
  }
 }
}
// A zoom-out cache samples native pixels only at the actual display density (rounded UP).
// Close-up/zoom-in never draws any prefiltered reduced cache: it always draws native source.
let arenaCache=null,arenaBucket=0,arenaStable=0;
const legacyCache={};
function releaseProjection(){
 if(arenaCache){arenaCache.img.width=arenaCache.img.height=0;arenaCache=null}
 arenaBucket=0;arenaStable=0
}
function projection(src,w,h,k){
 if(!src||k>=2||k<.3){releaseProjection();return null}
 const density=Math.ceil(k*40-1e-6)/40;
 if(density!==arenaBucket){releaseProjection();arenaBucket=density;return null}
 if(++arenaStable<3)return null;
 if(arenaCache&&arenaCache.src===src)return arenaCache;
 const dw=Math.round(w*density),dh=Math.round(h*density);
 if(dw*dh>1400000)return null;
 try{
  if(arenaCache){arenaCache.img.width=arenaCache.img.height=0;arenaCache=null}
  const cv=document.createElement('canvas');cv.width=dw;cv.height=dh;
  const c=cv.getContext('2d');c.setTransform(density,0,0,density,0,0);
  mesh(c,src,'modern',0,0,w,h,true);
  return arenaCache={img:cv,ms:1/density,src}
 }catch(e){releaseProjection();return null}
}
function drawCourt(c,im,k,vx,vy,vw,vh){
 if(!im||im.complete===false||im.naturalWidth!==spec.modern[1]||im.naturalHeight!==spec.modern[2])return false;
 const sm=c.imageSmoothingEnabled,qual=c.imageSmoothingQuality;
 try{
  const cached=projection(im,640,520,k);
  if(cached){
   const ms=cached.ms,src=cached.img;
   const sx=Math.max(0,Math.floor(vx/ms)-1),sy=Math.max(0,Math.floor(vy/ms)-1);
   const ex=Math.min(src.width,Math.ceil((vx+vw)/ms)+1),ey=Math.min(src.height,Math.ceil((vy+vh)/ms)+1);
   c.imageSmoothingEnabled=false;
   if(ex>sx&&ey>sy)c.drawImage(src,sx,sy,ex-sx,ey-sy,sx*ms,sy*ms,(ex-sx)*ms,(ey-sy)*ms)
  }else mesh(c,im,'modern',vx,vy,vw,vh,k<2);
  return true
 }catch(e){return false}finally{c.imageSmoothingEnabled=sm;c.imageSmoothingQuality=qual}
}
function drawLegacy(c,name){
 const im=lookup(name);if(!im)return false;
 const sm=c.imageSmoothingEnabled,q=c.imageSmoothingQuality;
 try{
  const m=c.getTransform(),scale=Math.abs(m.a),key=scale===2&&m.b===0&&m.c===0&&m.d===2?name:null;
  if(key){
   let cv=legacyCache[key];if(!cv){cv=document.createElement('canvas');cv.width=800;cv.height=480;
    const g=cv.getContext('2d');g.setTransform(2,0,0,2,0,0);mesh(g,im,name,0,0,400,240,true);legacyCache[key]=cv}
   c.imageSmoothingEnabled=false;c.drawImage(cv,0,0,400,240);
  }else mesh(c,im,name,0,0,400,240,scale<3);
  return true
 }catch(e){return false}finally{c.imageSmoothingEnabled=sm;c.imageSmoothingQuality=q}
}
G.SSArenaArt=Object.freeze({get:lookup,onReady,drawLegacy,drawCourt,projection,releaseProjection});
})(window);
