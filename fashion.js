/* Survival Summoner — wardrobe v1. Ownership is save data, not catalogue data.
 * No grant, purchase, distribution or exchange route exists in this module. */
(function(G){'use strict';
const slots=Object.freeze(['head','body','back','effect','weapon']);
const labels={head:'ส่วนหัว',body:'ชุดแฟชั่น',back:'ประดับหลัง',effect:'เอฟเฟกต์ / ออร่าแฟชั่น',weapon:'สกินอาวุธ'};
const families={sword:['sword'],spear:['spear'],bow:['bow'],crossbow:['bow'],axe:['axe'],staff:['staff'],dual_daggers:['dagger'],hammer:['hammer'],fist:['fist'],scythe:['scythe'],whip:['whip'],grimoire:['tome'],shield:['shield'],scepter:['scepter'],pistol:['gun',0],smg:['gun',1],hmg:['gun',2],sniper:['gun',3]};
const main=['patk','matk','pdef','mdef','hp'];const rf=[.6,.7,.8,.9,1,1.1,1.2,1.35,1.5,1.7];
const own=(o,k)=>o!=null&&Object.prototype.hasOwnProperty.call(o,k), obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const idText=x=>typeof x==='string'&&x.length>0&&x.length<=180;
const state=()=>typeof S!=='undefined'&&S||null;
const liveHeroes=s=>Array.isArray(s?.h)?s.h.filter(h=>obj(h)&&!h.dead&&!h._bot95&&!h._trial):[];
const hero=(s,id)=>liveHeroes(s).find(h=>h.id===id)||null;
const RECEIPT='atelier20-v1';
function devSession(s=state()){try{return !!(s&&typeof NET!=='undefined'&&NET&&NET.dev&&G.GAME_OWNER_UID&&NET.uid===G.GAME_OWNER_UID&&G.ACC&&ACC.full&&ACC.uid===NET.uid&&s.uid===NET.uid&&!ACC.blocked&&!G.__SES_KICKED)}catch(_){return false}}
function unlocked(s){return devSession(s)&&s.fashionDevGrant===RECEIPT}
const catalogue=()=>Array.isArray(G.SSFashionCatalog?.items)?G.SSFashionCatalog.items:[];
let catalogRef=null, catalogMap=new Map();
function definition(id){const list=catalogue();if(catalogRef!==list){catalogRef=list;catalogMap=new Map();for(const it of list)if(obj(it)&&idText(it.id)&&slots.includes(it.slot)&&!catalogMap.has(it.id))catalogMap.set(it.id,it)}return catalogMap.get(id)||null}
const EMPTY=Object.freeze([]);
function raw(s){return Array.isArray(s?.fashionCloset)?s.fashionCloset:EMPTY}
let wardrobeCache=null;
function invalidate(){wardrobeCache=null}
function indexed(s){
 if(!unlocked(s))return null;const list=raw(s),cat=catalogue();
 if(wardrobeCache&&wardrobeCache.save===s&&wardrobeCache.list===list&&wardrobeCache.size===list.length&&wardrobeCache.cat===cat)return wardrobeCache;
 const dups=new Map();for(const x of list)if(obj(x)&&idText(x.uid))dups.set(x.uid,(dups.get(x.uid)||0)+1);
 const entries=list.flatMap(instance=>{if(!obj(instance)||!idText(instance.uid)||dups.get(instance.uid)!==1)return[];const item=definition(instance.itemId);return item?[{instance,item}]:[]}),owners=new Map();
 for(const e of entries){const hid=e.instance.by;if(hid==null)continue;let rec=owners.get(hid);if(!rec){rec={items:{},seen:new Set(),dup:new Set()};owners.set(hid,rec)}const k=e.item.slot;if(rec.seen.has(k)){rec.dup.add(k);delete rec.items[k]}else{rec.seen.add(k);rec.items[k]=e}}
 return wardrobeCache={save:s,list,size:list.length,cat,entries,owners};
}
function entries(s){return indexed(s)?.entries||EMPTY}
function find(s,uid){return entries(s).find(e=>e.instance.uid===uid)||null}
function owner(e,s){return e.instance.by==null?null:hero(s,e.instance.by)}
// The actual held weapon (not a hero's proficiency) determines a cosmetic weapon type.
function weaponInfo(h,s){let w=null;if(Array.isArray(s?.inv)&&h?.eqp?.w!=null)w=s.inv.find(x=>x&&x.id===h.eqp.w&&x.k==='w')||null;
 const wt=w?.wt||(!w&&h?.wp==='fist'?'fist':null);if(!wt)return null;let v=Number(w?.wv??h?.wv)||0;if(v>=50)v-=50;
 return {wt,v,gun:wt==='gun'&&Number.isInteger(w?.sub)&&w.sub>=0&&w.sub<=3?w.sub:wt==='gun'?((v|0)&3):null,cross:wt==='bow'&&(v%7===2||v%7===5)};
}
function compatible(item,h,s){if(item.slot!=='weapon')return true;const w=weaponInfo(h,s);if(!w)return false;const key=item.id.split('/').pop(),f=families[key];if(!f)return false;if(f[0]!==w.wt)return false;if(f.length>1)return w.gun===f[1];if(key==='crossbow')return w.cross;if(key==='bow')return !w.cross;return true}
function getAssigned(h,s=state()){
 if(!h||h.dead||h._bot95||h._trial||!unlocked(s)||!raw(s).length||!Array.isArray(s.h)||!s.h.includes(h))return {};
 return {...(indexed(s)?.owners.get(h.id)?.items||{})};
}
function getEquipped(h){const s=state(),o=getAssigned(h,s);if(o.weapon&&!compatible(o.weapon.item,h,s))delete o.weapon;return o}
function valid(s){try{return !!s&&s===state()&&scr==='game'&&!G.__SES_KICKED&&!(G.ACC&&(ACC.blocked||ACC.gwClaimLock||(s.uid&&ACC.uid&&String(s.uid)!==String(ACC.uid))))}catch(_){return false}}
function busy(h){if(!h)return false;try{if(h.hub||h.trn||(typeof heroLvBusy==='function'&&heroLvBusy(h)))return true;if(G.MWAVE?._R?.())return true}catch(_){return true}return false}
function say(t){try{toast(t)}catch(_){}return false}
function saveChange(t){invalidate();try{save(true)}catch(e){console.warn('Wardrobe save',e);return say('บันทึกไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อ')}try{sfx('equip')}catch(_){}if(t)say(t);return true}
// Called by existing hero removal hook and before save. No grants or inventory movement:
// return the very same instance (with socket intact) by clearing only its owner pointer.
function releaseHero(h){let n=0;const s=state();if(!h||!unlocked(s)||!Array.isArray(s?.fashionCloset))return n;for(const x of s.fashionCloset)if(obj(x)&&x.by===h.id){x.by=null;n++}if(n)invalidate();return n}
function reconcile(){const s=state();if(!unlocked(s)||!Array.isArray(s?.fashionCloset))return;const ids=new Set(liveHeroes(s).map(h=>h.id));for(const x of s.fashionCloset)if(obj(x)&&x.by!=null&&!ids.has(x.by))x.by=null;invalidate()}
function assign(uid,hid){const s=state();if(!valid(s))return say('ข้อมูลยังไม่พร้อมใช้งาน');const e=find(s,uid),h=hero(s,hid);if(!e||!h)return say('ไม่พบแฟชั่นหรือฮีโร่ที่ยังมีชีวิต');if(busy(h))return say('ฮีโร่กำลังทำงานหรือต่อสู้อยู่');const prevOwner=owner(e,s);if(prevOwner&&prevOwner!==h)return say('ชิ้นนี้สวมอยู่กับฮีโร่คนอื่น กรุณาถอดคืนตู้ก่อน');if(!compatible(e.item,h,s))return say('สกินไม่ตรงกับชนิดอาวุธที่ถือ');const related=entries(s).filter(x=>x.instance.by===h.id&&x.item.slot===e.item.slot&&x.instance!==e.instance);
 if(related.length>1)return say('ข้อมูลช่องแฟชั่นผิดปกติ กรุณาตรวจสอบ');if(e.instance.by===h.id&&!related.length)return true;
 for(const x of related)x.instance.by=null;e.instance.by=h.id;return saveChange('สวมแฟชั่นแล้ว');
}
function unassign(uid){const s=state(),e=find(s,uid);if(!valid(s)||!e)return say('ไม่พบแฟชั่น');const h=owner(e,s);if(busy(h))return say('ฮีโร่กำลังทำงานหรือต่อสู้อยู่');if(e.instance.by==null)return true;e.instance.by=null;return saveChange('ถอดแฟชั่นกลับตู้แล้ว')}
function statRune(r){const f=G.R22F;if(!obj(r)||!f||!own(f.FAM,r.t)||!Number.isInteger(r.g)||r.g<0||r.g>10||!Number.isFinite(r.v)||r.v<=0)return false;const range=f.rng?.(r.t,r.g);return Array.isArray(range)&&r.v>=range[0]-1e-6&&r.v<=range[1]+1e-6}
function oldRune(r){return obj(r)&&r.kind==='old'&&Number.isInteger(r.grade)&&r.grade>=0&&r.grade<9}
function installed(e){return e?.instance?.rune??null}
function socket(uid,kind,key){const s=state(),e=find(s,uid);if(!valid(s)||!e)return say('ไม่พบแฟชั่น');if(installed(e)!==null)return say('ช่องรูนเต็มแล้ว');if(busy(owner(e,s)))return say('ฮีโร่กำลังทำงานหรือต่อสู้อยู่');if(!G.R22ON)return say('ระบบรูนยังไม่พร้อม');
 if(kind==='new'){const L=s.r22;if(!Array.isArray(L))return say('ไม่มีรูน');const hits=L.filter(r=>obj(r)&&r.i===key);if(hits.length!==1||!statRune(hits[0]))return say('ไม่พบรูนที่ใช้ได้');const i=L.indexOf(hits[0]);const r=L[i];e.instance.rune={kind:'new',data:{...r}};L.splice(i,1)}
 else if(kind==='old'){if(!Number.isInteger(key)||key<0||key>=9||!G.RUNE)return say('รูนไม่ถูกต้อง');const L=G.RUNE.runes();if(!Number.isSafeInteger(L[key])||L[key]<=0)return say('ไม่มีหินรูนระดับนี้');e.instance.rune={kind:'old',grade:key};L[key]--}
 else return say('รูนชนิดนี้ไม่รองรับ');return saveChange('ใส่รูนแล้ว');
}
function unsocket(uid){const s=state(),e=find(s,uid);if(!valid(s)||!e)return say('ไม่พบแฟชั่น');if(busy(owner(e,s)))return say('ฮีโร่กำลังทำงานหรือต่อสู้อยู่');const r=installed(e);if(r==null)return true;
 if(oldRune(r)&&G.RUNE){const L=G.RUNE.runes();if(!Number.isSafeInteger(L[r.grade])||L[r.grade]<0||L[r.grade]===Number.MAX_SAFE_INTEGER)return say('คลังรูนผิดปกติ');L[r.grade]++}
 else if(obj(r)&&r.kind==='new'&&statRune(r.data)){const L=Array.isArray(s.r22)?s.r22:(s.r22=[]);let next=r.data.i;if(!Number.isSafeInteger(next)||next<=0||L.some(x=>x?.i===next)){next=Math.max(Number.isSafeInteger(s.r22i)?s.r22i:0,...L.map(x=>Number.isSafeInteger(x?.i)?x.i:0))+1;if(!Number.isSafeInteger(next))return say('คลังรูนผิดปกติ');s.r22i=next}L.push({...r.data,i:next})}
 else return say('ข้อมูลรูนผิดปกติ ไม่ลบข้อมูลเดิม');e.instance.rune=null;return saveChange('ถอดรูนคืนคลังแล้ว');
}
function runeTotals(h){const stats={},res={};if(!G.R22ON)return {stats,res};for(const e of Object.values(getEquipped(h))){const r=installed(e);if(oldRune(r)&&G.RUNE){const v=Number(G.RUNE.RBON?.[r.grade]||0)*rf[Math.max(0,Math.min(9,h.r|0))];if(v>0)for(const k of main)stats[k]=(stats[k]||0)+v}
 else if(r?.kind==='new'&&statRune(r.data)){const q=r.data,t=G.R22F.FAM[q.t];for(const k of t.s||[])if(main.includes(k))stats[k]=(stats[k]||0)+q.v;if(t.rs)res[t.rs]=(res[t.rs]||0)+q.v}}
 return {stats,res};}
// Secure DEV seed: only the VPS may issue IDs/receipt. Recovery merges the initial
// grant without overwriting a local assignment or socket after acquisition.
let grantBusy=false;
function canonicalSeed(list){
 const ids=new Set(catalogue().map(it=>it.id));if(ids.size!==440||!Array.isArray(list)||list.length!==ids.size)return null;
 const usedUid=new Set(),usedItem=new Set();for(const x of list){if(!obj(x)||!idText(x.uid)||!ids.has(x.itemId)||usedUid.has(x.uid)||usedItem.has(x.itemId)||!own(x,'by')||!own(x,'rune'))return null;usedUid.add(x.uid);usedItem.add(x.itemId)}return list;
}
function sameSeed(a,b){if(!canonicalSeed(a)||!canonicalSeed(b))return false;const m=new Map(a.map(x=>[x.uid,x.itemId]));return b.every(x=>m.get(x.uid)===x.itemId)}
function mergeReceipt(remote,local=state()){
 if(!devSession(local))return true; // Ordinary accounts never consume this marker.
 if(remote?.fashionDevGrant!==RECEIPT)return local?.fashionDevGrant!==RECEIPT;
 if(remote.uid!==local.uid||!canonicalSeed(remote.fashionCloset))return false;
 if(local.fashionDevGrant===RECEIPT)return sameSeed(local.fashionCloset,remote.fashionCloset);
 if(raw(local).length){if(!sameSeed(local.fashionCloset,remote.fashionCloset))return false;local.fashionDevGrant=RECEIPT;invalidate();return true}
 // On an initial receipt, clone rather than retain mutable response references.
 local.fashionCloset=JSON.parse(JSON.stringify(remote.fashionCloset));local.fashionDevGrant=RECEIPT;invalidate();return true;
}
async function devGrant(){
 const s=state();if(!devSession(s)||grantBusy||ACC.gwClaimLock||!valid(s))return say('ต้องเข้าสู่ระบบบัญชี DEV ก่อน');
 if(unlocked(s)&&canonicalSeed(raw(s)))return say('ได้รับแฟชั่นทดสอบแล้ว');
 const uid=ACC.uid,ses=ACC.ses,lock={wardrobe:1};grantBusy=true;
 const current=()=>s===state()&&devSession(s)&&ACC.uid===uid&&ACC.ses===ses&&scr==='game';
 const readRemote=async()=>{try{const sn=await NET.db.doc('data/users/'+uid+'/save').get();const x=sn.exists?sn.data():null;if(!current()||!x||x.ses!==ses||typeof x.d!=='string'||!Number.isSafeInteger(Number(x.t)))return null;const d=JSON.parse(x.d);if(d.uid!==uid||d.fashionDevGrant!==RECEIPT||!canonicalSeed(d.fashionCloset))return null;return{d,t:Number(x.t)}}catch(_){return null}};
 const apply=(d,t)=>{if(!current()||!Number.isSafeInteger(t)||t<Number(s.ct||0)||!mergeReceipt(d,s))return false;s.ct=t;ACC._bt=t;ACC.lastW=Math.max(ACC.lastW||0,t);ACC.dirty=1;return true};
 let ok=false,locked=false,attempted=false;
 try{
  const until=Date.now()+12000;while(ACC.busy&&Date.now()<until){await new Promise(r=>setTimeout(r,100));if(!current())return false}if(!current()||ACC.busy||ACC.gwClaimLock)return say('ระบบกำลังบันทึกข้อมูล กรุณาลองใหม่');
  const ack=await ACC.flush?.();if(!ack||!current()||ACC.busy||ACC.gwClaimLock)return say('ยังไม่สามารถยืนยันเซฟล่าสุดได้');
  const base=Number(s.ct);if(!Number.isSafeInteger(base)||base<=0||typeof ses!=='string'||!ses)return say('เซฟยังไม่พร้อม');
  ACC.gwClaimLock=lock;locked=true;
  // app_uid is the migrated Firebase-compatible UID, not necessarily the raw JWT subject.
  // NET/ACC are bound to mapped app_uid; the authenticated server independently maps the JWT.
  const auth=await G.SB?.auth?.getSession?.();const session=auth?.data?.session;if(!current()||typeof session?.user?.id!=='string'||!session.user.id||!session?.access_token)return say('ไม่สามารถยืนยันผู้พัฒนาได้');
  const api=String(G.GW_API_URL||G.SB_CFG?.url||'https://api.survivalsummoner.com').replace(/\/$/,'');if(new URL(api).origin!=='https://api.survivalsummoner.com')return say('ปลายทางเซิร์ฟเวอร์ไม่ถูกต้อง');
  attempted=true;
  let data;try{const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),15000);try{const r=await fetch(api+'/gw/fashion/dev-grant',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},body:JSON.stringify({saveTs:base,sessionId:ses}),signal:ctl.signal});data=await r.json()}finally{clearTimeout(timer)}}catch(_){}
  if(!current())return false;
  if(data?.ok&&data.receipt===RECEIPT&&!data.alreadyGranted&&canonicalSeed(data.items)&&data.items.every(x=>x.by===null&&x.rune===null))ok=apply({uid,fashionDevGrant:RECEIPT,fashionCloset:data.items},Number(data.saveTs));
  if(!ok){const remote=await readRemote();if(remote)ok=apply(remote.d,remote.t)}
  if(ok)return say('ได้รับชุดแฟชั่นทดสอบครบ 440 ชิ้นแล้ว')||true;
  return say('ยังยืนยันการรับแฟชั่นไม่ได้ กรุณาตรวจสอบเซฟแล้วลองใหม่');
 }catch(_){if(attempted&&current()){const remote=await readRemote();if(remote)ok=apply(remote.d,remote.t)}if(ok)return true;return say('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ')}
 finally{if(locked&&ACC.gwClaimLock===lock)ACC.gwClaimLock=false;grantBusy=false;if(current()){if(ok){try{save(true);ACC.soon?.()}catch(_){}closet()}else if(attempted){try{await accStaleFix()}catch(_){}if(unlocked(s))closet()}}}
}
// One UI state per current save. Preview is never an owned instance, never grants.
let sort='all',filter='all',page=0,query='',origin=null,uiSave=null;
function resetUI(){const s=state();if(s!==uiSave){uiSave=s;sort='all';filter='all';page=0;query='';origin=null}}
const iconNames={head:'arm',body:'arm',back:'set',effect:'aura',weapon:'wpn'};
function fallback(slot){return `<img src="ux-29211/assets/${iconNames[slot]||'set'}.svg" alt="" width="44" height="44">`}
function safeIcon(v){return typeof v==='string'&&/^assets\/fashion\/[A-Za-z0-9_./-]+\.(?:webp|png)$/i.test(v)&&!v.includes('..')}
function pict(item){return safeIcon(item?.icon)?`<img class="sf-piece-img" src="${esc(item.icon)}" loading="lazy" decoding="async" alt="">`:fallback(item?.slot)}
function runeText(r){if(r==null)return 'ยังไม่มีรูน';if(oldRune(r))return 'หินรูน '+(G.RUNE?.RG?.[r.grade]||r.grade);if(r.kind==='new'&&statRune(r.data))return `${G.R22F.FAM[r.data.t].n} · ${Number(r.data.v)}%`;return 'รูน (ข้อมูลยังไม่รองรับ)'}
function setLabel(item){return item.setName||item.setId||''}
function sx(){const s=document.getElementById('sheet');return s&&!s.hidden&&s.querySelector('.sf-shell')}
function clickAction(k){try{sfx(k==='close'?'close':'click')}catch(_){}}
function action(k,text,extra='',cls=''){return `<button type="button" class="sf-btn ${cls}" data-sf-action="${k}" ${extra}>${esc(text)}</button>`}
function opt(a,k){return `data-${a}="${esc(k)}"`}
function shell(title,sub,body,back=''){return `<div class="sf-shell"><header class="sf-top"><div><small>ห้องแต่งกาย</small><h2>${esc(title)}</h2><p>${esc(sub)}</p></div>${action(back||'close',back?'ย้อนกลับ':'ปิด','','sf-secondary')}</header>${body}</div>`}
function show(html){openSheet(html);const root=sx();if(root){root.closest('.card')?.classList.add('sf-sheet');const captured=state();root.addEventListener('click',e=>{if(captured!==state()){closeSheet();return}onClick(e)});root.addEventListener('input',e=>{if(captured===state())onInput(e)})}}
function pieceCard(e,s){const h=owner(e,s);return `<button type="button" class="sf-card" data-sf-action="inspect" ${opt('uid',e.instance.uid)}><div class="sf-art">${pict(e.item)}</div><span class="sf-name">${esc(e.item.name||labels[e.item.slot])}</span><span class="sf-muted">${esc(setLabel(e.item))} · ${labels[e.item.slot]}</span><span class="sf-chip ${h?'sf-equipped':''}">${h?'สวมอยู่ · '+esc(h.n):'พร้อมสวม'} </span><span class="sf-muted">ช่องรูน ${installed(e)==null?'0':'1'}/1</span></button>`}
function listItems(s){const q=query.trim().toLowerCase();return entries(s).filter(e=>(filter==='all'||e.item.slot===filter)&&(sort==='all'||(sort==='used'?!!owner(e,s):!owner(e,s)))&&(!q||[e.item.name,e.item.setId,e.item.setName,labels[e.item.slot]].some(v=>String(v||'').toLowerCase().includes(q))))}
function closet(){resetUI();if(!valid(state()))return say('เปิดตู้แฟชั่นได้หลังเข้าเกม');origin=null;show(shell('ตู้แฟชั่น','แฟชั่นที่ได้รับจะเก็บไว้ที่นี่',`<section class="sf-hero-banner"><div><small>ตู้ส่วนตัว</small><h3>คอลเลกชันของฉัน</h3><p>เลือกชิ้นส่วนผสมกันได้ · ฮีโร่เสียชีวิตแฟชั่นกลับตู้พร้อมรูน</p></div><div class="sf-emblem"><img alt="" src="ux-29211/assets/set.svg"></div></section>${devSession()&&!unlocked(state())?`<div class="sf-dev"><strong>ทดสอบสำหรับผู้พัฒนาเท่านั้น</strong><p>รับคอลเลกชัน 20 เซ็ต (440 ชิ้น) ไปยังตู้ของบัญชี DEV ครั้งเดียว โดยเซิร์ฟเวอร์ตรวจสิทธิ์และบันทึกให้</p>${action('dev-grant',grantBusy?'กำลังตรวจสอบ…':'รับแฟชั่นทดสอบ',grantBusy?'disabled':'')}</div>`:''}<div class="sf-count"><span>ครอบครอง <b>${entries(state()).length}</b> ชิ้น</span><span>สวมอยู่ <b>${entries(state()).filter(e=>owner(e,state())).length}</b> ชิ้น</span></div><div class="sf-filters" aria-label="หมวดแฟชั่น">${[['all','ทั้งหมด'],...slots.map(k=>[k,labels[k]])].map(([k,n])=>action('filter',n,opt('filter',k)+` aria-pressed="${filter===k}"`,filter===k?'sf-on':'sf-secondary')).join('')}</div><label class="sf-search">ค้นหาชื่อ / เซ็ต<input type="search" class="sf-q" autocomplete="off" maxlength="80" placeholder="ค้นหาแฟชั่น" value="${esc(query)}"></label><div class="sf-filters sf-state-filters">${[['all','ทั้งหมด'],['free','ว่าง'],['used','สวมอยู่']].map(([k,n])=>action('sort',n,opt('sort',k)+` aria-pressed="${sort===k}"`,sort===k?'sf-on':'sf-secondary')).join('')}</div><div id="sf-items">${grid()}</div>`));}
function grid(){const L=listItems(state());const max=Math.max(0,Math.ceil(L.length/30)-1);page=Math.min(page,max);if(!L.length)return `<div class="sf-empty"><img src="ux-29211/assets/vault.svg" alt=""><b>${entries(state()).length?'ไม่พบแฟชั่นในหมวดนี้':'ยังไม่มีแฟชั่นในตู้'}</b><p>${entries(state()).length?'ลองเปลี่ยนหมวดหรือคำค้นหา':'เมื่อได้รับแฟชั่น จะปรากฏที่นี่โดยอัตโนมัติ · ยังไม่เปิดช่องทางรับแฟชั่น'}</p></div>`;return `<div class="sf-grid">${L.slice(page*30,(page+1)*30).map(e=>pieceCard(e,state())).join('')}</div>${max?`<div class="sf-pages">${action('prev','ก่อนหน้า',page<=0?'disabled':'','sf-secondary')}<span>${page+1}/${max+1}</span>${action('next','ถัดไป',page>=max?'disabled':'','sf-secondary')}</div>`:''}`}
function updateGrid(){const root=sx();if(!root)return;root.querySelector('#sf-items').innerHTML=grid();for(const b of root.querySelectorAll('[data-filter],[data-sort]')){const on=b.dataset.filter===filter||b.dataset.sort===sort;b.classList.toggle('sf-on',on);b.classList.toggle('sf-secondary',!on);b.setAttribute('aria-pressed',String(on))}}
function goBack(){if(origin?.hero!=null){const h=hero(state(),origin.hero);closeSheet();if(h){dId=h.id;dmUI();G.h8tab(5)}origin=null}else closet()}
function inspect(uid){const s=state(),e=find(s,uid);if(!e)return say('ไม่พบแฟชั่น');const h=owner(e,s);const inactive=h&&e.item.slot==='weapon'&&!compatible(e.item,h,s);const effectText=!G.R22ON?'ระบบรูนยังไม่พร้อม':'โบนัสใช้เมื่อสวมใส่แฟชั่นที่ใช้งานได้';show(shell(e.item.name||labels[e.item.slot],setLabel(e.item),`<div class="sf-detail-art">${pict(e.item)}</div><div class="sf-info"><span class="sf-chip">${labels[e.item.slot]}</span><p>${h?'สวมอยู่กับ '+esc(h.n):'แฟชั่นพร้อมสวม'}${inactive?' · ไม่ตรงกับอาวุธที่ถือ (ยังไม่ทำงาน)':''}</p><p class="sf-muted">สกินแฟชั่นไม่เปลี่ยนชนิดหรือค่าสถานะพื้นฐานของอุปกรณ์</p></div><div class="sf-dual">${h?action('unassign','ถอดคืนตู้',opt('uid',uid)):action('pick-hero','เลือกฮีโร่',opt('uid',uid))}</div><section class="sf-rune"><strong>ช่องรูน ${installed(e)==null?'0':'1'}/1</strong><p>${esc(runeText(installed(e)))}</p><small class="sf-muted">${esc(effectText)}</small>${installed(e)==null?action('pick-rune','+ ใส่รูน',opt('uid',uid)):action('unsocket','ถอดรูนคืนคลัง',opt('uid',uid),'sf-secondary')}</section>`,'back'))}
function heroPick(uid){const s=state(),e=find(s,uid);if(!e)return say('ไม่พบแฟชั่น');const hs=liveHeroes(s);show(shell('เลือกฮีโร่',e.item.name||labels[e.item.slot],hs.length?`<div class="sf-list">${hs.map(h=>{const no=busy(h)||!compatible(e.item,h,s);const now=getAssigned(h,s)[e.item.slot];return `<button type="button" class="sf-select" data-sf-action="assign" ${opt('uid',uid)} ${opt('hid',h.id)} ${no?'disabled':''}><strong>${esc(h.n)} · Lv.${esc(h.lv||1)}</strong><small>${no?(busy(h)?'กำลังทำงานหรือต่อสู้':'อาวุธไม่ตรง'):now?'แทนชิ้นเดิม · ชิ้นเดิมคืนตู้':'ช่องว่าง'}</small></button>`}).join('')}</div>`:`<div class="sf-empty"><b>ไม่มีฮีโร่ที่ยังมีชีวิต</b></div>`,'inspect-back'));setCurrent(uid)}
function slotPick(hid,slot){const s=state(),h=hero(s,hid);if(!h||!slots.includes(slot))return say('ไม่พบฮีโร่');origin={hero:hid};const L=entries(s).filter(e=>e.item.slot===slot&&(!owner(e,s)||owner(e,s)===h)&&compatible(e.item,h,s));show(shell('เลือก'+labels[slot],h.n||'ฮีโร่',L.length?`<div class="sf-grid">${L.map(e=>`<button type="button" class="sf-card" data-sf-action="assign" ${opt('uid',e.instance.uid)} ${opt('hid',hid)}><div class="sf-art">${pict(e.item)}</div><span class="sf-name">${esc(e.item.name)}</span><small class="sf-muted">${esc(setLabel(e.item))}</small></button>`).join('')}</div>`:`<div class="sf-empty"><img src="ux-29211/assets/vault.svg" alt=""><b>ไม่มีแฟชั่นที่พร้อมสวม</b><p>แฟชั่นที่อยู่บนฮีโร่คนอื่นต้องถอดคืนตู้ก่อน</p></div>`,'back'))}
function runePick(uid){const e=find(state(),uid);if(!e)return say('ไม่พบแฟชั่น');const s=state(),L=(s.r22||[]).filter(statRune).sort((a,b)=>b.g-a.g||b.v-a.v),O=Array.isArray(s.runes)?s.runes:[];const list=L.slice(0,120).map(r=>`<button type="button" class="sf-select" data-sf-action="socket" ${opt('uid',uid)} data-kind="new" ${opt('rid',r.i)}><strong>${esc(G.R22F.FAM[r.t].n)} · ${['F','E','D','C','B','A','S','SS','SSS','SSS+','EX'][r.g]}</strong><small>${esc(G.R22F.valTx(r))}</small></button>`).join('')+O.map((n,g)=>n>0&&g<9?`<button type="button" class="sf-select" data-sf-action="socket" ${opt('uid',uid)} data-kind="old" ${opt('rid',g)}><strong>หินรูน ${esc(G.RUNE?.RG?.[g])} · มี ${n}</strong><small>เพิ่มทุกค่าสถานะตามกฎของรูนเดิม</small></button>`:'').join('');show(shell('เลือกหินรูน',`${e.item.name} · 1 ช่อง`,list?`<div class="sf-list">${list}</div>`:`<div class="sf-empty"><b>ยังไม่มีรูนที่สามารถใส่ได้</b><p>รองรับรูนค่าสถานะ รูนต้านสถานะ และหินรูนเดิม</p></div>`,'inspect-back'));setCurrent(uid)}
function setCurrent(uid){const r=sx();if(r)r.dataset.current=uid}
function currentNumber(id){for(const h of liveHeroes(state()))if(String(h.id)===String(id))return h.id;return null}
function onInput(e){if(e.target.matches('.sf-q')){query=e.target.value;page=0;updateGrid()}}
function onClick(ev){const b=ev.target.closest('[data-sf-action]');if(!b||b.disabled)return;const k=b.dataset.sfAction,uid=b.dataset.uid;clickAction(k);switch(k){
 case 'dev-grant':if(devSession()&&!grantBusy){b.disabled=true;b.textContent='กำลังตรวจสอบ…';const n=devGrant();Promise.resolve(n).then(()=>{if(b.isConnected){b.disabled=false;b.textContent='รับแฟชั่นทดสอบ'}})}break;case 'close':closeSheet();break;case 'back':goBack();break;case 'inspect-back':inspect(sx()?.dataset.current);break;case 'filter':filter=b.dataset.filter;page=0;updateGrid();break;case 'sort':sort=b.dataset.sort;page=0;updateGrid();break;case 'prev':page--;updateGrid();break;case 'next':page++;updateGrid();break;case 'inspect':inspect(uid);break;case 'pick-rune':runePick(uid);break;case 'pick-hero':heroPick(uid);break;case 'assign':if(assign(uid,currentNumber(b.dataset.hid))){if(origin?.hero!=null)goBack();else inspect(uid)}break;case 'unassign':if(unassign(uid))inspect(uid);break;case 'socket':{const rid=Number(b.dataset.rid);if(socket(uid,b.dataset.kind,rid))inspect(uid);break}case 'unsocket':if(unsocket(uid))inspect(uid);break;}}
