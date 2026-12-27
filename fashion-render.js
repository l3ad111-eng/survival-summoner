/* Survival Summoner fashion asset adapter. Visual only; no ownership or stat mutations. */
(function(G){'use strict';
 const BASE='assets/fashion/', catalog=()=>G.SSFashionCatalog, metas=new Map(), imgs=new Map(), crops=new Map();
 const MAX_IMAGE_BYTES=24*1024*1024, MAX_CROP_BYTES=8*1024*1024, MAX_PENDING=4;
 // Five fully equipped tower heroes can need >24 MiB of decoded active pages.
 // A bounded tower-only allowance stops eviction/redecode loops; no change to art.
 const MAX_TOWER_IMAGE_BYTES=32*1024*1024;
 function imageBudget(){try{const r=G.DG?._R?.();return r&&!r.over&&!r.fb&&G.DG?.busy?.()?MAX_TOWER_IMAGE_BYTES:MAX_IMAGE_BYTES}catch(_){return MAX_IMAGE_BYTES}}
 function releaseTowerCache(){imageBytes=evict(imgs,MAX_IMAGE_BYTES,imageBytes)}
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
  im.onload=()=>{pending--;e.pending=false;e.ready=true;e.bytes=im.naturalWidth*im.naturalHeight*4;imageBytes+=e.bytes;generation++;imageBytes=evict(imgs,imageBudget(),imageBytes);};
  im.onerror=()=>{pending--;e.pending=false;};im.src=path;return null;
 }
 function frame(set,group,key){
  const g=metadata(set)?.groups?.[group],f=g?.frames?.[key];if(!f)return null;
  const path=BASE+set+'/'+g.pages[f[0]],im=loadImage(path);if(!im)return null;
  return {im,rect:f.slice(1,5),xy:f.slice(5),id:set+'/'+group+'/'+key};
 }
 // True direction-specific head art: each atlas contains separately projected/painted
 // S, SE, E, NE, N, NW, W, SW views. Unlike the old atlas, rear views have their own
 // rear material and clasps; frontal jewels no longer face the viewer from behind.
 function headFrame(set,sourceDir){
  const i=['S','SE','E','NE','N','NW','W','SW'].indexOf(sourceDir);
  if(i<0||!validSet(set))return null;
  const im=loadImage(BASE+'head-fit-29215/'+set+'.webp?v=29215');
  if(!im||im.naturalWidth!==320||im.naturalHeight!==160)return null;
  return {im,rect:[(i%4)*80,Math.floor(i/4)*80,80,80],xy:[64,38],id:set+'/head-fit-29215/'+sourceDir};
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
 // Map the neutral supplied sprite's joint onto the native rig joint; the native bone applies its motion.
 function reanchor(f,source,target,sv,tv,mirror=false){
  if(!f||!source||!target)return null;
  const sign=mirror?-1:1;
  let c=1,s=0,k=1;
  if(sv&&mirror)sv=[-sv[0],sv[1]];
  if(sv&&tv){const ls=Math.hypot(...sv),lt=Math.hypot(...tv);if(ls>0.1&&lt>0.1){const a=Math.atan2(tv[1],tv[0])-Math.atan2(sv[1],sv[0]);c=Math.cos(a);s=Math.sin(a);k=clamp(lt/ls,.55,1.65);}}
  const x=f.xy[0]-source[0],y=f.xy[1]-source[1];
  return cachedSprite(f,'joint:'+JSON.stringify([source,target,sv,tv,sign]),[c*k*sign,s*k*sign,-s*k,c*k,target[0]+k*(c*x*sign-s*y),target[1]+k*(s*x*sign+c*y)]);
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
  const eq=visual(h);if(!eq)return null;const rg=getRig();const dr=dir(v),left=dd<0&&['E','SE','NE'].includes(dr),sourceDir=left?({E:'W',SE:'SW',NE:'NW'})[dr]:dr,fit=sp.sx+'_'+sp.bd,fr=reduced()?0:Math.floor(now/125)%8;
  const o={eq,rg,dr,sourceDir,left,fit,fr,dd,now,key:Object.values(eq).map(x=>x.id).join(';')+'|'+sourceDir+'|'+fr+'|'+generation};
  for(const it of Object.values(eq))metadata(it.setId);
  return o;
 }
 // Read actual root geometry from the authored 208x214 WebP sheets.  The first five
 // entries are S,SE,E,NE,N; the final three are independently checked NW,W,SW.
 // These are source pixels, not arbitrary world offsets.  Animated frames use a fixed
 // root shared by their eight phases, preserving the artist's motion without jitter.
 const BACK_DIRS=['S','SE','E','NE','N','NW','W','SW'];
 const BACK_ROOTS=Object.freeze({
  '01-Celestial-Emperor':{kind:'cloth',p:[[104,101],[100,101],[91,101],[100,101],[104,101],[108,101],[117,101],[108,101]]},
  '02-Abyssal-Monarch':{kind:'wing',p:[[104,105],[104,105],[80,105],[104,105],[104,105],[104,105],[128,105],[104,105]]},
  '03-Crimson-Blood-Moon':{kind:'float'},
  '04-Frostborne-Sovereign':{kind:'mantle',p:[[104,94],[99,94],[85,94],[99,94],[104,94],[109,94],[123.5,94],[109,94]]},
  '05-Solar-Phoenix':{kind:'wing',p:[[104,105],[104,105],[81,103],[104,105],[104,105],[104,105],[127,103],[104,105]]},
  '06-Lunar-Eclipse':{kind:'float'},
  '07-Ancient-Dragon':{kind:'wing',p:[[104,106],[104,106],[82,103],[104,106],[104,106],[104,106],[126,103],[104,106]]},
  '08-Verdant-Fae':{kind:'wing',p:[[104,106],[104,106],[80,106],[104,106],[104,106],[104,106],[128,106],[104,106]]},
  '09-Arcane-Chronomancer':{kind:'float'},
  '10-Fallen-Cathedral':{kind:'flank',p:[[104,106],[104,106],[79,104],[104,106],[104,106],[104,106],[129,104],[104,106]]},
  '11-Void-Astral':{kind:'float'},
  '12-Thunderstorm':{kind:'float'},
  '13-Desert-Seraph':{kind:'wing',p:[[104,105],[104,105],[80,103],[104,105],[104,105],[104,105],[128,103],[104,105]]},
  '14-Deep-Sea-Leviathan':{kind:'float'},
  '15-Imperial-Kitsune':{kind:'tail',p:[[104,128],[99,128],[84,128],[99,128],[104,128],[109,128],[124,128],[109,128]]},
  '16-Obsidian-Forge':{kind:'pack',p:[[104,106],[104,105],[79,106],[104,105],[104,106],[104,105],[129,106],[104,105]]},
  '17-Crystal-Oracle':{kind:'flank',p:[[104,106],[106,106],[78,104],[106,106],[104,106],[102,106],[130,104],[102,106]]},
  '18-Soul-Reaper':{kind:'cloth',p:[[104,102],[100,102],[92,102],[100,102],[104,102],[108,102],[116,102],[108,102]]},
  '19-Royal-Automaton':{kind:'float'},
  '20-Dreamweaver':{kind:'wing',p:[[104,106],[104,106],[80,102],[104,106],[104,106],[104,106],[128,102],[104,106]]}
 });
 // Native front shoulder spacing was measured directly for all six V2H fits;
 // profiles collapse both shoulders in screen space, so use the same fit's front width.
 const FIT_WIDTH={m_slim:24.4,m_normal:26.8,m_broad:30.8,f_slim:22.2,f_normal:24.4,f_broad:25.4};
 function fittedBack(f,V,fas,set){
  const {dr,sourceDir,fit,left,rg}=fas,pv=V.pv,neck=pv.neck,reg=rg.registration||{};
  if(!f||!neck)return null;
  const model=BACK_ROOTS[set];if(!model)return null;
  const kind=model.kind, profile=dr==='E', diagonal=dr==='SE'||dr==='NE';
  const source=model.p?.[BACK_DIRS.indexOf(sourceDir)]||reg.back||[104,106],sign=left?-1:1;
  let tx=neck[0],ty=neck[1]+13,sx=1,sy=1;
  if(kind==='mantle'){
   tx-=profile?5:diagonal?1:0;ty=neck[1];
   sx=profile?(fit.endsWith('_slim')?.90:fit.endsWith('_broad')?1.13:1):clamp((FIT_WIDTH[fit]||26.8)/26.8,.82,1.20);
   sy=clamp((V.an.foot_baseline-5-neck[1])/78,.82,1.20);
  }else if(kind==='cloth'){
   tx-=profile?4:diagonal?1:0;ty=neck[1]+6;
   sx=profile?1:clamp((FIT_WIDTH[fit]||26.8)/26.8,.90,1.12);
   sy=1;
  }else if(kind==='wing'||kind==='pack'||kind==='flank'){
   tx-=profile?2:diagonal?1:0;
   // Physically paired wings/pack roots track the wearer width. Open flanking
   // props retain a centre gap on front/rear views and never become glued armour.
   sx=profile?1:clamp((FIT_WIDTH[fit]||26.8)/26.8,.90,1.12);
  }else if(kind==='tail'){
   const hL=pv.hip_L,hR=pv.hip_R;
   tx=(hL[0]+hR[0])/2-(profile?3:0);ty=(hL[1]+hR[1])/2;
   sx=profile?1:clamp((FIT_WIDTH[fit]||26.8)/26.8,.94,1.08);
  }
  return cachedSprite(f,'back-fit:'+JSON.stringify([kind,sign,sx,sy,tx,ty,source]),[sign*sx,0,0,sy,tx+(f.xy[0]-source[0])*sign*sx,ty+(f.xy[1]-source[1])*sy]);
 }
 // The source has an open two-sided white fur collar on the cape. Put only that
 // collar in front of the chest on front/side views; the blue fabric stays behind.
 // Without this separation the collar is hidden behind the armour of mixed sets.
 function winterCollar(sp){
  if(!sp)return null;const h=Math.min(sp.h,Math.ceil(sp.h*.36)),w=sp.w;
  const k='winter-collar:'+sp.x+','+sp.y+':'+w+','+h+':'+(sp._winterKey||'');
  // The crop is derived from the immutable source frame; never mutate the cached cape.
  let e=crops.get(k);if(e){crops.delete(k);crops.set(k,e);return e.sp}
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d');g.drawImage(sp.c,0,0);
  const im=g.getImageData(0,0,w,h),p=im.data,mask=new Uint8Array(w*h);
  for(let i=0;i<mask.length;i++){const a=i*4,r=p[a],gg=p[a+1],b=p[a+2];if(p[a+3]>0&&r>=122&&b-r<=45&&gg-r<=45)mask[i]=1}
  for(let i=0;i<mask.length;i++){if(mask[i])continue;const x=i%w,y=(i/w)|0,a=i*4;
    // Retain the immediate outline only, not the dark blue cloth.
    const adjacent=(x>0&&mask[i-1])||(x+1<w&&mask[i+1])||(y>0&&mask[i-w])||(y+1<h&&mask[i+w]);
    if(!adjacent)p[a+3]=0;
  }
  g.putImageData(im,0,0);const collar={c:cv,x:sp.x,y:sp.y,w,h};
  e={sp:collar,ready:true,bytes:w*h*4};crops.set(k,e);cropBytes+=e.bytes;cropBytes=evict(crops,MAX_CROP_BYTES,cropBytes);return collar;
 }
 const bodyRemoves=['torso_lower','front','skirt','skirtb','skp','capef','capeb','capeo','cape'];
 function outfit(fas,V){
  const {eq,rg,dr,fit,fr,left=false}=fas,sd=fas.sourceDir||dr;if(!rg)return null;
  const out={};
  if(eq.body){
   const set=eq.body.setId,j=rg.poses?.[sd]?.[fit]?.joints,pv=V.pv,parts={};
   if(j&&pv){
    const source=frame(set,'body-'+fit,sd+'/body'); const torso=reanchor(source,j.neck,pv.neck,null,null,left);
    if(torso){parts.torso_upper=torso;
     for(const s of ['A','B']){
      const native=(dr==='N'||dr==='NE')?(s==='A'?'L':'R'):(s==='A'?'R':'L');
      for(const [p,[dest,start,end]] of Object.entries(partMap)){
       const f=frame(set,'body-'+fit,sd+'/'+p+'_'+s),np=pv[start+'_'+native],nj=end==='hand'?V.hand[native]:pv[end+'_'+native],sp=j[start+'_'+s],sj=j[end+'_'+s];
       const sprite=reanchor(f,sp,np,difference(sj,sp),difference(nj,np),left);
       if(sprite)parts[dest+native]=sprite;
      }
     }
     // Never partly hide a native body if one required asset isn't ready.
     if(Object.keys(parts).length===11){Object.assign(out,parts);for(const n of bodyRemoves)out[n]=null}
    }
   }
  }
  // Authored head & back registration points are in the full 208x214 sheet, not the cropped rectangle.
  // Keep the attachment on the native head/chest bones and correct side-profile contact, where the
  // atlas originally placed several physical wings away from the shoulder. The shift is constant
  // for every animation phase; floating magic circles/orbs remain exactly as authored.
  const registration=rg.registration||{}, neck=V.pv?.neck;
  if(eq.head){
   const set=eq.head.setId,f=headFrame(set,sd),center=V.an?.head_center||[56,56];
   // The native front diagonal redraws the face toward +x; its rear counterpart folds
   // the nape toward -x. This is the native bone's neutral space before final mirror.
   const target=[center[0]+(dr==='SE'?1:dr==='NE'?-1:0),center[1]];
   const sp=reanchor(f,registration.head||[104,82],target,null,null,left);
   if(sp){
    out.acc=[sp];
    // The closed Soul Reaper hood is actual cloth covering the scalp. In contrast to
    // open diadems, no native hair or spring segment should protrude through it.
    if(set==='18-Soul-Reaper'){out.hp={B:[],M:[],F:[]};out.hair_front=null;out.hair_mid=null;out.hair_back=null;}
   }
  }
  if(eq.back&&neck){
   const set=eq.back.setId,f=frame(set,'back',sd+'/'+fr)||frame(set,'back',sd+'/static');
   const sp=fittedBack(f,V,{...fas,sourceDir:sd,left},set);if(sp){
    for(const k of ['cape','capeb','capeo','capef'])out[k]=null;
    if(BACK_ROOTS[set]?.kind==='tail'){out.tail=sp;out.back=null;}else out.back=sp;
    if(set==='04-Frostborne-Sovereign'&&dr!=='N'&&dr!=='NE')out.capef=winterCollar({...sp,_winterKey:sd+'|'+fit+'|'+fr});
   }
  }
  return Object.keys(out).length?out:null;
 }
 function weapon(fas,W,family){
  family=({dagger:'dual_daggers',tome:'grimoire',book:'grimoire',rifle:'smg',heavy:'hmg'})[family]||family;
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
  const o=outfit(fas,ch.v.front);return (!fas.eq.head||!!o?.acc)&&(!fas.eq.body||!!o?.torso_upper)&&(!fas.eq.back||!!o?.back||!!o?.tail)
 }catch(_){return false}}
 G.SSFashionRender={prepare,outfit,weapon,aura,portraitKey,portraitReady,exportVisual:h=>{const eq=visual(h);return eq?Object.fromEntries(Object.entries(eq).map(([k,x])=>[k,x.id])):null},drawAuraFor:(h,g,x,y,k,t)=>{try{const eq=visual(h);if(!eq?.effect)return false;return aura({eq,fr:reduced()?0:Math.floor(t/125)%8},g,x,y,k)}catch(_){return false}},trim,releaseTowerCache,stats:()=>({imageBytes,cropBytes,pending,sets:metas.size,generation})};
 try{document.addEventListener('visibilitychange',()=>{if(document.hidden)trim()})}catch(_){}
})(window);
