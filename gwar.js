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
    createGrandBattlefieldMap, weatherAtPoint, GrandBattlefieldSim,riverCenter6,riverHalf6,crossContains6,forestContains6,worldArea6,weatherEffects6,demoSkills7,statusList7,unpackStatus7,statusLabels7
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
      .gw-fs{position:fixed;inset:0;z-index:9600;background:#090d16;display:flex;flex-direction:column;touch-action:manipulation;user-select:none}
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
      .gw-fs{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);box-sizing:border-box}
      .gw-fs .gw-topbar{min-width:0;max-width:100%;overflow:hidden;background:linear-gradient(180deg,#231c2b,#101725);padding:5px 8px;flex-direction:column;gap:4px;align-items:stretch;border-bottom:1px solid #9f8051}
      #gw-topbar-actions{min-width:0;max-width:100%}#gw-topbar-actions>div{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto;gap:4px!important;padding-bottom:2px}
      .gw-fs #gw-topbar-actions button{flex:0 0 auto;min-height:34px;padding:5px 8px!important;border-radius:7px;font-size:11px!important}
      .gw-scoreline{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:8px;text-align:center}
      .gw-scoreline b{font-size:16px}.gw-timer{padding:3px 9px;background:#17131f;border:1px solid #b39b62;border-radius:8px;color:#ffdda0;font-size:15px;font-weight:800}
      .gw-prepnote{font-size:11px;color:#ffe4b0;text-align:center;margin-top:4px}
      .gw-hud-tr{max-width:58%;right:6px;top:6px}.gw-hud-tr .gw-pill{font-size:10px;max-width:100%}.gw-feed{max-width:39%;top:6px;left:6px}.gw-feed-item{font-size:10px}
      .gw-hud-bl{left:6px;right:6px;bottom:6px;max-width:none}.gw-cmd-dock{background:linear-gradient(180deg,rgba(23,23,36,.96),rgba(10,14,26,.97));border-color:#a68a55}
      .gw-cmd-cats{touch-action:pan-x;overscroll-behavior-x:contain}.gw-cmd-cat{min-height:32px}.gw-cmd-btn{min-height:37px}
      .gw-report-scroll{overflow-x:auto;max-width:100%;-webkit-overflow-scrolling:touch}.gw-report-scroll table{min-width:600px}.gw-report-scroll td{white-space:nowrap}
      .gw-report-cards{display:none}.gw-report-row{padding:8px;background:#171c2b;border:1px solid #30384e;border-left:3px solid var(--gw-team);border-radius:8px;margin-top:6px}
      .gw-report-main{display:flex;align-items:flex-start;gap:7px;justify-content:space-between}.gw-report-main strong{color:var(--gw-team)}.gw-report-kda{color:#ffe2a0;font-weight:700;font-size:11px;white-space:nowrap}.gw-report-axes{display:flex;gap:4px;flex-wrap:wrap;margin-top:6px}.gw-report-axes span{font-size:10px;border-radius:5px;background:#242b3b;padding:3px 5px;color:#d6dff0}.gw-report-cards .lg{font-size:10px}
      @media(max-width:640px){.gw-report-scroll{display:none}.gw-report-cards{display:block}}
      
      .gw-preview-options{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.gw-preview-options select{min-height:36px}
      @media(min-width:650px){.gw-hud-bl{right:auto;width:min(470px,60vw)}}
      .gw-fs .gw-stage{min-height:0}
      /* Match the current game Grimoire (black iron, antique gold, crimson, ivory). */
      .gw-wrap,.gw-fs{font-family:var(--fb,Sarabun,system-ui,sans-serif);color:#f1e4d0}
      .gw-wrap .gw-banner,.gw-wrap .gw-card,.gw-fs .gw-cmd-dock,.gw-fs .gw-pill{background:linear-gradient(180deg,#251b2a,#120d17)!important;border:1px solid #7e6250!important;border-radius:6px!important;box-shadow:inset 0 0 0 2px #160d1b,0 3px 10px #06040890}
      .gw-wrap .gw-tab,.gw-fs .gw-cmd-cat,.gw-fs .gw-cmd-btn,.gw-fs button.btn{background:linear-gradient(180deg,#2a2030,#19111f)!important;border:1px solid #80634b!important;color:#f1dfc0!important;border-radius:5px!important;box-shadow:inset 0 1px #e8c18d25,0 1px 2px #0009;font-family:var(--fh,Sarabun,sans-serif)!important}
      .gw-wrap .gw-tab.on,.gw-fs .gw-cmd-cat.on{background:linear-gradient(180deg,#842b40,#481522)!important;border-color:#f2cb87!important;color:#fff4dc!important;box-shadow:inset 0 -2px #d5a362,inset 0 1px #ffd3a245}
      .gw-fs .gw-topbar{background:linear-gradient(180deg,#281825,#100b14)!important;border-bottom:2px solid #aa8355!important;box-shadow:0 3px 10px #08060b90}
      .gw-fs .gw-timer{border:1.5px solid #c8a66b!important;background:linear-gradient(180deg,#30212b,#160e1a)!important;border-radius:5px!important;color:#ffe4ab!important;font-family:var(--fh,Sarabun,sans-serif);text-shadow:0 1px 2px #000}
      .gw-wrap .gw-hero-pick,.gw-report-row{background:linear-gradient(180deg,#251d2c,#17111f)!important;border-color:#665044!important;border-radius:6px!important}
      .gw-wrap .gw-hero-pick.on{border-color:#e6b774!important;background:linear-gradient(180deg,#49283b,#2b1c2c)!important}
      .gw-fs .gw-feed-item{background:#16101be8;border-left-color:#d7a76d;color:#f5e6cc}
      .gw-fs .gw-pill{padding:6px 8px;font-size:10.5px!important;line-height:1.35;max-width:100%;width:205px}
      .gw-resource{display:grid;grid-template-columns:23px minmax(30px,1fr) 67px;gap:4px;align-items:center;margin:2px 0;font-size:9px;white-space:nowrap;font-variant-numeric:tabular-nums}
      .gw-resource i{display:block;height:6px;background:#07050d;border:1px solid #675242;overflow:hidden;border-radius:2px}
      .gw-resource em{display:block;height:100%;background:var(--res);box-shadow:inset 0 1px #ffffff44}
      .gw-resource b{text-align:right;font-size:9px;color:#f4e5cc}
      .gw-fs .gw-recover-btn{background:linear-gradient(#794f2b,#412818)!important;border-color:#d6b478!important;color:#fff1d4!important;font-size:11px!important;min-height:32px;font-weight:700}
      .gw-fs .gw-cmd-btn:active,.gw-fs button.btn:active{transform:scale(.98)}
      .gw-fs .gw-cmd-btn:disabled,.gw-fs .gw-recover-btn:disabled{opacity:.45}
      .gw-wrap .gw-report-axes span{background:#2b1f2b;color:#e9d7bb;border:1px solid #5b4746;border-radius:4px}
      .gw-fs .gw-topbar small{font-size:10px;color:#ecd7bd}
      .gw-area6{box-sizing:border-box;display:grid;grid-template-columns:minmax(0,1.04fr) minmax(0,1fr);align-items:center;gap:8px;min-width:0;height:21px;min-height:21px;max-height:21px;border-top:1px solid #544156;color:#e4d6c5;font:600 10px/19px var(--fb,Sarabun,sans-serif);padding:0 2px;pointer-events:none}
      .gw-area6 span{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .gw-area6 span:first-child{color:#f2d49d}.gw-area6 span:last-child{text-align:right;color:#c5dbf6}
      .gw-area6.gw-enter span:first-child{color:#fff0b7;animation:gw-region-fade 1.6s ease-out}
      @keyframes gw-region-fade{from{color:#fff4bd;text-shadow:0 0 5px #f0c57788}to{color:#f2d49d;text-shadow:none}}
      .gw-area-current{font-size:10px;margin-top:4px;padding-top:4px;border-top:1px solid #594638;color:#e2c793;text-align:left}
      .gw-area-current summary{cursor:pointer;color:#d5e3fb}
      .gw-area-current small{display:block;color:#f0d9b5;line-height:1.35;padding:3px 0}
      .gw-fs .gw-topbar{gap:3px;padding:4px 7px 3px;flex:none;border-bottom-color:#ad8c61!important}
      .gw-fs .gw-scoreline{gap:6px}.gw-fs .gw-scoreline b{font-size:17px;font-variant-numeric:tabular-nums;line-height:1.1}.gw-fs .gw-scoreline small{font-size:9px}
      .gw-fs .gw-timer{font-size:14px;font-variant-numeric:tabular-nums;padding:3px 9px;line-height:1.2}
      .gw-fs #gw-topbar-actions>div{gap:3px!important;scrollbar-width:none}.gw-fs #gw-topbar-actions>div::-webkit-scrollbar{display:none}
      .gw-fs #gw-topbar-actions button{touch-action:manipulation;min-height:34px;flex:1 0 auto;font-size:11px!important;padding:5px 6px!important}
      .gw-fs .gw-hud-tr{width:min(52%,213px);max-width:52%;gap:3px}
      .gw-fs .gw-hud-tr.gw-hud-folded8{width:auto;max-width:min(62%,240px)}
      .gw-fs .gw-hud-folded8 .gw-mini-hud8{width:auto;max-width:100%;display:flex;align-items:center;gap:4px;padding:3px;min-height:34px}
      .gw-hero-head8{display:flex;align-items:center;justify-content:space-between;gap:4px;min-width:0}
      .gw-hero-head8>span{overflow:hidden;text-overflow:ellipsis;min-width:0}
      .gw-fs .gw-hud-tr .gw-hud-toggle8{padding:3px 5px;min-height:30px;flex:none;white-space:nowrap;font-size:10px!important}
      .gw-fs .gw-mini-hud8 .gw-hud-toggle8{display:flex;align-items:center;gap:4px;min-width:0;flex:1 1 auto}
      .gw-mini-hero8{overflow:hidden;text-overflow:ellipsis;max-width:90px;white-space:nowrap}
      .gw-mini-hp8{font-variant-numeric:tabular-nums;color:#94e8ad;font-size:10px;font-weight:bold}
      .gw-fs .gw-mini-hud8 #gw-aura8{min-width:0;flex:none;padding:2px 4px!important;min-height:30px}
      .gw-fs .gw-mini-hud8 #gw-aura8 img{width:18px!important;height:18px!important}
      .gw-fs .gw-hud-tr .gw-pill{width:100%;max-width:100%;padding:6px;box-sizing:border-box;box-shadow:0 2px 6px #08060b78}
      .gw-fs .gw-resource{grid-template-columns:22px minmax(20px,1fr) 60px;gap:3px;margin:3px 0}.gw-fs .gw-resource i{height:7px}.gw-fs .gw-resource em{border-radius:1px}
      .gw-fs .gw-feed{width:min(40%,176px);max-width:40%;gap:2px}.gw-fs .gw-feed-item{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:3px 5px;font-size:10px;box-shadow:0 1px 3px #08060b55}
      .gw-fs .gw-cmd-dock{padding:6px;max-height:53vh;overflow:auto;touch-action:pan-y;scrollbar-width:thin}
      .gw-fs .gw-cmd-cats{gap:4px;margin-top:5px;scrollbar-width:none}.gw-fs .gw-cmd-cat,.gw-fs .gw-cmd-btn{touch-action:manipulation}
      .gw-cmd-head8{display:flex;justify-content:space-between;align-items:center;gap:5px;position:sticky;top:0;z-index:2;background:#201626;margin-bottom:4px;padding:2px 0;border-radius:4px}
      .gw-fs #gw-cmd-toggle8{min-height:36px;min-width:58px;padding:4px 10px;font-size:12px!important;flex:none;touch-action:manipulation}
      .gw-fs .gw-cmd-dock select{min-height:32px;min-width:0;color:#eadac6;background:#211827;border-color:#715b4b;font-family:inherit}
      .gw-fs .gw-cmd-dock .gw-recover-btn{border-radius:5px;padding:6px 9px;touch-action:manipulation}
      .gw-fs .gw-cmd-dock button:focus-visible,.gw-fs #gw-topbar-actions button:focus-visible{outline:2px solid #ffdc95;outline-offset:1px}
      @media(max-width:450px){.gw-fs .gw-hud-tr{max-width:52%}.gw-fs .gw-pill{width:100%;max-width:100%}.gw-fs .gw-cmd-btn{min-height:36px}}
      
      
    `;
    document.head.appendChild(st);
  }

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
    const key=[u.wp,u.wv,u.wgl,u.wt97,u.r,u.star,u.visualAw8,u.visualAge8,u.cs8||u.cs,visualFingerprint8(u.eqv8||u.weaponVisual),visualFingerprint8(u.arm),visualFingerprint8(u.hlm),visualFingerprint8(u.look)].join('|');
    let rec=ST.heroCache.get(u.id);if(rec&&rec.key===key)return rec;
    const eqp=resolvedVisualGear8(u),held=eqp.w?.wt||null;
    const h={id:Number(u.heroId)||-(Math.abs([...String(u.id)].reduce((n,c)=>((n*31+c.charCodeAt(0))|0),0))||1),
      n:u.n,r:u.r||0,lv:u.lv||1,star:u.star||1,tr:u.tr||'calm',cs:u.cs8||u.cs||'rush',
      wp:held,wv:eqp.w?.wv??0,wgl:eqp.w?.g??-1,look:u.look?{...u.look}:{sk:'#e7c09c',hc:'#2a2230',ec:'#5fb3ff',hs:'short',ot:'tunic'},eqp,sks:[],_pvp97:true,aw:u.visualAw8||0};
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
      life, mx: life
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
      if(ST.mode==='sandbox'&&ST.sim){const sim=ST.sim,side=ST.mySide,unit=f.unitId?sim._combatLookup(f.unitId):null;
        if(unit&&!unit.isNpc&&unit.side!==side&&!sim.fow[side].has(unit.id)&&!(unit.dead&&unit.koSeen?.[side]))continue;
        if(!sim._npcDetect(side,f.x,f.y)||Number.isFinite(f.tx)&&!sim._npcDetect(side,f.tx,f.ty))continue;}
      if(f.fxId){ST.fxSeen=ST.fxSeen||new Set();if(ST.fxSeen.has(f.fxId))continue;ST.fxSeen.add(f.fxId);while(ST.fxSeen.size>1000)ST.fxSeen.delete(ST.fxSeen.values().next().value);}
      if (f.k === 'fct') {
        ST.fcts.push({ x: f.x, y: f.y, txt: f.txt, col: f.col || '#fff', crit: !!f.crit, sk: !!f.sk, kind:f.kind, t: 0, life: f.crit ? 1.1 : 0.85 });
        if (ST.fcts.length > 90) ST.fcts.shift();
      } else if (f.k === 'zfx') {
        pushZfx(f);
      } else if (f.k === 'hit') {
        ST.slashFx.push({ kind: 'slash', x: f.x, y: f.y, dir: f.dir || 1, wt: f.wt || 'sword', ak: f.ak || 'sw', big: !!f.big, t: 0, life: 0.28 });
        if (ST.slashFx.length > 70) ST.slashFx.shift();
        playSfx('hit', f);
      } else if (f.k === 'shot') {
        ST.slashFx.push({kind:'shot',ak:f.ak,x:f.x,y:f.y,tx:f.tx,ty:f.ty,col:f.col||'#ffe6a8',t:0,life:Math.max(.08,Math.min(.9,Math.hypot(f.tx-f.x,f.ty-f.y)/440))});
        playSfx('shot', f);
      } else if (f.k === 'defense7') {
        ST.slashFx.push({kind:'defense',def:f.def,unitId:f.unitId,x:f.x,y:f.y,dir:f.dir,big:!!f.big,sp:f.def==='parry'?defenseSparks8(f):null,t:0,life:f.def==='dodge'?.3:.6});
        if(ST.slashFx.length>70)ST.slashFx.shift();playSfx(f.def,f);
      } else if(f.k==='swing7')playSfx('swing',f);
      else if(f.k==='npcSkill7')playSfx('npcSkill',f);
      else if (f.k === 'ko') {
        ST.slashFx.push({ kind: 'ko', x: f.x, y: f.y, t: 0, life: 0.65 });
      }
    }
    flushSfx8();
  }

  // ---------- 3. Status Refresh & Registration / Strategy / Claim Actions ----------
  function gwNow10(){return Date.now()+(ST.serverOffset10||0);}
  function regOpen10(st){const t=gwNow10(),s=st?.season;return !!(s&&s.phase==='registration'&&(!s.reg_open_at||+new Date(s.reg_open_at)<=t)&&(!s.reg_close_at||t<+new Date(s.reg_close_at)));}
  function thaiTime10(v){if(!v)return '—';try{return new Intl.DateTimeFormat('th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(v))+' น.';}catch(_){return '—'}}
  function scheduleCard10(st){
    const s=st?.season;if(!s?.war_start_at)return '';
    const t=gwNow10(),open=+new Date(s.reg_open_at),close=+new Date(s.reg_close_at),war=+new Date(s.war_start_at),prep=war-1000*Number(st?.config?.rules?.prepDurationSec??300);
    const state=t<open?'ยังไม่เปิดรับสมัคร':t<close&&regOpen10(st)?'เปิดรับสมัครวันนี้':t<prep?'ปิดรับสมัคร · รอวันแข่งขัน':t<war?'ช่วงเตรียมทัพ':t<+new Date(s.war_end_at)?'ช่วงแข่งขัน':'จบรอบการแข่งขัน';
    return `<div class="gw-card" style="border-color:#bba16e;padding:10px"><b style="color:#ffd98a">ทุกจันทร์สมัคร · ทุกเสาร์ 20:00</b><div style="font-size:12px;line-height:1.6">สถานะ: <b>${esc(state)}</b><br>เปิดสมัคร: ${esc(thaiTime10(s.reg_open_at))}<br>ปิดสมัคร: ${esc(thaiTime10(s.reg_close_at))}<br>เตรียมทัพ: ${esc(thaiTime10(prep))}<br>เริ่มวอร์: ${esc(thaiTime10(s.war_start_at))} (เวลาไทย)</div></div>`;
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
    const st = ST.status;
    if (!st || !st.season||!regOpen10(st)) return toast('ลงทะเบียนได้เฉพาะช่วงเปิดรับสมัคร');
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
      if(!data.ok)return toast('รับรางวัลไม่ได้: '+(data.error||'unknown'));
      toast(data.alreadyClaimed?'รางวัลนี้ได้รับแล้ว':'ได้รับรางวัลสงครามกิลด์แล้ว '+fmtN(data.reward.gold)+' ทอง · '+fmtN(data.reward.gem)+' เพชร · '+fmtN(data.reward.gwCoin)+' เหรียญสงคราม');
      await loadStatus();
    }finally{ST.claiming=false;}
  }

  // ---------- 4. Live Match WebSocket + Automatic Exponential Reconnect ----------
  async function joinLiveMatch(matchId) {
    if (!matchId) return toast('ไม่พบรหัสแมตช์');
    ST.mode = 'live'; ST._npcNotice7=null;ST._npcNoticeUntil7=0;ST._npcViews7=new Map(); ST.fxSeen=new Set();ST.cam.life=null; ST.renderUnits=[];ST.lastReport=null; ST.myUid=getNet().uid; ST.liveVisual.clear(); ST.heroCache.clear(); ST.cam.z=1.35; ST.cam.follow=true;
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
  function startSandbox(startLive) {
    if(!isDev())return toast('โหมดทดสอบสำหรับ DEV เท่านั้น');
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
      const mySnap = computeAuthoritativeSnapshot(save, myHero.id, G.GLD?.d || {lv:1}, myUid);
      westRoster.push({ uid: myUid, snapshot: mySnap ? mySnap.snapshot : makeBotSnap(0, 'west'), squad_role: ST.selRole, deploy_sector: ST.selSector, master_name: (save.name || 'ท่าน') });
    } else {
      westRoster.push({ uid: myUid, snapshot: makeBotSnap(0, 'west'), squad_role: ST.selRole, deploy_sector: ST.selSector, master_name: 'ท่าน' });
    }
    for (let i = 1; i < 20; i++) westRoster.push({ uid: 'w_bot_' + i, snapshot: makeBotSnap(i, 'west'), master_name: 'พันธมิตร ' + i });
    for (let i = 0; i < 20; i++) eastRoster.push({ uid: 'e_bot_' + i, snapshot: makeBotSnap(i, 'east'), master_name: 'ศัตรู ' + (i + 1) });

    ST.mode = 'sandbox'; ST._npcNotice7=null;ST._npcNoticeUntil7=0;ST._npcViews7=new Map(); ST.fxSeen=new Set();ST.cam.life=null;ST.renderUnits=[];ST.liveVisual.clear();ST.cmdOpen=!!startLive; ST.cam.z=1.35; ST.cam.follow=true; ST.simAccum=0; ST.lastReport=null;
    ST.connState = 'connected';
    ST.zfx.length = 0; ST.slashFx.length = 0; ST.fcts.length = 0; ST.heroCache.clear();
    ST.sim = new GrandBattlefieldSim({
      matchId: 'sandbox_' + Date.now().toString(36),
      seasonId: 'sandbox',
      mapSeed: Math.floor(Math.random() * 1e8) + 1,
      westName: (ST.status && ST.status.guild && ST.status.guild.guildName) || 'กิลด์ภาคีตะวันตก',
      eastName: 'กองทัพทมิฬตะวันออก',
      westRoster, eastRoster,
      rules: { prepDurationSec: startLive ? 0 : ST.sandboxPrep, battleDurationSec: ST.sandboxBattle, scoreToWin:12000, moveSpeed:42, respawnEnabled:true, respawnSec:15, casualtyPolicy:'KO_NON_PERMADEATH' },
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
      let res;if(ST.mode==='sandbox')res=ST.sim.issueCommand(ST.myUid,ST.mySide,'activate_aura',null);
      else if(ST.mode==='live'&&ST.status?.match)res=(await api('/gw/command','POST',{matchId:ST.status.match.matchId,commandId:'activate_aura'})).data;
      if(res?.ok){if(ST.mode==='live'){me.auraAct8=info.a.t;me.auraLeft8=res.duration;me.auraCd8=res.duration+res.cooldown;}ST.alertMsg='';}
      else if(res)toast(({aura_live_only:'ใช้ได้ตอนเริ่มศึก',aura_cooldown:'ออร่ากำลังคูลดาวน์',aura_not_equipped:'ไม่ได้สวมออร่า',hero_unavailable:'ฮีโร่ยังล้มอยู่'})[res.error]||'ใช้ออร่าไม่ได้');
    }finally{ST.auraPending8=false;updateTopbarDom();}
  }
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
      if(ST.cmdPending8)return;ST.cmdPending8=true;updateCmdDockDom();
      try{const { data }=await api('/gw/command','POST',{matchId:ST.status.match.matchId,commandId:cmdId,target});
        if(!data?.ok){if(data?.error==='command_cooldown')ST.cmdCooldownUntil=Date.now()+(data.retryAfterMs||0);return toast(data?.error==='command_cooldown'?'⏳ รอคูลดาวน์คำสั่ง':'ส่งคำสั่งไม่สำเร็จ: '+(data?.error||'network'));}
        ST.cmdCooldownUntil=Date.now()+8000;ST.lastCmdFeedback=data;showCmdToast(data);
      }catch(e){toast('เชื่อมต่อไม่สำเร็จ ลองอีกครั้ง');}finally{ST.cmdPending8=false;updateCmdDockDom();}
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
    ST.uiHold8=null;ST.uiSelect8=null;ST.cmdPending8=false;bindHUDControls8(root);
    ST.cmdCooldownUntil=0;ST.lastCmdFeedback=null;ST.areaCurrent=null;ST.areaCandidate=null;ST.areaUntil=0;ST.pointers.clear(); ST.minimap=null;ST.drag=null;ST.pinch=null;
    WX5.clear();ST.canvas = document.getElementById('gw-canvas');
    ST.ctx = ST.canvas.getContext('2d');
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
      return ST.sim.units.filter(u=>u.side===ST.mySide||ST.sim.fow[ST.mySide].has(u.id)||(u.dead&&u.koSeen?.[ST.mySide]&&ST.sim.time-u.koAt<=3.5));
    }
    return Array.from(ST.liveUnits.values());
  }
  function getMyHeroUnit() {
    return getVisibleUnits().find(u => u.uid === ST.myUid) || getVisibleUnits().find(u => u.side === ST.mySide);
  }

  function minimapRect4(w,h,map){
    const mw=Math.min(144,w*.30),mh=mw*map.H/map.W;
    const dock=document.getElementById('gw-hud-bl'),dh=dock?.offsetHeight||100;
    return {w:mw,h:mh,x:w-mw-8,y:Math.max(68,h-mh-dh-18)};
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
          const r=ST.sim.setPrepDeploy(ST.myUid, ST.mySide, wpt.x, wpt.y);
          toast(r.ok?'📍 ปรับจุดวางทัพก่อนเริ่มศึกแล้ว':'วางทัพไม่ได้: '+r.error);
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
      el.dataset.region=key;el.classList.remove('gw-enter');void el.offsetWidth;el.classList.add('gw-enter');
    }else if(ST.areaCurrent&&now>=ST.areaUntil&&el.classList.contains('gw-enter')){
      el.children[0].textContent='📍 '+ST.areaCurrent.area.name;el.classList.remove('gw-enter');
    }
    if(ST.areaCurrent?.area?.wx==='clear')el.children[1].textContent=(matchLight7().alpha>.30?'🌙':'☀️')+' '+TOWER_WX.clear.name;
  }
  let uiRefreshTick = 0;
  function loop(now) {
    const realDt=Math.max(0,Math.min(.20,(now-ST.lastT)/1000));
    const dt = Math.min(.05,realDt);
    ST.lastT = now;
    if (dt > 0.001) ST.fpsSmooth = ST.fpsSmooth * 0.9 + (1 / dt) * 0.1;

    if (ST.mode === 'sandbox' && ST.sim && ST.sim.phase !== 'finished') {
      ST.simAccum=Math.min(.25,ST.simAccum+realDt);while(ST.simAccum>=.05){ST.sim.step(.05);consumeVfxList(ST.sim.vfxQueue);ST.simAccum-=.05;}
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
  const ART4={img:{},ready:0,map:null,props:[],chunks:new Map(),ground:null};
  const propR4={banner:[4,4,13,33],brazier:[21,4,12,22],campfire:[37,4,19,21],cart:[60,4,27,20],crate1:[91,4,13,13],crate2:[108,4,11,12],dead_tr1:[146,4,23,34],dead_tr2:[173,4,16,22],gate:[211,4,40,33],lamp:[255,4,11,28],obelisk:[270,4,10,26],rack:[284,4,19,22],shrine:[307,4,16,26],statue:[327,4,20,39],tower_r:[351,4,22,46],tw_flag:[393,4,21,36],tw_palisade:[418,4,56,24],tw_tent:[4,54,40,34],tw_wagon:[48,54,34,30]};
  const forestR4={"pine_a":[299,40,25,31],"pine_b":[791,40,22,34],"pine_c":[73,80,25,30],"pine_d":[153,121,22,27],"oak_a":[160,80,24,35],"oak_b":[902,121,24,35],"oak_c":[351,202,27,35],"oak_d":[75,243,27,35],"oak_e":[735,243,26,35],"oak_f":[595,385,23,35],"oak_red":[202,80,25,34],"oak_red2":[267,202,23,35],"willow":[702,290,34,34],"willow2":[209,564,33,34],"deadwood":[119,121,33,35],"sapling":[923,0,29,39],"sapling2":[184,40,27,39],"sapling3":[599,80,29,40],"bush_a":[903,0,14,8],"bush_b":[1000,0,12,8],"bush_c":[232,40,12,7],"stone_a":[0,0,10,7],"stone_b":[152,0,10,7],"stone_c":[957,40,12,7],"stump":[662,40,14,11],"flowers":[220,161,8,5],"mushrooms":[12,202,8,7],"barrel":[330,345,10,12],"ruined_arch":[644,161,30,31],"watchtower":[631,243,22,46],"fallen_column":[259,243,10,20],"grass":[435,202,8,5]};
  const towerEtch6={"log":"..ooooooo.../.ohdddyyxo../ohgyyyyxxxo./ogyxxxwwwoo./.ooooyyxxwwo/ohdxxohdxxwo/ohxyxohxyxxo/ogyyxogyyxwo/.oooo.ooooo.","leaf":".........ooo./.......ooffo./..oo..offvo../..ofoofhvo.../..ovofhvo..oo/...ovfvvooffo/oo.ovvooffvo./ofvovoffvo.../.ovvffvoo..../..ovvo......./...vo........","mush":"....oooo...../..oohrdroo.../.ohhrrrrrdo../ohrrddrrdrro./orrddrrrrreeo/oeerrreeeeeao/.oobdddbooo../...ohhco...../...oddbo...../..odddbo...../..oooooo.....","nest":"...oo..oo.../..odhoodho../.ohcdodcdo../oxyxxxyxxxyo/oyyyxyyxxyxo/.owxxyxyywo./..oxwywwxo../...oooooo...","urn":"..ooooooo../..ohhhhgo../...oyyxo.../...ohggo.../..ohgyxgo../.ohhgxxwo../ohggyxxxwo./oggggggggo./oygreergyo./oxxggggxwo./.owyyxxwo../..oggggo.../..oooooo...","skull":"...ooooo.../.oodhhddoo./.ohdddcdco./ohddcdcdcco/oddcdcccbao/ocooocooobo/oboooco ooao/.occco abao./..odcdco.../..ocbbbbo../...ooooo...","candle":"....r..../...rh..../..rhhg.../..ghhr.../...oro.../..ohhdo../..ohddo../..ohcdo../..odcco../.oodbcoo./ohggggggo/.ooooooo.","sack":"...ooo.oo.../...oyyoyo.../....oggo..../...ooyyoo.../..ohddyyxo../.ohddygyyxo./.odyyghgyxo./ohdyyggyyxxo/odyyggyyxxwo/oyyyxgyxxxwo/.oyyxxxxwwo./..oooo oooo..","box":"ooooooooooo/ohggggggggo/ogxyxwxxwgo/ogxxgyxwxgo/ogyxwgxxwgo/ogxwxwgyxgo/ogwwxxwgygo/ogggggggggo/ooooooooooo","ingot":"...ooooo.../..ohhhhh o../.oddddddco./occcccccbao/oaaaaaaaabo/.ooooooooo."};
  const towerPal6={"o":"#130f20","a":"#332f41","b":"#57516a","c":"#948399","d":"#c7b29c","g":"#cd8d45","h":"#ffe498","e":"#7e2740","r":"#bd3645","w":"#4d2630","x":"#784232","y":"#ae6b43","v":"#255348","f":"#8fbe62"};
  const towerSprites6=new Map();
  function towerSprite6(id){
    if(towerSprites6.has(id))return towerSprites6.get(id);const key=id.slice(3),rows=towerEtch6[key]?.replace(/ /g,'').split('/');if(!rows)return null;
    const cv=document.createElement('canvas');cv.width=Math.max(...rows.map(r=>r.length));cv.height=rows.length;const c=cv.getContext('2d');
    const pal={...towerPal6,...(key==='leaf'||key==='nest'?{e:'#24604a',r:'#86dc85'}:key==='mush'?{e:'#70213a',r:'#e84952'}:key==='candle'?{e:'#a63b21',r:'#ff993d'}:{})};
    rows.forEach((r,y)=>[...r].forEach((ch,x)=>{if(pal[ch]){c.fillStyle=pal[ch];c.fillRect(x,y,1,1)}}));towerSprites6.set(id,cv);return cv;
  }
  const rand4=(x,y,n=0)=>{let z=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(n+1,1442695041);z=Math.imul(z^(z>>>13),1274126177);return ((z^(z>>>16))>>>0)/4294967296;};
  function dirtTexture6(original){
    // Palette sampled from the existing Tower ground; periodic multiscale pixel texture removes obvious repeated grass squares.
    const W=256,cv=document.createElement('canvas');cv.width=cv.height=W;const c=cv.getContext('2d'),im=c.createImageData(W,W);
    const px=original.getContext('2d').getImageData(0,0,original.width,original.height).data;
    const colors=new Map();for(let i=0;i<px.length;i+=4){if(px[i+3]<128)continue;const r=px[i]>>4,g=px[i+1]>>4,b=px[i+2]>>4;if(r<=g||r<5||g<3)continue;const k=[r,g,b].join(',');colors.set(k,(colors.get(k)||0)+1);}
    const best=[...colors].sort((a,b)=>b[1]-a[1])[0]?.[0]?.split(',').map(v=>+v*16+8)||[107,91,85];
    const periodic=(x,y,n,seed)=>{const fx=x/W*n,fy=y/W*n,i=Math.floor(fx),j=Math.floor(fy),u=fx-i,v=fy-j,l=u*u*(3-2*u),r=v*v*(3-2*v),f=(a,b)=>rand4((a%n+n)%n,(b%n+n)%n,seed);return (f(i,j)*(1-l)+f(i+1,j)*l)*(1-r)+(f(i,j+1)*(1-l)+f(i+1,j+1)*l)*r;};
    const grit=[[145,130,105],[132,117,95],[80,77,64],[105,109,72]];
    for(let y=0;y<W;y++)for(let x=0;x<W;x++){const coarse=periodic(x,y,5,41),mid=periodic(x,y,14,42),fine=periodic(x,y,38,43),micro=rand4(x,y,44),l=Math.round((coarse*.5+mid*.32+fine*.18-.5)*8)*3;let q=[best[0]+l+5,best[1]+l+5,best[2]+l-3];
      if(coarse>.65&&mid>.57&&fine>.48)q=[84+l,91+l,64+l];
      else if(micro>.982)q=grit[(x+y)%grit.length];else if(micro<.032)q=q.map(v=>v-14);
      const k=(y*W+x)*4;im.data[k]=q[0];im.data[k+1]=q[1];im.data[k+2]=q[2];im.data[k+3]=255;}
    c.putImageData(im,0,0);return cv;
  }
  function loadArt4(){
    if(ART4.started||typeof Image==='undefined')return;ART4.started=true;
    for(const [id,src] of Object.entries({ground:'assets/twimg/763999a9e6.webp',terrain:'assets/twimg/730150ecc8.webp',stone:'assets/twimg/3c266366f1.webp',forest:'assets/twimg/e0a07bdec3.webp',props:'assets/mwave/mwave_props.webp'})){
      const im=new Image();ART4.img[id]=im;im.onload=()=>{ART4.ready++;ART4.chunks.clear();if(id==='ground'){const tile=document.createElement('canvas');tile.width=48;tile.height=48;tile.getContext('2d').drawImage(im,1140,660,48,48,0,0,48,48);ART4.ground=tile;}else if(id==='terrain'){for(const [key,x,y,w,h] of [['cobble',440,396,100,70],['dirt',125,490,40,46],['ridge',1210,847,70,78]]){const t=document.createElement('canvas');t.width=w;t.height=h;t.getContext('2d').drawImage(im,x,y,w,h,0,0,w,h);ART4[key]=key==='dirt'?dirtTexture6(t):t;}}else if(id==='stone'){const tile=document.createElement('canvas');tile.width=32;tile.height=32;tile.getContext('2d').drawImage(im,366,76,32,32,0,0,32,32);ART4.stone=tile;}};im.src=src;
    }
  }
  function props4(map){if(ART4.map!==map){ART4.map=map;ART4.chunks.clear();ART4.props=map.props||[];ART4.buckets=new Map();for(const p of ART4.props){const k=(p.x>>8)+','+(p.y>>8),a=ART4.buckets.get(k)||[];a.push(p);ART4.buckets.set(k,a);}}return ART4.props;}
  function visibleProps6(x0,y0,x1,y1){const result=[];for(let y=Math.floor(y0/256);y<=Math.floor(y1/256);y++)for(let x=Math.floor(x0/256);x<=Math.floor(x1/256);x++)for(const p of ART4.buckets?.get(x+','+y)||[])if(p.x>=x0&&p.x<=x1&&p.y>=y0&&p.y<=y1)result.push(p);return result;}
  function noise6(x,y,scale,k){let a=x/scale,b=y/scale,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j;u=u*u*(3-2*u);v=v*v*(3-2*v);const n=(i,j)=>rand4(i,j,k),l=n(i,j)*(1-u)+n(i+1,j)*u,r=n(i,j+1)*(1-u)+n(i+1,j+1)*u;return l*(1-v)+r*v;}
  function riverPath6(c,map,from,to,edge=0){c.beginPath();for(let y=from;y<=to;y+=10){const x=riverCenter6(y)-riverHalf6(y,-1)-edge;y===from?c.moveTo(x,y):c.lineTo(x,y);}for(let y=to;y>=from;y-=10)c.lineTo(riverCenter6(y)+riverHalf6(y,1)+edge,y);c.closePath();}
  function drawCross6(c,b){
    c.save();c.translate(b.cx,b.cy);c.rotate(b.angle);const L=b.half,W=b.width/2,kind=b.kind;
    if(kind==='ford'){
      // Submerged pebbles: a shallower stream crossing, no floating wooden slab.
      c.fillStyle='#526c66a0';c.beginPath();c.ellipse(0,0,L,W,0,0,6.283);c.fill();
      for(let i=0;i<96;i++){const x=(rand4(i,b.cy,54)-.5)*2*L,y=(rand4(i,b.cy,55)-.5)*2*W;if(Math.abs(x)>L-6||Math.abs(y)>W-5)continue;const w=5+rand4(i,b.cy,56)*7;c.fillStyle=['#657d79','#4b6265','#84938a'][i%3];c.fillRect(Math.round(x),Math.round(y),w,3+i%3);c.fillStyle='#a1aaa180';c.fillRect(x,y,w,1);}
      c.restore();return;
    }
    const stone=kind==='stone';const margin=stone?6:5;
    // Flared gravel/stone ramps join the smaller trail to the wider deck, rather than an abrupt plank edge.
    for(const sign of [-1,1]){const x=sign*L,outer=x+sign*32,wide=stone?Math.min(W,75):W,inner=Math.min(wide-4,36);
      c.fillStyle='#4e4136';c.beginPath();c.moveTo(x,-wide-4);c.lineTo(outer,-inner);c.lineTo(outer,inner);c.lineTo(x,wide+4);c.closePath();c.fill();
      c.save();c.beginPath();c.moveTo(x,-wide);c.lineTo(outer,-inner+3);c.lineTo(outer,inner-3);c.lineTo(x,wide);c.closePath();c.clip();c.fillStyle=ART4.dirt?c.createPattern(ART4.dirt,'repeat'):'#776553';c.fillRect(Math.min(x,outer),-wide,Math.abs(x-outer),wide*2);c.restore();
      for(let j=0;j<4;j++){const xx=x+sign*(j*6+4);c.fillStyle='#99877b88';c.fillRect(xx,-wide+j*5,4,4);c.fillRect(xx,wide-j*5-3,4,4);}
    }

    // Abutments and pier shadows sit below the deck, and follow the bridge direction.
    c.fillStyle='#12171b47';c.fillRect(-L+4,-W+7,2*L,2*W+10);c.fillStyle='#10161b30';c.fillRect(-L+7,-W+10,2*L,2*W+16);
    for(const x of [-L+12,L-26]){c.fillStyle='#494547';c.fillRect(x-7,-W-5,22,2*W+10);c.fillStyle='#7e796a';c.fillRect(x-7,-W-5,22,5);c.fillStyle='#292b30';c.fillRect(x-7,W,22,5);}
    c.fillStyle=stone?'#413f40':'#332b25';c.fillRect(-L,-W,2*L,2*W);
    if(stone){c.save();c.beginPath();c.rect(-L+3,-W+4,2*L-6,2*W-8);c.clip();c.fillStyle=ART4.cobble?c.createPattern(ART4.cobble,'repeat'):'#655c58';c.fillRect(-L,-W,2*L,2*W);c.restore();}
    else{
      // Unequal, worn planks with grain, joins, rivets and horizontal support beams.
      for(let x=-L+3,i=0;x<L-3;i++){let w=Math.min(L-3-x,7+Math.round(rand4(i,b.cy,80)*7));c.fillStyle=['#75583f','#80634a','#68503b','#936d4a','#775d46'][Math.floor(rand4(i,b.cy,81)*5)];c.fillRect(x,-W+margin,w-1,2*W-margin*2);
        c.fillStyle='#b1936855';c.fillRect(x+1,-W+margin,1,2*W-margin*2);for(let j=0;j<4;j++){const yy=-W+12+rand4(i,j,82)*(2*W-24);c.fillStyle=j%2?'#c39e6c55':'#4e392f90';c.fillRect(x+2,yy,Math.max(1,w-4),1); }
        for(const yy of [-W+11,W-12]){c.fillStyle='#332b27';c.fillRect(x+w*.46,yy,2,2);c.fillStyle='#b6a18c';c.fillRect(x+w*.46,yy,1,1);}x+=w;
      }
      c.fillStyle='#3d3028';c.fillRect(-L,-W+3,2*L,4);c.fillRect(-L,W-8,2*L,5);
    }
    // Rails and posts; collision uses the same usable width (inset).
    for(const side of [-1,1]){const yy=side*W;c.fillStyle=stone?'#4d4645':'#47362c';c.fillRect(-L+8,yy-4,2*L-16,7);c.fillStyle=stone?'#91837a':'#ad8963';c.fillRect(-L+8,yy-5,2*L-16,3);
      for(let x=-L+14;x<L-6;x+=stone?43:27){c.fillStyle=stone?'#68615a':'#5c4533';c.fillRect(x-3,yy-7,7,13);c.fillStyle=stone?'#a39a86':'#bd966d';c.fillRect(x-3,yy-8,7,3);c.fillStyle='#272523';c.fillRect(x+3,yy-4,2,10);}
    }
    c.restore();
  }
  function groundChunk4(map,gx,gy){
    const key=gx+','+gy;let tile=ART4.chunks.get(key);if(tile){ART4.chunks.delete(key);ART4.chunks.set(key,tile);return tile;}
    tile=document.createElement('canvas');tile.width=tile.height=384;const c=tile.getContext('2d');c.imageSmoothingEnabled=false;
    c.scale(.75,.75);c.translate(-gx,-gy);const rect=(r,col)=>{c.fillStyle=col;c.fillRect(r.x,r.y,r.w,r.h);};
    c.fillStyle='#485043';c.fillRect(gx,gy,512,512);if(ART4.ground){c.fillStyle=c.createPattern(ART4.ground,'repeat');c.fillRect(gx,gy,512,512);}
    // Larger correlated patches, not a flat tiled grid. Same world noise across chunk boundaries.
    for(let y=gy;y<gy+512;y+=7)for(let x=gx;x<gx+512;x+=7){const n=noise6(x,y,185,18)*.64+noise6(x,y,45,67)*.26+rand4(x,y,3)*.1;
      c.fillStyle=n>.61?'#8a875821':n>.51?'#6b795226':n<.36?'#1e3b2d40':n<.45?'#253e3531':'#4c624920';c.fillRect(x,y,7,7);}
    for(let i=0;i<650;i++){const x=gx+Math.floor(rand4(gx,gy,i+210)*512),y=gy+Math.floor(rand4(gy,gx,i+901)*512),v=noise6(x,y,80,7);if(v<.36)continue;c.fillStyle=['#65724b','#71815b','#334d38','#877d53','#495b3f'][i%5];c.globalAlpha=.43;c.fillRect(x,y,2+i%3,1+i%3);if(i%5===0)c.fillRect(x+2,y-3,1,4);}c.globalAlpha=1;
    // Forest soil is a broken, irregular silhouette and follows exactly the stealth forest shape.
    for(const f of map.forests){if(f.x>gx+512||f.y>gy+512||f.x+f.w<gx||f.y+f.h<gy)continue;
      for(let y=Math.max(gy,f.y);y<Math.min(gy+512,f.y+f.h);y+=12)for(let x=Math.max(gx,f.x);x<Math.min(gx+512,f.x+f.w);x+=12){if(!forestContains6(f,x,y))continue;
        const k=noise6(x,y,48,45);c.fillStyle=k>.62?'#314a3270':k>.36?'#203d2c74':'#1c30265c';c.fillRect(x,y,12,12);}}
    // Natural highlands: contour bands and rocky, broken ledges, not floating square platforms.
    for(const h of map.highGrounds){c.save();const x=h.x,y=h.y,w=h.w,z=h.h;c.beginPath();c.moveTo(x+35,y+13);c.bezierCurveTo(x+w*.25,y-13,x+w*.62,y+19,x+w-30,y+6);c.lineTo(x+w,y+z*.27);c.quadraticCurveTo(x+w-32,y+z*.58,x+w-5,y+z-40);c.quadraticCurveTo(x+w*.49,y+z+15,x+29,y+z-7);c.lineTo(x,y+z*.58);c.closePath();c.clip();c.fillStyle=ART4.ridge?c.createPattern(ART4.ridge,'repeat'):'#4d4946';c.fillRect(x,y,w,z);for(let i=0;i<4;i++){c.strokeStyle=i%2?'#2f34367e':'#a19a7145';c.lineWidth=5;const yy=y+z*(.18+i*.22);c.beginPath();c.moveTo(x,yy);c.bezierCurveTo(x+w*.28,yy+25,x+w*.70,yy-24,x+w,yy+4);c.stroke();}c.restore();}
    // Shared rounded road paths; old visual curve and collision paths cannot disagree.
    const path=(p)=>{c.beginPath();c.moveTo(...p[0]);for(let i=1;i<p.length;i++)c.lineTo(...p[i]);};
    for(const [i,line] of map.roads.entries()){const wide=i===0?86:i<3?74:51;path(line);c.strokeStyle='#34402e';c.lineWidth=wide+12;c.lineJoin='round';c.lineCap='round';c.stroke();c.strokeStyle='#6d6351';c.lineWidth=wide+3;c.stroke();c.strokeStyle=ART4.dirt?c.createPattern(ART4.dirt,'repeat'):'#75664e';c.lineWidth=wide-7;c.stroke();
      // Two worn tracks with gravel edge and irregular plants outside the trail.
      c.strokeStyle='#564a4238';c.lineWidth=wide*.44;c.stroke();}
    // Flowing river: bank and shallows follow the same asymmetric meanders as the simulation.
    const from=Math.max(0,Math.floor((gy-20)/10)*10),to=Math.min(map.H,Math.ceil((gy+532)/10)*10);
    riverPath6(c,map,from,to,22);c.fillStyle='#4d5a43';c.fill();riverPath6(c,map,from,to,10);c.fillStyle='#796d56';c.fill();
    riverPath6(c,map,from,to,0);c.fillStyle='#456761';c.fill();riverPath6(c,map,from,to,-11);c.fillStyle='#335563';c.fill();riverPath6(c,map,from,to,-26);c.fillStyle='#254351';c.fill();
    for(let y=from;y<to;y+=5){const cx=riverCenter6(y);for(const d of [-1,1]){const edge=riverHalf6(y,d),n=noise6(y,d*70,48,18);if(n>.42){const x=cx+d*(edge+5+n*13);c.fillStyle=n>.68?'#53674c':'#6d7550';c.beginPath();c.ellipse(x,y,3+n*8,3+n*5,0,0,6.283);c.fill();}if(rand4(y,d,77)>.66){const x=cx+d*(edge+2+rand4(y,d,78)*10);c.fillStyle='#a2997965';c.fillRect(x,y,2+rand4(y,d,79)*5,2+rand4(y,d,80)*3);}}
      if(y%15===0){const x=cx+(rand4(y,17,74)-.5)*riverHalf6(y)*1.5;c.fillStyle='#6b939244';c.fillRect(x,y,2+rand4(y,4,75)*7,2);}}
    for(const b of [...map.fords,...map.bridges])if(b.x<gx+590&&b.x+b.w>gx-75&&b.y<gy+590&&b.y+b.h>gy-75)drawCross6(c,b);
    for(const [side,b] of Object.entries(map.bases)){
      // Trampled camp grounds rather than a single paved rectangular slab. Keep exact deploy boundary indicated.
      c.save();const x=b.cx,y=b.cy,rx=b.w*.49,ry=b.h*.49;
      c.beginPath();for(let j=0;j<48;j++){const a=j/48*6.283,r=.96+.045*Math.sin(a*3)+.035*Math.sin(a*5+1.5),xx=x+Math.cos(a)*rx*r,yy=y+Math.sin(a)*ry*r;j?c.lineTo(xx,yy):c.moveTo(xx,yy);}c.closePath();
      c.fillStyle='#554838';c.fill();c.clip();c.fillStyle=ART4.dirt?c.createPattern(ART4.dirt,'repeat'):'#706151';c.fillRect(b.x,b.y,b.w,b.h);
      // Main paved drill/assembly court, supply tracks and separate worn tent patches.
      const sign=side==='west'?1:-1;
      c.fillStyle='#554d44';c.beginPath();c.ellipse(x+sign*32,y,136,249,0,0,6.283);c.fill();
      c.save();c.beginPath();c.ellipse(x+sign*32,y,128,237,0,0,6.283);c.clip();c.fillStyle=ART4.cobble?c.createPattern(ART4.cobble,'repeat'):'#69615b';c.fillRect(x-150,y-260,330,520);c.restore();
      c.fillStyle='#8c7754';c.globalAlpha=.5;c.beginPath();c.ellipse(x-sign*130,y-300,92,144,0,0,6.283);c.fill();c.beginPath();c.ellipse(x-sign*133,y+300,91,128,0,0,6.283);c.fill();c.globalAlpha=1;
      for(let i=0;i<52;i++){const xx=b.x+rand4(i,b.cx,70)*b.w,yy=b.y+rand4(i,b.cx,71)*b.h;if(Math.hypot((xx-x)/rx,(yy-y)/ry)<.83&&Math.abs(xx-x)>115){c.fillStyle='#3d4939aa';c.fillRect(xx,yy,3+i%5,2+i%3);}}
      c.restore();c.strokeStyle=side==='west'?'#617e8f85':'#96616a85';c.lineWidth=2;c.setLineDash([8,7]);c.strokeRect(b.x+3,b.y+3,b.w-6,b.h-6);c.setLineDash([]);
    }
    // Wall geometry renders in the depth-sorted scene above the ground.

    for(const o of map.objectives){c.beginPath();c.arc(o.x,o.y,o.r*.82,0,Math.PI*2);c.fillStyle='#595350';c.fill();if(ART4.cobble||ART4.stone){c.save();c.clip();c.fillStyle=c.createPattern(ART4.cobble||ART4.stone,'repeat');c.fillRect(o.x-o.r,o.y-o.r,o.r*2,o.r*2);c.fillStyle='rgba(80,69,52,.20)';c.fillRect(o.x-o.r,o.y-o.r,o.r*2,o.r*2);c.restore();}c.strokeStyle='#9e8b6b';c.lineWidth=11;c.stroke();c.beginPath();c.arc(o.x,o.y,o.r*.61,0,Math.PI*2);c.lineWidth=3;c.stroke();for(let i=0;i<16;i++){const a=i*Math.PI/8;c.fillStyle='#999079';c.fillRect(o.x+Math.cos(a)*o.r*.70-3,o.y+Math.sin(a)*o.r*.70-3,6,6);}}
    ART4.chunks.set(key,tile);while(ART4.chunks.size>20)ART4.chunks.delete(ART4.chunks.keys().next().value);
    return tile;
  }
  function drawArt4(c,map,x0,y0,x1,y1){
    loadArt4();props4(map);
    c.imageSmoothingEnabled=false;
    for(let y=Math.max(0,Math.floor(y0/512)*512);y<Math.min(map.H,y1);y+=512)for(let x=Math.max(0,Math.floor(x0/512)*512);x<Math.min(map.W,x1);x+=512)c.drawImage(groundChunk4(map,x,y),x,y,512,512);
  }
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
let oc=null,g=null,lt=0,mask6=null,maskKey6='';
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
  function water5(c,map,now,x0,y0,x1,y1){
    if(x1<2030||x0>2720)return;c.save();const yfrom=Math.max(0,Math.floor(y0/10)*10),yto=Math.min(map.H,Math.ceil(y1/10)*10);
    riverPath6(c,map,yfrom,yto,0);c.clip();
    const crossings=[...map.bridges,...map.fords.filter(f=>f.raised)];
    // World-anchored currents move downstream and turn with the meander, not horizontally across its banks.
    for(let yy=Math.floor((yfrom-65)/21)*21;yy<yto+21;yy+=21){for(let k=0;k<5;k++){const y=yy+(now*.026+rand4(yy,k,6)*21)%42,cx=riverCenter6(y),w=riverHalf6(y),x=cx+(rand4(yy,k,9)-.5)*w*1.82;
      if(crossings.some(b=>crossContains6(b,x,y,-5)))continue;const l=5+rand4(yy,k,22)*10,dx=riverCenter6(y+l)-cx;c.globalAlpha=.23+rand4(yy,k,23)*.28;c.strokeStyle=k%3?'#7fa4a8':'#b1cbc3';c.lineWidth=1.3;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx*.35+1,y+l*.5,x+dx,y+l);c.stroke();}}
    for(let y=yfrom;y<yto;y+=18){const cx=riverCenter6(y);for(const side of [-1,1]){const x=cx+side*(riverHalf6(y,side)-3);if(crossings.some(b=>crossContains6(b,x,y,-4)))continue;c.globalAlpha=.44;c.fillStyle='#a0b9ab';c.fillRect(x,y+(now*.007+y)%10,2,4+rand4(y,side,45)*4);}}
    c.restore();
  }
  function wall5(c,w){
    // Visible top and raised masonry face correspond to the exact blocking footprint.
    c.fillStyle='#25202a';c.fillRect(w.x+4,w.y-8,w.w,w.h+15);
    c.fillStyle='#524d55';c.fillRect(w.x,w.y-17,w.w,w.h+17);
    const y0=w.y-17;if(ART4.stone){c.save();c.beginPath();c.rect(w.x+2,y0+2,w.w-4,w.h+4);c.clip();for(let y=y0;y<w.y+w.h;y+=32)for(let x=w.x;x<w.x+w.w;x+=32)c.drawImage(ART4.stone,x,y,32,32);c.restore();}
    c.fillStyle='#8b8582';c.fillRect(w.x,y0,w.w,3);c.fillStyle='#302a32';c.fillRect(w.x,w.y+w.h-9,w.w,9);c.fillStyle='#6d6163';c.fillRect(w.x,w.y+w.h-10,w.w,2);
    for(let x=w.x+5;x<w.x+w.w-6;x+=21){c.fillStyle='#93857c';c.fillRect(x,y0-2,12,3);} 
  }
  // Expanded source tiles with edge-aware 2x pixel material detail. It is a cached artwork pass,
  // not a per-frame filter or a blurred sprite; original silhouette and foot anchor are retained.
  const materialCache6=new Map();
  function detailedProp6(im,r,id){
    const key=id+'|'+r.join(',');if(materialCache6.has(key))return materialCache6.get(key);
    try{
      const [sx,sy,w,h]=r,cv=document.createElement('canvas');cv.width=w;cv.height=h;const cc=cv.getContext('2d',{willReadFrequently:true});cc.drawImage(im,sx,sy,w,h,0,0,w,h);
      const src=cc.getImageData(0,0,w,h);cleanAtlas7(src.data,w,h,id);const out=document.createElement('canvas');out.width=w*2;out.height=h*2;const ctx=out.getContext('2d'),dst=ctx.createImageData(w*2,h*2);
      const at=(x,y)=>((Math.max(0,Math.min(h-1,y))*w+Math.max(0,Math.min(w-1,x)))*4),eq=(a,b)=>src.data[a+3]===src.data[b+3]&&(!src.data[a+3]||(src.data[a]===src.data[b]&&src.data[a+1]===src.data[b+1]&&src.data[a+2]===src.data[b+2]));
      const tree=/^(oak_|pine_|willow|sapling|deadwood)/.test(id);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const E=at(x,y),B=at(x,y-1),D=at(x-1,y),F=at(x+1,y),H=at(x,y+1);let q=[E,E,E,E];
        if(!eq(B,H)&&!eq(D,F))q=[eq(D,B)?D:E,eq(B,F)?F:E,eq(D,H)?D:E,eq(H,F)?F:E];
        for(let j=0;j<4;j++){const n=q[j],xx=x*2+j%2,yy=y*2+(j>>1),k=(yy*w*2+xx)*4;let R=src.data[n],G=src.data[n+1],Bv=src.data[n+2],alpha=src.data[n+3],d=0;
          if(alpha>245&&src.data[B+3]>245&&src.data[D+3]>245&&src.data[F+3]>245&&src.data[H+3]>245){
            const tone=(R+G+Bv)/3,leaf=tree&&G>R*.91&&R<Bv*1.24,bark=tree&&R>G*1.14;
            if(tone>31&&tone<205){const v=rand4(xx,yy,id.length*19);
              // Tiny clusters of leaves and vertical bark grain, never random outline pixels.
              if(leaf){const vv=rand4(Math.floor(xx/2),Math.floor(yy/2),id.length);d=v>.81&&vv>.42?12:v<.18&&vv<.62?-10:0;}
              else if(bark)d=rand4(xx,Math.floor(yy/4),45)>.82?8:rand4(xx,Math.floor(yy/5),46)<.14?-8:0;
              else d=v>.92?7:v<.07?-7:0;
            }
          }dst.data[k]=Math.max(0,Math.min(255,R+d));dst.data[k+1]=Math.max(0,Math.min(255,G+d));dst.data[k+2]=Math.max(0,Math.min(255,Bv+d));dst.data[k+3]=alpha;
        }
      }ctx.putImageData(dst,0,0);materialCache6.set(key,out);return out;
    }catch(e){materialCache6.set(key,null);return null;}
  }
  // Light emitters authored in atlas-local pixels, never from a percentage of
  // a prop's height. The flames/lantern already exist in the source artwork.
  const propLights7={
    brazier:{x:6,y:5.5,r:13,alpha:.17,kind:'open'},
    campfire:{x:9.5,y:12.5,r:17,alpha:.18,kind:'open'},
    lamp:{x:9,y:9,r:10,alpha:.13,kind:'glass'},
    tw_candle:{x:4,y:2,r:6,alpha:.10,kind:'glass'}
  };
  const litPropCache7=new Map(),propContactCache7=new Map();
  function cleanAtlas7(d,w,h,id){
    const remove=(x,y)=>{const i=(y*w+x)*4;d[i]=d[i+1]=d[i+2]=d[i+3]=0;};
    if(id==='tw_tent')for(let y=0;y<4;y++)remove(39,y);
    if(id==='tw_flag')for(let y=0;y<h;y++)for(let x=19;x<w;x++)remove(x,y);
    if(id==='tw_wagon'){for(let y=0;y<h;y++){for(let x=0;x<3;x++)remove(x,y);for(let x=31;x<w;x++)remove(x,y);}for(let x=0;x<w;x++)for(let y=26;y<h;y++)remove(x,y);}
    if(id==='tw_palisade'){remove(55,11);remove(52,20);}
  }
  function litProp7(im,r,id,phase){
    const k=id+'|'+r.join(',')+'|'+phase;
    if(litPropCache7.has(k))return litPropCache7.get(k);
    try{
      const cv=document.createElement('canvas');cv.width=r[2];cv.height=r[3];
      const c=cv.getContext('2d',{willReadFrequently:true});c.drawImage(im,...r,0,0,r[2],r[3]);
      const d=c.getImageData(0,0,cv.width,cv.height),gain=[.94,1,1.07,1.11][phase];
      for(let y=0;y<cv.height;y++)for(let x=0;x<cv.width;x++){
        const i=(y*cv.width+x)*4,R=d.data[i],G=d.data[i+1],B=d.data[i+2];
        // Exact palette/position masks on original atlas; no additional flame or alpha change.
        const fire=d.data[i+3]===255&&((id==='brazier'&&y<9&&R>=169&&((R>G*1.1&&R>B*1.15)||(R===255&&G===245&&B===228)))||(id==='campfire'&&y<18&&R>=169&&((R>G*1.1&&R>B*1.15)||(R===255&&G===245&&B===228)))||(id==='lamp'&&x>=8&&y>=7&&y<=10&&R>=193&&G>=133&&B<=134));
        if(fire){d.data[i]=Math.min(255,Math.round(R*gain));d.data[i+1]=Math.min(255,Math.round(G*gain));d.data[i+2]=Math.min(255,Math.round(B*gain));}
      }
      c.putImageData(d,0,0);litPropCache7.set(k,cv);return cv;
    }catch(e){litPropCache7.set(k,null);return null;}
  }
  function propContact7(im,r,id){
    const k=id+'|'+r.join(',');if(propContactCache7.has(k))return propContactCache7.get(k);
    try{const c=document.createElement('canvas');c.width=r[2];c.height=r[3];const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,...r,0,0,r[2],r[3]);const d=ctx.getImageData(0,0,...[r[2],r[3]]).data,w=r[2],h=r[3];cleanAtlas7(d,w,h,id);let last=h-1,x1=w,x2=-1;
      for(;last>=0;last--){let found=false;for(let x=0;x<w;x++)if(d[(last*w+x)*4+3]>127){found=true;break;}if(found)break;}
      for(let y=Math.max(0,last-2);y<=last;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>127){x1=Math.min(x1,x);x2=Math.max(x2,x);}
      const info=x2>=x1?{x:(x1+x2+1)/2,y:last+.5,w:x2-x1+1}:{x:w/2,y:h,w:w*.45};propContactCache7.set(k,info);return info;
    }catch(e){return {x:r[2]/2,y:r[3],w:r[2]*.45};}
  }
  function lightProp7(c,id,left,top,sc,now,seed){
    const a=propLights7[id];if(!a)return;
    const x=left+a.x*sc,y=top+a.y*sc,r=a.r*sc;
    const pulse=.87+.10*Math.sin(now/143+seed)+.03*Math.sin(now/51+seed*2),g=c.createRadialGradient(x,y,0,x,y,r);
    // Soft light BEHIND the prop: no painted ellipse or artificial flame on an unrelated surface.
    g.addColorStop(0,'rgba(247,172,77,'+(a.alpha*pulse)+')');g.addColorStop(.50,'rgba(241,134,52,'+(a.alpha*pulse*.35)+')');g.addColorStop(1,'rgba(241,134,52,0)');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  function propDraw5(c,p,now,own){
    if(p.id==='reeds'){c.save();c.translate(p.x,p.y);c.scale(p.sc,p.sc);for(let i=0;i<11;i++){const x=(rand4(p.x,i,1)-.5)*17,h=4+rand4(p.y,i,2)*9,bend=(rand4(i,p.x,3)-.5)*5;c.strokeStyle=['#3c5b43','#687c54','#8c9665'][i%3];c.lineWidth=.7;c.beginPath();c.moveTo(x,1);c.quadraticCurveTo(x-1,-h*.55,x+bend,-h);c.stroke();if(i%3===0){c.fillStyle='#84724c';c.fillRect(x+bend-1,-h,1.8,2.4);}else if(h>9){c.strokeStyle='#596e46';c.beginPath();c.moveTo(x,-h*.42);c.lineTo(x+bend+3,-h*.64);c.stroke();}}c.restore();return;}
    const tower=p.src==='tower',im=tower?towerSprite6(p.id):ART4.img[p.src],r=tower?(im?[0,0,im.width,im.height]:null):(p.src==='props'?propR4:forestR4)[p.id];
    if(!im||(!tower&&(!im.complete||!im.naturalWidth))||!r)return;
    const w=r[2]*p.sc,h=r[3]*p.sc,tree=/^(oak_|pine_|willow|sapling|deadwood)/.test(p.id),
      flip=!!(p.flip&&p.src==='forest'),left=Math.round(p.x-w/2),top=Math.round(p.y-h),
      fades=tree&&own&&!own.dead&&own.y<p.y&&own.y>p.y-h+12&&Math.abs(own.x-p.x)<w*.49;
    c.save();
    // Anchor contact shadows at the opaque foot pixels. Ground cover never receives a giant solid ellipse.
    if(!/^(grass|flowers|mushrooms|tw_leaf|tw_mush|tw_nest)$/.test(p.id)){
      const contact=propContact7(im,r,p.id),cx=left+(flip?r[2]-contact.x:contact.x)*p.sc,cy=top+contact.y*p.sc,rx=Math.max(1,contact.w*p.sc*.60),ry=Math.max(1,Math.min(rx*.30,h*.07));
      c.fillStyle='rgba(10,15,13,.23)';c.beginPath();c.ellipse(cx,cy+1,rx,ry,0,0,6.283);c.fill();
    }
    if(propLights7[p.id])lightProp7(c,p.id,left,top,p.sc,now,(p.x+p.y)%29);
    // The cached flame varies only existing luminous pixels. No second silhouette, smoke
    // over the lantern, fake tree roots, or rectangular gloss on hanging fabric.
    const phase=Math.floor((Math.sin(now/108+p.x*.013)+1)*1.99),
      tile=propLights7[p.id]&&!tower?litProp7(im,r,p.id,phase):tower?im:detailedProp6(im,r,p.id);
    if(fades)c.globalAlpha=.43;
    const draw=(x,y)=>tile?c.drawImage(tile,x,y,w,h):c.drawImage(im,...r,x,y,w,h);
    if(flip){c.translate(left+w,top);c.scale(-1,1);draw(0,0);}else draw(left,top);
    c.restore();
  }
  // r7 uses the real Tower monster rig (DG._md), never a hero stand-in.
  function npcVisual7(now,dt){
    const src=ST.mode==='sandbox'&&ST.sim?ST.sim._npcWire(ST.mySide):(ST.liveMeta?.npcs||[]);
    ST._npcViews7??=new Map();const seen=new Set(),out=[];
    for(const n of src){
      seen.add(n.id);let v=ST._npcViews7.get(n.id);
      if(!v||n.dead||Math.hypot(v.x-n.x,v.y-n.y)>100){v={x:n.x,y:n.y,dir:n.dir===1?0:Math.PI};ST._npcViews7.set(n.id,v);}
      else{const a=1-Math.exp(-Math.max(.001,dt||.016)*18),ox=v.x,oy=v.y;v.x+=(n.x-v.x)*a;v.y+=(n.y-v.y)*a;const dx=v.x-ox,dy=v.y-oy,d=Math.hypot(dx,dy);if(d>.025){v.dir=Math.atan2(dy,dx);const r=dy/d;v.view=r>.92?2:r>.38?1:r<-.92?4:r<-.38?3:0;}}
      out.push({...n,x:v.x,y:v.y,angle:n.mv?v.dir:(n.dir===1?0:Math.PI),view:v.view||0});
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
    const m={k:n.k,n:n.n,sh:G.BXS_ON&&G.PXE?.SPEC?.['bx_'+n.k]?'bx_'+n.k:sp[1],col:sp[2],x:n.x,y:n.y,mx:n.mx,hp:n.hp,dead:n.dead?1:0,f:n.dead?n.age:now/1000,dir:n.dir||1,hit:n.hit||0,mv:n.mv?1:0,lunge:n.lunge||0,big:!!sx?.big,ox:0,oy:0,sw:0,_mw:true,_rt:now/1000,_bmv:n.mv?now:0,_mv:n.mv?now:0,_v:n.view||0,_bdir:n.angle??(n.dir===1?0:Math.PI),bcast:n.cast?Math.max(.001,.35*n.cast.left/n.cast.total):null,alreadyBoss:!!n.boss,bjz:n.bjz||0,bsk:n.boss&&G.BSKD?((n.floor%10===0)?2:1):0,bs:{en:n.hp<n.mx*.25},dk:'cut'};
    // Tower BSKD.post draws a second name/HP bar. Keep native pre/body aura and animation,
    // but suppress only that HUD pass within the synchronous GW draw.
    const bs=G.BSKD,post=m.bsk&&bs?.post;
    if(post)bs.post=()=>{};
    c.save();try{G.DG._md(c,m,now)}catch(err){if(!ST._npcRenderErr7){ST._npcRenderErr7=true;console.warn('[GW] Tower NPC renderer',err);}}finally{if(post)bs.post=post;c.restore();}
    n.height7=G.DG.visualHeight?.(m)||(n.boss?50:28);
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
    const units=getVisibleUnits(),keys=new Set(units.map(u=>u.id));for(const id of ST.liveVisual.keys())if(!keys.has(id))ST.liveVisual.delete(id);
    return units.map(u=>{
      let v=ST.liveVisual.get(u.id),life=u.life||0;
      if(!v||v.life!==life||Math.hypot(v.x-u.x,v.y-u.y)>350){v={x:u.x,y:u.y,life,lastX:u.x,lastY:u.y};ST.liveVisual.set(u.id,v);}
      const f=1-Math.exp(-Math.max(.001,dt)*13);v.x+=(u.x-v.x)*f;v.y+=(u.y-v.y)*f;
      if(Math.hypot(u.x-v.x,u.y-v.y)<.18){v.x=u.x;v.y=u.y;}
      const motion=Math.hypot(v.x-v.lastX,v.y-v.lastY);v.lastX=v.x;v.lastY=v.y;return {...u,x:v.x,y:v.y,mv:!u.dead&&(!!u.mv||motion>.20)};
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
    const text=String(txt||'').slice(0,110);if(!text)return;c.save();c.font='600 '+fs+'px Sarabun,sans-serif';
    const lines=[];let cur='';let parts;try{parts=Array.from(new Intl.Segmenter('th',{granularity:'word'}).segment(text),s=>s.segment);}catch(e){parts=Array.from(text);}
    for(const p of parts){if(cur&&c.measureText(cur+p).width>fs*13){lines.push(cur);cur=p;}else cur+=p;}if(cur)lines.push(cur);if(lines.length>3){lines.length=3;lines[2]+='…';}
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
    for(const item of scene){
      const p=item.p,a=p&&propLights7[p.id];if(!a)continue;
      const r=p.src==='tower'?(p.id==='tw_candle'?[0,0,9,12]:null):propR4[p.id];
      if(!r)continue;
      const x=p.x+(a.x-r[2]/2)*p.sc,y=p.y+(a.y-r[3])*p.sc,
        rad=CORE.lightRadius7?.(p)??Math.max(24,Math.min(115,a.r*p.sc*2.9)),pulse=1+.018*Math.sin(now/140+(p.x+p.y)*.013);
      add(x,y,rad,a.kind==='open'?1:.91,'amber',pulse);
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
      c.fillStyle = o.owner === 'west' ? 'rgba(64,148,255,.22)' : o.owner === 'east' ? 'rgba(255,72,96,.22)' : 'rgba(255,215,100,.14)';
      c.fill();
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
    const visUnits=(ST.renderUnits?.length?ST.renderUnits:getVisibleUnits()),ownVisual=visUnits.find(u=>u.uid===ST.myUid);
    const mw = G.DG && typeof G.DG._mw === 'function' ? G.DG._mw() : null;
    const scene=[];const npcs7=npcVisual7(now,dt);
    for(const n of npcs7){if(n.x<vx0-200||n.x>vx1+200||n.y<vy0-200||n.y>vy1+200)continue;npcShape7(c,n.cast,false);npcShape7(c,n.skillFx,true);scene.push({y:n.y,npc:n});}
    for(const u of visUnits){if(u.x<vx0||u.x>vx1||u.y<vy0||u.y>vy1||u.retreated)continue;scene.push({y:u.y,u});}
    for(const p of visibleProps6(vx0-200,vy0-160,vx1+200,vy1+210))scene.push({y:p.y,p});
    for(const w of map.walls)if(w.x+w.w>=vx0&&w.x<=vx1&&w.y+w.h>=vy0&&w.y-25<=vy1)scene.push({y:w.y+w.h,w});
    scene.sort((a,b)=>a.y-b.y);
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
      const step=(u.mv&&!u.dead&&!pose)?now/120+(Number(u.heroId)||Number(String(u.id).split('_').pop())||0)*.87:null;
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
    const speakers=visUnits.filter(u=>!u.dead&&!u.retreated&&u.x>=vx0&&u.x<=vx1&&u.y>=vy0&&u.y<=vy1&&(ST.mode==='sandbox'?u.speech&&ST.sim.time<u.speechUntil:u.spch)).sort((a,b)=>(b.uid===ST.myUid?1:0)-(a.uid===ST.myUid?1:0)||Math.hypot(a.x-ST.cam.x,a.y-ST.cam.y)-Math.hypot(b.x-ST.cam.x,b.y-ST.cam.y)).slice(0,3);
    for(const u of speakers)bubble5(c,u.x,u.y-68-10*Math.ceil(activeStatuses7(u).length/6),ST.mode==='sandbox'?u.speech:u.spch,10,u.side===ST.mySide);
    // 5. Projectiles & Real Tower/Arena VFX (SKX.drawZ + Weapon-specific combat + FCT)
    for (let i = ST.slashFx.length - 1; i >= 0; i--) {
      const f = ST.slashFx[i]; f.t += dt;
      if (f.t >= f.life) { ST.slashFx.splice(i, 1); continue; }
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
      const f = ST.zfx[i]; f.Z.t += dt; f.life -= dt;
      if (f.life <= 0) { ST.zfx.splice(i, 1); continue; }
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
      const f = ST.fcts[i]; f.t += dt;
      if (f.t >= f.life) { ST.fcts.splice(i, 1); continue; }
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

    drawWeather5(c,map,now,vx0,vy0,vx1,vy1);
    c.restore();

    // The world layer is dimmed once; HTML HUD and tactical minimap stay clear.
    worldLights7(c,W,H,z,scene,visUnits,now);
    // R7-post-light nameplates: status symbols remain readable without making the world brighter.
    c.save();c.translate(W/2,H/2);c.scale(z,z);c.translate(-ST.cam.x,-ST.cam.y);
    for(const n of npcs7)if(n.x>=vx0-100&&n.x<=vx1+100&&n.y>=vy0-100&&n.y<=vy1+100)npcLabel7(c,n,z);
    for(const u of visUnits)if(!u.dead&&!u.retreated&&u.x>=vx0&&u.x<=vx1&&u.y>=vy0&&u.y<=vy1)nameplate7(c,u,z);
    c.restore();
    // 7. Screen-Space Tactical Minimap (Bottom-Right)
    const {w:mmW,h:mmH,x:mmX,y:mmY}=ST.minimap=minimapRect4(W,H,map);
    c.save();
    c.fillStyle='#100b16';c.fillRect(mmX-2,mmY-2,mmW+4,mmH+4);c.fillStyle='#211c25';c.fillRect(mmX,mmY,mmW,mmH);
    c.strokeStyle='#aa895e';c.lineWidth=1;c.strokeRect(mmX-1,mmY-1,mmW+2,mmH+2);
    const sx = mmW / map.W, sy = mmH / map.H;
    c.save();c.translate(mmX,mmY);c.scale(sx,sy);for(const f of map.forests){c.fillStyle='#284235';c.beginPath();c.ellipse(f.x+f.w/2,f.y+f.h/2,f.w*.42,f.h*.4,0,0,6.283);c.fill();}riverPath6(c,map,0,map.H,0);c.fillStyle='#436a7d';c.fill();c.strokeStyle='#826d54';c.lineWidth=35;for(const b of [...map.bridges,...map.fords]){c.beginPath();c.moveTo(...b.a);c.lineTo(...b.b);c.stroke();}c.restore();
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
    const connBadge = ST.mode === 'sandbox' ? '🧪 Sandbox' : ST.connState === 'connected' ? '🟢 สด' : '🟡 Reconnecting...';

    if(!document.getElementById('gw-topbar-score')){
      tb.innerHTML='<div id="gw-topbar-score"></div><div id="gw-topbar-actions"></div><div id="gw-area6" class="gw-area6" role="status"><span>📍 รอตำแหน่งฮีโร่</span><span>—</span></div>';
    }
    const scoreDock=document.getElementById('gw-topbar-score'),actionDock=document.getElementById('gw-topbar-actions');
    const day=matchLight7();
    const scoreHTML=`<div class="gw-scoreline"><div style="color:#8dc7ff"><small>ฝ่ายตะวันตก</small><br><b>${Math.round(score.west)}</b></div><div class="gw-timer">${phase==='prep'?'⏳ เตรียมทัพ':'⚔ ศึกสด'} ${mm}:${ss}<br><small style="font-size:9px">${connBadge} · ${day.icon} ${day.name}</small></div><div style="color:#ff94a5"><small>ฝ่ายตะวันออก</small><br><b>${Math.round(score.east)}</b></div></div>${phase==='prep'?'<div class="gw-prepnote">แตะภายในฐานฝ่ายคุณเพื่อเลือกจุดเกิด · เตรียมแผนก่อนเริ่มศึก</div>':''}`;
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
    if(actionDock.__gwHtml!==actionHTML&&!hudBusy8(actionDock)){actionDock.innerHTML=actionHTML;actionDock.__gwHtml=actionHTML;}

    const myU = getMyHeroUnit();
    const inspected60=ST.inspectedHero60?getVisibleUnits().find(u=>u.id===ST.inspectedHero60&&!u.dead&&!u.isNpc):null;const otherDetails60=tr?.querySelector?.(".gw-inspect60 details");if(otherDetails60)ST.inspectOpen60=otherDetails60.open;
    const myWx = myU ? (TOWER_WX[myU.wx] || TOWER_WX.clear) : TOWER_WX.clear;
    const insp = ST.inspectedZone ? (TOWER_WX[ST.inspectedZone.wx] || TOWER_WX.clear) : null;
    const bag=myU?bagCount7(myU):{},statDetails=tr?.querySelector?.('.gw-status7 details'),areaDetails=tr?.querySelector?.('.gw-area-current details'),area=ST.areaCurrent?.area;
    if(statDetails)ST.hudStatOpen8=statDetails.open;if(areaDetails)ST.hudAreaOpen8=areaDetails.open;
    const statOpen=!!ST.hudStatOpen8,detailOpen=!!ST.hudAreaOpen8;
    if (tr) {
      const oldScroll=tr.querySelector('.gw-status-detail8')?.scrollTop||0,folded=!!ST.hudFold8;
      if(!hudBusy8(tr))tr.classList.toggle('gw-hud-folded8',folded);
      const toggle=(txt,extra='')=>`<button type="button" class="btn s gw-hud-toggle8" onclick="window.GWAR.toggleHud()" aria-expanded="${!folded}" ${extra}>${txt}</button>`;
      const hp=myU?Math.round(Math.max(0,Math.min(100,myU.hp/Math.max(1,myU.mx)*100))):0;
      const hud=folded?`<div class="gw-pill gw-mini-hud8">${toggle(myU?`<b class="gw-mini-hero8">${esc(myU.n)}</b> <span class="gw-mini-hp8">HP ${hp}%</span> ▾`:'ฮีโร่ ▾','aria-label="เปิดแผงฮีโร่"')}${myU?auraButton8(myU,phase,true):''}</div>`:`
        ${myU?`<div class="gw-pill"><div class="gw-hero-head8"><span><b style="color:#ffe0a0">${esc(myU.n)}</b> · ขวัญ ${Math.round(myU.morale)}%</span>${toggle('พับ ▴','aria-label="พับแผงฮีโร่"')}</div>
          ${resource5('HP',myU.hp,myU.mx,'#54bc79')}${resource5('MP',ST.mode==='sandbox'?myU.mp:myU.mana,myU.maxMp60||100,'#68a6e8')}${resource5('STA',ST.mode==='sandbox'?myU.st:myU.sta,myU.maxSta60||100,'#d9b44d')}
          ${auraButton8(myU,phase)}
          <div class="gw-bag7" style="display:flex;gap:7px;font-size:10px;margin:3px 0;color:#e6d6b3"><span style="color:#9ee5ac">HP ×${bag.hp||0}</span><span style="color:#a7cfff">MP ×${bag.mp||0}</span><span>เสบียง ×${bag.food||0}</span></div>
          <div class="gw-status7"><details ${statOpen?'open':''}><summary style="font-size:10px;color:#d6c4e2">สถานะ ${activeStatuses7(myU).length}${myU.nightInfo7?' · เวลา':''} · อุปกรณ์</summary><div class="gw-status-detail8" style="font-size:10px;max-height:86px;overflow:auto;color:#d7d0e3">${activeStatuses7(myU).map(([k,f,t])=>esc(statusLabels7[k]||k)+(t?' '+t+' วิ':'')).join(' · ')||'ไม่มีสถานะ'}${myU.nightInfo7?'<br>'+esc(myU.nightInfo7):''}<br><b style="color:#ffe0a0">อุปกรณ์</b> ${esc(equipmentText8(myU)||'ไม่ได้สวมใส่')}</div></details></div>${inspected60&&inspected60.id!==myU.id?`<div class="gw-status7 gw-inspect60"><details ${ST.inspectOpen60?'open':''}><summary>อุปกรณ์ฮีโร่ที่เลือก · ${esc(inspected60.n)}</summary><div class="gw-status-detail8" style="max-height:86px;overflow:auto;font-size:10px">${esc(equipmentText8(inspected60)||'ไม่ได้สวมใส่')}</div></details></div>`:''}
          <b style="color:#ffe3a2">K/D/A ${myU.stats?.kills??myU.k??0}/${myU.stats?.deaths??myU.de??0}/${myU.stats?.assists??myU.ass??0}</b> · ${myU.wx==='clear'&&day.alpha>.30?'🌙':myWx.ic} ${myWx.name}<br>${myU.dead?'เกิดใหม่ใน '+(ST.mode==='sandbox'?Math.max(0,Math.ceil(myU.respawnAt-(ST.sim?.time||0))):myU.resp||0)+' วิ':myU.rec||myU.recovering?'กำลังฟื้นฟูที่ฐาน':phase==='prep'?'รอเริ่มศึก':esc(BATTLE_INTENT_TH[myU.intent]||'พร้อมรบ')}${area?`<div class="gw-area-current"><details ${detailOpen?'open':''}><summary>${esc(area.name)} · ผลอากาศ</summary><small>${esc(area.terrain)}</small><small>${esc(weatherEffects6(area.wx).join(' · '))}</small></details></div>`:''}</div>`:''}
        ${insp ? `<div class="gw-pill" style="max-width:235px;border-color:#ffd166"><b>${insp.ic} ${esc(ST.inspectedZone.name)}</b><br><span style="font-size:10px;color:#cfe0ff">${esc(weatherEffects6(ST.inspectedZone.wx).join(' · '))}</span></div>` : ''}
        ${ST.showPerf ? `<div class="gw-pill" style="border-color:#5ad07a">FPS: ${Math.round(ST.fpsSmooth)} · Units: ${getVisibleUnits().length}/40 · VFX: ${ST.zfx.length + ST.slashFx.length} · Rig: ${esc(G.V2H_LAST||'—')}</div>` : ''}
      `;
      if(tr.__hudHtml8!==hud&&!hudBusy8(tr)){tr.innerHTML=hud;tr.__hudHtml8=hud;const d=tr.querySelector('.gw-status-detail8');if(d)d.scrollTop=oldScroll;}
    }
    if (al) {
      if (performance.now() < ST.alertUntil && ST.alertMsg) { al.style.display = 'block'; al.textContent = ST.alertMsg; }
      else al.style.display = 'none';
    }
    if (fd && ST.mode === 'sandbox' && ST.sim) {
      const evs = ST.sim.events.filter(e=>['ko','capture','command','milestone','respawn'].includes(e.type)).slice(-3);
      fd.innerHTML = evs.map(e => `<div class="gw-feed-item">${esc(e.text || (e.type === 'ko' ? `💀 ${e.killer} โค่น ${e.victim}` : e.type === 'capture' ? `🚩 ยึด ${e.name}` : e.type === 'command' ? `📣 ${e.hero}: ${e.speech}` : e.type==='respawn'?`✦ ${e.hero} กลับเข้าสนาม`:''))}</div>`).join('');
    }
    if(fd){const old=fd.querySelector('[data-gw-boss-notice]');if(old)old.remove();
       if(ST._npcNoticeUntil7>performance.now()&&ST._npcNoticeText7){const line=document.createElement('div');line.className='gw-feed-item';line.dataset.gwBossNotice='1';line.title=ST._npcNoticeText7;line.textContent=ST._npcNoticeText7;fd.prepend(line);}}
   }

  function updateCmdDockDom(force=true) {
    const bl = document.getElementById('gw-hud-bl');
    if (!bl) return;
    const cdSec = Math.max(0, Math.ceil((ST.cmdCooldownUntil - Date.now()) / 1000));
    const phase=ST.mode==='sandbox'?ST.sim?.phase:ST.liveMeta?.phase;if(!force&&hudBusy8(bl))return;
    const me=getMyHeroUnit(),disabled=cdSec>0||ST.cmdPending8||!me||me.dead||me.retreated||phase==='finished';
    if(!document.getElementById('gw-cmd-toggle8'))bl.innerHTML=`<div class="gw-cmd-dock"><div class="gw-cmd-head8"><b id="gw-cmd-title8" style="font-size:11.5px;color:#ffd166"></b><button id="gw-cmd-toggle8" type="button" class="btn s" aria-controls="gw-cmd-body8" onclick="window.GWAR.toggleCmdOpen()">เปิด</button></div><div id="gw-cmd-body8"></div></div>`;
    const title=document.getElementById('gw-cmd-title8'),toggle=document.getElementById('gw-cmd-toggle8'),body=document.getElementById('gw-cmd-body8');
    if(!title||!toggle||!body)return;const heading=`📣 คำสั่งมาสเตอร์ (${COMMANDS.length}) ${cdSec>0?'· ⏳ '+cdSec+'วิ':ST.cmdPending8?'· กำลังส่ง':me?.dead?'· รอเกิด':'· พร้อมสั่ง'}`;
    if(title.textContent!==heading)title.textContent=heading;
    const label=ST.cmdOpen?'ซ่อน':'เปิด';if(toggle.textContent!==label)toggle.textContent=label;toggle.setAttribute('aria-expanded',String(ST.cmdOpen));
    const cats = Object.keys(CAT_LABEL);
    const cmds = COMMANDS.filter(c => c.cat === ST.cmdCat);
    const fb = ST.lastCmdFeedback;
    const html = `
        <button type="button" class="gw-recover-btn" ${disabled||phase==='prep'?'disabled':''} onclick="window.GWAR.cmd('recover_base')">⛺ กลับฐานฟื้นฟู HP / MP / STA</button>
        ${fb ? `<div style="font-size:10.5px;color:#ffe6a0;margin-bottom:4px;${ST.cmdOpen?'':'white-space:nowrap;overflow:hidden;text-overflow:ellipsis'}" title="${esc(fb.speech||'')}">ล่าสุด: <b>${esc(CMD_MAP[fb.cmdId]?.n || fb.cmdId)}</b> → "${esc(fb.speech)}" (${esc(fb.reason)})</div>` : ''}
        ${ST.cmdOpen ? `
          <div class="gw-cmd-cats">${cats.map(k => `<button type="button" class="gw-cmd-cat ${ST.cmdCat === k ? 'on' : ''}" onclick="window.GWAR.setCmdCat('${k}')">${CAT_LABEL[k]}</button>`).join('')}</div>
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
          <div class="gw-cmd-grid">${cmds.map(c => `<button type="button" class="gw-cmd-btn" ${disabled?'disabled':''} title="${esc(c.d)}" onclick="window.GWAR.cmd('${c.id}')">${c.ic} ${esc(c.n)}</button>`).join('')}</div>
        ` : ''}
    `;
    if(body.__gwHtml!==html&&(force||!hudBusy8(bl))){
      const prev=body.querySelector('.gw-cmd-cats')?.scrollLeft||0,scroll=bl.querySelector('.gw-cmd-dock')?.scrollTop||0;
      body.innerHTML=html;body.__gwHtml=html;
      const next=body.querySelector('.gw-cmd-cats');if(next)next.scrollLeft=prev;
      const dock=bl.querySelector('.gw-cmd-dock');if(dock)dock.scrollTop=scroll;
    }
  }

  // ---------- 8. Main Tab UI (Registration, Strategy, Waiting Room, Report & Claim, DEV Panel) ----------
  function renderView() {
    injectStyles();
    if (!ST.initFetched && !ST.loading) { ST.initFetched = true; setTimeout(loadStatus, 0); }
    const st = ST.status;
    const dev = isDev();
    const canReg=regOpen10(st)&&!!st?.guild;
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
          ${!canReg?`<p class="lg" style="color:#ffd7a2">${!st?.guild?'ต้องเป็นสมาชิกกิลด์ก่อนลงทะเบียน':'ยังไม่อยู่ในช่วงสมัคร หรือทัพถูกล็อกแล้ว'} · สมัครได้เฉพาะวันจันทร์</p>`:''}
          ${myReg ? `<div style="margin:6px 0;padding:8px;border-radius:8px;background:rgba(46,160,96,.18);border:1px solid #52d688;font-size:12px">
            ✅ ลงทะเบียนแล้ว: <b>${esc(myReg.hero_name)}</b> · พลังยืนยัน ${fmtN(myReg.hero_power)} · ${ROLE_LABEL[myReg.squad_role] || myReg.squad_role} · ${SECTOR_LABEL[myReg.deploy_sector] || myReg.deploy_sector}
            <button class="btn s" style="margin-left:8px;background:#722436" ${canReg?"":"disabled"} onclick="window.GWAR.unregister()">ถอนชื่อ</button>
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
            <button class="btn" ${canReg?"":"disabled"} onclick="window.GWAR.register()">⚔️ ยืนยันส่งฮีโร่ลงทัพ</button>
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
      const canEdit = canReg&&(dev || (st && st.guild && (st.guild.role === 'leader' || st.guild.role === 'vice')));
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
              ${['finished','aborted'].includes(m.status)?`<button class="btn" onclick="window.GWAR.setTab('report')">📜 ดูรายงานผล</button>`:!dev&&!m.isParticipant?`<span class="lg">ท่านไม่ได้อยู่ในรายชื่อผู้ร่วมแมตช์นี้</span>`:(m.status==='prep'||m.status==='live'||m.status==='scheduled'&&m.prepStartAt&&gwNow10()>=+new Date(m.prepStartAt))?`<button class="btn" data-match-id="${esc(m.matchId)}" onclick="window.GWAR.joinLive(this.dataset.matchId)">⚔️ เข้าสมรภูมิสด (Real-Time)</button>`:`<span class="lg">จับคู่แล้ว · เข้าเตรียมทัพได้ ${esc(thaiTime10(m.prepStartAt))} กรุณากดรีเฟรชเมื่อถึงเวลา</span>`}
            </div>
          </div>` : '<p class="lg" style="margin:6px 0">กิลด์ของท่านยังไม่มีแมตช์ที่จับคู่อยู่ในขณะนี้</p>'}
          ${dev?`<div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,.1)">
            <b>🧪 โหมดจำลองสมรภูมิ 20 vs 20 (Sandbox Test)</b>
            <p class="lg" style="margin:4px 0 8px">ทดสอบฮีโร่ 40 ตัวเต็มสนาม สภาพอากาศ 6 โซนตามพิกัดโลก Fog of War และคำสั่งมาสเตอร์ทั้ง 26 คำสั่งได้ทันทีโดยไม่กระทบเซฟจริง</p>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <div class="gw-preview-options"><label>เตรียมทัพ <select onchange="window.GWAR.setPrepTime(this.value)"><option value="20" ${ST.sandboxPrep===20?'selected':''}>20 วิ (เร็ว)</option><option value="60" ${ST.sandboxPrep===60?'selected':''}>1 นาที</option><option value="180" ${ST.sandboxPrep===180?'selected':''}>3 นาที</option><option value="300" ${ST.sandboxPrep===300?'selected':''}>5 นาที</option></select></label>
              <label>เวลาศึก <select onchange="window.GWAR.setBattleTime(this.value)"><option value="180" ${ST.sandboxBattle===180?'selected':''}>3 นาที (เร็ว)</option><option value="360" ${ST.sandboxBattle===360?'selected':''}>6 นาที</option><option value="720" ${ST.sandboxBattle===720?'selected':''}>12 นาที</option><option value="900" ${ST.sandboxBattle===900?'selected':''}>15 นาที</option></select></label></div>
              <button class="btn" onclick="window.GWAR.sandbox(true)">🚀 เริ่มศึกจำลอง 20 vs 20 ทันที</button>
              <button class="btn g" onclick="window.GWAR.sandbox(false)">⏳ ทดสอบช่วงเตรียมทัพ (วางจุดเกิด ${ST.sandboxPrep} วิ)</button>
            </div>
          </div>`:''}
        </div>`;
    } else if (ST.tab === 'report') {
      const reward=st?.rewardMatch;
      const rep = String(ST.lastReport?.matchId||'').startsWith('sandbox_')?ST.lastReport:reward?.summary||ST.lastReport||st?.match?.summary;
      const real=rep&&!String(rep.matchId).startsWith('sandbox_');
      const thisReward=real&&reward?.matchId===rep.matchId?reward:null;
      const canClaim=!!(thisReward&&!thisReward.claimed&&st.config?.rewardsApproved);
      body = rep ? `
        <div class="gw-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
            <div>
              <b>🏆 ผลสงคราม: ${esc(rep.guildNames.west)} (${rep.score.west}) vs ${esc(rep.guildNames.east)} (${rep.score.east})</b>
              <div class="lg">ฝ่ายชนะ: <b>${rep.winnerSide === 'west' ? esc(rep.guildNames.west) : rep.winnerSide === 'east' ? esc(rep.guildNames.east) : 'เสมอ'}</b> · ระยะเวลา ${Math.floor(rep.durationSec/60)} นาที ${rep.durationSec%60} วิ · ${rep.respawnEnabled?'ล้มแล้วเกิดใหม่ (ไม่ตายจริง)':'KO ไม่ตายจริง'}</div>
            </div>
            ${canClaim ? `<button class="btn" data-match-id="${esc(thisReward.matchId)}" onclick="window.GWAR.claim(this.dataset.matchId)">🎁 รับรางวัลสงคราม (Tier ${esc(thisReward.tier||'C')})</button>` : thisReward?.claimed ? `<span style="color:#52e088;font-weight:700">✅ รับรางวัลแล้ว (Tier ${esc(thisReward.tier||'C')})</span>` : ''}
          </div>
          <div class="gw-report-scroll"><table class="gw-table" style="margin-top:8px">
            <thead><tr><th>#</th><th>ฮีโร่ (มาสเตอร์)</th><th>K/D/A</th><th>รบ</th><th>แทงก์</th><th>ช่วย</th><th>จุดยึด</th><th>สอดแนม</th><th>รวม</th><th>Tier</th></tr></thead>
            <tbody>${(rep.rows || []).slice(0,40).map((r, i) => `<tr>
              <td>${i + 1}</td>
              <td><b style="color:${r.side === 'west' ? '#6cb4ff' : '#ff728a'}">${esc(r.heroName)}</b> <small class="lg">(${esc(r.masterName)})</small></td>
              <td><b>${r.kills??0}/${r.deaths??0}/${r.assists??0}</b></td><td>${r.axes.combat}</td><td>${r.axes.tank}</td><td>${r.axes.supp}</td><td>${r.axes.obj}</td><td>${r.axes.recon}</td>
              <td><b>${r.total}</b></td><td><b style="color:#ffd166">${esc(r.tier)}</b></td>
            </tr>`).join('')}</tbody>
          </table></div>
          <div class="gw-report-cards">${(rep.rows||[]).slice(0,40).map((r,i)=>`<div class="gw-report-row" style="--gw-team:${r.side==='west'?'#82bfff':'#ff8a9d'}"><div class="gw-report-main"><div><strong>#${i+1} ${esc(r.heroName)}</strong><br><small class="lg">${esc(r.masterName)}</small></div><div class="gw-report-kda">K/D/A ${r.kills??0}/${r.deaths??0}/${r.assists??0}<br><span style="color:#ddd">คะแนน ${r.total} · ${esc(r.tier)}</span></div></div><div class="gw-report-axes"><span>รบ ${r.axes.combat}</span><span>แทงก์ ${r.axes.tank}</span><span>ช่วย ${r.axes.supp}</span><span>จุดยึด ${r.axes.obj}</span><span>สอดแนม ${r.axes.recon}</span></div></div>`).join('')}</div>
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
          <b style="font-size:15px;color:#ffd166">⚔️ สงครามกิลด์ 20 vs 20 — Grand Battlefield</b>${dev?'<small style="margin-left:6px;color:#c6d5fa">UI r10</small>':''}
          <div style="font-size:11px;color:#b8c7e4">${st && st.season ? `ซีซัน: ${esc(st.season.title)} (${esc(st.season.phase)})` : 'พร้อมระบบจำลอง 40 ฮีโร่ · สภาพอากาศ 6 โซนตามพิกัดโลก · 26 คำสั่งมาสเตอร์'}</div>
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
      ${!locked?scheduleCard10(st):''}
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
    VERSION: '2.92.00-r10',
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
    exitBattle: closeFullscreenBattle,
    adminAction,parityCheck
  };
  G.GW = GW_API;
  G.GWAR = GW_API;
})(window);
