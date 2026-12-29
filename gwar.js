/**
 * =====================================================================
 *  SURVIVAL SUMMONER — GUILD WAR 20 vs 20 Frontend Module (gwar.js v2.92.00)
 *  Full Tower & Arena Engine Integration:
 *   - Real Chibi Hero Rendering via DG._mw().heroDraw + pvpHero97 + TWEQ + arOf + V2H + AU22FX
 *   - Real 990-Skill VFX via SKFX13 + SKX.drawZ + WCOL Weapon Slash + Gun Muzzle + Cast Rings
 *   - Real Floating Combat Text (FCT) & Throttled Tower Audio (DGSFX)
 *   - World-Coordinate Local Zone Weather (6 Zones, Feathered Borders, Zero Screen Lock)
 *   - Full End-to-End UX/UI (Mobile + PC): Registration -> Strategy -> Prep/Wait -> Live 24-Cmd -> Report/Claim
 *   - Automatic WS Reconnect + Keyframe/Delta Sync + DEV Perf Overlay + DEV/Admin Controls
 * =====================================================================
 */
(function (G) {
  'use strict';

  const CORE = G.GW_CORE;
  if (!CORE) { console.error('[GW] gw_combat_core.js missing'); return; }

  const {
    TOWER_WX, COMMANDS, CMD_MAP, computeAuthoritativeSnapshot,
    createGrandBattlefieldMap, weatherAtPoint, GrandBattlefieldSim,ChoirGeo,ChoirAtlas,crossContains6,forestContains6,worldArea6,weatherEffects6,demoSkills7,statusList7,unpackStatus7,statusLabels7
  } = CORE;

  const ROLE_LABEL = { vanguard: '🛡️ แนวหน้า', flank: '🗡️ โอบล้อม', ranged: '🏹 ระยะไกล', support: '💚 สนับสนุน', scout: '👁️ สอดแนม', reserve: '📦 สำรอง' };
  const SECTOR_LABEL = { north: '⬆️ ปีกเหนือ', center: '🎯 กลางสนาม', south: '⬇️ ปีกใต้' };
  const INTENT_LABEL = { aggressive: '🔥 บุกทะลวง', balanced: '⚖️ สมดุล', defensive: '🛡️ ตั้งรับมั่นคง', flank: '🗡️ โอบตีสองปีก', stealth: '🌿 ซุ่มโจมตี' };
  const CAT_LABEL = { offense: '⚔️ รุก', defense: '🛡️ รับ', stealth: '🌿 ซุ่ม', maneuver: '🧭 เคลื่อนพล', support: '💚 ช่วยเหลือ', tactical: '⛈️ ยุทธวิธี' };
  const BATTLE_INTENT_TH={recover_base:'เดินกลับฐานฟื้นฟู',recovering:'กำลังฟื้นฟูที่ฐาน',advance:'เดินทัพ',advance_obj:'ไปยึดจุด',combat:'กำลังต่อสู้',advance_cautious:'เดินหน้าอย่างระวัง',ambush:'ซุ่มโจมตี',avoid_hazard:'หลบภัย',capture_obj:'ยึดจุด',cut_retreat:'ตัดทางถอย',defend:'ตั้งรับ',escort:'คุ้มกัน',flank_stealth:'อ้อมปีก',guard_backline:'คุมแนวหลัง',guard_choke:'คุมทางแคบ',hide:'ซ่อนตัว',hold_pos:'รักษาที่มั่น',lure:'ล่อศัตรู',observe:'สังเกตการณ์',patrol:'ลาดตระเวน',rally:'รวมพล',rescue_ally:'ช่วยพันธมิตร',retreat:'ถอนทัพ',rout:'ถอยเพราะขวัญต่ำ',scout_area:'สอดแนม',split:'แยกกำลัง',support_ally:'สนับสนุน',take_highground:'ขึ้นที่สูง',weather_stance:'ปรับตามอากาศ'};
  const GRADE_COL = ['#a8a8a8', '#c08a58', '#5ad07a', '#4a9aff', '#b06aff', '#ffa020', '#ff3b3b', '#e0218a', '#00b8aa', '#ffc93a', '#ff4fd8'];
  const GRADE_NAME = ['F', 'E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS', 'SSS+', 'EX'];

  const ST = {
    tab: 'reg',
    status: null,
    loading: false, statusError: '',
    selHeroId: null,heroLimit:24,parity:null,
    selRole: 'vanguard',
    selSector: 'center',
    cmdCat: 'offense',
    cmdOpen: true, sandboxPrep:60,sandboxBattle:720,
    cmdCooldownUntil: 0,
    cmdTargetObj: 'obj_center',
    cmdTargetAlly: '',
    lastCmdFeedback: null,
    initFetched: false,
    pointers: new Map(),
    // Battlefield Runtime (Live WS or DEV Sandbox)
    mode: 'idle',        // 'idle' | 'sandbox' | 'live'
    connState: 'idle',   // 'idle' | 'connected' | 'reconnecting'
    ws: null,
    wsRetry: 0,
    sim: null,
    liveMap: null,
    liveUnits: new Map(),
    liveMeta: null,
    mySide: 'west',
    myUid: null,
    // Camera & Input
    cam: { x: 2400, y: 1600, z: 1.35, follow: true }, liveVisual:new Map(), simAccum:0, minimap:null,
    drag: null,
    pinch: null,
    canvas: null,
    ctx: null,
    raf: 0,
    lastT: 0,
    // Real Tower/Arena VFX & Audio Pools
    zfx: [],             // SKX.drawZ effects
    slashFx: [],         // WCOL slash / gun muzzle / blood bursts
    fcts: [],            // Floating combat text
    lastSfxAt: 0,
    heroCache: new Map(),// Reconstructed pvpHero97 visual objects
    inspectedZone: null,
    showPerf: false,
    fpsSmooth: 60,
    lastReport: null,
    alertMsg: '',
    alertUntil: 0,
    claiming: false
  };

  const getNet=()=>G.GW_BRIDGE?.getNet()||{};
  const getSave=()=>G.GW_BRIDGE?.getSave()||null;
  function isDev(){return ST.status?ST.status.isDev===true:getNet().dev===true;}

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }
  function fmtN(n) { return Math.round(Number(n) || 0).toLocaleString('en-US'); }
  function toast(m){try{if(G.GW_BRIDGE)G.GW_BRIDGE.toast(m);else if(typeof G.toast==='function')G.toast(m);}catch(_){}}
  function rerenderGuildUI() {
    try {
      const root = document.querySelector('#gldi .gw-wrap');
      if(root) {
        const list=root.querySelector('.gw-hero-list'),scroll=list?.scrollTop;
        const focused=list?.contains(document.activeElement)?document.activeElement?.closest('.gw-hero-pick')?.dataset.heroId:null;
        root.outerHTML=renderView();
        const next=document.querySelector('#gldi .gw-wrap .gw-hero-list');
        if(next&&scroll!=null){next.dataset.gwScrollRestored='1';next.scrollTop=scroll;}
        if(next&&focused!=null){const card=Array.from(next.querySelectorAll('.gw-hero-pick')).find(e=>e.dataset.heroId===focused);card?.focus({preventScroll:true});}
      }
    } catch (err) { console.error('[GW] rendering failed',err); toast('ไม่สามารถแสดงหน้าสงครามกิลด์ กรุณารีเฟรช'); }
  }

  function getApiBase() {
    return String(G.GW_API_URL || G.SB_CFG?.url || 'https://api.survivalsummoner.com').replace(/\/$/, '');
  }

  async function getAuthToken() {
    try {
      if (G.SB && G.SB.auth && typeof G.SB.auth.getSession === 'function') {
        const s = await G.SB.auth.getSession();
        if (s && s.data && s.data.session && s.data.session.access_token) return s.data.session.access_token;
      }
    } catch (_) {}
    try { if (G.NET && G.NET.token) return G.NET.token; } catch (_) {}
    try {
      if (G.firebase && G.firebase.auth && G.firebase.auth().currentUser) {
        return await G.firebase.auth().currentUser.getIdToken();
      }
    } catch (_) {}
    return '';
  }

  const authValid=()=>!G.__SES_KICKED&&(!G.__SB_AUTH_VALID||G.__SB_AUTH_VALID());
  const authFail=()=>({status:0,data:{ok:false,error:'auth_changed'}});
  async function api(path, method, body) {
    if(!authValid())return authFail();
    const ctrl=typeof AbortController==='function'?new AbortController():null;let timer=0,expired=false;
    const deadline=new Promise(resolve=>{timer=setTimeout(()=>{expired=true;try{ctrl?.abort()}catch(_){}resolve({status:0,data:{ok:false,error:'network_timeout'}})},15000)});
    const work=(async()=>{try{
      const base=getApiBase(),tok=await getAuthToken();
      if(expired)return {status:0,data:{ok:false,error:'network_timeout'}};
      if(!authValid())return authFail();
      const res=await fetch(base+path,{method:method||'GET',headers:Object.assign({'Content-Type':'application/json'},tok?{Authorization:'Bearer '+tok}:{}),body:body?JSON.stringify(body):undefined,...(ctrl?{signal:ctrl.signal}:{})});
      const data=await res.json().catch(()=>({ok:false,error:'bad_json'}));
      if(!authValid())return authFail();
      return {status:res.status,data};
    }catch(err){if(!expired)console.error('[GW] API request failed',path,err);return{status:0,data:{ok:false,error:expired?'network_timeout':'network_unavailable'}}}})();
    try{return await Promise.race([work,deadline])}finally{clearTimeout(timer)}
  }

  function injectStyles(){if(document.getElementById('gw-choir-css'))return;const l=document.createElement('link');l.id='gw-choir-css';l.rel='stylesheet';l.href='gw-choir/choir.css?v=29212';document.head.appendChild(l);}

  // ---------- 1. Real Arena/Tower Hero Visual Reconstruction (pvpHero97 + TWEQ + arOf) ----------
  const equipSlotLabel8={w:'อาวุธ',a:'ชุดเกราะ',hd:'ศีรษะ',pt:'กางเกง',bt:'รองเท้า',bl:'เข็มขัด',n:'สร้อย',r:'แหวน',e:'ต่างหู',b:'กำไล',c:'เครื่องประดับ'};
  const visualFingerprints8=new WeakMap();
  function visualFingerprint8(x){if(!x||typeof x!=='object')return '';let a=visualFingerprints8.get(x);if(a===undefined){a=JSON.stringify(x);visualFingerprints8.set(x,a);}return a;}
  function resolvedVisualGear8(u){
    // Exact immutable snapshot slots; old r7 checkpoints only have the three legacy fields.
    const eq=u.eqv8?{...u.eqv8}:{w:u.weaponVisual||null,a:u.arm&&!['hat','pants','boots'].includes(u.arm.at)?{k:'a',...u.arm}:null,hd:u.hlm||null};
    // Recover only a known Tower catalogue name when a legacy snapshot lost the name.
    for(const [slot,it] of Object.entries(eq)){
      if(!it)continue;const v={...it};eq[slot]=v;
      // Tower IDs, not the save's display string, identify the equipped model.
      // Old saves can contain replacement characters, star prefixes or changed names.
      // Decode a legacy weapon variant only when it uniquely identifies an actual Tower tier.
      const tw=G.TWEQ,decoded=slot==='w'&&Number.isInteger(v.wv)?tw?.decodeWv?.(v.wv):null;
      const T=(v.tw&&tw?.TIERS?.[v.tw])||(!v.tw&&decoded?tw?.ZONES?.[decoded.zone]?.tiers?.[decoded.tier]:null);
      if(T){
        const kind=slot==='w'?(v.wt==='gun'?'gun'+CORE.gunFamily7(v):v.wt):v.k==='c'?v.ct:v.at||({hd:'hat',pt:'pants',bt:'boots'})[slot];
        const name=slot==='w'?T.w?.[kind]:v.k==='c'?T.c?.[kind]:T.a?.[kind];
        if(name){
          v.tw=T.id;
          // The native registration's exact name resolves the correct 8-direction rig.
          const registered=slot==='w'?G.V2H?.DATA?.wi?.['tw_'+T.id+'_'+kind]?.name:slot==='a'?G.V2H?.DATA?.armor?.['tw_'+T.id+'_'+kind]?.n:null;
          v.n=registered||name;
        }
      }
      // Legacy helmet records used k:hd. Native equipment model is a/hat.
      if(slot==='hd'&&v.k==='hd'){v.k='a';v.at='hat';}
    }
    return eq;
  }
  function getVisualHero(u) {
    const key=[u.wp,u.wv,u.wgl,u.wt97,u.r,u.star,u.visualAw8,u.visualAge8,u.cs8||u.cs,visualFingerprint8(u.eqv8||u.weaponVisual),visualFingerprint8(u.arm),visualFingerprint8(u.hlm),visualFingerprint8(u.look),visualFingerprint8(u.fashionVisual8)].join('|');
    let rec=ST.heroCache.get(u.id);if(rec&&rec.key===key)return rec;
    const eqp=resolvedVisualGear8(u),held=eqp.w?.wt||null;
    const h={id:Number(u.heroId)||-(Math.abs([...String(u.id)].reduce((n,c)=>((n*31+c.charCodeAt(0))|0),0))||1),
      n:u.n,r:u.r||0,lv:u.lv||1,star:u.star||1,tr:u.tr||'calm',cs:u.cs8||u.cs||'rush',
      wp:held,wv:eqp.w?.wv??0,wgl:eqp.w?.g??-1,look:u.look?{...u.look}:{sk:'#e7c09c',hc:'#2a2230',ec:'#5fb3ff',hs:'short',ot:'tunic'},eqp,sks:[],_pvp97:true,aw:u.visualAw8||0,_fashionVisual8:u.fashionVisual8||null};
    if(u.visualAge8!=null)h.age=u.visualAge8;
    if(!h.look.race&&u.race)h.look.race=u.race;
    let ar=eqp.a?.g??null;try{const f=G.DG?._mw?.()?.arOf||G.arOf;if(typeof f==='function')ar=f(h);}catch(_){}
    rec={key,h,ar,held,ag:{h,wt:held||'fist',ak:u.ak||'sw',_ar:ar,x:u.x,y:u.y,dir:u.dir||1,at:0,ad:.45,hit:0,mv:0,dead:0}};
    ST.heroCache.set(u.id,rec);return rec;
  }
  function equipmentText8(u){const eq=resolvedVisualGear8(u);return Object.entries(equipSlotLabel8).filter(([k])=>eq[k]).map(([k,lab])=>{const it=eq[k],name=(G.SSUTF8?.itemName(it)||it.n)||((it.wt||it.at||it.ct||lab)+' · เกรด '+it.g),tag=G.AX60&&G.AX60.text(it);return lab+': '+name+(tag?' ('+tag+')':'')}).join(' · ');}

  // ---------- 2. Real Tower 990-Skill VFX (SKFX13 + SKX.drawZ) & Throttled Audio (DGSFX) ----------
  function pushZfx(cue) {
    const K = G.SKFX13;
    const skObj = { ck: cue.ck, n: cue.sn, g: cue.sg || 2 };
    const wpKey = (cue.wp || 'sword') + ':0';
    let fk = null, ec = null;
    try {
      fk = (K && K.on && typeof K.key === 'function' && K.key(skObj))
        || (G.SKX && G.SKX.V && (G.SKX.V[wpKey] ? wpKey : 'sword:0'));
      ec = (K && K.on && typeof K.col === 'function' && K.col(skObj))
        || (G.SKX && G.SKX.elOf && G.SKX.elOf(skObj)) || null;
    } catch (_) {}
    const A = (ec && ec[0] && String(ec[0])[0] === '#') ? ec[0] : (cue.zk === 'heal' ? '#7dff9a' : cue.zk === 'shield' ? '#7ec8ff' : '#ffd86b');
    const B = (ec && ec[1] && String(ec[1])[0] === '#') ? ec[1] : '#ffffff';
    const life = (cue.sg | 0) >= 8 ? 1.15 : 0.85;
    ST.zfx.push({
      Z: { k: 'Z', zk: cue.zk || 'hit', fk, A, B, sg: cue.sg || 3, range:cue.range||0, sd: Math.random() * 1000, life, t: 0, sx: cue.x, sy: cue.y, x: cue.tx || cue.x, y: cue.ty || cue.y, tx: cue.tx || cue.x, ty: cue.ty || cue.y },
      life, mx: life, born8:performance.now()
    });
    if (ST.zfx.length > 48) ST.zfx.shift();
    playSfx('cast', cue);
  }

  // Reuse native Tower SFX. Native hit/shot require .h plus real weapon
  // and range; without .h every hero becomes an NPC using generic blade SFX.
  const sfxQueue8=[],sfxLast8=new Map(),sfxBudget8=[];
  const swing8={sword:'blade',dagger:'light',axe:'heavy',hammer:'blunt',spear:'pierce',fist:'fist',bow:'bow',staff:'staff',scythe:'reap',whip:'whip',shield:'shield',gun:'gun',tome:'tome',scepter:'holy'};
  function playSfx(kind,cue){
    if(!cue||!G.DGSFX?.on||document.hidden)return;
    const cv=ST.canvas;if(!cv)return;
    const z=ST.cam.z||1,dx=Math.abs(cue.x-ST.cam.x),dy=Math.abs(cue.y-ST.cam.y);
    if(dx>cv.clientWidth/(2*z)+72||dy>cv.clientHeight/(2*z)+72)return;
    const own=ST.mode==='sandbox'?ST.sim?.units?.find(u=>u.uid===ST.myUid):Array.from(ST.liveUnits.values()).find(u=>u.uid===ST.myUid);
    const linked=cue.uid===own?.id||cue.unitId===own?.id;
    sfxQueue8.push({kind,cue,priority:(linked?700:0)+(['parry','dodge','cast','npcSkill'].includes(kind)?100:0)-Math.hypot(dx,dy)});
  }
  function flushSfx8(){
    if(!sfxQueue8.length)return;
    const now=performance.now();while(sfxBudget8.length&&now-sfxBudget8[0]>=150)sfxBudget8.shift();
    const entries=sfxQueue8.splice(0).sort((a,b)=>b.priority-a.priority);
    for(const {kind,cue} of entries){
      if(sfxBudget8.length>=5)break;
      const gap=({cast:240,hit:65,shot:80,dodge:100,parry:100,swing:85,ko:300,npcSkill:450})[kind]||100;
      if(now-(sfxLast8.get(kind)??-Infinity)<gap)continue;
      // Native Tower uses rng>30 as ranged; GW world scale differs.
      const wp=cue.wt||cue.wp||'sword',ranged=cue.ranged??['staff','bow','gun','scepter','tome'].includes(wp),
        a={h:cue.npc?null:{wp,wv:cue.wv||0,wf:cue.wf},wt:wp,ak:cue.ak||'sw',rng:ranged?80:20,mag:!!cue.mag,heal:!!cue.heal,big:!!cue.big,elm:cue.el||'fire'},target={x:cue.x,y:cue.y};
      try{
        const D=G.DGSFX;
        if(kind==='shot')D.shot?.(a);
        else if(kind==='hit'){if(cue.npc)D.hurt?.({h:{},mx:Math.max(1,cue.dmg*6)},cue.dmg||1,{boss:cue.boss,big:cue.big});else D.hit?.(a,target,cue.dmg||1);}
        else if(kind==='cast'){if(cue.zk==='aura'&&!cue.ck&&cue.sn==='ออร่า')D.cls?.(a,'mage');else D.cast?.(a,{ck:cue.ck,n:cue.sn,g:cue.sg,t:cue.st||'single',ct:cue.ct||null});}
        else if(kind==='swing'&&!cue.npc){if(!G.Audio94?.field?.(a,true,.78))G.AU?.e?.('swing_'+(swing8[wp]||'blade'),{v:.8,dual:wp==='dagger'});}
        else if(kind==='dodge'||kind==='parry')G.AU?.e?.(kind,{v:kind==='dodge'?.9:cue.big?1.1:.95});
        else if(kind==='ko')D.ko?.(a);
        else if(kind==='npcSkill')D.msk?.({boss:!!cue.boss});
        else continue;
        sfxBudget8.push(now);sfxLast8.set(kind,now);
      }catch(_){}
    }
  }
  // Native DGPRY particle parameters, deterministic cue seed; existing
  // DGPRY.oldFx renders actual Tower sparks/streaks without custom replacements.
  function defenseSparks8(f){
    let seed=2166136261;for(const ch of String(f.fxId||f.unitId+'/'+f.x+'/'+f.y)){seed^=ch.charCodeAt(0);seed=Math.imul(seed,16777619);}
    const rand=(a,b)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return a+(b-a)*seed/4294967296;};
    return Array.from({length:f.big?30:22},()=>{const an=(f.dir>0?0:Math.PI)+rand(-1.35,1.1)*(f.dir>0?1:-1),sp=rand(90,240);return{vx:Math.cos(an)*sp,vy:Math.sin(an)*sp-rand(30,110),l:rand(.25,.55),w:rand(1,1.9)}});
  }
  function nativeDefenseFx8(c,f,p){
    if(!G.DGPRY?.oldFx)return;
    const D=f.dir||1,dg=f.def==='dodge';
    G.DGPRY.oldFx(c,{x:dg?f.x:f.x+D*8,y:dg?f.y-20:f.y-15,D,dg,big:f.big,sp:f.sp||[],life:f.life},p);
  }
  function defensePose8(u){
    if(!G.DGPRY?.pose)return null;
    for(let i=ST.slashFx.length-1;i>=0;i--){const f=ST.slashFx[i];if(f.kind!=='defense'||f.unitId!==u.id||f.t>.34)continue;
      const dg=f.def==='dodge';return G.DGPRY.pose({_pv:{k:dg?'d':'p',t0:0,D:dg?-f.dir:f.dir}},f.t);
    }return null;
  }
  function consumeVfxList(list) {
    if (!Array.isArray(list) || !list.length) return;
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      if(!f)continue;
      const born8=performance.now();
      if(ST.mode==='sandbox'&&ST.sim&&!ST.sim.worker6){const sim=ST.sim,side=ST.mySide,unit=f.unitId?sim._combatLookup(f.unitId):null;
        if(unit&&!unit.isNpc&&unit.side!==side&&!sim.fow[side].has(unit.id)&&!(unit.dead&&unit.koSeen?.[side]))continue;
        if(!sim._npcDetect(side,f.x,f.y)||Number.isFinite(f.tx)&&!sim._npcDetect(side,f.tx,f.ty))continue;}
      if(f.fxId){ST.fxSeen=ST.fxSeen||new Set();if(ST.fxSeen.has(f.fxId))continue;ST.fxSeen.add(f.fxId);while(ST.fxSeen.size>1000)ST.fxSeen.delete(ST.fxSeen.values().next().value);}
      if (f.k === 'fct') {
        ST.fcts.push({ x: f.x, y: f.y, txt: f.txt, col: f.col || '#fff', crit: !!f.crit, sk: !!f.sk, kind:f.kind, t: 0, born8, life: f.crit ? 1.1 : 0.85 });
        if (ST.fcts.length > 90) ST.fcts.shift();
      } else if (f.k === 'zfx') {
        pushZfx(f);
      } else if (f.k === 'hit') {
        ST.slashFx.push({ kind: 'slash', x: f.x, y: f.y, dir: f.dir || 1, wt: f.wt || 'sword', ak: f.ak || 'sw', big: !!f.big, t: 0, born8, life: 0.28 });
        if (ST.slashFx.length > 70) ST.slashFx.shift();
        playSfx('hit', f);
      } else if (f.k === 'shot') {
        ST.slashFx.push({kind:'shot',ak:f.ak,x:f.x,y:f.y,tx:f.tx,ty:f.ty,col:f.col||'#ffe6a8',t:0,born8,life:Math.max(.08,Math.min(.9,Math.hypot(f.tx-f.x,f.ty-f.y)/440))});
        playSfx('shot', f);
      } else if (f.k === 'defense7') {
        ST.slashFx.push({kind:'defense',def:f.def,unitId:f.unitId,x:f.x,y:f.y,dir:f.dir,big:!!f.big,sp:f.def==='parry'?defenseSparks8(f):null,t:0,born8,life:f.def==='dodge'?.3:.6});
        if(ST.slashFx.length>70)ST.slashFx.shift();playSfx(f.def,f);
      } else if(f.k==='swing7')playSfx('swing',f);
      else if(f.k==='npcSkill7')playSfx('npcSkill',f);
      else if (f.k === 'ko') {
        ST.slashFx.push({ kind: 'ko', x: f.x, y: f.y, t: 0, born8, life: 0.65 });
      }
    }
    flushSfx8();
  }

  // ---------- 3. Status Refresh & Registration / Strategy / Claim Actions ----------
