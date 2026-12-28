/* Atomic auction escrow and guild shop. Existing transaction/save rules; no schema changes. */
(function(G){'use strict';
const plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const clone=o=>JSON.parse(JSON.stringify(o));
const stable=o=>Array.isArray(o)?o.map(stable):plain(o)?Object.fromEntries(Object.keys(o).sort().map(k=>[k,stable(o[k])])):o;
const same=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
const cap=n=>Number.isSafeInteger(n)&&n>0;
const pathid=x=>typeof x==='string'&&/^[\w-]{1,128}$/.test(x);
const own=(o,k)=>plain(o)&&Object.prototype.hasOwnProperty.call(o,k);
const ledger=s=>plain(s?.onlineClaims30)?s.onlineClaims30:{};
const error=m=>{throw Error(m)};
function pack(o){const d=JSON.stringify(o);if(d.length>900000)error('save-too-large');return d}
function stamp(v,t,base,d){return {...v,d:pack(d),t,bt:base,dev:ACC.dev,ses:ACC.ses,name:SSUTF8.clip(String(d.name||''),24),tower:TWM.on?(d.dgf|0):(d.tower|0),heroes:d.h.length,ver:GAME_VER}}
function loaded(v,uid,ses){if(!v||v.ses!==ses||typeof v.d!=='string'||!cap(Number(v.t)))return null;const d=JSON.parse(v.d);return d.uid===uid?{d,t:Number(v.t),v}:null}
function reconcile(target,src){if(same(target,src))return target;if(Array.isArray(target)&&Array.isArray(src)){const obj=target.every(x=>plain(x)&&x.id!=null)&&src.every(x=>plain(x)&&x.id!=null);const next=src.map((x,i)=>reconcile(obj?target.find(y=>y.id===x.id):target[i],x));target.splice(0,target.length,...next);return target}if(plain(target)&&plain(src)){Object.keys(target).forEach(k=>{if(!(k in src))delete target[k]});for(const k of Object.keys(src))target[k]=reconcile(target[k],src[k]);return target}return src}
function freeze(quiet){const el=document.createElement('div');el.id='ss-online-lock';el.setAttribute('role','status');el.style.cssText='position:fixed;inset:0;z-index:2147483645;background:#100a18d9;display:grid;place-items:center;padding:24px;color:#ffe7ad;text-align:center';el.textContent='กำลังบันทึกธุรกรรม กรุณารอสักครู่';if(quiet)el.style.cssText='position:fixed;right:10px;top:60px;max-width:220px;padding:8px;border:1px solid #8a6944;border-radius:5px;background:#271c2b;color:#f8e6bd;font-size:11px;z-index:2147483645;pointer-events:none';document.body.append(el);return el}
function recovery(el){el.style.cssText='position:fixed;inset:0;z-index:2147483645;background:#100a18eb;display:grid;place-items:center;padding:24px;color:#ffe7ad;text-align:center;pointer-events:auto';el.replaceChildren();const body=document.createElement('div');body.textContent='ยังยืนยันผลธุรกรรมไม่ได้ เพื่อป้องกันเงินหรือไอเทมสูญหาย กรุณาโหลดเซฟล่าสุด';const b=document.createElement('button');b.textContent='โหลดเซฟล่าสุด';b.className='btn';b.addEventListener('click',()=>{try{sessionStorage.setItem('ss_fc_'+ACC.uid,'1')}catch(_){}location.reload()});body.append(b);el.append(body)}
function getReceipt(d,key){const r=ledger(d)[key];return plain(r)&&cap(r.t)&&plain(r.meta)?r:null}
let busy=false;
function requestKey(){try{const a=new Uint32Array(4);crypto.getRandomValues(a);return [...a].map(x=>x.toString(36)).join('-')}catch(e){return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)}}
async function run(op){
 const collection=Array.isArray(op?.paths),paths=collection?op.paths:[op?.path],ownLot=!collection&&['list','withdraw'].includes(op?.mode);
 if(!op||typeof op.key!=='string'||op.key.length>180||typeof op.plan!=='function'||!paths.length||paths.length>1000||new Set(paths).size!==paths.length||paths.some(p=>typeof p!=='string'||(collection?!/^mkt_sold\/[\w-]{1,128}\/s\/[\w-]{1,128}$|^shops\/[\w-]{1,128}\/sold\/[\w-]{1,128}$/.test(p):ownLot?!/^mkt\/[\w-]{1,128}$|^shops\/[\w-]{1,128}\/l\/[\w-]{1,128}$/.test(p):!/^auc\/[0-9]+_[0-2]$|^guilds\/[\w-]{1,128}$/.test(p))))return{kind:'retry',error:'item-data'};
 if(busy||!G.ACC?.full||ACC.blocked||ACC.bindBlocked||ACC.resetReadFail||ACC.gwClaimLock||G.__SES_KICKED||!NET.db?.runTransaction||scr!=='game'||!S||S.uid!==ACC.uid||NET.uid!==ACC.uid)return{kind:'retry',error:'save-sync'};
 if((typeof B!=='undefined'&&B)||G.DG?.busy?.()||G.__MW_ACTIVE||G.GBF?.on||(G.W3?.J&&G.W3.J.ph!=='done'&&(!G.W3.bg||G.W3.on||G.W3.J.ph==='battle')))return{kind:'retry',error:'busy'};
 busy=true;const state=S,uid=ACC.uid,ses=ACC.ses,db=NET.db,key=op.key,ref=db.doc('data/users/'+uid+'/save'),targets=paths.map(p=>db.doc(p));
 if(collection&&paths.some(p=>p.split('/')[1]!==uid)||ownLot&&paths[0].startsWith('shops/')&&paths[0].split('/')[1]!==uid){busy=false;return{kind:'retry',error:'item-data'}}
 const valid=()=>S===state&&ACC.uid===uid&&NET.uid===uid&&ACC.ses===ses&&NET.db===db&&!ACC.blocked&&!G.__SES_KICKED&&scr==='online-purchase'&&(!op.valid||op.valid());
 let ov=null,lock=null,uncertain=false,attempted=false,base=0,baseline=null,plan=null;
 const unchanged=()=>valid()&&JSON.stringify(state)===baseline;
 const apply=r=>{if(!unchanged()||!r||r.t<base)error('local-state-changed');reconcile(state,r.d);state.ct=r.t;ACC._bt=r.t;ACC.lastW=Math.max(ACC.lastW||0,r.t);CLD.t=r.t;ACC.dirty=0};
 const read=async()=>{const sn=await ref.get();return sn.exists?loaded(sn.data(),uid,ses):null};
 const recovered=r=>getReceipt(r?.d,key)?{kind:'granted',r,meta:getReceipt(r.d,key).meta,recovered:true}:null;
 async function barrier(){
  if(!unchanged())error('local-state-changed');let wanted=null;
  try{return await db.runTransaction(async tx=>{
   if(!unchanged())error('local-state-changed');const ss=await tx.get(ref),r=ss.exists?loaded(ss.data(),uid,ses):null;if(!unchanged()||!r)error('save-read');
   const done=recovered(r);if(done)return done;if(r.t!==base)error('save-stale');
   const t=Math.max(Date.now(),base+1,Number(ACC.lastW||0)+1),d=clone(state);d.ct=t;
   const v=stamp(r.v,t,base,d);wanted={d:JSON.parse(v.d),t};tx.set(ref,v);return{kind:'retry',r:wanted,error:'purchase-unconfirmed'}
  })}catch(e){const r=await read(),done=recovered(r);if(done)return done;if(r&&wanted&&r.t===wanted.t&&same(r.d,wanted.d))return{kind:'retry',r,error:'purchase-unconfirmed'};throw e}
 }
 try{
  ov=freeze(!!op.quiet);scr='online-purchase';G.__clearSvTm?.();const end=Date.now()+10000;while(ACC.busy&&valid()&&Date.now()<end)await new Promise(r=>setTimeout(r,80));
  if(!valid()||ACC.busy||ACC.gwClaimLock)return{kind:'retry',error:'save-sync'};
  if(JSON.stringify(S).length>900000)return{kind:'retry',error:'save-too-large'};if(!await ACC.flush()||!valid()||ACC.busy||ACC.gwClaimLock)return{kind:'retry',error:'save-sync'};
  base=Number(state.ct);if(!cap(base)||Number(CLD.t)!==base)return{kind:'retry',error:'save-sync'};
  baseline=JSON.stringify(state);lock={key,ses,type:'online-purchase'};ACC.gwClaimLock=lock;
  let result;
  try{result=await db.runTransaction(async tx=>{
   if(!unchanged())error('local-state-changed');
   const ss=await tx.get(ref);if(!unchanged())error('local-state-changed');
   const r=ss.exists?loaded(ss.data(),uid,ses):null;if(!r)error('save-read');
   const prior=getReceipt(r.d,key);if(prior)return{kind:'existing',r,meta:prior.meta};if(r.t!==base)error('save-stale');
   const ts=collection?targets.map((x,i)=>{if(typeof tx.expect!=='function'||!op.snapshots?.[i])error('snapshot-unavailable');return tx.expect(x,op.snapshots[i])}):await Promise.all(targets.map(x=>tx.get(x)));if(!unchanged())error('local-state-changed');const remote=collection?ts.map((x,i)=>({path:paths[i],data:x.exists?x.data():null})):ts[0].exists?ts[0].data():null;
   if(plan&&!same(plan.remote,remote))error('transaction-changed');
   if(!plan){const draft=clone(state),old=S;try{S=draft;G.__SS_REWARD_PLAN=true;const p=op.plan(clone(remote),uid);if(!plain(p)||!plain(p.meta)||(collection?(!Array.isArray(p.deletes)||new Set(p.deletes).size!==p.deletes.length||p.deletes.some(x=>!paths.includes(x))):ownLot&&op.mode==='withdraw'?p.remove!==true:!plain(p.write)))error('invalid-plan');plan={draft,p,remote:clone(remote)}}finally{S=old;G.__SS_REWARD_PLAN=false}}
   if(!unchanged())error('local-state-changed');
   if(collection&&!plan.p.deletes.length)return{kind:'empty',meta:plan.p.meta};
   const t=Math.max(Date.now(),base+1,Number(ACC.lastW||0)+1),d=plan.draft;
   d.ct=t;d.onlineClaims30=ledger(d);d.onlineClaims30[key]={t,meta:plan.p.meta};
   for(const x of Object.keys(d.onlineClaims30).sort((a,b)=>(d.onlineClaims30[b]?.t||0)-(d.onlineClaims30[a]?.t||0)).slice(2000))delete d.onlineClaims30[x];
   // Both shared record and escrow/grant are committed or rolled back together.
   if(collection){for(const p of plan.p.deletes)tx.delete(targets[paths.indexOf(p)])}else if(ownLot&&op.mode==='withdraw')tx.delete(targets[0]);else tx.set(targets[0],plan.p.write);const v=stamp(r.v,t,base,d);tx.set(ref,v);attempted=true;
   return{kind:'granted',r:{d:JSON.parse(v.d),t},meta:plan.p.meta,remote:plan.p.write}
  },collection?{maxAttempts:1}:undefined)}catch(e){if(!attempted)return{kind:'retry',error:String(e.message||e),need:e.need};try{const r=await read();result=recovered(r)||await barrier()}catch(_){uncertain=true;recovery(ov);return{kind:'uncertain'}}}
  try{if(result.r&&result.r.t>base)apply(result.r);else if(result.r&&result.kind==='existing'&&!getReceipt(state,key))error('local-receipt-missing')}catch(_){uncertain=true;recovery(ov);return{kind:'uncertain'}}
  return{kind:result.kind,meta:result.meta,remote:result.remote,error:result.error,recovered:result.recovered}
 }catch(e){return{kind:'retry',error:String(e.message||e)}}finally{if(!uncertain){if(lock&&ACC.gwClaimLock===lock)ACC.gwClaimLock=false;if(valid()){scr='game';try{save(true);hdr()}catch(_){}}else if(scr==='online-purchase')scr='game';ov?.remove();busy=false}}
}
function hasAll(remote,local){const d=ledger(remote),l=ledger(local);return Object.keys(d).every(k=>own(l,k)&&same(l[k],d[k]))}
G.SSOnlinePurchase=Object.freeze({run,requestKey,hasAll});
})(window);
