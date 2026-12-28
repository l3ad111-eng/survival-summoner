/* Atomic buyer purchase. Uses existing docs tx and save_split; no new server API.
 * Source lot + buyer save are version-checked. Seller receipt must be created
 * while lot exists, before its deletion. Buyer durable receipt is in the same save.
 */
(function(G){'use strict';
const plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const clone=o=>JSON.parse(JSON.stringify(o));
const stable=o=>Array.isArray(o)?o.map(stable):plain(o)?Object.fromEntries(Object.keys(o).sort().map(k=>[k,stable(o[k])])):o;
const same=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
const cap=n=>Number.isSafeInteger(n)&&n>0;
const pathid=x=>typeof x==='string'&&/^[\w-]{1,128}$/.test(x);
const own=(o,k)=>plain(o)&&Object.prototype.hasOwnProperty.call(o,k);
const ledger=s=>plain(s?.marketClaims30)?s.marketClaims30:{};
const keyOf=(type,seller,lid)=>type==='market'?'m:'+lid:'s:'+seller+':'+lid;
const error=m=>{throw Error(m)};
const getCount=(o,k)=>Number(o?.[k]||0);
function delta(s,l){
 switch(l.k){
  case 'item':return (s.inv||[]).filter(x=>x.k===l.it?.k).length;
  case 'book':return (s.inv||[]).filter(x=>x.k==='b').length;
  case 'pet':return (s.pets||[]).filter(x=>x.k===l.pt?.k).length;
  case 'rune':return getCount(s.runes,l.g);
  case 'srune':return getCount(s.sr,l.key);
  case 'mat':return getCount(s.mats,l.key);
  case 'pot':return getCount(s.pot,l.key);
  case 'food':return getCount(s.foods,l.key);
  case 'junk':return getCount(s.junk,l.key);
  case 'box':return getCount(s,l.key);
  case 'r22':return (s.r22||[]).length;
  case 'meal':return getCount(s[l.fk],l.key);
  case 'farm':return getCount(s.farm?.[l.fk],l.key);
  case 'fani':return (s.farm?.an||[]).length;
  case 'misc':return l.fk==='bait'?getCount(s.bait,l.key):getCount(s,l.fk);
  case 'au':return null;
  default:error('item-data')
 }
}
function verifyGrant(l,before,oldAura){
 if(l.k==='au'){
  const a=S.au22?.own?.[l.a?.t];
  return !!a&&a.g===Math.max(oldAura?.g??-1,Number(l.a.g))&&a.lv===Math.max(oldAura?.lv??0,Number(l.a.lv))&&(!oldAura||a.g!==oldAura.g||a.lv!==oldAura.lv)
 }
 const expected=['item','book','pet','r22','fani'].includes(l.k)?1:l.q;
 return Number.isSafeInteger(before+expected)&&delta(S,l)===before+expected
}
function pack(o){const d=JSON.stringify(o);if(d.length>900000)error('save-too-large');return d}
function stamp(v,t,base,d){return {...v,d:pack(d),t,bt:base,dev:ACC.dev,ses:ACC.ses,name:SSUTF8.clip(String(d.name||''),24),tower:TWM.on?(d.dgf|0):(d.tower|0),heroes:d.h.length,ver:GAME_VER}}
function loaded(v,uid,ses){if(!v||v.ses!==ses||typeof v.d!=='string'||!cap(Number(v.t)))return null;const d=JSON.parse(v.d);return d.uid===uid?{d,t:Number(v.t),v}:null}
function receipt(d,key){const r=ledger(d)[key];return plain(r)&&cap(r.t)&&cap(r.p)&&r.p<=9999999&&['gold','gems'].includes(r.cur)&&pathid(r.seller)&&typeof r.nm==='string'&&r.nm.length<=60?r:null}
function reconcile(target,src){if(same(target,src))return target;if(Array.isArray(target)&&Array.isArray(src)){const obj=target.every(x=>plain(x)&&x.id!=null)&&src.every(x=>plain(x)&&x.id!=null);const next=src.map((x,i)=>reconcile(obj?target.find(y=>y.id===x.id):target[i],x));target.splice(0,target.length,...next);return target}if(plain(target)&&plain(src)){Object.keys(target).forEach(k=>{if(!(k in src))delete target[k]});for(const k of Object.keys(src))target[k]=reconcile(target[k],src[k]);return target}return src}
function freeze(){const el=document.createElement('div');el.id='ss-market-lock';el.setAttribute('role','status');el.style.cssText='position:fixed;inset:0;z-index:2147483645;background:#100a18d9;display:grid;place-items:center;padding:24px;color:#ffe7ad;text-align:center';el.textContent='กำลังบันทึกการซื้อ กรุณารอสักครู่';document.body.append(el);return el}
function recovery(el){el.replaceChildren();const body=document.createElement('div');body.textContent='ยังยืนยันผลการซื้อไม่ได้ เพื่อป้องกันเงินหรือไอเทมสูญหาย กรุณาโหลดเซฟล่าสุด';const b=document.createElement('button');b.textContent='โหลดเซฟล่าสุด';b.className='btn';b.addEventListener('click',()=>{try{sessionStorage.setItem('ss_fc_'+ACC.uid,'1')}catch(_){}location.reload()});body.append(b);el.append(body)}
let busy=false;
async function buy(type,shopSeller,lid,hooks){
 if(!['market','shop'].includes(type)||!pathid(lid)||(type==='shop'&&!pathid(shopSeller))||typeof hooks?.grant!=='function'||typeof hooks?.check!=='function'||typeof hooks?.label!=='function')return{kind:'retry',error:'item-data'};
 if(busy||!G.ACC?.full||ACC.blocked||ACC.bindBlocked||ACC.resetReadFail||ACC.gwClaimLock||G.__SES_KICKED||!NET.db?.runTransaction||scr!=='game'||!S||S.uid!==ACC.uid||NET.uid!==ACC.uid)return{kind:'retry',error:'save-sync'};
 if((typeof B!=='undefined'&&B)||G.DG?.busy?.()||G.__MW_ACTIVE||G.GBF?.on||(G.W3?.J&&G.W3.J.ph!=='done'&&(!G.W3.bg||G.W3.on||G.W3.J.ph==='battle')))return{kind:'retry',error:'busy'};
 if(type==='shop'&&shopSeller===ACC.uid)return{kind:'retry',error:'own'};
 busy=true;
 const state=S,uid=ACC.uid,ses=ACC.ses,ep=ACC.ep,db=NET.db,key=keyOf(type,shopSeller,lid),saveRef=db.doc('data/users/'+uid+'/save'),lotRef=db.doc(type==='market'?'mkt/'+lid:'shops/'+shopSeller+'/l/'+lid);
 const valid=()=>S===state&&ACC.uid===uid&&NET.uid===uid&&ACC.ses===ses&&ACC.ep===ep&&NET.db===db&&!ACC.blocked&&!G.__SES_KICKED&&scr==='market-purchase';
 let ov=null,lock=null,uncertain=false,attempted=false,base=0,baseline=null,plan=null;
 const unchanged=()=>valid()&&JSON.stringify(state)===baseline;
 const apply=r=>{if(!unchanged()||!r||r.t<base)error('local-state-changed');reconcile(state,r.d);state.ct=r.t;ACC._bt=r.t;ACC.lastW=Math.max(ACC.lastW||0,r.t);CLD.t=r.t;ACC.dirty=0};
 const read=async()=>{const sn=await saveRef.get();return sn.exists?loaded(sn.data(),uid,ses):null};
 function mkPlan(l,seller){
  const draft=clone(state),old=S;
  try{
   S=draft;G.__SS_REWARD_PLAN=true;
   hooks.check(l);
   const b=Number(S[l.cur]);if(!Number.isFinite(b)||b<l.p)error('money');
   const before=delta(S,l),oldAura=l.k==='au'?clone(S.au22?.own?.[l.a?.t]||null):null;
   if(before!==null&&(!Number.isSafeInteger(before)||before<0))error('item-data');
   const nm=String(hooks.label(l)).slice(0,60);if(!nm)error('item-data');
   add(l.cur,-l.p);if(S[l.cur]!==b-l.p)error('currency-mismatch');
   hooks.grant(clone(l));if(!verifyGrant(l,before,oldAura))error('item-quantity-mismatch');
   // No second debit through native grant hooks.
   if(S[l.cur]!==b-l.p)error('currency-mismatch');
   draft.marketClaims30=ledger(draft);
   return{draft,lot:clone(l),meta:{seller,cur:l.cur,p:l.p,nm,k:l.k}}
  }finally{S=old;G.__SS_REWARD_PLAN=false}
 }
 const recoverResult=r=>receipt(r?.d,key)?{kind:'granted',r,meta:receipt(r.d,key),recovered:true}:null;
 // Unknown network failure may have committed later. Write a no-op version barrier
 // only if the original base is still current; the old transaction then cannot
 // pass its save read-version check or save_split bt check even if it arrives late.
 async function barrier(){
  if(!unchanged())error('local-state-changed');
  let wanted=null;
  try{return await db.runTransaction(async tx=>{
   if(!unchanged())error('local-state-changed');
   const ss=await tx.get(saveRef),r=ss.exists?loaded(ss.data(),uid,ses):null;if(!unchanged()||!r)error('save-read');
   const done=recoverResult(r);if(done)return done;
   if(r.t!==base)error('save-stale');
   const t=Math.max(Date.now(),base+1,Number(ACC.lastW||0)+1),d=clone(state);d.ct=t;
   // Compare packed form so normal truncation of history on a large save is safe.
   const v=stamp(r.v,t,base,d);wanted={d:JSON.parse(v.d),t};
   tx.set(saveRef,v);return{kind:'retry',r:wanted,error:'purchase-unconfirmed'}
  })}catch(e){
   const r=await read(),done=recoverResult(r);if(done)return done;
   if(r&&wanted&&r.t===wanted.t&&same(r.d,wanted.d))return{kind:'retry',r,error:'purchase-unconfirmed'};
   throw e
  }
 }
 try{
  ov=freeze();scr='market-purchase';G.__clearSvTm?.();
  const end=Date.now()+10000;while(ACC.busy&&valid()&&Date.now()<end)await new Promise(r=>setTimeout(r,80));
  if(!valid()||ACC.busy||ACC.gwClaimLock)return{kind:'retry',error:'save-sync'};
  if(JSON.stringify(S).length>900000)return{kind:'retry',error:'save-too-large'};if(!await ACC.flush()||!valid()||ACC.busy||ACC.gwClaimLock)return{kind:'retry',error:'save-sync'};
  base=Number(state.ct);if(!cap(base)||Number(CLD.t)!==base)return{kind:'retry',error:'save-sync'};
  baseline=JSON.stringify(state);lock={key,ses,type:'market-purchase'};ACC.gwClaimLock=lock;
  let result;
  try{result=await db.runTransaction(async tx=>{
   if(!unchanged())error('local-state-changed');
   const ss=await tx.get(saveRef);if(!unchanged())error('local-state-changed');
   const r=ss.exists?loaded(ss.data(),uid,ses):null;if(!r)error('save-read');
   if(receipt(r.d,key))return{kind:'existing',r,meta:receipt(r.d,key)};
   if(r.t!==base)error('save-stale');
   const ls=await tx.get(lotRef);if(!unchanged())error('local-state-changed');if(!ls.exists)error('gone');
   const l=ls.data(),seller=type==='market'?l.by:shopSeller;
   if(!plain(l)||!pathid(seller)||seller===uid||(l.by!=null&&l.by!==seller)||!Number.isSafeInteger(l.p)||l.p<1||l.p>9999999||!['gold','gems'].includes(l.cur))error('item-data');
   if(G.SSSeason?.legacyOld(l)??((G.RSAT||0)>(Number(l.t)||0)))error('legacy-season-review');
   if(plan&&!same(plan.lot,l))error('lot-changed');
   if(!plan)plan=mkPlan(l,seller);
   if(!unchanged())error('local-state-changed');
   const t=Math.max(Date.now(),base+1,Number(ACC.lastW||0)+1);
   const d=plan.draft;d.ct=t;const info={...plan.meta,t};d.marketClaims30[key]=info;
   // A legitimate sold listing cannot be bought again once removed. Keep latest
   // receipts bounded to avoid making old player saves grow without limit.
   const keys=Object.keys(d.marketClaims30).sort((a,b)=>(d.marketClaims30[b]?.t||0)-(d.marketClaims30[a]?.t||0));
   for(const x of keys.slice(2000))delete d.marketClaims30[x];
   const sold=db.doc(type==='market'?'mkt_sold/'+seller+'/s/'+lid:'shops/'+seller+'/sold/'+lid);
   // Seller-side ACL needs source record here and delete ACL needs sold receipt.
   tx.set(sold,{by:uid,bn:String(acctName()||'').slice(0,16),p:l.p,cur:l.cur,nm:info.nm,t:G.SSSeason?.now()||Date.now()});
   tx.delete(lotRef);
   const v=stamp(r.v,t,base,d);tx.set(saveRef,v);attempted=true;
   return{kind:'granted',r:{d:JSON.parse(v.d),t},meta:info}
  })}catch(e){
   if(!attempted)return{kind:'retry',error:String(e.message||e)};
   try{
    const r=await read();result=recoverResult(r)||await barrier()
   }catch(_){uncertain=true;recovery(ov);return{kind:'uncertain'}}
  }
  try{
   if(result.r&&result.r.t>base)apply(result.r);
   else if(result.r&&result.kind==='existing'&&!receipt(state,key))error('local-receipt-missing')
  }catch(_){uncertain=true;recovery(ov);return{kind:'uncertain'}}
  return{kind:result.kind,meta:result.meta,error:result.error,recovered:result.recovered}
 }catch(e){return{kind:'retry',error:String(e.message||e)}}
 finally{if(!uncertain){if(lock&&ACC.gwClaimLock===lock)ACC.gwClaimLock=false;if(valid()){scr='game';try{save(true);hdr()}catch(_){}}else if(scr==='market-purchase')scr='game';ov?.remove();busy=false}}
}
// Never advance a local stale-save base when remote contains a buyer receipt
// absent locally. The existing native forced-cloud reload is safer than a
// lossy field merge (purchased items may already have been consumed or traded).
function hasAll(remote,local){const d=ledger(remote),l=ledger(local);return Object.keys(d).every(k=>own(l,k)&&same(l[k],d[k]))}
G.SSMarketPurchase=Object.freeze({buy,hasAll});
})(window);
