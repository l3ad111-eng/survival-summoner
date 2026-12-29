/* SS private lobby 39: source-integrated prop frames; no duplicate flame sprites. */
window.SSProp39=(()=>{
'use strict';
const TAU=Math.PI*2,N=8,low=matchMedia('(prefers-reduced-motion: reduce)'),cache=new WeakMap(),pending=new WeakMap(),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const regions={
 lamp:['warm',.15,.16,.85,.42],
 brazier:['fire',.15,0,.87,.41],
 candle:['fire',.08,0,.95,.55],
 fire:['fire',.20,0,.80,.71],
 stove:['hearth',.27,.52,.73,.87],
 forge:['hearth',.36,.39,.72,.68],
 candelabra:['fire',.08,0,.92,.39],
 torch1:['fire',.10,0,.90,.40],
 torch2:['fire',.15,0,.85,.38],
 torch3:['fire',.24,0,.76,.57],
 torch4:['fire',.03,0,.97,.39],
 torch5:['hot',.16,0,.85,.80],
 torch6:['blue',.19,0,.84,.46],
 font:['water',.06,.19,.94,.79],
 gate:['purple',.04,.13,.96,.87],
 crys1:['purple',.19,0,.81,.62],
 crys2:['blue',.19,0,.81,.61],
 crys3:['red',.13,0,.87,.64],
 crys4:['warm',.16,0,.84,.66],
 airship:['warm',.46,.43,.81,.77],
 rtable:['fire',.42,0,.60,.22],
 altarT:['fire',.06,0,.94,.26],
 cauldron:['hearth',.24,.65,.76,.91],
 spit:['fire',.22,.48,.79,.83],
 workbench:['warm',.10,.04,.34,.36],
 shrine:['green',.34,.32,.68,.69],
 tub:['water',.14,.11,.86,.39]
};
function weight(kind,r,g,b){
 const max=Math.max(r,g,b),min=Math.min(r,g,b);
 if(kind==='water'||kind==='blue')return clamp((b-r-18)/65,0,1)*clamp((max-34)/100,0,1);
 if(kind==='purple')return clamp((b-g-27)/50,0,1)*clamp((r-g-8)/35,0,1)*clamp((max-30)/100,0,1);
 if(kind==='green')return clamp((g-r-13)/70,0,1)*clamp((g-b-15)/50,0,1)*clamp((max-40)/110,0,1);
 if(kind==='red')return clamp((r-b-22)/70,0,1)*clamp((r-g-13)/50,0,1)*clamp((max-40)/110,0,1);
 return clamp((r-b-25)/85,0,1)*clamp((g-b-10)/25,0,1)*clamp((r-95)/120,0,1);
}
function create(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function prepare(page,id,rect,lit=true){
 const region=regions[id];if(!region)return null;
 let group=cache.get(page);if(!group){group=new Map;cache.set(page,group)}
 const key=id+':'+rect.join(',')+':'+lit;
 if(group.has(key))return group.get(key);
 const [sx,sy,w,h]=rect,[kind,x0,y0,x1,y1]=region,source=create(w,h),src=source.getContext('2d',{willReadFrequently:true});
 src.drawImage(page,sx,sy,w,h,0,0,w,h);
 let original;try{original=src.getImageData(0,0,w,h)}catch(e){group.set(key,null);return null}
 const O=original.data,M=new Float32Array(w*h);
 // Mask only luminous original pixels and preserve crisp material edges.
 for(let y=Math.floor(y0*h);y<Math.ceil(y1*h);y++)for(let x=Math.floor(x0*w);x<Math.ceil(x1*w);x++){
  if(x<0||x>=w||y<0||y>=h)continue;
  const i=y*w+x,j=i*4;
  M[i]=O[j+3]/255*weight(kind,O[j],O[j+1],O[j+2]);
 }
 // The moving silhouette is only the genuinely exposed, unanchored flame tip.
 // Below the burner rim the silhouette is held fixed. Candles and portal stay fixed.
 const freeTip={brazier:.29,fire:.46,torch1:.27,torch2:.29,torch3:.28,torch5:.22}[id]||0;
 if(id==='cauldron')for(let y=Math.floor(h*.28);y<h*.48;y++)for(let x=Math.floor(w*.36);x<w*.65;x++){
  const i=y*w+x,j=i*4,r=O[j],g=O[j+1],b=O[j+2];if(Math.max(r,g,b)-Math.min(r,g,b)<36&&r>75&&r<200)M[i]=Math.max(M[i],O[j+3]/255*.45)
 }
 const frames=[];
 for(let f=0;f<N;f++){
  const out=create(w,h),g=out.getContext('2d'),im=g.createImageData(w,h),A=im.data;A.set(O);
  const phase=f*TAU/N;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=y*w+x,j=i*4,m=M[i];
   if(freeTip&&y<freeTip*h){
    const offset=Math.round(Math.sin(phase+y*.17)*1.8*(1-y/(freeTip*h)));
    const ax=clamp(x+offset,0,w-1),k=y*w+ax,n=k*4;
    // Only transfer a genuinely luminous source pixel into a luminous or
    // transparent location. Fixed dark metal/stone is never moved.
    if(offset&&((m>.12&&(!O[n+3]||M[k]>.12))||(!O[j+3]&&M[k]>.12))){
     for(let q=0;q<4;q++)A[j+q]=O[n+q];
     if(A[j+3]){const v=1+.1*Math.sin(phase+y*.15)*M[k];for(let q=0;q<3;q++)A[j+q]=clamp(Math.round(A[j+q]*v),0,255)}
     continue
    }
   }
   if(m<.012)continue;
   // Smooth traveling highlight rather than flashing every flame the same way.
   let wave,scale;
   if(kind==='water'){wave=Math.sin(phase+y*.21+x*.06)*.09+Math.cos(phase*2-y*.12)*.03;scale=1+wave*m}
   else if(kind==='purple'){const angle=Math.atan2(y-h*.49,x-w*.5);wave=Math.cos(phase-angle*2+Math.hypot(x-w*.5,y-h*.49)*.17)*.13;scale=1+wave*m}
   else if(kind==='blue'||kind==='red'||kind==='warm'){wave=Math.sin(phase-y*.095+x*.032)*.085;scale=1+wave*m}
   else {wave=Math.sin(phase*2-y*.15+x*.04)*.09+Math.sin(phase-y*.09-x*.11)*.08;scale=1+wave*m}
   if(!lit&&kind==='hearth')scale=.53+.12*m*(1+Math.sin(phase+y*.2))+(1-m)*.42;
   // Shift a fraction of a highlight into the closest source pixel only when both belong to the same luminous material. Never alter opacity or move masonry.
   const bend=kind==='water'?Math.sin(phase+y*.15)*.8:(kind==='fire'||kind==='hot'||kind==='hearth'?Math.sin(phase+y*.13)*.7:0);
   const ax=clamp(x+Math.sign(bend),0,w-1),adj=y*w+ax,k=adj*4;
   const mix=Math.abs(bend)*.42*Math.min(m,M[adj]);
   for(let q=0;q<3;q++)A[j+q]=clamp(Math.round((O[j+q]*(1-mix)+O[k+q]*mix)*scale),0,255);
  }
  g.putImageData(im,0,0);frames.push(out)
 }
 group.set(key,frames);return frames
}
function draw(c,id,page,rect,x,y,w,h,t=performance.now(),active=true,seed=0){
 if(!regions[id])return false;
 const key=id+':'+rect.join(',')+':'+active,group=cache.get(page);
 // Never build every cold atlas frame in one gameplay paint. Display the
 // source prop immediately, then let the bounded frame cache warm on idle.
 if(!group?.has(key)){
  let jobs=pending.get(page);if(!jobs){jobs=new Set;pending.set(page,jobs)}
  if(!jobs.has(key)){
   jobs.add(key);const run=()=>{try{prepare(page,id,rect,active)}finally{jobs.delete(key)}};
   if(typeof requestIdleCallback==='function')requestIdleCallback(run,{timeout:700});else setTimeout(run,0)
  }
  return false
 }
 const list=group.get(key);if(!list)return false;
 c.drawImage(frame(list,id,t,seed),x,y,w,h);return true
}
function frame(list,id,t,seed){
 const rate=id==='font'||id==='tub'?100:id.startsWith('crys')?140:70;
 return list[low.matches?0:((Math.floor(t/rate)+(Math.abs(seed*3)|0))%N+N)%N]
}
function tub(c,page,rect,x,y,w,h,front,t,seed){
 // Both layers are cropped FROM ONE picture. Their seam is exactly aligned
 // and the actor depth lies BETWEEN the two native z-ordered items.
 const list=prepare(page,'tub',rect,true),[,,sw,sh]=rect,cut=Math.round(sh*.43);
 if(!list)return false;const im=frame(list,'tub',t,seed);
 const fullH=36,top=front?y-fullH:y-26; // front item foot is 10 units lower
 const split=Math.round(fullH*cut/sh),sourceY=front?cut:0;
 c.drawImage(im,0,sourceY,sw,front?sh-cut:cut,Math.round(x-w/2),top+(front?split:0),Math.round(w),front?fullH-split:split);return true
}
const workerPose={forge:/smith|forge|hammer|work|craft|bellows/i,stove:/cook|chef|roast|stir|work/i,cauldron:/cook|chef|roast|stir|work|bellows|healer/i};
function busy(D,it,id){
 if(!workerPose[id])return true;
 // exact native role pose at actual workstation, not mere presence in room.
 return !!D?.drawn?.some(d=>d.role&&!d.o?.step&&workerPose[id].test(d.role+' '+(d.o?.pose||''))&&Math.hypot(d.x-it.x,d.y-it.y)<Math.max(48,it.s?.w||0))
}
function allowFX(f,D){
 // Integrated original prop frames replace generic flames/light. Only real
 // interactions can emit separate object-specific particles with their own anchor.
 if(f.k==='arrow')return !!D?.drawn?.some(d=>!d.o?.step&&Math.abs(d.x-f.x)<6&&Math.abs(d.y-f.y)<6);
 if(f.k==='steam'&&D?.items?.some(it=>['cauldron','pot','range2'].includes(it.vale||it.s?.valeKey)&&Math.hypot(it.x-f.x,it.y-f.y)<35))return false;
 if(!['sparks','arrow','pour','bubble','steam','notes'].includes(f.k))return false;
 const roles={sparks:/smith|forge|hammer|work/i,chop:/cook|chef|chop/i,arrow:/arch|shoot|train|bow/i,pour:/cook|serve|pour|brew/i,roast:/cook|chef|roast/i,bubble:/cook|alch|brew|stir|mortar/i,steam:/cook|chef|brew|stir|heal/i,notes:/bard|music|play/i};
 return !!D?.drawn?.some(d=>!d.o?.step&&roles[f.k].test((d.role||'')+' '+(d.o?.pose||''))&&Math.hypot(d.x-f.x,d.y-f.y)<56)
}
return {draw,prepare,tub,busy,allowFX,regions:Object.freeze(regions)}
})();
