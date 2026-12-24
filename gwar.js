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
    createGrandBattlefieldMap, weatherAtPoint, GrandBattlefieldSim
  } = CORE;

  const ROLE_LABEL = { vanguard: '🛡️ แนวหน้า', flank: '🗡️ โอบล้อม', ranged: '🏹 ระยะไกล', support: '💚 สนับสนุน', scout: '👁️ สอดแนม', reserve: '📦 สำรอง' };
  const SECTOR_LABEL = { north: '⬆️ ปีกเหนือ', center: '🎯 กลางสนาม', south: '⬇️ ปีกใต้' };
  const INTENT_LABEL = { aggressive: '🔥 บุกทะลวง', balanced: '⚖️ สมดุล', defensive: '🛡️ ตั้งรับมั่นคง', flank: '🗡️ โอบตีสองปีก', stealth: '🌿 ซุ่มโจมตี' };
  const CAT_LABEL = { offense: '⚔️ รุก', defense: '🛡️ รับ', stealth: '🌿 ซุ่ม', maneuver: '🧭 เคลื่อนพล', support: '💚 ช่วยเหลือ', tactical: '⛈️ ยุทธวิธี' };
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
    cmdOpen: true,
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
    cam: { x: 2400, y: 1600, z: 0.72, follow: true },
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
      if(root) root.outerHTML = renderView();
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

  async function api(path, method, body) {
    try{
      const base = getApiBase();
      const tok = await getAuthToken();
      const res = await fetch(base + path, {
        method: method || 'GET',
        headers: Object.assign({ 'Content-Type': 'application/json' }, tok ? { Authorization: 'Bearer ' + tok } : {}),
        body: body ? JSON.stringify(body) : undefined
      });
      const data = await res.json().catch(() => ({ ok: false, error: 'bad_json' }));
      return { status: res.status, data };
    }catch(err){
      console.error('[GW] API request failed',path,err);
      return {status:0,data:{ok:false,error:'network_unavailable'}};
    }
  }

  function injectStyles() {
    if (document.getElementById('gw-style-v292')) return;
    const st = document.createElement('style');
    st.id = 'gw-style-v292';
    st.textContent = `
      .gw-wrap{padding:6px 2px 24px;color:#edf2ff}
      .gw-banner{background:linear-gradient(135deg,#241538,#121c33);border:1px solid rgba(255,209,102,.35);border-radius:12px;padding:10px 12px;margin-bottom:8px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
      .gw-tabs{display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px}
      .gw-tab{flex:1;min-width:74px;padding:7px 8px;border-radius:8px;border:1px solid rgba(255,255,255,.14);background:rgba(16,20,34,.85);color:#b9c7e6;font-size:12px;font-weight:700;cursor:pointer;text-align:center}
      .gw-wrap button,.gw-fs button,.gw-hero-pick{touch-action:manipulation}
      .gw-tab.on{background:linear-gradient(135deg,#6b3fa0,#3a57b5);color:#fff;border-color:#ffd166}
      .gw-card{background:rgba(15,19,32,.9);border:1px solid rgba(255,255,255,.11);border-radius:10px;padding:10px;margin-bottom:8px}
      .gw-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:6px}
      .gw-hero-pick{padding:7px;border-radius:8px;border:1px solid rgba(255,255,255,.12);background:rgba(24,30,48,.8);cursor:pointer;transition:.15s}
      .gw-hero-pick.on{border-color:#ffd166;box-shadow:0 0 0 2px rgba(255,209,102,.28);background:rgba(52,38,84,.85)}
      .gw-fs{position:fixed;inset:0;z-index:9600;background:#090d16;display:flex;flex-direction:column;touch-action:none;user-select:none}
      .gw-topbar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between;padding:6px 10px;background:rgba(10,14,24,.94);border-bottom:1px solid rgba(255,255,255,.12);font-size:12px}
      .gw-stage{position:relative;flex:1;overflow:hidden}
      .gw-canvas{width:100%;height:100%;display:block;touch-action:none}
      .gw-hud-bl{position:absolute;left:8px;bottom:8px;display:flex;flex-direction:column;gap:5px;max-width:min(94vw,470px);pointer-events:auto;z-index:5}
      .gw-cmd-dock{background:rgba(10,14,26,.92);border:1px solid rgba(255,209,102,.32);border-radius:10px;padding:7px;backdrop-filter:blur(6px)}
      .gw-cmd-cats{display:flex;gap:4px;overflow-x:auto;padding-bottom:4px;margin-bottom:4px}
      .gw-cmd-cat{padding:4px 7px;border-radius:6px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#cfe0ff;font-size:11px;white-space:nowrap;cursor:pointer}
      .gw-cmd-cat.on{background:#5c3ca8;color:#fff;border-color:#ffd166}
      .gw-cmd-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}
      @media(min-width:640px){.gw-cmd-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
      .gw-cmd-btn{padding:6px 6px;border-radius:7px;border:1px solid rgba(255,255,255,.15);background:rgba(28,36,58,.92);color:#eef4ff;font-size:11px;font-weight:700;cursor:pointer;text-align:left;line-height:1.2}
      .gw-cmd-btn:active{transform:scale(.97)}
      .gw-cmd-btn:disabled{opacity:.45;cursor:not-allowed}
      .gw-hud-tr{position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:5px;align-items:flex-end;pointer-events:auto;z-index:5}
      .gw-pill{background:rgba(10,14,26,.88);border:1px solid rgba(255,255,255,.18);border-radius:8px;padding:4px 8px;font-size:11px;color:#e8f0ff}
      .gw-alert{position:absolute;left:50%;top:10px;transform:translateX(-50%);background:rgba(180,28,48,.92);border:1px solid #ff9aa8;color:#fff;padding:6px 14px;border-radius:999px;font-size:12px;font-weight:700;z-index:8;pointer-events:none}
      .gw-feed{position:absolute;left:8px;top:8px;max-width:min(62vw,310px);pointer-events:none;display:flex;flex-direction:column;gap:3px;z-index:4}
      .gw-feed-item{background:rgba(10,14,24,.78);border-left:2px solid #ffd166;padding:3px 7px;border-radius:4px;font-size:11px;color:#edf2ff}
      .gw-table{width:100%;border-collapse:collapse;font-size:11.5px}
      .gw-table th,.gw-table td{padding:5px 6px;border-bottom:1px solid rgba(255,255,255,.08);text-align:left}
      .gw-table th{color:#ffd166;font-size:11px}
    `;
    document.head.appendChild(st);
  }

  // ---------- 1. Real Arena/Tower Hero Visual Reconstruction (pvpHero97 + TWEQ + arOf) ----------
  function getVisualHero(u) {
    let rec = ST.heroCache.get(u.id);
    if (rec && rec._wv === u.wv && rec._wp === u.wp) return rec;
    let h = null;
    try {
      if (typeof G.pvpHero97 === 'function') {
        h = G.pvpHero97({
          n: u.n, r: u.r, lv: u.lv, star: u.star || 1, tr: u.tr || 'calm',
          wp: u.wp, wt97: u.wt97 || u.wp, wv: u.wv || 0, wgl: u.wgl ?? 0,
          cs: u.cs || 'rush', look: u.look || null, sks: []
        }, 0);
      }
    } catch (_) {}
    if (!h) {
      h = {
        id: u.heroId || 1, n: u.n, r: u.r || 0, lv: u.lv || 1, wp: u.wp || 'sword',
        wv: u.wv || 0, wgl: u.wgl ?? 0, look: u.look || null,
        eqp: { w: { k: 'w', wt: u.wp || 'sword', wv: u.wv || 0, g: Math.max(0, u.wgl | 0), tw: u.wtw || null }, a: u.arm || null, c: null }
      };
    } else if (u.arm) {
      h.eqp = h.eqp || {};
      h.eqp.a = u.arm;
    }
    let ar = null;
    try { if (typeof G.arOf === 'function') ar = G.arOf(h); } catch (_) {}
    rec = { h, ar, _wv: u.wv, _wp: u.wp, ag: { h, wt: u.wp || 'sword', ak: u.ak || 'sw', _ar: ar, x: u.x, y: u.y, dir: u.dir || 1, at: 0, ad: 0.45, hit: 0, mv: 0, dead: 0 } };
    ST.heroCache.set(u.id, rec);
    return rec;
  }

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
      Z: { k: 'Z', zk: cue.zk || 'hit', fk, A, B, sg: cue.sg || 3, sd: Math.random() * 1000, life, t: 0, sx: cue.x, sy: cue.y, x: cue.tx || cue.x, y: cue.ty || cue.y, tx: cue.tx || cue.x, ty: cue.ty || cue.y },
      life, mx: life
    });
    if (ST.zfx.length > 48) ST.zfx.shift();
    playSfx('cast', cue);
  }

  function playSfx(kind, cue) {
    const now = performance.now();
    if (now - ST.lastSfxAt < 110) return; // Audio throttle for 40 simultaneous heroes
    ST.lastSfxAt = now;
    try {
      if (!G.DGSFX) return;
      const fakeAg = { wt: (cue && cue.wt) || 'sword', ak: (cue && cue.ak) || 'sw' };
      if (kind === 'shot' && G.DGSFX.shot) G.DGSFX.shot(fakeAg);
      else if (kind === 'hit' && G.DGSFX.hit) G.DGSFX.hit(fakeAg, { x: cue.x, y: cue.y }, 100);
      else if (kind === 'cast' && G.DGSFX.elh) G.DGSFX.elh(fakeAg, { x: cue.x, y: cue.y }, cue.el || 'fire', true);
    } catch (_) {}
  }

  function consumeVfxList(list) {
    if (!Array.isArray(list) || !list.length) return;
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      if (!f) continue;
      if (f.k === 'fct') {
        ST.fcts.push({ x: f.x, y: f.y, txt: f.txt, col: f.col || '#fff', crit: !!f.crit, sk: !!f.sk, t: 0, life: f.crit ? 1.1 : 0.85 });
        if (ST.fcts.length > 90) ST.fcts.shift();
      } else if (f.k === 'zfx') {
        pushZfx(f);
      } else if (f.k === 'hit') {
        ST.slashFx.push({ kind: 'slash', x: f.x, y: f.y, dir: f.dir || 1, wt: f.wt || 'sword', ak: f.ak || 'sw', big: !!f.big, t: 0, life: 0.28 });
        if (ST.slashFx.length > 70) ST.slashFx.shift();
        playSfx('hit', f);
      } else if (f.k === 'shot') {
        ST.slashFx.push({ kind: 'shot', x: f.x, y: f.y, tx: f.tx, ty: f.ty, col: f.col || '#ffe6a8', t: 0, life: 0.22 });
        playSfx('shot', f);
      } else if (f.k === 'ko') {
        ST.slashFx.push({ kind: 'ko', x: f.x, y: f.y, t: 0, life: 0.65 });
      }
    }
  }

  // ---------- 3. Status Refresh & Registration / Strategy / Claim Actions ----------
  async function loadStatus() {
    if(ST.loading)return;
    ST.loading = true;
    try {
      const { data } = await api('/gw/status', 'GET');
      if (data && data.ok) {
        ST.status = data; ST.statusError='';
        ST.myUid = getNet().uid || ST.myUid;
        if (data.myReg) {
          ST.selHeroId = data.myReg.hero_id;
          ST.selRole = data.myReg.squad_role;
          ST.selSector = data.myReg.deploy_sector;
        }
        if (data.match && data.match.summary) ST.lastReport = data.match.summary;
      }else{
        ST.statusError=String(data?.error||'status_unavailable');
        if(ST.status)ST.status=null;
      }
    } catch (err) { ST.statusError='status_unavailable'; console.error('[GW] status failed',err); }
    ST.loading = false;
    rerenderGuildUI();
  }

  async function registerSelectedHero() {
    const st = ST.status;
    if (!st || !st.season) return toast('ยังไม่มีซีซันสงครามกิลด์ที่เปิดรับสมัคร');
    if (!ST.selHeroId) return toast('กรุณาเลือกฮีโร่ 1 ตัวก่อนลงทะเบียน');
    if (typeof G.cloudSave === 'function') { try { await G.cloudSave(false); } catch (_) {} }
    const { data } = await api('/gw/register-hero', 'POST', {
      seasonId: st.season.season_id,
      heroId: ST.selHeroId,
      squadRole: ST.selRole,
      deploySector: ST.selSector
    });
    if (!data.ok) return toast('ลงทะเบียนไม่สำเร็จ: ' + (data.error || 'unknown'));
    toast(`✅ ลงทะเบียนฮีโร่สำเร็จ! พลังรบยืนยันจากเซิร์ฟเวอร์: ${fmtN(data.heroPower)}`);
    await loadStatus();
  }

  async function unregisterHero() {
    if (!ST.status || !ST.status.season) return toast('ยังไม่มีซีซันสงครามกิลด์');
    const { data } = await api('/gw/unregister-hero', 'POST', { seasonId: ST.status.season.season_id });
    if (!data.ok) return toast('ถอนชื่อไม่สำเร็จ: ' + (data.error || 'unknown'));
    toast('ถอนชื่อฮีโร่ออกจากทัพแล้ว');
    await loadStatus();
  }

  async function saveStrategy() {
    if (!ST.status || !ST.status.season) return toast('ยังไม่มีซีซันสงครามกิลด์');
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
      if(!data.ok)return toast('รับรางวัลไม่ได้: '+(data.error||'unknown'));
      toast(data.alreadyClaimed?'รางวัลนี้ได้รับแล้ว':'ได้รับรางวัลสงครามกิลด์แล้ว '+fmtN(data.reward.gold)+' ทอง · '+fmtN(data.reward.gem)+' เพชร · '+fmtN(data.reward.gwCoin)+' เหรียญสงคราม');
      await loadStatus();
    }finally{ST.claiming=false;}
  }

  // ---------- 4. Live Match WebSocket + Automatic Exponential Reconnect ----------
  async function joinLiveMatch(matchId) {
    if (!matchId) return toast('ไม่พบรหัสแมตช์');
    ST.mode = 'live';
    ST.sim = null;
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
      ST.mySide = stRes.data.side || 'west';
      ST.liveMap = createGrandBattlefieldMap(stRes.data.map?.seed||20261224);
      if (stRes.data.map && stRes.data.map.weatherZones) ST.liveMap.weatherZones = stRes.data.map.weatherZones;
      applyDeltaPacket(stRes.data.keyframe);
    }
    connectMatchWS(matchId);
  }

  async function connectMatchWS(matchId) {
    if (ST.ws) { try { ST.ws.close(); } catch (_) {} ST.ws = null; }
    const base = (getApiBase() || location.origin).replace(/^http/, 'ws').replace(/\/$/, '');
    const tok = await getAuthToken();
    try {
      const ws = new WebSocket(base + '/gw/ws');
      ST.ws = ws;
      ws.onopen = () => {
        ST.wsRetry = 0;
        ST.connState = 'connected';
        ws.send(JSON.stringify({ type: 'gw_join', matchId, token: tok }));
        updateTopbarDom();
      };
      ws.onmessage = (ev) => {
        if(ST.ws!==ws)return;try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'gw_joined') {
            ST.mySide = msg.side || ST.mySide;
            if(msg.map){ST.liveMap=createGrandBattlefieldMap(msg.map.seed||20261224);if(msg.map.weatherZones)ST.liveMap.weatherZones=msg.map.weatherZones;}
            applyDeltaPacket(msg.keyframe);
          }else if(msg.type==='gw_err'){toast('สมรภูมิ: '+(msg.error||'unknown'));closeFullscreenBattle();} else if (msg.type === 'gw_keyframe' || msg.type === 'gw_delta') {
            applyDeltaPacket(msg);
          }
        } catch (_) {}
      };
      ws.onclose = () => {
        if (ST.mode !== 'live'||ST.ws!==ws) return;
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
    if (!pkt) return;
    ST.liveMeta = pkt;
    if (pkt.type === 'gw_keyframe') ST.liveUnits.clear();
    if (Array.isArray(pkt.rm)) pkt.rm.forEach(id => ST.liveUnits.delete(id));
    if (Array.isArray(pkt.u)) {
      for (const patch of pkt.u) {
        const cur = ST.liveUnits.get(patch.id);
        if (!cur) {
          ST.liveUnits.set(patch.id, Object.assign({ side: patch.s, hp: patch.hp, mx: patch.mx || 1000, shield: patch.sh || 0, morale: patch.mo || 85, dir: patch.d || 1, dead: !!patch.ko, retreated: !!patch.rt, at: patch.at ? 0.35 : 0, hit: patch.ht ? 0.2 : 0, intent: patch.in || '', cmdState: patch.cs || '' }, patch));
        } else {
          Object.assign(cur, patch);
          if (patch.s) cur.side = patch.s;
          if (patch.d != null) cur.dir = patch.d;
          if (patch.sh != null) cur.shield = patch.sh;
          if (patch.mo != null) cur.morale = patch.mo;
          if (patch.ko != null) cur.dead = !!patch.ko;
          if (patch.rt != null) cur.retreated = !!patch.rt;
          if (patch.at) cur.at = 0.35;
          if (patch.ht) cur.hit = 0.2;
          if (patch.in != null) cur.intent = patch.in;
          if (patch.cs != null) cur.cmdState = patch.cs;
        }
      }
    }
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
  function startSandbox(startLive) {
    if(!isDev())return toast('โหมดทดสอบสำหรับ DEV เท่านั้น');
    const save = getSave() || { h: [] };
    const myHero = (save.h || []).find(h => h && !h.dead && (ST.selHeroId ? h.id === ST.selHeroId : true)) || (save.h || []).find(h => h && !h.dead);
    const wps = ['sword', 'shield', 'axe', 'dagger', 'bow', 'gun', 'staff', 'tome', 'scepter', 'spear'];
    const trs = ['loyal', 'berserk', 'coward', 'tactician', 'kind', 'psycho', 'proud', 'lazy', 'brave', 'protective'];
    const css = ['rush', 'guard', 'rush', 'assassin', 'ranged', 'ranged', 'magic', 'magic', 'support', 'rush'];
    const makeBotSnap = (i, side) => {
      const wp = wps[i % wps.length];
      const fakeSave = {
        h: [{
          id: 500 + i, n: (side === 'west' ? 'อัศวิน' : 'ทมิฬ') + (i + 1),
          r: 4 + (i % 5), lv: 50 + (i % 35), star: 1 + (i % 5), tr: trs[i % trs.length], loy: 75,
          wp, cs: css[i % css.length], wv: wp === 'gun' ? (i % 4) : 12, elm: CORE.ELK[i % 8],
          eqp: { w: 1, a: 2 }, sks: [{ ck: null, n: wp === 'scepter' ? 'แสงฟื้นฟู' : 'คลื่นสังหาร', t: wp === 'scepter' ? 'heal' : 'aoe', g: 5, lv: 8, cd: 5, d: 170, eq: 1 }]
        }],
        inv: [
          { id: 1, k: 'w', wt: wp, wv: wp === 'gun' ? (i % 4) : 12, g: 5, up: 4, v: 22, ws: { k: 'crit', g: 4 }, sr: ['ls|3', 'shd|4'] },
          { id: 2, k: 'a', at: 'heavy', g: 5, up: 3, r22: [{ t: 'hp', v: 10 }] }
        ]
      };
      return computeAuthoritativeSnapshot(fakeSave, 500 + i, { lv: 5 }, `${side}_bot_${i}`).snapshot;
    };

    const myUid = getNet().uid || 'sandbox_me';
    ST.myUid = myUid;
    ST.mySide = 'west';
    const westRoster = [], eastRoster = [];
    if (myHero) {
      const mySnap = computeAuthoritativeSnapshot(save, myHero.id, { lv: 5 }, myUid);
      westRoster.push({ uid: myUid, snapshot: mySnap ? mySnap.snapshot : makeBotSnap(0, 'west'), squad_role: ST.selRole, deploy_sector: ST.selSector, master_name: (save.name || 'ท่าน') });
    } else {
      westRoster.push({ uid: myUid, snapshot: makeBotSnap(0, 'west'), squad_role: ST.selRole, deploy_sector: ST.selSector, master_name: 'ท่าน' });
    }
    for (let i = 1; i < 20; i++) westRoster.push({ uid: 'w_bot_' + i, snapshot: makeBotSnap(i, 'west'), master_name: 'พันธมิตร ' + i });
    for (let i = 0; i < 20; i++) eastRoster.push({ uid: 'e_bot_' + i, snapshot: makeBotSnap(i, 'east'), master_name: 'ศัตรู ' + (i + 1) });

    ST.mode = 'sandbox';
    ST.connState = 'connected';
    ST.zfx.length = 0; ST.slashFx.length = 0; ST.fcts.length = 0; ST.heroCache.clear();
    ST.sim = new GrandBattlefieldSim({
      matchId: 'sandbox_' + Date.now().toString(36),
      seasonId: 'sandbox',
      mapSeed: Math.floor(Math.random() * 1e8) + 1,
      westName: (ST.status && ST.status.guild && ST.status.guild.guildName) || 'กิลด์ภาคีตะวันตก',
      eastName: 'กองทัพทมิฬตะวันออก',
      westRoster, eastRoster,
      rules: { prepDurationSec: startLive ? 0 : 20, battleDurationSec: 360, scoreToWin: 3000 },
      startLive: !!startLive,
      onFinish: (rep) => {
        ST.lastReport = rep;
        toast(`🏁 จบการจำลอง! ฝ่ายชนะ: ${rep.winnerSide === 'west' ? rep.guildNames.west : rep.winnerSide === 'east' ? rep.guildNames.east : 'เสมอ'}`);
        setTimeout(() => { closeFullscreenBattle(); ST.tab = 'report'; rerenderGuildUI(); }, 1800);
      }
    });
    const myU = ST.sim.units.find(u => u.uid === myUid);
    if (myU) { ST.cam.x = myU.x; ST.cam.y = myU.y; ST.cam.follow = true; }
    openFullscreenBattle();
  }

  // ---------- 6. Master Command Dispatch (Live API or Sandbox Sim) ----------
  async function sendCommand(cmdId) {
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
      const res = ST.sim.issueCommand(ST.myUid, ST.mySide, cmdId, target);
      if (!res.ok) return toast('สั่งการไม่ได้: ' + res.error);
      ST.cmdCooldownUntil = now + 4000;
      ST.lastCmdFeedback = res;
      showCmdToast(res);
      updateCmdDockDom();
      return;
    }
    if (ST.mode === 'live' && ST.status && ST.status.match) {
      const { data } = await api('/gw/command', 'POST', { matchId: ST.status.match.matchId, commandId: cmdId, target });
      if (!data.ok) return toast(data.error === 'command_cooldown' ? `⏳ คูลดาวน์คำสั่งอีก ${Math.ceil((data.retryAfterMs || 0) / 1000)} วิ` : 'ส่งคำสั่งไม่สำเร็จ: ' + data.error);
      ST.cmdCooldownUntil = now + 8000;
      ST.lastCmdFeedback = data;
      showCmdToast(data);
      updateCmdDockDom();
    }
  }

  function showCmdToast(res) {
    const badge = { accepted: '✅ ทำตามคำสั่ง', hesitant: '⚠️ ลังเลแต่ทำตาม', partial: '🔀 ปรับตามดุลยพินิจ', refused: '❌ ปฏิเสธคำสั่ง' }[res.outcome] || res.outcome;
    toast(`${badge}: "${res.speech}" (${res.reason})`);
  }

  // ---------- 7. Fullscreen Canvas, World-Coordinate Weather & Real Tower Hero Renderer ----------
  function openFullscreenBattle() {
    injectStyles();
    let root = document.getElementById('gw-fullscreen-root');
    if (root) root.remove();
    root = document.createElement('div');
    root.id = 'gw-fullscreen-root';
    root.className = 'gw-fs';
    root.innerHTML = `
      <div class="gw-topbar" id="gw-topbar"></div>
      <div class="gw-stage" id="gw-stage">
        <canvas class="gw-canvas" id="gw-canvas"></canvas>
        <div class="gw-feed" id="gw-feed"></div>
        <div class="gw-alert" id="gw-alert" style="display:none"></div>
        <div class="gw-hud-tr" id="gw-hud-tr"></div>
        <div class="gw-hud-bl" id="gw-hud-bl"></div>
      </div>
    `;
    document.body.appendChild(root);
    ST.cmdCooldownUntil=0;ST.lastCmdFeedback=null;ST.pointers.clear();ST.drag=null;ST.pinch=null;
    ST.canvas = document.getElementById('gw-canvas');
    ST.ctx = ST.canvas.getContext('2d');
    bindCanvasControls(ST.canvas);
    updateTopbarDom();
    updateCmdDockDom();
    ST.lastT = performance.now();
    ST.raf = requestAnimationFrame(loop);
  }

  function closeFullscreenBattle() {
    if (ST.raf) { cancelAnimationFrame(ST.raf); ST.raf = 0; }
    if (ST.ws) { try { ST.ws.close(); } catch (_) {} ST.ws = null; }
    ST.mode = 'idle';
    const root = document.getElementById('gw-fullscreen-root');
    if (root) root.remove();ST.pointers.clear();ST.drag=null;ST.pinch=null;ST.canvas=null;ST.ctx=null;
  }

  function getActiveMap() { return ST.mode === 'sandbox' && ST.sim ? ST.sim.map : ST.liveMap; }
  function getVisibleUnits() {
    if (ST.mode === 'sandbox' && ST.sim) {
      return ST.sim.units.filter(u => u.side === ST.mySide || ST.sim.fow[ST.mySide].has(u.id));
    }
    return Array.from(ST.liveUnits.values());
  }
  function getMyHeroUnit() {
    return getVisibleUnits().find(u => u.uid === ST.myUid) || getVisibleUnits().find(u => u.side === ST.mySide);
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
      const mmW = Math.min(180, r.width * 0.34), mmH = mmW * (map.H / map.W);
      const mmX = r.width - mmW - 10, mmY = r.height - mmH - 10;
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
          ST.sim.setPrepDeploy(ST.myUid, ST.mySide, wpt.x, wpt.y);
          toast('📍 ปรับจุดวางทัพก่อนเริ่มศึกแล้ว');
        } else if (ST.mode === 'live' && ST.status && ST.status.match) {
          api('/gw/deploy-pos', 'POST', { matchId: ST.status.match.matchId, x: wpt.x, y: wpt.y }).then(r => { if (r.data.ok) toast('📍 ปรับจุดวางทัพแล้ว'); });
        }
        return;
      }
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
        ST.cam.z = Math.max(0.32, Math.min(1.65, ST.pinch.z0 * (d / ST.pinch.d0)));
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
      ST.cam.z = Math.max(0.32, Math.min(1.65, ST.cam.z * (e.deltaY < 0 ? 1.12 : 0.89)));
    }, { passive: false });
  }

  let uiRefreshTick = 0;
  function loop(now) {
    const dt = Math.min(0.05, (now - ST.lastT) / 1000);
    ST.lastT = now;
    if (dt > 0.001) ST.fpsSmooth = ST.fpsSmooth * 0.9 + (1 / dt) * 0.1;

    if (ST.mode === 'sandbox' && ST.sim && ST.sim.phase !== 'finished') {
      ST.sim.step(dt);
      consumeVfxList(ST.sim.vfxQueue);
    }

    const myU = getMyHeroUnit();
    if (ST.cam.follow && myU) {
      ST.cam.x += (myU.x - ST.cam.x) * Math.min(1, dt * 6);
      ST.cam.y += (myU.y - ST.cam.y) * Math.min(1, dt * 6);
    }
    if (myU && !myU.dead && myU.hp / myU.mx < 0.32 && now > ST.alertUntil) {
      ST.alertMsg = `⚠️ ${myU.n} บาดเจ็บหนัก (${Math.round(100 * myU.hp / myU.mx)}%)! พิจารณาสั่งถอยหรือเรียกกำลังเสริม`;
      ST.alertUntil = now + 4000;
    }

    renderBattlefield(dt, now);
    if (++uiRefreshTick % 12 === 0) { updateTopbarDom(); updateCmdDockDom(false); }
    ST.raf = requestAnimationFrame(loop);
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

    // 1. World Terrain Base & Grid
    c.fillStyle = '#203125';
    c.fillRect(0, 0, map.W, map.H);
    c.strokeStyle = 'rgba(255,255,255,.03)';
    c.lineWidth = 2;
    for (let x = Math.max(0, Math.floor(vx0 / 320) * 320); x <= Math.min(map.W, vx1); x += 320) {
      c.beginPath(); c.moveTo(x, Math.max(0, vy0)); c.lineTo(x, Math.min(map.H, vy1)); c.stroke();
    }
    for (let y = Math.max(0, Math.floor(vy0 / 320) * 320); y <= Math.min(map.H, vy1); y += 320) {
      c.beginPath(); c.moveTo(Math.max(0, vx0), y); c.lineTo(Math.min(map.W, vx1), y); c.stroke();
    }

    // 2. River, Bridges, High Grounds, Forests, Bases, Walls
    c.fillStyle = '#1b4764';
    c.beginPath();
    for (let y = 0; y <= map.H; y += 80) {
      const rx = 2400 + Math.sin(y / 420) * 80;
      if (y === 0) c.moveTo(rx - 86, y); else c.lineTo(rx - 86, y);
    }
    for (let y = map.H; y >= 0; y -= 80) {
      const rx = 2400 + Math.sin(y / 420) * 80;
      c.lineTo(rx + 86, y);
    }
    c.closePath(); c.fill();

    for (const f of map.fords) { c.fillStyle = 'rgba(130,180,210,.28)'; c.fillRect(f.x, f.y, f.w, f.h); }
    for (const b of map.bridges) {
      c.fillStyle = '#6c563f'; c.fillRect(b.x, b.y, b.w, b.h);
      c.strokeStyle = '#a98a64'; c.lineWidth = 4; c.strokeRect(b.x, b.y, b.w, b.h);
    }
    for (const hg of map.highGrounds) {
      c.fillStyle = 'rgba(148,136,104,.32)'; c.fillRect(hg.x, hg.y, hg.w, hg.h);
      c.strokeStyle = 'rgba(218,200,152,.55)'; c.lineWidth = 3; c.strokeRect(hg.x, hg.y, hg.w, hg.h);
    }
    for (const f of map.forests) {
      c.fillStyle = 'rgba(18,62,34,.72)'; c.fillRect(f.x, f.y, f.w, f.h);
      c.strokeStyle = 'rgba(84,180,110,.35)'; c.lineWidth = 2; c.strokeRect(f.x, f.y, f.w, f.h);
    }
    // Bases
    for (const [side, b] of Object.entries(map.bases)) {
      c.fillStyle = side === 'west' ? 'rgba(56,128,255,.16)' : 'rgba(255,72,96,.16)';
      c.fillRect(b.x, b.y, b.w, b.h);
      c.strokeStyle = side === 'west' ? '#5ea8ff' : '#ff647c';
      c.lineWidth = 4; c.strokeRect(b.x, b.y, b.w, b.h);
    }
    // Walls (LOS & Movement blockers)
    c.fillStyle = '#484f5e'; c.strokeStyle = '#9aa6bd'; c.lineWidth = 2;
    for (const w of map.walls) { c.fillRect(w.x, w.y, w.w, w.h); c.strokeRect(w.x, w.y, w.w, w.h); }

    // 3. Objectives
    for (const o of map.objectives) {
      c.save();
      c.beginPath(); c.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      c.fillStyle = o.owner === 'west' ? 'rgba(64,148,255,.22)' : o.owner === 'east' ? 'rgba(255,72,96,.22)' : 'rgba(255,215,100,.14)';
      c.fill();
      c.strokeStyle = o.owner === 'west' ? '#6cb4ff' : o.owner === 'east' ? '#ff6c84' : '#ffd86b';
      c.lineWidth = 3; c.stroke();
      c.fillStyle = '#fff'; c.font = 'bold 16px sans-serif'; c.textAlign = 'center';
      c.fillText(`${o.type === 'citadel' ? '🏰' : o.type === 'watchtower' ? '🗼' : '📦'} ${o.name}`, o.x, o.y - o.r - 10);
      // Capture progress bar
      c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(o.x - 45, o.y + o.r + 6, 90, 8);
      const frac = Math.min(1, Math.abs(o.cap || 0) / 100);
      c.fillStyle = (o.cap || 0) >= 0 ? '#5aaeff' : '#ff5e78';
      c.fillRect(o.x - 45, o.y + o.r + 6, 90 * frac, 8);
      c.restore();
    }

    // 4. Units — REAL Tower/Arena heroDraw + AU22FX + Weapon Swing + HP/Shield/Morale + Speech
    const visUnits = getVisibleUnits().slice().sort((a, b) => a.y - b.y);
    const mw = G.DG && typeof G.DG._mw === 'function' ? G.DG._mw() : null;
    for (let i = 0; i < visUnits.length; i++) {
      const u = visUnits[i];
      if (u.x < vx0 || u.x > vx1 || u.y < vy0 || u.y > vy1) continue;
      if (u.retreated) continue;
      const isMine = u.uid === ST.myUid;
      const isFriendly = u.side === ST.mySide;

      c.save();
      if (u.stealthed) c.globalAlpha = isFriendly ? 0.55 : 0.78;
      if (u.dead) c.globalAlpha = 0.35;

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
      if (typeof G.AU22FX === 'function' && u.aura && !u.dead) { try { G.AU22FX(c, ag, now, 0, 1); } catch (_) {} }

      let drewReal = false;
      if (mw && typeof mw.heroDraw === 'function') {
        try {
          const pp = ag.at > 0 ? 1 - ag.at / ag.ad : -1;
          const ox = pp >= 0 ? (u.dir || 1) * Math.sin(pp * Math.PI) * 5 : 0;
          mw.heroDraw(c, ag, u.x + ox, u.y, 1.35, { kneel: !!u.dead, name: '', fs: 6, ar: rec.ar, glow: u.r >= 5, dir: u.dir || 1 }, u.wp || 'sword', !!u.mv, ag.at > 0, now);
          drewReal = true;
        } catch (_) {}
      }
      if (!drewReal) {
        c.fillStyle = isFriendly ? '#4ea3ff' : '#ff5c77';
        c.beginPath(); c.arc(u.x, u.y - 12, 11, 0, Math.PI * 2); c.fill();
      }

      // HP + Magic Shield + Nameplate
      if (!u.dead) {
        const bw = 38, bx = u.x - bw / 2, by = u.y - 40;
        c.fillStyle = 'rgba(0,0,0,.72)'; c.fillRect(bx, by, bw, 5);
        c.fillStyle = isMine ? '#ffd84a' : isFriendly ? '#52e088' : '#ff546e';
        c.fillRect(bx, by, bw * Math.max(0, Math.min(1, u.hp / Math.max(1, u.mx))), 5);
        if (u.shield > 0) {
          c.fillStyle = '#7ec8ff';
          c.fillRect(bx, by - 3, bw * Math.min(1, u.shield / Math.max(1, u.mx)), 2.5);
        }
        c.fillStyle = isMine ? '#fff3a8' : '#eef4ff';
        c.font = isMine ? 'bold 12px sans-serif' : '11px sans-serif';
        c.textAlign = 'center';
        c.fillText(u.n, u.x, by - 6);
        if (u.speech && ST.sim && ST.sim.time < u.speechUntil) {
          c.fillStyle = 'rgba(12,16,28,.86)';
          const tw = Math.min(190, c.measureText(u.speech).width + 12);
          c.fillRect(u.x - tw / 2, by - 28, tw, 17);
          c.fillStyle = '#ffe599';
          c.fillText(u.speech.slice(0, 26), u.x, by - 16);
        }
      }
      c.restore();
    }

    // 5. Projectiles & Real Tower/Arena VFX (SKX.drawZ + Weapon Slash + FCT)
    if (ST.mode === 'sandbox' && ST.sim) {
      for (const p of ST.sim.projectiles) {
        c.fillStyle = p.col || '#ffe6a8';
        c.beginPath(); c.arc(p.x, p.y, 4, 0, Math.PI * 2); c.fill();
      }
    }
    for (let i = ST.slashFx.length - 1; i >= 0; i--) {
      const f = ST.slashFx[i]; f.t += dt;
      if (f.t >= f.life) { ST.slashFx.splice(i, 1); continue; }
      const p = f.t / f.life;
      c.save(); c.globalAlpha = 1 - p;
      if (f.kind === 'slash') {
        const wcol = (G.WCOL && G.WCOL[f.wt]) || '#fff3a0';
        c.strokeStyle = wcol; c.lineWidth = f.big ? 4 : 2.2;
        c.beginPath();
        c.arc(f.x, f.y, (f.big ? 22 : 14) + p * 8, f.dir > 0 ? -1.1 : Math.PI - 1.1, f.dir > 0 ? 1.1 : Math.PI + 1.1);
        c.stroke();
      } else if (f.kind === 'shot') {
        c.strokeStyle = f.col; c.lineWidth = 2.2;
        c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.tx, f.ty); c.stroke();
      } else if (f.kind === 'ko') {
        c.strokeStyle = '#ff647c'; c.lineWidth = 3;
        c.beginPath(); c.arc(f.x, f.y - 10, 10 + p * 34, 0, Math.PI * 2); c.stroke();
      }
      c.restore();
    }
    for (let i = ST.zfx.length - 1; i >= 0; i--) {
      const f = ST.zfx[i]; f.Z.t += dt; f.life -= dt;
      if (f.life <= 0) { ST.zfx.splice(i, 1); continue; }
      if (f.Z.fk && G.SKX && typeof G.SKX.drawZ === 'function' && G.SKX.V && G.SKX.V[f.Z.fk]) {
        try { c.save(); G.SKX.drawZ(c, f.Z, 0.95); c.restore(); continue; } catch (_) {}
      }
      const p = 1 - f.life / f.mx;
      c.save(); c.globalAlpha = 1 - p;
      c.strokeStyle = f.Z.A; c.lineWidth = 3.5;
      c.beginPath(); c.arc(f.Z.x, f.Z.y - 10, 18 + p * 64, 0, Math.PI * 2); c.stroke();
      c.restore();
    }
    for (let i = ST.fcts.length - 1; i >= 0; i--) {
      const f = ST.fcts[i]; f.t += dt;
      if (f.t >= f.life) { ST.fcts.splice(i, 1); continue; }
      const p = f.t / f.life;
      c.save(); c.globalAlpha = 1 - p;
      c.font = f.crit || f.sk ? 'bold 16px sans-serif' : 'bold 13px sans-serif';
      c.textAlign = 'center'; c.fillStyle = '#000';
      c.fillText(f.txt, f.x + 1, f.y - p * 32 + 1);
      c.fillStyle = f.col;
      c.fillText(f.txt, f.x, f.y - p * 32);
      c.restore();
    }

    // 6. WORLD-COORDINATE LOCAL ZONE WEATHER (Strictly World-Anchored, NEVER Camera-Locked!)
    const tSec = now / 1000;
    for (let zi = 1; zi < map.weatherZones.length; zi++) {
      const wz = map.weatherZones[zi];
      if (wz.x + wz.w < vx0 || wz.x > vx1 || wz.y + wz.h < vy0 || wz.y > vy1) continue;
      const wx = wz.wx;
      c.save();
      c.beginPath(); c.rect(wz.x, wz.y, wz.w, wz.h); c.clip();

      // World-space tinted atmosphere + feathered border
      const tint = {
        rain: 'rgba(54,108,186,.16)', fog: 'rgba(196,214,224,.22)',
        storm: 'rgba(42,56,96,.24)', snow: 'rgba(204,232,255,.17)', blood: 'rgba(168,28,54,.19)'
      }[wx] || 'rgba(0,0,0,0)';
      c.fillStyle = tint;
      c.fillRect(wz.x, wz.y, wz.w, wz.h);

      // Feathered world-edge highlight
      c.strokeStyle = { rain: '#68b2ff', fog: '#d4e2ea', storm: '#9888ff', snow: '#cfefff', blood: '#ff647c' }[wx] || '#fff';
      c.setLineDash([12, 8]); c.lineWidth = 3;
      c.strokeRect(wz.x + 2, wz.y + 2, wz.w - 4, wz.h - 4);
      c.setLineDash([]);

      // Deterministic World-Coordinate Particles (anchored strictly to wz.x..wz.x+wz.w, wz.y..wz.y+wz.h)
      const count = 42;
      for (let p = 0; p < count; p++) {
        const s1 = (zi * 977 + p * 131) % 997;
        const s2 = (zi * 613 + p * 257) % 991;
        if (wx === 'rain' || wx === 'storm') {
          const speed = wx === 'storm' ? 420 : 280;
          const slant = wx === 'storm' ? -110 : -35;
          const px = wz.x + (((s1 / 997) * wz.w + tSec * slant) % wz.w + wz.w) % wz.w;
          const py = wz.y + (((s2 / 991) * wz.h + tSec * speed) % wz.h + wz.h) % wz.h;
          c.strokeStyle = wx === 'storm' ? 'rgba(190,210,255,.6)' : 'rgba(150,208,255,.55)';
          c.lineWidth = 1.6;
          c.beginPath(); c.moveTo(px, py); c.lineTo(px + slant * 0.08, py + 24); c.stroke();
        } else if (wx === 'snow') {
          const px = wz.x + (((s1 / 997) * wz.w + Math.sin(tSec + p) * 28) % wz.w + wz.w) % wz.w;
          const py = wz.y + (((s2 / 991) * wz.h + tSec * 72) % wz.h + wz.h) % wz.h;
          c.fillStyle = 'rgba(240,250,255,.82)';
          c.beginPath(); c.arc(px, py, 3, 0, Math.PI * 2); c.fill();
        } else if (wx === 'fog') {
          if (p % 3 === 0) {
            const px = wz.x + (((s1 / 997) * wz.w + tSec * 24) % wz.w + wz.w) % wz.w;
            const py = wz.y + (s2 / 991) * wz.h;
            c.fillStyle = 'rgba(220,235,244,.14)';
            c.beginPath(); c.ellipse(px, py, 120, 48, 0, 0, Math.PI * 2); c.fill();
          }
        } else if (wx === 'blood') {
          const px = wz.x + (s1 / 997) * wz.w;
          const py = wz.y + (((s2 / 991) * wz.h - tSec * 42) % wz.h + wz.h) % wz.h;
          c.fillStyle = 'rgba(255,80,108,.48)';
          c.beginPath(); c.arc(px, py, 3.5, 0, Math.PI * 2); c.fill();
        }
      }
      // Zone label anchored in world coordinates
      const td = TOWER_WX[wx] || TOWER_WX.clear;
      c.fillStyle = 'rgba(10,14,24,.72)';
      c.fillRect(wz.x + 14, wz.y + 14, 215, 28);
      c.fillStyle = '#ffe9a8'; c.font = 'bold 14px sans-serif'; c.textAlign = 'left';
      c.fillText(`${td.ic} ${wz.name} (${td.name})`, wz.x + 22, wz.y + 33);
      c.restore();
    }

    c.restore();

    // 7. Screen-Space Tactical Minimap (Bottom-Right)
    const mmW = Math.min(180, W * 0.34), mmH = mmW * (map.H / map.W);
    const mmX = W - mmW - 10, mmY = H - mmH - 10;
    c.save();
    c.fillStyle = 'rgba(10,14,24,.88)'; c.fillRect(mmX, mmY, mmW, mmH);
    c.strokeStyle = 'rgba(255,209,102,.55)'; c.lineWidth = 1.5; c.strokeRect(mmX, mmY, mmW, mmH);
    const sx = mmW / map.W, sy = mmH / map.H;
    for (let zi = 1; zi < map.weatherZones.length; zi++) {
      const wz = map.weatherZones[zi];
      c.fillStyle = { rain: 'rgba(70,140,255,.22)', fog: 'rgba(210,225,235,.22)', storm: 'rgba(130,100,255,.25)', snow: 'rgba(210,245,255,.22)', blood: 'rgba(255,70,95,.25)' }[wz.wx] || 'transparent';
      c.fillRect(mmX + wz.x * sx, mmY + wz.y * sy, wz.w * sx, wz.h * sy);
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
    // Camera viewport rect on minimap
    c.strokeStyle = '#fff'; c.lineWidth = 1;
    c.strokeRect(mmX + (ST.cam.x - (W / 2) / z) * sx, mmY + (ST.cam.y - (H / 2) / z) * sy, (W / z) * sx, (H / z) * sy);
    c.restore();
  }

  function updateTopbarDom() {
    const tb = document.getElementById('gw-topbar');
    const tr = document.getElementById('gw-hud-tr');
    const al = document.getElementById('gw-alert');
    const fd = document.getElementById('gw-feed');
    if (!tb) return;

    const score = ST.mode === 'sandbox' && ST.sim ? ST.sim.score : (ST.liveMeta && ST.liveMeta.score) || { west: 0, east: 0 };
    const phase = ST.mode === 'sandbox' && ST.sim ? ST.sim.phase : (ST.liveMeta && ST.liveMeta.phase) || 'prep';
    const tl = phase === 'prep'
      ? (ST.mode === 'sandbox' && ST.sim ? ST.sim.prepLeft : (ST.liveMeta && ST.liveMeta.prepLeft) || 0)
      : (ST.mode === 'sandbox' && ST.sim ? ST.sim.battleLeft : (ST.liveMeta && ST.liveMeta.battleLeft) || 0);
    const mm = Math.floor(tl / 60), ss = String(Math.floor(tl % 60)).padStart(2, '0');
    const connBadge = ST.mode === 'sandbox' ? '🧪 Sandbox' : ST.connState === 'connected' ? '🟢 สด' : '🟡 Reconnecting...';

    if(!document.getElementById('gw-topbar-score')){
      tb.innerHTML='<div id="gw-topbar-score"></div><div id="gw-topbar-actions"></div>';
    }
    const scoreDock=document.getElementById('gw-topbar-score'),actionDock=document.getElementById('gw-topbar-actions');
    const scoreHTML = `
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <b style="color:#6cb4ff">西 ${Math.round(score.west)}</b>
        <span style="color:#ffd166;font-weight:800">${phase === 'prep' ? '⏳ เตรียมทัพ' : '⚔️ ศึกสด'} ${mm}:${ss}</span>
        <b style="color:#ff6c84">${Math.round(score.east)} 東</b>
        <span style="font-size:11px;opacity:.85">${connBadge}</span>
      </div>`;
    const actionHTML=`
      <div style="display:flex;gap:5px;flex-wrap:wrap">
        <button class="btn s" onclick="window.GWAR.zoom(1.18)">＋</button>
        <button class="btn s" onclick="window.GWAR.zoom(0.84)">－</button>
        <button class="btn s" onclick="window.GWAR.toggleFollow()">${ST.cam.follow ? '🎯 ล็อกฮีโร่' : '🖐️ กล้องอิสระ'}</button>
        <button class="btn s" onclick="window.GWAR.jumpCenter()">🏰 กลางสนาม</button>
        ${isDev() ? `<button class="btn s" onclick="window.GWAR.togglePerf()">📊 Perf</button>` : ''}
        <button class="btn s" style="background:#702235" onclick="window.GWAR.exitBattle()">✖ ออก</button>
      </div>
    `;
    if(scoreDock.__gwHtml!==scoreHTML){scoreDock.innerHTML=scoreHTML;scoreDock.__gwHtml=scoreHTML;}
    if(actionDock.__gwHtml!==actionHTML){actionDock.innerHTML=actionHTML;actionDock.__gwHtml=actionHTML;}

    const myU = getMyHeroUnit();
    const myWx = myU ? (TOWER_WX[myU.wx] || TOWER_WX.clear) : TOWER_WX.clear;
    const insp = ST.inspectedZone ? (TOWER_WX[ST.inspectedZone.wx] || TOWER_WX.clear) : null;
    if (tr) {
      tr.innerHTML = `
        ${myU ? `<div class="gw-pill"><b>${esc(myU.n)}</b> · ❤️ ${Math.round(myU.hp)}/${myU.mx}${myU.shield ? ` · 🛡️${Math.round(myU.shield)}` : ''} · 🔥ขวัญ ${Math.round(myU.morale)}%<br>${myWx.ic} ${myWx.name} · สถานะ: ${esc(myU.intent || 'ready')}</div>` : ''}
        ${insp ? `<div class="gw-pill" style="max-width:235px;border-color:#ffd166"><b>${insp.ic} ${esc(ST.inspectedZone.name)}</b><br><span style="font-size:10px;color:#cfe0ff">${esc(insp.desc)}</span></div>` : ''}
        ${ST.showPerf ? `<div class="gw-pill" style="border-color:#5ad07a">FPS: ${Math.round(ST.fpsSmooth)} · Units: ${getVisibleUnits().length}/40 · VFX: ${ST.zfx.length + ST.slashFx.length}</div>` : ''}
      `;
    }
    if (al) {
      if (performance.now() < ST.alertUntil && ST.alertMsg) { al.style.display = 'block'; al.textContent = ST.alertMsg; }
      else al.style.display = 'none';
    }
    if (fd && ST.mode === 'sandbox' && ST.sim) {
      const evs = ST.sim.events.slice(-3);
      fd.innerHTML = evs.map(e => `<div class="gw-feed-item">${esc(e.text || (e.type === 'ko' ? `💀 ${e.killer} โค่น ${e.victim}` : e.type === 'capture' ? `🚩 ยึด ${e.name}` : e.type === 'command' ? `📣 ${e.hero}: ${e.speech}` : ''))}</div>`).join('');
    }
  }

  function updateCmdDockDom(force=true) {
    const bl = document.getElementById('gw-hud-bl');
    if (!bl) return;
    const cdSec = Math.max(0, Math.ceil((ST.cmdCooldownUntil - Date.now()) / 1000));
    if(!force&&(bl.__gwCd===cdSec||bl.contains(document.activeElement)))return;
    const cats = Object.keys(CAT_LABEL);
    const cmds = COMMANDS.filter(c => c.cat === ST.cmdCat);
    const fb = ST.lastCmdFeedback;
    const html = `
      <div class="gw-cmd-dock">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <b style="font-size:11.5px;color:#ffd166">📣 คำสั่งมาสเตอร์ (24 คำสั่ง) ${cdSec > 0 ? `· ⏳ ${cdSec}วิ` : '· พร้อมสั่ง'}</b>
          <button class="btn s" style="padding:2px 7px;font-size:10px" onclick="window.GWAR.toggleCmdOpen()">${ST.cmdOpen ? 'ซ่อน' : 'เปิด'}</button>
        </div>
        ${fb ? `<div style="font-size:10.5px;color:#ffe6a0;margin-bottom:4px">ล่าสุด: <b>${esc(CMD_MAP[fb.cmdId]?.n || fb.cmdId)}</b> → "${esc(fb.speech)}" (${esc(fb.reason)})</div>` : ''}
        ${ST.cmdOpen ? `
          <div class="gw-cmd-cats">${cats.map(k => `<button class="gw-cmd-cat ${ST.cmdCat === k ? 'on' : ''}" onclick="window.GWAR.setCmdCat('${k}')">${CAT_LABEL[k]}</button>`).join('')}</div>
          ${(() => {
            const needObj = cmds.some(c => c.needTarget === 'obj');
            const needAlly = cmds.some(c => c.needTarget === 'ally');
            const map = getActiveMap();
            const allies = getVisibleUnits().filter(u => u.side === ST.mySide && !u.dead && !u.retreated && u.uid !== ST.myUid);
            let selHtml = '';
            if (needObj && map) {
              selHtml += `<div style="display:flex;gap:4px;align-items:center;margin-bottom:4px;font-size:10.5px"><span>🎯 เป้าหมายพื้นที่:</span><select class="inp" style="flex:1;padding:2px 5px;font-size:11px" onchange="window.GWAR.setCmdObj(this.value)">${map.objectives.map(o => `<option value="${o.id}" ${ST.cmdTargetObj === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></div>`;
            }
            if (needAlly) {
              selHtml += `<div style="display:flex;gap:4px;align-items:center;margin-bottom:4px;font-size:10.5px"><span>🤝 พันธมิตรเป้าหมาย:</span><select class="inp" style="flex:1;padding:2px 5px;font-size:11px" onchange="window.GWAR.setCmdAlly(this.value)"><option value="">อัตโนมัติ (เลือดน้อยสุด/แนวหลัง)</option>${allies.slice(0, 19).map(a => `<option value="${a.id}" ${ST.cmdTargetAlly === a.id ? 'selected' : ''}>${esc(a.n)} (${Math.round(100 * a.hp / Math.max(1, a.mx))}%)</option>`).join('')}</select></div>`;
            }
            return selHtml;
          })()}
          <div class="gw-cmd-grid">${cmds.map(c => `<button class="gw-cmd-btn" ${cdSec > 0 ? 'disabled' : ''} title="${esc(c.d)}" onclick="window.GWAR.cmd('${c.id}')">${c.ic} ${esc(c.n)}</button>`).join('')}</div>
        ` : ''}
      </div>
    `;
    bl.__gwCd=cdSec;
    if(bl.__gwHtml!==html){
      const prev=bl.querySelector('.gw-cmd-cats')?.scrollLeft||0;
      bl.innerHTML=html;bl.__gwHtml=html;
      const next=bl.querySelector('.gw-cmd-cats');if(next)next.scrollLeft=prev;
    }
  }

  // ---------- 8. Main Tab UI (Registration, Strategy, Waiting Room, Report & Claim, DEV Panel) ----------
  function renderView() {
    injectStyles();
    if (!ST.initFetched && !ST.loading) { ST.initFetched = true; setTimeout(loadStatus, 0); }
    const st = ST.status;
    const dev = isDev();
    const locked = !dev&&(!st||!st.config||!st.config.gwEnabled||st.config.gwDevOnly);
    const heroes=(Array.isArray(getSave()?.h)?getSave().h:[]).filter(h=>h&&!h.dead); const power=new Map();if(ST.tab==='reg'&&!locked){for(const h of heroes){try{power.set(h.id,Math.round(G.GW_BRIDGE?.heroPower(h)||0));}catch(e){power.set(h.id,0);}}heroes.sort((a,b)=>power.get(b.id)-power.get(a.id));}

    let body = '';
    if (locked) {
      body = `<div class="gw-card" style="text-align:center;padding:24px">
        <div style="font-size:32px">⚔️🏰</div>
        <h3>สงครามกิลด์ 20 vs 20 — อยู่ระหว่างการทดสอบภายใน (DEV-Only)</h3>
        <p class="lg">ระบบสงครามกิลด์กำลังทดสอบความสมบูรณ์และความปลอดภัยก่อนเปิดให้ผู้เล่นทุกกิลด์เข้าร่วม</p>
      </div>`;
    } else if (ST.tab === 'reg') {
      const myReg = st && st.myReg;
      const roster = (st && st.roster) || [];
      body = `
        <div class="gw-card">
          <b>1) เลือกฮีโร่ 1 ตัวประจำบัญชี (1 บัญชี = 1 ฮีโร่ · คำนวณสเตตัสบนเซิร์ฟเวอร์)</b>
          ${myReg ? `<div style="margin:6px 0;padding:8px;border-radius:8px;background:rgba(46,160,96,.18);border:1px solid #52d688;font-size:12px">
            ✅ ลงทะเบียนแล้ว: <b>${esc(myReg.hero_name)}</b> · พลังยืนยัน ${fmtN(myReg.hero_power)} · ${ROLE_LABEL[myReg.squad_role] || myReg.squad_role} · ${SECTOR_LABEL[myReg.deploy_sector] || myReg.deploy_sector}
            <button class="btn s" style="margin-left:8px;background:#722436" onclick="window.GWAR.unregister()">ถอนชื่อ</button>
          </div>` : ''}
          <div class="gw-grid" style="margin-top:6px">
            ${heroes.slice(0,ST.heroLimit).map(h => {
              const p=power.get(h.id)||0;
              return `<div class="gw-hero-pick ${ST.selHeroId === h.id ? 'on' : ''}" data-hero-id="${esc(h.id)}" onclick="window.GWAR.pickHeroByKey(this.dataset.heroId)">
                <div style="display:flex;justify-content:space-between;font-size:12px">
                  <b style="color:${GRADE_COL[h.r | 0] || '#fff'}">[${(['Common','Uncommon','R','SR','SSR','SSR+','UR','UR+','LR','LR+'][h.r|0]||'?')}] ${esc(h.n)}</b>
                  <span>Lv.${h.lv | 0}</span>
                </div>
                <div style="font-size:10.5px;color:#b8c7e4;margin-top:3px">⚔️ ${fmtN(p)} · ${esc(h.wp || 'sword')} · ★${h.star || 1}</div>
              </div>`;
            }).join('') || '<p class="lg">ยังไม่มีฮีโร่ที่พร้อมรบในบัญชี</p>'}
          </div>
          ${heroes.length>ST.heroLimit?`<button class="btn s" onclick="window.GWAR.moreHeroes()">แสดงฮีโร่เพิ่ม (${heroes.length-ST.heroLimit} ตัว)</button>`:""}
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;align-items:center">
            <select class="inp" style="flex:1;min-width:130px" onchange="window.GWAR.setRole(this.value)">
              ${Object.entries(ROLE_LABEL).map(([k, v]) => `<option value="${k}" ${ST.selRole === k ? 'selected' : ''}>${v}</option>`).join('')}
            </select>
            <select class="inp" style="flex:1;min-width:130px" onchange="window.GWAR.setSector(this.value)">
              ${Object.entries(SECTOR_LABEL).map(([k, v]) => `<option value="${k}" ${ST.selSector === k ? 'selected' : ''}>${v}</option>`).join('')}
            </select>
            <button class="btn" onclick="window.GWAR.register()">⚔️ ยืนยันส่งฮีโร่ลงทัพ</button>
          </div>
        </div>
        <div class="gw-card">
          <b>2) ทำเนียบทัพกิลด์ (${roster.length}/20 ตัว · พลังรวม ${fmtN(roster.reduce((a, r) => a + Number(r.hero_power || 0), 0))})</b>
          <table class="gw-table" style="margin-top:6px">
            <thead><tr><th>มาสเตอร์</th><th>ฮีโร่</th><th>บทบาท</th><th>ปีก</th><th>พลัง</th></tr></thead>
            <tbody>${roster.map(r => `<tr><td>${esc(r.master_name)}</td><td><b>${esc(r.hero_name)}</b></td><td>${ROLE_LABEL[r.squad_role] || r.squad_role}</td><td>${SECTOR_LABEL[r.deploy_sector] || r.deploy_sector}</td><td>${fmtN(r.hero_power)}</td></tr>`).join('') || '<tr><td colspan="5" class="lg">ยังไม่มีสมาชิกกิลด์ลงทะเบียนในซีซันนี้</td></tr>'}</tbody>
          </table>
        </div>`;
    } else if (ST.tab === 'strat') {
      const ge = st && st.guildEntry;
      const strat = (ge && ge.strategy_json) || { intent: 'balanced', notes: '' };
      const roster = (st && st.roster) || [];
      const canEdit = dev || (st && st.guild && (st.guild.role === 'leader' || st.guild.role === 'vice'));
      body = `
        <div class="gw-card">
          <b>แผนยุทธศาสตร์ก่อนเปิดศึก (หัวหน้ากิลด์ / รองหัวหน้ากิลด์)</b>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
            <select id="gw-strat-intent" class="inp" ${canEdit ? '' : 'disabled'}>
              ${Object.entries(INTENT_LABEL).map(([k, v]) => `<option value="${k}" ${strat.intent === k ? 'selected' : ''}>${v}</option>`).join('')}
            </select>
            <input id="gw-strat-notes" class="inp" style="flex:1;min-width:180px" maxlength="280" value="${esc(strat.notes || '')}" placeholder="บันทึกแผน เช่น โอบซ้ายเข้าป่าหมอกแล้วยึดป้อมกลาง" ${canEdit ? '' : 'disabled'} />
            ${canEdit ? `<button class="btn" onclick="window.GWAR.saveStrategy()">💾 บันทึกแผน</button>` : ''}
          </div>
          <table class="gw-table" style="margin-top:8px">
            <thead><tr><th>มาสเตอร์ / ฮีโร่</th><th>บทบาท</th><th>ปีกประจำการ</th></tr></thead>
            <tbody>${roster.map(r => `<tr data-gw-uid="${esc(r.uid)}">
              <td><b>${esc(r.hero_name)}</b> <small class="lg">(${esc(r.master_name)})</small></td>
              <td><select class="inp gw-role-sel" ${canEdit ? '' : 'disabled'}>${Object.entries(ROLE_LABEL).map(([k, v]) => `<option value="${k}" ${r.squad_role === k ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
              <td><select class="inp gw-sec-sel" ${canEdit ? '' : 'disabled'}>${Object.entries(SECTOR_LABEL).map(([k, v]) => `<option value="${k}" ${r.deploy_sector === k ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
            </tr>`).join('') || '<tr><td colspan="3" class="lg">ยังไม่มีรายชื่อทัพ</td></tr>'}</tbody>
          </table>
        </div>`;
    } else if (ST.tab === 'war') {
      const m = st && st.match;
      body = `
        <div class="gw-card">
          <b>ห้องรอสงคราม & เข้าสู่สมรภูมิสด 20 vs 20</b>
          ${m ? `<div style="margin:8px 0;padding:10px;border-radius:8px;background:rgba(46,72,130,.28);border:1px solid #6cb4ff">
            <b>${esc(m.guildWestName)}</b> ⚔️ <b>${esc(m.guildEastName)}</b> · สถานะ: <b>${esc(m.status)}</b><br>
            <small class="lg">คะแนนปัจจุบัน: ${m.scoreWest} : ${m.scoreEast} · ฝั่งของท่าน: ${m.side === 'west' ? 'ตะวันตก (น้ำเงิน)' : 'ตะวันออก (แดง)'}</small><br>
            <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">
              ${m.status === 'prep' || m.status === 'live' ? `<button class="btn" data-match-id="${esc(m.matchId)}" onclick="window.GWAR.joinLive(this.dataset.matchId)">⚔️ เข้าสมรภูมิสด (Real-Time)</button>` : `<button class="btn" onclick="window.GWAR.setTab('report')">📜 ดูรายงานผล</button>`}
            </div>
          </div>` : '<p class="lg" style="margin:6px 0">กิลด์ของท่านยังไม่มีแมตช์ที่จับคู่อยู่ในขณะนี้</p>'}
          <div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,.1)">
            <b>🧪 โหมดจำลองสมรภูมิ 20 vs 20 (Sandbox Test)</b>
            <p class="lg" style="margin:4px 0 8px">ทดสอบฮีโร่ 40 ตัวเต็มสนาม สภาพอากาศ 6 โซนตามพิกัดโลก Fog of War และคำสั่งมาสเตอร์ทั้ง 24 คำสั่งได้ทันทีโดยไม่กระทบเซฟจริง</p>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button class="btn" onclick="window.GWAR.sandbox(true)">🚀 เริ่มศึกจำลอง 20 vs 20 ทันที</button>
              <button class="btn g" onclick="window.GWAR.sandbox(false)">⏳ ทดสอบช่วงเตรียมทัพ (วางจุดเกิด 20 วิ)</button>
            </div>
          </div>
        </div>`;
    } else if (ST.tab === 'report') {
      const rep = ST.lastReport || (st && st.match && st.match.summary);
      const canClaim=st&&st.match&&st.match.status==='finished'&&st.config?.rewardsApproved&&!st.myClaim;
      body = rep ? `
        <div class="gw-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
            <div>
              <b>🏆 ผลสงคราม: ${esc(rep.guildNames.west)} (${rep.score.west}) vs ${esc(rep.guildNames.east)} (${rep.score.east})</b>
              <div class="lg">ฝ่ายชนะ: <b>${rep.winnerSide === 'west' ? esc(rep.guildNames.west) : rep.winnerSide === 'east' ? esc(rep.guildNames.east) : 'เสมอ'}</b> · ระยะเวลา ${rep.durationSec} วิ · นโยบายฮีโร่: ${esc(rep.casualtyPolicy)}</div>
            </div>
            ${canClaim ? `<button class="btn" data-match-id="${esc(st.match.matchId)}" onclick="window.GWAR.claim(this.dataset.matchId)">🎁 รับรางวัลสงคราม</button>` : st && st.myClaim ? `<span style="color:#52e088;font-weight:700">✅ รับรางวัลแล้ว (Tier ${esc(st.myClaim.reward_tier)})</span>` : ''}
          </div>
          <table class="gw-table" style="margin-top:8px">
            <thead><tr><th>#</th><th>ฮีโร่ (มาสเตอร์)</th><th>รบ</th><th>แทงก์</th><th>ช่วย</th><th>จุดยึด</th><th>สอดแนม</th><th>รวม</th><th>Tier</th></tr></thead>
            <tbody>${(rep.rows || []).slice(0,40).map((r, i) => `<tr>
              <td>${i + 1}</td>
              <td><b style="color:${r.side === 'west' ? '#6cb4ff' : '#ff728a'}">${esc(r.heroName)}</b> <small class="lg">(${esc(r.masterName)})</small></td>
              <td>${r.axes.combat}</td><td>${r.axes.tank}</td><td>${r.axes.supp}</td><td>${r.axes.obj}</td><td>${r.axes.recon}</td>
              <td><b>${r.total}</b></td><td><b style="color:#ffd166">${esc(r.tier)}</b></td>
            </tr>`).join('')}</tbody>
          </table>
        </div>` : `<div class="gw-card"><p class="lg">ยังไม่มีรายงานผลสงครามล่าสุด (ลองรบในโหมดจำลองหรือรอแมตช์จบ)</p></div>`;
    } else if (ST.tab === 'admin' && dev) {
      const cfg = (st && st.config) || {};
      body = `
        <div class="gw-card">
          <b>🔐 DEV / Admin Control Panel (Guild War Production Gate)</b>
          <p class="lg" style="margin:4px 0 8px">สถานะปัจจุบัน: Enabled=${!!cfg.gwEnabled} · DEV-Only=${!!cfg.gwDevOnly} · CasualtyApproved=${!!cfg.casualtyPolicyApproved} · RewardsApproved=${!!cfg.rewardsApproved}</p>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn s" onclick="window.GWAR.adminAction('create_season')">1. เปิดซีซันทดสอบ</button>
            <button class="btn s" onclick="window.GWAR.adminAction('matchmake')">2. จับคู่กิลด์ & เปิดแมตช์</button>
            <button class="btn s" onclick="window.GWAR.adminAction('approve_gates')">3. อนุมัติกติกาฮีโร่ + รางวัล</button>
            <button class="btn s" style="background:#1e6b43" onclick="window.GWAR.adminAction('open_prod')">4. เปิด Production ให้ทุกคน</button><button class="btn s" onclick="window.GWAR.parityCheck()">ตรวจเทียบสเตตัสหอคอย</button>
          </div>
          ${ST.parity?`<div class="gw-card"><b>${esc(ST.parity.name)} · ตรวจสเตตัส B95 r3</b>
          <table class="gw-table"><thead><tr><th>ค่า</th><th>หอคอย</th><th>วอร์</th><th>VPS</th></tr></thead><tbody>${ST.parity.rows.map(r=>`<tr><td>${esc(r.k)}</td><td>${fmtN(r.tower)}</td><td style="color:${r.tower===r.war?'#52e088':'#ff7878'}">${fmtN(r.war)}</td><td>${r.server==null?'—':fmtN(r.server)}</td></tr>`).join('')}</tbody></table>
          ${ST.parity.pending?'กำลังตรวจเซฟ VPS…':ST.parity.serverError?'ตรวจ VPS ไม่สำเร็จ: '+esc(ST.parity.serverError):ST.parity.serverTs!==ST.parity.localTs?'⚠️ เวลาเซฟ VPS และ Client ต่างกัน กรุณารอ auto-save แล้วตรวจใหม่':''}
          <details><summary>รายละเอียดค่าดิบ / เปอร์เซ็นต์</summary><table class="gw-table"><thead><tr><th>ค่า</th><th>ดิบ เกม/วอร์</th><th>% เกม/วอร์</th></tr></thead><tbody>${ST.parity.rows.filter(r=>r.raw!=null).map(r=>`<tr><td>${esc(r.k)}</td><td>${r.raw} / ${r.warRaw}</td><td>${r.pct} / ${r.warPct}</td></tr>`).join('')}</tbody></table></details>
          ${[...new Set([...ST.parity.warnings,...(ST.parity.serverWarnings||[])])].length?`<p class="lg" style="color:#ffd166">ยังต้องตรวจ: ${esc([...new Set([...ST.parity.warnings,...(ST.parity.serverWarnings||[])])].join(', '))}</p>`:''}</div>`:''}
        </div>`;
    }

    return `<div class="gw-wrap">
      <div class="gw-banner">
        <div>
          <b style="font-size:15px;color:#ffd166">⚔️ สงครามกิลด์ 20 vs 20 — Grand Battlefield</b>${dev?'<small style="margin-left:6px;color:#c6d5fa">UI r3</small>':''}
          <div style="font-size:11px;color:#b8c7e4">${st && st.season ? `ซีซัน: ${esc(st.season.title)} (${esc(st.season.phase)})` : 'พร้อมระบบจำลอง 40 ฮีโร่ · สภาพอากาศ 6 โซนตามพิกัดโลก · 24 คำสั่งมาสเตอร์'}</div>
        </div>
        <button class="btn s" onclick="window.GWAR.reload()">🔄 รีเฟรช</button>
      </div>
      ${ST.statusError?`<div class="gw-card" style="color:#ffb4b4">เชื่อมต่อสถานะสงครามกิลด์ไม่ได้ (${esc(ST.statusError)}) กรุณากดรีเฟรช</div>`:''}
      <div class="gw-tabs">
        <button class="gw-tab ${ST.tab === 'reg' ? 'on' : ''}" onclick="window.GWAR.setTab('reg')">📋 ลงทะเบียน</button>
        <button class="gw-tab ${ST.tab === 'strat' ? 'on' : ''}" onclick="window.GWAR.setTab('strat')">🗺️ กลยุทธ์</button>
        <button class="gw-tab ${ST.tab === 'war' ? 'on' : ''}" onclick="window.GWAR.setTab('war')">⚔️ สมรภูมิ</button>
        <button class="gw-tab ${ST.tab === 'report' ? 'on' : ''}" onclick="window.GWAR.setTab('report')">🏆 รายงานผล</button>
        ${dev ? `<button class="gw-tab ${ST.tab === 'admin' ? 'on' : ''}" onclick="window.GWAR.setTab('admin')">🔐 DEV</button>` : ''}
      </div>
      ${body}
    </div>`;
  }

  async function parityCheck(){
    if(!isDev())return;
    const save=getSave(),h=save?.h?.find(h=>h.id===ST.selHeroId)||save?.h?.[0];
    if(!h||!G.B95?.stats)return toast('เลือกฮีโร่ก่อนตรวจ');
    try{
      const actual=G.B95.stats(h,true),calc=computeAuthoritativeSnapshot(save,h.id,G.GLD?.d,getNet().uid);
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
      const scheduled=prompt('กำหนดเวลาเริ่มวอร์ (ตัวอย่าง 2026-12-27T20:00:00+07:00) หรือเว้นว่างสำหรับ DEV test เท่านั้น','');if(scheduled===null)return;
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
    VERSION: '2.92.00-r3',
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
    sandbox: startSandbox,
    claim: claimReward,
    cmd: sendCommand,
    setCmdCat(cat) { ST.cmdCat = cat; updateCmdDockDom(); },
    setCmdObj(id) { ST.cmdTargetObj = id || 'obj_center'; },
    setCmdAlly(id) { ST.cmdTargetAlly = id || ''; },
    toggleCmdOpen() { ST.cmdOpen = !ST.cmdOpen; updateCmdDockDom(); },
    toggleFollow() { ST.cam.follow = !ST.cam.follow; updateTopbarDom(); },
    zoom(f) { ST.cam.z = Math.max(0.32, Math.min(1.65, ST.cam.z * (Number(f) || 1))); },
    jumpCenter() { ST.cam.x = 2400; ST.cam.y = 1600; ST.cam.follow = false; },
    togglePerf() { ST.showPerf = !ST.showPerf; updateTopbarDom(); },
    exitBattle: closeFullscreenBattle,
    adminAction,parityCheck
  };
  G.GW = GW_API;
  G.GWAR = GW_API;
})(window);