// Paste into the Guild War closure. Both optional hooks point to host-owned render/audio code.
// Fit the original native portrait into a static registration frame; never synthesize a model.
let choirPortraitScratch;
const choirHooks={portrait(canvas,id){
 const h=(getSave()?.h||[]).find(h=>String(h.id)===String(id)&&!h.dead);if(!h||typeof G.chibi!=='function')return false;
 const W=canvas.width,H=canvas.height,c=canvas.getContext('2d');if(!c)return false;
 const scratch=choirPortraitScratch||(choirPortraitScratch=document.createElement('canvas'));
 if(scratch.width!==W||scratch.height!==H){scratch.width=W;scratch.height=H;}
 const sc=scratch.getContext('2d',{willReadFrequently:true});if(!sc)return false;
 sc.clearRect(0,0,W,H);sc.imageSmoothingEnabled=false;
 sc.save();try{G.chibi(sc,74,140,3.1,h,{dir:1,noDir:true,glow:false});}finally{sc.restore();}
 let x0=0,y0=0,x1=W-1,y1=H-1;
 try{
  const a=sc.getImageData(0,0,W,H).data;let l=W,t=H,r=-1,b=-1;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(a[(y*W+x)*4+3]>0){if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;if(y>b)b=y;}
  if(r<0||b<0)return false; // Native V2H is still loading, retry only this pending canvas.
  x0=Math.max(0,l-2);y0=Math.max(0,t-2);x1=Math.min(W-1,r+2);y1=Math.min(H-1,b+2);
 }catch(_){/* retain the original native framing if pixel readback is unavailable */}
 const w=x1-x0+1,hg=y1-y0+1,z=Math.min((W-14)/w,(H-14)/hg,2.3),dw=Math.max(1,Math.round(w*z)),dh=Math.max(1,Math.round(hg*z));
 c.clearRect(0,0,W,H);c.imageSmoothingEnabled=false;c.drawImage(scratch,x0,y0,w,hg,Math.round((W-dw)/2),Math.round((H-dh)/2),dw,dh);
 canvas.parentElement.style.backgroundImage='radial-gradient(#413651,#171322)';return true;
},sound:null};
function choirWeaponLabel(w){
 const key=String(w||'sword');
 try{if(typeof WT!=='undefined'&&Array.isArray(WT[key])&&WT[key][0])return String(WT[key][0]);}catch(_){}
 const fallback={sword:'ดาบ',spear:'หอก',bow:'ธนู',axe:'ขวาน',staff:'ไม้เท้า',dagger:'มีดสั้น',hammer:'ค้อน',fist:'หมัด',gun:'ปืน',scythe:'เคียว',whip:'แส้',tome:'ตำราเวท',shield:'โล่',scepter:'คทาศักดิ์สิทธิ์',crossbow:'หน้าไม้',gun0:'ปืนพก',gun1:'ปืนกลเบา',gun2:'ปืนกลหนัก',gun3:'สไนเปอร์'};
 return Object.prototype.hasOwnProperty.call(fallback,key)?fallback[key]:key;
}
function choirText(v){return esc(String(v||'').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'').trim())}
function choirIcon(k){
 const d={
 roster:'M3 2h3V1h4v1h3v13H3zM5 5v1h6V5zm0 3v1h6V8zm0 3v1h4v-1z',
 plan:'M1 3l5-2 5 2 4-2v12l-4 2-5-2-5 2zM5 4v7h2V4zm5 1v7h2V5z',
 offense:'M1 1h3l8 8 2-2 1 1-2 3 2 2-2 2-2-2-3 2-1-1 2-2-8-8zM15 1h-3L9 4l3 3 3-3zM1 8l1-1 2 2 1-1 3 3-1 1 1 2-1 1-2-2-2 2-2-2 2-2z',
 cup:'M1 2h14v6h-3v1h-2v2H9v2h3v2H4v-2h3v-2H6V9H4V8H1zM2 4v3h2V4zm10 0v3h2V4z',
 reload:'M4 2h7v2h2V2h2v6H9V6h2V5H5v2H3v4h2v1h6v-2h3v2h-2v2H4v-1H2v-2H1V5h3z',
 defense:'M2 2h4V1h4v1h4v8l-6 5-6-5zm6 2v8l4-3V4z',
 support:'M6 1h4v5h5v4h-5v5H6v-5H1V6h5z',stealth:'M0 8l5-5h6l5 5-5 5H5zm5 0 3 3 3-3-3-3z',
 maneuver:'M1 6h7V2l7 6-7 6v-4H1z',tactical:'M8 1h6L9 7h4L4 16l2-7H2z',sun:'M7 0h2v3H7zM4 4h8v8H4zM7 13h2v3H7zM0 7h3v2H0zM13 7h3v2h-3z'};
 return '<svg aria-hidden="true" class="choir-icon" viewBox="0 0 16 16"><path fill="currentColor" fill-rule="evenodd" d="'+(d[k]||d.plan)+'"/></svg>'
}
function choirClock(ms){let n=Math.max(0,Math.ceil(ms/1000));return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(v=>String(v).padStart(2,'0')).join(':')}
let choirTicker,choirPortraitTimer;
function choirMount(){
 injectStyles();
 clearTimeout(choirTicker);clearTimeout(choirPortraitTimer);
 queueMicrotask(()=>{
 const root=document.querySelector('#gldi .gw-wrap');if(!root||document.getElementById('gw-fullscreen-root'))return;
 const time=root.querySelector('[data-clock]');
 function tick(){if(!time?.isConnected||document.getElementById('gw-fullscreen-root'))return;
 const ms=Number(time.dataset.clock)-gwNow10();time.textContent=choirClock(ms);
 if(ms>0)choirTicker=setTimeout(tick,1000);
 else {if(root.dataset.page==='reg'){
   time.textContent='กดรีเฟรชด้านบน';const phase=time.closest('.choir-phase');
   if(phase){phase.dataset.needsRefresh='1';const label=phase.querySelector('b');if(label)label.textContent='กรุณารีเฟรชสถานะ';}
  }else time.textContent='รีเฟรช';
  root.querySelectorAll('[onclick*="GWAR.register("],[onclick*="GWAR.unregister("],[onclick*="GWAR.saveStrategy("]').forEach(b=>b.disabled=true)}
 }
 tick();
 root.addEventListener('keydown',e=>{if(e.target.matches('.gw-hero-pick')&&[' ','Enter'].includes(e.key)){e.preventDefault();e.target.click()}});
 let attempts=0;
 function paintPending(){
  if(!root.isConnected||document.getElementById('gw-fullscreen-root')||!choirHooks.portrait)return;
  let pending=0;
  for(const c of root.querySelectorAll('[data-portrait][hidden]')){try{const ok=choirHooks.portrait(c,c.dataset.portrait);if(ok!==false)c.hidden=false;else pending++;}catch(_){pending++;}}
  if(pending&&++attempts<25)choirPortraitTimer=setTimeout(paintPending,500);
 }
 paintPending();
 const wrap=root.querySelector('.gw-hero-list'),sel=wrap?.querySelector('.on');
 if(sel&&wrap.scrollHeight>wrap.clientHeight&&!wrap.hasAttribute('data-gw-scroll-restored')){
  const wr=wrap.getBoundingClientRect(),sr=sel.getBoundingClientRect();
  if(sr.top<wr.top||sr.bottom>wr.bottom)wrap.scrollTop+=sr.top-wr.top-6;
 }
 root.addEventListener('click',e=>{let b=e.target.closest('.gw-tab,.gw-hero-pick');if(b&&!b.classList.contains('on'))choirHooks.sound?.('select')},{capture:true});
 })
}
function choirMiniRect(w,h,map){const mw=Math.min(174,Math.round(w*.29),Math.floor(h*.36));return {x:w-mw-10,y:h-Math.round(mw*map.H/map.W)-10,w:mw,h:Math.round(mw*map.H/map.W)}}

