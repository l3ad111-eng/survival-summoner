/* Durable outgoing arena event: local outbox, history+inbox+save committed once. */
(function(G){'use strict';
const id=x=>typeof x==='string'&&/^[\w-]{1,128}$/.test(x);
const active=()=>!!(G.ACC?.full&&!ACC.blocked&&!G.__SES_KICKED&&(!G.__SB_AUTH_VALID||G.__SB_AUTH_VALID())&&scr==='game'&&S&&S.uid===ACC.uid&&NET.uid===ACC.uid&&NET.db);
const pause=()=>!!((typeof B!=='undefined'&&B)||G.DG?.busy?.()||G.__MW_ACTIVE||G.GBF?.on||(G.W3?.J&&G.W3.J.ph!=='done'&&(!G.W3.bg||G.W3.on||G.W3.J.ph==='battle')));
let busy=false,next=0,timer=0;
function queue(){return Array.isArray(S.arenaOutbox31)?S.arenaOutbox31:(S.arenaOutbox31=[])}
function same(a,b){return a&&b&&a.eid===b.eid&&a.to===b.to&&a.t===b.t&&a.w===b.w&&a.n===b.n&&a.ep===b.ep}
function enqueue(o,win){
 if(!active()||o?.bot||!id(o?.id)||o.id===NET.uid||!G.SSOnlinePurchase?.requestKey)return false;
 const eid=G.SSOnlinePurchase.requestKey(),now=Math.max(1,Math.floor(typeof G.__SB_NOW==='function'?G.__SB_NOW():Date.now()));
 if(!id(eid))return false;
 const e={eid,to:o.id,w:win?1:0,t:now,n:String(acctName()||'มาสเตอร์').slice(0,16),ep:Number(S.rep)||0};
 queue().push(e);next=0;
 // Force persistence before attempting network; if storage is unavailable leave the event pending in memory.
 try{save(true);if(G.SS64OPT?.on&&G.SS64OPT.flush()===false)toast('ยังบันทึกผลอารีน่าในเครื่องไม่ได้ ระบบจะลองส่งอีกครั้ง')}catch(e){console.warn('[arena outbox] local save',e)}
 setTimeout(()=>drain(),1000);return true
}
function plan(remote,uid,e){
 const pending=queue().find(x=>x.eid===e.eid);
 if(!same(pending,e)||!id(e.to)||!id(e.eid)||e.to===uid||e.ep!==(Number(S.rep)||0))throw Error('arena-event-changed');
 const all=Array.isArray(remote?.hits)?remote.hits.filter(x=>x&&typeof x==='object'):[],old=all.slice(-14);
 // Do not mirror any historic entry or retry a previously accepted event.
 if(all.some(x=>x.eid===e.eid))throw Error('arena-history-already-present');
 const entry={d:e.to,w:e.w,t:e.t,n:e.n,eid:e.eid,v:31,ep:e.ep};
 S.arenaOutbox31=queue().filter(x=>x.eid!==e.eid);
 return {write:{t:e.t,hits:[...old,entry]},event:{path:'arena_in/'+e.to+'/h/'+e.eid,data:{by:uid,w:e.w,t:e.t,n:e.n,v:31,eid:e.eid,ep:e.ep}},meta:{eid:e.eid,to:e.to}}
}
async function drain(force=false){
 if(busy||!active()||pause()||!G.SSOnlinePurchase?.run||!Array.isArray(S.arenaOutbox31)||!S.arenaOutbox31.length)return;
 if(!force&&Date.now()<next)return;const state=S,uid=ACC.uid,ses=ACC.ses,db=NET.db;
 const pending=S.arenaOutbox31.find(e=>e&&id(e.eid)&&id(e.to)&&e.to!==uid&&Number.isSafeInteger(e.t)&&e.t>0&&(e.w===0||e.w===1)&&typeof e.n==='string'&&e.n.length<=16&&Number.isSafeInteger(e.ep)&&e.ep>=0&&e.ep===(Number(S.rep)||0)&&e.ep===(Number(ACC.ep)||0));if(!pending)return;const e={...pending};
 busy=true;next=Date.now()+30000;
 try{
  const result=await G.SSOnlinePurchase.run({mode:'arena-send',path:'arena_hits/'+uid,key:'arena-send31:'+e.eid,quiet:true,plan:remote=>plan(remote,uid,e),valid:()=>S===state&&ACC.uid===uid&&NET.uid===uid&&ACC.ses===ses&&NET.db===db});
  if(result.kind==='granted'||result.kind==='existing'){next=0;if(active()&&S.arenaOutbox31?.length)setTimeout(()=>drain(),1000)}
 }catch(e){console.warn('[arena outbox]',e&&e.message||e)}finally{busy=false}
}
function start(){if(!timer)timer=setInterval(()=>drain(),15000)}
G.SSArenaSend=Object.freeze({enqueue,start,drain,plan});
})(window);
