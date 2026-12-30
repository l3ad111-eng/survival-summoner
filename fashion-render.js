/* Survival Summoner fashion asset adapter. Visual only; no ownership or stat mutations. */
(function(G){'use strict';
 const NORMAL=Object.freeze({"N01":"swimwear","N02":"beach-holiday","N03":"sleepwear","N04":"chef","N05":"merchant","N06":"blacksmith","N07":"gardener","N08":"magic-student","N09":"courier","N10":"traveler","N11":"ship-captain","N12":"pirate","N13":"assassin","N14":"ninja","N15":"samurai","N16":"squire","N17":"bounty-hunter","N18":"mercenary","N19":"huntsman","N20":"duelist","N21":"wandering-mage","N22":"cleric","N23":"alchemist","N24":"ruins-explorer","N25":"forest-warden","N26":"plague-doctor","N27":"desert-rogue","N28":"demon-hunter","N29":"librarian","N30":"traveling-bard","N31":"formal-suit","N32":"evening-gala","N33":"wedding","N34":"winter","N35":"kimono","N36":"hanbok","N37":"cowboy","N38":"detective","N39":"pumpkin-festival","N40":"magician"}),isNormal=id=>Object.prototype.hasOwnProperty.call(NORMAL,id);
 const BASE='assets/fashion/', catalog=()=>G.SSFashionCatalog, metas=new Map(), imgs=new Map(), crops=new Map();
 const metaRetry=new Map(),failedImages=new Set(),RETRY_MS=10000,ASSET_TIMEOUT=15000;
 const MAX_IMAGE_BYTES=24*1024*1024, MAX_CROP_BYTES=8*1024*1024, MAX_PENDING=4;
 // Five fully equipped tower heroes can need >24 MiB of decoded active pages.
 // A bounded tower-only allowance stops eviction/redecode loops; no change to art.
 const MAX_TOWER_IMAGE_BYTES=32*1024*1024;
 function imageBudget(){try{const r=G.DG?._R?.();return r&&!r.over&&!r.fb&&G.DG?.busy?.()?MAX_TOWER_IMAGE_BYTES:MAX_IMAGE_BYTES}catch(_){return MAX_IMAGE_BYTES}}
 function releaseTowerCache(){imageBytes=evict(imgs,MAX_IMAGE_BYTES,imageBytes)}
 let imageBytes=0,cropBytes=0,pending=0,rig=null,rigStarted=false,normalRig=null,normalRigStarted=false,normalRigRetry=0,rigRetry=0,generation=0;
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const reduced=()=>!!(G.matchMedia&&G.matchMedia('(prefers-reduced-motion: reduce)').matches);
 const validSet=id=>typeof id==='string'&&catalog()?.sets?.some(x=>x.id===id);
 function requestJson(url,ok,fail){const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),ASSET_TIMEOUT);fetch(url,{credentials:'same-origin',cache:'force-cache',signal:ctl.signal}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(ok).catch(fail).finally(()=>clearTimeout(tm))}
 function assetBase(id){return BASE+(isNormal(id)?'normal/'+id+'-'+NORMAL[id]+'/':id+'/')}
 function metadata(id){
  if(!validSet(id))return null;
  if(!metas.has(id)||!metas.get(id)&&Date.now()>=(metaRetry.get(id)||0)){
   metas.set(id,null);const normal=isNormal(id),fail=()=>{metaRetry.set(id,Date.now()+RETRY_MS)};
   metaRetry.set(id,Infinity);
   requestJson(assetBase(id)+'atlas.json'+(normal?'?v=fit4-complete':''),o=>{if(o?.id===id&&o.groups&&(!normal||o.revision==='fit4')){metas.set(id,o);generation++}else fail()},fail)
  }
  return metas.get(id);
 }
 function getRig(){if(!rigStarted||!rig&&Date.now()>=rigRetry){rigStarted=true;rigRetry=Infinity;const fail=()=>{rigRetry=Date.now()+RETRY_MS};requestJson(BASE+'rig.json',o=>{if(o?.poses&&o?.weaponAnchors){rig=o;generation++}else fail()},fail)}return rig}
 function getNormalRig(){if(!normalRigStarted||!normalRig&&Date.now()>=normalRigRetry){normalRigStarted=true;normalRigRetry=Infinity;const fail=()=>{normalRigRetry=Date.now()+RETRY_MS};requestJson(BASE+'normal/rig.json?v=fit4-complete',o=>{if(o?.bindings&&o?.weaponAnchors){normalRig=o;generation++}else fail()},fail)}return normalRig}
 function evict(map,byteLimit,bytes,remove){
  for(const [k,p] of map){if(bytes<=byteLimit)break;if(!p.ready||p.pending)continue;bytes-=p.bytes||0;map.delete(k);remove?.(p)}
  return bytes
 }
 function loadImage(path){
  let e=imgs.get(path);if(e){if(!e.ready&&!e.pending&&Date.now()>=(e.retryAfter||0)){if(pending>=MAX_PENDING)return null;imgs.delete(path);failedImages.delete(path);e=null}else{imgs.delete(path);imgs.set(path,e);return e.ready?e.im:null}}
  if(pending>=MAX_PENDING)return null;
  const im=new Image();im.decoding='async';e={im,ready:false,pending:true,bytes:0};imgs.set(path,e);pending++;
  const finish=ok=>{if(!e.pending)return;clearTimeout(tm);im.onload=im.onerror=null;pending--;e.pending=false;generation++;
   if(ok&&im.naturalWidth>0&&im.naturalHeight>0){e.ready=true;e.bytes=im.naturalWidth*im.naturalHeight*4;imageBytes+=e.bytes;imageBytes=evict(imgs,imageBudget(),imageBytes)}
   else{e.retryAfter=Date.now()+RETRY_MS;failedImages.add(path)}
  };
  const tm=setTimeout(()=>{finish(false);im.removeAttribute('src')},ASSET_TIMEOUT);
  im.onload=()=>finish(true);im.onerror=()=>finish(false);im.src=path;return null;
 }
 function frame(set,group,key){
  const g=metadata(set)?.groups?.[group],f=g?.frames?.[key];if(!f)return null;
  const normal=isNormal(set),path=assetBase(set)+g.pages[f[0]]+(normal?'?v=fit4-complete':''),im=normal?null:loadImage(path);if(!normal&&!im)return null;
  // Normal crop lookup is independent of the decoded atlas. Do not request
  // an evicted atlas when its exact neutral sprite is already cached.
  return {im,path:normal?path:null,rect:f.slice(1,5),xy:f.slice(5),id:set+'/'+group+'/'+key};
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
  const im=f.im||(f.path&&loadImage(f.path));if(!im)return null;
  const [sx,sy,w,h]=f.rect, [a,b,c,d,tx,ty]=transform;
  const pts=[[0,0],[w,0],[0,h],[w,h]].map(([x,y])=>[a*x+c*y+tx,b*x+d*y+ty]);
  const x=Math.floor(Math.min(...pts.map(p=>p[0]))),y=Math.floor(Math.min(...pts.map(p=>p[1]))),W=Math.ceil(Math.max(...pts.map(p=>p[0])))-x,H=Math.ceil(Math.max(...pts.map(p=>p[1])))-y;
  if(W<1||H<1||W>512||H>512)return null;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const ctx=cv.getContext('2d');ctx.imageSmoothingEnabled=false;
  ctx.setTransform(a,b,c,d,tx-x,ty-y);ctx.drawImage(im,sx,sy,w,h,0,0,w,h);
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
  if(!sp?.art||h?._npc||h?.look?.dgn||h?.look?.kid||h?.look?.child||h?.look?.isChild||h?.kid||h?.child||h?.isChild)return null;
  const eq=visual(h);if(!eq)return null;
  // Fit4's source manifest declares all Normal sets adult-only. Keep age
  // restrictions even for visual-only remote snapshots.
  const age=h?.age??h?.look?.age;if(sp.cover||age!=null&&Number(age)<18)for(const k of Object.keys(eq))if(isNormal(eq[k].setId))delete eq[k];
  if(eq.body?.id==='N01-body-onepiece'&&h?.look?.sx!=='f')delete eq.body;
  if(!Object.keys(eq).length)return null;const items=Object.values(eq),rg=items.some(x=>!isNormal(x.setId))?getRig():null,nrg=items.some(x=>isNormal(x.setId))?getNormalRig():null;const dr=dir(v),left=dd<0&&['E','SE','NE'].includes(dr),sourceDir=left?({E:'W',SE:'SW',NE:'NW'})[dr]:dr,fit=sp.sx+'_'+sp.bd,fr=reduced()?0:Math.floor(now/125)%8;
  const o={eq,rg,nrg,dr,sourceDir,left,fit,fr,dd,now,key:Object.values(eq).map(x=>x.id).join(';')+'|'+sourceDir+'|'+fr+'|'+generation};
  for(const it of items){
   metadata(it.setId);
   // Cached native fallback must not permanently mask a failed active image,
   // especially static/reduced-motion poses. Retry Limited and Normal pages,
   // including directional head art, only for the actively equipped sets.
   const base=assetBase(it.setId),head=BASE+'head-fit-29215/'+it.setId+'.webp';
   for(const path of failedImages)if(path.startsWith(base)||path.split('?')[0]===head)loadImage(path)
  }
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
 // Normal Fit4 is an isolated authored wardrobe, not a variant of the all-11-piece
 // Limited replacement. Rebuild on native unarmoured skin, exact frame and pin only.
 let normalCache=new WeakMap();
 function normalSpr(f,source,target,flip){
  if(!f||!source||!target)return null;
  const sign=flip?-1:1, tx=flip?Math.round(target[0])+source[0]-f.xy[0]+1:Math.round(target[0])+f.xy[0]-source[0];
  const ty=Math.round(target[1])+f.xy[1]-source[1];
  return cachedSprite(f,'fit4:'+JSON.stringify([source,target,sign]),[sign,0,0,1,tx,ty]);
 }
 function normalCut(sp,lo,hi){
  if(!sp)return null;const a=Math.max(0,Math.round(lo-sp.y)),b=Math.min(sp.h,Math.round(hi-sp.y));if(b<=a)return null;
  const c=document.createElement('canvas');c.width=sp.w;c.height=b-a;
  c.getContext('2d').drawImage(sp.c,0,a,sp.w,b-a,0,0,sp.w,b-a);
  return {c,x:sp.x,y:sp.y+a,w:c.width,h:c.height};
 }
 function combine(...ss){
  ss=ss.filter(Boolean);if(ss.length<2)return ss[0]||null;
  const x=Math.min(...ss.map(p=>p.x)),y=Math.min(...ss.map(p=>p.y)),w=Math.max(...ss.map(p=>p.x+p.w))-x,h=Math.max(...ss.map(p=>p.y+p.h))-y;
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.imageSmoothingEnabled=false;for(const p of ss)g.drawImage(p.c,p.x-x,p.y-y);
  return {c,x,y,w,h};
 }
 function recolor(sp,patch){
  if(!sp)return null;
  const c=document.createElement('canvas');c.width=sp.w;c.height=sp.h;const g=c.getContext('2d');g.drawImage(sp.c,0,0);const p=g.getImageData(0,0,c.width,c.height);patch(p.data,c.width,c.height,sp.x,sp.y);g.putImageData(p,0,0);
  return {...sp,c};
 }
 function pxRGB(s){return /^[0-9a-f]{6}$/i.test(s)?[0,2,4].map(i=>parseInt(s.slice(i,i+2),16)):null}
 function normalCtx(it,fas){
  const set=it.setId,a=metadata(set),b=fas.nrg?.bindings?.[fas.sourceDir]?.[fas.fit],c=a?.composition?.[fas.sourceDir]?.[fas.fit];if(!b||!c)return null;
  return {set,a,b,c,D:fas.sourceDir,F:fas.fit};
 }
 function normalBody(it,fas,V,ch){
  const nc=normalCtx(it,fas);if(!nc||!V.normalBare||!ch?.pal)return null;
  const {set,a,b,c,D,F}=nc,one=it.id===a.items?.onepiece;
  if(one&&!F.startsWith('f_'))return null;
  const group=one?c.onepieceGroup:c.bodyGroup,parts=one?c.onepiece:c.body;
  if(!group||!Array.isArray(parts)||!parts.includes('body'))return null;
  const key=it.id+'|'+D+'|'+F+'|'+ch.pal.join(';');let prev=normalCache.get(V);if(prev?.key===key)return prev.out;
  const sprites={};
  // Validate the whole slot before hiding native attire.
  for(const p of parts){
   const pin=b.pins[p],f=frame(set,group,D+'/'+p),mask=frame(set,one?c.onepieceMask:c.maskGroup,D+'/'+p);
   if(!pin||!f||!mask||!(sprites[p]=normalSpr(f,b.source[pin[0]],b.target[pin[1]],b.counterFlip)))return null;
  }
  let cover=null;
  if(!one&&c.jointCover){
   const j=c.jointCover,f=frame(set,j.group,j.key||D+'/'+j.frame);
   if(!f)return null;
   cover=normalSpr(f,j.source,j.target,b.counterFlip);
   if(!cover)return null;
   cover=recolor(cover,data=>{for(let k=0;k<data.length;k+=4)if(data[k+3]){
    const i=j.paletteIndex.indexOf(data[k]);if(i<0){data[k+3]=0;continue}data.set(ch.pal[i],k);
   }});
  }
  const native=V.normalBare();if(!native?.torso)return null;
  const skin=ch.pal,base={...native};
  for(const [name,patches] of Object.entries(b.underlay?.seams||{}))if(base[name]){
   base[name]=recolor(base[name],(d,w,h,x,y)=>{for(const [sx,sy,pi] of patches){
    const dx=sx-x,dy=sy-y;if(dx<0||dy<0||dx>=w||dy>=h)continue;const k=(dy*w+dx)*4;if(d[k+3]&&skin[pi])d.set(skin[pi],k)
   }});
  }
  const out={_normalBodyReady:true,_normalHipCover:cover,front:null,back:null,skirt:null,skirtb:null,skp:null,capef:null,capeb:null,capeo:null,cape:null};
  // The waist belongs to the body bone, the ribcage to the chest. This split keeps
  // an animated upper-leg swing and exposed skin from tearing through the garment.
  const cloth=sprites.body;
  out.torso_upper=combine(normalCut(base.torso,0,98),normalCut(cloth,0,99));
  let lower=normalCut(base.torso,92,400),dye=pxRGB(a.lower?.[F[0]]?.dye);
  if(dye&&!(set==='N01'&&F[0]==='f'))lower=recolor(lower,(d,w,h,x,y)=>{for(let yy=Math.max(0,100-y);yy<h;yy++)for(let xx=0;xx<w;xx++){const k=(yy*w+xx)*4;if(d[k+3])d.set(dye,k)}});
  out.torso_lower=lower;
  out._normalWaist=normalCut(cloth,97,400);
  for(const n of ['L','R'])for(const part of ['leg_upper_','shin_','foot_','arm_upper_','arm_lower_']){
   const k=part+n;if(!base[k])return null;out[k]=base[k]
  }
  for(const [p,spr] of Object.entries(sprites)){
   if(p==='body')continue;
   const [name]=p.split('_'),pin=b.pins[p],side=pin[1].slice(-1),dest=partMap[name]?.[0]+side;
   if(!Object.prototype.hasOwnProperty.call(out,dest))return null;
   out[dest]=combine(out[dest],spr);
  }
  const shade=pxRGB(a.palette?.[0])||skin[2],under=b.underlay||{},baseColor=pxRGB(under.lining?.base)||[19,15,33],fractions=under.lining?.fractions||[0,.28,.6,.78];
  const lining=fractions.map(t=>baseColor.map((v,i)=>Math.round(v+(shade[i]-v)*t)));
  out._normalBridge={entries:under.bridge||[],skin,lining,covered:{A:parts.includes('sleeve_A'),B:parts.includes('sleeve_B')}};
  normalCache.set(V,{key,out});return out;
 }
 function normalHead(it,fas,V){
  const nc=normalCtx(it,fas);if(!nc)return null;const {set,a,b,c,D}=nc,head=c.head;
  if(!Array.isArray(head)||!head.length)return null;
  const acc=[],out={_normalHeadReady:true};
  for(const k of head){
   const f=frame(set,c.headGroup,D+'/'+k),p=normalSpr(f,b.source.head,b.target.head,b.counterFlip);
   if(!p)return null;if(k==='hatRear')out._normalHatRear=p;else if(k==='hatFront')acc.push(p);else return null;
  }
  if(c.hairMask){
   const f=frame(set,c.hairMask,D+'/scalp'),m=normalSpr(f,b.source.head,b.target.head,b.counterFlip);if(!m)return null;
   // Cache an exact pixel-run mask for use only around the native hair draw calls.
   // It never erases the eyes, face, ears or another part of the hero.
   if(!m.maskRuns){
    const px=m.c.getContext('2d').getImageData(0,0,m.w,m.h).data,runs=[];
    for(let y=0;y<m.h;y++)for(let x=0;x<m.w;){if(!px[(y*m.w+x)*4+3]){x++;continue}const a=x;while(x<m.w&&px[(y*m.w+x)*4+3])x++;runs.push([m.x+a,m.y+y,x-a,1])}
    m.maskRuns=runs;
   }
   out._normalHairMask=m.maskRuns;
  }
  out.acc=[...(V.sp.acc||[]).filter(p=>p._nativeFaceAccessory),...acc];
  return out;
 }
 function normalBack(it,fas,V){
  const nc=normalCtx(it,fas);if(!nc)return null;const {set,a,b,c,D,F}=nc,at=a.attachment?.[D]?.[F]?.back;
  if(!Array.isArray(at)||!['body','chest'].includes(at[0]))return null;
  const f=frame(set,c.backGroup,D+'/static'),sp=normalSpr(f,at[1],at[2],b.counterFlip);if(!sp)return null;
  const out={_normalBackReady:true,back:null,capef:null,capeb:null,capeo:null,cape:null};
  out[at[0]==='body'?'_normalBackBody':'_normalBackChest']=sp;
  for(const name of c.back||[])if(name!=='static'){
   const ff=frame(set,c.backGroup,D+'/'+name),pin=b.pins.strap;
   if(!ff||!pin)return null;out._normalStrap=normalSpr(ff,b.source[pin[0]],b.target[pin[1]],b.counterFlip);
   if(!out._normalStrap)return null;
  }
  return out;
 }
 const bodyRemoves=['torso_lower','front','skirt','skirtb','skp','capef','capeb','capeo','cape'];
 function outfit(fas,V,ch){
  const {eq,rg,dr,fit,fr,left=false}=fas,sd=fas.sourceDir||dr;
  const out={};
  if(eq.body&&isNormal(eq.body.setId)){const p=normalBody(eq.body,fas,V,ch);if(p)Object.assign(out,p)}
  else if(eq.body&&rg){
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
  const registration=rg?.registration||{}, neck=V.pv?.neck;
  if(eq.head&&isNormal(eq.head.setId)){const p=normalHead(eq.head,fas,V);if(p)Object.assign(out,p)}
  else if(eq.head&&rg){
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
  if(eq.back&&isNormal(eq.back.setId)){const p=normalBack(eq.back,fas,V);if(p)Object.assign(out,p)}
  else if(eq.back&&neck&&rg){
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
  if(!fas?.eq.weapon||!W||!family||fas.eq.weapon.family!==family)return null;
  const set=fas.eq.weapon.setId,normal=isNormal(set),rg=normal?fas.nrg:fas.rg;if(!rg)return null;
  if(normal){const kind=({dagger:'dual_daggers',tome:'grimoire',book:'grimoire',rifle:'smg',heavy:'hmg'})[W.it?.anim]||W.it?.anim;
   if(kind&&kind!==family||!kind&&!(family==='grimoire'&&W.id?.endsWith('_open')))return null;
  }
  const variant=W.id?.endsWith('_open')?'grimoire_open':W.id?.endsWith('_L')&&family==='dual_daggers'?'dual_daggers_B':W.id?.endsWith('_L')&&family==='fist'?'fist_B':family;
  const f=frame(set,'weapon-'+family,'E/'+variant),src=rg.weaponAnchors?.E?.[variant];if(!f||!src||!W.points)return null;
  const pivot=family==='grimoire'?'pivot':'grip',a=src[pivot]||src.grip,b=W.points[pivot]||W.points.grip;
  const secondary=['tip','muzzle','head','string_top','knuckle','cast','bash','lash_root'].find(k=>src[k]&&W.points[k]);
  const sp=reanchor(f,a,b,difference(src[secondary],a),difference(W.points[secondary],b));if(!sp)return null;
  const out={sp};
  if(normal&&(family==='bow'||family==='whip')){
   const aux=family==='bow'?'bow_arrow':'whip_lash',af=frame(set,'weapon-'+family,'E/'+aux),points=rg.weaponAnchors?.E?.[aux];if(!af||!points)return null;
   const sprite=normalSpr(af,[0,0],[0,0],false);if(!sprite)return null;
   if(family==='bow')out._normalArrow={sp:sprite,points};
   else out._normalLash={sp:sprite,points};
  }
  if(family==='bow' &&W.spT&&W.spB){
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
  const it=fas?.eq.effect;if(!it||isNormal(it.setId))return false;const f=frame(it.setId,'effect',String(fas.fr))||frame(it.setId,'effect','static');if(!f)return false;
  const [sx,sy,w,h]=f.rect;g.save();g.imageSmoothingEnabled=false;g.drawImage(f.im,sx,sy,w,h,Math.round(x+(f.xy[0]-104)*k),Math.round(y+(f.xy[1]-177)*k),Math.round(w*k),Math.round(h*k));g.restore();return true
 }
 function trim(){normalCache=new WeakMap();failedImages.clear();for(const [k,e] of imgs)if(!e.pending)imgs.delete(k);imageBytes=0;crops.clear();cropBytes=0;generation++}
 function portraitKey(h){const eq=visual(h),ids=eq?['head','body','back'].map(k=>eq[k]?.id||''):[];return ids.some(Boolean)?ids.join('|'):''}
 function portraitReady(h){try{
  const q=portraitKey(h);if(!q||q==='||')return true;
  const ch=G.V2H?.charOf?.(h);if(!ch||!ch.v?.front)return false;
  const fas=prepare(h,ch.sp,'front',1,performance.now());if(!fas)return true;
  const o=outfit(fas,ch.v.front,ch);return (!fas.eq.head||!!o?.acc)&&(!fas.eq.body||!!o?.torso_upper)&&(!fas.eq.back||!!o?.back||!!o?.tail||!!o?._normalBackReady)
 }catch(_){return false}}
 G.SSFashionRender={prepare,outfit,weapon,aura,portraitKey,portraitReady,exportVisual:h=>{const eq=visual(h);return eq?Object.fromEntries(Object.entries(eq).map(([k,x])=>[k,x.id])):null},drawAuraFor:(h,g,x,y,k,t)=>{try{const eq=visual(h);if(!eq?.effect)return false;return aura({eq,fr:reduced()?0:Math.floor(t/125)%8},g,x,y,k)}catch(_){return false}},trim,releaseTowerCache,stats:()=>({imageBytes,cropBytes,pending,sets:metas.size,generation})};
 try{document.addEventListener('visibilitychange',()=>{if(document.hidden)trim()})}catch(_){}
})(window);
