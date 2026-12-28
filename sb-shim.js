/* Survival Summoner: Pick Up! — ตัวเชื่อม Supabase (แทน fb-shim.js) · 1.71.0 · 2.90.71 (ปลดลิมิต accounts >1000 · แก้ยอดผู้เล่นออนไลน์ & room reconnect) · 2.90.65 Single Active Session (ช่องเฉพาะรายไอดี ses:<uid> · ล็อกเขียนฐานข้อมูลเมื่อโดนตัดสิทธิ์)
   ให้เกมเรียกคำสั่งแบบ Firebase (firestore/auth/realtime) ได้เหมือนเดิม แต่ทำงานบน Supabase
   - ข้อมูล: ตาราง docs (เก็บแบบ Firestore) ผ่าน rpc dget / q / qcount / tx · ฟังสดด้วย Realtime
   - ล็อกอิน: ไอดี+รหัส (อีเมลภายใน @id.survival-summoner.app) · Google · Guest (เล่นในเครื่อง)
   - ลอบบี้รวม: Realtime presence + broadcast แทน Realtime Database */
/* One-way migration from the two official old game origins. Saves only; never auth/session keys. */
(function(){
  var NEW='https://survivalsummoner.com/',oldHost=/^(l3ad111-eng\.github\.io|survival-summoner\.pages\.dev)$/i,newHost=/^(www\.)?survivalsummoner\.com$/i,MAX=8000000,TOKEN=2500000;
  var saveKey=k=>/^pmu_s_[-A-Za-z0-9_]{1,128}$/.test(k)||/^(pmu_idle_v2|pmu_slot_[1-3]|pmu_backup)$/.test(k);
  function validSave(k,v){try{if(!saveKey(k)||typeof v!=='string'||v.length>2000000)return null;var d=JSON.parse(v);if(!d||!Array.isArray(d.h)||!Number.isFinite(Number(d.t||0)))return null;if(k.startsWith('pmu_s_')&&d.uid&&d.uid!==k.slice(6))return null;return d}catch(e){return null}}
  function select(k){var o=Object.create(null),g=null;for(var x of Object.keys(k||{})){if(saveKey(x)&&validSave(x,k[x]))o[x]=k[x]}
    if(typeof k?.pmu_gk==='string'&&/^[-A-Za-z0-9_]{1,128}$/.test(k.pmu_gk)&&o['pmu_s_'+k.pmu_gk])o.pmu_gk=k.pmu_gk;return o}
  function keys(){var raw=Object.create(null);for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(saveKey(k)||k==='pmu_gk')raw[k]=localStorage.getItem(k)}return select(raw)}
  function b64u(u8){var s='';for(var i=0;i<u8.length;i+=8192)s+=String.fromCharCode.apply(null,u8.subarray(i,i+8192));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
  function ub64(t){if(!t||t.length>TOKEN)throw Error('migration-too-large');var s=atob(t.replace(/-/g,'+').replace(/_/g,'/')),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}
  async function streamBytes(input,kind,max){var stream=new Blob([input]).stream().pipeThrough(kind==='de'?new DecompressionStream('gzip'):new CompressionStream('gzip')),r=stream.getReader(),chunks=[],n=0;
    try{for(;;){var v=await r.read();if(v.done)break;n+=v.value.byteLength;if(n>max){await r.cancel();throw Error('migration-too-large')}chunks.push(v.value)}}finally{try{r.releaseLock()}catch(e){}}
    var out=new Uint8Array(n),pos=0;for(var c of chunks){out.set(c,pos);pos+=c.byteLength}return out}
  function move(){window.__MOVING=1;document.documentElement.style.visibility='hidden'}
  function blocked(payload){document.documentElement.style.visibility='';
    const draw=()=>{const box=document.getElementById('ss-boot-screen');if(!box)return;box.replaceChildren();const c=document.createElement('div'),m=document.createElement('p'),a=document.createElement('a'),b=document.createElement('button');m.textContent='ไม่สามารถย้ายเซฟเก่าอัตโนมัติได้ เซฟเดิมยังอยู่ในเบราว์เซอร์นี้';a.textContent='ดาวน์โหลดเฉพาะข้อมูลเซฟ';a.download='survival-summoner-legacy-save.json';a.href=URL.createObjectURL(new Blob([payload],{type:'application/json'}));b.textContent='เปิดเว็บใหม่โดยไม่ย้ายเซฟ';b.addEventListener('click',()=>location.replace(NEW));c.append(m,a,document.createElement('br'),b);box.append(c)};
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',draw,{once:true});else draw()
  }
  function finish(){try{var si=Storage.prototype.setItem,ri=Storage.prototype.removeItem;Storage.prototype.setItem=function(a,b){if(/^(pmu|ss_)/.test(a))return;return si.call(this,a,b)};Storage.prototype.removeItem=function(a){if(/^(pmu|ss_)/.test(a))return;return ri.call(this,a)}}catch(e){}location.replace(location.pathname)}
  function importSaves(k){var n=0,keys=Object.keys(k).filter(saveKey);
    if(!keys.length)return n;if(!confirm('พบเซฟจากเว็บเก่า '+keys.length+' รายการ ต้องการนำเข้าเฉพาะข้อมูลเซฟหรือไม่? (เซฟที่ใหม่กว่าจะไม่ถูกเขียนทับ และไม่ย้ายข้อมูลเข้าสู่ระบบ)'))return n;
    for(var x of keys){var incoming=validSave(x,k[x]),prior=validSave(x,localStorage.getItem(x));if(!incoming||prior&&Number(prior.t||0)>=Number(incoming.t||0))continue;try{localStorage.setItem(x,k[x]);if(localStorage.getItem(x)===k[x])n++}catch(e){}}
    var g=k.pmu_gk;if(g&&!localStorage.getItem('pmu_gk')&&validSave('pmu_s_'+g,localStorage.getItem('pmu_s_'+g)))try{localStorage.setItem('pmu_gk',g)}catch(e){}
    if(n)try{localStorage.setItem('pmu_moved',String(Date.now()))}catch(e){}return n
  }
  try{
    if(location.protocol==='https:'&&oldHost.test(location.hostname)){move();var o=keys(),payload=JSON.stringify({v:1,t:Date.now(),k:o});
      if(!Object.keys(o).some(saveKey)){location.replace(NEW);return}if(!window.CompressionStream||payload.length>MAX){blocked(payload);return}
      streamBytes(new TextEncoder().encode(payload),'en',TOKEN).then(function(u){var token=b64u(u);if(token.length<=TOKEN)location.replace(NEW+'#mv='+token);else blocked(payload)}).catch(function(){blocked(payload)});return}
    var m=/[#&]mv=([\w-]+)/.exec(location.hash);
    if(m&&location.protocol==='https:'&&newHost.test(location.hostname)){move();
      if(!window.DecompressionStream||m[1].length>TOKEN){finish();return}
      (async function(){try{var u=await streamBytes(ub64(m[1]),'de',MAX),d=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(u));
        if(d&&d.v===1&&d.k&&typeof d.k==='object'&&!Array.isArray(d.k))importSaves(select(d.k))}catch(e){}finally{finish()}})()
    }
  }catch(e){if(window.__MOVING)try{location.replace(NEW)}catch(_){}}
})();
(function(){
  if(window.__MOVING)return;
  var C=window.SB_CFG;if(window.claude||!C||!C.url||!C.key)return;
  var SDK='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js';
  var IDD='@id.survival-summoner.app',sb=null,me=null,sess=null,off=0,DONE=false,conn=false,LIVE=90000;
  function load(src){return new Promise(function(res,rej){var s=document.createElement('script');s.src=src;s.onload=res;s.onerror=rej;document.head.appendChild(s)})}
  function say(m){try{if(typeof toast==='function')return toast(m)}catch(e){}alert(m)}
  function snow(){return Date.now()+off}
  window.__SB_NOW=snow;
  function uid(){return me}
  // ---------- ข้อผิดพลาดแบบ Firebase ----------
  function ferr(e){var m=String(e&&(e.message||e.msg)||e||''),c=e&&e.code,o=new Error(m);
    o.code=c==='42501'||/permission-denied/.test(m)?'permission-denied':c==='40001'||/aborted/.test(m)?'aborted':c==='P0002'||/not-found/.test(m)?'not-found'
      :/unauthenticated/.test(m)?'unauthenticated':/Failed to fetch|NetworkError|network|timeout/i.test(m)?'unavailable':(c||'unknown');return o}
  /* 1.81.2: เซิร์ฟเวอร์ล่ม (5xx/เชื่อมต่อไม่ได้) ติดกัน 3 ครั้ง → พักการยิงคำขอแบบทวีคูณ 2–60 วิ แล้วค่อยลองใหม่ ไม่ยิงซ้ำถี่จนเซิร์ฟฟื้นช้า */
  var CB={f:0,until:0};
  function cbBad(r){var st=r&&r.status|0,m=String((r&&r.error&&r.error.message)||'');return st>=500||st===0||/Failed to fetch|NetworkError|network|timeout|Load failed/i.test(m)}
  function cbFail(){CB.f++;if(CB.f>=3)CB.until=Date.now()+Math.min(60000,2000*Math.pow(2,CB.f-3))}
  function authDeny(){var e=new Error('permission-denied: '+(window.__SES_KICKED?'session-kicked':'auth-changed'));e.code='permission-denied';return e}
  function rpcAllowed(registerRaw){return !window.__SES_KICKED&&!swd&&(!frozen&&!authMismatch()||!!(registerRaw&&selfAuth&&authIdentity(sess)===registerRaw))}
  async function rpc(fn,args,noCb,registerRaw){
    if(!rpcAllowed(registerRaw))throw authDeny();
    var before=authIdentity(sess);
    if(!noCb&&Date.now()<CB.until){var e0=new Error('server unavailable');e0.code='unavailable';throw e0}
    var r;try{r=await sb.rpc(fn,args)}catch(x){if(!noCb)cbFail();throw ferr(x)}
    if(before!==authIdentity(sess)||!rpcAllowed(registerRaw))throw authDeny();
    if(r.error){if(!noCb){if(cbBad(r))cbFail();else CB.f=0}throw ferr(r.error)}CB.f=0;CB.until=0;return r.data}
  /* 1.81.4: ตอนเข้าเกม ถ้าเซิร์ฟช้า/สะดุดชั่วคราว ลองถามตัวตนซ้ำ 4 ครั้ง (ไม่ติดตัวพักคำขอ) ก่อนยอมเป็นออฟไลน์ */
  async function rpcInit(fn){var e0;for(var i=0;i<4;i++){try{return await rpc(fn,{},true)}catch(e){e0=e;if(i<3)await new Promise(function(r){setTimeout(r,1000*(i+1))})}}throw e0}
  // ---------- snapshot ----------
  function DSnap(path,j){var id=path.split('/').pop();return{id:id,ref:docRef(path),exists:!!(j&&j.exists),_v:j&&j.exists?j.ver:null,data:function(){return j&&j.exists?clone(j.data):undefined},get:function(k){var d=j&&j.data;return d?d[k]:undefined}}}
  function QSnap(col,rows){var docs=(rows||[]).map(function(r){return DSnap(col+'/'+r.id,{exists:true,data:r.data,ver:r.ver})});
    return{docs:docs,size:docs.length,empty:!docs.length,forEach:function(f){docs.forEach(f)},docChanges:function(){return docs.map(function(d){return{type:'added',doc:d}})}}}
  function clone(x){return x==null?x:JSON.parse(JSON.stringify(x))}
  function clean(d){return JSON.parse(JSON.stringify(d===undefined?{}:d))}/* ตัด undefined ทิ้งเหมือน ignoreUndefinedProperties */
  // ---------- ฟังสด (Realtime) · หนึ่งช่องต่อคอลเลกชัน ----------
  var CH={},PO={};
  /* 1.74.0 + IO-opt v2: ย้ายทุกคอลเลกชันออกจาก postgres_changes ไปเป็น Polling + Broadcast สะกิด
     ลดงาน realtime.list_changes (WAL Disk IO) ลง 100% · แชทหลัก/แชทลอบบี้/คำท้าดวล/ของที่ยึดยังเด้งสดผ่าน Broadcast */
  function pollMs(col){
    if(col==='meta'||col==='bans'||col==='mutes'||col==='flags')return 300000;
    if(col==='chat'||col==='mail'||col==='guilds'||/^ginv\/[^\/]+\/i$/.test(col)||/^shops\/[^\/]+\/sold$/.test(col))return 120000;
    if(col==='raid'||/^raid_p\/[^\/]+\/p$/.test(col)||/^inv\/[^\/]+\/in$/.test(col)||/^hubc\/[^\/]+\/m$/.test(col))return 60000;
    if(/^arena_in\/[^\/]+\/h$/.test(col)||/^data\/users\/[^\/]+$/.test(col))return 180000;
    if(col==='shops'||/^hubx\/[^\/]+\/f$/.test(col)||/^hubloot\/[^\/]+\/k$/.test(col))return 30000;
    return 60000}
  var BAD={CHANNEL_ERROR:1,TIMED_OUT:1,CLOSED:1};
  function rtBackoff(st,tries){var base=st==='CLOSED'?4000:12000;return Math.min(90000,Math.round(base*Math.pow(1.8,Math.min(Math.max(0,(tries|0)-1),5))))+Math.round(Math.random()*4000)}
  function chKick(c){if(!window.__SB_AUTH_VALID())return;c.subs.slice().forEach(function(s){try{s({_re:1})}catch(e){}})}
  function chDeliver(col,pl){if(!window.__SB_AUTH_VALID())return;var p=PO[col]||CH[col];if(p&&!p.dead)p.subs.slice().forEach(function(s){try{s(pl)}catch(e){}})}
  function chBuild(col,c){if(!window.__SB_AUTH_VALID())return;var x=sb.channel('docs:'+col+':'+(++c.gen)).on('postgres_changes',{event:'*',schema:'public',table:'docs',filter:'col=eq.'+col},function(pl){if(!window.__SB_AUTH_VALID()||c.dead)return;c.subs.slice().forEach(function(s){try{s(pl)}catch(e){}})});c.ch=x;
    x.subscribe(function(st){if(c.ch!==x||c.dead)return;if(st==='SUBSCRIBED'){c.ok=true;c.tr=0;if(c.down){c.down=false;chKick(c)}clearTimeout(c.rt)}
      else if(BAD[st]){c.ok=false;c.down=true;c.tr=(c.tr||0)+1;clearTimeout(c.rt);
        if(document.visibilityState==='hidden')return;/* พับจออยู่ไม่ต้องยิงต่อใหม่ซ้ำเติมเซิร์ฟ รอตอนกลับมาเปิดจอ */
        var wait=Math.max(rtBackoff(st,c.tr),Math.max(0,CB.until-Date.now()));
        c.rt=setTimeout(function(){if(c.dead||c.ok||c.ch!==x||document.visibilityState==='hidden')return;try{sb.removeChannel(x)}catch(e){}chBuild(col,c)},wait)}})}
  function pollOn(col,ms,f){var p=PO[col];if(!p){p=PO[col]={subs:[],ms:ms,t:null,dead:false};
      var sched=function(first){clearTimeout(p.t);if(p.dead)return;var jit=first?Math.round(Math.random()*Math.min(15000,ms*0.25)):Math.round(Math.random()*4000);
        p.t=setTimeout(function(){if(p.dead)return;if(!window.__SES_KICKED&&document.visibilityState==='visible'&&Date.now()>=CB.until)chKick(p);sched(false)},ms+jit)};
      sched(true)}
    p.subs.push(f);return function(){var i=p.subs.indexOf(f);if(i>=0)p.subs.splice(i,1);if(!p.subs.length){p.dead=true;clearTimeout(p.t);delete PO[col]}}}
  function chOn(col,f){if(!window.__SB_AUTH_VALID())return function(){};var pm=pollMs(col);if(pm)return pollOn(col,pm,f);
    var c=CH[col];if(!c){c=CH[col]={subs:[],ch:null,gen:0,ok:false,down:false,tr:0};chBuild(col,c)}
    c.subs.push(f);return function(){var i=c.subs.indexOf(f);if(i>=0)c.subs.splice(i,1);if(!c.subs.length){c.dead=true;clearTimeout(c.rt);try{sb.removeChannel(c.ch)}catch(e){}delete CH[col]}}}
  /* 2.88.2 + IO-opt: ลดการยิง dget/q ซ้ำซ้อน — โหลดซ้ำเฉพาะตอนช่องหลุด เน็ตกลับมา หรือพับแอปเกิน 60 วิ · งดยิงถล่มระหว่างเซิร์ฟเวอร์ติด CB */
  var RFT=0,HID=0;function refreshAll(kickLive){if(window.__SES_KICKED||Date.now()<CB.until)return;if(ROOMX&&ROOMX.fix)ROOMX.fix();if(Date.now()-RFT<15000)return;RFT=Date.now();for(var k in CH){var c=CH[k];if(!c.ok&&!c.dead){c.tr=0;try{sb.removeChannel(c.ch)}catch(e){}chBuild(k,c);chKick(c)}else if(kickLive&&!c.dead){chKick(c)}}if(kickLive){for(var pk in PO){var p=PO[pk];if(p&&!p.dead)chKick(p)}}for(var r in RM){var R=RM[r];if(R&&!R.joined&&!R.dead){R.tr=0;hubRe(R,r,1)}}}
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden'){HID=Date.now()}else if(document.visibilityState==='visible'){var longAway=HID&&(Date.now()-HID>60000);HID=0;setTimeout(function(){refreshAll(longAway)},500)}});
  window.addEventListener('online',function(){RFT=0;setTimeout(function(){refreshAll(true)},800)});
  setInterval(function(){if(document.visibilityState==='visible'){refreshAll(false)}},300000);
  /* โควตาสถานะออนไลน์ของ Supabase: เครื่องละไม่เกิน 5 ครั้งต่อ 30 วิ (เกินแล้วเซิร์ฟปิดช่องทิ้ง) → คุมไว้ 4 ครั้ง รวมทุกช่อง · ส่งค่าล่าสุดเท่านั้น */
  var PQ={h:[],q:[],t:null};
  function presCall(key,fn){var i;for(i=0;i<PQ.q.length;i++)if(PQ.q[i].k===key){PQ.q[i].f=fn;break}if(i===PQ.q.length)PQ.q.push({k:key,f:fn});presPump()}
  function presPump(){clearTimeout(PQ.t);if(!window.__SB_AUTH_VALID()){PQ.q=[];return}var now=Date.now();PQ.h=PQ.h.filter(function(t){return now-t<31000});
    while(PQ.q.length&&PQ.h.length<4){var x=PQ.q.shift();PQ.h.push(Date.now());try{Promise.resolve(x.f()).catch(function(){})}catch(e){}}
    if(PQ.q.length)PQ.t=setTimeout(presPump,Math.max(250,31000-(now-PQ.h[0])+60))}
  var ROOMX=null;
  function parentOf(p){var s=p.split('/');s.pop();return s.join('/')}
  // ---------- เอกสาร ----------
  function docRef(p){p=String(p).replace(/^\/+|\/+$/g,'');var id=p.split('/').pop();
    var r={id:id,path:p,parent:{path:parentOf(p)},
      get:async function(){return DSnap(p,await rpc('dget',{p:p}))},
      set:function(d,o){return write([{t:'set',p:p,d:clean(d),m:!!(o&&o.merge)}])},
      update:function(d){return write([{t:'update',p:p,d:clean(d)}])},
      delete:function(){return write([{t:'delete',p:p}])},
      collection:function(c){return colRef(p+'/'+c)},
      onSnapshot:function(cb,err){var alive=true,run=function(){r.get().then(function(s){if(alive)cb(s)}).catch(function(e){if(alive&&err)err(e)})};
        run();var un=chOn(parentOf(p),function(pl){if(pl&&pl._re)return run();var row=pl.new&&pl.new.path?pl.new:pl.old;if(row&&row.path===p){if(pl.eventType==='DELETE')cb(DSnap(p,{exists:false}));else if(pl.new&&pl.new.data)cb(DSnap(p,{exists:true,data:pl.new.data,ver:pl.new.ver}));else run()}});
        return function(){alive=false;un()}}};
    return r}
  async function seasonWrite(reads,ops){var a=window.ACC,ep=a&&a.ep;
    try{if(a?.epochRpc31){if(!Number.isSafeInteger(ep)||ep<0||a.resetReadFail)throw Error('season-epoch-required');return await rpc('ss_tx_epoch31',{reads:reads,ops:ops,epoch:ep})}
      return await rpc('tx',{reads:reads,ops:ops})}
    catch(e){if(/season-epoch-(required|changed)/.test(String(e?.message||e)))try{window.__SS_EPOCH_REJECT?.()}catch(_){}throw e}
  }
  async function write(ops){await seasonWrite([],ops)}
  // ---------- คอลเลกชัน / ค้นหา ----------
  function newId(){var a='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',s='';var r=new Uint8Array(20);crypto.getRandomValues(r);for(var i=0;i<20;i++)s+=a[r[i]%62];return s}
  /* 1.81.7: ตัวคำนวณผลค้นหาจากแถวที่เปลี่ยน (ตรรกะเดียวกับ q/qwhere บนเซิร์ฟเวอร์) · คืน false = ไม่แน่ใจ ให้ค้นใหม่ */
  var INC=(function(){var U={};
    function gp(d,f){var a=String(f).split('.'),x=d;for(var i=0;i<a.length;i++){if(Array.isArray(x))return U;if(x===null||typeof x!=='object'||!Object.prototype.hasOwnProperty.call(x,a[i]))return undefined;x=x[a[i]]}return x}
    function ty(v){return v===null?'null':Array.isArray(v)?'array':typeof v}
    function eq(a,b){var ta=ty(a),tb=ty(b);if(ta!==tb)return false;if(ta==='array'){if(a.length!==b.length)return false;for(var i=0;i<a.length;i++)if(!eq(a[i],b[i]))return false;return true}
      if(ta==='object'){var ka=Object.keys(a),kb=Object.keys(b);if(ka.length!==kb.length)return false;for(var j=0;j<ka.length;j++){if(!Object.prototype.hasOwnProperty.call(b,ka[j])||!eq(a[ka[j]],b[ka[j]]))return false}return true}return a===b}
    function cmpOk(v){var t=ty(v);return t==='number'||t==='boolean'}
    function one(d,f){var e=gp(d,f[0]),op=f[1],v=f[2]===undefined?null:f[2];if(e===U)return null;
      if(op==='=='){if(e===undefined)return false;return eq(e,v)}
      if(op==='!='){if(e===undefined)return false;return !eq(e,v)}
      if(op==='>'||op==='>='||op==='<'||op==='<='){if(e===undefined||ty(e)!==ty(v))return false;if(!cmpOk(v))return null;var a=+e,b=+v;return op==='>'?a>b:op==='>='?a>=b:op==='<'?a<b:a<=b}
      if(op==='in'){if(!Array.isArray(v))return null;if(e===undefined)return false;for(var i=0;i<v.length;i++)if(eq(e,v[i]))return true;return false}
      if(op==='array-contains'){var tv=ty(v);if(tv==='object'||tv==='array')return null;if(!Array.isArray(e))return false;for(var k=0;k<e.length;k++)if(eq(e[k],v))return true;return false}
      return null}
    function apply(col,st,cur,pl,fresh){
      if(/^data\/users\/[^\/]+$/.test(col))return false;/* เซฟ: เซิร์ฟรวมข้อมูลจาก save_blob ที่ไม่มาใน realtime */
      if(pl.eventType!=='INSERT'&&pl.eventType!=='UPDATE')return false;
      if(pl.errors&&pl.errors.length)return false;
      var r=pl.new;if(!r||r.col!==col||typeof r.id!=='string'||!r.id||ty(r.data)!=='object')return false;
      var i=-1;for(var a=0;a<cur.length;a++)if(cur[a].id===r.id){i=a;break}
      var old=i>=0?cur[i]:null;
      if(!old&&fresh)return false;/* เพิ่งโหลด: แถวที่ไม่อยู่ในผลอาจเป็นเหตุการณ์ก่อนโหลด (เช่นถูกลบไปแล้ว) → ค้นใหม่ */
      if(old&&pl.eventType==='UPDATE'&&old.ver!=null&&r.ver!=null&&+r.ver<=+old.ver)return false;
      var m=true;for(var b=0;b<st.f.length;b++){var x=one(r.data,st.f[b]);if(x===null)return false;if(!x){m=false;break}}
      var k;if(m&&st.o){k=gp(r.data,st.o);if(k===U)return false;if(k===undefined)m=false;else if(ty(k)!=='number')return false}
      var full=cur.length>=st.l,row={id:r.id,data:r.data,ver:r.ver};
      if(!m){if(!old)return true;if(full)return false;cur.splice(i,1);return true}
      if(!st.o){if(old){cur[i]=row;return true}return false}/* ไม่มีการเรียง → เซิร์ฟเรียงด้วย id (collation) แทรกใหม่ไม่ได้ */
      var rest=old?cur.slice(0,i).concat(cur.slice(i+1)):cur.slice(),desc=String(st.d).toLowerCase()==='desc',pos=rest.length;
      for(var c=0;c<rest.length;c++){var kc=gp(rest[c].data,st.o);if(ty(kc)!=='number'||kc===k)return false}
      for(var e=0;e<rest.length;e++){var ke=gp(rest[e].data,st.o);if(desc?k>ke:k<ke){pos=e;break}}
      if(pos===rest.length&&full){if(old)return false;return true}
      rest.splice(pos,0,row);while(rest.length>st.l)rest.pop();
      cur.length=0;for(var g=0;g<rest.length;g++)cur.push(rest[g]);return true}
    /* ใช้เฉพาะคอลเลกชันส่วนกลางที่ทุกคนฟังพร้อมกัน (ภาระคูณจำนวนผู้เล่น) และการลบมีสัญญาณแยกอยู่แล้ว (meta/chatclr, meta/version.mv)
       · ภายใน 3 วิหลังโหลดจากเซิร์ฟ แถวที่ไม่อยู่ในผลเดิมจะค้นใหม่แบบเดิม กันเหตุการณ์ที่เกิดก่อนโหลดแต่มาถึงทีหลัง (แถวที่มีอยู่แล้วเช็กด้วย ver) */
    return{apply:apply,ok:{chat:1,mail:1},_one:one,_gp:gp}})();
  function colRef(col,st){col=String(col).replace(/^\/+|\/+$/g,'');st=st||{f:[],o:null,d:'asc',l:1000};
    var q={id:col.split('/').pop(),path:col,
      where:function(f,op,v){return colRef(col,{f:st.f.concat([[f,op,v]]),o:st.o,d:st.d,l:st.l})},
      orderBy:function(f,d){return colRef(col,{f:st.f,o:f,d:d||'asc',l:st.l})},
      limit:function(n){return colRef(col,{f:st.f,o:st.o,d:st.d,l:n})},
      doc:function(id){return docRef(col+'/'+(id||newId()))},
      add:async function(d){var r=docRef(col+'/'+newId());await r.set(d);return r},
      get:async function(){return QSnap(col,await rpc('q',{c:col,filters:st.f,ord:st.o,dir:st.d,lim:st.l}))},
      count:function(){return{get:async function(){var n=await rpc('qcount',{c:col,filters:st.f});return{data:function(){return{count:+n||0}}}}}},
      onSnapshot:function(cb,err){var alive=true,t=null,tE=null,tR=0,busy=false,again=false,cur=null,run=function(){if(busy){again=true;return}busy=true;
          rpc('q',{c:col,filters:st.f,ord:st.o,dir:st.d,lim:st.l}).then(function(rows){cur=(rows||[]).slice();tR=Date.now();clearTimeout(tE);tE=null;if(alive)cb(QSnap(col,rows))}).catch(function(e){cur=null;if(alive&&err)err(e)}).finally(function(){busy=false;if(again){again=false;run()}})};
        run();var un=chOn(col,function(pl){
          /* 1.81.7: ถ้าคำนวณผลจากแถวที่ realtime ส่งมาได้ตรงกับเซิร์ฟเวอร์ 100% → อัปเดตในเครื่องเลย ไม่ต้องค้นทั้งคอลเลกชันใหม่
             กรณีอื่นทั้งหมด (ลบ, รีเฟรช 90 วิ, กำลังโหลด, เรียงด้วยข้อความ, ค่าเท่ากัน, หน้าเต็ม ฯลฯ) → ค้นใหม่แบบเดิมทุกอย่าง */
          if(!pl||pl._re||busy||t||!cur||!INC.ok[col]||!INC.apply(col,st,cur,pl,Date.now()-tR<3000)){clearTimeout(t);t=setTimeout(function(){t=null;run()},400);return}
          clearTimeout(tE);tE=setTimeout(function(){tE=null;if(alive&&cur&&!t&&!busy)cb(QSnap(col,cur.slice()))},400)});
        return function(){alive=false;clearTimeout(t);clearTimeout(tE);un()}}};
    return q}
  // ---------- ทรานแซกชัน / batch ----------
  async function runTransaction(fn,opts){var last=null,lim=opts&&opts.maxAttempts===1?1:6;
    for(var k=0;k<lim;k++){var reads={},ops=[];
      var tx={get:async function(ref){var s=await ref.get();reads[ref.path]=s._v;return s},
        expect:function(ref,s){if(!ref||!s||!s.exists||s.ref?.path!==ref.path||!Number.isSafeInteger(Number(s._v))||Number(s._v)<1)throw Error('invalid-snapshot');reads[ref.path]=Number(s._v);return s},
        set:function(ref,d,o){ops.push({t:'set',p:ref.path,d:clean(d),m:!!(o&&o.merge)});return tx},
        update:function(ref,d){ops.push({t:'update',p:ref.path,d:clean(d)});return tx},
        delete:function(ref){ops.push({t:'delete',p:ref.path});return tx}};
      var out=await fn(tx);
      try{await seasonWrite(Object.keys(reads).map(function(p){return{p:p,v:reads[p]}}),ops);return out}
      catch(e){last=e;if(e.code!=='aborted')throw e;await new Promise(function(r){setTimeout(r,80+Math.random()*250*(k+1))})}}
    throw last}
  function batch(){var ops=[];var b={set:function(r,d,o){ops.push({t:'set',p:r.path,d:clean(d),m:!!(o&&o.merge)});return b},update:function(r,d){ops.push({t:'update',p:r.path,d:clean(d)});return b},
    delete:function(r){ops.push({t:'delete',p:r.path});return b},commit:function(){return ops.length?write(ops):Promise.resolve()}};return b}
  var FS={doc:docRef,collection:function(c){return colRef(c)},runTransaction:runTransaction,batch:batch,settings:function(){},enablePersistence:function(){return Promise.resolve()}};
  // ---------- Realtime Database จำลอง (ลอบบี้รวม: ตำแหน่ง/แชท/คำท้า/ของที่ยึด) ----------
  // hub/rN/p → Realtime presence (หลุดแล้วหายเองแทน onDisconnect) · hub/rN/c → docs hubc/rN/m · hubx/A → docs hubx/A/f · hubloot/A → docs hubloot/A/k
  function pushId(){var t=Date.now().toString(36);while(t.length<9)t='0'+t;var a='0123456789abcdefghijklmnopqrstuvwxyz',r=new Uint8Array(8),s='';crypto.getRandomValues(r);for(var i=0;i<8;i++)s+=a[r[i]%36];return t+s}
  function rmap(path){var s=String(path||'').replace(/^\/+|\/+$/g,'').split('/'),n=s.length,ok=function(x){return /^[\w-]{1,128}$/.test(x||'')};
    if(s[0]==='.info')return{k:'info',w:s[1]};
    if(s[0]==='hub'&&/^r\d{1,2}$/.test(s[1]||'')){if(s[2]==='p'){if(n===3)return{k:'pres',room:s[1]};if(n===4&&ok(s[3]))return{k:'presLeaf',room:s[1],key:s[3]}}
      if(s[2]==='c'){if(n===3)return{k:'col',col:'hubc/'+s[1]+'/m'};if(n===4&&ok(s[3]))return{k:'leaf',p:'hubc/'+s[1]+'/m/'+s[3]}}}
    if((s[0]==='hubx'||s[0]==='hubloot')&&ok(s[1])){var sub=s[0]==='hubx'?'f':'k';if(n===2)return{k:'col',col:s[0]+'/'+s[1]+'/'+sub};if(n===3&&ok(s[2]))return{k:'leaf',p:s[0]+'/'+s[1]+'/'+sub+'/'+s[2]}}
    return{k:'no',path:s.join('/')}}
  function rsnap(key,v){v=v==null?null:clone(v);return{key:key,val:function(){return v},exists:function(){return v!=null},child:function(k){var x=v&&v[k];return rsnap(k,x)}}}
  function colObj(qs){var o=null;qs.docs.forEach(function(d){(o=o||{})[d.id]=d.data()});return o}
  var RM={};
  function room(r){var R=RM[r];if(R)return R;R=RM[r]={subs:[],mine:null,state:{},pk:{},bc:{},synced:false,joined:false,w:[],lt:0,gen:0};hubBuild(R,r);return R}
  function hubBuild(R,r){if(!window.__SB_AUTH_VALID())return;var ch=sb.channel('hub-'+r+':'+(++R.gen),{config:{presence:{key:me},broadcast:{self:false}}});R.ch=ch;R.joined=false;
    ch.on('presence',{event:'sync'},function(){if(R.ch!==ch)return;var st=ch.presenceState(),o={};for(var k in st){var a=st[k]||[],best=null;a.forEach(function(m){if(m&&m.d&&(!best||(+m.d.hb||0)>=(+best.hb||0)))best=m.d});if(best)o[k]=best}
      R.pk=o;R.synced=true;hubEmit(R);var w=R.w;R.w=[];w.forEach(function(f){f()})})
      .on('presence',{event:'join'},function(e){if(R.ch===ch&&e&&e.key!==me&&R.mine)setTimeout(function(){hubSay(R,1)},200+Math.random()*600)})
      .on('presence',{event:'leave'},function(e){if(R.ch===ch&&e&&e.key&&e.key!==me){delete R.bc[e.key];hubSoon(R)}})
      .on('broadcast',{event:'st'},function(m){if(R.ch!==ch)return;var v=m&&m.payload;if(!v||!v.u||v.u===me)return;if(v.d==null)delete R.bc[v.u];else R.bc[v.u]={d:v.d,t:Date.now()};hubSoon(R)})
      .on('broadcast',{event:'hc'},function(m){if(R.ch!==ch)return;var v=m&&m.payload;if(!v||!v.id||!v.d||v.u===me)return;chDeliver('hubc/'+r+'/m',{eventType:'INSERT',new:{id:v.id,data:v.d}})})
      .subscribe(function(st){if(R.ch!==ch||R.dead)return;if(st==='SUBSCRIBED'){R.joined=true;R.tr=0;clearTimeout(R.rt);if(R.mine){R.lt=0;hubTrack(R,1);hubSay(R,1)}}
        else if(BAD[st]){R.joined=false;R.tr=(R.tr||0)+1;clearTimeout(R.rt);if(document.visibilityState==='hidden')return;var wait=Math.max(rtBackoff(st,R.tr),Math.max(0,CB.until-Date.now()));R.rt=setTimeout(function(){if(!R.dead&&!R.joined&&R.ch===ch&&document.visibilityState!=='hidden')hubRe(R,r)},wait)}})}
  function hubRe(R,r,now){if(R.dead)return;var old=R.ch;R.ch=null;try{sb.removeChannel(old)}catch(e){}hubBuild(R,r)}
  /* รวมสถานะ: รายชื่อจาก presence + ตำแหน่งล่าสุดจาก broadcast (เลือกอันที่ hb ใหม่กว่า) */
  function hubEmit(R){var o={},now=Date.now(),k;for(k in R.pk)o[k]=R.pk[k];
    for(k in R.bc){var b=R.bc[k];if(!o[k]&&now-b.t>60000){delete R.bc[k];continue}if(!o[k]||(+b.d.hb||0)>=(+o[k].hb||0))o[k]=b.d}
    if(R.mine)o[me]=R.mine;R.state=o;R.subs.slice().forEach(function(f){try{f(rsnap('p',o))}catch(e){}})}
  function hubSoon(R){if(R.et)return;R.et=setTimeout(function(){R.et=0;hubEmit(R)},120)}
  function hubSay(R,force){if(!R.joined||!R.ch)return;var now=Date.now();if(!force&&now-(R.st||0)<180){if(!R.sq)R.sq=setTimeout(function(){R.sq=0;hubSay(R,1)},200);return}R.st=now;
    try{R.ch.send({type:'broadcast',event:'st',payload:{u:me,d:R.mine}}).catch(function(){})}catch(e){}}
  function hubTrack(R,force){if(!R.joined||!R.ch)return;var now=Date.now(),gap=25000;
    if(force||now-R.lt>=gap){R.lt=now;clearTimeout(R.tq);R.tq=0;var ch=R.ch,d=R.mine;presCall('hub:'+R.gen,function(){return d?ch.track({d:R.mine||d}):ch.untrack()})}
    else if(!R.tq)R.tq=setTimeout(function(){R.tq=0;hubTrack(R,1)},gap-(now-R.lt)+50)}
  function roomFree(r){var R=RM[r];if(R&&!R.subs.length&&!R.mine&&!R.w.length){R.dead=true;clearTimeout(R.rt);clearTimeout(R.tq);try{sb.removeChannel(R.ch)}catch(e){}delete RM[r]}}
  function roomRel(r){setTimeout(function(){roomFree(r)},8000)}
  function roomState(r){var R=room(r);return new Promise(function(res){var fin=function(){clearTimeout(t);res(R.state);roomRel(r)};if(R.synced)return fin();var t=setTimeout(function(){var i=R.w.indexOf(fin);if(i>=0)R.w.splice(i,1);res(R.state);roomRel(r)},3000);R.w.push(fin)})}
  function leafNudge(p,cd){var m=/^hubc\/(r\d{1,2})\/m\/([^\/]+)$/.exec(p);if(m&&cd){var col='hubc/'+m[1]+'/m',id=m[2];chDeliver(col,{eventType:'INSERT',new:{id:id,data:cd}});var R=RM[m[1]];if(R&&R.joined&&R.ch)try{R.ch.send({type:'broadcast',event:'hc',payload:{u:me,id:id,d:cd}}).catch(function(){})}catch(e){}return}if(/^(hubx|hubloot)\//.test(p)&&ROOMX&&ROOMX.poke)ROOMX.poke(parentOf(p))}
  var LST=[];
  function rref(path,qq){path=String(path||'').replace(/^\/+|\/+$/g,'');var M=rmap(path),key=path.split('/').pop();qq=qq||{};
    var nope=function(){return Promise.reject(new Error('ไม่รองรับบน Supabase: '+path))};
    var r={key:key,path:path,
      child:function(k){return rref(path+'/'+k)},
      orderByChild:function(f){return rref(path,{o:f,l:qq.l})},
      limitToLast:function(n){return rref(path,{o:qq.o,l:n})},
      onDisconnect:function(){return{remove:function(){return Promise.resolve()},set:function(){return Promise.resolve()},cancel:function(){return Promise.resolve()}}},
      set:function(v){
        if(M.k==='presLeaf'){if(M.key!==me)return nope();var R=room(M.room);R.mine=v==null?null:clean(v);if(!R.mine){if(R.joined){try{R.ch.send({type:'broadcast',event:'st',payload:{u:me,d:null}}).catch(function(){})}catch(e){}var ch0=R.ch;presCall('hub:'+R.gen,function(){return ch0.untrack()})}roomRel(M.room);return Promise.resolve()}hubSay(R);hubTrack(R);hubSoon(R);return Promise.resolve()}
        if(M.k==='leaf'){var cd=v==null?null:clean(v);var pr=v==null?write([{t:'delete',p:M.p}]):write([{t:'set',p:M.p,d:cd,m:false}]);return pr.then(function(res){leafNudge(M.p,cd);return res})}
        if(M.k==='col'&&v==null)return colRef(M.col).get().then(function(qs){var ops=qs.docs.map(function(d){return{t:'delete',p:M.col+'/'+d.id}});return ops.length?write(ops):null});
        return nope()},
      update:function(d){if(M.k==='leaf'){var cd=clean(d);return write([{t:'set',p:M.p,d:cd,m:true}]).then(function(res){leafNudge(M.p,null);return res})}if(M.k==='presLeaf'){var R=RM[M.room];return r.set(Object.assign({},R&&R.mine||{},d))}return nope()},
      remove:function(){return r.set(null)},
      push:function(d){if(M.k!=='col')return nope();var id=pushId(),c=rref(path+'/'+id),pr=d===undefined?Promise.resolve():c.set(d);c.then=pr.then.bind(pr);c.catch=pr.catch.bind(pr);return c},
      once:function(ev){
        if(M.k==='info')return Promise.resolve(rsnap(M.w,M.w==='connected'?true:off));
        if(M.k==='pres')return roomState(M.room).then(function(o){return rsnap(key,Object.keys(o).length?o:null)});
        if(M.k==='presLeaf')return roomState(M.room).then(function(o){return rsnap(key,o[M.key])});
        if(M.k==='leaf')return docRef(M.p).get().then(function(s){return rsnap(key,s.exists?s.data():null)});
        if(M.k==='col'){var q=colRef(M.col);if(qq.o)q=q.orderBy(qq.o,'desc');if(qq.l)q=q.limit(qq.l);return q.get().then(function(qs){return rsnap(key,colObj(qs))})}
        return nope()},
      on:function(ev,f){var un=function(){};
        if(M.k==='info'){var v=M.w==='connected'?true:off;setTimeout(function(){f(rsnap(M.w,v))},0)}
        else if(M.k==='pres'&&ev==='value'){var R=room(M.room);R.subs.push(f);if(R.synced)setTimeout(function(){f(rsnap(key,R.state))},0);un=function(){var i=R.subs.indexOf(f);if(i>=0)R.subs.splice(i,1);roomRel(M.room)}}
        else if(M.k==='leaf'&&ev==='value')un=docRef(M.p).onSnapshot(function(s){f(rsnap(key,s.exists?s.data():null))});
        else if(M.k==='col'&&ev==='value')un=colRef(M.col).onSnapshot(function(qs){f(rsnap(key,colObj(qs)))});
        else if(M.k==='col'&&ev==='child_added'){var alive=true,seen={},emit=function(id,v){if(!alive||seen[id])return;seen[id]=1;f(rsnap(id,v))};
          var q=colRef(M.col);if(qq.o)q=q.orderBy(qq.o,'desc');q=q.limit(qq.l||100);
          var pull=function(){q.get().then(function(qs){qs.docs.slice().reverse().forEach(function(d){emit(d.id,d.data())})}).catch(function(){})};
          var u2=chOn(M.col,function(pl){if(pl&&pl._re)return pull();if(pl.eventType==='INSERT'&&pl.new&&pl.new.data)emit(pl.new.id,pl.new.data)});
          pull();
          un=function(){alive=false;u2()}}
        LST.push({p:path,e:ev,f:f,un:un});return f},
      off:function(ev,f){for(var i=LST.length-1;i>=0;i--){var x=LST[i];if(x.p===path&&(!ev||x.e===ev)&&(!f||x.f===f)){try{x.un()}catch(e){}LST.splice(i,1)}}}};
    return r}
  var RT={ref:function(p){return rref(p)},goOnline:function(){},goOffline:function(){}};
  window.firebase=window.firebase||{};
  window.firebase.firestore=function(){return FS};
  window.firebase.firestore.FieldValue={delete:function(){return null},serverTimestamp:function(){return snow()}};
  window.firebase.database=function(){return RT};
  // ---------- คอลเลกชันพิเศษที่เกมเดิมทำผ่านตัวเชื่อม ----------
  function accountsColl(){var c=colRef('accounts');
    async function getAll(){
      var rows=await rpc('q',{c:'accounts',filters:[],ord:null,dir:'asc',lim:5000});
      if(Array.isArray(rows)&&rows.length===1000){
        var map={},out=[];
        rows.forEach(function(r){if(r&&r.id&&!map[r.id]){map[r.id]=1;out.push(r)}});
        var extra=await Promise.allSettled([
          rpc('q',{c:'accounts',filters:[],ord:null,dir:'desc',lim:1000}),
          rpc('q',{c:'accounts',filters:[],ord:'seen',dir:'desc',lim:1000}),
          rpc('q',{c:'accounts',filters:[],ord:'reg',dir:'desc',lim:1000})
        ]);
        extra.forEach(function(res){
          if(res.status==='fulfilled'&&Array.isArray(res.value)){
            res.value.forEach(function(r){if(r&&r.id&&!map[r.id]){map[r.id]=1;out.push(r)}});
          }
        });
        return QSnap('accounts',out);
      }
      return QSnap('accounts',rows);
    }
    return{get:getAll,orderBy:c.orderBy,limit:c.limit,where:c.where,doc:c.doc,count:c.count,
    onSnapshot:function(cb,err){var run=function(){c.count().get().then(function(s){var n=s.data().count;cb({size:n,docs:[],empty:!n})}).catch(err||function(){})};run();var t=setInterval(run,600000);return function(){clearInterval(t)}}}}
  function arenaColl(){var lim=60,q=function(){return colRef('arena').orderBy('fame','desc').limit(lim)};var api={orderBy:function(){return api},limit:function(n){lim=Number.isFinite(Number(n))?Math.max(1,Math.min(100,Math.floor(Number(n)))):60;return api},get:function(){return q().get()},
    onSnapshot:function(cb,err){var last=0,run=function(){last=Date.now();q().get().then(cb).catch(err||function(){})};run();var t=setInterval(function(){var onA=false;try{onA=(typeof tab!=='undefined'&&tab==='arena')}catch(e){}if((onA&&Date.now()-last>90000)||Date.now()-last>1200000)run()},15000);return function(){clearInterval(t)}}};return api}
  function mkDb(){return{doc:function(p){return docRef(p)},collection:function(p){if(p==='accounts')return accountsColl();if(p==='arena')return arenaColl();return colRef(p)},runTransaction:runTransaction,batch:batch}}
  function isDevUid(u){return !!window.GAME_OWNER_UID&&u===window.GAME_OWNER_UID}
  function isAdminUid(u){return Array.isArray(window.GAME_ADMIN_UIDS)&&window.GAME_ADMIN_UIDS.indexOf(u)>=0}
  function mkUser(){return{id:async function(){return uid()},isDev:async function(){return isDevUid(uid())},isAdmin:async function(){return !isDevUid(uid())&&isAdminUid(uid())},isOwner:async function(){var u=uid();return isDevUid(u)||isAdminUid(u)},canEdit:async function(){var u=uid();return isDevUid(u)||isAdminUid(u)},can:async function(){return true}}}
  // ---------- ผู้เล่นออนไลน์ & แชทสด (Realtime presence/broadcast) ----------
  function mkRoom(){var pres={},sent='',pending=null,op=0,synced=false,peersCb=[],chatCb=[],rxCb=[],gchatCb=[],sesCb=[],sesInfo=null,pendClaim=0,pendAsk=0,killed=false,ch=null,gen=0,rt=null,et=null,ht=null,untr=false,buildAt=0,sesCh=null,sesConn=false,sesEver=false,sesRt=null,sesTr=0,sesAt=0,gCh=null,gGid=null,gConn=false,gRt=null,gTr=0,gAt=0;
    // Presence is one account per key, not one tab. A play tab takes priority
    // over that account's title/watch tab. Unknown/malformed state is not a player.
    var norm=function(p){var o=Object.assign({},p||{});delete o.g;if(o.st!=='play'&&o.st!=='watch')delete o.st;return o};
    var online=function(){return typeof navigator==='undefined'||navigator.onLine!==false};
    var aliveRoom=function(){return !killed&&window.__SB_AUTH_VALID()&&online()};
    var connected=function(){if(!conn||!ch||!aliveRoom())return false;try{return !sb.realtime||typeof sb.realtime.isConnected!=='function'||sb.realtime.isConnected()}catch(e){return false}};
    var readyRoom=function(){return connected()&&synced};
    var resetPresence=function(){synced=false;sent='';pending=null;op++};
    var emitSes=function(msg){if(killed)return;sesCb.slice().forEach(function(f){try{f(msg)}catch(e){}})};
    var emitNow=function(){var ready=readyRoom(),st=ready?ch.presenceState():{},peers=[];
      Object.keys(st||{}).forEach(function(k){var a=Array.isArray(st[k])?st[k]:[],best=null,rank=-1,t=-1;
        a.forEach(function(x){if(!x||!x.p||typeof x.p!=='object')return;var p=norm(x.p),r=p.st==='play'?2:p.st==='watch'?1:0,ts=+x.t||0;if(r>rank||(r===rank&&ts>=t)){rank=r;t=ts;best=p}});
        if(best)peers.push({peer:k,isMe:k===me,kind:'viewer',presence:best})});
      // Never synthesize our own entry; wait for the server's real presence state.
      peersCb.slice().forEach(function(f){try{f({peers:peers,ready:ready})}catch(e){}})};
    var emit=function(now){if(now){clearTimeout(et);et=null;emitNow();return}if(et)return;et=setTimeout(function(){et=null;emitNow()},350)};
    var track=function(force){if(!connected()||document.visibilityState==='hidden'||untr||!pres.st)return;var j=JSON.stringify(pres);
      if(pending===j||(!force&&j===sent))return;var c0=ch,id=++op,body=Object.assign({},pres);pending=j;
      // The shared rate limiter is retained. Only count a track as sent after
      // its ack succeeds; retry failures through the EXISTING watchdog.
      presCall('room',async function(){if(c0!==ch||id!==op)return;
        if(!connected()||document.visibilityState==='hidden'||untr){pending=null;return}
        var ok=false;try{ok=(await c0.track({p:body,t:snow()}))==='ok'}catch(e){}
        if(c0!==ch||id!==op)return;pending=null;sent=ok?j:''});
    };
    var pausePresence=function(){if(!connected()||document.visibilityState!=='hidden'||untr)return;untr=true;sent='';pending=null;
      var c0=ch,id=++op;presCall('room',async function(){if(c0!==ch||id!==op||!connected()||document.visibilityState!=='hidden'||!untr)return;try{await c0.untrack()}catch(e){}});
    };
    var sendClaim=function(fresh){if(killed||window.__SES_KICKED||!sesInfo)return;if(sesConn&&sesCh){pendClaim=0;try{sesCh.send({type:'broadcast',event:'ses_claim',payload:{u:me,s:sesInfo.s,t:sesInfo.t,fresh:fresh?1:0,reply:0}}).catch(function(){})}catch(e){}}else{pendClaim=fresh?2:1;if(!sesCh)sesBuild()}};
    var sendAsk=function(){if(killed||window.__SES_KICKED||!sesInfo)return;if(sesConn&&sesCh){pendAsk=0;try{sesCh.send({type:'broadcast',event:'ses_ask',payload:{u:me,s:sesInfo.s,t:sesInfo.t}}).catch(function(){})}catch(e){}}else{pendAsk=1;if(!sesCh)sesBuild()}};
    var sesBuild=function(){if(killed||window.__SES_KICKED||!me)return;if(sesCh){try{sb.removeChannel(sesCh)}catch(e){}sesCh=null}sesConn=false;sesAt=Date.now();
      var sx=sb.channel('ses:'+me,{config:{broadcast:{self:false}}});sesCh=sx;
      sx.on('broadcast',{event:'ses_claim'},function(m){if(sesCh!==sx||killed)return;var v=m&&m.payload;if(!v||v.u!==me||!sesInfo||!v.s||v.s===sesInfo.s)return;emitSes({u:v.u,s:v.s,t:+v.t||0,fresh:!!v.fresh,reply:!!v.reply,via:'bc'})})
        .on('broadcast',{event:'ses_ask'},function(m){if(sesCh!==sx||killed||window.__SES_KICKED)return;var v=m&&m.payload;if(!v||v.u!==me||!sesInfo||!v.s||v.s===sesInfo.s)return;var vt=+v.t||0;
          if(sesInfo.t>vt||(sesInfo.t===vt&&String(sesInfo.s)>String(v.s))){try{sx.send({type:'broadcast',event:'ses_claim',payload:{u:me,s:sesInfo.s,t:sesInfo.t,fresh:0,reply:1}}).catch(function(){})}catch(e){}}})
        .subscribe(function(st){if(sesCh!==sx||killed)return;if(st==='SUBSCRIBED'){var wasDown=sesEver;sesConn=true;sesEver=true;sesTr=0;clearTimeout(sesRt);
            if(pendClaim){var fr=pendClaim===2;pendClaim=0;sendClaim(fr)}
            else if(wasDown&&sesInfo){sendAsk()}
            if(pendAsk){pendAsk=0;sendAsk()}}
          else if(BAD[st]){sesConn=false;sesAt=0;sesTr=(sesTr||0)+1;clearTimeout(sesRt);if(document.visibilityState==='hidden'||killed)return;var w2=Math.max(rtBackoff(st,sesTr),Math.max(0,CB.until-Date.now()));sesRt=setTimeout(function(){if(!sesConn&&!killed&&sesCh===sx&&document.visibilityState!=='hidden'){sesBuild()}},w2)}})};
    var gPend=[];
    var gBuild=function(){if(killed||window.__SES_KICKED||!gGid)return;if(gCh){try{sb.removeChannel(gCh)}catch(e){}gCh=null}gConn=false;gAt=Date.now();
      var gid0=gGid,gx=sb.channel('gchat:'+gid0,{config:{broadcast:{self:false}}});gCh=gx;
      gx.on('broadcast',{event:'gchat'},function(m){if(gCh!==gx||killed)return;var v=m&&m.payload;if(!v||v.u===me||v.g!==gid0)return;gchatCb.forEach(function(f){try{f({isMe:false,gid:v.g,data:v.d})}catch(e){}})})
        .subscribe(function(st){if(gCh!==gx||killed)return;if(st==='SUBSCRIBED'){gConn=true;gTr=0;clearTimeout(gRt);if(gPend.length){var q0=gPend.splice(0);q0.forEach(function(it){if(it.g===gid0&&gCh===gx&&gConn)try{gx.send({type:'broadcast',event:'gchat',payload:{u:me,g:it.g,d:it.d}}).catch(function(){})}catch(e){}})}}
          else if(BAD[st]){gConn=false;gAt=0;gTr=(gTr||0)+1;clearTimeout(gRt);if(document.visibilityState==='hidden'||killed)return;var w3=Math.max(rtBackoff(st,gTr),Math.max(0,CB.until-Date.now()));gRt=setTimeout(function(){if(!gConn&&!killed&&gCh===gx&&gGid===gid0&&document.visibilityState!=='hidden')gBuild()},w3)}})};
    var joinGuild=function(gid){gid=gid?String(gid):null;if(gid===gGid){if(gid&&!gCh&&!killed)gBuild();return}gGid=gid;gConn=false;gTr=0;gPend=[];clearTimeout(gRt);if(gCh){try{sb.removeChannel(gCh)}catch(e){}gCh=null}if(gGid&&!killed&&!window.__SES_KICKED)gBuild()};
    var emitGuild=async function(gid,d){if(killed||window.__SES_KICKED||!gid)return;gid=String(gid);if(gGid!==gid)joinGuild(gid);if(gConn&&gCh)await gCh.send({type:'broadcast',event:'gchat',payload:{u:me,g:gid,d:d}});else{gPend.push({g:gid,d:d});if(gPend.length>5)gPend.shift()}};
    var wt=null;
    var killAll=function(){if(killed)return;killed=true;conn=false;resetPresence();emit(true);sesConn=false;gConn=false;clearTimeout(rt);clearTimeout(et);clearTimeout(ht);clearTimeout(sesRt);clearTimeout(gRt);clearInterval(wt);
      try{if(gCh){sb.removeChannel(gCh);gCh=null}}catch(e){}
      try{if(sesCh){sb.removeChannel(sesCh);sesCh=null}}catch(e){}
      try{if(ch){ch.untrack().catch(function(){});sb.removeChannel(ch);ch=null}}catch(e){}
      for(var k in PO){try{PO[k].dead=true;clearTimeout(PO[k].t)}catch(e){}delete PO[k]}
      for(var c in CH){try{CH[c].dead=true;clearTimeout(CH[c].rt);if(CH[c].ch)sb.removeChannel(CH[c].ch)}catch(e){}delete CH[c]}
      for(var r in RM){try{RM[r].dead=true;clearTimeout(RM[r].rt);clearTimeout(RM[r].tq);if(RM[r].ch){RM[r].ch.untrack().catch(function(){});sb.removeChannel(RM[r].ch)}}catch(e){}delete RM[r]}};
    document.addEventListener('visibilitychange',function(){clearTimeout(ht);if(killed||window.__SES_KICKED||swd)return;
      if(document.visibilityState==='hidden'){ht=setTimeout(pausePresence,300000)}
      else{var was=untr;untr=false;if(was){sent='';pending=null;op++}if(ROOMX&&ROOMX.fix)ROOMX.fix();emit(true)}
    });
    window.addEventListener('offline',function(){if(killed)return;conn=false;resetPresence();emit(true)});
    var build=function(){if(!aliveRoom())return;var old=ch;ch=null;conn=false;resetPresence();emit(true);
      if(old)try{sb.removeChannel(old)}catch(e){}buildAt=Date.now();
      var x=sb.channel('room',{config:{presence:{key:me},broadcast:{self:false}}});ch=x;gen++;
      x.on('presence',{event:'sync'},function(){if(ch!==x||killed)return;synced=true;
        // A successful previous track with a later server state missing this uid
        // is dirty again; the existing watchdog will restore it.
        if(connected()&&!untr&&sent&&!pending&&!Object.prototype.hasOwnProperty.call(x.presenceState()||{},me))sent='';
        emit(false)})
        .on('broadcast',{event:'chat'},function(m){if(ch!==x||killed)return;var v=m&&m.payload;if(!v||v.u===me)return;chatCb.forEach(function(f){try{f({isMe:false,sameTab:false,data:v.d})}catch(e){}})})
        .on('broadcast',{event:'chatrx'},function(m){if(ch!==x||killed)return;var v=m&&m.payload;if(!v||v.u===me)return;rxCb.forEach(function(f){try{f({isMe:false,sameTab:false,data:v.d})}catch(e){}})})
        .on('broadcast',{event:'poke'},function(m){if(ch!==x||killed)return;var v=m&&m.payload;if(!v||v.u===me||!v.c)return;chDeliver(v.c,{_re:1})})
        .subscribe(function(s){if(ch!==x||killed)return;
          if(s==='SUBSCRIBED'){conn=true;rtr=0;clearTimeout(rt);rt=null;sent='';pending=null;op++;track(1);emit(true)}
          else if(BAD[s]){conn=false;resetPresence();emit(true);
            if(rt||document.visibilityState==='hidden'||!aliveRoom())return;
            rtr++;var wait=Math.max(rtBackoff(s,rtr),Math.max(0,CB.until-Date.now()));
            rt=setTimeout(function(){rt=null;if(!connected()&&aliveRoom()&&ch===x&&document.visibilityState!=='hidden'){build()}},wait)
          }
        });
    };
    var rtr=0;build();
    // Same 30-second watchdog as before: no additional polling/heartbeat or DB IO.
    wt=setInterval(function(){if(aliveRoom()&&document.visibilityState==='visible'&&Date.now()>=CB.until){if(connected())track(0);else if(!rt&&ROOMX&&ROOMX.fix)ROOMX.fix()}},30000);
    ROOMX={fix:function(){if(!aliveRoom()||document.visibilityState==='hidden'||Date.now()<CB.until)return;var now0=Date.now();
      if(!connected()){if(conn){conn=false;resetPresence();emit(true)}if(!rt&&now0-buildAt>6000)build()}
      else if(!untr){track(0)}
      if(sesInfo&&!sesConn&&now0-sesAt>6000){sesTr=0;sesBuild()}if(gGid&&!gConn&&now0-gAt>6000){gTr=0;gBuild()}
    },poke:function(col){if(connected())try{ch.send({type:'broadcast',event:'poke',payload:{u:me,c:col}}).catch(function(){})}catch(e){}},kill:killAll};
    return{onPeers:function(f){peersCb.push(f);setTimeout(function(){if(!killed)emitNow()},0);return function(){var i=peersCb.indexOf(f);if(i>=0)peersCb.splice(i,1)}},on:function(t,f){if(t==='chat')chatCb.push(f);else if(t==='chatrx')rxCb.push(f);else if(t==='gchat')gchatCb.push(f);return function(){}},
      onSes:function(f){sesCb.push(f);return function(){var i=sesCb.indexOf(f);if(i>=0)sesCb.splice(i,1)}},
      claimSes:function(s,t,fresh){if(killed||window.__SES_KICKED)return;sesInfo={s:String(s),t:+t||snow()};if(!sesCh)sesBuild();sendClaim(!!fresh)},
      askSes:function(s,t){if(killed||window.__SES_KICKED)return;if(!sesInfo)sesInfo={s:String(s),t:+t||snow()};if(!sesCh)sesBuild();sendAsk()},
      joinGuild:joinGuild,emitGuild:emitGuild,poke:function(col){if(ROOMX&&ROOMX.poke)ROOMX.poke(col)},
      kill:killAll,
      presence:async function(p){pres=norm(p);track(0)},emit:async function(t,d){if((t==='chat'||t==='chatrx')&&connected())await ch.send({type:'broadcast',event:t,payload:{u:me,d:d}})},connected:connected,presenceReady:readyRoom}}
  // ---------- เข้าสู่ระบบ ----------
  function idEmail(id){return String(id||'').trim().toLowerCase()+IDD}
  function idOk(id){return /^[a-z0-9_]{4,16}$/.test(String(id||'').trim().toLowerCase())}
  function gkey(){try{return localStorage.getItem('pmu_gk')||'offline'}catch(e){return'offline'}}
  var bootU=null,selfAuth=0,swd=0,authKnown=false,frozen=0;
  function authIdentity(x){return x&&x.user&&x.user.id||null}
  function authMismatch(){return authIdentity(sess)!==bootU}
  window.__SB_AUTH_VALID=function(){return !swd&&!frozen&&!window.__SES_KICKED&&!authMismatch()};
  function haltIdentity(){if(frozen)return;frozen=1;
    try{Object.values(CH).forEach(function(c){c.dead=true;clearTimeout(c.rt)});Object.values(PO).forEach(function(c){c.dead=true;clearTimeout(c.t)});Object.values(RM).forEach(function(c){c.dead=true;clearTimeout(c.rt);c.ch=null});clearTimeout(PQ.t);PQ.q=[]}catch(e){}
    try{if(sb&&sb.removeAllChannels)Promise.resolve(sb.removeAllChannels()).catch(function(){})}catch(e){}try{window.__AUTH_FREEZE&&window.__AUTH_FREEZE()}catch(e){}try{if(ROOMX&&ROOMX.kill)ROOMX.kill()}catch(e){}try{window.GWAR&&window.GWAR.authFreeze&&window.GWAR.authFreeze()}catch(e){}}
  function endAuthAttempt(){selfAuth=Math.max(0,selfAuth-1);if(!selfAuth&&(frozen||authMismatch()))authSw()}
  function fbIdentity(){if(!DONE)return {state:"pending"};if(!authKnown||initErr||swd||frozen||window.__AUTHSW||authMismatch())return {state:"unavailable"};if(!sess)return {state:"guest"};return typeof me==="string"&&me.trim()?{state:"account",uid:me}:{state:"unavailable"}}
  function authSw(){if(swd)return;haltIdentity();swd=1;window.__AUTHSW=1;
    try{var d=document.createElement('div');d.id='authsw';d.setAttribute('style','position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.82);display:flex;align-items:center;justify-content:center;padding:24px;font-family:inherit');
      d.innerHTML='<div style="background:#1b1f2a;color:#fff;border-radius:14px;padding:20px;max-width:340px;text-align:center;box-shadow:0 8px 30px rgba(0,0,0,.5)"><div style="font-size:18px;font-weight:700;margin-bottom:8px">🔑 ไอดีของแท็บนี้เปลี่ยนไป</div><div style="font-size:14px;line-height:1.5;opacity:.9;margin-bottom:14px">มีการเปลี่ยนไอดีหรือออกจากระบบจากแท็บ/หน้าต่างอื่น แท็บนี้หยุดบันทึกแล้วเพื่อไม่ให้เซฟไปผิดไอดี · เซฟที่บันทึกไว้ยังเก็บอยู่ในเครื่อง</div><button style="width:100%;padding:12px;border:0;border-radius:10px;background:#f5b942;color:#000;font-weight:700;font-size:15px" onclick="location.reload()">โหลดเกมใหม่</button></div>';
      (document.body||document.documentElement).appendChild(d)}catch(e){}}
  function markPrev(){selfAuth++;try{if(!sess)localStorage.setItem('pmu_prev_anon',gkey())}catch(e){}}
  function emailOf(){return sess&&sess.user&&sess.user.email||''}
  async function fbLogin(){try{markPrev();var r=await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}});if(r.error)throw r.error}
    catch(e){say('เข้าสู่ระบบไม่สำเร็จ: '+((e&&(e.code||e.message))||'unknown'))}finally{endAuthAttempt()}}
  async function fbRegister(id,pw){if(!idOk(id))throw{code:'id/bad'};if(String(pw||'').length<6)throw{code:'auth/weak-password'};markPrev();try{
    var r=await sb.auth.signUp({email:idEmail(id),password:pw});
    if(r.error){var m=String(r.error.message||'');throw{code:/registered|exists|Database error|เจ้าของ/i.test(m)?'auth/email-already-in-use':/password/i.test(m)?'auth/weak-password':'auth/'+(r.error.code||'error')}}
    var reg=r.data&&r.data.session;if(!reg){var s2=await sb.auth.signInWithPassword({email:idEmail(id),password:pw});if(s2.error)throw{code:'auth/'+(s2.error.code||'error')};reg=s2.data&&s2.data.session}
    try{var raw=authIdentity(reg);if(raw&&authIdentity(sess)===raw){var u=await rpc('app_uid',{},false,raw);if(typeof u==='string'&&u&&authIdentity(sess)===raw)await rpc('tx',{reads:[],ops:[{t:'set',p:'accounts/'+u,d:{idn:String(id).trim().toLowerCase(),reg:new Date().toISOString()},m:true}]},false,raw)}}catch(e){}
    location.reload()}finally{endAuthAttempt()}}
  async function fbLoginPw(id,pw){if(!idOk(id))throw{code:'id/bad'};markPrev();try{
    var r=await sb.auth.signInWithPassword({email:idEmail(id),password:pw});
    if(r.error){/* บัญชีจาก Firebase เดิม: ให้ฟังก์ชันย้ายบัญชีตรวจรหัสกับระบบเดิมแล้วสร้างบัญชีใหม่ด้วยรหัสเดิม */
      var mv=null;try{mv=await sb.functions.invoke('migrate-account',{body:{kind:'pw',id:String(id).trim().toLowerCase(),pw:pw}})}catch(e){}
      if(mv&&mv.data&&mv.data.ok){r=await sb.auth.signInWithPassword({email:idEmail(id),password:pw});if(!r.error){location.reload();return}}
      throw{code:/invalid|credentials/i.test(String(r.error.message))?'auth/wrong-password':'auth/'+(r.error.code||'error')}}
    location.reload()}finally{endAuthAttempt()}}
  function fbEmail(){var e=emailOf();if(!e)return'';return e.slice(-IDD.length)===IDD?'ไอดี '+e.slice(0,-IDD.length):e}
  function fbProv(){if(!sess)return'';var e=emailOf();return e&&e.slice(-IDD.length)===IDD?'id':'google'}
  async function fbLogout(){selfAuth++;try{await sb.auth.signOut();location.reload()}catch(e){location.reload()}finally{endAuthAttempt()}}
  // ---------- นำเข้าข้อมูลจาก Firebase (เจ้าของเกมกดครั้งเดียว) ----------
  // นำเข้าเฉพาะไอดีที่เล่นจริง (เซฟคลาวด์ผ่านหอคอยชั้น 1 ขึ้นไป หรือมีชื่อบนบอร์ดหอคอย) · ไอดีที่สมัครแล้วไม่เล่นไม่ดึงมา
  var UIDC=['accounts','arena','arena_hits','stats','lobby','flags','gmem','redeem'];/* คอลเลกชันที่ชื่อเอกสาร = ไอดี */
  var ALLC=['meta','chat','feedback','codes','codesrc','mail','raid','bans','mutes','tower_s','arena_s','mkt','auc','guilds','tlog','dlog'];
  var SUBC={arena_in:['h'],inv:['in'],shops:['l','sold'],mkt_sold:['s'],ginv:['i'],raid_p:['p','got']};
  async function fbImport(log){await ready;if(!sess)throw new Error('ต้องเข้าสู่ระบบด้วย Google ก่อน');log=log||function(){};var st={docs:0,users:0,act:0,skip:0,calls:0};
    var call=async function(body){var d=null;for(var k=0;k<4;k++){st.calls++;var r=await sb.functions.invoke('fb-import',{body:body});d=r.data;
        if(!d&&r.error&&r.error.context&&r.error.context.json){try{d=await r.error.context.json()}catch(e){}}
        if(d&&d.ok)return d;if(d&&d.e&&!/5\d\d|UNAVAILABLE|DEADLINE|RESOURCE_EXHAUSTED|token/.test(d.e))throw new Error(d.e);await new Promise(function(r){setTimeout(r,1500*(k+1))})}
      throw new Error((d&&d.e)||'เรียกฟังก์ชันไม่สำเร็จ')};
    var listAll=async function(col,o){o=o||{};var page=null,par=[],ids=[],skip=false;do{var d=await call(Object.assign({act:'list',col:col,page:page},o));st.docs+=d.n;par=par.concat(d.parents||[]);ids=ids.concat(d.ids||[]);if(d.skip)skip=true;page=d.next}while(page);return{par:par,ids:ids,skip:skip}};
    var pool=async function(items,n,f){var i=0;await Promise.all(Array.from({length:Math.min(n,items.length)},async function(){while(i<items.length){var x=items[i++];await f(x)}}))};
    await call({act:'me'});log('ยืนยันเจ้าของเกมแล้ว');
    log('อ่านบอร์ดหอคอย…');var T=new Set((await listAll('tower',{meta:true})).ids);
    var uids=(await call({act:'cols',doc:'data/users'})).ids||[],A=new Set(T),n=0;A.add(window.GAME_OWNER_UID||'');
    log('ตรวจเซฟผู้เล่น '+uids.length+' ไอดี (ข้ามไอดีที่ยังไม่ผ่านหอคอยชั้น 1)');
    await pool(uids,4,async function(u){var r=await listAll('data/users/'+u,{minTower:1,force:T.has(u)||u===window.GAME_OWNER_UID});if(r.skip)st.skip++;else A.add(u);n++;if(n%25===0)log('เซฟผู้เล่น '+n+'/'+uids.length+' · เล่นจริง '+(A.size-1)+' · ข้าม '+st.skip)});
    var keep=Array.from(A).filter(Boolean);st.act=keep.length;log('ไอดีที่เล่นจริง '+keep.length+' · ไม่ดึงมา '+st.skip);
    var page=null;do{var d=await call({act:'users',page:page,keep:keep});st.users+=d.n;page=d.next}while(page);log('รายชื่อบัญชีสำหรับย้ายล็อกอิน '+st.users);
    for(var i=0;i<UIDC.length;i++){log('นำเข้า '+UIDC[i]+' … (รวม '+st.docs+' เอกสาร)');await listAll(UIDC[i],{keep:keep})}
    for(var j=0;j<ALLC.length;j++){log('นำเข้า '+ALLC[j]+' … (รวม '+st.docs+' เอกสาร)');await listAll(ALLC[j])}
    for(var c in SUBC){log('นำเข้า '+c+' … (รวม '+st.docs+' เอกสาร)');var par=(await listAll(c,{missing:true,keep:c==='raid_p'?undefined:keep})).par;
      if(c!=='raid_p')par=par.filter(function(pp){return A.has(pp.split('/')[1])});
      await pool(par,4,async function(pp){for(var k=0;k<SUBC[c].length;k++)await listAll(pp+'/'+SUBC[c][k])})}
    log('เสร็จแล้ว: ไอดีเล่นจริง '+st.act+' · ข้าม '+st.skip+' · เอกสาร '+st.docs+' · เรียก '+st.calls+' ครั้ง');return st}
  // ---------- เริ่มระบบ ----------
  var ready=(async function(){try{
    if(!window.supabase||!window.supabase.createClient)await load(SDK);
    sb=window.supabase.createClient(C.url,C.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'implicit'},realtime:{vsn:'1.0.0',params:{eventsPerSecond:20}}});
    window.SB=sb;
    var g=await sb.auth.getSession();sess=g.data&&g.data.session||null;if(g&&g.error&&!sess)throw g.error;authKnown=true;bootU=sess&&sess.user&&sess.user.id||null;
    sb.auth.onAuthStateChange(function(ev,s){sess=s||null;try{if(!authMismatch()&&!frozen&&s&&s.access_token)sb.realtime.setAuth(s.access_token)}catch(e){}
      /* 1.81.8: ไอดีของแท็บนี้ถูกเปลี่ยน/ออกจากระบบจากแท็บอื่น (หรือเซสชันหมดอายุถาวร) → หยุดบันทึก + ให้โหลดใหม่ กันเซฟผิดไอดี */
      try{if(authMismatch()){haltIdentity();if(!selfAuth)authSw()}}catch(e){}});
    if(!sess){DONE=true;return null}/* Guest: ไม่เชื่อมฐานข้อมูล เซฟอยู่ในเครื่อง */
    try{sb.realtime.setAuth(sess.access_token)}catch(e){}
    /* ล็อกอิน Google ครั้งแรก: จับคู่กับบัญชี Firebase เดิมด้วยอีเมล (ถ้ามี) */
    try{if(fbProv()==='google'&&!localStorage.getItem('sb_mv_'+sess.user.id)){var mv=await sb.functions.invoke('migrate-account',{body:{kind:'google'}});if(mv&&mv.data)localStorage.setItem('sb_mv_'+sess.user.id,'1');
      /* เจ้าของเกม: ยืนยันกับบัญชีเดิมแล้วผูก uid ผู้พัฒนา (ลองครั้งเดียวต่อบัญชี จนได้คำตอบแน่นอน) */
      if(mv&&mv.data&&mv.data.e==='none'&&!localStorage.getItem('sb_me_'+sess.user.id)){var me0=await sb.functions.invoke('fb-import',{body:{act:'me'}}),dd=me0.data;
        if(!dd&&me0.error&&me0.error.context&&me0.error.context.json){try{dd=await me0.error.context.json()}catch(e){}}
        if(dd&&(dd.ok||/owner|mapped/.test(dd.e||'')))localStorage.setItem('sb_me_'+sess.user.id,'1')}}}catch(e){}
    me=await rpcInit('app_uid');if(typeof me!=='string'||!me.trim())throw Error('identity-unresolved');
    try{var t0=Date.now(),sv=await rpc('server_ms',{},true);off=+sv-Math.round((Date.now()+t0)/2)}catch(e){}
    DONE=true;return{db:mkDb(),user:mkUser(),room:mkRoom(),downloads:null};
  }catch(e){console.warn('Supabase init failed',e);initErr=true;window.__SB_OUTAGE=1;DONE=true;showOutageBanner();return null}})();
  var initErr=false;
  function showOutageBanner(){try{
    var put=function(){
      var m=document.getElementById('tmenu'),e=document.getElementById('outg');
      if(e)return;
      e=document.createElement('div');e.id='outg';
      if(m){e.style.cssText='margin:0 0 8px;padding:10px 12px;border-radius:10px;border:1px solid #c0283a;background:rgba(120,14,28,.45);font-size:13px;line-height:1.5;color:#fff';m.insertBefore(e,m.firstChild)}
      else{e.style.cssText='position:fixed;left:8px;right:8px;top:calc(env(safe-area-inset-top,0px) + 8px);z-index:99998;max-width:520px;margin:0 auto;padding:10px 12px;border-radius:10px;border:1px solid #c0283a;background:rgba(40,8,14,.95);font-size:13px;line-height:1.5;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.6)';e.dataset.fx='1';(document.body||document.documentElement).appendChild(e)}
      e.innerHTML='<b>⚠️ เซิร์ฟเวอร์กำลังรีสตาร์ทหรือขัดข้องชั่วคราว</b><br>เซฟบนเซิร์ฟเวอร์ของคุณยังอยู่ครบ ไม่ได้หาย · <b>อย่าเพิ่งเริ่มเกมใหม่หรือสมัครซ้ำ</b> รอประมาณ 1–2 นาทีแล้วกดลองเชื่อมต่อใหม่<br><button class="btn" style="width:100%;margin-top:6px;padding:9px;border:0;border-radius:8px;background:#f5b942;color:#000;font-weight:700;cursor:pointer" onclick="location.reload()">🔄 ลองเชื่อมต่อใหม่</button>'};
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(put,300)});
    else setTimeout(put,300);
    setTimeout(put,1800);
    if(window.OUTG&&typeof OUTG.chk==='function')setTimeout(function(){OUTG.chk()},400);
  }catch(x){}}
  window.claude={fb:true,sb:true,use:async function(n){var x=await ready;return x&&x[n]||null},fbAnon:function(){return !sess},fbOutage:function(){return initErr||Date.now()<CB.until},fbEmail:fbEmail,fbProv:fbProv,fbRegister:fbRegister,fbLoginPw:fbLoginPw,fbIdOk:idOk,fbUid:function(){return uid()||''},fbLogin:fbLogin,fbLogout:fbLogout,
    fbDone:function(){return DONE},fbGuestKey:gkey,fbIdentity:fbIdentity,
    fbPMUnlock:function(target,proof){return rpc('ss_pm_unlock31',{target_uid:target,proof:proof})},
    fbSeasonReset:function(epoch,nonce){if(!window.GAME_OWNER_UID||uid()!==window.GAME_OWNER_UID||!rpcAllowed())return Promise.reject(authDeny());return rpc('ss_reset_season31',{expected_epoch:epoch,nonce:nonce})},
    fbRaw:function(){return window.GAME_OWNER_UID&&uid()===window.GAME_OWNER_UID?{fs:FS,rt:RT}:null},
    fbImport:fbImport,fbMigrateMe:async function(){var r=await sb.functions.invoke('fb-import',{body:{act:'me'}});return r.data}};
})();
