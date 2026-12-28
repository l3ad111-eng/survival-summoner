/* Arena defense inbox: explicit row IDs, stable legacy cutoff, consume+save atomically. */
(function(G){'use strict';
let busy=false,next=0,owner='',timer=0;
const id=x=>typeof x==='string'&&/^[\w-]{1,128}$/.test(x);
const active=()=>!!(G.ACC?.full&&!ACC.blocked&&!G.__SES_KICKED&&(!G.__SB_AUTH_VALID||G.__SB_AUTH_VALID())&&scr==='game'&&S&&S.uid===ACC.uid&&NET.uid===ACC.uid&&NET.db);
const pause=()=>!!((typeof B!=='undefined'&&B)||G.DG?.busy?.()||G.__MW_ACTIVE||G.GBF?.on||(G.W3?.J&&G.W3.J.ph!=='done'&&(!G.W3.bg||G.W3.on||G.W3.J.ph==='battle')));
function candidates(a,b){const rows=new Map();for(const d of [...(a?.docs||[]),...(b?.docs||[])])if(d?.exists&&id(d.id)&&d.ref?.path)rows.set(d.ref.path,d);return [...rows.values()].sort((x,y)=>(Number(x.data()?.t)||0)-(Number(y.data()?.t)||0)||x.id.localeCompare(y.id)).slice(0,50)}
function plan(remote,uid,cut){
 let dw=0,dl=0,last=Number(S.ahs)||cut,invalid=0,stale=0;const ns=[],deletes=[];
 for(const row of remote){const x=row.data;if(!x)continue;const p=row.path;if(!p.startsWith('arena_in/'+uid+'/h/')||!id(p.split('/')[3]))throw Error('invalid-arena-path');
  // A malformed event cannot block subsequent pages or become a reward.
  if(!id(x.by)||x.by===uid||!(x.w===0||x.w===1||x.w===false||x.w===true)||!Number.isSafeInteger(Number(x.t))||Number(x.t)<=0){invalid++;deletes.push(p);continue}
  const modern=x.v===31;
  if(modern&&(!id(x.eid)||x.eid!==p.split('/')[3]||!Number.isSafeInteger(x.ep)||x.ep<0)){invalid++;deletes.push(p);continue}
  if(modern&&x.ep!==(Number(S.rep)||0)){stale++;deletes.push(p);continue}
  if(!modern&&Number(x.t)<=cut)continue; // retain ambiguous historical rows, do not replay them
  deletes.push(p);last=Math.max(last,Number(x.t));if(x.w)dl++;else dw++;
  ns.push(String(x.n||'มาสเตอร์').replace(/[<>&"'\\]/g,'').slice(0,16))
 }
 if(!deletes.length)return{deletes,meta:{dw,dl,invalid,stale}};
 S.arenaLegacyCut31=cut;S.ahs=last;const df=dw*4-dl*2;
 if(dw||dl){S.fame=Math.max(0,(S.fame||0)+df);const g=dw?gain({gold:dw*(40+TWQ()*3)}):'';const message='🛡️ ทีมอารีน่าของท่านถูกท้าทาย '+(dw+dl)+' ครั้ง (โดย '+[...new Set(ns)].slice(0,4).join(', ')+') · ป้องกันสำเร็จ '+dw+' · แพ้ '+dl+' · ชื่อเสียง '+(df>=0?'+':'')+df+(g?' · '+g:'');log(message);return{deletes,meta:{dw,dl,invalid,stale,df,message}}}
 return{deletes,meta:{dw,dl,invalid,stale}}
}
async function drain(force=false){
 if(busy||!active()||pause()||!G.SSOnlinePurchase?.run)return;
 const uid=ACC.uid;if(uid!==owner){owner=uid;next=0}if(!force&&Date.now()<next)return;busy=true;next=Date.now()+180000;
 const state=S,db=NET.db,ses=ACC.ses;const valid=()=>active()&&S===state&&NET.db===db&&ACC.uid===uid&&ACC.ses===ses;
 try{
  // Fix the historic watermark once; new durable events use IDs and are not timestamp-gated.
  let cut=Number(S.arenaLegacyCut31);if(!Number.isFinite(cut)||cut<0){cut=Number(S.ahs)||Date.now()-864e5;S.arenaLegacyCut31=cut;save(true)}
  const col=db.collection('arena_in/'+uid+'/h'),read=col.where('t','>',cut).orderBy('t','asc').limit(50),modern=col.where('v','==',31).orderBy('t','asc').limit(50);
  const [a,b]=await Promise.all([read.get(),modern.get()]);if(!valid()||pause())return;
  const rows=candidates(a,b);if(!rows.length)return;
  const result=await G.SSOnlinePurchase.run({mode:'arena-receive',paths:rows.map(d=>d.ref.path),snapshots:rows,key:'arena-recv31:'+G.SSOnlinePurchase.requestKey(),quiet:true,plan:remote=>plan(remote,uid,cut),valid:()=>S===state&&ACC.uid===uid&&NET.uid===uid&&ACC.ses===ses&&NET.db===db});
  if(result.kind!=='granted'&&result.kind!=='existing')return;
  if(!valid())return;const m=result.meta?.message;if(m){if(OFFSUM)OFFSUM.hits=m;else toast(m);arenaPub(true);if(tab==='arena')refresh()}
  // Consume bounded pages; each successful page leaves the next visible.
  if(rows.length===50){next=0;setTimeout(()=>drain(),1000)}
 }catch(e){console.warn('[arena inbox]',e&&e.message||e)}finally{busy=false}
}
function start(){if(timer)return;timer=setInterval(()=>drain(),15000)}
G.SSArenaInbox=Object.freeze({start,drain,candidates,plan});
})(window);
