/* Shared reward validation, presentation, and atomic account settlement.
 * Uses the current native ADMX grant catalog and existing VPS tx/save rules.
 * No changes to item rates, prices, sources, or fashion entitlement. */
(function(G){'use strict';
const X=G.ADMX,plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o),copy=o=>JSON.parse(JSON.stringify(o));
const stable=o=>Array.isArray(o)?o.map(stable):plain(o)?Object.fromEntries(Object.keys(o).sort().map(k=>[k,stable(o[k])])):o;const same=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
const isQty=n=>Number.isSafeInteger(Number(n))&&Number(n)>0;
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cap=n=>Number.isSafeInteger(n)&&n>0;
const count=o=>Object.keys(o||{}).length;
const fail=m=>{throw Error(m)};
function canonical(raw,kind='mail'){
 if(!plain(raw))fail('invalid-reward');
 const allowed=kind==='code'?Object.keys(RI):MRES;
 const out={};
 for(const k of Object.keys(raw)){
  if(allowed.includes(k)){const n=Number(raw[k]);if(!cap(n)||n>(kind==='code'?1e6:1e7))fail('invalid-count:'+k);out[k]=n}
  else if(k==='pot'){if(!plain(raw.pot))fail('invalid-pot');const p={};for(const [key,v] of Object.entries(raw.pot)){const n=Number(v);if(!Object.prototype.hasOwnProperty.call(POT,key)||!cap(n)||n>(kind==='code'?50:99999))fail('invalid-pot:'+key);p[key]=n}if(count(p))out.pot=p}
  else if(k==='hero'){if(!plain(raw.hero))fail('invalid-hero');const h={};for(const [key,v] of Object.entries(raw.hero)){const n=Number(v);if(!/^\d+$/.test(key)||Number(key)>=R.length||!cap(n)||n>10)fail('invalid-hero:'+key);h[key]=n}if(count(h))out.hero=h}
  else if(k==='x'){
   if(!Array.isArray(raw.x)||raw.x.length>40)fail('invalid-attachment-list');
   const l=raw.x.map(e=>{if(!plain(e)||!isQty(e.n))fail('invalid-item-count');const s=mailAtt({x:[e]}).x;
    if(!Array.isArray(s)||s.length!==1||s[0].k!==e.k||Number(s[0].n)!==Number(e.n)||!X.tx(s).trim())fail('unsupported-item:'+String(e.k||'?'));
    // IDs, grade, and selected options must not silently change during sanitization.
    for(const key of ['key','g','r','star','rc','wt','q','ck','cid','t','lv','m','hj','hs','hw','hg','el','cr','at','ad','ct','rp','fx','tw','slot'])if(e[key]!=null&&e[key]!==''&&String(s[0][key]??'')!==String(e[key]))fail('invalid-item-option:'+key);
    return s[0]});
   if(l.length)out.x=l;
  }else if(k==='hf'&&kind==='mail'){
   if(!Array.isArray(raw.hf)||raw.hf.length>5||!G.HFX?.san)fail('invalid-returned-hero');const h=G.HFX.san(raw.hf);if(h.length!==raw.hf.length)fail('invalid-returned-hero');if(h.length)out.hf=h;
  }else fail('unknown-reward-field:'+k);
 }
 return out;
}
function validate(raw,kind){try{return{ok:true,value:canonical(raw,kind)}}catch(e){return{ok:false,error:String(e.message||e)}}}
const label=e=>{try{return String(X.tx([e])).trim()}catch(_){return''}};
const catalog=()=>G.SSShopInventory?.items||[];
function fallback(k){const fill=({hero:'#72b7d2',w:'#b0c5d9',a:'#b5a6e5',c:'#e3c47e',book:'#b58c5b',rune:'#7eafec',au:'#bb94dc',pot:'#79b5a2',mat:'#a0a9b4'})[k]||'#c8aa71';return 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" shape-rendering="crispEdges"><path fill="#20192b" d="M4 3h16v18H4z"/><path fill="'+fill+'" d="M9 4h6v4h4v12H5V8h4z"/><path fill="#fff4d0" d="M8 9h8v3H8z"/><path fill="#574869" d="M7 17h10v3H7z"/></svg>')};
function art(e){
 const k=e.k,key=String(e.key??''),id=k==='pot'?'pot:'+key:k==='mat'?'mat:'+key:k==='food'?'dish:'+key+'|'+e.q:k==='box'?'box:'+key:k==='junk'?'fish:junk/'+key:k==='bait'?'fish:bait/'+key:k==='fseed'?'farm:seed/'+key:k==='ffeed'?'farm:feed/'+key:k==='fwat'?'farm:water/'+key:k==='ffz'?'farm:fertilizer/'+key:null;
 const c=id?catalog().find(x=>x.id===id):k==='dfood'||k==='inn'?catalog().find(x=>x.key===key&&x.storage===(k==='dfood'?'S.fs':'S.inn')):null;
 if(c?.icon)return c.icon;
 const token=k==='pot'?POT[key]?.[0]:k==='mat'?'🧱':k==='food'?'🍲':k==='hero'?'🦸':k==='w'||k==='gw'||k==='leg'?WT[e.wt]?.[1]||'⚔️':k==='a'?'🛡️':k==='c'?'💍':k==='book'||k==='skb'?'📕':k==='rune'||k==='r22'||k==='srune'?'🔷':k==='au'?'🪬':k==='pet'||k==='fani'?'🐾':k==='res'?RI[key]:'🎁';
 try{if(k==='mat'&&G.PXMAT?.iconURL){const a=G.PXMAT.iconURL(key);if(a)return a}if(k==='food'&&G.PXMAT?.iconURL){const a=G.PXMAT.iconURL(key);if(a)return a}
 if(k==='au'&&G.AU22?.icon){const a=G.AU22.icon(e.t,e.g);if(a)return a}
 if(k==='r22'&&G.R22F?.sIcon){const a=G.R22F.sIcon(e.t,e.g);if(a)return a}
 return G.PX24?.[token]||G.PXI?.url?.(token)||G.PXI?.url?.(String(token).replace(/\uFE0F/g,''))||G.PXI?.url?.('🎁')||fallback(k)}catch(_){return fallback(k)}
}
function rows(a){
 const r=[];for(const k of Object.keys(a||{})){
 if(k==='pot')for(const [key,n] of Object.entries(a.pot))r.push({k,key,n,text:(POT[key]?.[1]||key)+' ×'+fmtN(n)});
 else if(k==='hero')for(const [id,n] of Object.entries(a.hero))r.push({k,r:Number(id),n,text:'ฮีโร่ '+R[id]+' ×'+fmtN(n)});
 else if(k==='hf')for(const e of a.hf)r.push({k:'hero',text:'คืนฮีโร่ '+String(e.h?.n||'')});
 else if(k==='x')for(const e of a.x)r.push({...e,text:e.k==='pot'?(POT[e.key]?.[1]||e.key)+' ×'+fmtN(e.n):label(e)});
 else r.push({k:'res',key:k,text:fmtN(a[k])+' '+(({gems:'เพชร',gold:'เหรียญ',food:'อาหาร',water:'น้ำ'})[k]||k)});
 }return r
}
function render(a){return rows(a).map(e=>{const u=art(e);return '<span class="ss-reward-chip">'+(u?'<img alt="" src="'+E(u)+'" loading="lazy">':'')+'<span>'+E(e.text)+'</span></span>'}).join('')||'<span class="lg">ไม่มีไอเทมแนบ</span>'}
// Every grant executes against a draft. A rejected or partially executed row
// throws, and the caller discards the complete draft without writing any marker.
function quantity(e){
 const n=v=>Number(v||0),a=v=>Array.isArray(v)?v.length:0,k=e.k,key=e.key;
 if(['w','a','c','book','gw','leg','skb','tweq','c63i'].includes(k))return a(S.inv);
 if(k==='hero')return a(S.h);if(k==='pet')return a(S.pets);if(k==='fani')return a(S.farm?.an);
 if(k==='mat')return n(S.mats?.[key]);if(k==='pot')return n(S.pot?.[key]);if(k==='rune')return n(S.runes?.[e.g]);
 if(k==='srune')return n(S.sr?.[key+'|'+e.g]);if(k==='food')return n(S.foods?.[key+'|'+e.q]);
 if(k==='junk')return n(S.junk?.[key]);if(k==='box')return n(S[key]);if(k==='dfood')return n(S.fs?.[key]);if(k==='inn')return n(S.inn?.[key]);
 const farm={fseed:'sd',ffeed:'af',fwat:'wb',ffz:'fz'};if(farm[k])return n(S.farm?.[farm[k]]?.[key]);
 if(k==='bait')return n(S.bait?.[key]);if(k==='r22')return a(S.r22);if(k==='r22d')return n(S.r22d);if(k==='bkfr')return n(S.bkfr);if(k==='c63s')return n(S.c63?.shards);
 if(k==='res'&&['gold','gems','food','water'].includes(key))return n(S[key]);return null
}
function grant(a,kind,id,title){
 const hs=[];let summary='';
 const basic={};for(const k of Object.keys(a))if(!['pot','hero','x','hf'].includes(k))basic[k]=a[k];
 for(const [k,n] of Object.entries(basic)){const old=JSON.stringify(S),v=Number(S[k]);const tx=(G.ADMGF||gain)({[k]:n});if(old===JSON.stringify(S)||(['gold','gems','food','water'].includes(k)&&Number(S[k])!==v+n))fail('resource-grant-failed:'+k);summary+=tx+' ';}
 for(const [k,n] of Object.entries(a.pot||{})){const old=Number(S.pot[k]||0);if(!Number.isSafeInteger(old+n))fail('inventory-overflow');addPot(k,n);if(S.pot[k]!==old+n)fail('pot-grant-failed');summary+=POT[k][1]+' ×'+n+' '}
 for(const [r,n] of Object.entries(a.hero||{}))for(let i=0;i<n;i++){const h=mk(+r);h.bx=true;S.h.push(h);hs.push(h);S.gs.pulls++;log('ได้รับ '+h.n+' จาก'+title)}
 for(const e of a.x||[]){const old=JSON.stringify(S),before=quantity(e),expected=e.k==='tweq'&&e.slot==='set10'?e.n*10:e.n;
  const t=X.grant([e],title,hs);if(!String(t||'').trim())fail('item-grant-failed:'+e.k);
  if(before!==null&&(!Number.isSafeInteger(before+expected)||quantity(e)!==before+expected))fail('item-quantity-mismatch:'+e.k);
  if(e.k==='au'){const o=G.AU22?.D?.()?.own?.[e.t];if(!o||o.g<e.g||o.lv<e.lv)fail('aura-grant-failed')}
  else if(JSON.stringify(S)===old)fail('item-not-granted:'+e.k);summary+=t+' ';
 }
 if(a.hf?.length){const n=hs.length;const t=G.HFX.grant(a.hf,hs);if(hs.length!==n+a.hf.length||!t)fail('returned-hero-grant-failed');summary+=t}
 if(kind==='code'){S.codes=Array.isArray(S.codes)?S.codes:[];if(!S.codes.includes(id))S.codes.push(id)}
 log('รับรางวัลจาก '+E(title)+': '+E(summary.trim()));
 return {summary:summary.trim(),ids:hs.map(h=>h.id)}
}
const pack=o=>{const d=JSON.stringify(o);if(d.length>900000)fail('save-too-large');return d}
const stamp=(v,t,base,d)=>({...v,d:pack(d),t,bt:base,dev:ACC.dev,ses:ACC.ses,name:SSUTF8.clip(String(d.name||''),24),tower:TWM.on?(d.dgf|0):(d.tower|0),heroes:d.h.length,ver:GAME_VER});
let busy=false;
function freezeUI(){const el=document.createElement('div');el.id='ss-reward-lock';el.setAttribute('role','status');el.style.cssText='position:fixed;inset:0;z-index:2147483645;background:#100a18d9;display:grid;place-items:center;padding:24px;color:#ffe7ad;text-align:center';el.textContent='กำลังบันทึกรางวัลเข้าคลัง กรุณารอสักครู่';document.body.append(el);return el}
function recovery(el){el.replaceChildren();const body=document.createElement('div');body.textContent='ยังยืนยันผลการบันทึกไม่ได้ เพื่อป้องกันไอเทมสูญหาย กรุณาโหลดเซฟล่าสุดจากเซิร์ฟเวอร์';const b=document.createElement('button');b.textContent='โหลดเซฟล่าสุด';b.className='btn';b.addEventListener('click',()=>{try{sessionStorage.setItem('ss_fc_'+ACC.uid,'1')}catch(_){}location.reload()});body.append(b);el.append(body)}
const sysMailId=id=>id==='welcome'||/^fix_lg30_29043_[-\w]{1,32}$/.test(id);
function sourcePath(kind,id){if(!['mail','code'].includes(kind)||typeof id!=='string'||!/^[-\w]{1,64}$/.test(id))fail('invalid-reward-id');return kind==='mail'&&sysMailId(id)?null:(kind==='mail'?'mail/':'codes/')+id}
function rewardTime(){const t=typeof G.__SB_NOW==='function'?Number(G.__SB_NOW()):Date.now();return Number.isFinite(t)?t:Date.now()}
async function verifySource(tx,db,kind,id,a,uid,ep){
 const path=sourcePath(kind,id),rs=await tx.get(db.doc('meta/reset')),reset=rs.exists?rs.data():null,epoch=Number(reset?.ep??0);
 if(!Number.isSafeInteger(epoch)||epoch<0||epoch!==ep||reset&&(!Number.isFinite(Number(reset.at||0))||Number(reset.at||0)<0))fail('reward-epoch-changed');
 let raw=null,title='โค้ดรางวัล';
 if(path){const sn=await tx.get(db.doc(path));if(!sn.exists)fail('reward-source-gone');raw=sn.data()}
 if(kind==='code'){if(!plain(raw))fail('reward-source-invalid');if(raw.until){const until=Date.parse(raw.until);if(!Number.isFinite(until)||rewardTime()>until)fail('reward-expired')}}
 else if(path){const m=mailSan(id,raw);if(!m||m.rewardInvalid||!mailMine(m)||m.until&&m.until<=rewardTime()||reset?.guard31!==true&&Number(reset?.at||0)>Number(m.at||0))fail('reward-mail-unavailable');raw=m.att;title=m.ti}
 else{const m=id==='welcome'?WELCOME:lg30FixMail();if(!m||m.id!==id||!m.sys)fail('reward-source-gone');raw=m.att;title=m.ti}
 const checked=canonical(kind==='code'?(raw.r||{}):raw,kind);if(!same(checked,a))fail('reward-source-changed');return title
}
async function readEmptyMail(id){
 if(!ACC.full||ACC.blocked||ACC.resetReadFail||NET.uid!==ACC.uid||S?.uid!==ACC.uid||scr!=='game'||!NET.db?.runTransaction)return{kind:'retry'};
 const state=S,uid=NET.uid,ep=ACC.ep,ses=ACC.ses,db=NET.db,ref=db.doc('data/users/'+uid+'/mail'),valid=()=>S===state&&NET.uid===uid&&ACC.uid===uid&&ACC.ep===ep&&ACC.ses===ses&&!ACC.blocked&&!G.__SES_KICKED;
 try{return await db.runTransaction(async tx=>{const sn=await tx.get(ref),d=sn.exists?sn.data():{},u=Array.isArray(d.c)?d.c:[];if(!valid())fail('session-changed');if(u.includes(id))return{kind:'existing',used:u};await verifySource(tx,db,'mail',id,{},uid,ep);if(!valid())fail('session-changed');const used=[...u,id].slice(-500);tx.set(ref,{...d,c:used,t:Date.now()});return{kind:'read',used}})}catch(e){try{const sn=await ref.get(),u=sn.exists?sn.data()?.c:null;if(valid()&&Array.isArray(u)&&u.includes(id))return{kind:'existing',used:u}}catch(_){}return{kind:'retry',error:String(e.message||e)}}
}
async function claim(kind,id,raw,title){
 if(busy||!G.ACC?.full||ACC.blocked||ACC.bindBlocked||ACC.resetReadFail||ACC.gwClaimLock||G.__SES_KICKED||!NET.db?.runTransaction||scr!=='game'||!S||S.uid!==ACC.uid||NET.uid!==ACC.uid)return{kind:'retry'};
 const a=canonical(raw,kind);sourcePath(kind,id);if(!count(a))return{kind:'empty'};
 // Do not freeze an ongoing field encounter or minigame to claim a reward.
 if((typeof B!=='undefined'&&B)||G.DG?.busy?.()||G.__MW_ACTIVE||G.GBF?.on||(G.W3?.J&&G.W3.J.ph!=='done'&&(!G.W3.bg||G.W3.on||G.W3.J.ph==='battle')))return{kind:'busy'};
 busy=true;const state=S,uid=ACC.uid,ses=ACC.ses,ep=ACC.ep,db=NET.db;let ov=null,lock=null,uncertain=false,attempted=false,plan=null,baseline=null,base=0,key=kind+':'+id;
 const valid=()=>S===state&&ACC.uid===uid&&NET.uid===uid&&ACC.ses===ses&&ACC.ep===ep&&NET.db===db&&!ACC.blocked&&!G.__SES_KICKED&&scr==='reward-claim';
 const ref=db.doc('data/users/'+uid+'/save'),marker=db.doc(kind==='mail'?'data/users/'+uid+'/mail':'redeem/'+uid);
 const getReceipt=v=>{if(!v||v.ses!==ses||typeof v.d!=='string')return null;const d=JSON.parse(v.d);return d.uid===uid&&d.rewardClaims30?.[key]===1?{d,t:Number(v.t)}:null};
 const apply=(d,t)=>{
   if(!valid()||JSON.stringify(state)!==baseline)throw Error('local-state-changed');
   const reconcile=(target,src)=>{if(same(target,src))return target;if(Array.isArray(target)&&Array.isArray(src)){const obj=target.every(x=>plain(x)&&x.id!=null)&&src.every(x=>plain(x)&&x.id!=null);const next=src.map((x,i)=>{const prev=obj?target.find(y=>y.id===x.id):target[i];return reconcile(prev,x)});target.splice(0,target.length,...next);return target}if(plain(target)&&plain(src)){Object.keys(target).forEach(k=>{if(!(k in src))delete target[k]});for(const k of Object.keys(src))target[k]=reconcile(target[k],src[k]);return target}return src};reconcile(state,d);state.ct=t;ACC._bt=t;ACC.lastW=Math.max(ACC.lastW||0,t);CLD.t=t;ACC.dirty=0;
 };
 try{
  ov=freezeUI();scr='reward-claim';G.__clearSvTm?.();
  const end=Date.now()+10000;while(ACC.busy&&valid()&&Date.now()<end)await new Promise(r=>setTimeout(r,80));
  if(!valid()||ACC.busy||ACC.gwClaimLock)return{kind:'retry'};
  if(JSON.stringify(S).length>900000)return{kind:'retry',error:'save-too-large'};const ack=await ACC.flush();if(!valid()||!ack||ACC.busy||ACC.gwClaimLock)return{kind:'retry'};
  base=Number(state.ct);if(!cap(base)||Number(CLD.t)!==base)return{kind:'retry'};
  lock={key,ses};ACC.gwClaimLock=lock;baseline=JSON.stringify(state);
  let result;
  try{
   result=await db.runTransaction(async tx=>{
    if(!valid()||JSON.stringify(state)!==baseline)fail('local-state-changed');
    const [rs,ms]=await Promise.all([tx.get(ref),tx.get(marker)]);if(!valid()||JSON.stringify(state)!==baseline)fail('local-state-changed');
    const v=rs.exists?rs.data():null,m=ms.exists?ms.data():{},used=Array.isArray(m?.c)?m.c:[];
    if(used.includes(id)||state.rewardClaims30?.[key]===1||(kind==='code'&&state.codes?.includes(id)))return{kind:'existing',v,used};
    if(!v||v.ses!==ses||Number(v.t)!==base)fail('save-stale');
    const verifiedTitle=await verifySource(tx,db,kind,id,a,uid,ep);if(!valid()||JSON.stringify(state)!==baseline)fail('local-state-changed');
    if(!plan){const draft=copy(state),old=S;try{S=draft;G.__SS_REWARD_PLAN=true;const meta=grant(a,kind,id,verifiedTitle||title);draft.rewardClaims30=plain(draft.rewardClaims30)?draft.rewardClaims30:{};draft.rewardClaims30[key]=1;plan={draft,meta}}finally{S=old;G.__SS_REWARD_PLAN=false}}
    const t=Math.max(Date.now(),base+1,Number(ACC.lastW||0)+1);const d=plan.draft;d.ct=t;
    const values={...m,c:[...used,id].slice(kind==='mail'?-500:-200)};if(kind==='mail')values.t=Date.now();else values.at=new Date().toISOString();
    tx.set(ref,stamp(v,t,base,d));tx.set(marker,values);attempted=true;
    return{kind:'granted',d,t,used:values.c,meta:plan.meta};
   });
  }catch(e){
   if(!attempted)return{kind:'retry',error:String(e.message||e)};
   try{const rs=await ref.get(),ms=await marker.get(),r=rs.exists?getReceipt(rs.data()):null,used=ms.exists?ms.data().c:[];
    if(r&&Array.isArray(used)&&used.includes(id)){result={kind:'granted',...r,used,meta:plan?.meta||{summary:'',ids:[]}}}
    else if(rs.exists&&Number(rs.data().t)===base&&(!Array.isArray(used)||!used.includes(id))){
      // An unchanged read is NOT proof of rollback: the timed-out transaction
      // may commit late. Advance the same save with an optimistic version fence.
      const fence=await db.runTransaction(async tx=>{
       if(!valid()||JSON.stringify(state)!==baseline)fail('local-state-changed');
       const [a,b]=await Promise.all([tx.get(ref),tx.get(marker)]),v=a.exists?a.data():null,u=b.exists?b.data().c:[];
       const prior=getReceipt(v);if(prior&&Array.isArray(u)&&u.includes(id))return{kind:'granted',...prior,used:u,meta:plan?.meta||{summary:'',ids:[]}};
       if(!v||v.ses!==ses||Number(v.t)!==base||(Array.isArray(u)&&u.includes(id)))fail('unconfirmed');
       const t=Math.max(Date.now(),base+1,Number(ACC.lastW||0)+1),d=copy(state);d.ct=t;
       tx.set(ref,stamp(v,t,base,d));return{kind:'fenced',d,t};
      });if(fence.kind==='fenced'){apply(fence.d,fence.t);return{kind:'retry'}}result=fence;
    }else throw Error('unconfirmed');
   }catch(_){uncertain=true;recovery(ov);return{kind:'uncertain'}}
  }
  if(result.kind==='existing'){
   const r=getReceipt(result.v);
   if(r&&r.t>base){try{apply(r.d,r.t)}catch(_){uncertain=true;recovery(ov);return{kind:'uncertain'}}}
   return{kind:'existing',used:result.used};
  }
  try{apply(result.d,result.t)}catch(_){uncertain=true;recovery(ov);return{kind:'uncertain'}}
  return{kind:'granted',used:result.used,summary:result.meta.summary,hs:state.h.filter(h=>result.meta.ids.includes(h.id))};
 }catch(e){return{kind:'retry',error:String(e.message||e)}}
 finally{
  if(!uncertain){if(lock&&ACC.gwClaimLock===lock)ACC.gwClaimLock=false;if(valid()&&scr==='reward-claim'){scr='game';try{save(true);hdr()}catch(_){}}else if(scr==='reward-claim'&&S===state)scr='game';ov?.remove();busy=false}
 }
}
const pending={md:false,dc:false};
function setPending(p,v){pending[p]=v;const e=document.getElementById(p+'_reward_confirm');if(e)e.textContent=v?'ยังไม่ได้เพิ่มไอเทมที่เลือกเข้ารายการแนบ':'รายการแนบจริง '+(X.take(p)||[]).length+' รายการ'}
const prevUI=X.ui,prevAdd=X.add;
X.ui=function(p){const h=prevUI.apply(this,arguments);if(!(p in pending))return h;pending[p]=false;return h+'<p id="'+p+'_reward_confirm" class="lg" aria-live="polite">รายการแนบจริง 0 รายการ</p>'};
X.add=function(p){if(!(p in pending))return prevAdd.apply(this,arguments);const n=X.take(p).length;const r=prevAdd.apply(this,arguments);if(X.take(p).length>n)setPending(p,false);return r};
for(const type of ['input','change'])document.addEventListener(type,e=>{const id=e.target.id||'';for(const p of ['md','dc'])if(id===p+'_k'||(id.startsWith(p+'_')&&e.target.closest('#'+p+'_f')))setPending(p,true)});
G.SSReward={validate,render,claim,readEmptyMail,pending:p=>!!pending[p],rows,same,hasAll:(remote,local)=>Object.keys(remote?.rewardClaims30||{}).every(k=>remote.rewardClaims30[k]===1&&local?.rewardClaims30?.[k]===1)};
try{if(typeof MCH!=='undefined'&&MCH.old&&typeof MAIL!=='undefined'&&MAIL.ready){MAIL.list=Object.entries(MCH.old).map(([id,d])=>mailSan(id,d)).filter(Boolean);mailBadge()}}catch(_){}
const style=document.createElement('style');style.textContent='.ss-reward-chip{display:inline-flex;align-items:center;gap:5px;margin:3px 5px 3px 0;padding:4px 7px;border:1px solid #514766;border-radius:7px;background:#211b2c;color:#e8ddf1}.ss-reward-chip img{height:26px;width:26px;object-fit:contain;image-rendering:pixelated}.ss-reward-chip span{overflow-wrap:anywhere}';document.head.append(style);
})(window);