// Replacement fragment, inside the existing Guild War scope.
  function gwNow10(){return Date.now()+(ST.serverOffset10||0);}
  function regOpen10(st){const t=gwNow10(),s=st?.season;return !!(s&&s.phase==='registration'&&(!s.reg_open_at||+new Date(s.reg_open_at)<=t)&&(!s.reg_close_at||t<+new Date(s.reg_close_at)));}
  function thaiTime10(v){if(!v)return '—';try{return new Intl.DateTimeFormat('th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(v))+' น.';}catch(_){return '—'}}
  function scheduleCard10(st){
    const s=st?.season;if(!s?.war_start_at)return '';
    const t=gwNow10(),open=+new Date(s.reg_open_at),close=+new Date(s.reg_close_at),war=+new Date(s.war_start_at),prep=war-1000*Number(st?.config?.rules?.prepDurationSec??300);
    const state=t<open?'ยังไม่เปิดรับสมัคร':t<close&&regOpen10(st)?'เปิดรับสมัครวันนี้':t<prep?'ปิดรับสมัคร · รอวันแข่งขัน':t<war?'ช่วงเตรียมทัพ':t<+new Date(s.war_end_at)?'ช่วงแข่งขัน':'จบรอบการแข่งขัน';
    const times=[open,close,prep,war,+new Date(s.war_end_at)],stages=['เปิดสมัคร','ปิดสมัคร','เตรียมทัพ','เริ่มวอร์','จบศึก'];
    let next=times.findIndex(n=>n>t);
    return `<div class="gw-card choir-time"><div class="choir-phase"><b>${esc(state)}</b>${next<0?'':`<span>${stages[next]} <time data-clock="${times[next]}">${choirClock(times[next]-t)}</time></span>`}</div>
      <details><summary>กำหนดการ · เวลาไทย</summary><ol>${times.map((n,i)=>`<li class="${i===next?'now':n<=t?'past':''}">${stages[i]} <b>${Number.isFinite(n)?esc(thaiTime10(n)):'—'}</b></li>`).join('')}</ol></details>
      <div class="choir-track">${stages.map((v,i)=>`<span class="${i===next?'now':times[i]<=t?'past':''}">${v}</span>`).join('')}</div></div>`;
  }

  async function loadStatus() {
    if(ST.loading)return;
    ST.loading = true;
    try {
      const { data } = await api('/gw/status', 'GET');
      if (data && data.ok) {
        ST.status = data; ST.statusError=''; ST.serverOffset10=Number.isFinite(data.serverNow)?data.serverNow-Date.now():0;
        ST.myUid = getNet().uid || ST.myUid;
        if (data.myReg) {
          ST.selHeroId = data.myReg.hero_id;
          ST.selRole = data.myReg.squad_role;
          ST.selSector = data.myReg.deploy_sector;
        }
        if(data.rewardMatch?.summary)ST.lastReport=data.rewardMatch.summary;else if(data.match?.summary) ST.lastReport = data.match.summary;
      }else{
        ST.statusError=String(data?.error||'status_unavailable');
        if(ST.status)ST.status=null;
      }
    } catch (err) { ST.statusError='status_unavailable'; console.error('[GW] status failed',err); }
    ST.loading = false;
    rerenderGuildUI();
  }

  async function registerSelectedHero() {
    if(ST.registerBusy31)return;
    const st=ST.status,state=getSave(),net=getNet(),heroId=ST.selHeroId,role=ST.selRole,sector=ST.selSector,season=st?.season?.season_id,hero=state?.h?.find(h=>h&&!h.dead&&h.id===heroId);
    if(!st||!season||!regOpen10(st))return toast('ลงทะเบียนได้เฉพาะช่วงเปิดรับสมัคร');
    if(!hero)return toast('กรุณาเลือกฮีโร่ 1 ตัวก่อนลงทะเบียน');
    if(!net.full||!net.uid||typeof G.cloudSave!=='function'||!authValid())return toast('กรุณาเชื่อมต่อบัญชีและบันทึกเซฟก่อน');
    const valid=()=>{const n=getNet();return authValid()&&n.full&&n.uid===net.uid&&n.ses===net.ses&&n.ep===net.ep&&getSave()===state};
    const current=()=>valid()&&ST.status?.season?.season_id===season&&regOpen10(ST.status)&&ST.selHeroId===heroId&&ST.selRole===role&&ST.selSector===sector&&state.h?.includes(hero)&&!hero.dead;
    const wanted={seasonId:season,heroId,squadRole:role,deploySector:sector},old=st.myReg?{...st.myReg}:null;
    const match=m=>m&&String(m.hero_id)===String(heroId)&&m.squad_role===role&&m.deploy_sector===sector;
    ST.registerBusy31=true;rerenderGuildUI();let timer=0;
    try{
      let ack=false;try{ack=await Promise.race([G.cloudSave(false),new Promise(r=>{timer=setTimeout(()=>r(false),15000)})])}catch(_){}finally{clearTimeout(timer)}
      if(!valid())return;if(ack!==true)return toast('ยังยืนยันการบันทึกเซฟไม่ได้ ไม่ได้ส่งคำขอลงทะเบียน');
      if(!current())return toast('ข้อมูลหรือช่วงสมัครเปลี่ยนแปลง กรุณาตรวจสอบอีกครั้ง');
      const r=await api('/gw/register-hero','POST',wanted);if(!valid())return;
      const data=r.data||{};
      if(data.ok===true&&data.heroPower!=null&&Number.isFinite(Number(data.heroPower))){toast('ลงทะเบียนฮีโร่สำเร็จ! พลังรบยืนยันจากเซิร์ฟเวอร์: '+fmtN(data.heroPower));await loadStatus();return}
      if(r.status===0||data.error==='bad_json'||data.ok===true){
        const check=await api('/gw/status','GET');if(!valid())return;
        const z=check.data,m=z?.ok&&z?.season?.season_id===season?z.myReg:null;
        if(match(m)){const changed=!match(old)||m.hero_power!==old.hero_power||m.updated_at!=null&&m.updated_at!==old.updated_at;toast(changed?'พบรายชื่อที่ลงทะเบียนแล้ว · พลังรบจากเซิร์ฟเวอร์ '+fmtN(m.hero_power):'พบรายชื่อเดิม แต่ยังยืนยันการอัปเดตพลังครั้งล่าสุดไม่ได้');ST.status=z;ST.statusError='';}
        else toast('ยังยืนยันผลการลงทะเบียนไม่ได้ กรุณาตรวจสอบรายชื่ออีกครั้ง');
        return
      }
      toast('ลงทะเบียนไม่สำเร็จ: '+(data.error||'unknown'))
    }finally{ST.registerBusy31=false;rerenderGuildUI()}
  }

  async function unregisterHero() {
    if(ST.registerBusy31)return;
    if (!regOpen10(ST.status)) return toast('แก้ไขรายชื่อหรือแผนได้เฉพาะช่วงเปิดรับสมัคร');
    const { data } = await api('/gw/unregister-hero', 'POST', { seasonId: ST.status.season.season_id });
    if (!data.ok) return toast('ถอนชื่อไม่สำเร็จ: ' + (data.error || 'unknown'));
    toast('ถอนชื่อฮีโร่ออกจากทัพแล้ว');
    await loadStatus();
  }

  async function saveStrategy() {
    if (!regOpen10(ST.status)) return toast('แก้ไขรายชื่อหรือแผนได้เฉพาะช่วงเปิดรับสมัคร');
    const intentEl = document.getElementById('gw-strat-intent');
    const notesEl = document.getElementById('gw-strat-notes');
    const assignments = [];
    document.querySelectorAll('[data-gw-uid]').forEach(row => {
      const uid = row.getAttribute('data-gw-uid');
      const rSel = row.querySelector('.gw-role-sel');
      const sSel = row.querySelector('.gw-sec-sel');
      if (uid && rSel && sSel) assignments.push({ uid, squadRole: rSel.value, deploySector: sSel.value });
    });
    const { data } = await api('/gw/strategy', 'POST', {
      seasonId: ST.status.season.season_id,
      intent: intentEl ? intentEl.value : 'balanced',
      notes: notesEl ? notesEl.value : '',
      assignments
    });
    if (!data.ok) return toast('บันทึกแผนไม่สำเร็จ: ' + (data.error || 'unknown'));
    toast('✅ บันทึกแผนกลยุทธ์และตำแหน่งหน่วยแล้ว');
    await loadStatus();
  }

  async function claimReward(matchId) {
    if(ST.claiming)return;ST.claiming=true;
    try{if(!G.GW_BRIDGE)return toast('ยังไม่พร้อมซิงก์เซฟ กรุณาอัปเดตเกม');
      const data=await G.GW_BRIDGE.claim(async payload=>(await api('/gw/claim-reward','POST',{matchId,...payload})).data);
      if(!data.ok){if(['claim_confirmation_pending','claim_sync_pending','claim_reconcile_required'].includes(data.error)){toast('ยังยืนยันผลการรับรางวัลไม่ได้ กรุณาตรวจสอบรายชื่อรางวัล');await loadStatus();return}return toast(data.error==='save_sync_required'?'ยังยืนยันเซฟไม่ได้ ไม่ได้ส่งคำขอรับรางวัล':'รับรางวัลไม่ได้: '+(data.error||'unknown'))}
      toast(data.alreadyClaimed?'รางวัลนี้ได้รับแล้ว':'ได้รับรางวัลสงครามกิลด์แล้ว '+fmtN(data.reward.gold)+' ทอง · '+fmtN(data.reward.gem)+' เพชร · '+fmtN(data.reward.gwCoin)+' เหรียญสงคราม');
      await loadStatus();
    }finally{ST.claiming=false;}
  }

  // ---------- 4. Live Match WebSocket + Automatic Exponential Reconnect ----------
  async function joinLiveMatch(matchId) {
    if (!matchId) return toast('ไม่พบรหัสแมตช์');
    try{await ChoirArt.ready;}catch(e){return toast('โหลดภาพสมรภูมิไม่สำเร็จ กรุณารีเฟรช');}
    ST.liveMatchIdForfeit=matchId;ST.liveParticipantForfeit=null;ST.liveMeta=null;
    ST.mode = 'live'; ST._npcNotice7=null;ST._npcNoticeUntil7=0;ST._npcViews7=new Map(); ST.fxSeen=new Set();ST.cam.life=null; ST.renderUnits=[];ST.lastReport=null; ST.myUid=getNet().uid; ST.liveVisual.clear(); ST.heroCache.clear(); ST.cam.z=1.35; ST.cam.follow=true;
    stopSandboxWorker6();ST.sim = null;ST.liveMap=null;
    ST.liveUnits.clear();
    ST.zfx.length = 0; ST.slashFx.length = 0; ST.fcts.length = 0;
    ST.connState = 'reconnecting';
    openFullscreenBattle();

    // Fetch authoritative initial state via REST first (guaranteed instant display even while WS connects)
    const stRes = await api(`/gw/match/${encodeURIComponent(matchId)}/state`, 'GET');
    if (stRes.data && stRes.data.ok) {
      if (stRes.data.finished) {
        ST.lastReport = stRes.data.match && stRes.data.match.summary_json;
        closeFullscreenBattle();
        ST.tab = 'report';
        rerenderGuildUI();
        return;
      }
      if(stRes.data.keyframe?.mapSchema!=='choir-1'){closeFullscreenBattle();return toast('เวอร์ชันสนามไม่ตรงกัน กรุณารีเฟรช');}
      ST.liveParticipantForfeit=stRes.data.isParticipant===true;
      ST.mySide = stRes.data.side || 'west';
      ST.liveSeed=stRes.data.map?.seed||20261224;ST.liveMap = createGrandBattlefieldMap(ST.liveSeed);
      if (stRes.data.map && stRes.data.map.weatherZones) ST.liveMap.weatherZones = stRes.data.map.weatherZones;
      applyDeltaPacket(stRes.data.keyframe);
    }
    connectMatchWS(matchId);
  }

  async function connectMatchWS(matchId) {
    if(!authValid())return;
    if (ST.ws) { try { ST.ws.close(); } catch (_) {} ST.ws = null; }
    const base = (getApiBase() || location.origin).replace(/^http/, 'ws').replace(/\/$/, '');
    const tok = await getAuthToken();
    if(!authValid())return;
    try {
      const ws = new WebSocket(base + '/gw/ws');
      ST.ws = ws;
      ws.onopen = () => {
        if(!authValid()){ws.close();return}
        ST.wsRetry = 0;
        ST.connState = 'connected';
        ws.send(JSON.stringify({ type: 'gw_join', matchId, token: tok }));
        updateTopbarDom();
      };
      ws.onmessage = (ev) => {
        if(ST.ws!==ws||!authValid())return;try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'gw_joined') {
            if(msg.keyframe?.mapSchema!=='choir-1'){closeFullscreenBattle();return toast('เวอร์ชันสนามไม่ตรงกัน กรุณารีเฟรช');}
            ST.liveParticipantForfeit=msg.isParticipant===true;
            ST.mySide = msg.side || ST.mySide;
            if(msg.map){const seed=msg.map.seed||20261224;if(!ST.liveMap||ST.liveSeed!==seed){ST.liveSeed=seed;ST.liveMap=createGrandBattlefieldMap(seed);}if(msg.map.weatherZones)ST.liveMap.weatherZones=msg.map.weatherZones;}
            applyDeltaPacket(msg.keyframe);
          }else if(msg.type==='gw_err'){toast('สมรภูมิ: '+(msg.error||'unknown'));closeFullscreenBattle();} else if (msg.type === 'gw_keyframe' || msg.type === 'gw_delta') {
            applyDeltaPacket(msg);
          }
        } catch (_) {}
      };
      ws.onclose = () => {
        if (ST.mode !== 'live'||ST.ws!==ws||!authValid()) return;
        ST.connState = 'reconnecting';
        updateTopbarDom();
        const delay = Math.min(8000, 1000 * Math.pow(1.6, ST.wsRetry++));
        setTimeout(() => { if (ST.mode === 'live') connectMatchWS(matchId); }, delay);
      };
    } catch (_) {
      ST.connState = 'reconnecting';
    }
  }

  function applyDeltaPacket(pkt) {
    if(!pkt||pkt.mapSchema!=='choir-1'){if(ST.mode==='live'){closeFullscreenBattle();toast('เวอร์ชันสนามไม่ตรงกัน กรุณารีเฟรช');}return;}
    if (!pkt) return;
    ST.liveMeta = pkt;
    if (pkt.type === 'gw_keyframe') ST.liveUnits.clear();
    if (Array.isArray(pkt.rm)) pkt.rm.forEach(id => {ST.liveUnits.delete(id);ST.liveVisual.delete(id);});
    if (Array.isArray(pkt.u)) {
      for (const patch of pkt.u) {
        const cur = ST.liveUnits.get(patch.id);
        if (!cur) {
          ST.liveUnits.set(patch.id,Object.assign({},patch,{side:patch.s,hp:patch.hp,mx:patch.mx||1000,shield:patch.sh||0,morale:patch.mo??85,dir:patch.d||1,dead:!!patch.ko,retreated:!!patch.rt,stealthed:!!patch.st,at:patch.ap==null?(patch.at?.35:0):patch.ap/100,ad:patch.ad==null?.45:patch.ad/100,hit:patch.htMs==null?(patch.ht?.2:0):patch.htMs/100,intent:patch.in||'',cmdState:patch.cs||'',aura:patch.au}));
        } else {
          Object.assign(cur, patch);
          if (patch.s) cur.side = patch.s;
          if (patch.d != null) cur.dir = patch.d;
          if (patch.sh != null) cur.shield = patch.sh;
          if (patch.mo != null) cur.morale = patch.mo;
          if (patch.ko != null) cur.dead = !!patch.ko;
          if (patch.rt != null) cur.retreated = !!patch.rt;
          if (patch.st != null) cur.stealthed = !!patch.st;
          if(patch.ap!=null)cur.at=patch.ap/100;else if(patch.at!=null)cur.at=patch.at?.35:0;
          if(patch.ad!=null)cur.ad=patch.ad/100;
          if(patch.htMs!=null)cur.hit=patch.htMs/100;else if(patch.ht!=null)cur.hit=patch.ht?.2:0;
          if (patch.in != null) cur.intent = patch.in;
          if (patch.cs != null) cur.cmdState = patch.cs;
        }
      }
    }
    for(const u of ST.liveUnits.values()){if(u.au&&!u.aura)u.aura=u.au;}
    
    if (Array.isArray(pkt.objectives) && ST.liveMap) {
      for (const o of pkt.objectives) {
        const target = ST.liveMap.objectives.find(x => x.id === o.id);
        if (target) { target.owner = o.o; target.cap = o.c; }
      }
    }
    if (Array.isArray(pkt.fx)) consumeVfxList(pkt.fx);
    if (pkt.phase === 'finished') {
      toast('🏁 สงครามกิลด์สิ้นสุดแล้ว! กำลังโหลดรายงานผล...');
      setTimeout(() => { closeFullscreenBattle(); ST.tab = 'report'; loadStatus(); }, 1500);
    }
  }

  // ---------- 5. DEV & Preview Local 20v20 Sandbox (Uses Real Player Hero + 39 Authoritative B95 Heroes) ----------
  // DEV-only simulation worker; normal multiplayer remains server-authoritative.
  let sandboxHandle6=null;
  function stopSandboxWorker6(){const h=sandboxHandle6;sandboxHandle6=null;if(!h)return;h.worker.terminate();for(const resolve of h.pending.values())resolve({ok:false,error:'sandbox_closed'});h.pending.clear();}
  function sandboxWorker6(opts,side,onFinish){
    if(typeof Worker==='undefined')return Promise.reject(Error('worker unavailable'));
    stopSandboxWorker6();
    return new Promise((resolve,reject)=>{
      let worker;try{worker=new Worker('gw-choir/sandbox-worker.js?v=29216');}catch(e){reject(e);return;}
      const h={worker,pending:new Map(),seq:0,mirror:null,started:false};sandboxHandle6=h;
      const timeout=setTimeout(()=>{if(!h.mirror){if(sandboxHandle6===h)stopSandboxWorker6();reject(Error('worker init timeout'));}},20000);
      function fail(e){clearTimeout(timeout);if(sandboxHandle6!==h)return;stopSandboxWorker6();if(!h.mirror)reject(e);else{closeFullscreenBattle();toast('สมรภูมิจำลองขัดข้อง กรุณาเปิดใหม่');}}
      const rpc=(type,args)=>new Promise(done=>{if(sandboxHandle6!==h)return done({ok:false,error:'sandbox_closed'});const id=++h.seq;h.pending.set(id,done);worker.postMessage({type,args,id});});
      function apply(p){
        let m=h.mirror;if(!m)return;
        const map=m.map,previous=new Map(m.units.map(u=>[u.id,u]));
        // Immutable registered equipment/appearance references remain stable for the native render cache.
        if(p.units)for(const u of p.units){const old=previous.get(u.id);if(old)for(const k of ['eqv8','look','weaponVisual','arm','hlm','fashionVisual8'])if(!(k in u))u[k]=old[k];}
        for(const k of ['time','phase','rules','prepLeft','battleLeft','score','units','fow','traps7','npcNotice','events'])if(k in p)m[k]=p[k];
        m.npcWire=p.npcs||[];
        for(const a of p.objectives||[]){const o=map.objectives.find(x=>x.id===a.id);if(o){o.owner=a.owner;o.cap=a.cap}}
        if(p.vfx?.length&&ST.sim===m)consumeVfxList(p.vfx);
      }
      worker.onerror=e=>fail(Error(e.message||'sandbox worker error'));
      worker.onmessage=({data:d})=>{
        if(sandboxHandle6!==h)return;
        if(d.type==='ready'){
          clearTimeout(timeout);const p=d.state;h.mirror={map:p.map,units:[],npcWire:[],worker6:true,
            _npcWire(){return this.npcWire;},issueCommand(...args){return rpc('command',args)},setPrepDeploy(...args){return rpc('deploy',args)}};
          apply(p);resolve(h.mirror);
        }else if(d.type==='state')apply(d.state);
        else if(d.type==='reply'){const done=h.pending.get(d.id);if(done){h.pending.delete(d.id);done(d.result);}}
        else if(d.type==='finished')onFinish(d.report);
        else if(d.type==='error')fail(Error(d.error));
      };
      worker.postMessage({type:'init',opts,side});
    });
  }
  async function startSandbox(startLive) {
    try{await ChoirArt.ready;}catch(e){return toast('โหลดภาพสมรภูมิไม่สำเร็จ กรุณารีเฟรช');}
    if(!isDev())return toast('โหมดทดสอบสำหรับ DEV เท่านั้น');
    if(ST.sandboxStarting6||ST.mode==='sandbox')return;ST.sandboxStarting6=true;
    try{
    const save = getSave() || { h: [] };
    const myHero = (save.h || []).find(h => h && !h.dead && (ST.selHeroId ? h.id === ST.selHeroId : true)) || (save.h || []).find(h => h && !h.dead);
    const wps = ['sword','shield','axe','dagger','bow','gun','staff','tome','scepter','spear','hammer','fist','whip','scythe'];
    const trs = ['loyal', 'berserk', 'coward', 'tactician', 'kind', 'psycho', 'proud', 'lazy', 'brave', 'protective'];
    const css = ['rush','guard','rush','assassin','ranged','ranged','magic','magic','support','rush','rush','rush','ranged','rush'];
    const makeBotSnap = (i, side) => {
      const wp=wps[i%wps.length],at=['staff','tome','scepter'].includes(wp)?'robe':['dagger','bow','gun','whip'].includes(wp)?'leather':i%4===0?'cloak':'plate';
      const grade=5,variants=Object.values(G.V2H?.DATA?.wi||{}).filter(x=>{const q=String(x.game||'').split('|');return q[0]===wp&&+q[2]===grade;});
      const native=variants.length?variants[(i+ (side==='east'?2:0))%variants.length]:null;
      const wv=native?+native.game.split('|')[1]:(wp==='gun'?i%4:i%3);
      const tiers=Object.values(G.TWEQ?.TIERS||{}).filter(t=>t.g===grade&&t.a?.hat),tier=tiers[(i+(side==='east'?1:0))%Math.max(1,tiers.length)];
      const tw=i%3===0&&tier?.w?.[wp==='gun'?'gun'+(i%4):wp]?tier:null;
      const weapon={id:1,k:'w',wt:wp,wv:tw?G.TWEQ.wvOf(tw.zone,tw.tier,wp==='gun'?i%4:0):wv,g:tw?tw.g:grade,n:tw?tw.w[wp==='gun'?'gun'+(i%4):wp]:native?.name,tw:tw?.id,up:4,v:22,ws:{k:'crit',g:4},sr:['ls|3','shd|4']};
      const arKey=(at==='cloak'||i%2===0?'gacha_':'drop_')+at+'_05',armor={id:2,k:'a',at,g:grade,n:tw?.a?.[at]||G.V2H?.DATA?.armor?.[arKey]?.n,tw:tw?.id,up:3,r22:[{t:'hp',v:10}]};
      const inv=[weapon,armor],eqp={w:1,a:2};
      if(tier){for(const [slot,key,kind] of [['hd','hat','a'],['pt','pants','a'],['bt','boots','a'],['bl','belt','c'],['n','neck','c'],['r','ring','c'],['e','ear','c'],['b','brace','c']]){const name=(kind==='a'?tier.a:tier.c)?.[key];if(!name)continue;const id=inv.length+1;inv.push({id,k:kind,[kind==='a'?'at':'ct']:key,n:name,g:tier.g,tw:tier.id,p21:1,st:{hp:10}});eqp[slot]=id;}}
      const fakeSave = {
        h: [{
          id: 500 + i, n: (side === 'west' ? 'อัศวิน' : 'ทมิฬ') + (i + 1),
          r: 4 + (i % 5), lv: 50 + (i % 35), star: 1 + (i % 5), tr: trs[i % trs.length], loy: 75,
          wp, look:{sk:['#d8af8c','#b88764','#e7c09c','#9f6c51'][i%4],hc:['#26232d','#674132','#be9a71','#362f38'][i%4],ec:'#d9dfed',ot:'tunic',cl:side==='west'?['#3c4c60','#7b92a0']:['#602d38','#93626a'],hs:'short',ac:'none'}, cs: css[i % css.length], ht:i%5===0?[35]:i%7===0?[36]:[], race:i%6===0?'beast':'human', wv: weapon.wv, elm: CORE.ELK[i % 8],
          eqp, sks: demoSkills7(wp,CORE.gunFamily7(weapon),i)
        }],
        time:720,inv
      };
      return computeAuthoritativeSnapshot(fakeSave, 500 + i, { lv: 5 }, `${side}_bot_${i}`).snapshot;
    };

    const myUid = getNet().uid || 'sandbox_me';
    ST.myUid = myUid;
    ST.mySide = 'west';
    const westRoster = [], eastRoster = [];
    if (myHero) {
      const mySnap = computeAuthoritativeSnapshot(save, myHero.id, G.GLD?.d || {lv:1}, myUid,{fashionDev:getNet().dev===true,fashionLedger:G.SSFW41?.snapshot()||[]});
      westRoster.push({ uid: myUid, snapshot: mySnap ? mySnap.snapshot : makeBotSnap(0, 'west'), squad_role: ST.selRole, deploy_sector: ST.selSector, master_name: (save.name || 'ท่าน') });
    } else {
      westRoster.push({ uid: myUid, snapshot: makeBotSnap(0, 'west'), squad_role: ST.selRole, deploy_sector: ST.selSector, master_name: 'ท่าน' });
    }
    for (let i = 1; i < 20; i++) westRoster.push({ uid: 'w_bot_' + i, snapshot: makeBotSnap(i, 'west'), master_name: 'พันธมิตร ' + i });
    for (let i = 0; i < 20; i++) eastRoster.push({ uid: 'e_bot_' + i, snapshot: makeBotSnap(i, 'east'), master_name: 'ศัตรู ' + (i + 1) });

    ST.mode = 'sandbox'; ST._npcNotice7=null;ST._npcNoticeUntil7=0;ST._npcViews7=new Map(); ST.fxSeen=new Set();ST.cam.life=null;ST.renderUnits=[];ST.liveVisual.clear();ST.cmdOpen=!!startLive; ST.cam.z=1.35; ST.cam.follow=true; ST.simAccum=0; ST.lastReport=null;
    ST.connState = 'connected';
    ST.zfx.length = 0; ST.slashFx.length = 0; ST.fcts.length = 0; ST.heroCache.clear();
    const opts={
      matchId: 'sandbox_' + Date.now().toString(36),
      seasonId: 'sandbox',
      mapSeed: Math.floor(Math.random() * 1e8) + 1,
      westName: (ST.status && ST.status.guild && ST.status.guild.guildName) || 'กิลด์ภาคีตะวันตก',
      eastName: 'กองทัพทมิฬตะวันออก',
      westRoster, eastRoster,
      rules: { prepDurationSec: startLive ? 0 : ST.sandboxPrep, battleDurationSec: ST.sandboxBattle, scoreToWin:12000, moveSpeed:42, respawnEnabled:true, respawnSec:15, casualtyPolicy:'KO_NON_PERMADEATH' },
      startLive: !!startLive
    };
    const onFinish=(rep) => {
        ST.lastReport = rep;
        toast(`🏁 จบการจำลอง! ฝ่ายชนะ: ${rep.winnerSide === 'west' ? rep.guildNames.west : rep.winnerSide === 'east' ? rep.guildNames.east : 'เสมอ'}`);
        setTimeout(() => { closeFullscreenBattle(); ST.tab = 'report'; rerenderGuildUI(); }, 1800);
    };
    try{ST.sim=await sandboxWorker6(opts,ST.mySide,onFinish);}
    catch(e){ST.sim=new GrandBattlefieldSim({...opts,onFinish});}
    const myU = ST.sim.units.find(u => u.uid === myUid);
    if (myU) { ST.cam.x = myU.x; ST.cam.y = myU.y; ST.cam.follow = true; }
    openFullscreenBattle();
    }catch(e){stopSandboxWorker6();ST.mode='idle';ST.sim=null;toast('เปิดสนามทดสอบไม่สำเร็จ กรุณาลองใหม่');console.warn('[GW sandbox]',e);}finally{ST.sandboxStarting6=false;}
  }

  // ---------- 6. Master Command Dispatch (Live API or Sandbox Sim) ----------
  const auraInfo8=u=>{
    const a=u?.aura||u?.au,d=a&&G.GW_CORE?.GW_AURA8?.[a.t];if(!d)return null;
    const t=ST.mode==='sandbox'?u.auraAct8?.t:u.auraAct8, left=ST.mode==='sandbox'?Math.ceil(Math.max(0,(u.auraAct8?.until||0)-(ST.sim?.time||0))):u.auraLeft8||0,cd=ST.mode==='sandbox'?Math.ceil(Math.max(0,(u.auraCd8||0)-(ST.sim?.time||0))):u.auraCd8||0;
    return {a,d,t,left,cd};
  };
  function auraButton8(u,phase,compact=false){
    const f=auraInfo8(u);if(!f)return '';const fmt=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0'),icon=G.AU22?.icon?.(f.a.t,f.a.g)||'',disabled=phase!=='live'||u.dead||u.retreated||!!f.t||f.cd>0||ST.auraPending8;
    return `<button id="gw-aura8" class="btn s" type="button" onclick="window.GWAR.activateAura()" ${disabled?'disabled':''} aria-label="ออร่า ${esc(f.d.n)}" title="${esc(f.d.n)}" style="display:flex;gap:5px;align-items:center;padding:3px 6px;min-height:${compact?30:34}px;margin:${compact?'0':'4px 0'};border:1px solid ${f.d.c};font-size:10px;max-width:100%;white-space:nowrap">${icon?`<img src="${icon}" alt="" style="width:25px;height:25px;image-rendering:pixelated">`:'✦'}<span style="overflow:hidden;text-overflow:ellipsis">${f.t?(compact?'':'ทำงาน ')+fmt(f.left):f.cd?(compact?'':'รอ ')+fmt(f.cd):(compact?'ออร่า':'ใช้ออร่า')}</span></button>`;
  }
  async function activateAura8(){
    if(ST.auraPending8)return;const me=getMyHeroUnit(),info=auraInfo8(me);if(!info||me.dead||info.t||info.cd)return;
    ST.auraPending8=true;updateTopbarDom();try{
      let res;if(ST.mode==='sandbox'){const sim=ST.sim,from=sim.worker6?0:sim.vfxQueue.length;res=await sim.issueCommand(ST.myUid,ST.mySide,'activate_aura',null);if(!sim.worker6&&ST.sim===sim)consumeVfxList(sim.vfxQueue.slice(from));}
      else if(ST.mode==='live'&&ST.status?.match)res=(await api('/gw/command','POST',{matchId:ST.status.match.matchId,commandId:'activate_aura'})).data;
      if(res?.ok){if(ST.mode==='live'){me.auraAct8=info.a.t;me.auraLeft8=res.duration;me.auraCd8=res.duration+res.cooldown;}ST.alertMsg='';}
      else if(res)toast(({aura_live_only:'ใช้ได้ตอนเริ่มศึก',aura_cooldown:'ออร่ากำลังคูลดาวน์',aura_not_equipped:'ไม่ได้สวมออร่า',hero_unavailable:'ฮีโร่ยังล้มอยู่'})[res.error]||'ใช้ออร่าไม่ได้');
    }finally{ST.auraPending8=false;updateTopbarDom();}
  }
  const CMD_ERRORS9={command_live_only:'สั่งการได้เมื่อเริ่มศึกแล้ว',invalid_command_target:'รูปแบบเป้าหมายไม่ถูกต้อง',invalid_objective_target:'จุดยุทธศาสตร์ไม่ถูกต้อง',invalid_ally_target:'พันธมิตรเป้าหมายไม่พร้อม กรุณาเลือกใหม่',unexpected_command_target:'คำสั่งนี้ไม่ต้องระบุเป้าหมาย',hero_unavailable:'ฮีโร่ของคุณไม่พร้อมรับคำสั่ง'};
  async function sendCommand(cmdId) {
    const phase=ST.mode==='sandbox'?ST.sim?.phase:ST.liveMeta?.phase;
    const own=getVisibleUnits().find(u=>u.uid===ST.myUid&&u.side===ST.mySide);
    if(phase!=='live')return toast(CMD_ERRORS9.command_live_only);
    if(!own||own.dead||own.retreated)return toast(CMD_ERRORS9.hero_unavailable);
    const now = Date.now();
    if (now < ST.cmdCooldownUntil) {
      return toast(`⏳ รอคูลดาวน์คำสั่งอีก ${Math.ceil((ST.cmdCooldownUntil - now) / 1000)} วิ`);
    }
    const def = CMD_MAP[cmdId];
    const target = def && def.needTarget === 'obj'
      ? { objId: ST.cmdTargetObj || 'obj_center' }
      : def && def.needTarget === 'ally' && ST.cmdTargetAlly
        ? { allyId: ST.cmdTargetAlly }
        : null;
    if (ST.mode === 'sandbox' && ST.sim) {
      if(ST.cmdPending8)return;ST.cmdPending8=true;let res;try{res=await ST.sim.issueCommand(ST.myUid, ST.mySide, cmdId, target);}finally{ST.cmdPending8=false;}
      if (!res.ok) return toast(CMD_ERRORS9[res.error]||('สั่งการไม่ได้: '+res.error));
      ST.cmdCooldownUntil = now + 4000;
      ST.lastCmdFeedback = res;
      showCmdToast(res);
      updateCmdDockDom();
      return;
    }
    if (ST.mode === 'live' && ST.status && ST.status.match) {
      if(ST.cmdPending8)return;ST.cmdPending8=true;updateCmdDockDom();
      try{const { data }=await api('/gw/command','POST',{matchId:ST.status.match.matchId,commandId:cmdId,target});
        if(!data?.ok){if(data?.error==='command_cooldown')ST.cmdCooldownUntil=Date.now()+(data.retryAfterMs||0);return toast(data?.error==='command_cooldown'?'⏳ รอคูลดาวน์คำสั่ง':CMD_ERRORS9[data?.error]||('ส่งคำสั่งไม่สำเร็จ: '+(data?.error||'network')));}
        ST.cmdCooldownUntil=Date.now()+8000;ST.lastCmdFeedback=data;showCmdToast(data);
      }catch(e){toast('เชื่อมต่อไม่สำเร็จ ลองอีกครั้ง');}finally{ST.cmdPending8=false;updateCmdDockDom();}
    }
  }

  function showCmdToast(res) {
    const badge = { accepted: '✅ ทำตามคำสั่ง', hesitant: '⚠️ ลังเลแต่ทำตาม', partial: '🔀 ปรับตามดุลยพินิจ', refused: '❌ ปฏิเสธคำสั่ง' }[res.outcome] || res.outcome;
    toast(`${badge}: "${res.speech}" (${res.reason})`);
  }

  // ---------- 7. Fullscreen Canvas, World-Coordinate Weather & Real Tower Hero Renderer ----------
// Replacement fragment, inside the existing Guild War scope.
  function openFullscreenBattle() {
    choirMount();
    let root = document.getElementById('gw-fullscreen-root');
    if (root) root.remove();
    root = document.createElement('div');
    root.id = 'gw-fullscreen-root';
    root.className = 'gw-fs';
    // Paint isolation is immediate, even during CSS loading: never expose old Lobby/Tower canvas.
    root.style.cssText='position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;background:#100d17;isolation:isolate;';
    root.innerHTML = `
      <div class="gw-topbar" id="gw-topbar"></div>
      <div class="gw-stage" id="gw-stage" style="position:relative;flex:1;min-height:0;overflow:hidden;background:#100d17">
        <canvas class="gw-canvas" id="gw-canvas" style="position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none"></canvas>
        <div id="gw-map-loading" role="status" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;background:#14101b;color:#ebd2a0;font-weight:bold;font-size:14px;z-index:8;pointer-events:none">กำลังเตรียมสมรภูมิ…</div>
        <div class="gw-feed" id="gw-feed"></div>
        <div class="gw-alert" id="gw-alert" style="display:none"></div>
        <div class="gw-hud-tr" id="gw-hud-tr"></div>
        <div class="gw-hud-bl" id="gw-hud-bl"></div>
      </div>
    `;
    document.body.appendChild(root);
    ST.hudFold8=window.innerWidth<660||window.innerHeight<510;
    if(ST.hudFold8)ST.cmdOpen=false;
    root.addEventListener('click',e=>{if(e.target.closest('.gw-cmd-cat:not(.on),.gw-hud-toggle8,#gw-cmd-toggle8'))choirHooks.sound?.('select')},true);
    ST.uiHold8=null;ST.uiSelect8=null;ST.cmdPending8=false;bindHUDControls8(root);
    ST.cmdCooldownUntil=0;ST.lastCmdFeedback=null;ST.areaCurrent=null;ST.areaCandidate=null;ST.areaUntil=0;ST.pointers.clear(); ST.minimap=null;ST.drag=null;ST.pinch=null;
    WX5.clear();ST.gwWarm8=null;ST.gwWarmDone8=false;ST.canvas = document.getElementById('gw-canvas');
    ST.ctx = ST.canvas.getContext('2d',{alpha:false});
    bindCanvasControls(ST.canvas);
    updateTopbarDom();
    updateCmdDockDom();
    ST.lastT = performance.now();
    ST.raf = requestAnimationFrame(loop);
  }

  function bindHUDControls8(root){
    const region=t=>t?.closest?.('#gw-hud-bl,#gw-hud-tr,#gw-topbar-actions');
    const down=e=>{const el=region(e.target);if(!el)return;ST.uiHold8={el,until:performance.now()+1800};};
    const up=e=>{const h=ST.uiHold8;if(h&&region(e.target)===h.el)h.until=performance.now()+350;};
    const done=e=>{const h=ST.uiHold8;if(h&&region(e.target)===h.el)ST.uiHold8=null;};
    root.addEventListener('pointerdown',down,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',done,true);
    root.addEventListener('touchstart',down,{capture:true,passive:true});root.addEventListener('touchend',up,{capture:true,passive:true});root.addEventListener('touchcancel',done,{capture:true,passive:true});
    root.addEventListener('click',done,true);root.addEventListener('change',e=>{done(e);if(ST.uiSelect8===e.target)ST.uiSelect8=null;},true);
    root.addEventListener('focusin',e=>{if(['SELECT','INPUT','TEXTAREA'].includes(e.target?.tagName))ST.uiSelect8=e.target;},true);
    root.addEventListener('focusout',e=>{if(ST.uiSelect8===e.target)ST.uiSelect8=null;},true);
  }
  function hudBusy8(el){const h=ST.uiHold8;if(h&&h.until>performance.now()&&h.el===el)return true;const focused=ST.uiSelect8;return !!(focused&&focused.isConnected&&el?.contains(focused)&&document.activeElement===focused);}

  function requestExplicitExit(){
    if(ST.mode!=='live'||getNet().uid!==ST.myUid||ST.liveParticipantForfeit!==true||ST.liveMeta?.phase!=='live'){closeFullscreenBattle();return;}
    const root=document.getElementById('gw-fullscreen-root'),matchId=ST.liveMatchIdForfeit;if(!root||!matchId)return;
    if(root.querySelector('#gw-forfeit-confirm'))return;
    const box=document.createElement('div');box.id='gw-forfeit-confirm';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','ยืนยันถอนตัวจากสงคราม');
    box.style.cssText='position:absolute;inset:0;z-index:999;display:grid;place-items:center;padding:14px;background:#080511d9;color:#fae3c9;pointer-events:auto';
    box.innerHTML='<div style="width:min(100%,370px);padding:18px;border:1px solid #af6472;border-top:3px solid #f29a9d;border-radius:7px;background:linear-gradient(145deg,#31202c,#15111f);box-shadow:0 12px 38px #0009;font-size:13px;line-height:1.65"><b style="display:block;font-size:18px;color:#ffc1bd;margin-bottom:8px">⚠ ถอนตัวจากสงคราม?</b><p style="margin:0 0 8px">ถ้ายืนยัน ฮีโร่จะถอนตัวออกจากสนามและกลับเข้ารบไม่ได้ในรอบนี้</p><div style="padding:9px;border:1px solid #8b4656;background:#361e2a;color:#ffb7b9;margin:8px 0">• งดรางวัลของท่านทั้งรอบ<br>• คะแนนกิลด์ลด 300 คะแนน (ต่ำสุด 0)</div><p style="margin:8px 0;color:#d4c5df">เน็ตหลุดหรือรีเฟรชเกมไม่เสียโทษ</p><p data-forfeit-msg aria-live="polite" style="color:#ffb7b9"></p><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button type="button" class="btn g" data-forfeit-cancel style="min-height:44px">อยู่รบต่อ</button><button type="button" class="btn r" data-forfeit-yes style="min-height:44px;background:#702235">ยืนยันถอนตัว</button></div></div>';
    root.appendChild(box);
    const yes=box.querySelector('[data-forfeit-yes]'),cancel=box.querySelector('[data-forfeit-cancel]'),msg=box.querySelector('[data-forfeit-msg]');
    cancel.onclick=()=>box.remove();
    yes.onclick=async()=>{
      if(yes.disabled)return;if(getNet().uid!==ST.myUid||ST.liveMatchIdForfeit!==matchId){box.remove();closeFullscreenBattle();return;}yes.disabled=true;cancel.disabled=true;yes.textContent='กำลังยืนยัน…';msg.textContent='';
      try{
        const {data}=await api('/gw/forfeit','POST',{matchId,confirm:'forfeit_300_no_reward'});
        if(data?.ok){closeFullscreenBattle();ST.tab='report';await loadStatus();toast('ถอนตัวแล้ว · งดรางวัลรอบนี้ · กิลด์เสีย '+Math.round(Number(data.deducted)||0)+' คะแนน');return;}
        if(data?.error==='match_not_live'||data?.error==='match_not_active'){box.remove();closeFullscreenBattle();await loadStatus();return;}
        msg.textContent='ยังยืนยันไม่ได้ กรุณาลองใหม่เมื่อเชื่อมต่อได้ (หากคำขอเดิมสำเร็จแล้ว จะไม่หักคะแนนซ้ำ)';
      }catch(_){msg.textContent='การเชื่อมต่อขัดข้อง กรุณาลองใหม่ จะไม่หักคะแนนซ้ำ';}
      if(box.isConnected){yes.disabled=false;cancel.disabled=false;yes.textContent='ยืนยันถอนตัว';}
    };
    cancel.focus();
  }

  function closeFullscreenBattle() {
    if (ST.raf) { cancelAnimationFrame(ST.raf); ST.raf = 0; }
    if (ST.ws) { try { ST.ws.close(); } catch (_) {} ST.ws = null; }
    ST.mode = 'idle';stopSandboxWorker6();ChoirArt.release();ST._npcWireCache7=null;
    releaseMiniLayout8();
    const root = document.getElementById('gw-fullscreen-root');
    G.V2H?.gwRelease?.(ST.canvas);if (root) root.remove();ST.pointers.clear();ST.drag=null;ST.pinch=null;ST.canvas=null;ST.ctx=null;ST.gwWarm8=null;ST.gwWarmDone8=false;
  }

  function getActiveMap() { return ST.mode === 'sandbox' && ST.sim ? ST.sim.map : ST.liveMap; }
  function getVisibleUnits() {
    if (ST.mode === 'sandbox' && ST.sim) {
      return ST.sim.units.filter(u=>u.side===ST.mySide||ST.sim.fow[ST.mySide].has(u.id)||(u.dead&&u.koSeen?.[ST.mySide]&&ST.sim.time-u.koAt<=3.5));
    }
    return Array.from(ST.liveUnits.values());
  }
  function getMyHeroUnit() {
    return getVisibleUnits().find(u => u.uid === ST.myUid) || getVisibleUnits().find(u => u.side === ST.mySide);
  }

  // Only measure actual dock/hero bounds on layout changes, not on every render frame.
  let gwMiniLayout8=null;
  function releaseMiniLayout8(){
    gwMiniLayout8?.observer?.disconnect();gwMiniLayout8=null;
  }
  function getMiniLayout8(){
    const stage=document.getElementById('gw-stage'),dock=document.querySelector('#gw-hud-bl .gw-cmd-dock'),hero=document.getElementById('gw-hud-tr');
    if(!stage)return null;
    if(gwMiniLayout8?.stage===stage&&gwMiniLayout8?.dock===dock&&gwMiniLayout8?.hero===hero)return gwMiniLayout8;
    releaseMiniLayout8();
    const layout={stage,dock,hero,rects:{},observer:null};
    function measure(){
      if(gwMiniLayout8!==layout||!stage.isConnected)return;
      const s=stage.getBoundingClientRect(),relative=el=>{const r=el?.getBoundingClientRect();return r&&r.width&&r.height?{x:r.left-s.left,y:r.top-s.top,w:r.width,h:r.height}:null;};
      const expanded=dock?.querySelector('#gw-cmd-toggle8')?.getAttribute('aria-expanded')==='true';
      layout.rects={dock:relative(dock),hero:relative(hero),expanded};
      const cmdH=Math.ceil(layout.rects.dock?.h||0),miniH=Math.ceil(Math.min(144,s.width*.30)*2/3);
      const cssH=expanded?cmdH+'px':'0px';
      if(stage.style.getPropertyValue('--gw-cmd-h8')!==cssH)stage.style.setProperty('--gw-cmd-h8',cssH);
      if(stage.style.getPropertyValue('--gw-mini-h8')!==miniH+'px')stage.style.setProperty('--gw-mini-h8',miniH+'px');
    }
    gwMiniLayout8=layout;layout.measure=measure;measure();
    if(typeof ResizeObserver==='function'){layout.observer=new ResizeObserver(measure);for(const el of [stage,dock,hero])if(el)layout.observer.observe(el);}
    return layout;
  }
  function refreshMiniLayout8(){getMiniLayout8()?.measure();}
  function minimapGeometry8(w,h,map,rects){
    const pad=8,gap=8,ratio=map.H/map.W;let preferred=Math.max(1,Math.min(144,w*.30,w-pad*2,(h-pad*2)/ratio));
    const dock=rects?.dock,hero=rects?.hero;
    const beside=dock?w-pad-dock.x-dock.w-gap:preferred;
    if(dock&&!rects.expanded&&beside>=62)preferred=Math.min(preferred,beside);
    function fits(mw){
      const mh=mw*ratio,x=w-mw-pad;
      const overlapsX=r=>r&&r.x+r.w+gap>x&&r.x-gap<x+mw;
      let bottom=h-pad,top=pad;
      if(overlapsX(dock))bottom=Math.min(bottom,dock.y-gap);
      if(overlapsX(hero))top=Math.max(top,hero.y+hero.h+gap);
      return bottom-mh>=top?{w:mw,h:mh,x,y:bottom-mh}:null;
    }
    // Preserve bottom-right next to the collapsed dock; rise above an expanded dock.
    // If a short stage is crowded, shrink only as much as necessary instead of overlapping.
    for(let mw=preferred;mw>=20;mw-=2){const candidate=fits(mw);if(candidate)return candidate;}
    // Pathological tiny stage: use right edge next to the actual dock rather than obscuring controls.
    const space=Math.max(1,w-pad-Math.max(pad,(dock?.x||0)+(dock?.w||0)+gap));
    const mw=Math.max(1,Math.min(preferred,space,(h-2*pad)/ratio)),mh=mw*ratio;
    return {w:mw,h:mh,x:w-mw-pad,y:Math.max(pad,h-mh-pad)};
  }
  function minimapRect4(w,h,map){
    const layout=getMiniLayout8();
    if(!layout?.observer)layout?.measure();
    return minimapGeometry8(w,h,map,layout?.rects);
  }
  function bindCanvasControls(cv) {
    const toWorld = (cx, cy) => {
      const r = cv.getBoundingClientRect();
      return { x: ST.cam.x + (cx - r.left - r.width / 2) / ST.cam.z, y: ST.cam.y + (cy - r.top - r.height / 2) / ST.cam.z };
    };
    const handleClick = (clientX, clientY) => {
      const map = getActiveMap();
      if (!map) return;
      const r = cv.getBoundingClientRect();
      const lx = clientX - r.left, ly = clientY - r.top;
      // Check Minimap tap (bottom-right)
      const {w:mmW,h:mmH,x:mmX,y:mmY}=ST.minimap||minimapRect4(r.width,r.height,map);
      if (lx >= mmX && lx <= mmX + mmW && ly >= mmY && ly <= mmY + mmH) {
        const wx = ((lx - mmX) / mmW) * map.W, wy = ((ly - mmY) / mmH) * map.H;
        ST.cam.x = wx; ST.cam.y = wy; ST.cam.follow = false;
        ST.inspectedZone = weatherAtPoint(map.weatherZones, wx, wy);
        return;
      }
      const wpt = toWorld(clientX, clientY);
      // During Prep phase, tapping friendly base repositions player's hero!
      const phase = ST.mode === 'sandbox' && ST.sim ? ST.sim.phase : (ST.liveMeta && ST.liveMeta.phase);
      const b = map.bases[ST.mySide];
      if (phase === 'prep' && wpt.x >= b.x && wpt.x <= b.x + b.w && wpt.y >= b.y && wpt.y <= b.y + b.h) {
        if (ST.mode === 'sandbox' && ST.sim) {
          Promise.resolve(ST.sim.setPrepDeploy(ST.myUid, ST.mySide, wpt.x, wpt.y)).then(r=>toast(r.ok?'📍 ปรับจุดวางทัพก่อนเริ่มศึกแล้ว':'วางทัพไม่ได้: '+r.error));
        } else if (ST.mode === 'live' && ST.status && ST.status.match) {
          api('/gw/deploy-pos', 'POST', { matchId: ST.status.match.matchId, x: wpt.x, y: wpt.y }).then(r => { if (r.data.ok) toast('📍 ปรับจุดวางทัพแล้ว'); });
        }
        return;
      }
      if(phase==='prep'){toast('เลือกตำแหน่งภายในฐานฝ่ายตัวเอง');return;}
      let closest=null,md=52;for(const u of getVisibleUnits()){if(u.dead||u.isNpc)continue;const d=Math.hypot(u.x-wpt.x,u.y-20-wpt.y);if(d<md){closest=u;md=d}}if(ST.inspectedHero60!==(closest?.id||null))ST.inspectOpen60=true;ST.inspectedHero60=closest?.id||null;
      ST.inspectedZone = weatherAtPoint(map.weatherZones, wpt.x, wpt.y);
    };

    cv.addEventListener('pointerdown', (e) => {
      try{cv.setPointerCapture(e.pointerId);}catch(_){}
      ST.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ST.pointers.size === 2) {
        const pts = Array.from(ST.pointers.values());
        ST.pinch = { d0: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1, z0: ST.cam.z };
        ST.drag = null;
      } else {
        ST.drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, cx: ST.cam.x, cy: ST.cam.y, moved: false };
      }
    });
    cv.addEventListener('pointermove', (e) => {
      if (ST.pointers.has(e.pointerId)) ST.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ST.pointers.size === 2 && ST.pinch) {
        const pts = Array.from(ST.pointers.values());
        const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        ST.cam.z = Math.max(1.0, Math.min(2.25, ST.pinch.z0 * (d / ST.pinch.d0)));
        return;
      }
      if (!ST.drag || ST.drag.id !== e.pointerId) return;
      const dx = e.clientX - ST.drag.sx, dy = e.clientY - ST.drag.sy;
      if (Math.hypot(dx, dy) > 6) {
        ST.drag.moved = true;
        ST.cam.follow = false;
        ST.cam.x = Math.max(0, Math.min(4800, ST.drag.cx - dx / ST.cam.z));
        ST.cam.y = Math.max(0, Math.min(3200, ST.drag.cy - dy / ST.cam.z));
      }
    });
    const endPtr = (e) => {
      ST.pointers.delete(e.pointerId);
      if (ST.pointers.size < 2) ST.pinch = null;
      if (ST.drag && ST.drag.id === e.pointerId && !ST.drag.moved) handleClick(e.clientX, e.clientY);
      if (ST.drag && ST.drag.id === e.pointerId) ST.drag = null;
    };
    cv.addEventListener('pointerup', endPtr);
    cv.addEventListener('pointercancel', e=>{ST.pointers.delete(e.pointerId);ST.drag=null;ST.pinch=null;});
    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      ST.cam.z = Math.max(1.0, Math.min(2.25, ST.cam.z * (e.deltaY < 0 ? 1.12 : 0.89)));
    }, { passive: false });
  }

  function updateWorldArea6(u,now){
    const el=document.getElementById('gw-area6'),map=getActiveMap();if(!el||!map)return;
    if(!u||u.dead){ST.areaCandidate=null;ST.areaCurrent=null;if(el.dataset.region!=='none'){el.dataset.region='none';el.children[0].textContent='📍 รอฮีโร่กลับเข้าสนาม';el.children[1].textContent='—';}return;}
    const area=worldArea6(map,u.x,u.y,u.wx),key=area.id+'|'+area.wx;
    if(ST.areaCandidate?.key!==key)ST.areaCandidate={key,since:now,area};
    else if(ST.areaCurrent?.key!==key&&now-ST.areaCandidate.since>=620){
      ST.areaCurrent={key,area};ST.areaUntil=now+3800;
      const w=TOWER_WX[area.wx]||TOWER_WX.clear,effects=weatherEffects6(area.wx);
      el.children[0].textContent='📍 เข้าสู่ '+area.name;
      el.children[1].textContent=w.ic+' '+w.name+(effects.length&&area.wx!=='clear'?' · '+(effects.find(e=>e.startsWith('ความเร็ว'))||effects[0]):'');
      el.children[0].title=area.name+' · '+area.terrain;
      el.children[1].title=w.name+' · '+effects.join(' · ');
      delete el.dataset.gwWxLabel;el.dataset.region=key;el.classList.remove('gw-enter');void el.offsetWidth;el.classList.add('gw-enter');
    }else if(ST.areaCurrent&&now>=ST.areaUntil&&el.classList.contains('gw-enter')){
      el.children[0].textContent='📍 '+ST.areaCurrent.area.name;el.classList.remove('gw-enter');
    }
    if(ST.areaCurrent?.area?.wx==='clear'){const label=(matchLight7().alpha>.30?'🌙':'☀️')+' '+TOWER_WX.clear.name;if(el.dataset.gwWxLabel!==label){el.dataset.gwWxLabel=label;el.children[1].textContent=label;}}else delete el.dataset.gwWxLabel;
  }
  let uiRefreshTick = 0;
  function warmWarHeroes8(now){
    const V=G.V2H,mw=G.DG?._mw?.(),cv=ST.canvas,c=ST.ctx;
    if(!V?.gwFrame||!V?.gwHas||!mw?.heroDraw||!cv||!c)return true;
    const all=ST.mode==='sandbox'?(ST.sim?.units||[]):getVisibleUnits();
    if(!all.length)return false;
    const heroes=all.filter(u=>!u.dead&&!u.retreated).map(u=>({u,rec:getVisualHero(u)}));
    if(!heroes.length)return true;
    const own=heroes.find(x=>x.u.uid===ST.myUid)?.rec.h;
    const pending=heroes.filter(x=>!V.gwHas(cv,x.rec.h));
    if(!pending.length)return true;
    const state=ST.gwWarm8||(ST.gwWarm8={at:now,progressAt:now,idx:0,total:heroes.length,done:0});state.total=heroes.length;const done=heroes.length-pending.length;if(done>state.done){state.done=done;state.progressAt=now;}
    if(ST.mode==='sandbox'?(now-state.progressAt>18000&&state.idx>heroes.length*4):now-state.at>3500)return true;
    V.gwFrame(cv,heroes.map(x=>x.rec.h),own,now);
    const t=performance.now();for(let i=0;i<Math.min(2,pending.length);i++){
      const item=pending[(state.idx++)%pending.length],{u,rec}=item,ag=rec.ag;ag.x=u.x;ag.y=u.y;ag.dir=u.dir||1;ag.at=0;ag.ad=.45;ag.hit=0;ag.mv=0;
      // Draw under the existing opaque loading panel, no change to scene geometry.
      c.save();try{if(V.gwPrepare&&!V.gwPrepare(rec.h))continue;c.setTransform(1,0,0,1,0,0);mw.heroDraw(c,ag,100,100,1.35,{name:'',ar:rec.ar,glow:u.r>=5,dir:ag.dir,step:null,sh:false},rec.held,false,false,now)}catch(_){}finally{c.restore()}
      if(performance.now()-t>9)break;
    }
    return false;
  }
  function loop(now) {
    const realDt=Math.max(0,Math.min(.20,(now-ST.lastT)/1000));
    const dt = Math.min(.05,realDt);
    ST.lastT = now;
    if (realDt > 0.001) ST.fpsSmooth = ST.fpsSmooth * 0.9 + (1 / realDt) * 0.1;
    const map=getActiveMap(),loading=document.getElementById('gw-map-loading');
    const ready=!!map&&ChoirArt.sceneFormat==='choir-1'&&ChoirArt.prepared(map);const warm=!ST.gwWarmDone8&&map?warmWarHeroes8(now):true;if(warm&&map)ST.gwWarmDone8=true;
    if(!ready||!warm){if(loading){const p=ChoirArt.sceneFormat==='choir-1'?ChoirArt.progress():{error:'incompatible atlas',done:0,total:70};const label=p.error?'โหลดสนามไม่สำเร็จ · ออกจากสนามแล้วลองใหม่':map?(ready?'กำลังเตรียมฮีโร่… '+(ST.gwWarm8?.done||0)+'/'+(ST.gwWarm8?.total||0):'กำลังเตรียมสมรภูมิ… '+p.done+'/'+p.total):'กำลังเชื่อมต่อสมรภูมิ…';if(window.SSLOAD?.on&&window.SSLOAD?.guild){window.SSLOAD.guild(loading,p.error?'error':!map?'link':ready?'heroes':'map',p.error||!map?{}:ready?(ST.gwWarm8||{}):p)}else if(loading.textContent!==label)loading.textContent=label;loading.style.display='flex';}ST.raf=requestAnimationFrame(loop);return;}
    if(loading&&loading.style.display!=='none')loading.style.display='none';

    if(ST.mode==='sandbox'&&ST.sim?.worker6&&sandboxHandle6&&!sandboxHandle6.started){sandboxHandle6.started=true;sandboxHandle6.worker.postMessage({type:'start'});}
    if (ST.mode === 'sandbox' && ST.sim && !ST.sim.worker6 && ST.sim.phase !== 'finished') {
      ST.simAccum=Math.min(.25,ST.simAccum+realDt);const simStart=performance.now();for(let n=0;ST.simAccum>=.05&&n<2;n++){ST.sim.step(.05);consumeVfxList(ST.sim.vfxQueue);ST.simAccum-=.05;if(performance.now()-simStart>12)break;}
    }else if(ST.mode==='live')for(const u of ST.liveUnits.values()){u.at=Math.max(0,(u.at||0)-dt);u.hit=Math.max(0,(u.hit||0)-dt);}

    ST.renderUnits=smoothUnits5(now,dt);
    const myU=getMyHeroUnit(),visual=ST.renderUnits.find(u=>u.uid===ST.myUid);
    if(ST.cam.follow&&visual)follow5(ST.cam,visual,dt);
    updateWorldArea6(myU,now);
    if (myU && !myU.dead && myU.hp / myU.mx < 0.32 && now > ST.alertUntil) {
      ST.alertMsg = `⚠️ ${myU.n} บาดเจ็บหนัก (${Math.round(100 * myU.hp / myU.mx)}%)! พิจารณาสั่งถอยหรือเรียกกำลังเสริม`;
      ST.alertUntil = now + 4000;
    }

    renderBattlefield(dt, now);
    if (++uiRefreshTick % 12 === 0) { updateTopbarDom(); updateCmdDockDom(false); }
    ST.raf = requestAnimationFrame(loop);
  }

  // r4: use the game's existing WebP ground and both prop atlases, not a debug grid.
  const rand4=(x,y,n=0)=>{let z=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(n+1,1442695041);z=Math.imul(z^(z>>>13),1274126177);return ((z^(z>>>16))>>>0)/4294967296;};
  const {drawArt4,visibleProps6,propDraw5,wall5,water5}=G.ChoirArt;
  const ChoirArt=G.ChoirArt;
  function createWeather5(){const on=true;
const INDOOR={9:1,21:1,41:1,51:1,101:1,111:1};   // รหัสแผนที่ที่เป็นในอาคาร/ใต้ดิน
const RN=Math.random,rnd=(a,b)=>a+RN()*(b-a);
const B4=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5],bay=(x,y)=>B4[(y&3)*4+(x&3)];
// ---------- นอยส์วนซ้ำได้ทั้งสองแกน (ผืนต่อกันไร้รอยต่อ) ----------
const hs=(x,y,s)=>{let h=(x*374761393+y*668265263+s*982451653)|0;h=(h^(h>>>13))*1274126177|0;return((h^(h>>>16))>>>0)/4294967296};
function vn(x,y,s,P){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf),w=a=>((a%P)+P)%P;
 const a=hs(w(xi),w(yi),s),b=hs(w(xi+1),w(yi),s),c=hs(w(xi),w(yi+1),s),d=hs(w(xi+1),w(yi+1),s);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
