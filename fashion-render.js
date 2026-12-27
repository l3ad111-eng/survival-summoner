/* Survival Summoner fashion asset adapter. Visual only; no ownership or stat mutations. */
(function(G){'use strict';
 const BASE='assets/fashion/', catalog=()=>G.SSFashionCatalog, metas=new Map(), imgs=new Map(), crops=new Map();
 const MAX_IMAGE_BYTES=24*1024*1024, MAX_CROP_BYTES=8*1024*1024, MAX_PENDING=4;
 let imageBytes=0,cropBytes=0,pending=0,rig=null,rigStarted=false,generation=0;
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const reduced=()=>!!(G.matchMedia&&G.matchMedia('(prefers-reduced-motion: reduce)').matches);
 const validSet=id=>typeof id==='string'&&catalog()?.sets?.some(x=>x.id===id);
 const requestJson=(url,ok,fail)=>fetch(url,{credentials:'same-origin',cache:'force-cache'}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(ok,fail);
 function metadata(id){
  if(!validSet(id))return null;
  if(!metas.has(id)){metas.set(id,null);requestJson(BASE+id+'/atlas.json',o=>{if(o?.id===id&&o.groups){metas.set(id,o);generation++}},()=>{})}
  return metas.get(id);
 }
 function getRig(){if(!rigStarted){rigStarted=true;requestJson(BASE+'rig.json',o=>{if(o?.poses&&o?.weaponAnchors){rig=o;generation++}},()=>{})}return rig}
 function evict(map,byteLimit,bytes,remove){
  for(const [k,p] of map){if(bytes<=byteLimit)break;if(!p.ready||p.pending)continue;bytes-=p.bytes||0;map.delete(k);remove?.(p)}
  return bytes
 }
 function loadImage(path){
  let e=imgs.get(path);if(e){imgs.delete(path);imgs.set(path,e);return e.ready?e.im:null}
  if(pending>=MAX_PENDING)return null;
  const im=new Image();im.decoding='async';e={im,ready:false,pending:true,bytes:0};imgs.set(path,e);pending++;
  im.onload=()=>{pending--;e.pending=false;e.ready=true;e.bytes=im.naturalWidth*im.naturalHeight*4;imageBytes+=e.bytes;generation++;imageBytes=evict(imgs,MAX_IMAGE_BYTES,imageBytes);};
  im.onerror=()=>{pending--;e.pending=false;};im.src=path;return null;
 }
 function frame(set,group,key){
  const g=metadata(set)?.groups?.[group],f=g?.frames?.[key];if(!f)return null;
  const path=BASE+set+'/'+g.pages[f[0]],im=loadImage(path);if(!im)return null;
  return {im,rect:f.slice(1,5),xy:f.slice(5),id:set+'/'+group+'/'+key};
 }
 function cachedSprite(f,cachekey,transform){
  const key=f.id+'|'+cachekey;let e=crops.get(key);if(e){crops.delete(key);crops.set(key,e);return e.sp}
  const [sx,sy,w,h]=f.rect, [a,b,c,d,tx,ty]=transform;
  const pts=[[0,0],[w,0],[0,h],[w,h]].map(([x,y])=>[a*x+c*y+tx,b*x+d*y+ty]);
  const x=Math.floor(Math.min(...pts.map(p=>p[0]))),y=Math.floor(Math.min(...pts.map(p=>p[1]))),W=Math.ceil(Math.max(...pts.map(p=>p[0])))-x,H=Math.ceil(Math.max(...pts.map(p=>p[1])))-y;
  if(W<1||H<1||W>512||H>512)return null;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const ctx=cv.getContext('2d');ctx.imageSmoothingEnabled=false;
  ctx.setTransform(a,b,c,d,tx-x,ty-y);ctx.drawImage(f.im,sx,sy,w,h,0,0,w,h);
  const sp={c:cv,x,y,w:W,h:H};e={sp,ready:true,bytes:W*H*4};crops.set(key,e);cropBytes+=e.bytes;cropBytes=evict(crops,MAX_CROP_BYTES,cropBytes);return sp;
 }
 function staticSprite(f,dx,dy){if(!f)return null;return cachedSprite(f,'pos:'+dx+','+dy,[1,0,0,1,f.xy[0]+dx,f.xy[1]+dy])}
 // Map the neutral supplied sprite's joint onto the native rig joint; the native bone applies its motion.
 function reanchor(f,source,target,sv,tv){
  if(!f||!source||!target)return null;
  let c=1,s=0,k=1;
  if(sv&&tv){const ls=Math.hypot(...sv),lt=Math.hypot(...tv);if(ls>0.1&&lt>0.1){const a=Math.atan2(tv[1],tv[0])-Math.atan2(sv[1],sv[0]);c=Math.cos(a);s=Math.sin(a);k=clamp(lt/ls,.55,1.65);}}
  const x=f.xy[0]-source[0],y=f.xy[1]-source[1];
  return cachedSprite(f,'joint:'+JSON.stringify([source,target,sv,tv]),[c*k,s*k,-s*k,c*k,target[0]+k*(c*x-s*y),target[1]+k*(s*x+c*y)]);
 }
 function difference(a,b){return a&&b?[a[0]-b[0],a[1]-b[1]]:null}
 const partMap={thigh:['leg_upper_','hip','knee'],boot:['shin_','knee','ankle'],shoe:['foot_','ankle',null],sleeve:['arm_upper_','shoulder','elbow'],cuff:['arm_lower_','elbow','hand']};
 function dir(v){return {front:'S',fr:'SE',side:'E',br:'NE',back:'N'}[v]||'S'}
 function visual(h){
  // Only a canonical owned instance may be selected; never resolve an arbitrary remote hero's numeric ID.
  let res;try{res=G.SSFashion?.getEquipped?.(h)||{}}catch(_){return null}
  const out={};for(const slot of ['head','body','back','effect','weapon']){const e=res[slot]?.item;if(e&&validSet(e.setId)&&e.slot===slot)out[slot]=e;}
  // Only visual IDs from GW's server-authenticated snapshot. Never treated as owned items or rune stats.
  if(!Object.keys(out).length&&(h?._pvp97||h?._fashionHubVisual8===true)&&h._fashionVisual8&&typeof h._fashionVisual8==='object'){for(const slot of ['head','body','back','effect','weapon']){const id=h._fashionVisual8[slot],e=G.SSFashion?.definition?.(id);if(e&&e.slot===slot&&validSet(e.setId))out[slot]=e}}
  return Object.keys(out).length?out:null
 }
 function prepare(h,sp,v,dd,now){
  if(!sp?.art||h?._npc||h?.look?.dgn||h?.look?.kid||h?.kid||h?.child||h?.isChild)return null;
  const eq=visual(h);if(!eq)return null;const rg=getRig();const dr=dir(v),fit=sp.sx+'_'+sp.bd,fr=reduced()?0:Math.floor(now/125)%8;
  const o={eq,rg,dr,fit,fr,dd,now,key:Object.values(eq).map(x=>x.id).join(';')+'|'+fr+'|'+generation};
  for(const it of Object.values(eq))metadata(it.setId);
  return o;
 }
 const bodyRemoves=['torso_lower','front','skirt','skirtb','skp','capef','capeb','capeo','cape'];
 function outfit(fas,V){
  const {eq,rg,dr,fit,fr}=fas;if(!rg)return null;
  const out={};
  if(eq.body){
   const set=eq.body.setId,j=rg.poses?.[dr]?.[fit]?.joints,pv=V.pv,parts={};
   if(j&&pv){
    const source=frame(set,'body-'+fit,dr+'/body'); const torso=reanchor(source,j.neck,pv.neck);
    if(torso){parts.torso_upper=torso;
     for(const s of ['A','B']){
      const native=(dr==='N'||dr==='NE')?(s==='A'?'L':'R'):(s==='A'?'R':'L');
      for(const [p,[dest,start,end]] of Object.entries(partMap)){
       const f=frame(set,'body-'+fit,dr+'/'+p+'_'+s),np=pv[start+'_'+native],nj=end==='hand'?V.hand[native]:pv[end+'_'+native],sp=j[start+'_'+s],sj=j[end+'_'+s];
       const sprite=reanchor(f,sp,np,difference(sj,sp),difference(nj,np));
       if(sprite)parts[dest+native]=sprite;
      }
     }
     // Never partly hide a native body if one required asset isn't ready.
     if(Object.keys(parts).length===11){Object.assign(out,parts);for(const n of bodyRemoves)out[n]=null}
    }
   }
  }
  if(eq.head){const f=frame(eq.head.setId,'head',dr),sp=staticSprite(f,-48,-26);if(sp)out.acc=[sp]}
  if(eq.back){const f=frame(eq.back.setId,'back',dr+'/'+fr)||frame(eq.back.setId,'back',dr+'/static'),sp=staticSprite(f,-48,-26);if(sp){out.back=sp;for(const k of ['cape','capeb','capeo','capef'])out[k]=null;}}
  return Object.keys(out).length?out:null;
 }
 function weapon(fas,W,family){
  if(!fas?.eq.weapon||!fas.rg||!W||!family||fas.eq.weapon.family!==family)return null;
  const set=fas.eq.weapon.setId,rg=fas.rg,variant=W.id?.endsWith('_open')?'grimoire_open':W.id?.endsWith('_L')&&family==='dual_daggers'?'dual_daggers_B':W.id?.endsWith('_L')&&family==='fist'?'fist_B':family;
  const f=frame(set,'weapon-'+family,'E/'+variant),src=rg.weaponAnchors?.E?.[variant];if(!f||!src||!W.points)return null;
  const pivot=family==='grimoire'?'pivot':'grip',a=src[pivot]||src.grip,b=W.points[pivot]||W.points.grip;
  const secondary=['tip','muzzle','head','string_top','knuckle','cast','bash','lash_root'].find(k=>src[k]&&W.points[k]);
  const sp=reanchor(f,a,b,difference(src[secondary],a),difference(W.points[secondary],b));if(!sp)return null;
  const out={sp};
  if(family==='bow'&&W.spT&&W.spB){
   const gy=Math.round(W.points.grip[1]-sp.y),split=clamp(gy,0,sp.h);
   const key=f.id+'|split:'+sp.x+','+sp.y+','+sp.w+','+sp.h+','+split;
   let cached=crops.get(key);
   if(!cached){
    const pair={};for(const k of ['spT','spB']){const cv=document.createElement('canvas');cv.width=sp.w;cv.height=sp.h;const g=cv.getContext('2d');g.drawImage(sp.c,0,0);if(k==='spT')g.clearRect(0,split,sp.w,sp.h-split);else g.clearRect(0,0,sp.w,split);pair[k]={...sp,c:cv};}
    cached={sp:pair,ready:true,bytes:sp.w*sp.h*8};crops.set(key,cached);cropBytes+=cached.bytes;cropBytes=evict(crops,MAX_CROP_BYTES,cropBytes)
   }Object.assign(out,cached.sp)
  }return out;
 }
 function aura(fas,g,x,y,k){
  const it=fas?.eq.effect;if(!it)return false;const f=frame(it.setId,'effect',String(fas.fr))||frame(it.setId,'effect','static');if(!f)return false;
  const [sx,sy,w,h]=f.rect;g.save();g.imageSmoothingEnabled=false;g.drawImage(f.im,sx,sy,w,h,Math.round(x+(f.xy[0]-104)*k),Math.round(y+(f.xy[1]-177)*k),Math.round(w*k),Math.round(h*k));g.restore();return true
 }
 function trim(){for(const [k,e] of imgs)if(!e.pending)imgs.delete(k);imageBytes=0;crops.clear();cropBytes=0;generation++}
 function portraitKey(h){const eq=visual(h),ids=eq?['head','body','back'].map(k=>eq[k]?.id||''):[];return ids.some(Boolean)?ids.join('|'):''}
 function portraitReady(h){try{
  const q=portraitKey(h);if(!q||q==='||')return true;
  const ch=G.V2H?.charOf?.(h);if(!ch||!ch.v?.front)return false;
  const fas=prepare(h,ch.sp,'front',1,performance.now());if(!fas)return true;
  const o=outfit(fas,ch.v.front);return (!fas.eq.head||!!o?.acc)&&(!fas.eq.body||!!o?.torso_upper)&&(!fas.eq.back||!!o?.back)
 }catch(_){return false}}
 G.SSFashionRender={prepare,outfit,weapon,aura,portraitKey,portraitReady,exportVisual:h=>{const eq=visual(h);return eq?Object.fromEntries(Object.entries(eq).map(([k,x])=>[k,x.id])):null},drawAuraFor:(h,g,x,y,k,t)=>{try{const eq=visual(h);if(!eq?.effect)return false;return aura({eq,fr:reduced()?0:Math.floor(t/125)%8},g,x,y,k)}catch(_){return false}},trim,stats:()=>({imageBytes,cropBytes,pending,sets:metas.size,generation})};
 try{document.addEventListener('visibilitychange',()=>{if(document.hidden)trim()})}catch(_){}
})(window);
