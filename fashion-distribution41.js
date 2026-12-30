/* Server-owned fashion delivery. Ordinary save contents never establish ownership. */
(function(G){'use strict';
const $=id=>document.getElementById(id),empty=Object.freeze([]),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let cache=null,loading=null,attempt=null,mutating=false,merged=null,revision=0;
const RETRY_MIN=2000,RETRY_MAX=60000;let repaintPending=false;
const grades42=['Normal','Rare','Super Rare','Limited'],gradeKey42={Normal:'normal',Rare:'rare','Super Rare':'superrare',Limited:'limited'};
const colors42={normal:['#62586b','#b9aebd','#eee2d6'],rare:['#173d78','#5ca8ed','#d8edff'],superrare:['#56257a','#ad79e6','#f0d6ff'],limited:['#604719','#e3af47','#fff0b5']};
const ticketTypes=Object.freeze(['set','weapon'].flatMap(kind=>grades42.map(grade=>Object.freeze({key:kind+'-'+gradeKey42[grade],kind,grade,name:'ตั๋วแลก'+(kind==='set'?'ชุดแฟชั่น':'สกินอาวุธ')+' '+grade,en:(kind==='set'?'Fashion Set Ticket':'Weapon Skin Ticket')+' · '+grade}))));
const tmap=new Map(ticketTypes.map(x=>[x.key,x]));
function ticketIcon(key){const x=tmap.get(key);if(!x)return '';const [a,b,c]=colors42[gradeKey42[x.grade]],weapon=x.kind==='weapon',star=x.grade==='Limited'?'<path fill="#ffe99e" d="M36 7h2v3h3v2h-3v3h-2v-3h-3v-2h3z"/>':'';
 const glyph=weapon?'<path fill="'+c+'" d="M21 5h4v4h-2v4h-2v3h-3v3l-2 2-3-3 2-2h3v-3h2V9h1zM11 18l4 4-2 2-4-4z"/><path fill="'+b+'" d="M23 5h3v3h-1v3h-2z"/>':'<path fill="'+c+'" d="M10 9l6-4 4 4 4-4 6 4-3 6-3-2v10H16V13l-3 2z"/><path fill="'+a+'" d="M17 6l3 5 3-5-3 2zM17 21h6v1h-6z"/>';
 return '<svg class="ss-ticket42-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 30" role="img" aria-label="'+esc(x.name)+'" shape-rendering="crispEdges"><path d="M4 1h40v3h3v8h-3v6h3v8h-3v3H4v-3H1v-8h3v-6H1V4h3z" fill="#100d18"/><path d="M5 3h38v3h2v5h-3v8h3v5h-2v3H5v-3H3v-5h3v-8H3V6h2z" fill="'+b+'"/><path d="M7 5h34v3h2v2h-3v10h3v2h-2v3H7v-3H5v-2h3V10H5V8h2z" fill="'+a+'"/><path d="M8 7h22v1H8zm0 16h22v1H8zm24-16h1v3h-1zm0 5h1v3h-1zm0 5h1v3h-1zm0 5h1v2h-1z" fill="'+b+'"/>'+glyph+'<path d="M35 18h5v2h-5zm0 4h3v1h-3z" fill="'+c+'"/>'+star+'</svg>'
}
function ticketView(list){return Object.entries(list||{}).filter(([k,v])=>tmap.has(k)&&v>0).map(([k,v])=>'<div class="row ss-ticket42-line">'+ticketIcon(k)+'<span>'+esc(tmap.get(k).name)+'</span><b>×'+v+'</b></div>').join('')}
const ticketTotal=v=>Object.values(v||{}).reduce((a,b)=>a+Number(b||0),0);
function rewardText(r){const n=ticketTotal(r.ticketsGranted);const a=[];if(r.count)a.push('แฟชั่น '+r.count+' ชิ้น');if(n)a.push('ตั๋ว '+n+' ใบ');return a.join(' · ')||'มีรายการเหล่านี้แล้ว'}

const state=()=>typeof S!=='undefined'?S:null;
function ctx(){try{const s=state();if(!s||!G.ACC?.full||ACC.blocked||ACC.bindBlocked||ACC.resetReadFail||G.__AUTHSW||G.__SES_KICKED||NET.uid!==ACC.uid||s.uid!==ACC.uid||!Number.isSafeInteger(ACC.ep)||Number(s.rep||0)!==ACC.ep||typeof ACC.ses!=='string'||!ACC.ses)return null;return {s,uid:ACC.uid,epoch:ACC.ep,sessionId:ACC.ses}}catch(_){return null}}
// The authoritative wardrobe ledger is independent of the JS save object's lifetime.
// Keep strong save-object identity for mutations, but ordinary ledger reads can safely
// survive a same-account/session/epoch save replacement. Never reuse across scopes.
const sameScope=(a,b)=>!!a&&!!b&&a.uid===b.uid&&a.epoch===b.epoch&&a.sessionId===b.sessionId;
const scope=x=>({uid:x.uid,epoch:x.epoch,sessionId:x.sessionId});
const same=(a,b)=>sameScope(a,b)&&a.s===b.s;
const key=x=>({account:x.uid,epoch:x.epoch,sessionId:x.sessionId});
const ready=s=>!!cache&&s===state()&&sameScope(cache.x,ctx());
const pending=()=>{const x=ctx();return !!x&&!ready(x.s)};
const status=s=>ready(s)?'ready':s===state()&&ctx()?(loading&&sameScope(loading.x,ctx())?'loading':'pending'):'unavailable';
const catalog=()=>G.SSFashionCatalog?.items||[];
const definitions=()=>new Map(catalog().map(x=>[x.id,x]));
function checked(v){const cat=definitions(),u=new Set(),i=new Set();if(!Array.isArray(v)||v.length>1281)return false;for(const a of v){if(!a||!/^f41:[a-f0-9]{64}$/.test(a.uid)||!cat.has(a.itemId)||u.has(a.uid)||i.has(a.itemId)||!Object.hasOwn(a,'by')||!Object.hasOwn(a,'rune'))return false;u.add(a.uid);i.add(a.itemId)}return true}
function accept(x,r,read=false){if(!(read?sameScope(x,ctx()):same(x,ctx()))||r?.ok!==true||r.epoch!==x.epoch||!checked(r.items))return false;const tickets=r.tickets;if(!tickets||typeof tickets!=='object'||Array.isArray(tickets)||Object.entries(tickets).some(([k,v])=>!tmap.has(k)||!Number.isSafeInteger(v)||v<0||v>1000000))return false;cache={x:scope(x),items:r.items,tickets};merged=null;attempt=null;return true}
function combined(s,seed){let L=ready(s)?cache.items:empty;if(!seed.length)return L;if(!L.length)return seed;if(merged&&merged.seed===seed&&merged.len===seed.length&&merged.L===L)return merged.list;let seen=new Set(seed.map(x=>x.itemId));const list=[...seed,...L.filter(x=>!seen.has(x.itemId))];merged={seed,len:seed.length,L,list};return list}
async function rpc(action,p){p={account:ctx()?.uid,...p};const auth=await G.SB?.auth?.getSession?.(),token=auth?.data?.session?.access_token;if(!token)throw Error('fashion_unauthenticated');const base=String(G.SB_CFG?.url||G.GW_API_URL||'https://api.survivalsummoner.com').replace(/\/$/,'');if(new URL(base).origin!=='https://api.survivalsummoner.com')throw Error('fashion_endpoint');const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),12000);try{const r=await fetch(base+'/rest/v1/rpc/ss_fashion41',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action,payload:p}),signal:ctl.signal});const d=await r.json();if(!r.ok||d?.ok!==true){const e=Error(d?.message||'fashion_request_failed');e.definitive=r.status>=400&&r.status<500;throw e}return d}finally{clearTimeout(tm)}}
function msg(e){const s=String(e?.message||e);return /no_ticket/.test(s)?'ตั๋วสำหรับประเภทและเกรดนี้ไม่เพียงพอ':/already_owned/.test(s)?'มีแฟชั่นรายการนี้ครบแล้ว ไม่หักตั๋ว':/expired/.test(s)?'แฟชั่นหมดอายุหรือถูกยกเลิก':/not_found/.test(s)?'ไม่พบรางวัลหรือไม่มีสิทธิ์รับ':/stale|epoch|session|unauthenticated/.test(s)?'ข้อมูลบัญชีเปลี่ยน กรุณารีเฟรชแล้วลองใหม่':/incompatible/.test(s)?'แฟชั่นไม่ตรงกับฮีโร่หรืออาวุธ':/busy/.test(s)?'ฮีโร่กำลังทำงานหรือต่อสู้':/nonce|exists/.test(s)?'โค้ดหรือรายการนี้มีอยู่แล้ว':/legacy/.test(s)?'ถอดแฟชั่น DEV เดิมก่อน':/rune/.test(s)?'ข้อมูลรูนไม่ถูกต้องหรือช่องเต็ม':'ยังยืนยันรายการไม่ได้ กรุณาลองใหม่'}
function clearOtherScope(x){
 if(cache&&!sameScope(cache.x,x)){cache=null;merged=null;repaintPending=false}
 if(attempt&&!sameScope(attempt.x,x))attempt=null;
 if(loading&&!sameScope(loading.x,x))loading=null;
}
let catLoad=null;
const catalogReady=()=>Array.isArray(G.SSFashionCatalog?.items)&&G.SSFashionCatalog.items.length>0&&Array.isArray(G.SSFashionCatalog.sets)&&G.SSFashionCatalog.sets.length>0;
function ensureCatalog(){
 if(catalogReady())return Promise.resolve(true);
 if(catLoad)return catLoad;
 // The static script precedes this module; if the initial load failed, retry
 // the same versioned first-party resource. Never fetch arbitrary catalogue URLs.
 const original=[...document.scripts].find(el=>{try{const u=new URL(el.src,location.href);return u.origin===location.origin&&u.pathname.split('/').pop()==='fashion-catalog.js'}catch(_){return false}});
 if(!original)return Promise.resolve(false);
 catLoad=new Promise(resolve=>{
  const el=document.createElement('script');let done=false;
  const finish=()=>{if(done)return;done=true;clearTimeout(tm);el.onload=el.onerror=null;el.remove();resolve(catalogReady())};
  const tm=setTimeout(finish,12000);el.onload=el.onerror=finish;el.src=original.src;document.head.append(el);
 }).finally(()=>{catLoad=null});
 return catLoad;
}
function repaint(){
 if(!repaintPending||scr!=='game'||!ready(state())||document.hidden)return;
 repaintPending=false;
 // Hydration is read-only: do not call the native global refresh/save chain.
 // Update fashion-specific open UI and resource header. Dynamic renderers and
 // stat accessors consume the validated ledger on their next normal draw.
 try{G.SSFashion?.onHydrated?.()}catch(_){}
 try{G.SSShop?.onFashionHydrated?.()}catch(_){}
 try{hdr()}catch(_){}
}
async function sync(force=false){
 const x=ctx();if(!x||mutating)return false;
 clearOtherScope(x);
 if(!force&&ready(x.s))return true;
 if(loading&&sameScope(loading.x,x))return loading.promise;
 if(!force&&sameScope(attempt?.x,x)&&Date.now()<attempt.next)return false;
 const wait=sameScope(attempt?.x,x)?Math.min(RETRY_MAX,attempt.wait*2):RETRY_MIN;
 const t={x:scope(x),rev:revision};loading=t;
 t.promise=(async()=>{let ok=false;try{
  // Missing/unexecuted catalogue must not masquerade as an empty wardrobe.
  if(!await ensureCatalog()||t.rev!==revision||mutating||loading!==t||!sameScope(x,ctx()))return false;
  const r=await rpc('wardrobe',key(x));
  ok=t.rev===revision&&!mutating&&loading===t&&accept(x,r,true);
  if(ok){repaintPending=true;repaint()}return ok
 }catch(_){return false}finally{
  if(loading===t){loading=null;
   if(!ok&&t.rev===revision&&sameScope(x,ctx()))attempt={x:scope(x),wait,next:Date.now()+wait};
  }
 }})();return t.promise
}
function ensure(){
 const x=ctx();if(!x||scr!=='game'||document.hidden||mutating)return;
 clearOtherScope(x);
 if(ready(x.s)){repaint();return}
 if(!loading)sync().then(ok=>{if(ok)repaint()})
}
function guard(){if(!pending())return true;ensure();try{toast(enMail()?'Fashion data is loading. Please wait a moment and try again.':'กำลังโหลดข้อมูลแฟชั่น กรุณารอสักครู่แล้วลองใหม่')}catch(_){}return false}
// One small read per active account per 45s. No save/blob or wardrobe polling.
let inbox=null,inboxFlight=null,inboxRevision=0;
const activeMail=()=>{const x=ctx();return x&&scr==='game'?x:null};
function currentInbox(){const x=ctx();return x&&inbox&&same(inbox.x,x)?inbox:null}
function unreadCount(){const z=currentInbox();return z?z.ids.size+(z.more?1:0):0}
const enMail=()=>G.I18N?.get?.()==='en'||document.documentElement.lang==='en';
function mailLabel(){const b=$('ssFashionMailButton'),n=unreadCount(),en=enMail();if(b)b.textContent=(en?'Fashion mail':'จดหมายแฟชั่น')+(n?' ('+(n>100?'100+':n)+(en?' unclaimed)':' ยังไม่ได้รับ)'):'')}
function paintMail(){try{mailBadge()}catch(_){}mailLabel()}
function alertMail(z){if(!z.pending.size||G.__SS_REWARD_PLAN||document.hidden||!same(z.x,activeMail()))return;const n=z.pending.size;z.pending.clear();try{sfx('ev')}catch(_){}try{toast(enMail()?'New fashion mail: '+n+' · Open your mailbox to claim':'มีจดหมายแฟชั่นใหม่ '+n+' ฉบับ · เปิดกล่องจดหมายเพื่อรับ')}catch(_){}}
function checkMail(force=false){
 const x=activeMail();if(!x||document.hidden||mutating)return Promise.resolve(false);
 if(!inbox||!same(inbox.x,x)){inbox={x,ids:new Set(),more:false,last:0,known:new Set(),pending:new Set()};inboxRevision++;paintMail()}
 const z=inbox;
 if(inboxFlight&&inboxFlight.z===z)return inboxFlight.promise;
 if(!force&&Date.now()-z.last<45000)return Promise.resolve(true);
 z.last=Date.now();
 const f={z,rev:inboxRevision};inboxFlight=f;
 f.promise=(async()=>{try{
  const r=await rpc('unread',key(x));
  if(f.rev!==inboxRevision||!same(x,ctx())||inbox!==z||r.epoch!==x.epoch||typeof r.more!=='boolean'||!Array.isArray(r.ids)||r.ids.length>100||r.ids.some(i=>typeof i!=='string'||!/^m-[a-f0-9]{32}$/.test(i))||new Set(r.ids).size!==r.ids.length)return false;
  const fresh=r.ids.filter(i=>!z.known.has(i));
  z.ids=new Set(r.ids);z.more=r.more;
  // Retain already announced IDs for the current session, bounded to the visible history.
  for(const i of r.ids)z.known.add(i);while(z.known.size>500)z.known.delete(z.known.values().next().value);
  for(const i of fresh)z.pending.add(i);for(const i of z.pending)if(!z.ids.has(i))z.pending.delete(i);paintMail();alertMail(z);return true;
 }catch(_){return false}finally{if(inboxFlight===f)inboxFlight=null}})();return f.promise;
}
function afterMailClaim(id){const z=currentInbox();if(!z)return;inboxRevision++;if(inboxFlight?.z===z)inboxFlight=null;z.ids.delete(id);z.pending.delete(id);z.known.add(id);z.last=0;paintMail();checkMail(true)}
function mailTick(){ensure();const x=ctx();if(!x){if(inbox){inbox=null;inboxRevision++;inboxFlight=null;paintMail()}return}if(!document.hidden&&scr==='game'){const z=currentInbox();if(z)alertMail(z);checkMail()}}
setInterval(mailTick,5000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)mailTick()});
G.addEventListener('online',()=>{if(attempt)attempt.next=0;ensure();const z=currentInbox();if(z)z.last=0;mailTick()});
function nonce(){return [...crypto.getRandomValues(new Uint8Array(16))].map(n=>n.toString(16).padStart(2,'0')).join('')}
function busy(){try{return !!((typeof B!=='undefined'&&B)||G.DG?.busy?.()||G.__MW_ACTIVE||G.GBF?.on||(G.W3?.J&&G.W3.J.ph!=='done'&&(!G.W3.bg||G.W3.on||G.W3.J.ph==='battle')))}catch(_){return true}}
function overlay(){const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;z-index:2147483645;background:#100a18dd;display:grid;place-items:center;color:#ffe7ad;text-align:center;padding:20px';d.textContent='กำลังยืนยันรายการแฟชั่นกับเซิร์ฟเวอร์…';document.body.append(d);return d}
function recovery(d){d.replaceChildren();const b=document.createElement('button');b.className='btn';b.textContent='ยังยืนยันผลไม่ได้ · รีเฟรชเพื่อโหลดข้อมูลจริง';b.onclick=()=>location.reload();d.append(b)}
async function mutate(action,p){const x=ctx();if(!x||mutating||ACC.gwClaimLock||scr!=='game')return false;if(busy()){toast('รอการต่อสู้จบก่อน');return false}
 let ov,lock,uncertain=false,attempted=false;mutating=true;revision++;
 const current=()=>same(x,ctx())&&scr==='reward-claim';
 try{ov=overlay();scr='reward-claim';G.__clearSvTm?.();const end=Date.now()+10000;while(ACC.busy&&current()&&Date.now()<end)await new Promise(r=>setTimeout(r,80));if(!current()||ACC.busy||ACC.gwClaimLock)return false;
 const ok=await ACC.flush?.();if(!ok||!current()||ACC.busy||ACC.gwClaimLock)return false;
 const bt=Number(x.s.ct);if(!Number.isSafeInteger(bt)||bt<=0)return false;
 lock={fashion41:1};ACC.gwClaimLock=lock;
 const before=JSON.stringify(x.s),payload={...key(x),...p,...(action==='claim'?{}:{saveTs:bt,nonce:nonce()})};
 let r;attempted=true;
 for(let i=0;i<2;i++){try{r=await rpc(action,payload);break}catch(e){if(e.definitive){if(i===0)throw e;uncertain=true;throw e}if(i===1){uncertain=true;throw e}}}
 if(!current()||JSON.stringify(x.s)!==before||!accept(x,r)){uncertain=true;throw Error('fashion_ack_mismatch')}
 if(action==='exchange'&&(Number(r.saveTs)!==bt||!validExchangeReceipt(p,r))){uncertain=true;throw Error('fashion_ack_mismatch')}
 if(action!=='claim'&&action!=='exchange'&&Number(r.saveTs)>bt){
  if(!Number.isSafeInteger(r.saveTs)||!Array.isArray(r.runes)&&r.runes!==null||!Array.isArray(r.r22)&&r.r22!==null){uncertain=true;throw Error('fashion_ack_mismatch')}
  for(const k of ['runes','r22','r22i']){if(r[k]===null)delete x.s[k];else x.s[k]=r[k]}
  x.s.ct=r.saveTs;ACC._bt=r.saveTs;ACC.lastW=Math.max(ACC.lastW||0,r.saveTs);CLD.t=r.saveTs;ACC.dirty=0;
 }
 return r;
 }catch(e){if(uncertain&&attempted&&current())recovery(ov);else toast(msg(e));return false}
 finally{if(!uncertain||!current()){if(ACC.gwClaimLock===lock)ACC.gwClaimLock=false;if(same(x,ctx())&&scr==='reward-claim')scr='game';ov?.remove();mutating=false;try{hdr()}catch(_){}}}
}
async function action(a,uid,hero,kind,k){const p={uid};if(a==='equip')p.hero=hero;if(a==='socket'){p.kind=kind;p.key=k}const r=await mutate(a,p);if(r)try{toast(a==='equip'?'สวมแฟชั่นแล้ว':a==='unequip'?'ถอดแฟชั่นกลับตู้แล้ว':a==='socket'?'ใส่รูนแล้ว':'ถอดรูนคืนคลังแล้ว')}catch(_){}return !!r}
async function claim(id){const r=await mutate('claim',{id});if(r){if(/^m-/.test(id))afterMailClaim(id);toast(r.already?'รับรายการนี้แล้ว':'ได้รับ'+rewardText(r))}return r}
function itemsView(ids){const d=definitions();return ids.map(id=>{const x=d.get(id);return '<div class="row" style="gap:6px"><img width="30" height="30" loading="lazy" src="'+esc(x?.icon||'ux-29211/assets/set.svg')+'"><span>'+esc(x?.name||id)+'</span></div>'}).join('')}
async function mail(){const x=ctx();if(!x)return toast('ต้องเข้าสู่ระบบก่อน');openSheet(shead('จดหมายแฟชั่น')+'<div id="ssf41Mail">กำลังโหลด…</div><button class="btn g" onclick="openMail()">กลับกล่องจดหมาย</button>');const root=$('ssf41Mail');try{const d=await rpc('list',key(x));if(!root?.isConnected||!same(x,ctx()))return;root.innerHTML=d.grants.length?d.grants.map(g=>'<div class="card"><b>'+esc(g.subject)+'</b><p style="white-space:pre-wrap">'+esc(g.body)+'</p><details><summary>แฟชั่น '+g.items.length+' ชิ้น · ตั๋ว '+ticketTotal(g.tickets)+' ใบ</summary>'+itemsView(g.items)+ticketView(g.tickets)+'</details><button class="btn" data-ff-claim="'+esc(g.id)+'" '+(g.claimed?'disabled':'')+'>'+(g.claimed?'รับแล้ว':g.items.length&&ticketTotal(g.tickets)?'รับรางวัล':g.items.length?'รับแฟชั่น':'รับตั๋ว')+'</button></div>').join(''):'ไม่มีจดหมายแฟชั่น';root.onclick=async ev=>{const b=ev.target.closest('[data-ff-claim]');if(!b||b.disabled)return;b.disabled=true;const r=await claim(b.dataset.ffClaim);if(r)mail();else if(b.isConnected)b.disabled=false};}catch(e){if(root?.isConnected)root.textContent=msg(e)}}
async function code(){const i=$('cdI'),m=$('cdM'),b=$('cdB');if(!i||!m||!b||b.disabled)return;const id=String(i.value).trim().toUpperCase().replace(/\s+/g,'');if(!/^FASHION-[A-Z0-9_-]{3,24}$/.test(id)){m.textContent='โค้ดแฟชั่นไม่ถูกต้อง';return}b.disabled=true;try{const r=await claim(id);if(r&&m.isConnected){m.textContent=r.already?'รับโค้ดนี้แล้ว':'ได้รับ'+rewardText(r)+' แล้ว';i.value=''}}finally{if(b.isConnected)b.disabled=false}}
function patchEntry(){const o=openMail;openMail=function(){const r=o.apply(this,arguments);const root=$('mlv');if(root&&ctx()){const b=document.createElement('button');b.className='btn';b.style.cssText='width:100%;margin:0 0 8px';b.id='ssFashionMailButton';b.onclick=mail;root.prepend(b);mailLabel();checkMail()}return r};G.openMail=openMail;const a=redeem;redeem=async function(){const raw=String($('cdI')?.value||'').trim();if(/^FASHION-/i.test(raw)){const x=ctx();if(!x){toast('ต้องเข้าสู่ระบบก่อนรับแฟชั่น');return}try{const old=await NET.db.doc('codes/'+codeId(normCode(raw))).get();if(!same(x,ctx()))return;if(old.exists)return a.apply(this,arguments)}catch(_){}if(!same(x,ctx()))return;return code()}return a.apply(this,arguments)};G.redeem=redeem;
 const r=refresh;refresh=function(){const q=r.apply(this,arguments);ensure();return q};
}
function validExchangeReceipt(p,r){
 const defs=definitions(),set=p.kind==='set',expected=set?catalog().filter(i=>i.setId===p.target&&i.slot!=='weapon'):[defs.get(p.target)];
 if(!expected.length||expected.some(i=>!i)||!['set','weapon'].includes(p.kind)||(!set&&expected[0].slot!=='weapon'))return false;
 const ids=new Set(expected.map(i=>i.id)),type=p.kind+'-'+gradeKey42[expected[0].grade];
 return tmap.has(type)&&r.ticketType===type&&r.spent===1&&Number.isSafeInteger(r.count)&&r.count>0&&Array.isArray(r.received)&&r.received.length===r.count&&new Set(r.received).size===r.count&&r.received.every(i=>ids.has(i)&&r.items.some(x=>x.itemId===i));
}
async function exchange(kind,target){return mutate('exchange',{kind,target})}
function balances(){return ready(state())?{...cache.tickets}:null}
function owns(id){const s=state();if(ready(s)&&cache.items.some(x=>x.itemId===id))return true;try{return NET.dev&&s.uid===NET.uid&&NET.uid===G.GAME_OWNER_UID&&s.fashionDevGrant==='atelier20-v1'&&Array.isArray(s.fashionCloset)&&s.fashionCloset.some(x=>x.itemId===id)}catch(_){return false}}
G.SSFW41=Object.freeze({ticketTypes,ticketIcon,ticketView,ticketTotal,balances,owns,exchange,ready,pending,status,guard,combined,snapshot:()=>ready(state())?cache.items:empty,sync,ensure,action,rpc,ctx,nonce,msg,itemsView,claim,mail,unreadCount});
patchEntry();ensure();mailTick();
})(window);