function fbm(x,y,s,P){let t=0,a=.5,f=1,n=0;for(let o=0;o<4;o++){t+=vn(x*f,y*f,s+o*17,P*f)*a;n+=a;a*=.5;f*=2}return t/n}
const TX={};
function tex(key,N,fn){if(TX[key])return TX[key];const c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d'),im=x.createImageData(N,N),d=im.data;
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const r=fn(i,j);if(!r)continue;const k=(j*N+i)*4;d[k]=r[0];d[k+1]=r[1];d[k+2]=r[2];d[k+3]=r[3]}x.putImageData(im,0,0);return TX[key]=c}
// หมอก: ความหนาจากนอยส์ → ดิทเธอร์ 3 ระดับ (ขอบนุ่มแบบพิกเซล ไม่ใช่ไล่สีเบลอ)
const fogT=s=>tex('fog'+s,192,(x,y)=>{const n=fbm(x/32,y/32,s,6),d=Math.max(0,Math.min(1,(n-.44)*2.8));if(d<.025)return null;
  // Preserve Tower's world-anchored cloud noise; direct alpha avoids an enlarged
  // Bayer checkerboard across characters, bridges and terrain at phone zoom.
  const a=Math.round(d*(102+50*d)),j=Math.round(d*45);
  return [168+j,174+j,188+j,a]});
// ---------- สถานะ (ชุดเดียวทั้งจอ) ----------
const S={k:'',io:-1,W:0,H:0,p:[],sp:[],fl:0,nb:3,bolt:null,dbl:0,hit:null};
let oc=null,g=null,lt=0,mask6=null,maskKey6='',lastPaint6=-Infinity,weatherSize6='';
function reset(k,io,W,H){S.k=k;S.io=io;S.W=W;S.H=H;S.p=[];S.sp=[];S.fl=0;S.nb=rnd(2,5);S.bolt=null;S.hit=null}
// ค่าฝน: n = หยดต่อพื้นที่ · v = ความเร็วตก (พิกเซล/วิ) · sl = ความเอียงตามลม · l = ความยาวเส้น
const RAIN={rain:{d:1/700,v:270,sl:.22,l:7,c:['#5f6d8c','#aebfe0'],veil:.13},storm:{d:1/480,v:400,sl:.5,l:10,c:['#56648a','#c4d2f2'],veil:.2}};
function newDrop(cf,W,H,first){const ty=rnd(6,H+4),fall=rnd(40,Math.max(60,Math.min(180,H*.45))),y=first?rnd(ty-fall,ty):ty-fall,gx=rnd(-4,W+4);return{x:gx+(ty-y)*cf.sl,y,ty,v:rnd(.75,1.15),z:RN()}}
function newDrip(W,H){const y0=rnd(-8,H-6);return{x:rnd(4,W-4),y:y0,y0,ty:Math.min(H-1,y0+rnd(14,46)),v:rnd(.8,1.2),w:rnd(0,2.5),z:1}}
function pline(c,x0,y0,x1,y1){x0|=0;y0|=0;x1|=0;y1|=0;const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let e=dx+dy;for(let n=0;n<600;n++){c.fillRect(x0,y0,1,1);if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx}if(e2<=dx){e+=dx;y0+=sy}}}
function makeBolt(W,H){const pts=[];let x=rnd(W*.15,W*.85),y=-2;const end=rnd(H*.4,H*.95);pts.push([x,y]);while(y<end){y+=rnd(7,15);x+=rnd(-10,10);pts.push([x,Math.min(y,end)])}
 const br=[];for(let b=0;b<2;b++){const i=1+(RN()*Math.max(1,pts.length-3)|0),q=[[...pts[i]]];let[bx,by]=pts[i];const d=RN()<.5?-1:1;for(let s=0;s<3+(RN()*3|0);s++){by+=rnd(5,11);bx+=d*rnd(3,9);q.push([bx,by])}br.push(q)}
 return{pts,br,ex:pts[pts.length-1][0],ey:pts[pts.length-1][1]}}
function drawBolt(c,b,a){const seg=(P,core)=>{for(let i=1;i<P.length;i++){c.fillStyle='#7a68d8';c.globalAlpha=a*.7;pline(c,P[i-1][0]+1,P[i-1][1],P[i][0]+1,P[i][1]);pline(c,P[i-1][0]-1,P[i-1][1],P[i][0]-1,P[i][1]);c.globalAlpha=a;c.fillStyle=core;pline(c,P[i-1][0],P[i-1][1],P[i][0],P[i][1])}};
 seg(b.pts,'#ffffff');b.br.forEach(q=>seg(q,'#dcd6ff'));c.globalAlpha=1}
function veil(c,col,a,W,H){if(a<=0)return;c.globalAlpha=Math.min(.9,a);c.fillStyle=col;c.fillRect(0,0,W,H);c.globalAlpha=1}
// ---------- ฝน (กลางแจ้ง) ----------
function rain(c,k,dt,W,H){const cf=RAIN[k],n=Math.round(W*H*cf.d);while(S.p.length<n)S.p.push(newDrop(cf,W,H,true));if(S.p.length>n)S.p.length=n;
 const sl=cf.sl,vdt=cf.v*dt;for(let j=0;j<S.p.length;j++){const p=S.p[j];p.y+=vdt*p.v;p.x-=vdt*sl*p.v;p._x=Math.round(p.x);p._y=Math.round(p.y);p._L=Math.round(cf.l*(.55+p.z*.6))}
 c.strokeStyle=cf.c[0];c.lineWidth=1;c.globalAlpha=.9;c.beginPath();for(let j=0;j<S.p.length;j++){const p=S.p[j];if(p.z>.4&&p._L>1){const L1=p._L-1;c.moveTo(p._x+sl+.5,p._y-.5);c.lineTo(p._x+L1*sl+.5,p._y-L1+.5)}}c.stroke();
 c.globalAlpha=.55;c.beginPath();for(let j=0;j<S.p.length;j++){const p=S.p[j];if(p.z<=.4&&p._L>1){const L1=p._L-1;c.moveTo(p._x+sl+.5,p._y-.5);c.lineTo(p._x+L1*sl+.5,p._y-L1+.5)}}c.stroke();
 c.globalAlpha=1;c.fillStyle=cf.c[1];for(let j=0;j<S.p.length;j++){const p=S.p[j];c.fillRect(p._x,p._y,1,1);if(p.y>=p.ty){if(p.z>.3&&p.ty<=H-1)S.sp.push({x:p._x,y:Math.round(p.ty),f:0});const ty=rnd(6,H+4),fall=rnd(40,Math.max(60,Math.min(180,H*.45))),ny=ty-fall,gx=rnd(-4,W+4);p.x=gx+fall*sl;p.y=ny;p.ty=ty;p.v=rnd(.75,1.15);p.z=RN()}}
 splash(c,dt,cf.c)}
function splash(c,dt,C){S.sp=S.sp.filter(s=>(s.f+=dt*16)<3);for(const s of S.sp){const f=s.f|0;c.fillStyle=C[1];
  if(f===0){c.fillRect(s.x,s.y-1,1,1);c.fillRect(s.x-1,s.y,1,1);c.fillRect(s.x+1,s.y,1,1)}else if(f===1){c.fillRect(s.x-2,s.y-2,1,1);c.fillRect(s.x+2,s.y-2,1,1);c.fillStyle=C[0];c.fillRect(s.x-1,s.y,3,1)}
  else{c.fillStyle=C[0];c.fillRect(s.x-3,s.y,2,1);c.fillRect(s.x+2,s.y,2,1)}}}
// ---------- น้ำหยดจากเพดาน (ในอาคาร) ----------
function drips(c,dt,W,H,heavy){const n=Math.max(6,Math.round(W*H/(heavy?5000:9000)));while(S.p.length<n)S.p.push(newDrip(W,H));if(S.p.length>n)S.p.length=n;const C=['#4e6a8a','#9ec4e8'];
 for(const p of S.p){if(p.w>0){p.w-=dt;c.fillStyle=C[0];c.globalAlpha=.6;c.fillRect(Math.round(p.x),Math.round(p.y0),1,1);c.globalAlpha=1;continue}
  p.y+=150*p.v*dt;const x=Math.round(p.x),y=Math.round(p.y);c.fillStyle=C[0];c.fillRect(x,y-2,1,2);c.fillStyle=C[1];c.fillRect(x,y,1,1);
  if(p.y>=p.ty){S.sp.push({x,y:Math.round(p.ty),f:0});Object.assign(p,newDrip(W,H))}}
 splash(c,dt,C)}
// ---------- ฟ้าผ่า / ฟ้าแลบ ----------
function lightning(c,dt,W,H,io){S.nb-=dt;if(S.nb<=0){S.nb=rnd(5,10);S.fl=1;S.dbl=RN()<.45?1:0;S.bolt=io?null:makeBolt(W,H);S.hit=S.bolt?{x:S.bolt.ex,y:S.bolt.ey,t:0}:null}
 if(S.fl>0){const a=S.fl,peak=io?.1:.2;veil(c,'#eef0ff',(a>.85?peak:a>.6?peak*.5:a>.35?peak*.18:0),W,H);if(S.bolt&&a>.4)drawBolt(c,S.bolt,Math.min(1,(a-.4)*2.2));
  S.fl-=dt*2.6;if(S.fl<=0&&S.dbl){S.fl=.75;S.dbl=0}}
 if(S.hit){const h=S.hit;h.t+=dt;if(h.t>.5)S.hit=null;else{const r=Math.round(2+h.t*14),a=1-h.t/.5;c.fillStyle='#fff6c8';c.globalAlpha=a;for(let i=0;i<8;i++){const an=i/8*6.283;c.fillRect(Math.round(h.x+Math.cos(an)*r),Math.round(h.y+Math.sin(an)*r*.5),1,1)}
  c.fillStyle='#c8b8ff';c.fillRect(Math.round(h.x)-1,Math.round(h.y),3,1);c.globalAlpha=1}}}
// ---------- หิมะ ----------
function snow(c,dt,t,W,H,io){const n=Math.round(W*H/(io?6000:520));while(S.p.length<n)S.p.push({x:rnd(0,W),y:rnd(-10,H),s:RN()*6.28,z:RN(),v:rnd(.7,1.2)});if(S.p.length>n)S.p.length=n;
 for(const p of S.p){const near=p.z>.62,sp=(io?8:(near?28:15))*p.v;p.y+=sp*dt*(io?(Math.sin(t/900+p.s)):1);p.x+=Math.sin(t/800+p.s)*(near?9:5)*dt;const x=Math.round(p.x),y=Math.round(p.y);
  if(io){c.globalAlpha=.35+.25*Math.sin(t/500+p.s);c.fillStyle='#dfe8f6';c.fillRect(x,y,1,1);c.globalAlpha=1}
  else if(near){c.fillStyle='rgba(30,40,62,.45)';c.fillRect(x+1,y+2,2,1);c.fillStyle='#ffffff';c.fillRect(x,y,2,2);c.fillStyle='#c8d4ea';c.fillRect(x+1,y+1,1,1)}
  else{c.fillStyle=p.z>.3?'#eef2fa':'#b4bfd6';c.fillRect(x,y,1,1)}
  if(p.x<-4)p.x+=W+8;else if(p.x>W+4)p.x-=W+8;if(p.y>H+3||p.y<-14){p.x=rnd(0,W);p.y=io?rnd(0,H):rnd(-10,-2)}}}
// ---------- หมอก (ยึดกับโลก ไม่ติดจอ) ----------
function fog(c,t,W,H,wx,wy,io){const A=io?.6:1;for(const[s,sp,al,sc]of[[11,5,.34,1],[29,-8,.22,2]]){const T=fogT(s),N=192*sc,ox=((Math.round(wx/sc*1+t/1000*sp))%N+N)%N,oy=((Math.round(wy*.6))%N+N)%N;
  c.globalAlpha=al*A;for(let x=-ox;x<W;x+=N)for(let y=-oy;y<H;y+=N)c.drawImage(T,x,y,N,N);c.globalAlpha=1}veil(c,'#8c92a2',.07*A,W,H)}
// ---------- จันทร์เลือด ----------
function blood(c,dt,t,W,H,io){veil(c,'#3a0610',io?.14:.22,W,H);const n=Math.round(W*H/(io?5000:2600));while(S.p.length<n)S.p.push({x:rnd(0,W),y:rnd(0,H),s:RN()*6.28,v:rnd(.6,1.3)});if(S.p.length>n)S.p.length=n;
 for(const p of S.p){p.y-=10*p.v*dt;p.x+=Math.sin(t/700+p.s)*5*dt;if(p.x<-4)p.x+=W+8;else if(p.x>W+4)p.x-=W+8;if(p.y<-3){p.y=H+2;p.x=rnd(0,W)}const on=Math.sin(t/420+p.s*5);c.fillStyle=on>.55?'#ff5a4a':'#7a1820';c.fillRect(Math.round(p.x),Math.round(p.y),1,1)}}
