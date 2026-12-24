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
      @media(max-width:450px){.gw-fs .gw-hud-tr{max-width:58%}.gw-fs .gw-pill{width:192px;max-width:100%}.gw-fs .gw-cmd-btn{min-height:36px}}
      
      
    `;
    document.head.appendChild(st);
  }

  // ---------- 1. Real Arena/Tower Hero Visual Reconstruction (pvpHero97 + TWEQ + arOf) ----------
  function getVisualHero(u) {
    let rec=ST.heroCache.get(u.id);
    if(rec&&rec._wv===u.wv&&rec._wp===u.wp)return rec;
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
    }
    // V2H itemOf accepts real item objects; preserve name / variant / type rather than
    // letting pvpHero97 truncate variants or synthesize an old weapon sprite.
    h.id=Number(u.heroId)||-(Math.abs([...String(u.id)].reduce((n,c)=>((n*31+c.charCodeAt(0))|0),0))||1);
    h.wp=u.wp||h.wp;h.wv=u.wv??h.wv;h.wgl=u.wgl??h.wgl;h.star=u.star||1;h.tr=u.tr||h.tr;h.look=u.look||h.look||{sk:'#e7c09c',hc:'#2a2230',ec:'#5fb3ff',hs:'short',ot:'tunic'};
    h.eqp=h.eqp||{};const v=u.weaponVisual;
    h.eqp.w=v?{...v}:u.wgl>=0?{k:'w',wt:u.wp,wv:u.wv||0,g:u.wgl,tw:u.wtw||null}:null;
    h.eqp.a=u.arm?{...u.arm,k:'a'}:null;h.eqp.hd=u.hlm?{...u.hlm,k:'hd'}:null;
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
      if(!f)continue;
      if(f.fxId){ST.fxSeen=ST.fxSeen||new Set();if(ST.fxSeen.has(f.fxId))continue;ST.fxSeen.add(f.fxId);while(ST.fxSeen.size>1000)ST.fxSeen.delete(ST.fxSeen.values().next().value);}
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
        ST.slashFx.push({kind:'shot',ak:f.ak,x:f.x,y:f.y,tx:f.tx,ty:f.ty,col:f.col||'#ffe6a8',t:0,life:Math.max(.08,Math.min(.9,Math.hypot(f.tx-f.x,f.ty-f.y)/440))});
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
    ST.mode = 'live'; ST.fxSeen=new Set();ST.cam.life=null; ST.renderUnits=[];ST.lastReport=null; ST.myUid=getNet().uid; ST.liveVisual.clear(); ST.heroCache.clear(); ST.cam.z=1.35; ST.cam.follow=true;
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
    const wps = ['sword', 'shield', 'axe', 'dagger', 'bow', 'gun', 'staff', 'tome', 'scepter', 'spear'];
    const trs = ['loyal', 'berserk', 'coward', 'tactician', 'kind', 'psycho', 'proud', 'lazy', 'brave', 'protective'];
    const css = ['rush', 'guard', 'rush', 'assassin', 'ranged', 'ranged', 'magic', 'magic', 'support', 'rush'];
    const makeBotSnap = (i, side) => {
      const wp = wps[i % wps.length];
      const fakeSave = {
        h: [{
          id: 500 + i, n: (side === 'west' ? 'อัศวิน' : 'ทมิฬ') + (i + 1),
          r: 4 + (i % 5), lv: 50 + (i % 35), star: 1 + (i % 5), tr: trs[i % trs.length], loy: 75,
          wp, look:{sk:['#d8af8c','#b88764','#e7c09c','#9f6c51'][i%4],hc:['#26232d','#674132','#be9a71','#362f38'][i%4],ec:'#d9dfed',ot:'tunic',cl:side==='west'?['#3c4c60','#7b92a0']:['#602d38','#93626a'],hs:'short',ac:'none'}, cs: css[i % css.length], wv: wp === 'gun' ? (i % 4) : 12, elm: CORE.ELK[i % 8],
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
      const mySnap = computeAuthoritativeSnapshot(save, myHero.id, G.GLD?.d || {lv:1}, myUid);
      westRoster.push({ uid: myUid, snapshot: mySnap ? mySnap.snapshot : makeBotSnap(0, 'west'), squad_role: ST.selRole, deploy_sector: ST.selSector, master_name: (save.name || 'ท่าน') });
    } else {
      westRoster.push({ uid: myUid, snapshot: makeBotSnap(0, 'west'), squad_role: ST.selRole, deploy_sector: ST.selSector, master_name: 'ท่าน' });
    }
    for (let i = 1; i < 20; i++) westRoster.push({ uid: 'w_bot_' + i, snapshot: makeBotSnap(i, 'west'), master_name: 'พันธมิตร ' + i });
    for (let i = 0; i < 20; i++) eastRoster.push({ uid: 'e_bot_' + i, snapshot: makeBotSnap(i, 'east'), master_name: 'ศัตรู ' + (i + 1) });

    ST.mode = 'sandbox'; ST.fxSeen=new Set();ST.cam.life=null;ST.renderUnits=[];ST.liveVisual.clear();ST.cmdOpen=!!startLive; ST.cam.z=1.35; ST.cam.follow=true; ST.simAccum=0; ST.lastReport=null;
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
    ST.cmdCooldownUntil=0;ST.lastCmdFeedback=null;ST.pointers.clear(); ST.minimap=null;ST.drag=null;ST.pinch=null;
    WX5.clear();ST.canvas = document.getElementById('gw-canvas');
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
  const forestR4={grass:[28,40,11,6],pine:[10,0,20,22],oak:[0,39,27,38],oak2:[55,39,26,38],pine2:[73,79,25,35],stone:[0,0,11,9],shrub:[40,40,15,9]};
  const rand4=(x,y,n=0)=>{let z=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(n+1,1442695041);z=Math.imul(z^(z>>>13),1274126177);return ((z^(z>>>16))>>>0)/4294967296;};
  function loadArt4(){
    if(ART4.started||typeof Image==='undefined')return;ART4.started=true;
    for(const [id,src] of Object.entries({ground:'assets/twimg/763999a9e6.webp',terrain:'assets/twimg/730150ecc8.webp',stone:'assets/twimg/3c266366f1.webp',forest:'assets/twimg/e0a07bdec3.webp',props:'assets/mwave/mwave_props.webp'})){
      const im=new Image();ART4.img[id]=im;im.onload=()=>{ART4.ready++;ART4.chunks.clear();if(id==='ground'){const tile=document.createElement('canvas');tile.width=48;tile.height=48;tile.getContext('2d').drawImage(im,1140,660,48,48,0,0,48,48);ART4.ground=tile;}else if(id==='terrain'){for(const [key,x,y,w,h] of [['cobble',440,396,100,70],['dirt',125,490,40,46],['ridge',1210,847,70,78]]){const t=document.createElement('canvas');t.width=w;t.height=h;t.getContext('2d').drawImage(im,x,y,w,h,0,0,w,h);ART4[key]=t;}}else if(id==='stone'){const tile=document.createElement('canvas');tile.width=32;tile.height=32;tile.getContext('2d').drawImage(im,366,76,32,32,0,0,32,32);ART4.stone=tile;}};im.src=src;
    }
  }
  function props4(map){if(ART4.map!==map){ART4.map=map;ART4.chunks.clear();ART4.props=map.props||[];}return ART4.props;}
  function groundChunk4(map,gx,gy){
    const key=gx+','+gy;let tile=ART4.chunks.get(key);if(tile){ART4.chunks.delete(key);ART4.chunks.set(key,tile);return tile;}
    tile=document.createElement('canvas');tile.width=tile.height=256;const c=tile.getContext('2d');c.imageSmoothingEnabled=false;
    c.fillStyle='#3b4740';c.fillRect(0,0,256,256);
    if(ART4.ground){for(let y=0;y<256;y+=48)for(let x=0;x<256;x+=48){c.drawImage(ART4.ground,x,y);}}
    for(let i=0;i<260;i++){const x=Math.floor(rand4(gx,gy,i+20)*256),y=Math.floor(rand4(gy,gx,i+220)*256);c.fillStyle=['#536047','#384436','#495344','#687353','#343a35'][Math.floor(rand4(x,y,4)*5)];c.globalAlpha=.55;c.fillRect(x,y,1+i%3,1+i%2);}
    c.globalAlpha=1;c.scale(.5,.5);c.translate(-gx,-gy);
    const rect=(r,col)=>{c.fillStyle=col;c.fillRect(r.x,r.y,r.w,r.h);};
    // Winding trails follow the real bridges, watchtowers and objectives.
    const path=(p)=>{c.beginPath();c.moveTo(p[0][0],p[0][1]);for(let i=1;i<p.length;i++)c.lineTo(...p[i]);};
    for(const p of [[[350,1600],[850,1460],[1380,1940],[1890,1600],[2400,1600],[2950,1600],[3420,1260],[4000,1700],[4450,1600]],[[350,1600],[900,1020],[1450,1100],[2000,720],[2400,1055],[2980,950],[3420,1260],[4450,1600]],[[350,1600],[900,2180],[1380,1940],[2400,2145],[2800,2480],[3480,2320],[4450,1600]]]){
      path(p);c.strokeStyle='#28342c';c.lineWidth=98;c.lineJoin='round';c.lineCap='round';c.stroke();c.strokeStyle='#655b4a';c.lineWidth=76;c.stroke();c.strokeStyle=ART4.dirt?c.createPattern(ART4.dirt,'repeat'):'#716450';c.lineWidth=62;c.stroke();
    }
    for(const h of map.highGrounds){c.save();const x=h.x,y=h.y,w=h.w,z=h.h;c.beginPath();c.moveTo(x+35,y);c.lineTo(x+w-55,y+8);c.lineTo(x+w,y+43);c.lineTo(x+w-8,y+z-36);c.lineTo(x+w-55,y+z);c.lineTo(x+25,y+z-8);c.lineTo(x,y+z-49);c.lineTo(x+4,y+40);c.closePath();c.clip();c.fillStyle=ART4.ridge?c.createPattern(ART4.ridge,'repeat'):'#4d4946';c.fillRect(x,y,w,z);c.fillStyle='rgba(154,147,117,.14)';c.fillRect(x,y,w,z*.32);c.fillStyle='rgba(22,20,28,.35)';c.fillRect(x,y+z-13,w,13);c.restore();}
    // Forest patches mirror stealth terrain; trees are decorative and not new blockers.
    for(const f of map.forests){for(let y=f.y+28;y<f.y+f.h;y+=55)for(let x=f.x+25;x<f.x+f.w;x+=60){const r=rand4(x,y,3);c.fillStyle=r>.5?'rgba(20,45,32,.32)':'rgba(36,56,36,.28)';c.beginPath();c.ellipse(x+(r-.5)*30,y+(rand4(x,y,7)-.5)*28,43+r*22,31+r*20,0,0,Math.PI*2);c.fill();}}
    c.beginPath();for(let y=0;y<=map.H;y+=24){let x=2400+Math.sin(y/420)*80-96;y===0?c.moveTo(x,y):c.lineTo(x,y);}for(let y=map.H;y>=0;y-=24)c.lineTo(2400+Math.sin(y/420)*80+96,y);c.closePath();c.fillStyle='#82715b';c.fill();
    c.beginPath();for(let y=0;y<=map.H;y+=24){let x=2400+Math.sin(y/420)*80-86;y===0?c.moveTo(x,y):c.lineTo(x,y);}for(let y=map.H;y>=0;y-=24)c.lineTo(2400+Math.sin(y/420)*80+86,y);c.closePath();c.fillStyle='#244353';c.fill();
    for(let y=Math.max(0,gy);y<Math.min(map.H,gy+512);y+=12){const x=2400+Math.sin(y/420)*80;for(let i=0;i<4;i++){c.fillStyle=i%2?'#486879':'#355768';c.fillRect(x-73+rand4(y,i,7)*125,y,8+rand4(y,i,8)*23,2);}}
    for(const f of map.fords){if(f.raised){rect(f,'#3b3435');c.save();c.beginPath();c.rect(f.x+4,f.y+4,f.w-8,f.h-8);c.clip();if(ART4.stone)for(let yy=f.y;yy<f.y+f.h;yy+=40)for(let xx=f.x;xx<f.x+f.w;xx+=40)c.drawImage(ART4.stone,xx,yy,40,40);else rect(f,'#65605a');c.restore();c.fillStyle='#8e8274';c.fillRect(f.x,f.y,f.w,6);c.fillStyle='#4b4142';c.fillRect(f.x,f.y+f.h-9,f.w,9);continue;}c.fillStyle='rgba(146,166,163,.42)';c.fillRect(f.x,f.y,f.w,f.h);for(let y=f.y+8;y<f.y+f.h;y+=20){c.fillStyle='#708486';c.fillRect(f.x+8+(y%24),y,f.w-28,5);}}
    for(const b of map.bridges){rect(b,'#292326');for(let x=b.x+3;x<b.x+b.w-3;x+=12){c.fillStyle=x%24===3?'#80644a':'#6c533d';c.fillRect(x,b.y+7,10,b.h-14);c.fillStyle='#4c3c32';c.fillRect(x+8,b.y+14,2,b.h-28);c.fillStyle='#baa17e';c.fillRect(x+2,b.y+13,2,2);c.fillRect(x+2,b.y+b.h-16,2,2);}c.fillStyle='#b39a72';c.fillRect(b.x,b.y+4,b.w,5);c.fillRect(b.x,b.y+b.h-9,b.w,5);}
    for(const [side,b] of Object.entries(map.bases)){
      rect(b,'#51463d');c.save();c.beginPath();c.rect(b.x+5,b.y+5,b.w-10,b.h-10);c.clip();
      if(ART4.cobble){c.fillStyle=c.createPattern(ART4.cobble,'repeat');c.fillRect(b.x,b.y,b.w,b.h);}else if(ART4.stone){for(let y=b.y;y<b.y+b.h;y+=32)for(let x=b.x;x<b.x+b.w;x+=32)c.drawImage(ART4.stone,x,y,32,32);}else{for(let y=b.y+8;y<b.y+b.h-8;y+=22){c.fillStyle='#665950';for(let x=b.x+8+(y%44?10:0);x<b.x+b.w-22;x+=24)c.fillRect(x,y,21,19);}}
      c.globalAlpha=.22;c.fillStyle='#6a5140';c.fillRect(b.x,b.y,b.w,b.h);c.restore();
      c.strokeStyle=side==='west'?'#617e8f':'#96616a';c.lineWidth=3;c.strokeRect(b.x+4,b.y+4,b.w-8,b.h-8);
    }
    // Wall geometry renders in the depth-sorted scene above the ground.

    for(const o of map.objectives){c.beginPath();c.arc(o.x,o.y,o.r*.82,0,Math.PI*2);c.fillStyle='#595350';c.fill();if(ART4.stone){c.save();c.clip();for(let yy=o.y-o.r;yy<o.y+o.r;yy+=40)for(let xx=o.x-o.r;xx<o.x+o.r;xx+=40)c.drawImage(ART4.stone,xx,yy,40,40);c.fillStyle='rgba(80,69,52,.20)';c.fillRect(o.x-o.r,o.y-o.r,o.r*2,o.r*2);c.restore();}c.strokeStyle='#9e8b6b';c.lineWidth=11;c.stroke();c.beginPath();c.arc(o.x,o.y,o.r*.61,0,Math.PI*2);c.lineWidth=3;c.stroke();for(let i=0;i<16;i++){const a=i*Math.PI/8;c.fillStyle='#999079';c.fillRect(o.x+Math.cos(a)*o.r*.70-3,o.y+Math.sin(a)*o.r*.70-3,6,6);}}
    ART4.chunks.set(key,tile);while(ART4.chunks.size>24)ART4.chunks.delete(ART4.chunks.keys().next().value);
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
const fogT=s=>tex('fog'+s,192,(x,y)=>{const n=fbm(x/32,y/32,s,6),d=Math.max(0,(n-.44)*2.8),lv=d*16;if(lv<=bay(x,y))return null;return d>.75?[226,229,236,210]:d>.42?[196,200,210,170]:[160,165,178,120]});
// ---------- สถานะ (ชุดเดียวทั้งจอ) ----------
const S={k:'',io:-1,W:0,H:0,p:[],sp:[],fl:0,nb:3,bolt:null,dbl:0,hit:null};
let oc=null,g=null,lt=0;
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
 const sm=c.imageSmoothingEnabled;c.imageSmoothingEnabled=false;c.drawImage(oc,0,0,W,H,vx,vy,vw,vh);c.imageSmoothingEnabled=sm;return true};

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
  function drawWeather5(c,map,now,x0,y0,x1,y1){
    const z=map.weatherZones;
    for(let i=0;i<z.length;i++){
      const a=z[i];if(a.wx==='clear'||a.x>x1||a.y>y1||a.x+a.w<x0||a.y+a.h<y0)continue;
      let list=[{x:Math.max(a.x,x0),y:Math.max(a.y,y0),w:Math.min(a.x+a.w,x1)-Math.max(a.x,x0),h:Math.min(a.y+a.h,y1)-Math.max(a.y,y0)}];
      for(let j=i+1;j<z.length;j++)list=list.flatMap(r=>rectSubtract5(r,z[j]));
      if(!list.length)continue;
      const key=a.id+'|'+a.wx;let fx=WX5.get(key);if(!fx){fx=createWeather5();}
      WX5.delete(key);WX5.set(key,fx);while(WX5.size>4)WX5.delete(WX5.keys().next().value);
      c.save();c.beginPath();for(const q of list)c.rect(q.x,q.y,q.w,q.h);c.clip();
      try{fx(c,a.x,a.y,a.w,a.h,now,{wx:a.wx},{map:0});}catch(e){console.warn('[GW weather]',e);}
      c.restore();
    }
  }
  function water5(c,map,now,x0,y0,x1,y1){
    if(x1<2220||x0>2580)return;c.save();
    c.beginPath();const yfrom=Math.max(0,Math.floor(y0/20)*20),yto=Math.min(map.H,Math.ceil(y1/20)*20);
    for(let y=yfrom;y<=yto;y+=20){const x=2400+Math.sin(y/420)*80-86;y===yfrom?c.moveTo(x,y):c.lineTo(x,y);}
    for(let y=yto;y>=yfrom;y-=20)c.lineTo(2400+Math.sin(y/420)*80+86,y);c.closePath();c.clip();
    // continuous water movement keyed to world positions, not the camera.
    for(let y=yfrom;y<yto;y+=15){if([...map.bridges,...map.fords.filter(f=>f.raised)].some(b=>y>=b.y&&y<=b.y+b.h))continue;const cx=2400+Math.sin(y/420)*80;
      for(let k=0;k<5;k++){const q=(now/1300+k/5+rand4(y,k,1))%1,x=cx-80+q*160,alpha=.16+.16*Math.sin((q+k)*6.28);c.globalAlpha=.3+alpha;c.fillStyle=k%2?'#94b9c3':'#719eae';c.fillRect(Math.floor(x/2)*2,y,5+rand4(y,k,2)*15,1.5);}
      c.globalAlpha=.45;c.fillStyle='#9cbec0';c.fillRect(cx-85,y+(now/120)%6,6,2);c.fillRect(cx+80,y+(now/150)%5,6,2);
    }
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
  function propDraw5(c,p,now){
    const im=ART4.img[p.src],r=(p.src==='props'?propR4:forestR4)[p.id];if(!im||!im.complete||!im.naturalWidth||!r)return;
    const w=r[2]*p.sc,h=r[3]*p.sc;c.save();
    c.globalAlpha=.28;c.fillStyle='#131a16';c.beginPath();c.ellipse(p.x+3,p.y+2,w*.38,Math.max(3,w*.12),0,0,6.283);c.fill();c.globalAlpha=1;
    // Atlas is the original Tower/lobby art. Flame layer is the current Tower function.
    const isFire=['brazier','campfire','lamp'].includes(p.id);
    if(isFire){
      const x=p.x,y=p.y-h*(p.id==='campfire'?.36:p.id==='lamp'?.78:.64),g=c.createRadialGradient(x,y,0,x,y,32*p.sc);
      g.addColorStop(0,'rgba(255,177,65,.29)');g.addColorStop(.5,'rgba(255,132,34,.10)');g.addColorStop(1,'rgba(255,132,34,0)');c.fillStyle=g;c.fillRect(x-32*p.sc,y-32*p.sc,64*p.sc,64*p.sc);
    }
    c.drawImage(im,...r,Math.round(p.x-w/2),Math.round(p.y-h),w,h);
    if(isFire)gwFire5(c,p.x,p.y-h*(p.id==='campfire'?.36:p.id==='lamp'?.78:.64),p.sc*.64,now,(p.x+p.y)%29,true);
    if(p.id==='tw_flag'||p.id==='banner'){c.globalAlpha=.15+Math.sin(now/370+p.x)*.07;c.fillStyle='#fff0c0';c.fillRect(p.x-w*.28,p.y-h*.84,Math.max(2,w*.08),h*.20);c.globalAlpha=1;}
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

    // 4. Units — REAL Tower/Arena heroDraw + AU22FX + Weapon Swing + HP/Shield/Morale + Speech
    const visUnits=(ST.renderUnits?.length?ST.renderUnits:getVisibleUnits());
    const mw = G.DG && typeof G.DG._mw === 'function' ? G.DG._mw() : null;
    const scene=[];
    for(const u of visUnits){if(u.x<vx0||u.x>vx1||u.y<vy0||u.y>vy1||u.retreated)continue;scene.push({y:u.y,u});}
    for(const p of ART4.props)if(p.x>=vx0-180&&p.x<=vx1+180&&p.y>=vy0-120&&p.y<=vy1+180)scene.push({y:p.y,p});
    for(const w of map.walls)if(w.x+w.w>=vx0&&w.x<=vx1&&w.y+w.h>=vy0&&w.y-25<=vy1)scene.push({y:w.y+w.h,w});
    scene.sort((a,b)=>a.y-b.y);
    for(const item of scene){
      if(item.p){propDraw5(c,item.p,now);continue;}if(item.w){wall5(c,item.w);continue;}
      const u=item.u;
      if(u.dead){const age=ST.mode==='sandbox'?Math.max(0,ST.sim.time-(u.koAt??ST.sim.time)):Math.max(0,(u.koAge||0)/10);if(age<=3.5){const rec=getVisualHero(u);c.save();c.globalAlpha=age<2.5?1:Math.max(0,3.5-age);try{if(typeof G.drawDeath==='function')G.drawDeath(c,u.koTy||'stab',rec.h,Math.min(6,age),u.x,u.y,1.35);else if(mw)mw.heroDraw(c,rec.ag,u.x,u.y,1.35,{pose:'sleep',kneel:true,name:''},u.wp,true,false,now);}catch(e){}c.restore();}continue;}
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
      const step=(u.mv&&!u.dead)?now/120+(Number(u.heroId)||Number(String(u.id).split('_').pop())||0)*.87:null;
      const idleBob=!u.mv&&!u.dead&&ag.at<=0?Math.sin(now/260+(Number(String(u.id).split('_').pop())||0))*.35:0;
      if (typeof G.AU22FX === 'function' && u.aura && !u.dead) { try { G.AU22FX(c, ag, now, 0, 1); } catch (_) {} }

      let drewReal = false;
      if (mw && typeof mw.heroDraw === 'function') {
        try {
          const pp = ag.at > 0 ? 1 - ag.at / ag.ad : -1;
          const e=pp<0?0:Math.sin(pp*Math.PI),D=u.dir||1;let ox=0,oy=idleBob;
          // Exactly the per-weapon Tower motion offsets, on the existing V2H rig.
          if(pp>=0){switch(ag.ak){case'sw':ox=D*e*5;break;case'slam':ox=D*e*4;oy=-Math.sin(Math.min(1,pp/.6)*Math.PI)*4;break;case'thr':ox=D*(pp<.3?-2*pp/.3:-2+14*Math.sin(Math.min(1,(pp-.3)/.7)*Math.PI));break;case'jab':ox=D*e*7;break;case'bow':ox=-D*e*2.5;break;case'gun':ox=-D*e*3;break;case'cast':oy=-e*2;break;}}
          mw.heroDraw(c, ag, u.x + ox, u.y+oy, 1.35, { kneel: !!u.dead, pose:u.dead?'sleep':undefined, name: '', fs: 6, ar: rec.ar, glow:u.r>=5, dir:u.dir||1, step, sh:false }, u.wp || 'sword', !!u.dead, ag.hit>.1&&!u.dead, now);
          drewReal = true;
        } catch (_) {}
      }
      if (!drewReal) {
        c.fillStyle = isFriendly ? '#4ea3ff' : '#ff5c77';
        c.beginPath(); c.arc(u.x, u.y - 12, 11, 0, Math.PI * 2); c.fill();
      }

      // HP + Magic Shield + Nameplate
      if (!u.dead) {
        const bw=38,bx=u.x-bw/2,by=u.y-44;
        c.fillStyle = 'rgba(0,0,0,.72)'; c.fillRect(bx, by, bw, 5);
        c.fillStyle = isMine ? '#ffd84a' : isFriendly ? '#52e088' : '#ff546e';
        c.fillRect(bx,by,bw*Math.max(0,Math.min(1,u.hp/Math.max(1,u.mx))),5);
        const mp=ST.mode==='sandbox'?u.mp:u.mana,sta=ST.mode==='sandbox'?u.st:u.sta;
        c.fillStyle='#15101b';c.fillRect(bx,by+6,bw,3);c.fillRect(bx,by+10,bw,3);
        c.fillStyle='#64aaff';c.fillRect(bx,by+6,bw*Math.max(0,Math.min(1,(mp||0)/100)),3);
        c.fillStyle='#dfbf66';c.fillRect(bx,by+10,bw*Math.max(0,Math.min(1,(sta??100)/100)),3);
        if (u.shield > 0) {
          c.fillStyle = '#7ec8ff';
          c.fillRect(bx, by - 3, bw * Math.min(1, u.shield / Math.max(1, u.mx)), 2.5);
        }
        c.fillStyle = isMine ? '#fff3a8' : '#eef4ff';
        c.font = isMine ? 'bold 12px sans-serif' : '11px sans-serif';
        c.textAlign = 'center';
        c.fillText(u.n, u.x, by - 6);

      }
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
    for(const u of speakers)bubble5(c,u.x,u.y-57,ST.mode==='sandbox'?u.speech:u.spch,10,u.side===ST.mySide);
    // 5. Projectiles & Real Tower/Arena VFX (SKX.drawZ + Weapon-specific combat + FCT)
    for (let i = ST.slashFx.length - 1; i >= 0; i--) {
      const f = ST.slashFx[i]; f.t += dt;
      if (f.t >= f.life) { ST.slashFx.splice(i, 1); continue; }
      const p = f.t / f.life;
      c.save(); c.globalAlpha = 1 - p;
      if(f.kind==='slash'){impact5(c,f,p);}
      else if(f.kind==='shot'){projectile5(c,f,p);}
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
      c.beginPath(); c.arc(f.Z.x, f.Z.y - 10, 18 + p * 64, 0, Math.PI * 2); c.stroke();
      c.restore();
    }
    for (let i = ST.fcts.length - 1; i >= 0; i--) {
      const f = ST.fcts[i]; f.t += dt;
      if (f.t >= f.life) { ST.fcts.splice(i, 1); continue; }
      const p = f.t / f.life;
      c.save();c.globalAlpha=1-p;
      if(G.FCT?.on&&typeof G.FCT.draw==='function'){try{if(G.FCT.draw(c,{x:f.x,y:f.y,text:f.txt,col:f.col,p,size:f.crit?12:f.sk?10:10.5,rise:f.sk?18:28,sk:!!f.sk,crit:!!f.crit,big:!!f.crit,kind:f.crit?'crit':f.sk?'sk':'dmg'})){c.restore();continue;}}catch(e){}}
      c.font=f.crit||f.sk?'bold 16px sans-serif':'bold 13px sans-serif';
      c.textAlign = 'center'; c.fillStyle = '#000';
      c.fillText(f.txt, f.x + 1, f.y - p * 32 + 1);
      c.fillStyle = f.col;
      c.fillText(f.txt, f.x, f.y - p * 32);
      c.restore();
    }

    drawWeather5(c,map,now,vx0,vy0,vx1,vy1);
    c.restore();

    // 7. Screen-Space Tactical Minimap (Bottom-Right)
    const {w:mmW,h:mmH,x:mmX,y:mmY}=ST.minimap=minimapRect4(W,H,map);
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

  function resource5(label,val,max,col){
    const v=Math.max(0,Math.round(val||0)),m=Math.max(1,Math.round(max||100));return `<span class="gw-resource"><span>${label}</span><i><em style="--res:${col};width:${Math.min(100,v/m*100)}%"></em></i><b>${v}/${m}</b></span>`;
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
    const scoreHTML=`<div class="gw-scoreline"><div style="color:#8dc7ff"><small>ฝ่ายตะวันตก</small><br><b>${Math.round(score.west)}</b></div><div class="gw-timer">${phase==='prep'?'⏳ เตรียมทัพ':'⚔ ศึกสด'} ${mm}:${ss}<br><small style="font-size:9px">${connBadge}</small></div><div style="color:#ff94a5"><small>ฝ่ายตะวันออก</small><br><b>${Math.round(score.east)}</b></div></div>${phase==='prep'?'<div class="gw-prepnote">แตะภายในฐานฝ่ายคุณเพื่อเลือกจุดเกิด · เตรียมแผนก่อนเริ่มศึก</div>':''}`;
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
        ${myU?`<div class="gw-pill"><b style="color:#ffe0a0">${esc(myU.n)}</b> · ขวัญ ${Math.round(myU.morale)}%
          ${resource5('HP',myU.hp,myU.mx,'#54bc79')}${resource5('MP',ST.mode==='sandbox'?myU.mp:myU.mana,100,'#68a6e8')}${resource5('STA',ST.mode==='sandbox'?myU.st:myU.sta,100,'#d9b44d')}
          <b style="color:#ffe3a2">K/D/A ${myU.stats?.kills??myU.k??0}/${myU.stats?.deaths??myU.de??0}/${myU.stats?.assists??myU.ass??0}</b> · ${myWx.ic} ${myWx.name}<br>${myU.dead?'เกิดใหม่ใน '+(ST.mode==='sandbox'?Math.max(0,Math.ceil(myU.respawnAt-(ST.sim?.time||0))):myU.resp||0)+' วิ':myU.rec||myU.recovering?'กำลังฟื้นฟูที่ฐาน':phase==='prep'?'รอเริ่มศึก':esc(BATTLE_INTENT_TH[myU.intent]||'พร้อมรบ')}</div>`:''}
        ${insp ? `<div class="gw-pill" style="max-width:235px;border-color:#ffd166"><b>${insp.ic} ${esc(ST.inspectedZone.name)}</b><br><span style="font-size:10px;color:#cfe0ff">${esc(insp.desc)}</span></div>` : ''}
        ${ST.showPerf ? `<div class="gw-pill" style="border-color:#5ad07a">FPS: ${Math.round(ST.fpsSmooth)} · Units: ${getVisibleUnits().length}/40 · VFX: ${ST.zfx.length + ST.slashFx.length} · Rig: ${esc(G.V2H_LAST||'—')}</div>` : ''}
      `;
    }
    if (al) {
      if (performance.now() < ST.alertUntil && ST.alertMsg) { al.style.display = 'block'; al.textContent = ST.alertMsg; }
      else al.style.display = 'none';
    }
    if (fd && ST.mode === 'sandbox' && ST.sim) {
      const evs = ST.sim.events.filter(e=>['ko','capture','command','milestone','respawn'].includes(e.type)).slice(-3);
      fd.innerHTML = evs.map(e => `<div class="gw-feed-item">${esc(e.text || (e.type === 'ko' ? `💀 ${e.killer} โค่น ${e.victim}` : e.type === 'capture' ? `🚩 ยึด ${e.name}` : e.type === 'command' ? `📣 ${e.hero}: ${e.speech}` : e.type==='respawn'?`✦ ${e.hero} กลับเข้าสนาม`:''))}</div>`).join('');
    }
  }

  function updateCmdDockDom(force=true) {
    const bl = document.getElementById('gw-hud-bl');
    if (!bl) return;
    const cdSec = Math.max(0, Math.ceil((ST.cmdCooldownUntil - Date.now()) / 1000));
    const phase=ST.mode==='sandbox'?ST.sim?.phase:ST.liveMeta?.phase;if(!force&&((bl.__gwCd===cdSec&&bl.__gwPhase===phase)||bl.contains(document.activeElement)))return; bl.__gwPhase=phase;
    const cats = Object.keys(CAT_LABEL);
    const cmds = COMMANDS.filter(c => c.cat === ST.cmdCat);
    const fb = ST.lastCmdFeedback;
    const html = `
      <div class="gw-cmd-dock">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <b style="font-size:11.5px;color:#ffd166">📣 คำสั่งมาสเตอร์ (${COMMANDS.length} คำสั่ง) ${cdSec > 0 ? `· ⏳ ${cdSec}วิ` : '· พร้อมสั่ง'}</b>
          <button class="btn s" style="padding:2px 7px;font-size:10px" onclick="window.GWAR.toggleCmdOpen()">${ST.cmdOpen ? 'ซ่อน' : 'เปิด'}</button>
        </div>
        <button class="gw-recover-btn" ${cdSec>0||phase==='prep'?'disabled':''} onclick="window.GWAR.cmd('recover_base')">⛺ กลับฐานฟื้นฟู HP / MP / STA</button>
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
            <p class="lg" style="margin:4px 0 8px">ทดสอบฮีโร่ 40 ตัวเต็มสนาม สภาพอากาศ 6 โซนตามพิกัดโลก Fog of War และคำสั่งมาสเตอร์ทั้ง 25 คำสั่งได้ทันทีโดยไม่กระทบเซฟจริง</p>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <div class="gw-preview-options"><label>เตรียมทัพ <select onchange="window.GWAR.setPrepTime(this.value)"><option value="20" ${ST.sandboxPrep===20?'selected':''}>20 วิ (เร็ว)</option><option value="60" ${ST.sandboxPrep===60?'selected':''}>1 นาที</option><option value="180" ${ST.sandboxPrep===180?'selected':''}>3 นาที</option><option value="300" ${ST.sandboxPrep===300?'selected':''}>5 นาที</option></select></label>
              <label>เวลาศึก <select onchange="window.GWAR.setBattleTime(this.value)"><option value="180" ${ST.sandboxBattle===180?'selected':''}>3 นาที (เร็ว)</option><option value="360" ${ST.sandboxBattle===360?'selected':''}>6 นาที</option><option value="720" ${ST.sandboxBattle===720?'selected':''}>12 นาที</option><option value="900" ${ST.sandboxBattle===900?'selected':''}>15 นาที</option></select></label></div>
              <button class="btn" onclick="window.GWAR.sandbox(true)">🚀 เริ่มศึกจำลอง 20 vs 20 ทันที</button>
              <button class="btn g" onclick="window.GWAR.sandbox(false)">⏳ ทดสอบช่วงเตรียมทัพ (วางจุดเกิด ${ST.sandboxPrep} วิ)</button>
            </div>
          </div>
        </div>`;
    } else if (ST.tab === 'report') {
      const rep = ST.lastReport || (st && st.match && st.match.summary);
      const canClaim=rep&&!String(rep.matchId).startsWith('sandbox_')&&st&&st.match&&st.match.status==='finished'&&rep.matchId===st.match.matchId&&st.config?.rewardsApproved&&!st.myClaim;
      body = rep ? `
        <div class="gw-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
            <div>
              <b>🏆 ผลสงคราม: ${esc(rep.guildNames.west)} (${rep.score.west}) vs ${esc(rep.guildNames.east)} (${rep.score.east})</b>
              <div class="lg">ฝ่ายชนะ: <b>${rep.winnerSide === 'west' ? esc(rep.guildNames.west) : rep.winnerSide === 'east' ? esc(rep.guildNames.east) : 'เสมอ'}</b> · ระยะเวลา ${Math.floor(rep.durationSec/60)} นาที ${rep.durationSec%60} วิ · ${rep.respawnEnabled?'ล้มแล้วเกิดใหม่ (ไม่ตายจริง)':'KO ไม่ตายจริง'}</div>
            </div>
            ${canClaim ? `<button class="btn" data-match-id="${esc(st.match.matchId)}" onclick="window.GWAR.claim(this.dataset.matchId)">🎁 รับรางวัลสงคราม</button>` : st && st.myClaim ? `<span style="color:#52e088;font-weight:700">✅ รับรางวัลแล้ว (Tier ${esc(st.myClaim.reward_tier)})</span>` : ''}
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
          <b style="font-size:15px;color:#ffd166">⚔️ สงครามกิลด์ 20 vs 20 — Grand Battlefield</b>${dev?'<small style="margin-left:6px;color:#c6d5fa">UI r5</small>':''}
          <div style="font-size:11px;color:#b8c7e4">${st && st.season ? `ซีซัน: ${esc(st.season.title)} (${esc(st.season.phase)})` : 'พร้อมระบบจำลอง 40 ฮีโร่ · สภาพอากาศ 6 โซนตามพิกัดโลก · 25 คำสั่งมาสเตอร์'}</div>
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
    VERSION: '2.92.00-r5',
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
    cmd: sendCommand,
    setCmdCat(cat) { ST.cmdCat = cat; updateCmdDockDom(); },
    setCmdObj(id) { ST.cmdTargetObj = id || 'obj_center'; },
    setCmdAlly(id) { ST.cmdTargetAlly = id || ''; },
    toggleCmdOpen() { ST.cmdOpen = !ST.cmdOpen; updateCmdDockDom(); },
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
