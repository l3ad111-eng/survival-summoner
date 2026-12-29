/* High-resolution original Astra exterior masters. No gameplay state. */
window.SSFacade39=(()=>{
'use strict';
const ROOT=new URL('facades39/',document.currentScript.src),DIM={"inn1":[301,291],"inn2":[396,337],"inn3":[388,399],"inn4":[371,370],"inn5":[392,364],"inn6":[390,372],"store1":[304,268],"store2":[410,337],"store3":[412,392],"store4":[378,372],"store5":[401,385],"store6":[402,388],"restaurant1":[314,285],"restaurant2":[406,345],"restaurant3":[419,398],"restaurant4":[363,394],"restaurant5":[410,417],"restaurant6":[402,421],"smith1":[308,266],"smith2":[386,330],"smith3":[428,394],"smith4":[385,358],"smith5":[394,366],"smith6":[408,370],"train1":[300,251],"train2":[409,316],"train3":[425,391],"train4":[390,365],"train5":[401,382],"train6":[407,382],"mine1":[295,258],"mine2":[409,319],"mine3":[450,414],"mine4":[383,384],"mine5":[394,379],"mine6":[405,414],"infirmary1":[288,324],"infirmary2":[357,370],"infirmary3":[373,387],"infirmary4":[329,360],"infirmary5":[377,362],"infirmary6":[393,366],"altar1":[275,273],"altar2":[373,335],"altar3":[418,365],"altar4":[338,367],"altar5":[402,364],"altar6":[396,369],"lobby1":[280,311],"lobby2":[393,347],"lobby3":[445,426],"lobby4":[376,428],"lobby5":[423,425],"lobby6":[409,458]},loaded=new Map(),owners=new Map();
const tier=l=>l>=31?6:l>=21?5:l>=16?4:l>=11?3:l>=5?2:l>0?1:0;
function entry(id){
 let r=loaded.get(id);if(r)return r;
 if(!DIM[id])return null;
 const im=new Image();im.decoding='async';r={im,ready:false,attempt:0,pending:null};loaded.set(id,r);
 function start(){r.attempt++;im.src=new URL(id+'.webp',ROOT).href+(r.attempt>1?'?retry=2':'');return im.decode().then(()=>{r.ready=true;return true},()=>r.attempt<2?start():false)}
 r.pending=start();return r
}
function current(k,l){const n=tier(l),id=n?k+n:null,old=owners.get(k);if(old&&old!==id){loaded.delete(old);owners.delete(k)}if(!id)return null;owners.set(k,id);return entry(id)}
function warm(levels){const pending=[];for(const k of Object.keys(levels||{})){if(!DIM[k+'1'])continue;const r=current(k,levels[k]);if(r)pending.push(r.pending)}return Promise.allSettled(pending)}
function geometry(k,l,d,p){const i=tier(l),id=k+i,sz=DIM[id];if(!sz||!p)return null;
 const w=Math.round(2*d.hw+Math.min(10,1.5*i)),h=Math.round(w*sz[1]/sz[0]),x=p[0],y=p[1]+d.hh;return{id,w,h,x,y,left:x-w/2,top:y-h,right:x+w/2,bottom:y}}
function image(c,k,l,x,y,w,h,fallback){const i=tier(l),id=k+i,r=current(k,l);if(r?.ready&&r.im.naturalWidth){const old=c.imageSmoothingEnabled;c.imageSmoothingEnabled=false;c.drawImage(r.im,Math.round(x-w/2),Math.round(y-h),Math.round(w),Math.round(h));c.imageSmoothingEnabled=old;return true}return fallback?fallback(c,id,x,y,w,h):false}
function hit(k,l,d,p,wx,wy){const g=geometry(k,l,d,p);if(!g)return false;
 // The foundation and nameplate/door approach are deliberate interaction targets.
 if(Math.abs(wx-p[0])/(d.hw||1)+Math.abs(wy-p[1])/(d.hh||1)<=1)return true;
 if(Math.abs(wx-p[0])<=d.hw*.9&&wy>=g.bottom&&wy<=g.bottom+9)return true;
 if(wx<g.left||wx>g.right||wy<g.top||wy>g.bottom)return false;
 const r=current(k,l);if(!r?.ready)return Math.abs(wx-p[0])<d.hw&&wy>=p[1]-d.h-2*d.hh-10;
 if(!r.mask){const w=r.im.naturalWidth,h=r.im.naturalHeight,cv=document.createElement('canvas');cv.width=w;cv.height=h;const c=cv.getContext('2d',{willReadFrequently:true});c.drawImage(r.im,0,0);const pix=c.getImageData(0,0,w,h).data,mask=new Uint8Array(w*h);for(let i=0;i<mask.length;i++)mask[i]=pix[i*4+3];r.mask={w,h,mask};cv.width=cv.height=1}
 const {w,h,mask}=r.mask,px=Math.max(0,Math.min(w-1,Math.floor((wx-g.left)*w/g.w))),py=Math.max(0,Math.min(h-1,Math.floor((wy-g.top)*h/g.h)));
 return mask[py*w+px]>32;
}
function castleGeometry(l,p){const i=tier(l),id='lobby'+i,sz=DIM[id],w=roundCastle(i);return sz&&p?{id,w,h:Math.round(w*sz[1]/sz[0]),x:p[0],y:p[1]+17}:null}
function roundCastle(i){return Math.min(88,64+i*4)}
return{tier,warm,geometry,image,hit,castleGeometry,status:()=>({active:[...owners.values()],ready:[...loaded].filter(([,x])=>x.ready).map(([id])=>id)})};
})();