function heroTab(h){const a=getAssigned(h),s=state();return `<section class="sf-hero-tab" data-h8="5"><div class="sf-hero-banner"><div><small>ชุดประจำฮีโร่</small><h3>แฟชั่นของ ${esc(h.n)}</h3><p>เลือกได้ 5 ชิ้นส่วน · 1 ช่องรูนต่อชิ้น</p></div><img src="ux-29211/assets/set.svg" alt=""></div><div class="sf-wear-grid">${slots.map(k=>{const e=a[k],inactive=e&&k==='weapon'&&!compatible(e.item,h,s);return `<button type="button" class="sf-wear ${e?'sf-filled':''}" data-sf-action="${e?'hero-inspect':'hero-pick'}" ${opt('hid',h.id)} ${opt('slot',k)} ${e?opt('uid',e.instance.uid):''}><div class="sf-art">${e?pict(e.item):'<span class="sf-plus" aria-hidden="true">+</span>'}</div><strong>${labels[k]}</strong><small>${e?esc(e.item.name):'ยังไม่ได้สวม'}</small>${e?`<span class="sf-chip">${inactive?'อาวุธไม่ตรง · ไม่ทำงาน':'รูน '+(installed(e)==null?'0':'1')+'/1'}</span>`:''}</button>`}).join('')}</div><p class="sf-muted sf-advice">เมื่อเสียชีวิตหรือฮีโร่ออกจากบัญชี แฟชั่นจะกลับตู้โดยไม่สูญเสียรูน</p>${action('hero-closet','เปิดตู้แฟชั่น','','sf-secondary')}</section>`}
function mountHero(){try{const d=document.getElementById('dm'),card=d?.querySelector(':scope > .card'),bar=card?.querySelector('.h8bar'),h=hero(state(),dId);if(!bar||!h||d.hidden)return;bar.classList.add('sf-six');for(const x of bar.querySelectorAll('button'))x.setAttribute('aria-pressed',String(x.classList.contains('on')));const b=bar.querySelector('button:nth-child(6)');if(b){b.classList.add('sf-tab');if(!b.querySelector('img')){b.textContent='แฟชั่น';const i=document.createElement('img');i.src='ux-29211/assets/set.svg';i.alt='';b.prepend(i)}}card.querySelector('.sf-hero-tab')?.remove();card.insertAdjacentHTML('beforeend',heroTab(h));const panel=card.querySelector('.sf-hero-tab');panel.classList.toggle('h8x',!b?.classList.contains('on'));panel.addEventListener('click',ev=>{if(!liveHeroes(state()).includes(h))return;const x=ev.target.closest('[data-sf-action]');if(!x)return;const hid=currentNumber(x.dataset.hid);clickAction(x.dataset.sfAction);if(x.dataset.sfAction==='hero-pick')slotPick(hid,x.dataset.slot);else if(x.dataset.sfAction==='hero-inspect'){origin={hero:hid};inspect(x.dataset.uid)}else if(x.dataset.sfAction==='hero-closet')closet()});}catch(e){console.warn('Wardrobe hero tab',e)}}
const nativeDm=dmUI;dmUI=function(){const r=nativeDm.apply(this,arguments);mountHero();return r};G.dmUI=dmUI;
const nativeH8=G.h8tab;G.h8tab=function(i){const r=nativeH8.apply(this,arguments);const bar=document.querySelector('#dm .h8bar');if(bar)for(const b of bar.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.classList.contains('on')));return r};
// Only read-only interface + ownership mutations requiring actual preexisting instance. No acquisition route.
G.SSFashion=Object.freeze({getEquipped,releaseHero,reconcile,open:closet,assign,unassign,socket,unsocket,runeTotals,definition,mergeReceipt,compatible:(item,h)=>compatible(item,h,state())});
})(window);