return function(c,vx,vy,vw,vh,now,R,inf){
 if(!on||!R||!(vw>0)||!(vh>0))return false;
 const k=R.wx;if(!k||k==='clear')return true;
 const io=inf&&INDOOR[inf.map]?1:0,W=Math.max(120,Math.min(800,Math.round(vw/1.8))),H=Math.max(80,Math.min(1800,Math.round(W*vh/vw)));
 if(!oc){oc=document.createElement('canvas');g=oc.getContext('2d')}if(oc.width!==W||oc.height!==H){oc.width=W;oc.height=H}
 if(S.k!==k||S.io!==io)reset(k,io,W,H);else if(S.W!==W||S.H!==H){if(S.W>0&&S.H>0){const sx=W/S.W,sy=H/S.H;for(let j=0;j<S.p.length;j++){const p=S.p[j];p.x*=sx;p.y*=sy;if(p.ty!=null)p.ty*=sy;if(p.y0!=null)p.y0*=sy}for(let j=0;j<S.sp.length;j++){S.sp[j].x=Math.round(S.sp[j].x*sx);S.sp[j].y=Math.round(S.sp[j].y*sy)}}S.W=W;S.H=H}
 const frameKey=k+'|'+io+'|'+W+'|'+H+'|'+vx+'|'+vy+'|'+vw+'|'+vh;
 const redraw=frameKey!==weatherSize6||now-lastPaint6>=1000/30;
 if(redraw){weatherSize6=frameKey;lastPaint6=now;
 const dt=Math.min(.05,Math.max(0,(now-(lt||now))/1000))||1/60;lt=now;
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);g.imageSmoothingEnabled=false;
 try{
  if(k==='rain'||k==='storm'){if(io){veil(g,'#04050c',k==='storm'?.12:.07,W,H);drips(g,dt,W,H,k==='storm')}else{veil(g,'#05060e',RAIN[k].veil,W,H);rain(g,k,dt,W,H)}if(k==='storm')lightning(g,dt,W,H,io)}
  else if(k==='snow'){veil(g,'#c8d4ea',io?.04:.07,W,H);snow(g,dt,now,W,H,io)}
  else if(k==='fog')fog(g,now,W,H,vx*W/vw,vy*H/vh,io);
  else if(k==='blood')blood(g,dt,now,W,H,io);
  else return false;
 }catch(e){return false}
 // The alpha mask is rebuilt only on geometry/resolution change, never per pixel per frame.
 if(inf?.poly?.length){
   const key=inf.id+'|'+W+'|'+H+'|'+vx+'|'+vy+'|'+vw+'|'+vh;
   if(key!==maskKey6){maskKey6=key;mask6=document.createElement('canvas');mask6.width=W;mask6.height=H;const mc=mask6.getContext('2d');
     const ps=inf.poly.map(p=>[(p[0]-vx)*W/vw,(p[1]-vy)*H/vh]);const cx=W/2,cy=H/2;
     for(const [scale,alpha] of [[1,.25],[.982,.30],[.963,.40],[.94,.66],[.91,1]]){mc.fillStyle='rgba(255,255,255,'+alpha+')';mc.beginPath();ps.forEach((p,i)=>{const x=cx+(p[0]-cx)*scale,y=cy+(p[1]-cy)*scale;i?mc.lineTo(x,y):mc.moveTo(x,y);});mc.closePath();mc.fill();}
   }
   g.globalCompositeOperation='destination-in';g.globalAlpha=1;g.drawImage(mask6,0,0);g.globalCompositeOperation='source-over';
 }
 }
 const sm=c.imageSmoothingEnabled,al=c.globalAlpha;c.imageSmoothingEnabled=false;c.globalAlpha=al*(k==='fog'?.72:k==='storm'?.78:.9);c.drawImage(oc,0,0,W,H,vx,vy,vw,vh);c.globalAlpha=al;c.imageSmoothingEnabled=sm;return true};

  }
function gwFire5(c,x,y,s,now,sd,smoke){const t=now/1000;
 if(smoke)for(let i=0;i<4;i++){const p=((t*.35+i*.25+sd*.13)%1);c.globalAlpha=(1-p)*.28;c.fillStyle='#4a4648';c.beginPath();c.arc(x+Math.sin(t+i*2+sd)*4*s+p*8*s,y-10*s-p*34*s,(3+p*7)*s,0,7);c.fill()}
 c.globalAlpha=.22;c.fillStyle='#ff8a2a';c.beginPath();c.ellipse(x,y-3*s,9*s,5*s,0,0,7);c.fill();c.globalAlpha=1;
 const tg=(cx,w,h,col,sw)=>{c.fillStyle=col;c.beginPath();c.moveTo(cx-w,y);c.quadraticCurveTo(cx-w*1.05,y-h*.45,cx+sw,y-h);c.quadraticCurveTo(cx+w*1.05,y-h*.45,cx+w,y);c.closePath();c.fill()};
 const L=[[-3.2,.8,1.6],[3,1.1,2.3],[0,0,0]];
 for(const[ox,ph,k]of L){const f=Math.sin(t*9+sd+ph)*.5+Math.sin(t*14.7+sd*2+ph)*.3,h=(ox?6.5:10)*s*(1+f*.18),sw=Math.sin(t*6+sd+ph)*1.6*s,w=(ox?2.2:3.6)*s;
  tg(x+ox*s,w,h,'#b8301a',sw);tg(x+ox*s,w*.74,h*.78,'#ee6a20',sw*.8);tg(x+ox*s,w*.48,h*.52,'#ffb83a',sw*.6);tg(x+ox*s,w*.24,h*.28,'#fff0b8',sw*.4)}
 for(let i=0;i<4;i++){const p=((t*.9+i*.27+sd*.31)%1);c.globalAlpha=1-p;c.fillStyle=p<.5?'#ffd27a':'#ff7a2a';c.fillRect(x+Math.sin(t*3+i*1.9+sd)*4*s,y-6*s-p*20*s,Math.max(1,.8*s),Math.max(1,.8*s))}
 c.globalAlpha=1}
  const WX5=new Map();
  function rectSubtract5(a,b){
    const x=Math.max(a.x,b.x),y=Math.max(a.y,b.y),xx=Math.min(a.x+a.w,b.x+b.w),yy=Math.min(a.y+a.h,b.y+b.h);
    if(x>=xx||y>=yy)return[a];const out=[];
    if(y>a.y)out.push({x:a.x,y:a.y,w:a.w,h:y-a.y});
    if(yy<a.y+a.h)out.push({x:a.x,y:yy,w:a.w,h:a.y+a.h-yy});
    if(x>a.x)out.push({x:a.x,y,w:x-a.x,h:yy-y});
    if(xx<a.x+a.w)out.push({x:xx,y,w:a.x+a.w-xx,h:yy-y});
    return out;
  }
  function weatherPath6(c,z){if(z.poly?.length){z.poly.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();}else c.rect(z.x,z.y,z.w,z.h);}
  function drawWeather5(c,map,now,x0,y0,x1,y1){
    const z=map.weatherZones;
    for(let i=0;i<z.length;i++){
      const a=z[i];if(a.wx==='clear'||a.x>x1||a.y>y1||a.x+a.w<x0||a.y+a.h<y0)continue;
      const key=a.id+'|'+a.wx;let fx=WX5.get(key);if(!fx)fx=createWeather5();
      WX5.delete(key);WX5.set(key,fx);while(WX5.size>4)WX5.delete(WX5.keys().next().value);
      // Use the exact same polygon and precedence as server weatherAtPoint; no double stacking.
      c.save();c.beginPath();weatherPath6(c,a);c.clip();
      for(let j=i+1;j<z.length;j++){const b=z[j];if(b.x>a.x+a.w||b.x+b.w<a.x||b.y>a.y+a.h||b.y+b.h<a.y)continue;c.beginPath();c.rect(-1,-1,map.W+2,map.H+2);weatherPath6(c,b);c.clip('evenodd');}
      try{fx(c,a.x,a.y,a.w,a.h,now,{wx:a.wx},{map:0,id:a.id,poly:a.poly});}catch(e){console.warn('[GW weather]',e);}
      c.restore();
    }
  }

  function npcVisual7(now,dt){
    let src=ST.liveMeta?.npcs||[];if(ST.mode==='sandbox'&&ST.sim){let p=ST._npcWireCache7;if(!p||p.sim!==ST.sim||p.time!==ST.sim.time||p.side!==ST.mySide){p={sim:ST.sim,time:ST.sim.time,side:ST.mySide,src:ST.sim._npcWire(ST.mySide)};ST._npcWireCache7=p;}src=p.src;}
    ST._npcViews7??=new Map();const seen=new Set(),out=[];
    for(const n of src){
      seen.add(n.id);let v=ST._npcViews7.get(n.id);
      if(!v||n.dead||Math.hypot(v.x-n.x,v.y-n.y)>100){v={x:n.x,y:n.y,dir:n.dir===1?0:Math.PI,phase:0};ST._npcViews7.set(n.id,v);}
      else{const a=1-Math.exp(-Math.max(.001,dt||.016)*18),ox=v.x,oy=v.y,x=v.x+(n.x-v.x)*a,y=v.y+(n.y-v.y)*a,map=getActiveMap();if(!map||CORE.walkClear(map,v.x,v.y,x,y,0)){v.x=x;v.y=y;}else{v.x=n.x;v.y=n.y;}const dx=v.x-ox,dy=v.y-oy,d=Math.hypot(dx,dy);if(d>.025){v.phase=(v.phase||0)+d/32;v.dir=Math.atan2(dy,dx);const r=dy/d;v.view=r>.92?2:r>.38?1:r<-.92?4:r<-.38?3:0;}}
      out.push({...n,x:v.x,y:v.y,angle:Number.isFinite(n.face)&&(n.lunge>0||n.cast)?n.face:n.mv?v.dir:(n.dir===1?0:Math.PI),walkPhase:(v.phase||0)%1,view:v.view||0});
    }
    for(const id of ST._npcViews7.keys())if(!seen.has(id))ST._npcViews7.delete(id);
    return out;
  }
  const npcCol7={fire:'#ff9a50',ice:'#b8e1ff',poison:'#88e878',dark:'#bc78ff',thunder:'#ffe765',blood:'#ff6477',earth:'#bc9b68',holy:'#ffe9a0',water:'#64c8ff',wind:'#aceddc',bone:'#e0d8ba',arcane:'#fa9bea',web:'#e3e3f0',gold:'#ffd670',ink:'#9780e5',time:'#ffe3a9',mirror:'#c8e0ff',nature:'#99db65'};
  function npcShape7(c,cast,active){
    if(!cast||!cast.p)return;
    const p=cast.p,P=cast.shape||{},kind=cast.kind,a=p.a||0,color=npcCol7[cast.el]||'#c58bff';
    c.save();c.lineWidth=active?3:1.5;c.strokeStyle=color;c.fillStyle=color;
    function shape(path){c.beginPath();path();c.globalAlpha=active?.18:.10;c.fill();c.globalAlpha=active?.75:.55;c.stroke();}
    function circle(x,y,r){if(Number.isFinite(x)&&Number.isFinite(y)&&r>0)shape(()=>c.arc(x,y,r,0,Math.PI*2));}
    function line(a,len,w){if(!(len>0))return;c.save();c.translate(p.x,p.y);c.rotate(a);shape(()=>c.rect(0,-w/2,len,w));c.restore();}
    if(kind==='zones'){for(const z of p.z||[])circle(z.x,z.y,P.r||20);}
    else if(kind==='wave'){shape(()=>{c.arc(p.x,p.y,P.r1||140,0,Math.PI*2);c.moveTo(p.x+(P.r0||30),p.y);c.arc(p.x,p.y,P.r0||30,0,Math.PI*2,true);});}
    else if(kind==='cone'){shape(()=>{c.moveTo(p.x,p.y);c.arc(p.x,p.y,P.len||120,a-(P.ang||1)/2,a+(P.ang||1)/2);c.closePath();});}
    else if(kind==='line'||kind==='charge')line(a,p.l||P.len||120,P.w||20);
    else if(kind==='cross'){for(let i=0;i<(P.n||4);i++)line(a+i*Math.PI*2/(P.n||4),P.len||140,P.w||18);}
    else if(kind==='leap'||kind==='drain')circle(p.tx,p.ty,P.r||32);
    else circle(p.x,p.y,P.r||60);
    c.restore();
  }
  function npcDraw7(c,n,now){
    if(!G.DG||typeof G.DG._md!=='function')return;
    const mw=G.DG._mw?.(),sp=mw?.SP?.[n.k],sx=mw?.SPX?.[n.k];if(!sp)return;
    const m={k:n.k,n:n.n,sh:G.BXS_ON&&G.PXE?.SPEC?.['bx_'+n.k]?'bx_'+n.k:sp[1],col:sp[2],x:n.x,y:n.y,mx:n.mx,hp:n.hp,dead:n.dead?1:0,f:n.dead?n.age:now/1000,dir:n.dir||1,hit:n.hit||0,mv:n.mv?1:0,lunge:n.lunge||0,big:!!sx?.big,ox:0,oy:0,sw:0,_mw:true,_rt:now/1000,_bmv:n.mv?now:0,_mv:n.mv?now:0,_v:n.view||0,_bdir:n.angle??(n.dir===1?0:Math.PI),bcast:n.cast?Math.max(.001,.35*n.cast.left/n.cast.total):null,alreadyBoss:!!n.boss,bjz:n.bjz||0,bsk:n.boss&&G.BSKD?(new Set(['gobk','bmq','dforeman','bookie','faceless','ikcrab','cgrif','oknt','ffac','hpri','smwd','pace','forg','hrsp','ckkp','whnt']).has(n.k)?1:2):0,bs:{en:n.hp<n.mx*.25},dk:'cut'};
    // Tower BSKD.post draws a second name/HP bar. Keep native pre/body aura and animation,
    // but suppress only that HUD pass within the synchronous GW draw.
    const bs=G.BSKD,post=m.bsk&&bs?.post;
    if(post)bs.post=()=>{};
    c.save();try{
      const rig=G.TFX?.MAP?.[n.k],P=G.PXBOSS;
      let drew=false;
      if(n.boss&&rig&&P?.on&&P.RB?.[rig[0]]&&G.TFX?.on){
        const [key,H]=rig;P.warm(key,false);
        const st=n.dead?'die':n.cast?'cast':n.lunge>0?'atk':n.mv?'walk':'idle';
        const ph=n.dead?Math.min(1,n.age/2.4):n.cast?Math.max(0,Math.min(.99,1-n.cast.left/Math.max(.001,n.cast.total))):n.lunge>0?Math.max(0,Math.min(1,1-n.lunge/.3)):n.mv?n.walkPhase:(now%1900)/1900;
        if(!n.dead&&m.bsk&&bs?.pre)bs.pre(c,m,now);
        const a=n.dead?Math.max(0,Math.min(1,(3.3-n.age)/.7)):1;
        drew=!!P.draw(c,{key,x:Math.round(n.x),y:Math.round(n.y-(n.bjz||0)),H,st,ph,dir:n.angle,a,glow:null,ga:.45,flash:!n.dead&&n.hit>0?.5:0,now});
        if(drew)n.height7=H;
      }
      if(!drew)G.DG._md(c,m,now);
    }catch(err){if(!ST._npcRenderErr7){ST._npcRenderErr7=true;console.warn('[GW] Tower NPC renderer',err);}}finally{if(post)bs.post=post;c.restore();}
    n.height7=n.height7||G.DG.visualHeight?.(m)||(n.boss?50:28);
  }
  function npcLabel7(c,n,z){
    if(n.dead||!n.height7)return;const w=n.boss?62:36,m=Math.min(1.25,1.15/z);
    c.save();c.translate(n.x,n.y-n.height7-12);c.scale(m,m);
    c.font=n.boss?'bold 11px sans-serif':'9px sans-serif';c.textAlign='center';c.fillStyle='#fff0ba';c.strokeStyle='#171116';c.lineWidth=2;
    const label=n.boss?n.n+' · ชั้น '+n.floor:n.n;c.strokeText(label,0,-5);c.fillText(label,0,-5);
    c.fillStyle='#201624';c.fillRect(-w/2-1,-1,w+2,7);c.fillStyle=n.boss?'#e9a84d':'#b27ce8';c.fillRect(-w/2,0,w*Math.max(0,n.hp/n.mx),5);
    if(n.cast){c.fillStyle='#efd0ff';c.strokeText(n.cast.n,0,-18);c.fillText(n.cast.n,0,-18);c.fillStyle='#322638';c.fillRect(-w/2,7,w,2);c.fillStyle='#cf95ff';c.fillRect(-w/2,7,w*(1-Math.max(0,Math.min(1,n.cast.left/n.cast.total))),2);}
    c.restore();
  }

  function smoothUnits5(now,dt){
    const units=getVisibleUnits(),keys=new Set(units.map(u=>u.id)),map=getActiveMap();for(const id of ST.liveVisual.keys())if(!keys.has(id))ST.liveVisual.delete(id);
    return units.map(u=>{
      let v=ST.liveVisual.get(u.id),life=u.life||0;
      if(!v||v.life!==life||Math.hypot(v.x-u.x,v.y-u.y)>350){v={x:u.x,y:u.y,life,lastX:u.x,lastY:u.y,phase:0};ST.liveVisual.set(u.id,v);}
      const f=1-Math.exp(-Math.max(.001,dt)*13),x=v.x+(u.x-v.x)*f,y=v.y+(u.y-v.y)*f;
      if(!map||CORE.walkClear(map,v.x,v.y,x,y,0)){v.x=x;v.y=y;}else{v.x=u.x;v.y=u.y;v.lastX=u.x;v.lastY=u.y;}
      if(Math.hypot(u.x-v.x,u.y-v.y)<.18){v.x=u.x;v.y=u.y;}
      const motion=Math.hypot(v.x-v.lastX,v.y-v.lastY);v.phase=(v.phase||0)+motion/5;v.lastX=v.x;v.lastY=v.y;
      return {...u,x:v.x,y:v.y,walkPhase5:v.phase,mv:!u.dead&&(motion>.025)};
    });
  }
  function follow5(cam,u,dt){
    if(!cam.follow||!u)return;
    const life=u.life||0,d=Math.hypot(u.x-cam.x,u.y-cam.y);
    if(cam.life!==life||d>500){cam.x=u.x;cam.y=u.y;cam.life=life;return;}
    // Smooth dead-zone absorbs sub-step and separation jitter. Only sustained travel shifts the view.
    const zone=10,fac=d>zone?(d-zone)/d*(1-Math.exp(-dt*4.2)):0;
    cam.x+=(u.x-cam.x)*fac;cam.y+=(u.y-cam.y)*fac;
  }
  function bubble5(c,x,y,txt,fs,team){
    const text=window.I18N?.get?.()==='en'?I18N.t(String(txt||'')):String(txt||'').slice(0,110);if(!text)return;c.save();c.font='600 '+fs+'px Sarabun,sans-serif';
    const lines=[];let cur='';let parts;try{parts=Array.from(new Intl.Segmenter(window.I18N?.get?.()==='en'?'en':'th',{granularity:'word'}).segment(text),s=>s.segment);}catch(e){parts=Array.from(text);}
    for(const p of parts){if(cur&&c.measureText(cur+p).width>fs*13){lines.push(cur);cur=p;}else cur+=p;}if(cur)lines.push(cur);const maxLines=window.I18N?.get?.()==='en'?5:3;if(lines.length>maxLines){lines.length=maxLines;lines[maxLines-1]+='…';}
    const w=Math.min(fs*15,Math.max(...lines.map(l=>c.measureText(l).width))+fs*1.6),h=lines.length*fs*1.35+fs,xx=x-w/2,yy=y-h-6;
    c.fillStyle='rgba(19,14,25,.96)';c.strokeStyle=team?'#d7ae69':'#c56b78';c.lineWidth=1;c.beginPath();if(c.roundRect)c.roundRect(xx,yy,w,h,5);else c.rect(xx,yy,w,h);c.fill();c.stroke();
    c.beginPath();c.moveTo(x-5,yy+h-.5);c.lineTo(x,yy+h+6);c.lineTo(x+5,yy+h-.5);c.closePath();c.fill();c.stroke();c.fillStyle='#fff0d0';c.textAlign='center';for(let i=0;i<lines.length;i++)c.fillText(lines[i],x,yy+fs*1.18+i*fs*1.35,w-5);c.restore();
  }
  function projectile5(c,f,p){
    const x=f.x+(f.tx-f.x)*p,y=f.y+(f.ty-f.y)*p,a=Math.atan2(f.ty-f.y,f.tx-f.x);
    c.save();c.translate(x,y);c.rotate(a);
    if(f.ak==='bow'){c.globalAlpha=.4;c.fillStyle='#fff';c.fillRect(-15,-.5,11,1);c.globalAlpha=1;c.fillStyle='#7a5a3a';c.fillRect(-7,-.5,9,1);c.fillStyle='#d8dde6';c.beginPath();c.moveTo(1,-1.7);c.lineTo(4,0);c.lineTo(1,1.7);c.fill();c.fillStyle='#e8e0d0';c.fillRect(-9,-1.5,3,3);}
    else if(f.ak==='gun'){c.fillStyle='#ffb84a';c.globalAlpha=.6;c.fillRect(-15,-1,12,2);c.globalAlpha=1;c.fillStyle='#fff6c8';c.fillRect(-7,-.6,9,1.2);}
    else{for(let i=5;i>=0;i--){c.globalAlpha=(1-i/6)*.65;c.fillStyle=f.col||'#c49cff';c.beginPath();c.arc(-i*3.5,0,Math.max(1,3.2-i*.38),0,6.283);c.fill();}c.globalAlpha=1;c.fillStyle='#fff';c.beginPath();c.arc(0,0,1.5,0,6.283);c.fill();}c.restore();
  }
  function impact5(c,f,p){
    const fade=1-p,dir=f.dir||1,wt=f.wt||'sword';c.save();c.translate(f.x,f.y);c.scale(dir,1);c.globalAlpha=fade;
    const range=['gun','bow','staff','tome','scepter'].includes(wt);
    if(!range){const r=f.big?21:15,span=2.5*Math.min(1,p*1.8),th=Math.max(.6,3.4*fade);c.fillStyle=f.col||'#fff0cd';c.beginPath();c.arc(0,0,r,-1.25,-1.25+span);c.arc(-th*.8,0,r-th,-1.25+span,-1.25,true);c.closePath();c.fill();c.globalAlpha*=.6;c.strokeStyle='#fff';c.lineWidth=.8;c.beginPath();c.arc(0,0,r+.5,-1.25,-1.25+span);c.stroke();}
    for(let i=0;i<(f.big?10:5);i++){const a=i*2.399+f.x,r=(5+p*20)*(i%3/3+.55);c.globalAlpha=fade;c.fillStyle=i%2?'#fff3c3':range?'#9fc6e9':'#e8aa66';c.fillRect(Math.cos(a)*r,Math.sin(a)*r*.66,1.4,1.4);}
    c.restore();
  }

  function activeStatuses7(u){return ST.mode==='sandbox'?statusList7(u,ST.sim?.time||0):unpackStatus7(u.bs7);}
  function bagCount7(u){return ST.mode==='sandbox'?(u.bag||{}):Object.fromEntries(String(u.bag7||'0/0/0').split('/').map((n,i)=>[['hp','mp','food'][i],Number(n)||0]));}
  const statusNative7=new Set(['atk','def','spd','hot','shd','ward','prt','crit','ls','rage','awk','poi','bld','slw','para','ddown','stun']);
  const statusAlt7={burn:['#ff9d56','rage',1],weak:['#f3919d','atk',1],mark:['#f5b87b','crit',1],fear:['#ca91ef','para',1],hide:['#a1d5b5','shd'],safe:['#ffdc92','ward'],taunt:['#efb4a8','rage',1],cover:['#9ecefe','def'],recover:['#7ce3b3','hot'],drink:['#7dc5fb','ls'],food:['#d6bd6f','hot'],cast:['#b1a0ff','awk'],dot:['#cf82b0','bld',1],nightup:['#e2c2ff','awk'],nightdown:['#9babc8','slw',1]};
   function statusGlyph7(c,k,x,y,col){c.fillStyle=col;c.strokeStyle=col;c.lineWidth=.8;
  switch(k){
   case'atk':c.beginPath();c.moveTo(x-1.8,y+1.8);c.lineTo(x+1.8,y-1.8);c.stroke();c.fillRect(x-1.6,y+.4,1.6,.7);c.fillRect(x-1.1,y-.3,.7,1.6);break;
   case'def':c.beginPath();c.moveTo(x-1.8,y-1.6);c.lineTo(x+1.8,y-1.6);c.lineTo(x+1.6,y+.3);c.lineTo(x,y+2);c.lineTo(x-1.6,y+.3);c.closePath();c.fill();break;
   case'spd':c.beginPath();c.moveTo(x-1.8,y-1.6);c.lineTo(x,y);c.lineTo(x-1.8,y+1.6);c.moveTo(x,y-1.6);c.lineTo(x+1.8,y);c.lineTo(x,y+1.6);c.stroke();break;
   case'hot':c.fillRect(x-.5,y-1.8,1,3.6);c.fillRect(x-1.8,y-.5,3.6,1);break;
   case'shd':c.beginPath();c.arc(x,y,1.8,0,7);c.stroke();c.fillRect(x-.8,y-1,.8,.8);break;
   case'ward':c.beginPath();c.ellipse(x,y-1.2,1.8,.7,0,0,7);c.stroke();c.fillRect(x-.5,y-.3,1,2.1);break;
   case'prt':c.beginPath();c.moveTo(x,y-1.9);c.lineTo(x+1.8,y);c.lineTo(x,y+1.9);c.lineTo(x-1.8,y);c.closePath();c.stroke();break;
   case'crit':c.beginPath();c.arc(x,y,1.5,0,7);c.stroke();c.fillRect(x-.35,y-2.1,.7,1);c.fillRect(x-.35,y+1.1,.7,1);c.fillRect(x-2.1,y-.35,1,.7);c.fillRect(x+1.1,y-.35,1,.7);break;
   case'ls':c.beginPath();c.moveTo(x,y-2);c.quadraticCurveTo(x+1.9,y+.6,x,y+1.8);c.quadraticCurveTo(x-1.9,y+.6,x,y-2);c.fill();break;
   case'rage':c.beginPath();c.moveTo(x-1.6,y+1.8);c.quadraticCurveTo(x-2,y-.6,x-.4,y-2);c.quadraticCurveTo(x-.2,y-.4,x+.6,y-1.2);c.quadraticCurveTo(x+2,y+.4,x+1.4,y+1.8);c.closePath();c.fill();break;
   case'poi':c.beginPath();c.moveTo(x,y-2);c.quadraticCurveTo(x+1.9,y+.6,x,y+1.8);c.quadraticCurveTo(x-1.9,y+.6,x,y-2);c.fill();c.fillStyle='#120c1c';c.fillRect(x-.6,y+.1,.5,.5);c.fillRect(x+.2,y+.1,.5,.5);break;
   case'bld':c.beginPath();c.moveTo(x,y-2);c.quadraticCurveTo(x+1.9,y+.6,x,y+1.8);c.quadraticCurveTo(x-1.9,y+.6,x,y-2);c.fill();break;
   case'slw':c.beginPath();c.moveTo(x-1.8,y-1.8);c.lineTo(x,y);c.lineTo(x+1.8,y-1.8);c.moveTo(x-1.8,y);c.lineTo(x,y+1.8);c.lineTo(x+1.8,y);c.stroke();break;
   case'para':c.beginPath();c.moveTo(x+.6,y-2);c.lineTo(x-1.2,y+.2);c.lineTo(x+.4,y+.2);c.lineTo(x-.6,y+2);c.lineTo(x+1.4,y-.4);c.lineTo(x-.2,y-.4);c.closePath();c.fill();break;
   case'ddown':c.beginPath();c.moveTo(x-1.8,y-1.6);c.lineTo(x+1.8,y-1.6);c.lineTo(x+1.6,y+.3);c.lineTo(x,y+2);c.lineTo(x-1.6,y+.3);c.closePath();c.stroke();c.beginPath();c.moveTo(x-1,y-.4);c.lineTo(x,y+.8);c.lineTo(x+1,y-.4);c.stroke();break;
   case'stun':c.beginPath();c.arc(x,y,1.6,0,4.7);c.stroke();c.fillRect(x+1.2,y-.4,.8,.8);break;
   case'awk':c.beginPath();for(let i=0;i<10;i++){const a=-1.5708+i*.628,r=i%2?.8:2;c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r)}c.closePath();c.fill();break}}

  function statusIcon7(c,k,x,y,m,f){
    if(statusNative7.has(k)&&typeof G.SFX13?.icon==='function'){G.SFX13.icon(c,k,x,y,m,f||null);return;}
    const vals=statusAlt7[k]||({aura8:['#e8bc75','awk'],confuse8:['#e066ff','para',1],curse8:['#8e54e9','ddown',1],atk:['#f7d27f','atk'],def:['#80b4f7','def'],spd:['#80e9e0','spd'],hot:['#82edaa','hot'],shd:['#8acbff','shd'],ward:['#f8d58a','ward'],prt:['#f8d58a','prt'],crit:['#f5d573','crit'],ls:['#ed9db1','ls'],rage:['#ff776b','rage'],awk:['#fbd66f','awk'],poi:['#8fdf72','poi',1],bld:['#ff6873','bld',1],slw:['#7ca8f9','slw',1],para:['#ffdf7a','para',1],ddown:['#fa927b','ddown',1],stun:['#ffe04a','stun',1]})[k];
    if(!vals)return;const [col,g,deb]=vals;c.save();c.translate(x,y);c.scale(m,m);c.fillStyle=deb?'#3a0a12e6':'#120c1cdd';c.beginPath();c.arc(0,0,4.3,0,7);c.fill();c.strokeStyle=col;c.lineWidth=1.1;c.beginPath();c.arc(0,0,3.9,-Math.PI/2,-Math.PI/2+Math.PI*2*(f||1));c.stroke();statusGlyph7(c,g,0,0,col);c.restore();
  }
  function nameplate7(c,u,z){
    const mine=u.uid===ST.myUid,friendly=u.side===ST.mySide,m=Math.min(1.25,1.15/z),bw=38,bx=-bw/2,by=0;
    c.save();c.translate(u.x,u.y-44);c.scale(m,m);c.fillStyle='#0d0915e0';c.fillRect(bx-1,by-1,bw+2,15);
    c.fillStyle=mine?'#ffd84a':friendly?'#52e088':'#ff546e';c.fillRect(bx,by,bw*Math.max(0,Math.min(1,u.hp/Math.max(1,u.mx))),5);
    const mp=ST.mode==='sandbox'?u.mp:u.mana,sta=ST.mode==='sandbox'?u.st:u.sta;
    c.fillStyle='#64aaff';c.fillRect(bx,by+6,bw*Math.max(0,Math.min(1,(mp||0)/100)),3);
    c.fillStyle='#dfbf66';c.fillRect(bx,by+10,bw*Math.max(0,Math.min(1,(sta??100)/100)),3);
    const shield=(u.shield||0)+(ST.mode==='sandbox'?((u.hshd||0)+(u.auraShield8||0)):0);if(shield>0){c.fillStyle='#7ec8ff';c.fillRect(bx,by-3,bw*Math.min(1,shield/Math.max(1,u.mx)),2);}
    c.font=mine?'bold 12px sans-serif':'11px sans-serif';c.textAlign='center';c.strokeStyle='#100d16';c.lineWidth=2.2;c.strokeText(u.n,0,by-5);c.fillStyle=mine?'#fff3a8':'#eef4ff';c.fillText(u.n,0,by-5);
    const L=activeStatuses7(u);for(let i=0;i<L.length;i+=6){const row=L.slice(i,i+6);row.forEach(([k,f],j)=>statusIcon7(c,k,(j-(row.length-1)/2)*10,by-17-10*Math.floor(i/6),.95,f?f/10:null));}
    c.restore();
  }
  // Tower illumination adapted to Guild War: authoritative match clock, shared
  // phase, one screen-bounded darkness canvas, cached radial masks. Never
  // inspect hidden simulation state or change the server's vision/combat rules.
  function dayNight7(elapsed,phase){
    if(phase==='prep')return {alpha:0,warm:.018,icon:'☀️',name:'กลางวัน'};
    const t=((Math.max(0,elapsed||0)%420)+420)%420,smooth=x=>x*x*(3-2*x);
    if(t<120)return {alpha:0,warm:.016,icon:'☀️',name:'กลางวัน'};
    if(t<180){const x=smooth((t-120)/60);return {alpha:.66*x,warm:.075*Math.sin(x*Math.PI),icon:'🌇',name:'พลบค่ำ'};}
    if(t<330)return {alpha:.66,warm:0,icon:'🌙',name:'กลางคืน'};
    if(t<390){const x=smooth((t-330)/60);return {alpha:.66*(1-x),warm:.063*Math.sin(x*Math.PI),icon:'🌅',name:'รุ่งสาง'};}
    return {alpha:0,warm:.016,icon:'☀️',name:'กลางวัน'};
  }
  function matchLight7(){
    const sim=ST.mode==='sandbox'?ST.sim:null,pkt=ST.liveMeta,phase=sim?.phase||pkt?.phase||'prep';
    // Legacy packets without elapsed intentionally use daylight, not a client-local
    // guess (would differ between spectators or reconnects).
    const elapsed=sim?Math.max(0,sim.rules.battleDurationSec-sim.battleLeft):Number.isFinite(pkt?.battleElapsed)?pkt.battleElapsed:Number.isFinite(pkt?.battleDurationSec)&&Number.isFinite(pkt?.battleLeft)?Math.max(0,pkt.battleDurationSec-pkt.battleLeft):0;
    const state=dayNight7(elapsed,phase);
    // Prefer authoritative factor, with identical pure cycle in sandbox.
    const factor=phase==='prep'?0:sim?(CORE.nightFactor7?.(elapsed)??state.alpha/.66):Number.isFinite(pkt?.nightFactor)?pkt.nightFactor:state.alpha/.66;
    return {...state,alpha:.66*Math.max(0,Math.min(1,factor))};
  }
  const lights7={dark:null,mask:null,amber:null,hero:null};
  function lightMasks7(){
    if(lights7.mask)return;
    // Same 128x128 cached radial mask technique as Tower; wide central
    // illumination, smooth decay, no per-frame gradient allocation.
    for(const [key,stops] of Object.entries({
      mask:[[0,'#000'],[.16,'rgba(0,0,0,.95)'],[.45,'rgba(0,0,0,.57)'],[.75,'rgba(0,0,0,.16)'],[1,'rgba(0,0,0,0)']],
      amber:[[0,'rgba(255,173,79,.20)'],[.27,'rgba(251,151,53,.13)'],[.60,'rgba(247,112,40,.036)'],[1,'rgba(247,112,40,0)']],
      hero:[[0,'rgba(235,210,165,.085)'],[.36,'rgba(235,210,165,.05)'],[1,'rgba(235,210,165,0)']]
    })){
      const cv=document.createElement('canvas');cv.width=cv.height=128;const c=cv.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64);for(const [n,col] of stops)g.addColorStop(n,col);c.fillStyle=g;c.fillRect(0,0,128,128);lights7[key]=cv;
    }
    lights7.dark=document.createElement('canvas');
  }
  function worldLights7(c,W,H,z,scene,visUnits,now){
    const state=matchLight7();if(state.alpha<.005&&state.warm<.005)return;
    c.save();c.imageSmoothingEnabled=true;
    // Golden-hour ambient tint remains subtle; no second weather overlay.
    if(state.warm>.005){c.fillStyle='rgba(255,165,88,'+state.warm+')';c.fillRect(0,0,W,H);}
    if(state.alpha<.005){c.restore();return;}
    lightMasks7();
    const cv=lights7.dark,scale=Math.min(.75,720/Math.max(W,H)),lw=Math.max(1,Math.ceil(W*scale)),lh=Math.max(1,Math.ceil(H*scale));
    if(cv.width!==lw||cv.height!==lh){cv.width=lw;cv.height=lh;}
    const l=cv.getContext('2d'),sources=[];
    const add=(x,y,r,a,kind,pulse=1)=>{
      const X=W/2+(x-ST.cam.x)*z,Y=H/2+(y-ST.cam.y)*z,R=r*z*pulse;
      if(X+R<0||X-R>W||Y+R<0||Y-R>H||!Number.isFinite(X+Y+R))return;
      sources.push([X,Y,R,a,kind]);
    };
    // visUnits is the exact audience-filtered renderer list. Dead/retreated
    // units and enemy stealth never emit a light, even via old interpolated state.
    for(const u of visUnits){
      if(u.dead||u.retreated||u.stealthed&&u.side!==ST.mySide)continue;
      const mine=u.uid===ST.myUid;add(u.x,u.y-12,mine?90:72,mine?1:.82,'hero');
    }
    // All scenery lights come from existing visible prop placements with audited
    // sprite-local anchors; never fabricate a floating flame/glow at the post.
    for(const item of scene){const p=item.p,a=p&&ChoirAtlas[p.id];if(!a?.light)continue;
      const x=p.x+(a.light[0]-a.pivot[0])*p.sc,y=p.y+(a.light[1]-a.pivot[1])*p.sc;
      add(x,y,CORE.lightRadius7(p),p.id==='fire0'?1:.91,'amber',1);
    }
    // Limit only scenery emitters (hero count is at most 40); prioritize by
    // distance if a crowded scene would create unnecessary offscreen passes.
    const heroes=sources.filter(s=>s[4]==='hero'),fires=sources.filter(s=>s[4]==='amber').sort((a,b)=>Math.hypot(a[0]-W/2,a[1]-H/2)-Math.hypot(b[0]-W/2,b[1]-H/2)).slice(0,32),draw=[...heroes,...fires];
    l.setTransform(1,0,0,1,0,0);l.globalCompositeOperation='source-over';l.globalAlpha=1;l.clearRect(0,0,lw,lh);
    l.setTransform(lw/W,0,0,lh/H,0,0);l.fillStyle='rgba(6,6,26,'+state.alpha+')';l.fillRect(0,0,W,H);
    l.globalCompositeOperation='destination-out';for(const [x,y,r,a] of draw){l.globalAlpha=a;l.drawImage(lights7.mask,x-r,y-r,r*2,r*2);}
    l.globalCompositeOperation='source-over';l.globalAlpha=1;c.drawImage(cv,0,0,W,H);
    // Restrained warm local lights; color contribution follows the darkness.
    // Use screen rather than an opaque orange disk (closer to Tower TLIGHT).
    c.globalCompositeOperation='screen';c.globalAlpha=state.alpha/.66*.72;
    for(const [x,y,r,a,kind] of draw)c.drawImage(lights7[kind],x-r,y-r,r*2,r*2);
    c.restore();
  }

  function renderBattlefield(dt, now) {
    const cv = ST.canvas, c = ST.ctx, map = getActiveMap();
    if (!cv || !c || !map) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = '#0d151d';
    c.fillRect(0, 0, W, H);

    const z = ST.cam.z;
    const vx0 = ST.cam.x - (W / 2) / z - 120, vy0 = ST.cam.y - (H / 2) / z - 120;
    const vx1 = ST.cam.x + (W / 2) / z + 120, vy1 = ST.cam.y + (H / 2) / z + 120;

    c.save();
    c.translate(W / 2, H / 2);
    c.scale(z, z);
    c.translate(-ST.cam.x, -ST.cam.y);

    drawArt4(c,map,vx0,vy0,vx1,vy1);water5(c,map,now,vx0,vy0,vx1,vy1);

    // 3. Objectives
    for (const o of map.objectives) {
      c.save();
      c.beginPath(); c.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      // Choir Reach already paints the static objective paving in its terrain tiles.
      // Keep the live ownership contour, capture progress and label; do not repaint
      // a second filled disk over the original map artwork.
      c.strokeStyle = o.owner === 'west' ? '#6cb4ff' : o.owner === 'east' ? '#ff6c84' : '#ffd86b';
      c.lineWidth = 2; c.setLineDash([8,5]);c.stroke();c.setLineDash([]);
      // Capture progress bar
      c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(o.x - 45, o.y + o.r + 6, 90, 8);
      const frac = Math.min(1, Math.abs(o.cap || 0) / 100);
      c.fillStyle = (o.cap || 0) >= 0 ? '#5aaeff' : '#ff5e78';
      c.fillRect(o.x - 45, o.y + o.r + 6, 90 * frac, 8);
      c.restore();
    }

    for(const t of (ST.mode==='sandbox'?ST.sim?.traps7?.filter(t=>t.side===ST.mySide&&t.until>ST.sim.time):ST.liveMeta?.traps7)||[]){c.save();c.strokeStyle='#d3b679';c.setLineDash([2,3]);c.beginPath();c.arc(t.x,t.y,9,0,Math.PI*2);c.stroke();c.restore();}
    // 4. Units — REAL Tower/Arena heroDraw + AU22FX + Weapon Swing + HP/Shield/Morale + Speech
    // Keep interpolation, but never promote a stale or concealed actor to a visible one.
    const permitted=getVisibleUnits();
    const byId=new Map((ST.renderUnits||[]).filter(u=>u.id!=null).map(u=>[u.id,u]));
    const visUnits=permitted.map(u=>byId.get(u.id)||u),ownVisual=visUnits.find(u=>u.uid===ST.myUid);
    const mw = G.DG && typeof G.DG._mw === 'function' ? G.DG._mw() : null;
    const scene=[];const npcs7=npcVisual7(now,dt);
    for(const n of npcs7){if(n.x<vx0-200||n.x>vx1+200||n.y<vy0-200||n.y>vy1+200)continue;npcShape7(c,n.cast,false);npcShape7(c,n.skillFx,true);scene.push({y:n.y,npc:n});}
    for(const u of visUnits){if(u.x<vx0||u.x>vx1||u.y<vy0||u.y>vy1||u.retreated)continue;scene.push({y:u.y,u});}
    for(const p of visibleProps6(vx0-200,vy0-160,vx1+200,vy1+210))scene.push({y:p.y,p});
    for(const w of map.walls)if(w.x+w.w>=vx0&&w.x<=vx1&&w.y+w.h>=vy0&&w.y-25<=vy1)scene.push({y:w.y+w.h,w});
    scene.sort((a,b)=>a.y-b.y);
    const rigHeroes8=scene.filter(x=>x.u&&!x.u.dead).map(x=>({u:x.u,h:getVisualHero(x.u).h}));G.V2H?.gwFrame?.(cv,rigHeroes8.map(x=>x.h),rigHeroes8.find(x=>x.u.uid===ST.myUid)?.h,now);
    for(const item of scene){
      if(item.p){propDraw5(c,item.p,now,ownVisual);continue;}if(item.w){wall5(c,item.w);continue;}
      if(item.npc){npcDraw7(c,item.npc,now);continue;}
      const u=item.u;
      if(u.dead){const age=ST.mode==='sandbox'?Math.max(0,ST.sim.time-(u.koAt??ST.sim.time)):Math.max(0,(u.koAge||0)/10);if(age<=3.5){const rec=getVisualHero(u);c.save();c.globalAlpha=age<2.5?1:Math.max(0,3.5-age);try{if(typeof G.drawDeath==='function')G.drawDeath(c,u.koTy||'stab',rec.h,Math.min(6,age),u.x,u.y,1.35);else if(mw)mw.heroDraw(c,rec.ag,u.x,u.y,1.35,{pose:'sleep',kneel:true,name:''},rec.held,true,false,now);}catch(e){}c.restore();}continue;}
      const isMine = u.uid === ST.myUid;
      const isFriendly = u.side === ST.mySide;

      c.save();
      if (u.stealthed) c.globalAlpha = isFriendly ? 0.55 : 0.78;
      if (u.dead) c.globalAlpha = 0.30;

      // Ground Ring (friendly blue / enemy red / my hero gold)
      c.beginPath(); c.ellipse(u.x, u.y + 2, isMine ? 16 : 12, isMine ? 6 : 4.5, 0, 0, Math.PI * 2);
      c.fillStyle = 'rgba(0,0,0,.45)'; c.fill();
      c.strokeStyle = isMine ? '#ffd84a' : isFriendly ? '#58b4ff' : '#ff5670';
      c.lineWidth = isMine ? 2.6 : 1.6; c.stroke();

      // Draw Real Chibi Hero via Tower/Arena heroDraw (with AU22FX aura!)
      const rec = getVisualHero(u);
      const ag = rec.ag;
      ag.x = u.x; ag.y = u.y; ag.dir = u.dir || 1; ag.mv = u.mv ? 1 : 0; ag.dead = u.dead ? 1 : 0;
      ag.at = u.at || 0; ag.ad = u.ad || 0.45; ag.hit = u.hit || 0;
      const using=ST.mode==='sandbox'?u.use7?.kind:u.using7,casting=ST.mode==='sandbox'?u.cast7:u.casting7;
      const pose=using?(using==='food'?'eat':'drink'):casting&&ag.at<=0?'pray':undefined;
      const step=(u.mv&&!u.dead&&!pose)?u.walkPhase5||0:null;
      const idleBob=!u.mv&&!u.dead&&ag.at<=0?Math.sin(now/260+(Number(String(u.id).split('_').pop())||0))*.35:0;
      const aura8=auraInfo8(u);if(aura8?.t&&!u.dead&&G.AU22GWFX){const age=ST.mode==='sandbox'?Math.max(0,ST.sim.time-u.auraAct8.start):(u.auraAge8||0)/10;try{G.AU22GWFX(c,ag,now,0,1,aura8.t,age)}catch(_){}}

      let drewReal = false;
      if (mw && typeof mw.heroDraw === 'function') {
        try {
          const pp = ag.at > 0 ? 1 - ag.at / ag.ad : -1;
          const e=pp<0?0:Math.sin(pp*Math.PI),D=u.dir||1;let ox=0,oy=idleBob;
          // Exactly the per-weapon Tower motion offsets, on the existing V2H rig.
          if(pp>=0){switch(ag.ak){case'sw':ox=D*e*5;break;case'slam':ox=D*e*4;oy=-Math.sin(Math.min(1,pp/.6)*Math.PI)*4;break;case'thr':ox=D*(pp<.3?-2*pp/.3:-2+14*Math.sin(Math.min(1,(pp-.3)/.7)*Math.PI));break;case'jab':ox=D*e*7;break;case'bow':ox=-D*e*2.5;break;case'gun':ox=-D*e*3;break;case'cast':oy=-e*2;break;}}
          const dp=defensePose8(u);if(dp&&!using){ox=dp.ox||0;oy=dp.oy||0;if(dp.an){ag.at=.45*(1-(dp.fi||1)/6);ag.ad=.45;ag.hit=0;}}
          // Reuse the game's native drink/eat rig, but not the lobby's magically appearing seat or ale mug.
          // Scoped to this synchronous Guild War draw; never alter Lobby/Tower global props.
          const props=G.PXPROP;
          if(using&&props){G.PXPROP={...props,eat_b:()=>{},drink:(cc,X,Y,k,d,t,h,fi)=>{
            const mouth=fi>=2&&fi<=4,xx=mouth?20:30,yy=mouth?24:43,col=using==='hp'?'#e75a66':'#65a9ef';
            const rect=(sx,sy,w,h,col)=>{const a=X+(sx-20)*k*d;cc.fillStyle=col;cc.fillRect(d>0?a:a-w*k,Y+(sy+4-67.5)*k,w*k,h*k)};
            rect(xx+1,yy-2,2,2,'#c5b49c');rect(xx,yy,4,5,'#433c53');rect(xx+.65,yy+1,2.7,3.3,col);rect(xx+.7,yy+.7,.7,2.5,'#f1e7de');rect(xx,yy+4.4,4,.6,'#b6b6ce');
          }};}
          try{mw.heroDraw(c, ag, u.x + ox, u.y+oy, 1.35, { kneel: !!u.dead, pose:u.dead?'sleep':pose, name: '', fs: 6, ar: rec.ar, glow:u.r>=5, dir:u.dir||1, step, sh:false }, using?null:rec.held, !!u.dead, ag.hit>.1&&!u.dead, now);}finally{if(using&&props)G.PXPROP=props;}
          drewReal = true;
        } catch (_) {}
      }
      if(aura8?.t&&!u.dead&&G.AU22GWFX){const age=ST.mode==='sandbox'?Math.max(0,ST.sim.time-u.auraAct8.start):(u.auraAge8||0)/10;try{G.AU22GWFX(c,ag,now,1,1,aura8.t,age)}catch(_){}}
      if (!drewReal) {
        c.fillStyle = isFriendly ? '#4ea3ff' : '#ff5c77';
        c.beginPath(); c.arc(u.x, u.y - 12, 11, 0, Math.PI * 2); c.fill();
      }

      if(!u.dead&&typeof G._drawStatusFX==='function'){const L=activeStatuses7(u),has=k=>L.some(a=>a[0]===k);try{G._drawStatusFX(c,u.x,u.y,1.35,{stun:has('para')||has('stun'),poi:has('poi'),slw:has('slw')},now,u.heroId|0)}catch(_){}}
      c.restore();
    }

    // Place objective names above the tallest landmark so they remain legible without concealing props.
    for(const o of map.objectives){if(o.x+o.r<vx0||o.x-o.r>vx1||o.y+o.r<vy0||o.y-o.r>vy1)continue;
      const y=o.y-o.r-(o.type==='citadel'?53:o.type==='watchtower'?52:28), label=o.name;
      c.save();c.font='600 12px Sarabun,sans-serif';c.textAlign='center';const w=c.measureText(label).width+15;
      c.fillStyle='#160f1be8';c.strokeStyle=o.owner==='west'?'#729ccb':o.owner==='east'?'#c87c86':'#bca16e';c.lineWidth=1;
      c.beginPath();if(c.roundRect)c.roundRect(o.x-w/2,y-14,w,19,4);else c.rect(o.x-w/2,y-14,w,19);c.fill();c.stroke();c.fillStyle='#f4e3c1';c.fillText(label,o.x,y);c.restore();
    }
    // bubbles are a distinct, limited overlay, so the speech can remain legible over a canopy.
    const speakers=visUnits.filter(u=>!u.dead&&!u.retreated&&u.x>=vx0&&u.x<=vx1&&u.y>=vy0&&u.y<=vy1&&(ST.mode==='sandbox'?u.speech&&ST.sim.time<u.speechUntil:u.spch)&&!G.SSCastUI?.war(u,ST.mode==='sandbox'?ST.sim.time:NaN,ST.mode==='sandbox')).sort((a,b)=>(b.uid===ST.myUid?1:0)-(a.uid===ST.myUid?1:0)||Math.hypot(a.x-ST.cam.x,a.y-ST.cam.y)-Math.hypot(b.x-ST.cam.x,b.y-ST.cam.y)).slice(0,3);
    for(const u of speakers)bubble5(c,u.x,u.y-68-10*Math.ceil(activeStatuses7(u).length/6),ST.mode==='sandbox'?u.speech:u.spch,10,u.side===ST.mySide);
    // 5. Projectiles & Real Tower/Arena VFX (SKX.drawZ + Weapon-specific combat + FCT)
    const fxOff=(x,y,tx=x,ty=y,pad=400)=>[x,y,tx,ty].every(Number.isFinite)&&(Math.max(x,tx)+pad<vx0||Math.min(x,tx)-pad>vx1||Math.max(y,ty)+pad<vy0||Math.min(y,ty)-pad>vy1);
    for (let i = ST.slashFx.length - 1; i >= 0; i--) {
      const f = ST.slashFx[i]; f.t = Number.isFinite(f.born8)?Math.max(0,(now-f.born8)/1000):f.t+dt;
      if (f.t >= f.life) { ST.slashFx.splice(i, 1); continue; }
      if(fxOff(f.x,f.y,f.tx??f.x,f.ty??f.y))continue;
      const p = f.t / f.life;
      c.save(); c.globalAlpha = 1 - p;
      if(f.kind==='slash'){impact5(c,f,p);}
      else if(f.kind==='shot'){projectile5(c,f,p);}else if(f.kind==='defense'){nativeDefenseFx8(c,f,p);}
      else if (f.kind === 'ko') {
        c.strokeStyle = '#ff647c'; c.lineWidth = 3;
        c.beginPath(); c.arc(f.x, f.y - 10, 10 + p * 34, 0, Math.PI * 2); c.stroke();
      }
      c.restore();
    }
    for (let i = ST.zfx.length - 1; i >= 0; i--) {
      const f = ST.zfx[i]; f.Z.t = Number.isFinite(f.born8)?Math.max(0,(now-f.born8)/1000):f.Z.t+dt; f.life=f.mx-f.Z.t;
      if (f.life <= 0) { ST.zfx.splice(i, 1); continue; }
      if(fxOff(f.Z.sx,f.Z.sy,f.Z.tx??f.Z.x,f.Z.ty??f.Z.y,Math.max(400,(f.Z.range||0)+120)))continue;
      if (f.Z.fk && G.SKX && typeof G.SKX.drawZ === 'function' && G.SKX.V && G.SKX.V[f.Z.fk]) {
        try { c.save(); G.SKX.drawZ(c, f.Z, 0.95); c.restore(); continue; } catch (_) {}
      }
      const p = 1 - f.life / f.mx;
      c.save(); c.globalAlpha = 1 - p;
      c.strokeStyle = f.Z.A; c.lineWidth = 3.5;
      c.beginPath(); c.arc(f.Z.x, f.Z.y - 10, Math.min(82,Math.max(14,f.Z.range||64))*(.28+.72*p), 0, Math.PI * 2); c.stroke();
      c.restore();
    }
    for (let i = ST.fcts.length - 1; i >= 0; i--) {
      const f = ST.fcts[i]; f.t = Number.isFinite(f.born8)?Math.max(0,(now-f.born8)/1000):f.t+dt;
      if (f.t >= f.life) { ST.fcts.splice(i, 1); continue; }
      if(fxOff(f.x,f.y,f.x,f.y,120))continue;
      const p = f.t / f.life;
      c.save();c.globalAlpha=1-p;
      if(G.FCT?.on&&typeof G.FCT.draw==='function'){try{if(G.FCT.draw(c,{x:f.x,y:f.y,text:f.txt,col:f.col,p,size:f.crit?12:f.sk?10:10.5,rise:f.sk?18:28,sk:!!f.sk,crit:!!f.crit,big:!!f.crit,kind:f.kind||(f.crit?'crit':f.sk?'sk':'dmg')})){c.restore();continue;}}catch(e){}}
      c.font=f.crit||f.sk?'bold 16px sans-serif':'bold 13px sans-serif';
      c.textAlign = 'center'; c.fillStyle = '#000';
      c.fillText(f.txt, f.x + 1, f.y - p * 32 + 1);
      c.fillStyle = f.col;
      c.fillText(f.txt, f.x, f.y - p * 32);
      c.restore();
    }

    if(!matchMedia("(prefers-reduced-motion:reduce)").matches) drawWeather5(c,map,now,vx0,vy0,vx1,vy1);
    ChoirArt.boundaries(c,map);
    c.restore();

    // The world layer is dimmed once; HTML HUD and tactical minimap stay clear.
    worldLights7(c,W,H,z,scene,visUnits,now);

    // R7-post-light nameplates: status symbols remain readable without making the world brighter.
    c.save();c.translate(W/2,H/2);c.scale(z,z);c.translate(-ST.cam.x,-ST.cam.y);
    for(const n of npcs7)if(n.x>=vx0-100&&n.x<=vx1+100&&n.y>=vy0-100&&n.y<=vy1+100)npcLabel7(c,n,z);
    for(const u of visUnits)if(!u.dead&&!u.retreated&&u.x>=vx0&&u.x<=vx1&&u.y>=vy0&&u.y<=vy1)nameplate7(c,u,z);
    if(G.SSCastUI){const sandbox=ST.mode==='sandbox',clock=sandbox?ST.sim.time:NaN;
      G.SSCastUI.drawMany(c,visUnits.filter(u=>!u.dead&&!u.retreated&&u.x>=vx0&&u.x<=vx1&&u.y>=vy0&&u.y<=vy1).flatMap(a=>{
        const state=G.SSCastUI.war(a,clock,sandbox);return state?[{a,state,up:73+10*Math.ceil(activeStatuses7(a).length/6),priority:a.uid===ST.myUid?2:a.side===ST.mySide?1:0}]:[];
      }));
    }
    c.restore();
    // 7. Screen-Space Tactical Minimap (Bottom-Right)
    const {w:mmW,h:mmH,x:mmX,y:mmY}=ST.minimap=minimapRect4(W,H,map);
    c.save();
    c.fillStyle='#100b16';c.fillRect(mmX-2,mmY-2,mmW+4,mmH+4);c.fillStyle='#211c25';c.fillRect(mmX,mmY,mmW,mmH);
    c.strokeStyle='#aa895e';c.lineWidth=1;c.strokeRect(mmX-1,mmY-1,mmW+2,mmH+2);
    const sx = mmW / map.W, sy = mmH / map.H;
    ChoirArt.minimap(c,map,mmX,mmY,mmW,mmH);
    for (let zi = 1; zi < map.weatherZones.length; zi++) {
      const wz = map.weatherZones[zi];
      c.fillStyle = { rain: 'rgba(70,140,255,.22)', fog: 'rgba(210,225,235,.22)', storm: 'rgba(130,100,255,.25)', snow: 'rgba(210,245,255,.22)', blood: 'rgba(255,70,95,.25)' }[wz.wx] || 'transparent';
      c.save();c.translate(mmX,mmY);c.scale(sx,sy);c.beginPath();weatherPath6(c,wz);c.fill();c.restore();
    }
    for (const o of map.objectives) {
      c.fillStyle = o.owner === 'west' ? '#58b4ff' : o.owner === 'east' ? '#ff5872' : '#ffd86b';
      c.beginPath(); c.arc(mmX + o.x * sx, mmY + o.y * sy, 3.2, 0, Math.PI * 2); c.fill();
    }
    for (const u of visUnits) {
      if (u.dead || u.retreated) continue;
      c.fillStyle = u.uid === ST.myUid ? '#ffd84a' : u.side === ST.mySide ? '#58b4ff' : '#ff526c';
      c.fillRect(mmX + u.x * sx - 1.5, mmY + u.y * sy - 1.5, u.uid === ST.myUid ? 4.5 : 3, u.uid === ST.myUid ? 4.5 : 3);
    }
    for(const n of npcs7)if(!n.dead){c.fillStyle=n.boss?'#ffad49':'#c28beb';c.beginPath();c.arc(mmX+n.x*sx,mmY+n.y*sy,n.boss?4:2,0,Math.PI*2);c.fill();}
    // Camera viewport rect on minimap
    c.strokeStyle = '#fff'; c.lineWidth = 1;
    c.strokeRect(mmX + (ST.cam.x - (W / 2) / z) * sx, mmY + (ST.cam.y - (H / 2) / z) * sy, (W / z) * sx, (H / z) * sy);
    c.restore();
  }

  function resource5(label,val,max,col){
    const v=Math.max(0,Math.round(val||0)),m=Math.max(1,Math.round(max||100));return `<span class="gw-resource"><span>${label}</span><i><em style="--res:${col};width:${Math.min(100,v/m*100)}%"></em></i><b>${v}/${m}</b></span>`;
  }
  // Read only the player's own authoritative consumable packet, including zero remaining.
  function updateSupplies8(myU){
    const el=document.getElementById('gw-supplies8');if(!el)return;
    const mine=!!myU&&!!ST.myUid&&myU.uid===ST.myUid;
    if(!mine){if(!el.hidden)el.hidden=true;return;}
    if(el.hidden)el.hidden=false;
    const valid=ST.mode==='sandbox'?myU.bag&&typeof myU.bag==='object':typeof myU.bag7==='string'&&/^\d+\/\d+\/\d+$/.test(myU.bag7);
    const bag=valid?bagCount7(myU):{};
    const items=[
      ['hp','HP','ยาฟื้น HP','#a3e6a9','M6 1h4v3h2v2h2v8H2V6h2V4h2zm1 5v3H4v2h3v2h2v-2h3V9H9V6z'],
      ['mp','MP','ยาฟื้น MP','#9acaff','M6 1h4v3h2v2h2v8H2V6h2V4h2zm2 5-3 4h6zM7 11h2v2H7z'],
      ['food','เสบียง STA','เสบียงฟื้น STA','#ffd38b','M5 1h6v2h-1v2h3v3h1v6H2V8h1V5h3V3H5zm0 8h6v2H5zM7 8h2v4H7z']
    ];
    const html='<span class="gw-supply-title8" title="ใช้เองอัตโนมัติเมื่อ HP, MP หรือ STA ต่ำ · เติมเมื่อเกิดใหม่">ของช่วยรบ</span>'+items.map(([k,label,desc,col,path])=>{
      const n=Number(bag[k]),known=valid&&bag[k]!=null&&Number.isFinite(n),count=known?Math.max(0,Math.floor(n)):'—';
      return `<span class="gw-supply-count8 ${count===0?'empty':''}" style="--supply:${col}" title="${desc} · เหลือ ${count}" aria-label="${desc} เหลือ ${count}"><svg viewBox="0 0 16 16" aria-hidden="true" focusable="false" shape-rendering="crispEdges"><path fill="currentColor" fill-rule="evenodd" d="${path}"/></svg><span>${label}</span><b>${count}</b></span>`;
    }).join('');
    if(el.__gwSupplyHtml8!==html){el.innerHTML=html;el.__gwSupplyHtml8=html;}
  }
  function updateTopbarDom() {
    const tb = document.getElementById('gw-topbar');
    const tr = document.getElementById('gw-hud-tr');
    const al = document.getElementById('gw-alert');
    const fd = document.getElementById('gw-feed');
    if (!tb) return;

    const notice=ST.mode==='sandbox'?ST.sim?.npcNotice:ST.liveMeta?.npcNotice;
     if(notice&&ST._npcNotice7!==notice.seq){ST._npcNotice7=notice.seq;
       ST._npcNoticeUntil7=performance.now()+5000;
       ST._npcNoticeText7=notice.type==='spawn'?('บอสหอคอยชั้น '+notice.floor+' ปรากฏตัว: '+notice.n):('ปราบ '+notice.n+' · '+(notice.side==='west'?'ตะวันตก':'ตะวันออก')+' +'+notice.points+' คะแนน');
     }
     const score = ST.mode === 'sandbox' && ST.sim ? ST.sim.score : (ST.liveMeta && ST.liveMeta.score) || { west: 0, east: 0 };
    const phase = ST.mode === 'sandbox' && ST.sim ? ST.sim.phase : (ST.liveMeta && ST.liveMeta.phase) || 'prep';
    const tl = phase === 'prep'
      ? (ST.mode === 'sandbox' && ST.sim ? ST.sim.prepLeft : (ST.liveMeta && ST.liveMeta.prepLeft) || 0)
      : (ST.mode === 'sandbox' && ST.sim ? ST.sim.battleLeft : (ST.liveMeta && ST.liveMeta.battleLeft) || 0);
    const mm = Math.floor(tl / 60), ss = String(Math.floor(tl % 60)).padStart(2, '0');
    const connBadge = ST.mode === 'sandbox' ? 'Sandbox' : ST.connState === 'connected' ? '● สด' : '◌ เชื่อมต่อใหม่…';

    if(!document.getElementById('gw-topbar-score')){
      tb.innerHTML='<div id="gw-topbar-score"></div><div id="gw-topbar-actions"></div><div id="gw-area6" class="gw-area6" role="status"><span> รอตำแหน่งฮีโร่</span><span>—</span></div><div id="gw-supplies8" role="group" aria-label="ของช่วยรบที่เหลือ" hidden></div>';
    }
    const scoreDock=document.getElementById('gw-topbar-score'),actionDock=document.getElementById('gw-topbar-actions');
    const day=matchLight7();
    const markers=(getActiveMap()?.objectives||[]).map(o=>`<span class="owner-${o.owner==='west'?'west':o.owner==='east'?'east':'none'}" title="${esc(o.name)}" aria-label="${esc(o.name)} · ${o.owner==='west'?'ตะวันตก':o.owner==='east'?'ตะวันออก':'เป็นกลาง'}">${({obj_center:'ป้อม',obj_nwatch:'เหนือ',obj_swatch:'ใต้',obj_wsup:'ตว.',obj_esup:'ตอ.'})[o.id]||'•'}</span>`).join('');
    const scoreHTML=`<div class="gw-scoreline"><div style="color:#8dc7ff"><small>ฝ่ายตะวันตก</small><br><b>${Math.round(score.west)}</b></div><div class="gw-timer">${phase==='prep'?' เตรียมทัพ':' ศึกสด'} ${mm}:${ss}<br><small style="font-size:9px">${connBadge} · ${choirIcon('sun')} ${day.name}</small></div><div style="color:#ff94a5"><small>ฝ่ายตะวันออก</small><br><b>${Math.round(score.east)}</b></div></div><div class="choir-owners">${markers}</div>${phase==='prep'?'<div class="gw-prepnote">แตะภายในฐานฝ่ายคุณเพื่อเลือกจุดเกิด · เตรียมแผนก่อนเริ่มศึก</div>':''}`;
    const actionHTML=`
      <div style="display:flex;gap:5px;flex-wrap:wrap">
        <button class="btn s" onclick="window.GWAR.zoom(1.18)">＋</button>
        <button class="btn s" onclick="window.GWAR.zoom(0.84)">－</button>
        <button class="btn s" onclick="window.GWAR.toggleFollow()">${ST.cam.follow ? ' ล็อกฮีโร่' : ' กล้องอิสระ'}</button>
        <button class="btn s" onclick="window.GWAR.jumpCenter()"> กลางสนาม</button>
        ${isDev() ? `<button class="btn s" onclick="window.GWAR.togglePerf()"> Perf</button>` : ''}
        <button class="btn s" style="background:#702235" onclick="window.GWAR.exitBattle()">× ออก</button>
      </div>
    `;
    if(scoreDock.__gwHtml!==scoreHTML){scoreDock.innerHTML=scoreHTML;scoreDock.__gwHtml=scoreHTML;}
    if(actionDock.__gwHtml!==actionHTML&&!hudBusy8(actionDock)){actionDock.innerHTML=actionHTML;actionDock.__gwHtml=actionHTML;}

    const myU = getMyHeroUnit();
    const inspected60=ST.inspectedHero60?getVisibleUnits().find(u=>u.id===ST.inspectedHero60&&!u.dead&&!u.isNpc):null;const otherDetails60=tr?.querySelector?.(".gw-inspect60 details");if(otherDetails60)ST.inspectOpen60=otherDetails60.open;
    const myWx = myU ? (TOWER_WX[myU.wx] || TOWER_WX.clear) : TOWER_WX.clear;
    const insp = ST.inspectedZone ? (TOWER_WX[ST.inspectedZone.wx] || TOWER_WX.clear) : null;
    updateSupplies8(myU);
    const statDetails=tr?.querySelector?.('.gw-status7 details'),areaDetails=tr?.querySelector?.('.gw-area-current details'),area=ST.areaCurrent?.area;
    if(statDetails)ST.hudStatOpen8=statDetails.open;if(areaDetails)ST.hudAreaOpen8=areaDetails.open;
    const statOpen=!!ST.hudStatOpen8,detailOpen=!!ST.hudAreaOpen8;
    if (tr) {
      const oldScroll=tr.querySelector('.gw-status-detail8')?.scrollTop||0,folded=!!ST.hudFold8;
      if(!hudBusy8(tr))tr.classList.toggle('gw-hud-folded8',folded);
      const toggle=(txt,extra='')=>`<button type="button" class="btn s gw-hud-toggle8" onclick="window.GWAR.toggleHud()" aria-expanded="${!folded}" ${extra}>${txt}</button>`;
      const hp=myU?Math.round(Math.max(0,Math.min(100,myU.hp/Math.max(1,myU.mx)*100))):0;
      const hud=!myU&&!insp&&!ST.showPerf?'<div class="gw-pill">โหมดผู้ชม</div>':folded?`<div class="gw-pill gw-mini-hud8">${toggle(myU?`<b class="gw-mini-hero8">${esc(myU.n)}</b> <span class="gw-mini-hp8">HP ${hp}%</span> ▾`:'ฮีโร่ ▾','aria-label="เปิดแผงฮีโร่"')}${myU?auraButton8(myU,phase,true):''}</div>`:`
        ${myU?`<div class="gw-pill"><div class="gw-hero-head8"><span><b style="color:#ffe0a0">${esc(myU.n)}</b> · ขวัญ ${Math.round(myU.morale)}%</span>${toggle('พับ ▴','aria-label="พับแผงฮีโร่"')}</div>
          ${resource5('HP',myU.hp,myU.mx,'#54bc79')}${myU.mag===false||(ST.mode==='live'&&myU.mg===0)?'<span class="gw-resource gw-no-mp8" title="ฮีโร่นี้ไม่ใช้ MP"><span>MP</span><i></i><b>ไม่ใช้ MP</b></span>':resource5('MP',ST.mode==='sandbox'?myU.mp:myU.mana,myU.maxMp60||100,'#68a6e8')}${resource5('STA',ST.mode==='sandbox'?myU.st:myU.sta,myU.maxSta60||100,'#d9b44d')}
          ${auraButton8(myU,phase)}
          <div class="gw-status7"><details ${statOpen?'open':''}><summary style="font-size:10px;color:#d6c4e2">สถานะ ${activeStatuses7(myU).length}${myU.nightInfo7?' · เวลา':''} · อุปกรณ์</summary><div class="gw-status-detail8" style="font-size:10px;max-height:86px;overflow:auto;color:#d7d0e3">${activeStatuses7(myU).map(([k,f,t])=>esc(statusLabels7[k]||k)+(t?' '+t+' วิ':'')).join(' · ')||'ไม่มีสถานะ'}${myU.nightInfo7?'<br>'+esc(myU.nightInfo7):''}<br><b style="color:#ffe0a0">อุปกรณ์</b> ${esc(equipmentText8(myU)||'ไม่ได้สวมใส่')}</div></details></div>${inspected60&&inspected60.id!==myU.id?`<div class="gw-status7 gw-inspect60"><details ${ST.inspectOpen60?'open':''}><summary>อุปกรณ์ฮีโร่ที่เลือก · ${esc(inspected60.n)}</summary><div class="gw-status-detail8" style="max-height:86px;overflow:auto;font-size:10px">${esc(equipmentText8(inspected60)||'ไม่ได้สวมใส่')}</div></details></div>`:''}
          <b style="color:#ffe3a2">K/D/A ${myU.stats?.kills??myU.k??0}/${myU.stats?.deaths??myU.de??0}/${myU.stats?.assists??myU.ass??0}</b> · ${myU.wx==='clear'&&day.alpha>.30?'☾':choirIcon('sun')} ${myWx.name}<br>${myU.dead?'เกิดใหม่ใน '+(ST.mode==='sandbox'?Math.max(0,Math.ceil(myU.respawnAt-(ST.sim?.time||0))):myU.resp||0)+' วิ':myU.rec||myU.recovering?'กำลังฟื้นฟูที่ฐาน':phase==='prep'?'รอเริ่มศึก':esc(BATTLE_INTENT_TH[myU.intent]||'พร้อมรบ')}${area?`<div class="gw-area-current"><details ${detailOpen?'open':''}><summary>${esc(area.name)} · ผลอากาศ</summary><small>${esc(area.terrain)}</small><small>${esc(weatherEffects6(area.wx).join(' · '))}</small></details></div>`:''}</div>`:''}
        ${insp ? `<div class="gw-pill" style="max-width:235px;border-color:#ffd166"><b>${choirIcon('sun')} ${esc(ST.inspectedZone.name)}</b><br><span style="font-size:10px;color:#cfe0ff">${esc(weatherEffects6(ST.inspectedZone.wx).join(' · '))}</span></div>` : ''}
        ${ST.showPerf && isDev() ? `<div class="gw-pill" style="border-color:#5ad07a">FPS: ${Math.round(ST.fpsSmooth)} · Units: ${getVisibleUnits().length}/40 · VFX: ${ST.zfx.length + ST.slashFx.length} · Rig: ${esc(G.V2H_LAST||'—')}</div>` : ''}
      `;
      if(tr.__hudHtml8!==hud&&!hudBusy8(tr)){tr.innerHTML=hud;tr.__hudHtml8=hud;const d=tr.querySelector('.gw-status-detail8');if(d)d.scrollTop=oldScroll;}
    }
    if (al) {
      if (performance.now() < ST.alertUntil && ST.alertMsg) { al.style.display = 'block'; al.textContent = ST.alertMsg; }
      else al.style.display = 'none';
    }
    if (fd && ST.mode === 'sandbox' && ST.sim) {
      const evs = ST.sim.events.filter(e=>['ko','capture','command','milestone','respawn'].includes(e.type)).slice(-3);
      const eventHTML=evs.map(e => `<div class="gw-feed-item">${esc(e.text || (e.type === 'ko' ? ` ${e.killer} โค่น ${e.victim}` : e.type === 'capture' ? ` ยึด ${e.name}` : e.type === 'command' ? ` ${e.hero}: ${e.speech}` : e.type==='respawn'?`✦ ${e.hero} กลับเข้าสนาม`:''))}</div>`).join('');if(fd.__events!==eventHTML){fd.innerHTML=eventHTML;fd.__events=eventHTML}
    }
    if(fd){const old=fd.querySelector('[data-gw-boss-notice]');if(old&&ST._npcNoticeUntil7>performance.now()&&(window.I18N?.rawText?.(old)??old.textContent)===ST._npcNoticeText7)return;if(old)old.remove();
       if(ST._npcNoticeUntil7>performance.now()&&ST._npcNoticeText7){const line=document.createElement('div');line.className='gw-feed-item';line.dataset.gwBossNotice='1';line.title=ST._npcNoticeText7;line.textContent=ST._npcNoticeText7;fd.prepend(line);}}
   }

  function updateCmdDockDom(force=true) {
    const bl = document.getElementById('gw-hud-bl');
    if (!bl) return;
    const cdSec = Math.max(0, Math.ceil((ST.cmdCooldownUntil - Date.now()) / 1000));
    const phase=ST.mode==='sandbox'?ST.sim?.phase:ST.liveMeta?.phase;if(!force&&hudBusy8(bl))return;
    const me=getVisibleUnits().find(u=>u.uid===ST.myUid&&u.side===ST.mySide),disabled=cdSec>0||ST.cmdPending8||ST.mode==='live'&&ST.connState==='reconnecting'||!me||me.dead||me.retreated||phase!=='live';
    if(!document.getElementById('gw-cmd-toggle8'))bl.innerHTML=`<div class="gw-cmd-dock"><div class="gw-cmd-head8"><b id="gw-cmd-title8" style="font-size:11.5px;color:#ffd166"></b><button id="gw-cmd-toggle8" type="button" class="btn s" aria-controls="gw-cmd-body8" onclick="window.GWAR.toggleCmdOpen()">เปิด</button></div><div id="gw-cmd-body8"></div></div>`;
    const title=document.getElementById('gw-cmd-title8'),toggle=document.getElementById('gw-cmd-toggle8'),body=document.getElementById('gw-cmd-body8');
    if(!title||!toggle||!body)return;const heading=`คำสั่งมาสเตอร์ (${COMMANDS.length}) ${cdSec>0?'·  '+cdSec+'วิ':ST.cmdPending8?'· กำลังส่ง':ST.connState==='reconnecting'?'· รอเชื่อมต่อ':!me?'· ผู้ชม':me.dead?'· รอเกิด':me.retreated?'· ถอยทัพ':phase==='finished'?'· จบศึก':phase!=='live'?'· รอเริ่มศึก':'· พร้อมสั่ง'}`;
    if((window.I18N?.rawText?.(title)??title.textContent)!==heading)title.textContent=heading;
    const label=ST.cmdOpen?'ซ่อน':'เปิด';if((window.I18N?.rawText?.(toggle)??toggle.textContent)!==label)toggle.textContent=label;toggle.setAttribute('aria-expanded',String(ST.cmdOpen));
    const cats = Object.keys(CAT_LABEL);
    const cmds = COMMANDS.filter(c => c.cat === ST.cmdCat);
    const fb = ST.lastCmdFeedback;
    const html = `
        <button type="button" class="gw-recover-btn" ${disabled||phase==='prep'?'disabled':''} onclick="window.GWAR.cmd('recover_base')"> กลับฐานฟื้นฟู HP / MP / STA</button>
        ${fb ? `<div style="font-size:10.5px;color:#ffe6a0;margin-bottom:4px;${ST.cmdOpen?'':'white-space:nowrap;overflow:hidden;text-overflow:ellipsis'}" title="${esc(fb.speech||'')}">ล่าสุด: <b>${esc(CMD_MAP[fb.cmdId]?.n || fb.cmdId)}</b> → "${esc(fb.speech)}" (${esc(fb.reason)})</div>` : ''}
        ${ST.cmdOpen ? `
          <div class="gw-cmd-cats">${cats.map(k => `<button type="button" class="gw-cmd-cat ${ST.cmdCat === k ? 'on' : ''}" onclick="window.GWAR.setCmdCat('${k}')">${choirText(CAT_LABEL[k])}</button>`).join('')}</div>
          ${(() => {
            const needObj = cmds.some(c => c.needTarget === 'obj');
            const needAlly = cmds.some(c => c.needTarget === 'ally');
            const map = getActiveMap();
            const allies = getVisibleUnits().filter(u => u.side === ST.mySide && !u.dead && !u.retreated && u.uid !== ST.myUid);
            let selHtml = '';
            if (needObj && map) {
              selHtml += `<div style="display:flex;gap:4px;align-items:center;margin-bottom:4px;font-size:10.5px"><span> เป้าหมายพื้นที่:</span><select class="inp" style="flex:1;padding:2px 5px;font-size:11px" onchange="window.GWAR.setCmdObj(this.value)">${map.objectives.map(o => `<option value="${o.id}" ${ST.cmdTargetObj === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></div>`;
            }
            if (needAlly) {
              selHtml += `<div style="display:flex;gap:4px;align-items:center;margin-bottom:4px;font-size:10.5px"><span> พันธมิตรเป้าหมาย:</span><select class="inp" style="flex:1;padding:2px 5px;font-size:11px" onchange="window.GWAR.setCmdAlly(this.value)"><option value="">อัตโนมัติ (เลือดน้อยสุด/แนวหลัง)</option>${allies.slice(0, 19).map(a => `<option value="${a.id}" ${ST.cmdTargetAlly === a.id ? 'selected' : ''}>${esc(a.n)} (${Math.round(100 * a.hp / Math.max(1, a.mx))}%)</option>`).join('')}</select></div>`;
            }
            return selHtml;
          })()}
          <div class="gw-cmd-grid">${cmds.map(c => `<button type="button" class="gw-cmd-btn" ${disabled?'disabled':''} title="${esc(c.d)}" onclick="window.GWAR.cmd('${c.id}')">${choirIcon(c.cat)} ${esc(c.n)}</button>`).join('')}</div>
        ` : ''}
    `;
    if(body.__gwHtml!==html&&(force||!hudBusy8(bl))){
      const prev=body.querySelector('.gw-cmd-cats')?.scrollLeft||0,scroll=bl.querySelector('.gw-cmd-dock')?.scrollTop||0;
      body.innerHTML=html;body.__gwHtml=html;
      const next=body.querySelector('.gw-cmd-cats');if(next)next.scrollLeft=prev;
      const dock=bl.querySelector('.gw-cmd-dock');if(dock)dock.scrollTop=scroll;
    }
    if(force)refreshMiniLayout8();
  }

  // ---------- 8. Main Tab UI (Registration, Strategy, Waiting Room, Report & Claim, DEV Panel) ----------

  // ---------- 8. Main Tab UI (Registration, Strategy, Waiting Room, Report & Claim, DEV Panel) ----------
  function renderView() {
    choirMount();
    if (!ST.initFetched && !ST.loading) { ST.initFetched = true; setTimeout(loadStatus, 0); }
    const st = ST.status;
    const dev = isDev();
    const canReg=regOpen10(st)&&!!st?.guild;
    const locked = !dev&&(!st||!st.config||!st.config.gwEnabled||st.config.gwDevOnly);
    const heroes=(Array.isArray(getSave()?.h)?getSave().h:[]).filter(h=>h&&!h.dead); const power=new Map();if(ST.tab==='reg'&&!locked){for(const h of heroes){try{power.set(h.id,Math.round(G.GW_BRIDGE?.heroPower(h)||0));}catch(e){power.set(h.id,0);}}heroes.sort((a,b)=>power.get(b.id)-power.get(a.id));}

    let body = '';
    if (ST.statusError&&!st){body=""} else if (ST.loading&&!st) {body='<div class="gw-card" role="status">กำลังโหลดระบบสงครามกิลด์…</div>'} else if (locked) {
      body = `<div class="gw-card" style="text-align:center;padding:24px">
        <div style="font-size:32px">✦</div>
        <h3>สงครามกิลด์ 20 vs 20 — อยู่ระหว่างการทดสอบภายใน (DEV-Only)</h3>
        <p class="lg">ระบบสงครามกิลด์กำลังทดสอบความสมบูรณ์และความปลอดภัยก่อนเปิดให้ผู้เล่นทุกกิลด์เข้าร่วม</p>
      </div>`;
    } else if (ST.tab === 'reg') {
      const myReg = st && st.myReg;
      const roster = (st && st.roster) || [];
      body = `
        <div class="gw-card gw-reg-card">
          <b>เลือกฮีโร่ประจำทัพ</b><span class="choir-policy"> 1 บัญชี · 1 ฮีโร่</span><div class="choir-note">คำนวณค่าสถานะบนเซิร์ฟเวอร์</div>
          ${!canReg?`<p class="lg" style="color:#ffd7a2">${!st?.guild?'ต้องเป็นสมาชิกกิลด์ก่อนลงทะเบียน':'ยังไม่อยู่ในช่วงสมัคร หรือทัพถูกล็อกแล้ว'} · สมัครได้เฉพาะวันจันทร์</p>`:''}
          ${myReg ? `<div style="margin:6px 0;padding:8px;border-radius:8px;background:rgba(46,160,96,.18);border:1px solid #52d688;font-size:12px">
             ลงทะเบียนแล้ว: <b>${esc(myReg.hero_name)}</b> · พลังยืนยัน ${fmtN(myReg.hero_power)} · ${choirText(ROLE_LABEL[myReg.squad_role] || myReg.squad_role)} · ${choirText(SECTOR_LABEL[myReg.deploy_sector] || myReg.deploy_sector)}
            <button class="btn s" style="margin-left:8px;background:#722436" ${canReg?"":"disabled"} onclick="window.GWAR.unregister()">ถอนชื่อ</button>
          </div>` : ''}
          <div class="gw-reg-list-note"><span>แสดง ${Math.min(heroes.length,ST.heroLimit)}/${heroes.length} ฮีโร่</span><span>เลื่อนดูรายการทั้งหมด</span></div>
          <div class="gw-grid gw-hero-list" aria-label="เลือกฮีโร่">
            ${heroes.slice(0,ST.heroLimit).map(h => {
              const p=power.get(h.id)||0,selected=ST.selHeroId===h.id,ready=G.SSHeroReady,notice=ready?[ready.train(h),ready.warp(h),ready.box(h),ready.hub(h)].filter(Boolean).join(' · '):'';
              return `<div role="button" tabindex="0" aria-pressed="${selected}" class="gw-hero-pick ${selected?'on':''}" data-hero-id="${esc(h.id)}" onclick="window.GWAR.pickHeroByKey(this.dataset.heroId)">
                <span class="choir-face" aria-hidden="true"><canvas hidden width="148" height="152" data-portrait="${esc(h.id)}"></canvas></span>
                <span class="gw-reg-ident"><span class="gw-reg-grade" style="color:${GRADE_COL[h.r | 0] || '#fff'}">${(['Common','Uncommon','R','SR','SSR','SSR+','UR','UR+','LR','LR+'][h.r|0]||'?')}</span><b class="gw-reg-name">${esc(h.n)}</b><span class="gw-reg-level">Lv.${h.lv | 0}</span>${notice?ready?.chip(notice,false)||'':''}</span>
                <span class="gw-reg-stats"><span class="gw-reg-power" title="พลังต่อสู้">${choirIcon('offense')} ${fmtN(p)}</span><span class="gw-reg-weapon">${esc(choirWeaponLabel(h.wp))}</span><span class="gw-reg-stars" aria-label="${esc(h.star||1)} ดาว">★ ${esc(h.star||1)}</span></span>
              </div>`;
            }).join('') || '<p class="lg">ยังไม่มีฮีโร่ที่พร้อมรบในบัญชี</p>'}
          </div>
          ${heroes.length>ST.heroLimit?`<button class="btn s gw-reg-more" onclick="window.GWAR.moreHeroes()">แสดงฮีโร่เพิ่ม (${heroes.length-ST.heroLimit} ตัว)</button>`:""}
          <div class="gw-reg-controls">
            <select aria-label="บทบาท" class="inp" style="flex:1;min-width:130px" onchange="window.GWAR.setRole(this.value)">
              ${Object.entries(ROLE_LABEL).map(([k, v]) => `<option value="${k}" ${ST.selRole === k ? 'selected' : ''}>${choirText(v)}</option>`).join('')}
            </select>
            <select aria-label="ปีก" class="inp" style="flex:1;min-width:130px" onchange="window.GWAR.setSector(this.value)">
              ${Object.entries(SECTOR_LABEL).map(([k, v]) => `<option value="${k}" ${ST.selSector === k ? 'selected' : ''}>${choirText(v)}</option>`).join('')}
            </select>
            <button class="btn" ${canReg&&!ST.registerBusy31&&heroes.some(h=>h.id===ST.selHeroId)?"":"disabled"} onclick="window.GWAR.register()">${choirIcon('offense')} ${ST.registerBusy31?'กำลังยืนยันเซฟและลงทะเบียน…':'ยืนยันส่งฮีโร่ลงทัพ'}</button>
          </div>
        </div>
        <div class="gw-card">
          <b>ทำเนียบทัพกิลด์ (${roster.length}/20 ตัว · พลังรวม ${fmtN(roster.reduce((a, r) => a + Number(r.hero_power || 0), 0))})</b>
          <div class="choir-meter"><i style="width:${Math.min(100,roster.length*5)}%"></i></div><table class="gw-table choir-roster" style="margin-top:6px">
            <thead><tr><th>มาสเตอร์</th><th>ฮีโร่</th><th>บทบาท</th><th>ปีก</th><th>พลัง</th></tr></thead>
            <tbody>${roster.map(r => `<tr><td data-no-i18n>${esc(r.master_name)}</td><td><b>${esc(r.hero_name)}</b></td><td>${choirText(ROLE_LABEL[r.squad_role] || r.squad_role)}</td><td>${choirText(SECTOR_LABEL[r.deploy_sector] || r.deploy_sector)}</td><td>${fmtN(r.hero_power)}</td></tr>`).join('') || '<tr><td colspan="5" class="lg">ยังไม่มีสมาชิกกิลด์ลงทะเบียนในซีซันนี้</td></tr>'}</tbody>
          </table>
        </div>`;
    } else if (ST.tab === 'strat') {
      const ge = st && st.guildEntry;
      const strat = (ge && ge.strategy_json) || { intent: 'balanced', notes: '' };
      const roster = (st && st.roster) || [];
      const canEdit = canReg&&(dev || (st && st.guild && (st.guild.role === 'leader' || st.guild.role === 'vice')));
      body = `
        <div class="gw-card">
          <b>แผนยุทธศาสตร์ก่อนเปิดศึก (หัวหน้ากิลด์ / รองหัวหน้ากิลด์)</b>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
            <select id="gw-strat-intent" class="inp" ${canEdit ? '' : 'disabled'}>
              ${Object.entries(INTENT_LABEL).map(([k, v]) => `<option value="${k}" ${strat.intent === k ? 'selected' : ''}>${choirText(v)}</option>`).join('')}
            </select>
            <input id="gw-strat-notes" class="inp" style="flex:1;min-width:180px" maxlength="280" value="${esc(strat.notes || '')}" placeholder="บันทึกแผน เช่น โอบซ้ายเข้าป่าหมอกแล้วยึดป้อมกลาง" ${canEdit ? '' : 'disabled'} />
            ${canEdit ? `<button class="btn" onclick="window.GWAR.saveStrategy()"> บันทึกแผน</button>` : ''}
          </div>
          <table class="gw-table choir-plan" style="margin-top:8px">
            <thead><tr><th>มาสเตอร์ / ฮีโร่</th><th>บทบาท</th><th>ปีกประจำการ</th></tr></thead>
            <tbody>${roster.map(r => `<tr data-gw-uid="${esc(r.uid)}">
              <td><b>${esc(r.hero_name)}</b> <small class="lg">(<span data-no-i18n>${esc(r.master_name)}</span>)</small></td>
              <td><select class="inp gw-role-sel" ${canEdit ? '' : 'disabled'}>${Object.entries(ROLE_LABEL).map(([k, v]) => `<option value="${k}" ${r.squad_role === k ? 'selected' : ''}>${choirText(v)}</option>`).join('')}</select></td>
              <td><select class="inp gw-sec-sel" ${canEdit ? '' : 'disabled'}>${Object.entries(SECTOR_LABEL).map(([k, v]) => `<option value="${k}" ${r.deploy_sector === k ? 'selected' : ''}>${choirText(v)}</option>`).join('')}</select></td>
            </tr>`).join('') || '<tr><td colspan="3" class="lg">ยังไม่มีรายชื่อทัพ</td></tr>'}</tbody>
          </table>
        </div>`;
    } else if (ST.tab === 'war') {
      const m = st && st.match;
      body = `
        <div class="gw-card">
          <b>ห้องรอสงคราม & เข้าสู่สมรภูมิสด 20 vs 20</b><div class="choir-battleplan"><span>5 จุดยึด · 2 สายน้ำ</span></div>
          ${m ? `<div style="margin:8px 0;padding:10px;border-radius:8px;background:rgba(46,72,130,.28);border:1px solid #6cb4ff">
            <b data-no-i18n>${esc(m.guildWestName)}</b> ${choirIcon("offense")} <b data-no-i18n>${esc(m.guildEastName)}</b> · สถานะ: <b>${esc(m.status)}</b><br>
            <small class="lg">คะแนนปัจจุบัน: ${m.scoreWest} : ${m.scoreEast} · ฝั่งของท่าน: ${m.side === 'west' ? 'ตะวันตก (น้ำเงิน)' : 'ตะวันออก (แดง)'}</small><br>
            <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">
              ${['finished','aborted'].includes(m.status)?`<button class="btn" onclick="window.GWAR.setTab('report')"> ดูรายงานผล</button>`:m.forfeited?`<span class="lg">ท่านถอนตัวแล้ว · ไม่สามารถกลับเข้ารบและงดรางวัลรอบนี้</span>`:!dev&&!m.isParticipant?`<span class="lg">ท่านไม่ได้อยู่ในรายชื่อผู้ร่วมแมตช์นี้</span>`:(m.status==='prep'||m.status==='live'||m.status==='scheduled'&&m.prepStartAt&&gwNow10()>=+new Date(m.prepStartAt))?`<button class="btn" data-match-id="${esc(m.matchId)}" onclick="window.GWAR.joinLive(this.dataset.matchId)">${choirIcon('offense')} เข้าสมรภูมิสด (Real-Time)</button>`:`<span class="lg">จับคู่แล้ว · เข้าเตรียมทัพได้ ${esc(thaiTime10(m.prepStartAt))} กรุณากดรีเฟรชเมื่อถึงเวลา</span>`}
            </div>
          </div>` : '<p class="lg" style="margin:6px 0">กิลด์ของท่านยังไม่มีแมตช์ที่จับคู่อยู่ในขณะนี้</p>'}
          ${dev?`<div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,.1)">
            <b>โหมดจำลองสมรภูมิ 20 vs 20 (Sandbox Test)</b>
            <p class="lg" style="margin:4px 0 8px">ทดสอบฮีโร่ 40 ตัวเต็มสนาม สภาพอากาศ 6 โซนตามพิกัดโลก Fog of War และคำสั่งมาสเตอร์ทั้ง 26 คำสั่งได้ทันทีโดยไม่กระทบเซฟจริง</p>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <div class="gw-preview-options"><label>เตรียมทัพ <select onchange="window.GWAR.setPrepTime(this.value)"><option value="20" ${ST.sandboxPrep===20?'selected':''}>20 วิ (เร็ว)</option><option value="60" ${ST.sandboxPrep===60?'selected':''}>1 นาที</option><option value="180" ${ST.sandboxPrep===180?'selected':''}>3 นาที</option><option value="300" ${ST.sandboxPrep===300?'selected':''}>5 นาที</option></select></label>
              <label>เวลาศึก <select onchange="window.GWAR.setBattleTime(this.value)"><option value="180" ${ST.sandboxBattle===180?'selected':''}>3 นาที (เร็ว)</option><option value="360" ${ST.sandboxBattle===360?'selected':''}>6 นาที</option><option value="720" ${ST.sandboxBattle===720?'selected':''}>12 นาที</option><option value="900" ${ST.sandboxBattle===900?'selected':''}>15 นาที</option></select></label></div>
              <button class="btn" onclick="window.GWAR.sandbox(true)"> เริ่มศึกจำลอง 20 vs 20 ทันที</button>
              <button class="btn g" onclick="window.GWAR.sandbox(false)"> ทดสอบช่วงเตรียมทัพ (วางจุดเกิด ${ST.sandboxPrep} วิ)</button>
            </div>
          </div>`:''}
        </div>`;
    } else if (ST.tab === 'report') {
      const reward=st?.rewardMatch;
      const rep = String(ST.lastReport?.matchId||'').startsWith('sandbox_')?ST.lastReport:reward?.summary||ST.lastReport||st?.match?.summary;
      const real=rep&&!String(rep.matchId).startsWith('sandbox_');
      const thisReward=real&&reward?.matchId===rep.matchId?reward:null;
      const canClaim=!!(thisReward&&!thisReward.claimed&&!thisReward.forfeited&&st.config?.rewardsApproved);
      body = rep ? `
        <div class="gw-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
            <div>
              <b>${choirIcon('cup')} ผลสงคราม: ${esc(rep.guildNames.west)} (${rep.score.west}) vs ${esc(rep.guildNames.east)} (${rep.score.east})</b>
              <div class="lg">ฝ่ายชนะ: <b ${['west','east'].includes(rep.winnerSide)?'data-no-i18n':''}>${rep.winnerSide === 'west' ? esc(rep.guildNames.west) : rep.winnerSide === 'east' ? esc(rep.guildNames.east) : 'เสมอ'}</b> · ระยะเวลา ${Math.floor(rep.durationSec/60)} นาที ${rep.durationSec%60} วิ · ${rep.respawnEnabled?'ล้มแล้วเกิดใหม่ (ไม่ตายจริง)':'KO ไม่ตายจริง'}</div>
            </div>
            ${canClaim ? `<button class="btn" data-match-id="${esc(thisReward.matchId)}" onclick="window.GWAR.claim(this.dataset.matchId)"> รับรางวัลสงคราม (Tier ${esc(thisReward.tier||'C')})</button>` : thisReward?.claimed ? `<span style="color:#52e088;font-weight:700"> รับรางวัลแล้ว (Tier ${esc(thisReward.tier||'C')})</span>` : ''}
          </div>
          ${thisReward?`<p class="choir-reward">${thisReward.forfeited?'ถอนตัวระหว่างสงคราม · งดรางวัลรอบนี้':thisReward.claimed?'รับรางวัลแล้ว':canClaim?'รับรางวัลได้':'รออนุมัติรางวัล'}</p>`:''}<div class="gw-report-scroll"><table class="gw-table" style="margin-top:8px">
            <thead><tr><th>#</th><th>ฮีโร่ (มาสเตอร์)</th><th>K/D/A</th><th>รบ</th><th>แทงก์</th><th>ช่วย</th><th>จุดยึด</th><th>สอดแนม</th><th>รวม</th><th>Tier</th></tr></thead>
            <tbody>${(rep.rows || []).slice(0,40).map((r, i) => `<tr>
              <td>${i + 1}</td>
              <td><b style="color:${r.side === 'west' ? '#6cb4ff' : '#ff728a'}">${esc(r.heroName)}</b> <small class="lg">(<span data-no-i18n>${esc(r.masterName)}</span>)</small></td>
              <td><b>${r.kills??0}/${r.deaths??0}/${r.assists??0}</b></td><td>${r.axes.combat}</td><td>${r.axes.tank}</td><td>${r.axes.supp}</td><td>${r.axes.obj}</td><td>${r.axes.recon}</td>
              <td><b>${r.total}</b></td><td><b style="color:#ffd166">${esc(r.tier)}</b></td>
            </tr>`).join('')}</tbody>
          </table></div>
          <div class="gw-report-cards">${(rep.rows||[]).slice(0,40).map((r,i)=>`<div class="gw-report-row" style="--gw-team:${r.side==='west'?'#82bfff':'#ff8a9d'}"><div class="gw-report-main"><div><strong>#${i+1} ${esc(r.heroName)}</strong><br><small data-no-i18n class="lg">${esc(r.masterName)}</small></div><div class="gw-report-kda">K/D/A ${r.kills??0}/${r.deaths??0}/${r.assists??0}<br><span style="color:#ddd">คะแนน ${r.total} · ${esc(r.tier)}</span></div></div><div class="gw-report-axes"><span>รบ ${r.axes.combat}</span><span>แทงก์ ${r.axes.tank}</span><span>ช่วย ${r.axes.supp}</span><span>จุดยึด ${r.axes.obj}</span><span>สอดแนม ${r.axes.recon}</span></div></div>`).join('')}</div>
        </div>` : `<div class="gw-card"><p class="lg">ยังไม่มีรายงานผลสงครามล่าสุด (ลองรบในโหมดจำลองหรือรอแมตช์จบ)</p></div>`;
    } else if (ST.tab === 'admin' && dev) {
      const cfg = (st && st.config) || {};
      body = `
        <div class="gw-card">
          <b>${choirIcon('defense')} DEV / Admin Control Panel (Guild War Production Gate)</b>
          <p class="lg" style="margin:4px 0 8px">สถานะปัจจุบัน: Enabled=${!!cfg.gwEnabled} · DEV-Only=${!!cfg.gwDevOnly} · CasualtyApproved=${!!cfg.casualtyPolicyApproved} · RewardsApproved=${!!cfg.rewardsApproved}</p>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn s" onclick="window.GWAR.adminAction('create_season')">1. เปิดซีซันทดสอบ</button>
            <button class="btn s" onclick="window.GWAR.adminAction('matchmake')">2. จับคู่กิลด์ & เปิดแมตช์</button>
            <button class="btn s" onclick="window.GWAR.adminAction('approve_gates')">3. อนุมัติกติกาฮีโร่ + รางวัล</button>
            <button class="btn s" style="background:#1e6b43" onclick="window.GWAR.adminAction('open_prod')">4. เปิด Production ให้ทุกคน</button><button class="btn s" onclick="window.GWAR.parityCheck()">ตรวจเทียบสเตตัสหอคอย</button>
          </div>
          ${ST.parity?`<div class="gw-card"><b>${esc(ST.parity.name)} · ตรวจสเตตัส B95 r3</b>
          <table class="gw-table"><thead><tr><th>ค่า</th><th>หอคอย</th><th>วอร์</th><th>VPS</th></tr></thead><tbody>${ST.parity.rows.map(r=>`<tr><td>${esc(r.k)}</td><td>${fmtN(r.tower)}</td><td style="color:${r.tower===r.war?'#52e088':'#ff7878'}">${fmtN(r.war)}</td><td>${r.server==null?'—':fmtN(r.server)}</td></tr>`).join('')}</tbody></table>
          ${ST.parity.pending?'กำลังตรวจเซฟ VPS…':ST.parity.serverError?'ตรวจ VPS ไม่สำเร็จ: '+esc(ST.parity.serverError):ST.parity.serverTs!==ST.parity.localTs?' เวลาเซฟ VPS และ Client ต่างกัน กรุณารอ auto-save แล้วตรวจใหม่':''}
          <details><summary>รายละเอียดค่าดิบ / เปอร์เซ็นต์</summary><table class="gw-table"><thead><tr><th>ค่า</th><th>ดิบ เกม/วอร์</th><th>% เกม/วอร์</th></tr></thead><tbody>${ST.parity.rows.filter(r=>r.raw!=null).map(r=>`<tr><td>${esc(r.k)}</td><td>${r.raw} / ${r.warRaw}</td><td>${r.pct} / ${r.warPct}</td></tr>`).join('')}</tbody></table></details>
          ${[...new Set([...ST.parity.warnings,...(ST.parity.serverWarnings||[])])].length?`<p class="lg" style="color:#ffd166">ยังต้องตรวจ: ${esc([...new Set([...ST.parity.warnings,...(ST.parity.serverWarnings||[])])].join(', '))}</p>`:''}</div>`:''}
        </div>`;
    }

    return `<div class="gw-wrap" data-page="${esc(ST.tab)}">
      <div class="gw-banner">
        <div>
          <b style="font-size:15px;color:#ffd166"><span class="choir-tag">CHOIR REACH　 /　20 × 20</span><strong>สงครามกิลด์</strong></b>${dev?'<small style="margin-left:6px;color:#c6d5fa">UI r10</small>':''}
          <div style="font-size:11px;color:#b8c7e4">${st && st.season ? `ซีซัน: ${esc(st.season.title)} (${esc(st.season.phase)})` : 'พร้อมระบบจำลอง 40 ฮีโร่ · สภาพอากาศ 6 โซนตามพิกัดโลก · 26 คำสั่งมาสเตอร์'}</div>
        </div>
        <button class="btn s" onclick="window.GWAR.reload()">${choirIcon('reload')} รีเฟรช</button>
      </div>
      ${ST.statusError?`<div class="gw-card" style="color:#ffb4b4">เชื่อมต่อสถานะสงครามกิลด์ไม่ได้ (${esc(ST.statusError)}) กรุณากดรีเฟรช</div>`:''}
      <div class="gw-tabs">
        <button class="gw-tab ${ST.tab === 'reg' ? 'on' : ''}" onclick="window.GWAR.setTab('reg')">${choirIcon('roster')} ลงทะเบียน</button>
        <button class="gw-tab ${ST.tab === 'strat' ? 'on' : ''}" onclick="window.GWAR.setTab('strat')">${choirIcon('plan')} กลยุทธ์</button>
        <button class="gw-tab ${ST.tab === 'war' ? 'on' : ''}" onclick="window.GWAR.setTab('war')">${choirIcon('offense')} สมรภูมิ</button>
        <button class="gw-tab ${ST.tab === 'report' ? 'on' : ''}" onclick="window.GWAR.setTab('report')">${choirIcon('cup')} รายงานผล</button>
        ${dev ? `<button class="gw-tab ${ST.tab === 'admin' ? 'on' : ''}" onclick="window.GWAR.setTab('admin')">${choirIcon('defense')} DEV</button>` : ''}
      </div>
      ${!locked?scheduleCard10(st):''}
      ${body}
    </div>`;
  }


  async function parityCheck(){
    if(!isDev())return;
    const save=getSave(),h=save?.h?.find(h=>h.id===ST.selHeroId)||save?.h?.[0];
    if(!h||!G.B95?.stats)return toast('เลือกฮีโร่ก่อนตรวจ');
    try{
      const actual=G.B95.stats(h,true),calc=computeAuthoritativeSnapshot(save,h.id,G.GLD?.d,getNet().uid,{fashionDev:getNet().dev===true,fashionLedger:G.SSFW41?.snapshot()||[]});
      if(!calc)return toast('ไม่พบข้อมูลฮีโร่');
      const war=calc.snapshot.st,audit=calc.statAudit;
      ST.parity={name:h.n,rows:['pa','ma','pd','md','hp','tp'].map(k=>({k,tower:actual[k],war:war[k],raw:actual.raw?.[k],warRaw:audit?.raw?.[k],pct:actual.pct?.[k],warPct:audit?.pct?.[k]})),warnings:audit?.warnings||[],pending:true};
      rerenderGuildUI();
      const current=ST.parity, {data}=await api('/gw/admin/stat-audit/'+encodeURIComponent(h.id),'GET');
      if(ST.parity!==current)return;
      current.pending=false;
      if(data.ok&&data.stats){for(const row of current.rows)row.server=data.stats[row.k];current.serverTs=data.saveTs;current.localTs=Number(save.ct||0);current.serverWarnings=data.audit?.warnings||[];}
      else current.serverError=data.error||'unknown';
      rerenderGuildUI();
    }catch(e){console.error('[GW] parity',e);toast('ตรวจเทียบสเตตัสไม่สำเร็จ');}
  }

  async function adminAction(act) {
    if (!isDev()) return toast('เฉพาะ DEV เท่านั้น');
    if (act === 'create_season') {
      const scheduled=prompt('กำหนดเวลาเริ่มวอร์ (ตัวอย่าง 2027-01-02T20:00:00+07:00) หรือเว้นว่างสำหรับ DEV test เท่านั้น','');if(scheduled===null)return;
      const sid='s_'+Date.now().toString(36);
      const { data }=await api('/gw/admin/season','POST',{seasonId:sid,title:'สงครามกิลด์ '+sid,warStartAt:scheduled||null});
      toast(data.ok ? '✅ เปิดซีซัน ' + sid + ' แล้ว' : 'ผิดพลาด: ' + data.error);
    } else if (act === 'matchmake') {
      if (!ST.status || !ST.status.season) return toast('ยังไม่มีซีซัน');
      const { data } = await api('/gw/admin/matchmake', 'POST', { seasonId: ST.status.season.season_id, startImmediately: false });
      toast(data.ok ? `✅ จับคู่สำเร็จ ${(data.matches || []).length} คู่` : 'ผิดพลาด: ' + data.error);
    } else if (act === 'approve_gates') {
      const { data } = await api('/gw/admin/config', 'POST', { casualtyPolicyApproved: true, casualtyPolicy: 'KO_NON_PERMADEATH', rewardsApproved: true });
      toast(data.ok ? '✅ อนุมัติกติกาฮีโร่และรางวัลแล้ว' : 'ผิดพลาด: ' + data.error);
    } else if (act === 'open_prod') {
      const { data } = await api('/gw/admin/config', 'POST', { gwEnabled: true, gwDevOnly: false });
      toast(data.ok ? '🚀 เปิดสงครามกิลด์สู่ Production แล้ว!' : '⛔ ' + (data.message || data.error));
    }
    await loadStatus();
  }

  // Export Public API (compatible with both window.GWAR.renderGuildTab() and window.GW)
  const GW_API = {
    VERSION: '2.92.08-choir',
    renderView,
    renderGuildTab: renderView,
    reload: loadStatus,
    setTab(t) { ST.tab = t; if (!ST.status && !ST.loading) loadStatus(); rerenderGuildUI(); },
    pickHero(id) { ST.selHeroId = id; rerenderGuildUI(); },pickHeroByKey(key){const hero=(getSave()?.h||[]).find(h=>h&&!h.dead&&String(h.id)===String(key));if(hero){ST.selHeroId=hero.id;rerenderGuildUI();}},moreHeroes(){ST.heroLimit+=24;rerenderGuildUI();},
    setRole(r) { ST.selRole = r; },
    setSector(s) { ST.selSector = s; },
    register: registerSelectedHero,
    unregister: unregisterHero,
    saveStrategy,
    joinLive: joinLiveMatch,
    sandbox: startSandbox, setPrepTime(n){if([20,60,180,300].includes(+n)){ST.sandboxPrep=+n;rerenderGuildUI();}},setBattleTime(n){if([180,360,720,900].includes(+n)){ST.sandboxBattle=+n;rerenderGuildUI();}},
    claim: claimReward,
    cmd: sendCommand,activateAura:activateAura8,
    setCmdCat(cat) { ST.uiHold8=null;ST.cmdCat=cat;updateCmdDockDom(true); },
    setCmdObj(id) { ST.cmdTargetObj = id || 'obj_center'; },
    setCmdAlly(id) { ST.cmdTargetAlly = id || ''; },
    toggleCmdOpen() { ST.uiHold8=null;ST.cmdOpen=!ST.cmdOpen;updateCmdDockDom(true); },
    toggleHud(){ST.uiHold8=null;ST.hudFold8=!ST.hudFold8;updateTopbarDom();},
    toggleFollow() { ST.cam.follow = !ST.cam.follow; updateTopbarDom(); },
    zoom(f) { ST.cam.z = Math.max(1.0, Math.min(2.25, ST.cam.z * (Number(f) || 1))); },
    jumpCenter() { ST.cam.x = 2400; ST.cam.y = 1600; ST.cam.follow = false; },
    togglePerf() { ST.showPerf = !ST.showPerf; updateTopbarDom(); },
    exitBattle: requestExplicitExit,authFreeze(){if(ST.mode==='live'||ST.mode==='sandbox'||ST.ws)closeFullscreenBattle()},
    adminAction,parityCheck
  };
  G.GW = GW_API;
  G.GWAR = GW_API;
})(window);
