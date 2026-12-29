/**
 * =====================================================================
 *  SURVIVAL SUMMONER — Isomorphic Guild War Combat, AI & World Core (v2.92.00)
 *  Shared 1:1 between VPS Node.js Authoritative Server AND Browser Client.
 *  Full Tower & Arena Parity:
 *    - Exact B95 + DGST (KH=3.48, KA=0.64, Guard HP×1.6 / ATK×0.55)
 *    - All 15 SRFX Weapon & Skill-Rune Passives (dbl, ls, psn, burn, stun, slow,
 *      crit, exec, brk, spl, thorn, dodge, regen, shd, rage)
 *    - AU22 Aura pulses, PEN (P.Pen/M.Pen), DGPRY Dodge/Parry+Counter, TWEQ metadata
 *    - Exact Tower WX & WXEL Local World-Coordinate Weather (6 zones, zero double-stack)
 *    - 60x40 Terrain- & Hazard-Aware A* Pathfinding, Wall LOS/Projectile Blocking,
 *      Forest Stealth, SpatialGrid Separation & Server-Filtered Fog of War
 *    - All 54 Traits + 24 Strategic Master Commands + Field-Level Delta Encoder
 * =====================================================================
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require("./gear_affix60.js"));
  } else {
    root.GW_CORE = factory(root.AX60);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (AX) {
  'use strict';

  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const num = x => (Number.isFinite(+x) ? +x : 0);
  const rd = x => Math.round(x * 100) / 100;

  if(!AX)throw new Error('GW: missing gear_affix60.js');
  const ax=(u,k)=>AX.fraction(u?.ax60,k), axMax=(u,k)=>k==='mp'?(u?.maxMp60||100):(u?.maxSta60||100);
  const axLow=u=>u&&u.mx>0&&u.hp/u.mx<.30;
  const axThreat=u=>Math.max(.55,(1+ax(u,'lowaggro'))/(1+ax(u,'aggro')));
  const axHeal=(u,now,includeHrec=true)=>(1-(u?.axAntiUntil>now?clamp(u.axAntiValue||0,0,.35):0))*(includeHrec?1+ax(u,'hrec'):1);
  const axElement=e=>e==='ice'?'water':e==='thunder'?'wind':e;
  const axDur=(a,b,d)=>d*(1+ax(a,'debuffdur'))*(1-ax(b,'statusdur'));
  const axChance=(a,b,p,k)=>clamp(p*(1+ax(a,'statuschance'))*(1-ax(b,k)),0,1);
  const axShield=(u,raw)=>(1+ax(u,'shieldpower'))*raw;
  const axAbsorb=(owner,k,raw,att)=>{const mul=1+ax(att,'shielddmg'),v=Math.min(owner[k]||0,raw*mul);owner[k]=Math.max(0,(owner[k]||0)-v);return v/mul;};
  // ---------- 1. Exact Survival Summoner B95, DGST, ASPD & SRK Constants ----------
  const B95_BANDS = [
    [5, 14, 2, 9], [9, 21, 6, 15], [16, 29, 14, 21], [23, 36, 19, 27], [30, 43, 25, 33],
    [37, 50, 30, 39], [44, 57, 36, 45], [51, 64, 41, 51], [58, 71, 47, 57], [65, 78, 52, 63]
  ];
  const B95_GROWTH = [1.90, 1.95, 2.00, 2.05, 2.10, 2.15, 2.20, 2.25, 2.30, 2.35];
  const STARM = [1, 1.15, 1.35, 1.6, 1.9];
  const DGST = Object.freeze({ KA: 0.64, KH: 3.48, KM: 0.144 });

  // Exact weapon ASPD & 4 Gun subtypes (tower.js L988)
  const ASPD = Object.freeze({
    fist: 0.55, dagger: 0.6, whip: 0.7, sword: 0.8, spear: 0.9, shield: 0.95,
    bow: 1.0, tome: 1.0, scepter: 1.05, staff: 1.1, axe: 1.1, scythe: 1.15, hammer: 1.3
  });
  const GUNS = Object.freeze([0.7, 0.35, 0.5, 1.8]);
  const RANGED_WP = new Set(['bow', 'gun', 'staff', 'tome', 'scepter']);
  const AK_MAP = Object.freeze({
    sword: 'sw', axe: 'slam', hammer: 'slam', spear: 'thr', dagger: 'thr', whip: 'sw',
    scythe: 'sw', bow: 'bow', gun: 'gun', staff: 'cast', tome: 'cast', scepter: 'cast',
    fist: 'jab', shield: 'jab'
  });

  // Exact 15 SRK Weapon & Skill-Rune Passive Tables (index.html L14402-14417)
  const SRK = Object.freeze({
    dbl:   { c: [4, 5, 6, 7, 9, 11, 13, 16, 20, 22, 25] },
    ls:    { v: [2, 3, 4, 5, 7, 9, 12, 15, 20, 22, 25] },
    psn:   { c: [12, 14, 16, 19, 22, 26, 30, 35, 40, 44, 48], v: [8, 10, 12, 15, 18, 22, 27, 33, 40, 45, 50] },
    burn:  { c: [12, 14, 16, 19, 22, 26, 30, 35, 40, 44, 48], v: [12, 15, 18, 22, 27, 33, 40, 48, 60, 68, 75] },
    stun:  { c: [5, 6, 7, 8, 10, 12, 14, 17, 20, 22, 24],     v: [1, 1, 1, 1, 1.5, 1.5, 2, 2, 2.5, 2.5, 2.5] },
    slow:  { c: [12, 14, 17, 20, 23, 27, 31, 36, 42, 46, 50], v: [10, 12, 15, 18, 21, 25, 30, 35, 40, 44, 48] },
    crit:  { c: [3, 4, 5, 6, 8, 10, 12, 15, 18, 20, 23],      v: [50, 55, 60, 70, 80, 90, 100, 120, 150, 165, 180] },
    exec:  { v: [10, 13, 16, 20, 25, 30, 38, 48, 60, 68, 75] },
    brk:   { c: [10, 12, 14, 17, 20, 23, 27, 32, 38, 42, 46], v: [5, 7, 9, 11, 14, 17, 20, 25, 30, 34, 38] },
    spl:   { v: [10, 12, 15, 18, 22, 26, 30, 36, 45, 50, 55] },
    thorn: { v: [5, 7, 9, 12, 15, 18, 22, 27, 33, 36, 40] },
    dodge: { v: [2, 3, 4, 5, 6, 8, 10, 12, 15, 17, 20] },
    regen: { v: [1, 1.2, 1.5, 1.8, 2.2, 2.6, 3, 3.6, 4.5, 5, 5.5] },
    shd:   { v: [5, 7, 9, 12, 15, 18, 22, 27, 33, 38, 42] },
    rage:  { v: [10, 13, 16, 20, 25, 30, 36, 44, 55, 62, 70] }
  });

  // Exact Tower Weather & Element Formulas (tower.js L1452, L1532, L1228, L1268, L1283, L1148, L9470)
  const TOWER_WX = Object.freeze({
    clear: { ic: '☀️', name: 'แจ่มใส',    desc: 'ท้องฟ้าโปร่ง · ไม่มีผลกระทบจากสภาพอากาศ', rangeMul: 1,    rangedMiss: 0,    moveMul: 1,    atkMul: 1,    stamMul: 1,   fearMul: 1,   visionMul: 1,    beastMul: 1,    el: {} },
    rain:  { ic: '🌧', name: 'ฝนตกหนัก',  desc: 'อาวุธระยะไกล/เวท โอกาสยิงพลาด 18% · น้ำ/สายฟ้า +20% · ไฟ -25%', rangeMul: 1,    rangedMiss: 0.18, moveMul: 1,    atkMul: 1,    stamMul: 1,   fearMul: 1,   visionMul: 0.92, beastMul: 1,    el: { water: 1.2, thunder: 1.2, fire: 0.75 } },
    fog:   { ic: '🌫', name: 'หมอกหนา',   desc: 'ระยะยิงไกลลด 25% (ยกเว้นมีสอดแนม) · มืด +15% · แสง -10% · ครึ่งสัตว์ตีแรง +12%', rangeMul: 0.75, rangedMiss: 0,    moveMul: 1,    atkMul: 1,    stamMul: 1,   fearMul: 1,   visionMul: 0.68, beastMul: 1.12, el: { dark: 1.15, light: 0.9 } },
    storm: { ic: '⛈', name: 'พายุโหม',   desc: 'เคลื่อนที่ช้าลง 15% · พลังโจมตีลด 8% · ลม/สายฟ้า +25%', rangeMul: 1,    rangedMiss: 0.08, moveMul: 0.85, atkMul: 0.92, stamMul: 1,   fearMul: 1,   visionMul: 0.84, beastMul: 1,    el: { wind: 1.25, thunder: 1.25 } },
    snow:  { ic: '❄️', name: 'หิมะตก',    desc: 'พลังงาน (Stamina) หมดเร็วขึ้น 50% · น้ำแข็ง +25% · ไฟ -15%', rangeMul: 1,    rangedMiss: 0,    moveMul: 0.95, atkMul: 1,    stamMul: 1.5, fearMul: 1,   visionMul: 0.90, beastMul: 1,    el: { ice: 1.25, fire: 0.85 } },
    blood: { ic: '🌕', name: 'จันทร์เลือด', desc: 'โจมตีแรงขึ้น 20% · หวาดกลัวง่ายขึ้น 50% · มืด +25% · แสง -15%', rangeMul: 1,    rangedMiss: 0,    moveMul: 1,    atkMul: 1.2,  stamMul: 1,   fearMul: 1.5, visionMul: 0.95, beastMul: 1,    el: { dark: 1.25, light: 0.85 } }
  });

  const ELK = ['earth', 'water', 'wind', 'fire', 'dark', 'light', 'thunder', 'ice'];
  const EL_ADV = { fire: 'wind', wind: 'earth', earth: 'water', water: 'fire' };
  const EL_MAP = { ice: 'water', thunder: 'wind' };
  const elemAdvMul = (a, b) => {
    if (!a || !b) return 1;
    const am = EL_MAP[a] || a, bm = EL_MAP[b] || b;
    if (EL_ADV[am] === bm || (a === 'light' && b === 'dark') || (a === 'dark' && b === 'light')) return 1.15;
    if (EL_ADV[bm] === am) return 0.88;
    return 1;
  };

  // All 54 traits: combat multiplier (TR[k][6]) + Tower AI personality group (GRP)
  const TR_CBT = {
    loyal: 1, dil: 1, lazy: 1, thief: 1, greed: 1, aggr: 1.1, coward: 0.85, amb: 1, psycho: 1.1, sadist: 1.05,
    jealous: 1, vengeful: 1.05, cold: 1.1, paranoid: 1, fanatic: 1, berserk: 1.3, cunning: 1, proud: 1.05,
    liar: 1, traitor: 1, glutton: 1, kind: 0.95, calm: 1, cheerful: 1, genius: 1, brave: 1.2, pacifist: 0.9,
    gloomy: 1, hero: 1.15, lucky: 1, noble: 1.05, gambler: 1, drunkard: 1, pious: 1, curious: 1, stoic: 1.05,
    vain: 1, nihilist: 0.95, protective: 1.1, manipulator: 1, bloodthirst: 1.2, silent: 1, romantic: 1,
    tactician: 1.15, scavenger: 1, trickster: 1, feral: 1.15, packbond: 1.05, playful: 1, contract: 1.05,
    tempter: 1, chaotic: 1.1, repent: 1.05, diplomat: 1
  };
  const TRAIT_GRP = {
    lazy: ['lazy', 'glutton', 'drunkard'],
    loot: ['greed', 'thief', 'cunning', 'scavenger', 'gambler', 'trickster'],
    care: ['kind', 'hero', 'noble', 'cheerful', 'pacifist', 'protective', 'pious', 'romantic', 'packbond', 'playful', 'diplomat', 'repent'],
    wild: ['aggr', 'berserk', 'brave', 'amb', 'vengeful', 'bloodthirst', 'feral', 'chaotic'],
    creep: ['psycho', 'sadist', 'cold', 'traitor', 'manipulator', 'jealous', 'liar', 'tempter'],
    fear: ['coward', 'paranoid', 'gloomy', 'nihilist'],
    lead: ['loyal', 'fanatic', 'dil', 'stoic', 'calm', 'tactician', 'genius', 'contract'],
    proud: ['proud', 'vain'],
    solo: ['silent', 'curious', 'lucky']
  };
  const traitGroup = tr => {
    for (const k in TRAIT_GRP) if (TRAIT_GRP[k].includes(tr)) return k;
    return 'solo';
  };
  const SMART_TRAITS = new Set(['tactician', 'genius', 'cunning', 'calm', 'cold', 'manipulator', 'diplomat', 'contract']);
  const RALLY_TRAITS = new Set(['brave', 'hero', 'cheerful', 'noble', 'tactician', 'fanatic', 'pious']);
  const FEARLESS_TRAITS = new Set(['berserk', 'bloodthirst', 'fanatic', 'hero', 'brave', 'stoic']);

  // ---------- 2. All 24 Strategic Master Commands ----------
  const COMMANDS = Object.freeze([
    { id: 'attack',           cat: 'offense',  n: 'โจมตี',               ic: '⚔️', needTarget: null,  d: 'บุกโจมตีศัตรูที่ตรวจพบและกดดันแนวหน้า' },
    { id: 'pressure',         cat: 'offense',  n: 'กดดันศัตรู',           ic: '🔥', needTarget: null,  d: 'เร่งบุกเป้าหมายบาดเจ็บและพื้นที่ของศัตรู' },
    { id: 'lure',             cat: 'offense',  n: 'ล่อศัตรู',              ic: '🪝', needTarget: null,  d: 'ยิง/ยั่วแล้วถอยดึงศัตรูเข้าพื้นที่ได้เปรียบ' },
    { id: 'cut_retreat',      cat: 'offense',  n: 'ปิดเส้นทางหนี',        ic: '🚧', needTarget: null,  d: 'อ้อมไปตัดหลังแนวศัตรูเพื่อดักผู้กำลังถอย' },
    { id: 'defend',           cat: 'defense',  n: 'ตั้งรับ',                ic: '🛡️', needTarget: 'obj', d: 'รักษาแนวรับรอบจุดยุทธศาสตร์และต้านการบุก' },
    { id: 'hold_pos',         cat: 'defense',  n: 'ยึดตำแหน่ง',            ic: '⚓', needTarget: null,  d: 'ตรึงกำลัง ณ ตำแหน่งปัจจุบัน ไม่ไล่ตามหลุดแนว' },
    { id: 'guard_backline',   cat: 'defense',  n: 'ป้องกันแนวหลัง',        ic: '🧱', needTarget: null,  d: 'ยืนกันหน้าหน่วยฮีลและสายโจมตีระยะไกล' },
    { id: 'guard_choke',      cat: 'defense',  n: 'ป้องกันเส้นทางสำคัญ',    ic: '🌉', needTarget: null,  d: 'ยึดสะพานหรือช่องเขาเพื่อคุมเส้นทางเดินทัพ' },
    { id: 'hide',             cat: 'stealth',  n: 'ซ่อนตัว',               ic: '🌿', needTarget: null,  d: 'เข้าป่าทึบและพุ่มไม้เพื่อซ่อนตัวจากทัศนวิสัย' },
    { id: 'ambush',           cat: 'stealth',  n: 'ดักซุ่มโจมตี',          ic: '🗡️', needTarget: null,  d: 'พรางตัวในป่า รอศัตรูเข้าใกล้แล้วจู่โจมแรงขึ้น' },
    { id: 'observe',          cat: 'stealth',  n: 'รอและเฝ้าสังเกต',       ic: '👁️', needTarget: null,  d: 'เฝ้าดูการเคลื่อนไหวของศัตรูโดยไม่รีบปะทะ' },
    { id: 'patrol',           cat: 'stealth',  n: 'ลาดตระเวน',            ic: '🧭', needTarget: null,  d: 'เดินตรวจตราเส้นทางรองและป่าเพื่อจับหน่วยซุ่ม' },
    { id: 'scout_area',       cat: 'stealth',  n: 'ตรวจสอบพื้นที่',        ic: '🔭', needTarget: 'obj', d: 'มุ่งเปิดแผนที่และ Fog of War ในพื้นที่เป้าหมาย' },
    { id: 'advance_cautious', cat: 'maneuver', n: 'เคลื่อนพลระมัดระวัง',   ic: '👣', needTarget: 'obj', d: 'เดินทัพหลบภัยคุกคามและใช้ที่กำบังเป็นหลัก' },
    { id: 'flank_left',       cat: 'maneuver', n: 'โอบล้อมจากซ้าย',       ic: '↖️', needTarget: null,  d: 'อ้อมปีกเหนือผ่านป่าและหุบเขาตีตลบแนวหลัง' },
    { id: 'flank_right',      cat: 'maneuver', n: 'โอบล้อมจากขวา',        ic: '↘️', needTarget: null,  d: 'อ้อมปีกใต้ผ่านหุบเขาและป่าตีตลบแนวหลัง' },
    { id: 'split',            cat: 'maneuver', n: 'แยกหน่วย',              ic: '🔀', needTarget: null,  d: 'กระจายกำลังหลบสกิลวงกว้างและกดดันหลายจุด' },
    { id: 'rally',            cat: 'support',  n: 'รวมพล',                 ic: '🚩', needTarget: null,  d: 'รวมตัวเข้ากับพันธมิตรและช่วยฟื้นขวัญกำลังใจ' },
    { id: 'escort',           cat: 'support',  n: 'คุ้มกันพันธมิตร',       ic: '🤝', needTarget: 'ally',d: 'เดินประกบคุ้มกันเพื่อนร่วมรบที่เลือกไว้' },
    { id: 'rescue_ally',      cat: 'support',  n: 'ช่วยเหลือผู้บาดเจ็บ',   ic: '💚', needTarget: 'ally',d: 'เร่งเข้าช่วยเพื่อนที่บาดเจ็บหรือกำลังถูกล้อม' },
    { id: 'capture_obj',      cat: 'tactical', n: 'ยึดจุดยุทธศาสตร์',      ic: '🏰', needTarget: 'obj', d: 'เข้ายึดป้อมกลาง หอสังเกตการณ์ หรือจุดเสบียง' },
    { id: 'weather_stance',   cat: 'tactical', n: 'ตั้งหลักตามสภาพอากาศ',  ic: '⛈️', needTarget: null,  d: 'เคลื่อนเข้าสู้ในโซนสภาพอากาศที่เสริมสายตัวเอง' },
    { id: 'avoid_hazard',     cat: 'tactical', n: 'หลีกเลี่ยงพื้นที่เสียเปรียบ', ic: '⚠️', needTarget: null,  d: 'เลี่ยงโคลน สภาพอากาศเสียเปรียบ และวงล้อมศัตรู' },
    { id:'hunt_boss',cat:'tactical',n:'จัดการบอส/มอนสเตอร์',ic:'🐉',needTarget:null,d:'จัดการมอนสเตอร์ที่ตรวจพบ เน้นบอส หากไม่เห็นให้ค้นหาพื้นที่ยุทธศาสตร์' },
     { id:'recover_base',cat:'support',n:'กลับฐานฟื้นฟู',ic:'⛺',needTarget:null,d:'กลับฐานฝ่ายเราเพื่อฟื้น HP / Mana / Stamina แล้วกลับเข้าสู่สนามอัตโนมัติ' },
    { id: 'retreat',          cat: 'tactical', n: 'ถอนตัวและถอยทัพ',       ic: '🏃', needTarget: null,  d: 'ถอนกำลังกลับฐานอย่างปลอดภัยเพื่อรักษาชีวิต' }
  ]);
  const GW_TOWER_BOSSES7 = Object.freeze([{"k":"gobk","floor":5,"n":"ราชันกอบลินผู้สวมมงกุฎขุนนาง","sh":"orc","col":"#6a8a3a","hp":46,"atk":2.4,"sp":30,"sc":0.78,"big":true,"K":[["ค้อนราชันทุบแผ่นดิน","nova","earth",11,1.1,{"r":70,"d":0.06,"st":"stun","sd":0.8}],["ระเบิดดินปืนกอบลิน","zones","fire",13,1.4,{"n":3,"r":26,"d":0.05,"st":"burn","sd":3,"v":"bomb"}],["พุ่งชนพร้อมมงกุฎ","charge","earth",15,1,{"len":150,"w":22,"d":0.06,"st":"knock"}]],"minions":[{"k":"gob","n":"กอบลินขโมยของ","sh":"imp","col":"#5a8a3a","hp":0.7,"atk":0.8,"sp":40,"rng":0},{"k":"goba","n":"กอบลินพลธนู","sh":"imp","col":"#6a7a3a","hp":0.6,"atk":0.75,"sp":38,"rng":120},{"k":"gobt","n":"กอบลินถือคบเพลิง","sh":"imp","col":"#7a8a3a","hp":0.75,"atk":0.8,"sp":42,"rng":0},{"k":"wolf","n":"หมาป่าเงา","sh":"wolf","col":"#4a4460","hp":1,"atk":1,"sp":44,"rng":0},{"k":"cpede","n":"ตะขาบกินศพ","sh":"cpede","col":"#6a3a2a","hp":1.5,"atk":1.2,"sp":50,"rng":0},{"k":"cfly","n":"แมลงวันซากศพยักษ์","sh":"cfly","col":"#2a3a2a","hp":0.6,"atk":0.8,"sp":66,"rng":0}]},{"k":"gking","floor":10,"n":"ราชาผู้ถูกกลืน","sh":"lich","col":"#4a3a6a","hp":100,"atk":3.2,"sp":24,"sc":1,"big":true,"K":[["คลื่นเงาบัลลังก์","wave","dark",13,1.4,{"r0":40,"r1":140,"d":0.07,"st":"slow","sd":3}],["รากดำทะลวงพื้น","zones","dark",12,1.3,{"n":4,"r":24,"d":0.06,"st":"stun","sd":1,"v":"spike"}],["คำสาปกลืนชีพ","drain","dark",16,1,{"dur":4,"dps":0.025}],["กางเงาราชันย์","pull","dark",18,1.5,{"r":150,"d":0.07,"st":"stun","sd":0.5}]],"minions":[{"k":"hrider","n":"อัศวินไร้หัว","sh":"hrider","col":"#4a4a58","hp":7,"atk":2.2,"sp":42,"rng":0},{"k":"gargo","n":"การ์กอยล์","sh":"gargoyle","col":"#5a5a62","hp":2,"atk":1.4,"sp":42,"rng":0},{"k":"cult","n":"สาวกผู้บูชาหัวใจ","sh":"cultist","col":"#4a2a5a","hp":1,"atk":1.2,"sp":32,"rng":105},{"k":"cfly","n":"แมลงวันซากศพยักษ์","sh":"cfly","col":"#2a3a2a","hp":0.6,"atk":0.8,"sp":66,"rng":0},{"k":"rootb","n":"รากดำเดินได้","sh":"rootb","col":"#2a1a1a","hp":3,"atk":1.4,"sp":26,"rng":0}]},{"k":"bmq","floor":15,"n":"แม่แมงมุมเลือด","sh":"spider","col":"#6a1020","hp":90,"atk":3,"sp":30,"sc":1.05,"big":true,"K":[["พ่นใยรัด","cone","web",11,1.1,{"len":130,"ang":0.7,"d":0.04,"st":"stun","sd":1}],["ฝนพิษจากท้อง","zones","poison",13,1.3,{"n":4,"r":24,"d":0.04,"st":"poison","sd":5}],["กระโจนขย้ำ","leap","poison",15,1.2,{"r":46,"d":0.06,"st":"bleed","sd":3}]],"minions":[{"k":"spider","n":"แมงมุมเลือด","sh":"spider","col":"#8a2030","hp":0.8,"atk":0.9,"sp":38,"rng":0},{"k":"spv","n":"แมงมุมพิษ","sh":"spider","col":"#3a6a2a","hp":0.7,"atk":0.8,"sp":40,"rng":0},{"k":"flynx","n":"แมวป่าสี่ตา","sh":"lynx","col":"#6a6a5a","hp":1.3,"atk":1.35,"sp":64,"rng":0},{"k":"spl","n":"แมงมุมยักษ์","sh":"spider","col":"#4a2a3a","hp":2.6,"atk":1.4,"sp":30,"rng":0},{"k":"harpy","n":"ฮาร์ปี้ลมกรด","sh":"harpy","col":"#8a6aa8","hp":0.9,"atk":1,"sp":62,"rng":0},{"k":"bbear","n":"หมีเปลือกไม้","sh":"bear","col":"#3a2a22","hp":4.5,"atk":1.7,"sp":30,"rng":0},{"k":"satyr","n":"ซาเทอร์ขลุ่ยหลอน","sh":"satyr","col":"#4a3a3a","hp":1.6,"atk":1.1,"sp":40,"rng":120}]},{"k":"atreant","floor":20,"n":"ทรีแอนต์โบราณ","sh":"treant","col":"#3a5a2a","hp":140,"atk":3.4,"sp":18,"sc":1.15,"big":true,"K":[["รากทะลวงสี่ทิศ","cross","nature",12,1.3,{"n":4,"len":170,"w":18,"d":0.07,"st":"stun","sd":0.8}],["กระทืบพสุธา","nova","earth",14,1.4,{"r":95,"d":0.07,"st":"knock"}],["ผลไม้พิษระเบิด","zones","poison",13,1.4,{"n":4,"r":26,"d":0.05,"st":"poison","sd":5,"v":"bomb"}],["ลมหายใจสปอร์","cone","poison",16,1.2,{"len":150,"ang":0.8,"d":0.06,"st":"slow","sd":3}]],"minions":[{"k":"treant","n":"ไม้หนามเดินได้","sh":"treant","col":"#5a2e24","hp":3.2,"atk":1.8,"sp":22,"rng":0},{"k":"sboar","n":"หมูป่าเขี้ยวหิน","sh":"boar","col":"#4a3a30","hp":2.6,"atk":1.3,"sp":40,"rng":0},{"k":"wisp","n":"ดวงไฟผี","sh":"eye","col":"#7ad0c0","hp":0.6,"atk":1,"sp":38,"rng":110},{"k":"cstag","n":"กวางศพเขากิ่งไม้","sh":"stag","col":"#3a3028","hp":2.8,"atk":1.4,"sp":46,"rng":0},{"k":"satyr","n":"ซาเทอร์ขลุ่ยหลอน","sh":"satyr","col":"#4a3a3a","hp":1.6,"atk":1.1,"sp":40,"rng":120}]},{"k":"dforeman","floor":25,"n":"หัวหน้าคนงานผู้ไม่ยอมตาย","sh":"husk","col":"#5a4030","hp":95,"atk":3,"sp":28,"sc":1.05,"big":true,"K":[["ค้อนสะเทือนแนว","line","earth",11,1.2,{"len":170,"w":20,"d":0.06,"st":"stun","sd":0.8}],["หินถล่มเพดาน","zones","earth",13,1.5,{"n":4,"r":24,"d":0.06,"st":"stun","sd":0.4,"v":"rock"}],["นกหวีดกะดึก","roar","bone",18,0.9,{"r":140,"st":"slow","sd":3}]],"minions":[{"k":"dzomb","n":"คนงานซากศพผลึกงอก","sh":"husk","col":"#7a7060","hp":1.6,"atk":1.2,"sp":26,"rng":0},{"k":"kobm","n":"โคโบลด์ขุดแร่","sh":"kobold","col":"#7a5a3a","hp":0.9,"atk":1,"sp":50,"rng":0},{"k":"mrat","n":"หนูเหมือง","sh":"rat","col":"#6a5a4a","hp":0.6,"atk":0.7,"sp":46,"rng":0},{"k":"ogre","n":"ยักษ์ตาเดียวแห่งเหมือง","sh":"ogre","col":"#6a5a50","hp":5,"atk":1.8,"sp":22,"rng":0},{"k":"mgarg","n":"ทหารกลจักรคนแคระ","sh":"automa","col":"#6a6a72","hp":2.4,"atk":1.3,"sp":30,"rng":0}]},{"k":"fgolem","floor":30,"n":"โกเลมเตาหลอม","sh":"golem","col":"#8a3a1a","hp":150,"atk":3.6,"sp":18,"sc":1.3,"big":true,"K":[["ลาวาพุ่งจากพื้น","zones","fire",12,1.4,{"n":4,"r":28,"d":0.06,"st":"burn","sd":4}],["หมัดเตาหลอมพุ่งชน","charge","fire",14,1.1,{"len":180,"w":26,"d":0.08,"st":"knock"}],["คลื่นความร้อน","wave","fire",16,1.5,{"r0":35,"r1":150,"d":0.07,"st":"burn","sd":3}]],"minions":[{"k":"felem","n":"ธาตุไฟ","sh":"elem","col":"#ff7a2a","hp":1.1,"atk":1.4,"sp":30,"rng":105},{"k":"mslug","n":"ทากแมกมา","sh":"mslug","col":"#c8501a","hp":2.2,"atk":1.1,"sp":16,"rng":0},{"k":"smaw","n":"ตัวกินหินปากวงฟัน","sh":"smaw","col":"#5a5248","hp":3,"atk":1.4,"sp":26,"rng":0},{"k":"sgolem","n":"โกเลมหิน","sh":"golem","col":"#6a6460","hp":7,"atk":2.2,"sp":20,"rng":0},{"k":"ogre","n":"ยักษ์ตาเดียวแห่งเหมือง","sh":"ogre","col":"#6a5a50","hp":5,"atk":1.8,"sp":22,"rng":0}]},{"k":"bookie","floor":35,"n":"เจ้ามือบ่อนปีศาจ","sh":"demon","col":"#a03050","hp":100,"atk":3.1,"sp":30,"sc":1.05,"big":true,"K":[["ลูกเต๋าไฟลุก","zones","fire",11,1.4,{"n":3,"r":28,"d":0.06,"st":"burn","sd":3,"v":"dice"}],["ไพ่เฉือนวงกว้าง","cone","arcane",12,1,{"len":140,"ang":1,"d":0.05,"st":"bleed","sd":4}],["ทุ่มหมดหน้าตัก","nova","fire",16,1.4,{"r":80,"d":0.07,"st":"knock"}]],"minions":[{"k":"enf","n":"ผู้คุมตลาดมืด","sh":"warden","col":"#4a2a4a","hp":1.8,"atk":1.3,"sp":30,"rng":0},{"k":"cards","n":"ทหารไพ่","sh":"cards","col":"#e8e0d0","hp":1,"atk":1.1,"sp":42,"rng":0},{"k":"bassn","n":"นักฆ่าตลาดมืด","sh":"ds_assn","col":"#3a3040","hp":1.3,"atk":1.6,"sp":52,"rng":0},{"k":"dcoll","n":"ปีศาจทวงหนี้","sh":"demon","col":"#7a2a2a","hp":3.5,"atk":1.8,"sp":28,"rng":0},{"k":"merc","n":"มือหน้าไม้รับจ้าง","sh":"ds_xbow","col":"#6a5a40","hp":1.2,"atk":1.2,"sp":30,"rng":110}]},{"k":"broker","floor":40,"n":"นายตลาดผู้ชั่งวิญญาณ","sh":"merchant","col":"#c8a050","hp":160,"atk":3.7,"sp":24,"sc":1.25,"big":true,"K":[["ตาชั่งพิพากษา","pull","gold",15,1.5,{"r":160,"d":0.07,"st":"stun","sd":0.6}],["ฝนเหรียญต้องสาป","zones","gold",12,1.3,{"n":5,"r":22,"d":0.05,"st":"slow","sd":2,"v":"coin"}],["สัญญาทาสวิญญาณ","drain","gold",16,1,{"dur":4,"dps":0.025}]],"minions":[{"k":"enf","n":"ผู้คุมตลาดมืด","sh":"warden","col":"#4a2a4a","hp":1.8,"atk":1.3,"sp":30,"rng":0},{"k":"merc","n":"มือหน้าไม้รับจ้าง","sh":"ds_xbow","col":"#6a5a40","hp":1.2,"atk":1.2,"sp":30,"rng":110},{"k":"bassn","n":"นักฆ่าตลาดมืด","sh":"ds_assn","col":"#3a3040","hp":1.3,"atk":1.6,"sp":52,"rng":0},{"k":"dcoll","n":"ปีศาจทวงหนี้","sh":"demon","col":"#7a2a2a","hp":3.5,"atk":1.8,"sp":28,"rng":0},{"k":"sdrake","n":"มังกรน้อยพายุ","sh":"drake","col":"#4a6a9a","hp":3,"atk":1.6,"sp":44,"rng":95}]},{"k":"faceless","floor":45,"n":"บรรณารักษ์ไร้หน้า","sh":"flib","col":"#2a2a3a","hp":100,"atk":3.2,"sp":30,"sc":1.1,"big":true,"K":[["พายุหน้ากระดาษ","wave","ink",12,1.3,{"r0":30,"r1":130,"d":0.05,"st":"bleed","sd":3}],["อักษรผนึกขา","zones","ink",14,1.3,{"n":3,"r":24,"d":0.04,"st":"stun","sd":1,"v":"glyph"}]],"minions":[{"k":"sghost","n":"วิญญาณนักปราชญ์","sh":"scholar","col":"#a8b8d0","hp":1.1,"atk":1.1,"sp":42,"rng":0},{"k":"fbook","n":"หนังสือบินกัดได้","sh":"tomebat","col":"#7a4a30","hp":0.6,"atk":0.8,"sp":62,"rng":0},{"k":"lbans","n":"แบนชีห้องอ่าน","sh":"shriek","col":"#c8d0e8","hp":1.1,"atk":1.2,"sp":44,"rng":95},{"k":"clich","n":"ลิชผู้คัดลอก","sh":"scribe","col":"#6a5a8a","hp":2.6,"atk":1.9,"sp":30,"rng":105},{"k":"ielem","n":"ธาตุหมึก","sh":"inkel","col":"#3a2a7a","hp":3.2,"atk":1.7,"sp":32,"rng":0}]},{"k":"codex","floor":50,"n":"ตำราผู้หิวโหย","sh":"tentacle","col":"#4a2030","hp":170,"atk":3.8,"sp":22,"sc":1.35,"big":true,"K":[["หนวดหมึกแปดทิศ","cross","ink",13,1.4,{"n":8,"len":150,"w":14,"d":0.06,"st":"stun","sd":0.6}],["กลืนตัวอักษร","pull","ink",17,1.6,{"r":170,"d":0.07}],["ฝนหมึกกัดกร่อน","zones","ink",12,1.3,{"n":4,"r":26,"d":0.05,"st":"poison","sd":4}]],"minions":[{"k":"sghost","n":"วิญญาณนักปราชญ์","sh":"scholar","col":"#a8b8d0","hp":1.1,"atk":1.1,"sp":42,"rng":0},{"k":"fbook","n":"หนังสือบินกัดได้","sh":"tomebat","col":"#7a4a30","hp":0.6,"atk":0.8,"sp":62,"rng":0},{"k":"islime","n":"สไลม์หมึก","sh":"inkblob","col":"#2a2448","hp":1.5,"atk":1,"sp":34,"rng":0},{"k":"ielem","n":"ธาตุหมึก","sh":"inkel","col":"#3a2a7a","hp":3.2,"atk":1.7,"sp":32,"rng":0},{"k":"clich","n":"ลิชผู้คัดลอก","sh":"scribe","col":"#6a5a8a","hp":2.6,"atk":1.9,"sp":30,"rng":105},{"k":"lbans","n":"แบนชีห้องอ่าน","sh":"shriek","col":"#c8d0e8","hp":1.1,"atk":1.2,"sp":44,"rng":95},{"k":"itent","n":"หนวดหมึก","sh":"tentacle","col":"#2a1a40","hp":2.8,"atk":1.6,"sp":20,"rng":0}]},{"k":"ikcrab","floor":55,"n":"ราชาปูเปลือกเหล็ก","sh":"ironcrab","col":"#5a5a6a","hp":110,"atk":3.3,"sp":26,"sc":1.25,"big":true,"K":[["ก้ามบดขยี้","cone","earth",10,1,{"len":80,"ang":1.1,"d":0.07,"st":"stun","sd":1}],["ฟองน้ำแรงดัน","zones","water",12,1.3,{"n":3,"r":26,"d":0.05,"st":"slow","sd":3}],["กลิ้งกระดองพุ่ง","charge","earth",15,1.1,{"len":170,"w":30,"d":0.06,"st":"knock"}]],"minions":[{"k":"clizard","n":"มนุษย์ซาลาแมนเดอร์ถ้ำ","sh":"olm","col":"#4a6a40","hp":1.7,"atk":1.25,"sp":40,"rng":0},{"k":"lcrab","n":"ปูยักษ์ถ้ำ","sh":"skcrab","col":"#7a3a2a","hp":1.7,"atk":1.1,"sp":34,"rng":0},{"k":"sfish","n":"ปลาผีบินได้","sh":"bfish","col":"#5a7a6a","hp":0.55,"atk":0.85,"sp":72,"rng":0},{"k":"cleech","n":"ปลิงถ้ำ","sh":"leech","col":"#5a2030","hp":0.9,"atk":0.9,"sp":40,"rng":0}]},{"k":"hserp","floor":60,"n":"งูน้ำผู้หิวโหย","sh":"hydra","col":"#1a5a6a","hp":180,"atk":3.9,"sp":24,"sc":1.4,"big":true,"K":[["ลมหายใจสามหัว","cone","water",13,1.3,{"len":170,"ang":0.9,"d":0.07,"st":"poison","sd":4}],["น้ำวนดูดลึก","pull","water",17,1.6,{"r":170,"d":0.06,"st":"slow","sd":3}]],"minions":[{"k":"drown","n":"ผีจมน้ำ","sh":"drownd","col":"#4a6070","hp":2.1,"atk":1.3,"sp":30,"rng":0},{"k":"wwisp","n":"วิญญาณน้ำวน","sh":"vortex","col":"#80c0d0","hp":1.3,"atk":1.25,"sp":44,"rng":0},{"k":"cleech","n":"ปลิงถ้ำ","sh":"leech","col":"#5a2030","hp":0.9,"atk":0.9,"sp":40,"rng":0},{"k":"lnaga","n":"นาคินทะเลสาบ","sh":"naga","col":"#2a7a8a","hp":2.6,"atk":1.6,"sp":32,"rng":100},{"k":"dtent","n":"หนวดใต้น้ำ","sh":"eelmaw","col":"#1a4a5a","hp":2.8,"atk":1.6,"sp":20,"rng":0}]},{"k":"cgrif","floor":65,"n":"กริฟฟินเมฆ","sh":"griffin","col":"#d8d0c0","hp":115,"atk":3.4,"sp":30,"sc":1.25,"big":true,"K":[["พายุปีกเมฆ","wave","wind",15,1.3,{"r0":30,"r1":150,"d":0.06,"st":"knock"}]],"minions":[{"k":"gbee","n":"ผึ้งสวนยักษ์","sh":"bee","col":"#e8b030","hp":0.6,"atk":0.85,"sp":70,"rng":0},{"k":"nbird","n":"นกเข็มดูดเลือด","sh":"hbird","col":"#3a9a7a","hp":0.55,"atk":0.9,"sp":82,"rng":0},{"k":"rgnome","n":"คนแคระหินคลั่ง","sh":"gnome","col":"#7a7a70","hp":1.5,"atk":1.15,"sp":34,"rng":0},{"k":"fdfly","n":"แมลงปอคีมเลือด","sh":"dfly","col":"#3a7ab0","hp":0.85,"atk":1.05,"sp":76,"rng":0}]},{"k":"gwarden","floor":70,"n":"ผู้เฝ้าสวน","sh":"gardener","col":"#7a6a4a","hp":190,"atk":4,"sp":24,"sc":1.4,"big":true,"K":[["กรรไกรตัดกิ่งพุ่ง","charge","blood",13,1.1,{"len":180,"w":22,"d":0.07,"st":"bleed","sd":4}],["หนามกุหลาบทะลวง","cross","nature",15,1.3,{"n":4,"len":160,"w":16,"d":0.06,"st":"bleed","sd":3}]],"minions":[{"k":"hhound","n":"หมาพุ่มไม้","sh":"hedgehd","col":"#3a7a3a","hp":1.6,"atk":1.2,"sp":50,"rng":0},{"k":"ftrap","n":"ดอกไม้กินคน","sh":"flytrap","col":"#6a2a4a","hp":2.6,"atk":1.5,"sp":10,"rng":0},{"k":"tdryad","n":"นางไม้หนาม","sh":"dryad","col":"#8ac070","hp":1.8,"atk":1.2,"sp":36,"rng":0},{"k":"msunf","n":"ทานตะวันปากฟัน","sh":"sunfl","col":"#5a7a30","hp":1.8,"atk":1.2,"sp":8,"rng":140},{"k":"tmole","n":"ตัวตุ่นหนวดปลาหมึก","sh":"mole","col":"#4a3a34","hp":2.2,"atk":1.3,"sp":38,"rng":0}]},{"k":"oknt","floor":75,"n":"ผู้ถือคำสาบาน","sh":"oathk","col":"#c8c0a0","hp":120,"atk":3.5,"sp":28,"sc":1.3,"big":true,"K":[["คำสาบานแห่งดาบ","line","holy",14,1.2,{"len":170,"w":18,"d":0.06,"st":"stun","sd":0.6}]],"minions":[{"k":"rsent","n":"ทหารยามซากสนิม","sh":"gsent","col":"#5a2a2a","hp":2.6,"atk":1.2,"sp":30,"rng":0},{"k":"gbanr","n":"ธงวิญญาณ","sh":"bannr","col":"#6a1a22","hp":2.2,"atk":0.7,"sp":16,"rng":0},{"k":"cdrum","n":"มือกลองศพ","sh":"drumm","col":"#9a9a6a","hp":3.4,"atk":1,"sp":20,"rng":0},{"k":"nstlk","n":"ผู้ย่องราตรี","sh":"stalk","col":"#4a4058","hp":1.6,"atk":1.6,"sp":56,"rng":0}]},{"k":"hfort","floor":80,"n":"ป้อมปราการผู้หิวโหย","sh":"colos","col":"#6a6258","hp":200,"atk":4,"sp":14,"sc":1.5,"big":true,"K":[["ปืนใหญ่ถล่ม","zones","fire",14,1.6,{"n":5,"r":26,"d":0.06,"st":"knock","v":"bomb"}]],"minions":[{"k":"rsent","n":"ทหารยามซากสนิม","sh":"gsent","col":"#5a2a2a","hp":2.6,"atk":1.2,"sp":30,"rng":0},{"k":"tpike","n":"ทหารหอกสามร่าง","sh":"pikem","col":"#8a7a6a","hp":3.4,"atk":1.4,"sp":24,"rng":0},{"k":"cbal","n":"หน้าไม้กลจักรหกขา","sh":"balli","col":"#6a4a2e","hp":2,"atk":1.5,"sp":16,"rng":200},{"k":"tarbm","n":"ช่างวางเพลิง","sh":"tarb","col":"#4a3a34","hp":1.3,"atk":1.3,"sp":34,"rng":150},{"k":"gram","n":"สัตว์กระทุ้งประตู","sh":"ramb","col":"#5a4a3a","hp":5,"atk":1.6,"sp":30,"rng":0},{"k":"hjail","n":"ผู้คุมตะขอ","sh":"jailr","col":"#a8887a","hp":4,"atk":1.5,"sp":24,"rng":0}]},{"k":"ffac","floor":85,"n":"ผู้สะท้อนความกลัว","sh":"fface","col":"#8a98b8","hp":120,"atk":3.5,"sp":26,"sc":1.25,"big":true,"K":[["เงาความกลัว","nova","dark",15,1.3,{"r":90,"d":0.05,"st":"stun","sd":0.8}]],"minions":[{"k":"mgst","n":"ผีในกระจก","sh":"mghst","col":"#a8b8e0","hp":1.3,"atk":1.2,"sp":42,"rng":0},{"k":"pdol","n":"ตุ๊กตากระเบื้อง","sh":"pdoll","col":"#7a2a3a","hp":1.3,"atk":1,"sp":38,"rng":0},{"k":"nshd","n":"คนไร้เงา","sh":"shdls","col":"#e8e4f0","hp":2,"atk":1.2,"sp":34,"rng":0},{"k":"gpck","n":"นกยูงกระจก","sh":"peac","col":"#2a6a7a","hp":2,"atk":1,"sp":30,"rng":0}]},{"k":"omir","floor":90,"n":"กระจกต้นแบบ","sh":"gmirr","col":"#6a5a8a","hp":170,"atk":3,"sp":2,"sc":1.4,"big":true,"K":[["พายุเศษกระจก","wave","mirror",13,1.3,{"r0":30,"r1":150,"d":0.06,"st":"bleed","sd":4}],["ลำแสงสะท้อน","cross","mirror",15,1.3,{"n":4,"len":170,"w":14,"d":0.06,"st":"stun","sd":0.5}]],"minions":[{"k":"bulr","n":"พ่อบ้านไร้หน้า","sh":"butlr","col":"#2a2a30","hp":2.2,"atk":1.2,"sp":30,"rng":120},{"k":"refl","n":"ร่างสะท้อน","sh":"mirr","col":"#6a8ab0","hp":2.4,"atk":1.2,"sp":30,"rng":0},{"k":"chdl","n":"โคมระย้าคลาน","sh":"chand","col":"#c8d8e8","hp":1,"atk":1,"sp":46,"rng":0},{"k":"dnce","n":"นักเต้นคู่","sh":"dancr","col":"#4a2a5a","hp":2.6,"atk":1.3,"sp":34,"rng":0},{"k":"gsmt","n":"ช่างตีกระจกยักษ์","sh":"gbrut","col":"#9a7a6a","hp":4.5,"atk":1.6,"sp":22,"rng":0}]},{"k":"hpri","floor":95,"n":"มหาปุโรหิตลัทธิ","sh":"hprst","col":"#7a1a24","hp":125,"atk":3.5,"sp":24,"sc":1.25,"big":true,"K":[["วงเลือดบูชายัญ","zones","blood",13,1.3,{"n":3,"r":28,"d":0.06,"st":"bleed","sd":4}]],"minions":[{"k":"hkil","n":"นักฆ่าลัทธิ","sh":"hassn","col":"#3a1a24","hp":1.6,"atk":1.4,"sp":44,"rng":0},{"k":"hwor","n":"ผู้บูชาหัวใจ","sh":"hcult","col":"#6a1a24","hp":1.8,"atk":1,"sp":28,"rng":130},{"k":"cerb","n":"หมาสามหัวกระดูก","sh":"bhnd","col":"#b8ac90","hp":1.6,"atk":1.1,"sp":50,"rng":0},{"k":"dwar","n":"ม้าศึกซากศพ","sh":"dhrs","col":"#6a3a2a","hp":3.4,"atk":1.4,"sp":40,"rng":0}]},{"k":"umas","floor":100,"n":"มาสเตอร์ที่ไม่ยอมตาย","sh":"umst","col":"#4a3a5a","hp":180,"atk":3,"sp":18,"sc":1.35,"big":true,"K":[["ดาบวิญญาณมาสเตอร์","charge","dark",13,1.1,{"len":190,"w":24,"d":0.08,"st":"bleed","sd":3}],["ป่าช้าลุกขึ้น","zones","bone",12,1.3,{"n":4,"r":24,"d":0.06,"st":"stun","sd":0.8,"v":"spike"}],["เรียกวิญญาณกลับร่าง","drain","dark",17,1,{"dur":4,"dps":0.025}]],"minions":[{"k":"hdkn","n":"อัศวินไร้หัว","sh":"hdls","col":"#3a3a44","hp":3,"atk":1.5,"sp":28,"rng":0},{"k":"oskl","n":"โครงกระดูกเกราะต่างโลก","sh":"arsk","col":"#a89a7a","hp":2.6,"atk":1.2,"sp":30,"rng":0},{"k":"sarc","n":"นักธนูโครงกระดูก","sh":"skar","col":"#9a9070","hp":1.4,"atk":1.2,"sp":30,"rng":160},{"k":"ncal","n":"ผู้เรียกศพ","sh":"necr","col":"#4a5a3a","hp":1.8,"atk":1,"sp":28,"rng":120}]},{"k":"smwd","floor":105,"n":"ผู้คุมห้องอัญเชิญ","sh":"smwd","col":"#3a2a4a","hp":125,"atk":3.4,"sp":22,"sc":1.25,"big":true,"K":[["วงอักขระกักขัง","nova","arcane",14,1.3,{"r":85,"d":0.05,"st":"stun","sd":0.8}]],"minions":[{"k":"rngd","n":"ผู้พิทักษ์อักขระ","sh":"rung","col":"#5a5468","hp":3.4,"atk":1.2,"sp":22,"rng":0},{"k":"fsmn","n":"ผู้ถูกอัญเชิญที่ล้มเหลว","sh":"fsum","col":"#8a7aa0","hp":2,"atk":1.3,"sp":34,"rng":0},{"k":"chmr","n":"ไคเมรา","sh":"chim","col":"#9a7a4a","hp":3.6,"atk":1.4,"sp":34,"rng":0},{"k":"hmun","n":"โฮมุนคูลัสหลอดแก้ว","sh":"homh","col":"#c8a0a0","hp":1.5,"atk":1.2,"sp":46,"rng":0}]},{"k":"fwrk","floor":110,"n":"ผลงานชิ้นแรก","sh":"fwrk","col":"#b8907a","hp":190,"atk":3.6,"sp":20,"sc":1.4,"big":true,"K":[["กระโจนบดขยี้","leap","blood",14,1.3,{"r":56,"d":0.08,"st":"knock"}]],"minions":[{"k":"rngd","n":"ผู้พิทักษ์อักขระ","sh":"rung","col":"#5a5468","hp":3.4,"atk":1.2,"sp":22,"rng":0},{"k":"chmr","n":"ไคเมรา","sh":"chim","col":"#9a7a4a","hp":3.6,"atk":1.4,"sp":34,"rng":0},{"k":"fsmn","n":"ผู้ถูกอัญเชิญที่ล้มเหลว","sh":"fsum","col":"#8a7aa0","hp":2,"atk":1.3,"sp":34,"rng":0},{"k":"hmun","n":"โฮมุนคูลัสหลอดแก้ว","sh":"homh","col":"#c8a0a0","hp":1.5,"atk":1.2,"sp":46,"rng":0},{"k":"mngh","n":"ภูตมานาหลุด","sh":"mgho","col":"#5ab8d8","hp":1.5,"atk":1.1,"sp":38,"rng":0}]},{"k":"pace","floor":115,"n":"ผู้คุมจังหวะ","sh":"pcmk","col":"#6a2024","hp":130,"atk":3.4,"sp":20,"sc":1.3,"big":true,"K":[["จังหวะช็อก","wave","thunder",12,1.2,{"r0":30,"r1":140,"d":0.05,"st":"stun","sd":0.6}],["ชีพจรสายฟ้า","zones","thunder",13,1.2,{"n":3,"r":24,"d":0.05,"st":"stun","sd":0.4,"v":"bolt"}]],"minions":[{"k":"ckng","n":"อัศวินกระดูกอ่อน","sh":"crtk","col":"#6a3434","hp":4,"atk":1.25,"sp":22,"rng":0},{"k":"nrvt","n":"เส้นประสาทกระตุก","sh":"nerv","col":"#c8b868","hp":1.7,"atk":1.25,"sp":40,"rng":0},{"k":"hrtk","n":"หัวใจลูก","sh":"hrtl","col":"#a01c2a","hp":1.2,"atk":1,"sp":50,"rng":0},{"k":"bprt","n":"นักบวชเลือด","sh":"bprs","col":"#5a0c14","hp":1.8,"atk":1.1,"sp":26,"rng":140}]},{"k":"vent","floor":120,"n":"ห้องล่างของหัวใจ","sh":"hvnt","col":"#7a1018","hp":200,"atk":3.6,"sp":10,"sc":1.45,"big":true,"K":[["คลื่นเลือดสูบฉีด","wave","blood",12,1.3,{"r0":35,"r1":160,"d":0.07,"st":"bleed","sd":4}],["ลิ่มเลือดตกใส่","zones","blood",13,1.4,{"n":4,"r":26,"d":0.06,"st":"slow","sd":3}],["ดูดเลือดหัวใจ","pull","blood",17,1.6,{"r":170,"d":0.07}]],"minions":[{"k":"ckng","n":"อัศวินกระดูกอ่อน","sh":"crtk","col":"#6a3434","hp":4,"atk":1.25,"sp":22,"rng":0},{"k":"wbc","n":"เม็ดเลือดขาวกลายพันธุ์","sh":"wbcm","col":"#c8b8d8","hp":1.8,"atk":1.2,"sp":48,"rng":0},{"k":"hrtk","n":"หัวใจลูก","sh":"hrtl","col":"#a01c2a","hp":1.2,"atk":1,"sp":50,"rng":0},{"k":"artr","n":"งูหลอดเลือดแดง","sh":"arsn","col":"#8a1622","hp":2.4,"atk":1.25,"sp":34,"rng":0},{"k":"bprt","n":"นักบวชเลือด","sh":"bprs","col":"#5a0c14","hp":1.8,"atk":1.1,"sp":26,"rng":140}]},{"k":"forg","floor":125,"n":"ยักษ์หลอมเหล็ก","sh":"fgnt","col":"#4a4448","hp":130,"atk":3.4,"sp":18,"sc":1.3,"big":true,"K":[["ทั่งยักษ์ทุบ","nova","fire",15,1.4,{"r":90,"d":0.07,"st":"knock"}]],"minions":[{"k":"dsm","n":"ช่างตีเหล็กปีศาจ","sh":"dsmh","col":"#6a1a14","hp":2.6,"atk":1.25,"sp":24,"rng":0},{"k":"bmnr","n":"คนงานเหมืองถูกเผา","sh":"bmin","col":"#3a2a22","hp":2.2,"atk":1.2,"sp":32,"rng":0},{"k":"vglm","n":"โกเลมหินภูเขาไฟ","sh":"vgol","col":"#3a3434","hp":4.2,"atk":1.3,"sp":16,"rng":0},{"k":"slpr","n":"นักบวชกำมะถัน","sh":"sulp","col":"#c8b83a","hp":1.8,"atk":1.1,"sp":26,"rng":150}]},{"k":"ashd","floor":130,"n":"มังกรเถ้าถ่าน","sh":"adrg","col":"#3a3634","hp":200,"atk":3.6,"sp":10,"sc":1.4,"big":true,"K":[["ลมหายใจเถ้าถ่าน","cone","fire",14,1.3,{"len":190,"ang":0.8,"d":0.08,"st":"burn","sd":4}]],"minions":[{"k":"adwp","n":"ลูกมังกรเถ้า","sh":"adrk","col":"#5a5450","hp":2.4,"atk":1.2,"sp":30,"rng":110},{"k":"vglm","n":"โกเลมหินภูเขาไฟ","sh":"vgol","col":"#3a3434","hp":4.2,"atk":1.3,"sp":16,"rng":0},{"k":"rphn","n":"นกฟีนิกซ์เน่า","sh":"rphx","col":"#6a3a2a","hp":1.8,"atk":1.15,"sp":46,"rng":0},{"k":"fwf","n":"หมาป่าเปลวไฟ","sh":"fwlf","col":"#4a2418","hp":1.8,"atk":1.2,"sp":52,"rng":0},{"k":"dsm","n":"ช่างตีเหล็กปีศาจ","sh":"dsmh","col":"#6a1a14","hp":2.6,"atk":1.25,"sp":24,"rng":0}]},{"k":"hrsp","floor":135,"n":"วิญญาณฮีโร่","sh":"hspr","col":"#b8d0e8","hp":130,"atk":3.4,"sp":26,"sc":1.3,"big":true,"K":[["ฟันดาบวีรชน","line","holy",14,1.1,{"len":180,"w":20,"d":0.07,"st":"bleed","sd":3}]],"minions":[{"k":"cpld","n":"อัศวินศรัทธาถูกสาป","sh":"cpal","col":"#7a7470","hp":3,"atk":1.25,"sp":24,"rng":0},{"k":"flgr","n":"ผู้เฆี่ยนตัวเอง","sh":"flgl","col":"#8a6a58","hp":2,"atk":1.2,"sp":40,"rng":0},{"k":"bngl","n":"เทวดาปีกหัก","sh":"bang","col":"#d8d0c8","hp":1.8,"atk":1.15,"sp":44,"rng":0},{"k":"tsol","n":"ทหารรูปปั้นเฝ้าวิหาร","sh":"tgrd","col":"#c8c4bc","hp":3.6,"atk":1.25,"sp":16,"rng":0}]},{"k":"gdsb","floor":140,"n":"อ้อมแขนของเทพธิดา","sh":"gdsa","col":"#e0dcd0","hp":200,"atk":3.6,"sp":8,"sc":1.45,"big":true,"K":[["แสงพิพากษาเทพธิดา","zones","holy",14,1.4,{"n":4,"r":28,"d":0.07,"st":"stun","sd":0.6,"v":"pillar"}]],"minions":[{"k":"cpld","n":"อัศวินศรัทธาถูกสาป","sh":"cpal","col":"#7a7470","hp":3,"atk":1.25,"sp":24,"rng":0},{"k":"gmsk","n":"นักบวชหน้ากากทอง","sh":"gmpr","col":"#3a2240","hp":1.8,"atk":1.1,"sp":26,"rng":140},{"k":"bngl","n":"เทวดาปีกหัก","sh":"bang","col":"#d8d0c8","hp":1.8,"atk":1.15,"sp":44,"rng":0},{"k":"tspi","n":"ภูตวิญญาณถูกขัง","sh":"tspr","col":"#a8c8e0","hp":1.5,"atk":1.05,"sp":34,"rng":0}]},{"k":"ckkp","floor":145,"n":"ผู้เฝ้าหอนาฬิกา","sh":"ckpr","col":"#5a4a3a","hp":130,"atk":3.4,"sp":18,"sc":1.3,"big":true,"K":[["เข็มนาฬิกากวาด","cone","time",14,1.2,{"len":150,"ang":1.2,"d":0.06,"st":"slow","sd":4}]],"minions":[{"k":"twnf","n":"ชาวเมืองไร้ความทรงจำ","sh":"mlsf","col":"#5a4a3a","hp":2,"atk":1.15,"sp":28,"rng":0},{"k":"mwol","n":"นกฮูกกินความจำ","sh":"mowl","col":"#9a9aa0","hp":1.6,"atk":1.1,"sp":46,"rng":0},{"k":"lgtk","n":"ยามประตูถือโคม","sh":"lgrd","col":"#2a2a34","hp":2,"atk":1.1,"sp":24,"rng":140},{"k":"fcld","n":"เด็กไร้หน้าพันผ้าพันคอ","sh":"fchd","col":"#4a5a7a","hp":1.4,"atk":1.05,"sp":46,"rng":0}]},{"k":"fgqn","floor":150,"n":"ราชินีผู้ลืม","sh":"fqun","col":"#d8ecf8","hp":200,"atk":3.6,"sp":10,"sc":1.45,"big":true,"K":[["พายุหิมะลืมเลือน","wave","ice",15,1.4,{"r0":30,"r1":160,"d":0.07,"st":"slow","sd":4}]],"minions":[{"k":"lgtk","n":"ยามประตูถือโคม","sh":"lgrd","col":"#2a2a34","hp":2,"atk":1.1,"sp":24,"rng":140},{"k":"fzkn","n":"อัศวินต่างโลกแช่แข็ง","sh":"fknt","col":"#6a7488","hp":3.4,"atk":1.3,"sp":20,"rng":0},{"k":"mwol","n":"นกฮูกกินความจำ","sh":"mowl","col":"#9a9aa0","hp":1.6,"atk":1.1,"sp":46,"rng":0},{"k":"sflh","n":"ภูตเกล็ดหิมะ","sh":"sflk","col":"#a8d8f0","hp":1.4,"atk":1.05,"sp":34,"rng":150}]},{"k":"whnt","floor":155,"n":"นายพรานแห่งการล่าป่าเถื่อน","sh":"whtw","col":"#2a3a3a","hp":140,"atk":3.5,"sp":22,"sc":1.3,"big":true,"K":[["ห่าธนูล่าเหยื่อ","zones","wind",14,1.3,{"n":4,"r":22,"d":0.06,"st":"bleed","sd":3,"v":"arrow"}]],"minions":[{"k":"raij","n":"ไรจู","sh":"rjuw","col":"#1a2448","hp":1.8,"atk":1.2,"sp":58,"rng":0},{"k":"ntmr","n":"ไนต์แมร์","sh":"ntmw","col":"#14141c","hp":2.4,"atk":1.25,"sp":56,"rng":0},{"k":"wndg","n":"เวนดิโก","sh":"wdgw","col":"#a8a098","hp":2.2,"atk":1.25,"sp":50,"rng":0},{"k":"thbd","n":"ธันเดอร์เบิร์ด","sh":"tbdw","col":"#2a2a3a","hp":2,"atk":1.2,"sp":44,"rng":160}]},{"k":"fnrr","floor":160,"n":"เฟนริร์","sh":"fnrw","col":"#3a3a40","hp":210,"atk":3.7,"sp":20,"sc":1.45,"big":true,"K":[["กระโจนกลืนจันทร์","leap","dark",15,1.3,{"r":60,"d":0.09,"st":"knock"}]],"minions":[{"k":"wndg","n":"เวนดิโก","sh":"wdgw","col":"#a8a098","hp":2.2,"atk":1.25,"sp":50,"rng":0},{"k":"ntmr","n":"ไนต์แมร์","sh":"ntmw","col":"#14141c","hp":2.4,"atk":1.25,"sp":56,"rng":0},{"k":"vlkc","n":"วาลคิรีถูกสาป","sh":"vlkw","col":"#3a3a44","hp":2.2,"atk":1.25,"sp":46,"rng":0},{"k":"raij","n":"ไรจู","sh":"rjuw","col":"#1a2448","hp":1.8,"atk":1.2,"sp":58,"rng":0}]},{"k":"vrgc","floor":165,"n":"อัลดริก หัวหน้าองครักษ์หลวง","sh":"rgcw","col":"#5a1a24","hp":150,"atk":3.6,"sp":24,"sc":1.3,"big":true,"K":[["ฟันดาบสองมือ","cone","dark",8,1.1,{"len":90,"ang":1.2,"d":0.07}],["เรียกองครักษ์หลวง","summon","dark",13,1.4,{"species":"vrgd","n":2}]],"minions":[{"k":"vrgd","n":"องครักษ์หลวงไร้หน้า","sh":"rgdw","col":"#5a1a24","hp":3.2,"atk":1.3,"sp":28,"rng":0},{"k":"vinf","n":"ทหารราบที่ถูกหอคอยกลืน","sh":"infw","col":"#4a4450","hp":2.6,"atk":1.25,"sp":26,"rng":0},{"k":"vhwk","n":"เหยี่ยวล่าของราชสำนัก","sh":"hwkw","col":"#6a5040","hp":1.4,"atk":1.15,"sp":60,"rng":0},{"k":"vmag","n":"นักเวทราชสำนัก","sh":"cmgw","col":"#3a2a5a","hp":1.8,"atk":1.25,"sp":24,"rng":170}]},{"k":"vkng","floor":170,"n":"ราชาแห่งเวลเดรน","sh":"vkgw","col":"#c8a048","hp":230,"atk":3.9,"sp":18,"sc":1.45,"big":true,"K":[["ฟาดคทา","cone","dark",8,1.2,{"len":90,"ang":1,"d":0.08}],["พระราชโองการ","roar","dark",12,1.3,{"r":150,"sd":6}]],"minions":[{"k":"vrgd","n":"องครักษ์หลวงไร้หน้า","sh":"rgdw","col":"#5a1a24","hp":3.2,"atk":1.3,"sp":28,"rng":0},{"k":"vexc","n":"เพชฌฆาตหลวง","sh":"excw","col":"#2a2228","hp":3,"atk":1.45,"sp":24,"rng":0},{"k":"vbea","n":"หมีศึกสวมเกราะ","sh":"wbrw","col":"#5a4030","hp":4.6,"atk":1.4,"sp":22,"rng":0},{"k":"vshl","n":"แนวโล่ศพ","sh":"shlw","col":"#5a5a62","hp":4.4,"atk":1.15,"sp":16,"rng":0}]},{"k":"zrms","floor":175,"n":"มาสเตอร์ที่ไม่ยอมหยุด","sh":"rmsz","col":"#2a2440","hp":160,"atk":3.7,"sp":24,"sc":1.3,"big":true,"K":[["ลำแสงอัญเชิญ","line","arcane",8,1.1,{"len":100,"w":22,"d":0.07}],["อัญเชิญนักปีนบันได","summon","dark",12,1.4,{"species":"zclm","n":2}]],"minions":[{"k":"zclm","n":"นักปีนบันไดที่ไม่มีวันถึง","sh":"clmz","col":"#4a3e34","hp":2.8,"atk":1.3,"sp":28,"rng":0},{"k":"zgem","n":"ฝาแฝดเงาดาว","sh":"gmnz","col":"#141830","hp":2.2,"atk":1.25,"sp":30,"rng":0},{"k":"zcap","n":"แพะทะเลดวงดาว","sh":"cpgz","col":"#24305a","hp":2.4,"atk":1.25,"sp":44,"rng":0}]},{"k":"zoph","floor":180,"n":"โอฟิอูคัส ราศีที่ 13","sh":"ophz","col":"#1a2050","hp":250,"atk":4,"sp":18,"sc":1.45,"big":true,"K":[["งูดาวฉก","cone","holy",8,1.1,{"len":100,"ang":1,"d":0.08}],["งูรัด","line","holy",12,1.4,{"len":180,"w":30,"d":0.05,"st":"stun","sd":2}]],"minions":[{"k":"zcyg","n":"หงส์ดาว","sh":"cygz","col":"#1a2044","hp":1.8,"atk":1.2,"sp":52,"rng":0},{"k":"ztau","n":"กระทิงดาวเหล็ก","sh":"trsz","col":"#22284a","hp":4.8,"atk":1.45,"sp":24,"rng":0},{"k":"zand","n":"นักโทษถูกตรึงบนดาว","sh":"andz","col":"#30365a","hp":2.4,"atk":1.2,"sp":18,"rng":150},{"k":"zcas","n":"ราชินีบนบัลลังก์ดาว","sh":"csqz","col":"#2a2a50","hp":2.6,"atk":1.2,"sp":16,"rng":170}]},{"k":"ydev","floor":185,"n":"ผู้กลืนโลก","sh":"devy","col":"#1a1424","hp":170,"atk":3.8,"sp":20,"sc":1.35,"big":true,"K":[["งับ","cone","dark",8,1.1,{"len":100,"ang":1.2,"d":0.08}],["สูดกลืน","pull","dark",12,1.5,{"r":240,"d":0.05}]],"minions":[{"k":"ywrp","n":"ผีพายุทรายสี่แขน","sh":"wrpy","col":"#8a7a60","hp":2.6,"atk":1.4,"sp":32,"rng":0},{"k":"yarm","n":"ลูกเฟืองเนื้อ","sh":"army","col":"#5a5a66","hp":3.2,"atk":1.2,"sp":30,"rng":0},{"k":"yatl","n":"ผู้แบกเศษโลก","sh":"atly","col":"#6a5a50","hp":4.4,"atk":1.35,"sp":16,"rng":0}]},{"k":"yhrt","floor":190,"n":"เงาของหัวใจ","sh":"hrty","col":"#3a1020","hp":270,"atk":4.1,"sp":14,"sc":1.5,"big":true,"K":[["หัวใจในอกเต้น","nova","blood",6,1,{"r":160,"d":0.03,"st":"slow","sd":2}]],"minions":[{"k":"yatl","n":"ผู้แบกเศษโลก","sh":"atly","col":"#6a5a50","hp":4.4,"atk":1.35,"sp":16,"rng":0},{"k":"yele","n":"อสูรศึกหน้ากากเหล็ก","sh":"eley","col":"#4a3a4a","hp":5.6,"atk":1.5,"sp":18,"rng":0},{"k":"yrex","n":"ปากยักษ์เดินได้","sh":"rexy","col":"#5a3438","hp":5.2,"atk":1.5,"sp":28,"rng":0},{"k":"ycml","n":"หนอนปากวงทราย","sh":"cmly","col":"#b08a5a","hp":3,"atk":1.3,"sp":30,"rng":220}]},{"k":"qkpr","floor":195,"n":"ผู้เฝ้าคนแรก","sh":"kprw","col":"#2a2428","hp":180,"atk":3.9,"sp":20,"sc":1.4,"big":true,"K":[["ทุบบัลลังก์","nova","dark",8,1.2,{"r":110,"d":0.06}],["คำสั่งผู้เฝ้า","nova","dark",12,1.4,{"r":260,"d":0,"st":"stun","sd":1}]],"minions":[{"k":"qshd","n":"ทูตโล่ทอง","sh":"shdw","col":"#d8b050","hp":3.2,"atk":1.2,"sp":30,"rng":0},{"k":"qcen","n":"ผู้แกว่งกระถางไฟ","sh":"cenw","col":"#6a5a7a","hp":1.4,"atk":1.1,"sp":34,"rng":0},{"k":"qjdg","n":"ผู้พิพากษาปากแยก","sh":"jdgw","col":"#d8d0c0","hp":5.2,"atk":1.5,"sp":28,"rng":0},{"k":"qchn","n":"ผู้ล่ามโซ่","sh":"chnw","col":"#9a8a80","hp":5,"atk":1.3,"sp":16,"rng":0}]},{"k":"qslp","floor":200,"n":"สิ่งที่หลับอยู่ในยอดหอคอย","sh":"slpw","col":"#e8e2d6","hp":290,"atk":4.2,"sp":12,"sc":1.6,"big":true,"K":[["ลมหายใจ","nova","holy",7,1.5,{"r":220,"d":0.03,"st":"knock"}],["ปีกไร้ร่าง","summon","wind",15,1.5,{"n":2,"species":"qwng"}]],"minions":[{"k":"qwng","n":"ปีกไร้ร่าง","sh":"wngw","col":"#ece4d0","hp":2.6,"atk":1.4,"sp":32,"rng":0},{"k":"qtrn","n":"ผู้แบกบัลลังก์","sh":"trnw","col":"#8a7a6a","hp":4.4,"atk":1.35,"sp":16,"rng":0},{"k":"qlnc","n":"ทหารหอกแสง","sh":"lncw","col":"#ece6d8","hp":4.6,"atk":1.4,"sp":26,"rng":0},{"k":"qeye","n":"ตาวงล้อ","sh":"eyew","col":"#d8b050","hp":3,"atk":1.3,"sp":30,"rng":240},{"k":"qjdg","n":"ผู้พิพากษาปากแยก","sh":"jdgw","col":"#d8d0c0","hp":5.2,"atk":1.5,"sp":28,"rng":0}]}]);
  const CMD_MAP = Object.freeze(Object.fromEntries(COMMANDS.map(c => [c.id, c])));
  const VALID_COMMANDS = new Set([...COMMANDS.map(c => c.id),'activate_aura']);
  const GW_AURA8=Object.freeze({"war":{"n":"ปลุกพลังสงคราม","c":"#ff5a3a","minG":0,"v":[3,4,5,6.5,8,10,12.5,15,18,22,27],"dur":null,"cd":null},"arc":{"n":"ห้วงมนตรา","c":"#a070ff","minG":0,"v":[3,4,5,6.5,8,10,12.5,15,18,22,27],"dur":null,"cd":null},"bul":{"n":"ปราการเหล็ก","c":"#c8d0e0","minG":0,"v":[3,4,5,6.5,8,10,12.5,15,18,22,27],"dur":null,"cd":null},"vit":{"n":"ลมหายใจชีวิต","c":"#5ae08a","minG":0,"v":[3,4,5,6.5,8,10,12.5,15,18,22,27],"dur":null,"cd":null},"kng":{"n":"ราชันสงคราม","c":"#ffb03a","minG":0,"v":[2.1,2.8,3.5,4.6,5.6,7,8.8,10.5,12.6,15.4,18.9],"dur":null,"cd":null},"god":{"n":"อำนาจเทพ","c":"#fff0a0","minG":0,"v":[1.5,2,2.5,3.3,4,5,6.3,7.5,9,11,13.5],"dur":null,"cd":null},"rea":{"n":"สายตามัจจุราช","c":"#ff3a6a","minG":0,"v":[2,2.5,3,4,5,6,7.5,9,11,13,15],"dur":null,"cd":null},"sto":{"n":"จังหวะพายุ","c":"#7ae8ff","minG":0,"v":[3,4,5,6.5,8,10,12,14,17,21,25],"dur":null,"cd":null},"spr":{"n":"น้ำพุชีวา","c":"#3ad0a0","minG":0,"v":[0.3,0.4,0.5,0.6,0.75,0.9,1.1,1.35,1.6,2,2.5],"dur":null,"cd":null},"aeg":{"n":"ม่านพิทักษ์","c":"#7ab0ff","minG":0,"v":[5,6.5,8,10,12,14.5,17,20,24,29,35],"dur":null,"cd":null},"sha":{"n":"เงาพริ้ว","c":"#b8b8d8","minG":0,"v":[2,2.5,3,4,5,6,7.5,9,10.5,12.5,15],"dur":null,"cd":null},"roc":{"n":"ผิวหินผา","c":"#c89a6a","minG":0,"v":[3,4,5,6.5,8,10,12,14,17,21,25],"dur":null,"cd":null},"thn":{"n":"เกราะหนาม","c":"#d85a6a","minG":3,"v":[4,5,6,8,10,12,14.5,17,19.5,22,25],"dur":null,"cd":25},"frz":{"n":"เยือกแข็ง","c":"#66e0ff","minG":3,"v":[3,4,5,6,7.5,9,10.5,12,14,16,18],"dur":30,"cd":28},"psn":{"n":"หมอกพิษ","c":"#6ee84a","minG":3,"v":[2,2.5,3,4,5,6.5,8,9.5,11,12.5,14],"dur":60,"cd":25},"vam":{"n":"แวมไพร์","c":"#c81d4e","minG":4,"v":[2,2.5,3,3.5,4,5,6.5,7.5,9,10.5,12],"dur":null,"cd":30},"cur":{"n":"คำสาปอ่อนแรง","c":"#8e54e9","minG":4,"v":[4,5,6,7,8,10,12,14,16,18,20],"dur":30,"cd":32},"dec":{"n":"ผู้ล่อลวง","c":"#e066ff","minG":4,"v":[12,14,16,18,20,24,28,32,36,40,45],"dur":10,"cd":35},"inf":{"n":"เพลิงนรก","c":"#ff6420","minG":5,"v":[4,5,6,7,7.5,8,10.5,13,16,19,22],"dur":30,"cd":38},"thh":{"n":"ค้อนสายฟ้า","c":"#ffe44a","minG":5,"v":[8,9,10,11,13,15,19,23,28,33,38],"dur":10,"cd":45},"bsk":{"n":"นักรบคลั่ง","c":"#ff1e3c","minG":6,"v":[10,12,13,15,16,18,20,25,30,36,42],"dur":60,"cd":50},"exe":{"n":"ผู้พิพากษา","c":"#ff2a55","minG":6,"v":[8,9,10,11,12,13,15,20,26,32,38],"dur":45,"cd":45},"chr":{"n":"ห้วงเวลา","c":"#4ef0ff","minG":7,"v":[8,9,10,11,12,14,16,18,22,27,32],"dur":20,"cd":55},"sol":{"n":"แสงตะวัน","c":"#ffbe30","minG":7,"v":[8,9,10,11,12,13,14,16,21,27,34],"dur":30,"cd":55},"und":{"n":"จิตไม่ยอมแพ้","c":"#fff6d6","minG":8,"v":[5,5,6,6,7,7,8,9,10,15,20],"dur":10,"cd":60},"aby":{"n":"อเวจี","c":"#d840ff","minG":9,"v":[4,5,6,7,8,9,10,11,12.5,14,18],"dur":45,"cd":60}});
  const auraVal8=(t,g,lv)=>Math.round(GW_AURA8[t].v[g]*(1+.04*((lv|1)-1))*100)/100;
  const auraDuration8=(t,g)=>GW_AURA8[t].dur||60+g*12;
  const auraCooldown8=(t,g,lv)=>{const a=GW_AURA8[t];return a.cd?Math.round(Math.max(15,a.cd-Math.max(0,g-a.minG)*.5-((lv|1)-1)*.3)*60):Math.round((20-g*.8-((lv|1)-1)*.2)*60);};
  function equippedAura8(save,h){const t=h?.au,o=save?.au22?.own?.[t],d=GW_AURA8[t];if(!d||!o)return null;const g=clamp(o.g|0,0,10);if(g<d.minG)return null;return {t,g,lv:clamp(o.lv|0||1,1,10),cdUntil:Math.max(0,num(save.au22.cd?.[t]))};}


  const GW_DIALOG_R5={"low":{"lazy":["{X}! ถอยมาพักกับข้าเร็ว","{X} อย่าเพิ่งตายนะ ข้าขี้เกียจแบก","เฮ้ {X} เลือดเหลือนิดเดียวแล้ว!","{X} กินยาซะ เร็วเข้า","ถอยมา {X} ข้ายืนแทนให้... แป๊บเดียวนะ"],"loot":["{X}! ยาในกระเป๋ายังมีไม่ใช่เหรอ ใช้สิ!","{X} ถอยเร็ว! ข้ายังไม่ได้ทวงเงินเจ้าเลย","อย่าตายนะ {X} เจ้ายังติดหนี้ข้าอยู่!","{X} เลือดจะหมดแล้ว ระวังหน่อยสิ!","{X} ตายไปของในกระเป๋าเสียดายแย่ ถอยมา!"],"care":["{X}! ถอยมาข้างหลังข้า!","{X} อดทนไว้ ข้ากำลังไป!","ไม่นะ {X}! ใครก็ได้ช่วย {X} ที!","{X} อย่าฝืน! ถอยก่อน!","ข้าจะไม่ปล่อยให้ {X} เป็นอะไร!"],"wild":["{X}! ถอยไป ตัวนั้นข้าจัดการเอง!","ใครทำ {X}! ออกมาเจอข้า!","{X} อย่าเพิ่งล้ม ยังสนุกไม่พอ!","หลีกไป {X}! ให้ข้าลุยแทน!","{X} เลือดเหลือแค่นั้น ยังจะสู้อีก? ข้าชอบ!"],"creep":["{X} เลือดออกเยอะจัง... ฮิๆ","อุ๊ย {X} ใกล้ตายแล้ว","{X}... อย่าเพิ่งตายตอนข้าไม่ได้มองนะ","สีหน้า {X} ตอนนี้สวยดี","{X} ถ้าจะตาย ตายให้ข้าดูใกล้ๆ นะ ฮิๆ"],"fear":["{X}!? ไม่นะ อย่าตาย!","{X} ถอยมา! ข้า... ข้าจะคุ้มกัน... มั้ง","{X} เลือดเยอะมาก! ใครก็ได้ช่วยที!","ถ้า {X} ล้ม คนต่อไปก็คือข้า!","{X} หนีเถอะ! หนีมาด้วยกัน!"],"lead":["{X} ถอยไปแนวหลัง! นี่คำสั่ง!","คุ้มกัน {X}! ใครว่างไปช่วย!","{X} ใช้ยาเดี๋ยวนี้!","{X} พักก่อน ข้าจะยืนแทนตำแหน่งเจ้าเอง","อย่าเสียคนเพิ่ม! ช่วย {X}!"],"proud":["{X} อ่อนแอจริง ถอยไปซะ","ถอยไป {X} อย่ามาเกะกะข้า","เฮอะ {X} แค่นี้ก็จะตายแล้วหรือ","{X} ไปหลบหลังข้าซะ ข้าจะโชว์ให้ดู","ข้าไม่ช่วยหรอกนะ {X}... ก็ได้ ถอยมา"],"solo":["{X} ถอย","{X}... ข้าคุ้มกันเอง","อย่าฝืน {X}","{X} ใช้ยา","...{X} ระวังซ้าย"]},"down":{"lazy":["{X}!? ไม่... ตื่นสิ!","{X}... ทำไมต้องเป็นเจ้า","ไม่จริงน่า {X}...","ข้าน่าจะตื่นเร็วกว่านี้... {X}","{X} ล้มแล้ว! ทุกคนระวัง!"],"loot":["{X}!... ของของเจ้า ข้าจะเก็บรักษาไว้ให้","{X} ล้มแล้ว! ถอยเร็ว ไม่คุ้มที่จะตายตาม!","บ้าเอ๊ย {X}...","{X}... ข้ายังไม่ได้คืนเงินเจ้าเลย","ไม่นะ {X}! แล้วใครจะแบกของต่อ"],"care":["{X}!!! ไม่นะ!","{X}... ข้าขอโทษ ข้าช่วยไม่ทัน","ไม่! {X}! ลืมตาสิ!","{X}... ข้าจะปกป้องคนที่เหลือแทนเจ้า","ทุกคนอย่าแตกแถว! {X}..."],"wild":["{X}!! ใครทำ! ออกมา!","พวกแกฆ่า {X}! ตายไปให้หมด!","{X}... ข้าจะล้างแค้นให้เอง!","ไม่ให้อภัย! {X}!","ร้อยตัวแลกกับ {X} ยังไม่พอ!"],"creep":["{X} ไม่ขยับแล้ว... ฮิๆ","อ้าว {X} ตายแล้วหรือ","{X} หลับตาไม่สนิทเลยนะ","หนึ่งคนน้อยลง... {X}","น่าเสียดาย {X} ข้ายังไม่ได้เล่นด้วยเลย"],"fear":["{X}!? ไม่... ไม่นะ!","{X} ตายแล้ว! เราต้องหนี!","ขนาด {X} ยังตาย แล้วข้าล่ะ!","{X}... ข้าทำอะไรไม่ได้เลย","ไม่! ไม่! {X}!"],"lead":["{X} ล้ม! ปิดช่องว่างเดี๋ยวนี้!","{X}... ข้าจะรายงานมาสเตอร์ด้วยตัวเอง","อย่าเสียขวัญ! {X} ไม่ได้ตายเปล่า!","ปิดแนว! อย่าให้ใครตายตาม {X}!","{X}... ภารกิจนี้ข้าจะทำให้สำเร็จแทนเจ้า"],"proud":["{X}... ไม่น่าอ่อนแอขนาดนี้","เฮอะ {X} ข้าบอกแล้วให้อยู่ใกล้ข้า","{X} ล้มแล้ว... น่าเสียดาย เจ้าก็พอใช้ได้","บังอาจ! ใครทำ {X}!","{X}... ข้ายอมรับว่าเจ้าสู้ได้ไม่เลว"],"solo":["...{X}","{X}...","(ก้มหน้า) {X}","จะไม่ลืม {X}","...ไปสบายนะ {X}"]},"wx":{"rain":{"lazy":["ฝนตก... นอนฟังเสียงฝนดีกว่า","เปียกหมดแล้ว ไม่อยากขยับ"],"loot":["ฝนตก ของในกระเป๋าเปียกหมด!","ฝนชะดินแบบนี้ อาจเจอเหรียญฝังอยู่"],"care":["ทุกคนหลบฝนก่อน เดี๋ยวไม่สบาย","ผ้าห่มยังแห้งอยู่ ใครหนาวมาเอา"],"wild":["ฝนตกแล้วไง เลือดก็ล้างง่ายดี!","ฝนแบบนี้แหละ ข้าชอบ!"],"creep":["เสียงฝนกลบเสียงฝีเท้า... ฮิๆ","ฝนสีแดงคงสวยกว่านี้"],"fear":["ฝนตกหนักแบบนี้ มองไม่เห็นอะไรเลย","ฟ้าร้อง! ...แค่ฟ้าร้องใช่ไหม"],"lead":["ฝนตก คนยิงไกลระวังพลาดเป้า","รักษาไฟไว้อย่าให้ดับ"],"proud":["ฝนทำเสื้อข้าเสียทรงหมด","ทำไมข้าต้องมาเปียกกับพวกนี้"],"solo":["...ฝน","(ยืนนิ่งกลางฝน)"]},"fog":{"lazy":["หมอกหนาจัง ไม่มีใครเห็นข้าแอบนอน ดี","หมอกแบบนี้ นอนต่ออีกนิดได้"],"loot":["หมอกหนาแบบนี้ ใครหยิบอะไรก็ไม่มีใครเห็น","ซ่อนของในหมอกได้สบาย"],"care":["อย่าเดินห่างกันนะ หมอกหนามาก","จับมือกันไว้ เดี๋ยวหลง"],"wild":["ออกมาจากหมอกเลย! ข้ารออยู่!","หมอกแค่นี้ ข้าฟังเสียงก็รู้ตำแหน่ง"],"creep":["ในหมอก... ไม่มีใครเห็นข้าทำอะไร ฮิๆ","หมอกสวยดี เหมือนวิญญาณลอยอยู่"],"fear":["มีอะไรอยู่ในหมอกแน่ๆ!","ข้ามองไม่เห็นมือตัวเองเลย..."],"lead":["หมอกหนา ระวังการซุ่มโจมตี","ทุกคนอยู่ในระยะสายตากันไว้"],"proud":["หมอกบังรัศมีของข้าหมด","หมอกน่ารำคาญ"],"solo":["...ฟังเสียง","หมอก ระวัง"]},"storm":{"lazy":["พายุแบบนี้ไม่มีใครอยากออกไปไหนหรอก","ลมแรงจนนอนไม่หลับ"],"loot":["พายุพัดของปลิวหมดแล้ว!","เต็นท์จะปลิว ของข้าอยู่ข้างใน!"],"care":["ยึดเต็นท์ไว้! ระวังเด็กๆ ด้วย","อยู่ใกล้กันไว้ พายุแรงมาก"],"wild":["ฮ่าๆ! พายุ! ข้าชอบ!","ฟ้าผ่าแบบนี้ เหมือนเสียงกลองศึก!"],"creep":["ฟ้าแลบส่องหน้าพวกเจ้าดูน่ากลัวดี ฮิๆ","พายุพาเสียงกรีดร้องมาด้วย"],"fear":["ฟ้าผ่า! ฟ้าผ่า!","พายุแบบนี้ หอคอยจะพังไหม..."],"lead":["พายุแรง ทุกคนอย่าแยกกัน","เตรียมรับมือ พายุทำให้เราช้าลง"],"proud":["พายุก็หยุดข้าไม่ได้","ลมพัดผมข้ายุ่งหมด"],"solo":["...ลมแรง","(ดึงเสื้อคลุมไว้แน่น)"]},"snow":{"lazy":["หนาวจัง... ขอซุกผ้าห่มก่อน","หิมะตก ยิ่งไม่อยากลุก"],"loot":["หิมะกลบของที่ตกไว้หมดแล้ว","ข้าเจออะไรวาวๆ ใต้หิมะ"],"care":["ใครหนาวมานั่งใกล้ไฟ","ข้าแบ่งผ้าพันคอให้นะ"],"wild":["หนาวแค่นี้ วิ่งสักรอบก็หาย!","หิมะขาวๆ เปื้อนเลือดแล้วสวยกว่า!"],"creep":["หิมะเก็บรอยเท้าไว้ชัดดี... ฮิๆ","ศพในหิมะไม่เน่าเร็วนะ"],"fear":["มือข้าแข็งจนถืออาวุธไม่ได้","หนาว... หนาวมาก..."],"lead":["หิมะทำให้เหนื่อยเร็ว ประหยัดแรงไว้","ผลัดกันเข้ามาผิงไฟ"],"proud":["ข้าไม่เหมาะกับอากาศเย็นแบบนี้","หิมะเปื้อนรองเท้าข้า"],"solo":["...เย็น","(ปัดหิมะออกจากไหล่)"]},"blood":{"lazy":["จันทร์สีแดง... นอนไม่หลับเลยคืนนี้","ดวงจันทร์น่ากลัวจัง ขอนอนคลุมโปง"],"loot":["จันทร์เลือด มอนดุขึ้น ของดรอปก็น่าจะดีขึ้นด้วย","คืนแบบนี้ต้องมีของหายากแน่"],"care":["ไม่ต้องกลัว ข้าอยู่ตรงนี้","คืนนี้อยู่ใกล้กันไว้นะทุกคน"],"wild":["จันทร์เลือด! คืนแห่งการล่า!","ข้ารู้สึกเลือดเดือด!"],"creep":["จันทร์สวยที่สุดที่ข้าเคยเห็น... ฮิๆ","คืนนี้ใครจะตายบ้างนะ"],"fear":["ดวงจันทร์... เป็นสีเลือด!","คืนนี้เราตายแน่..."],"lead":["จันทร์เลือด มอนจะดุขึ้น ทุกคนระวัง","รักษาขวัญกำลังใจไว้!"],"proud":["ดวงจันทร์ยังต้องเป็นสีแดงเพื่อต้อนรับข้า","ข้าไม่กลัวลางร้ายหรอก"],"solo":["...จันทร์แดง","คืนนี้ยาว"]}},"win":{"lazy":["ชนะแบบไม่ต้องออกแรงเลย","ชนะแล้ว ขอนอนได้ยัง"],"loot":["ชนะ! จ่ายมาเลย!","ของเจ้าเป็นของข้าแล้ว!"],"care":["ฮ่าๆ ข้าชนะ สนุกดีนะ","ข้าโชคดีเฉยๆ"],"wild":["ฮ่า! ข้าชนะ! มาอีกตา!","ใครยังกล้าท้าข้าอีก!"],"creep":["ฮิๆ ข้าชนะ... เจ้าต้องให้ข้าเล่นด้วย","หน้าตอนแพ้ของเจ้าสวยดี"],"fear":["ข้าชนะ!? จริงเหรอ!?","ข...ข้าชนะ!"],"lead":["ดี ข้าชนะ ฝึกต่อนะ","เกมดี"],"proud":["ก็แน่ล่ะ","เจ้าคิดว่าจะชนะข้าได้หรือ"],"solo":["...ชนะ","(ยิ้มมุมปาก)"]},"lose":{"lazy":["แพ้ก็แพ้ ไปนอนละ","ข้าขี้เกียจออกแรง เลยแพ้"],"loot":["ไม่! เงินข้า!","ขอแก้มืออีกตา!"],"care":["ยินดีด้วยนะ","เจ้าเก่งจริงๆ"],"wild":["ไม่ยอม! อีกตา!","ข้าแค่ออมแรงไว้!"],"creep":["ฮิๆ... จำไว้นะ","ไม่เป็นไร... วันหลังข้าเอาคืน"],"fear":["ข้าบอกแล้วว่าไม่เก่ง...","อย่าเยาะเย้ยข้านะ"],"lead":["เจ้าเก่ง ยอมรับ","บทเรียนที่ดี"],"proud":["เจ้าโกง!","ข้าแค่ให้เจ้าชนะ"],"solo":["...แพ้","(พยักหน้ายอมรับ)"]},"thank":{"lazy":["ขอบใจ {X} ทีนี้ขอนอนได้ไหม","{X} เจ้านี่ใจดีจัง","สบายขึ้นเยอะ ขอบใจนะ {X}","{X} ฮีลอีกนิดสิ ข้ายังขี้เกียจขยับ"],"loot":["ขอบใจ {X} ฟรีใช่ไหม","{X} ประหยัดยาข้าไปขวดนึงเลย","ขอบใจ {X} ข้าจะนับเป็นหนี้... บางส่วน","ดีมาก {X} ไม่ต้องเสียเงินซื้อยาแล้ว"],"care":["ขอบคุณนะ {X}","{X} ขอบคุณมาก ข้าจะสู้ต่อ","ขอบคุณ {X} ระวังตัวด้วยนะ","{X} มือเจ้าอบอุ่นจัง ขอบคุณ"],"wild":["ฮ่า! ขอบใจ {X} ลุยต่อได้!","{X} พอแล้ว ข้าไปฆ่าต่อละ!","เต็มแล้ว! ขอบใจ {X}!","{X} ฮีลข้าบ่อยๆ ข้าจะฆ่าให้หมด!"],"creep":["ฮิๆ ขอบใจ {X} ข้าจะได้เล่นต่อ","{X} ใจดีจัง... อยากรู้ว่าเลือดเจ้าสีอะไร","ขอบใจ... {X}","{X} ซ่อมของเล่นให้ข้าแล้ว ฮิๆ"],"fear":["{X}! ขอบคุณ ขอบคุณ!","{X} เจ้าคือผู้ช่วยชีวิตข้า!","ขอบคุณ {X}... ข้านึกว่าจะตายแล้ว","อย่าไปไหนนะ {X} อยู่ใกล้ข้าไว้"],"lead":["ขอบใจ {X} กลับเข้าแนวได้","{X} ทำได้ดี ขอบใจ","ได้แรงคืนแล้ว ขอบใจ {X}","ขอบใจ {X} ดูแลคนอื่นต่อด้วย"],"proud":["ก็ควรอยู่แล้ว {X}","{X} ช้าไปหน่อยนะ","ฮึ... ใช้ได้ {X}","{X} ข้าไม่ได้ขอ... แต่ก็ดี"],"solo":["...ขอบใจ {X}","ขอบใจ","(พยักหน้าให้ {X})","ช่วยได้มาก {X}"]},"trait":{"loyal":["ข้าจะรับใช้มาสเตอร์จนลมหายใจสุดท้าย"],"psycho":["…รายต่อไปจะเป็นใครดีนะ ฮึๆ","เลือดสีแดงสวยดีนะ"],"sadist":["พวกอ่อนแอนี่น่ารำคาญจริง"],"coward":["อย่าสังเวยข้าเลยนะ…","ข้าแค่อยากกลับบ้าน"],"lazy":["ขอนอนอีกห้านาที…","งานอีกแล้วเหรอ"],"greed":["เหรียญพวกนั้นควรเป็นของข้า"],"amb":["สักวันข้าจะอยู่เหนือทุกคน"],"cheerful":["วันนี้ก็สู้ๆ นะทุกคน!"],"gloomy":["……"],"proud":["ระดับต่ำอย่าเข้ามาใกล้ข้า"],"kind":["ทุกคนต้องรอดไปด้วยกัน"],"jealous":["ทำไมเขาถึงได้ระดับสูงกว่าข้า…"],"paranoid":["มีคนจ้องข้าอยู่… ข้ารู้"],"fanatic":["มาสเตอร์คือทุกสิ่ง!"],"traitor":["รออีกนิดเดียว…"],"glutton":["หิวอีกแล้ว…"],"hero":["ข้าจะปกป้องทุกคนเอง"],"brave":["หอคอยชั้นต่อไป มาเลย!"],"thief":["ไม่มีใครเห็นใช่ไหม…"],"berserk":["อยากฟันอะไรสักอย่าง!"],"cold":["ทุกอย่างคือการคำนวณ"],"genius":["ข้าคิดวิธีทำงานให้เร็วขึ้นได้แล้ว"],"lucky":["ดวงข้ายังดีอยู่"],"calm":["ใจเย็นไว้ก่อน"],"pacifist":["ขออย่าให้มีใครต้องตายอีก"],"liar":["ข้าไม่ได้ทำนะ จริงๆ"],"cunning":["แผนการดำเนินไปด้วยดี"],"vengeful":["ข้าไม่เคยลืม…"],"dil":["งานยังไม่เสร็จ ต้องรีบ"],"aggr":["มองหน้าหาเรื่องเหรอ!"]}};
  const CMD_SPEECH = {
    lead:  { accepted: ['รับทราบคำสั่งมาสเตอร์!', 'จัดแนวทันที ตามแผน!', 'เพื่อกิลด์และมาสเตอร์!'], hesitant: ['รับทราบ... แต่สถานการณ์ตึงมือนัก', 'จะพยายามคุมแนวให้ได้'], partial: ['ข้าจะปรับตำแหน่งเล็กน้อยให้ปลอดภัยขึ้น'], refused: ['ขออภัยมาสเตอร์ แผนนั้นเสี่ยงเกินไปสำหรับแนวรบ'] },
    wild:  { accepted: ['ฮ่าๆ ลุยเลย!', 'ได้เวลาละเลงเลือด!', 'ใครขวางข้าบดให้หมด!'], hesitant: ['ชิ... ก็ได้ จะลองทำตามดู', 'น่าเบื่อชะมัด แต่ยอมก็ได้'], partial: ['ข้าทำครึ่งเดียว ที่เหลือข้าขอซัดมันก่อน!'], refused: ['ไม่ถอยเว้ย! ศัตรูอยู่ตรงหน้าจะให้หนีได้ไง!', 'สั่งคนอื่นไป ข้าจะสู้ตรงนี้!'] },
    care:  { accepted: ['ข้าจะปกป้องทุกคนเอง!', 'ไม่ต้องห่วง ข้าไปเดี๋ยวนี้!', 'จะดูแลเพื่อนร่วมรบให้ดีที่สุด'], hesitant: ['ขอข้าดูเพื่อนที่เจ็บก่อนนะ...', 'หวังว่าทุกคนจะปลอดภัย'], partial: ['ข้าไปช่วยเพื่อนตรงนี้ก่อนแล้วจะตามไป!'], refused: ['ข้าทิ้งเพื่อนที่กำลังจะล้มไม่ได้หรอกมาสเตอร์!'] },
    fear:  { accepted: ['ร...รับทราบ ข้าจะระวังตัวเต็มที่!', 'ตกลง แต่ขออย่าให้ข้าอยู่หน้าสุดนะ...'], hesitant: ['มันอันตรายมากเลยนะมาสเตอร์...', 'มือข้าสั่นไปหมดแล้ว...'], partial: ['ข้าจะแอบดูอยู่ห่างๆ แทนแล้วกัน'], refused: ['ไม่เอา! ข้าไม่อยากตายตรงนั้น!', 'ศัตรูเยอะเกินไป ข้าขอถอยก่อน!'] },
    creep: { accepted: ['หึ... น่าสนุกดีนี่', 'เหยื่ออยู่ทางนั้นสินะ ฮิๆ'], hesitant: ['ถ้าคุ้มค่า ข้าก็ทำให้ได้...'], partial: ['ข้าจะเลือกจังหวะลงมือของข้าเอง'], refused: ['คำสั่งน่าเบื่อ... ข้าล่าเหยื่อของข้าเองดีกว่า'] },
    loot:  { accepted: ['จัดไป! จบศึกนี้ขอโบนัสด้วยนะ', 'ทางนั้นมีจุดเสบียงใช่ไหม ไปเลย!'], hesitant: ['เสี่ยงไปหน่อยนะ จะคุ้มเหรอ?'], partial: ['ขอแวะเก็บจังหวะได้เปรียบก่อนนะ'], refused: ['ไม่คุ้มเสี่ยง ข้าไม่เอาด้วยหรอก'] },
    proud: { accepted: ['คำสั่งสมเหตุสมผล ข้าจะจัดการเอง', 'ดูฝีมือของข้าไว้ให้ดี'], hesitant: ['อย่ามาสั่งบ่อยนัก ข้ารู้ว่าต้องทำอะไร'], partial: ['ข้าจะทำในแบบที่สง่างามกว่านั้น'], refused: ['ระดับข้าไม่จำเป็นต้องทำตามคำสั่งต่ำชั้นแบบนั้น'] },
    lazy:  { accepted: ['เฮ้อ... ก็ได้ ไปเดี๋ยวนี้แหละ', 'รีบๆ จบจะได้พักสักที'], hesitant: ['ไกลจัง... ต้องเดินไปตรงนั้นจริงๆ เหรอ'], partial: ['ขอเดินช้าๆ ออมแรงหน่อยนะ'], refused: ['เหนื่อยจะตายอยู่แล้ว ขอนั่งพักแนวหลังดีกว่า'] },
    solo:  { accepted: ['...รับทราบ', '...เข้าใจแล้ว'], hesitant: ['...กำลังประเมินสถานการณ์'], partial: ['...ข้าจะปรับเส้นทางเอง'], refused: ['...ไม่เหมาะกับสถานการณ์นี้'] }
  };

  // ---------- 3. Deterministic PRNG & Hash ----------
  function mulberry32(seed) {
    let a = seed >>> 0;
    const next=function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.state=()=>a>>>0;next.restore=v=>{a=v>>>0;};return next;
  }
  function fnv1a(s) {
    s = String(s);
    let x = 2166136261;
    for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
    return x >>> 0;
  }
  function b95Roll(x, n, a, b) {
    x ^= Math.imul(n, 0x9e3779b9);
    x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
    x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
    return a + Math.floor(((x ^ (x >>> 16)) >>> 0) / 4294967296 * (b - a + 1));
  }

  // ---------- 4. Authoritative Server-Side B95 + SRFX + Gear/Rune/Pet/Aura/GSK Validator ----------
  const RUNE_RBON = [0.3, 0.6, 1.0, 1.6, 2.5, 4.0, 7.0, 11.0, 16.0, 22.0, 30.0];
  const GSK_STEP = {
    patk: ['stat', 'patk', 1.5], matk: ['stat', 'matk', 1.5], hp: ['stat', 'hp', 2.0],
    pdef: ['stat', 'pdef', 1.5], mdef: ['stat', 'mdef', 1.5], all: ['all', '', 1.0],
    aspd: ['res', 'aspd', 1.2], dodge: ['res', 'dodge', 1.0], parry: ['res', 'parry', 1.0],
    hrec: ['res', 'hrec', 2.0], crit: ['res', 'crit', 1.0], cdmg: ['res', 'cdmg', 3.0],
    pen: ['pen', 'pen', 1.5], cdr: ['res', 'cdr', 1.2],
    poi: ['elres', 'poi', 2.0], fire: ['elres', 'fire', 2.0], cold: ['elres', 'cold', 2.0],
    bld: ['elres', 'bld', 2.0], stun: ['elres', 'stun', 1.5], fear: ['elres', 'fear', 2.0]
  };

  function b95GearPct(value) {
    const v = num(value);
    return rd(v <= 30 ? v : 30 + (v - 30) * 0.50);
  }
  function b95WeaponValue(it) {
    const up = 1 + num(it.ek ?? 0.05) * num(it.up);
    return rd(b95GearPct(num(it.v) / up) * up);
  }
  function b95Flat(it, weaponPct) {
    const o = { pa: 0, ma: 0, pd: 0, md: 0, hp: 0, atk: 0 };
    if (!it) return o;
    const g = clamp(it.g | 0, 0, 10);
    const x = fnv1a('I/' + (it.roll95 ?? it.id ?? 0) + '/' + it.k + '/' + (it.tw || '') + '/' + (it.wt || it.at || it.ct || ''));
    if (it.k === 'w') {
      const rn = Array.isArray(it.rn) ? it.rn.reduce((s, i) => s + (RUNE_RBON[i | 0] || 0), 0) : 0;
      o.atk = rd(b95Roll(x, 1, 8 + 4 * g, 10 + 5 * g) * (1 + (num(weaponPct) + num(it.weaponPct) + rn) / 100));
    } else if (it.k === 'a') {
      const mode = b95Roll(x, 1, 0, 2);
      if (mode === 2) { o.pd = b95Roll(x, 2, 2 + g, 3 + g); o.md = b95Roll(x, 3, 2 + g, 3 + g); }
      else o[mode ? 'md' : 'pd'] = b95Roll(x, 2, 4 + 2 * g, 7 + 2 * g);
    } else if (it.k === 'c') {
      const t = ({ ring: 'atk', ear: 'md', neck: 'hp', brace: 'pd', belt: 'hp' })[it.ct] || 'hp';
      o[t] = b95Roll(x, 1, 2 + g, 4 + g) * (t === 'hp' ? 5 : 1);
    }
    return o;
  }

  function computeSRFX(weapon) {
    const o = {};
    if (!weapon) return o;
    const list = [];
    if (weapon.ws && SRK[weapon.ws.k]) list.push([weapon.ws.k, clamp(weapon.ws.g | 0, 0, 10)]);
    if (Array.isArray(weapon.sr)) {
      for (const s of weapon.sr) {
        const parts = String(s).split('|');
        if (SRK[parts[0]]) list.push([parts[0], clamp((+parts[1]) | 0, 0, 10)]);
      }
    }
    for (const [k, g] of list) {
      const T = SRK[k];
      const x = o[k] || (o[k] = { c: 0, v: 0 });
      if (T.c) x.c = Math.min(k === 'dodge' ? 40 : 75, x.c + T.c[g]);
      if (T.v) x.v = k === 'stun' ? Math.max(x.v, T.v[g]) : (x.v + T.v[g]);
    }
    if (o.dodge) o.dodge.v = Math.min(40, o.dodge.v);
    for (const k in o) { o[k].c = rd(o[k].c); o[k].v = rd(o[k].v); }
    return o;
  }

  const GW_B95_TABLES = {"H":{"rookie":{"hp":1},"elder":{"hp":3.2},"worker":{"hp":1.6},"artisan":{"spd":4,"hp":3.2},"trainee":{"patk":1,"matk":1},"weapon":{"patk":3,"matk":3},"sage":{"matk":3,"mdef":2},"legend":{"patk":4,"matk":4,"hp":2},"climber":{"pdef":7,"mdef":7},"slayer":{"patk":4,"matk":4},"guardian":{"pdef":6,"hp":2,"mdef":3},"killer":{"patk":3,"loy":-0.05},"demon":{"patk":6,"matk":6,"loy":-0.1},"thief":{"spd":6},"lover":{"hp":3,"loy":0.1},"devoted":{"hp":2,"loy":0.08},"reborn":{"hp":3},"phoenix":{"hp":6,"pdef":11,"mdef":11},"underdog":{"patk":5,"matk":5,"hp":2},"knight":{"pdef":4,"mdef":4},"revenant":{"hp":4,"pdef":5,"mdef":5},"hundred":{"patk":2,"pdef":2},"unbeaten":{"patk":6,"matk":6,"hp":4},"towerlg":{"patk":8,"matk":8,"pdef":5,"mdef":5,"hp":5},"handprod":{"spd":8,"hp":6},"coach":{"patk":3,"matk":3,"pdef":1,"mdef":1},"ironman":{"pdef":5,"mdef":5,"hp":5},"shadowhand":{"spd":10,"hp":0.8},"lbwarden":{"pdef":5,"mdef":5,"hp":3},"reaper2":{"patk":8,"matk":4,"loy":-0.15},"deathless":{"hp":10,"pdef":16,"mdef":16},"denier":{"hp":5,"pdef":8,"mdef":8},"legendset":{"pdef":6,"mdef":6,"hp":4},"exwear":{"patk":5,"matk":5,"hp":3},"eternalloy":{"loy":0.12,"hp":3},"lifelong":{"hp":6.2,"loy":0.12},"skillmaster":{"patk":3,"matk":5,"mdef":2},"beyondskill":{"patk":6,"matk":6,"hp":3},"oldsoul":{"hp":5.6,"loy":0.06},"chosen":{"patk":8,"matk":8,"pdef":8,"mdef":8,"hp":8},"bp_h0":{"hp":-1,"pdef":1},"bp_h1":{"patk":1},"bp_h2":{"patk":2,"hp":1},"bp_h3":{"pdef":2,"mdef":2},"bp_h4":{"hp":3,"pdef":2},"bp_h5":{"patk":3,"matk":3},"bp_h6":{"patk":3,"matk":3,"hp":2},"bp_h7":{"patk":4,"matk":4,"pdef":2,"mdef":2},"bp_h8":{"patk":4,"matk":4,"pdef":3,"mdef":3,"hp":3},"bp_h9":{"patk":5,"matk":5,"pdef":4,"mdef":4,"hp":4},"bp_h10":{"patk":6,"matk":6,"pdef":5,"mdef":5,"hp":5},"ht_f1":{"hp":1},"ht_f2":{"patk":1},"ht_f3":{"matk":1},"ht_f4":{"pdef":1,"poi":2},"ht_f5":{"mdef":1,"fear":3},"ht_e1":{"patk":1.5,"hp":1},"ht_e2":{"matk":1.5,"mdef":1},"ht_e3":{"crit":1,"patk":1},"ht_e4":{"aspd":1.5,"dodge":1},"ht_e5":{"poi":4,"xpoi":1},"ht_d1":{"patk":2,"crit":1.5},"ht_d2":{"pdef":2,"fire":5},"ht_d3":{"cdmg":4,"aspd":2},"ht_d4":{"hp":2.5,"regen":0.3},"ht_d5":{"stun":4,"xstn":1.5},"ht_c1":{"patk":2.5,"pdef":2},"ht_c2":{"matk":3,"cdr":2},"ht_c3":{"mdef":2.5,"cold":7},"ht_c4":{"parry":2.5,"bld":6},"ht_c5":{"xcur":2,"xpoi":2,"hp":2},"ht_b1":{"patk":3,"matk":3,"hp":2},"ht_b2":{"bdmg":4,"crit":2},"ht_b3":{"pdef":3.5,"boss":3.5},"ht_b4":{"dodge":3,"aspd":3,"xslw":2.5},"ht_b5":{"xref":2.5,"hrec":4,"hp":2.5},"ht_a1":{"patk":4,"pdef":3,"hp":3},"ht_a2":{"matk":4.5,"cdr":3.5,"xmbn":3},"ht_a3":{"crit":3.5,"cdmg":8},"ht_a4":{"fire":8,"cold":8,"poi":8,"mdef":3},"ht_a5":{"regen":0.6,"xund":3,"xexp":3},"ht_s1":{"patk":5,"matk":5,"hp":3},"ht_s2":{"bdmg":6,"boss":5,"pdef":3},"ht_s3":{"aspd":4.5,"crit":4,"xpen":3.5},"ht_s4":{"pdef":5,"mdef":5,"parry":4},"ht_s5":{"stun":8,"bld":10,"xcur":3.5,"xlst":3.5},"ht_ss1":{"patk":6,"matk":6,"cdmg":10},"ht_ss2":{"pdef":6,"mdef":6,"dodge":4.5},"ht_ss3":{"bdmg":8,"xthk":4,"xshd":4},"ht_ss4":{"hp":6,"regen":1,"hrec":8},"ht_ss5":{"xref":4.5,"xcrt":4.5,"xbrk":4},"ht_sss1":{"patk":7,"matk":7,"hp":5,"crit":4.5},"ht_sss2":{"pdef":7,"mdef":7,"boss":7,"parry":5},"ht_sss3":{"aspd":6,"cdr":6,"dodge":5},"ht_sss4":{"bdmg":10,"cdmg":14,"xinv":5},"ht_sss5":{"poi":12,"fire":12,"cold":12,"stun":10,"xexp":5},"ht_sp1":{"patk":8,"matk":8,"pdef":5,"mdef":5,"hp":5},"ht_sp2":{"boss":9,"bdmg":11,"xpen":5.5,"xshd":5.5},"ht_sp3":{"cdr":7.5,"aspd":7,"crit":5.5},"ht_sp4":{"hp":8,"regen":1.4,"bld":14,"xcur":5.5,"xref":5.5},"ht_sp5":{"patk":7.5,"matk":7.5,"cdmg":18,"xcrt":5.5},"ht_ex1":{"patk":9,"matk":9,"pdef":7,"mdef":7,"hp":7},"ht_ex2":{"bdmg":14,"boss":11,"crit":6.5,"cdmg":20},"ht_ex3":{"hp":9,"regen":1.8,"hrec":12,"xund":6,"xexp":6},"ht_ex4":{"aspd":8,"cdr":8,"dodge":6.5,"parry":6.5},"ht_ex5":{"xref":6,"xcur":6,"xstn":6,"xpen":6,"xbrk":6}},"M":{"novice":{"hp":0.5},"summoner":{"hp":1.2},"archsummoner":{"hp":3.4},"climber":{"pdef":2,"mdef":2},"conqueror":{"patk":4,"matk":4,"hp":3},"tyrant":{"patk":3,"loy":-0.05},"saint":{"hp":2,"loy":0.08},"tycoon":{"hp":2},"judge":{"spd":5,"pdef":2},"watcher":{"spd":4,"mdef":2},"reaper":{"sac":5,"matk":2},"architect":{"spd":3,"hp":2},"protector":{"hp":3,"pdef":8,"mdef":8},"collector":{"patk":3,"matk":3,"hp":1.2},"veteran":{"loy":0.05,"hp":3.6},"forgemaster":{"pdef":3,"hp":0.8},"necromancer":{"hp":3,"pdef":6,"mdef":6},"gate10":{"hp":1},"half100":{"hp":2,"pdef":1,"mdef":1},"summit":{"patk":3,"matk":3,"hp":3},"soulcount":{"mdef":5,"pdef":3},"armslord":{"patk":2},"beastkeep":{"hp":2.2},"zookeeper":{"hp":1.8},"army100":{"hp":1.2},"army200":{"hp":4},"famous":{"patk":2,"matk":2},"arenaking":{"patk":4,"matk":4,"pdef":2,"mdef":2},"sacking":{"sac":8,"matk":3},"grandsmith":{"pdef":5,"mdef":3,"hp":1.2},"mythsummon":{"hp":6.2},"timeless":{"loy":0.08,"hp":6.4},"eternal":{"patk":6,"matk":6,"pdef":6,"mdef":6,"hp":6},"bp_m0":{"pdef":-1,"patk":1},"bp_m1":{"hp":1},"bp_m2":{"patk":1,"matk":1},"bp_m3":{"pdef":2,"mdef":1},"bp_m4":{"patk":2,"matk":2,"hp":1},"bp_m5":{"patk":2,"matk":2,"pdef":2,"mdef":2},"bp_m6":{"patk":3,"matk":3,"hp":2},"bp_m7":{"patk":3,"matk":3,"pdef":2,"mdef":2,"hp":2},"bp_m8":{"patk":4,"matk":4,"pdef":3,"mdef":3,"hp":2},"bp_m9":{"patk":4,"matk":4,"pdef":3,"mdef":3,"hp":4},"bp_m10":{"patk":5,"matk":5,"pdef":4,"mdef":4,"hp":4},"mt_f1":{"hp":1},"mt_f2":{"pdef":1},"mt_f3":{"patk":0.8,"matk":0.8},"mt_f4":{"mdef":1},"mt_f5":{"poi":2,"fear":2},"mt_e1":{"hp":1.5,"pdef":1},"mt_e2":{"matk":1.5,"mdef":1},"mt_e3":{"patk":1.5,"aspd":1},"mt_e4":{"hrec":2.5,"regen":0.2},"mt_e5":{"poi":4,"fire":3},"mt_d1":{"patk":2,"matk":2},"mt_d2":{"pdef":2,"mdef":2},"mt_d3":{"crit":1.5,"cdr":1.5},"mt_d4":{"dodge":1.5,"cold":5},"mt_d5":{"fear":6,"xpoi":1.5,"xslw":1.5},"mt_c1":{"patk":2.5,"hp":2.5},"mt_c2":{"crit":2,"cdmg":5},"mt_c3":{"pdef":2.5,"mdef":2.5,"boss":2.5},"mt_c4":{"matk":2.5,"xstn":2,"xmbn":2},"mt_c5":{"aspd":2.5,"parry":2,"bld":5},"mt_b1":{"patk":3,"matk":3,"hp":2},"mt_b2":{"pdef":3,"mdef":3,"xbkl":3},"mt_b3":{"bdmg":4.5,"boss":3.5},"mt_b4":{"regen":0.5,"hrec":5,"xcur":2.5},"mt_b5":{"xref":2.5,"xpen":2.5,"stun":5},"mt_a1":{"patk":3.5,"matk":3.5,"pdef":2.5},"mt_a2":{"crit":3,"cdmg":8},"mt_a3":{"cdr":3.5,"aspd":3,"mdef":3},"mt_a4":{"hp":4,"boss":4.5,"xexp":3},"mt_a5":{"fire":8,"cold":8,"xlst":3,"xbrk":3},"mt_s1":{"patk":4.5,"matk":4.5,"hp":3},"mt_s2":{"bdmg":6,"crit":3.5,"xthk":3.5},"mt_s3":{"pdef":4.5,"mdef":4.5,"parry":3.5},"mt_s4":{"dodge":3.5,"aspd":4,"xinv":3.5},"mt_s5":{"poi":10,"bld":10,"xcur":4,"xund":3.5},"mt_ss1":{"patk":5,"matk":5,"pdef":3.5,"mdef":3.5},"mt_ss2":{"bdmg":7.5,"cdmg":12,"xshd":4},"mt_ss3":{"cdr":5,"crit":4,"xmbn":4,"xstn":4},"mt_ss4":{"hp":5.5,"regen":0.9,"boss":6},"mt_ss5":{"dodge":4.5,"hrec":8,"xref":4.5},"mt_sss1":{"patk":6,"matk":6,"hp":4.5,"boss":6.5},"mt_sss2":{"aspd":5.5,"cdr":5.5,"xpen":4.5,"xcrt":4.5},"mt_sss3":{"pdef":6,"mdef":6,"parry":4.5,"xbrk":4.5},"mt_sss4":{"bdmg":9,"crit":4.5,"xexp":4.5,"xlst":4.5},"mt_sss5":{"poi":12,"fire":12,"cold":12,"stun":9},"mt_sp1":{"patk":7,"matk":7,"pdef":5,"mdef":5,"hp":5},"mt_sp2":{"crit":5.5,"cdmg":15,"xinv":5,"xund":5},"mt_sp3":{"cdr":7,"aspd":6.5,"hrec":10,"xcur":5},"mt_sp4":{"bdmg":11,"boss":8,"xref":5,"xpen":5},"mt_sp5":{"hp":7,"regen":1.3,"dodge":5.5,"parry":5.5},"mt_ex1":{"patk":8,"matk":8,"pdef":6.5,"mdef":6.5,"hp":6.5},"mt_ex2":{"crit":6,"cdmg":18,"aspd":7,"cdr":7},"mt_ex3":{"bdmg":13,"boss":10,"regen":1.5,"hrec":12},"mt_ex4":{"poi":15,"fire":15,"cold":15,"stun":12,"bld":15,"fear":15},"mt_ex5":{"xref":6,"xcur":6,"xstn":6,"xpen":6,"xbrk":6,"xexp":6}},"talents":{"1":{"atk":0.0225},"2":{"all":0.02},"3":{"def":0.021},"4":{"atk":0.1875},"5":{"crit":0.01},"6":{"spd":0.02},"7":{"atk":0.015,"def":0.014},"8":{"atk":0.03,"def":0.028},"9":{"atk":0.03,"def":0.028},"10":{"dodge":0.02},"11":{"crit":0.025,"atk":0.0375,"def":0.035},"12":{"atk":0.0375},"13":{"exec":0.35,"atk":0.2625},"14":{"boss":0.03,"atk":0.0225},"15":{"matk":0.0195},"16":{"matk":0.0065},"17":{"atk":0.06,"def":0.056},"18":{"atk":0.06,"def":0.056},"19":{"def":0.035},"20":{"def":0.021},"21":{"crit":0.0125},"22":{"all":0.02},"23":{"atk":0.0225,"def":0.021},"24":{"atk":0.0225,"matk":0.0195},"25":{"heal":0.04,"hp":0.026},"26":{"atk":0.0375},"27":{"def":0.021},"28":{"atk":0.03},"29":{"all":0.02},"30":{"atk":0.1125},"31":{"shield":0.03,"hp":0.0195},"32":{"heal":0.03,"hp":0.0195},"33":{"heal":0.04,"hp":0.026},"34":{"def":0.028},"35":{"mNight":0.04,"spd":0.02},"36":{"mDay":0.03,"atk":0.0225},"37":{"mStorm":0.03,"crit":0.015},"38":{"atk":0.045},"39":{"def":0.042},"40":{"spd":0.25},"41":{"hp":0.0195},"42":{"atk":0.03,"def":0.028},"43":{"crit":0.02,"atk":0.03},"44":{"atk":0.06,"def":0.056},"45":{"atk":0.0225},"46":{"atk":0.03},"47":{"matk":0.0975},"48":{"spd":0.02},"49":{"mTower":0.025,"atk":0.0188,"def":0.0175},"50":{"mLobby":0.04,"def":0.028},"51":{"mWave":0.03,"atk":0.0225},"52":{"mArena":0.025,"crit":0.0125},"53":{"atk":0.0375},"54":{"atk":0.0375},"55":{"atk":0.0375},"56":{"atk":0.0375,"spd":0.025},"57":{"atk":0.0375},"58":{"teamDef":0.01,"dodge":0.01},"59":{"atk":0.0225,"spd":0.015},"60":{"def":0.028,"spd":0.02},"61":{"all":0.02},"62":{"atk":0.0375},"63":{"def":0.021,"mdef":0.021},"64":{"atk":0.0225,"def":0.021},"65":{"def":0.105},"66":{"foodSave":0.05},"67":{"foodSave":0.05,"prod":0.05,"job":"store"},"68":{"prod":0.05,"surv":0.03,"job":"inn"},"69":{"prod":0.04,"job":"mine"},"70":{"prod":0.01,"smith":0.01,"job":"smith"},"71":{"prod":0.04,"job":"restaurant"},"72":{"prod":0.04,"job":"store"},"73":{"gold":0.04,"prod":0.04,"job":"lobby"},"74":{"prod":0.04,"surv":0.024,"job":"inn"},"75":{"surv":0.03,"noSick":0,"peace":0.03},"76":{"loot":0.03,"expSpd":0.03},"77":{"loot":0.03},"78":{"fishSpd":0.04,"fishRar":0.04},"79":{"gold":0.03},"80":{"xp":0.04},"81":{"xp":0.05},"82":{"gold":0.04},"83":{"peace":0.06},"84":{"peace":0.1},"85":{"surv":0.1,"noSick":0},"86":{"prod":0.0375},"87":{"prod":0.0375},"88":{"loot":0.04,"carry":0.04},"89":{"loy":0.06},"90":{"gold":0.15,"prod":0.15,"job":"lobby","peace":0.15},"91":{"loot":0.02},"92":{"prod":0.04,"job":"mine"},"93":{"prod":0.04,"job":"mine"},"94":{"loot":0.02},"95":{"gold":0.05},"96":{"gold":0.1,"prod":0.1,"job":"lobby"},"97":{"gold":0.02},"98":{"xp":0.03},"99":{"loot":0.01},"100":{"xp":0.05,"grow":0.05},"101":{"atk":0.045},"102":{"crit":0.03},"103":{"def":0.042},"104":{"atk":0.2625},"105":{"atk":0.06},"106":{"atk":0.135},"107":{"atk":0.0525},"108":{"atk":0.045},"109":{"lifesteal":0.03,"atk":0.0225},"110":{"matk":0.039},"111":{"spd":0.04},"112":{"atk":0.0112},"113":{"atk":0.15,"def":0.14},"114":{"atk":0.075,"def":0.07},"115":{"atk":0.075,"def":0.07},"116":{"atk":0.075,"matk":0.065,"def":0.07},"117":{"dodge":0.05},"118":{"def":0.042,"hp":0.039},"119":{"atk":0.0525,"def":0.049},"120":{"pierce":0.06,"atk":0.045,"def":0.042},"121":{"atk":0.045,"matk":0.039,"def":0.042,"mdef":0.042},"122":{"atk":0.06},"123":{"crit":0.05},"124":{"exec":0.3,"atk":0.225},"125":{"shield":0.06,"hp":0.039},"126":{"heal":0.07,"hp":0.0455},"127":{"def":0.042,"spd":0.03},"128":{"atk":0.075},"129":{"atk":0.075},"130":{"atk":0.075},"131":{"atk":0.075,"spd":0.05},"132":{"mTower":0.05,"all":0.05},"133":{"mWave":0.06,"atk":0.045,"hp":0.039},"134":{"mArena":0.05,"crit":0.025,"spd":0.025},"135":{"mLobby":0.07,"atk":0.0525,"def":0.049},"136":{"def":0.084},"137":{"all":0.06},"138":{"hp":0.1625},"139":{"boss":0.08,"atk":0.06},"140":{"atk":0.1125},"141":{"atk":0.1875,"hp":0.1625},"142":{"teamAtk":0.025,"atk":0.0188},"143":{"teamDef":0.03,"atk":0.0225,"def":0.021},"144":{"reflect":0.06,"atk":0.045},"145":{"atk":0.015,"matk":0.013},"146":{"cdr":0.08},"147":{"crit":0.03,"atk":0.045},"148":{"atk":0.0525,"matk":0.0455,"mdef":0.049},"149":{"atk":0.0525},"150":{"mStorm":0.08,"atk":0.06},"151":{"mStorm":0.06,"heal":0.06,"def":0.042,"hp":0.039},"152":{"atk":0.1875,"def":0.175},"153":{"killHeal":0.04,"matk":0.026,"hp":0.026},"154":{"atk":0.0525},"155":{"matk":0.039,"spd":0.03},"156":{"spd":0.15},"157":{"pierce":0.03,"def":0.021},"158":{"atk":0.045},"159":{"crit":0.03},"160":{"atk":0.0525,"def":0.049},"161":{"atk":0.075,"spd":0.05},"162":{"matk":0.0455,"hp":0.0455},"163":{"atk":0.06,"matk":0.052,"hp":0.052},"164":{"atk":0.06,"def":0.056},"165":{"dodge":0.03},"166":{"foodSave":0.1},"167":{"prod":0.12,"surv":0.072,"job":"inn"},"168":{"prod":0.08,"job":"mine"},"169":{"prod":0.025,"smith":0.025,"job":"smith","noBreak":0.08},"170":{"prod":0.08,"job":"restaurant"},"171":{"prod":0.08,"job":"store"},"172":{"gold":0.08,"prod":0.08,"job":"lobby"},"173":{"prod":0.08,"surv":0.048,"job":"inn","peace":0.08},"174":{"surv":0.08,"noSick":0},"175":{"loot":0.06,"expSpd":0.06},"176":{"fishSpd":0.08,"fishRar":0.04},"177":{"gold":0.07,"loot":0.07},"178":{"xp":0.08},"179":{"xp":0.12},"180":{"gold":0.08},"181":{"auraProd":0.04},"182":{"surv":0.2,"noSick":0},"183":{"prod":0.08,"job":"mine"},"184":{"potDup":0.06},"185":{"gold":0.04,"loot":0.04},"186":{"peace":0.15},"187":{"carry":0.08},"188":{"loy":0.12},"189":{"prod":0.06,"surv":0.036,"job":"inn","loot":0.06,"expSpd":0.06},"190":{"loot":0.05},"191":{"loot":0.04},"192":{"loot":0.02},"193":{"xp":0.08,"idleXp":2},"194":{"gold":0.1},"195":{"prod":0.01,"smith":0.01,"job":"smith","enh":0.01},"196":{"peace":0.2},"197":{"buffDur":0.1},"198":{"prod":0.07,"job":"mine"},"199":{"loot":0.1,"noAmbush":0.1},"200":{"xp":0.1,"grow":0.1},"201":{"atk":0.09},"202":{"crit":0.05,"atk":0.075,"def":0.07},"203":{"crit":0.05},"204":{"atk":0.165},"205":{"atk":0.0825},"206":{"atk":0.075},"207":{"lifesteal":0.05,"atk":0.0375},"208":{"matk":0.065},"209":{"atk":0.09,"spd":0.06},"210":{"atk":0.015},"211":{"atk":0.1875,"def":0.175},"212":{"atk":0.12,"def":0.112},"213":{"atk":0.12,"def":0.112},"214":{"atk":0.12,"def":0.112,"spd":0.08},"215":{"dodge":0.08,"hp":0.052},"216":{"def":0.07,"hp":0.065},"217":{"atk":0.0825,"def":0.077},"218":{"pierce":0.1,"atk":0.075,"def":0.07},"219":{"atk":0.075,"matk":0.065,"def":0.07,"mdef":0.07},"220":{"atk":0.09},"221":{"crit":0.08,"atk":0.12},"222":{"exec":0.35,"atk":0.2625},"223":{"shield":0.1,"hp":0.065},"224":{"heal":0.11,"hp":0.0715},"225":{"def":0.056,"hp":0.052,"spd":0.04},"226":{"atk":0.1125},"227":{"atk":0.1125},"228":{"atk":0.1125},"229":{"atk":0.1125,"spd":0.075},"230":{"mTower":0.08,"all":0.08},"231":{"mWave":0.1,"atk":0.075,"hp":0.065},"232":{"mArena":0.08,"crit":0.04,"spd":0.04},"233":{"mLobby":0.11,"atk":0.0825,"def":0.077},"234":{"def":0.154},"235":{"all":0.1},"236":{"hp":0.1625},"237":{"boss":0.12,"atk":0.09},"238":{"atk":0.165},"239":{"atk":0.225,"hp":0.195},"240":{"teamAtk":0.04,"atk":0.03},"241":{"teamDef":0.05,"atk":0.0375,"def":0.035},"242":{"reflect":0.1,"atk":0.075},"243":{"atk":0.0263,"matk":0.0228},"244":{"cdr":0.12},"245":{"crit":0.05,"atk":0.075},"246":{"atk":0.0825,"matk":0.0715,"mdef":0.077},"247":{"atk":0.0825},"248":{"mStorm":0.12,"atk":0.09},"249":{"mDay":0.1,"heal":0.1,"def":0.07,"hp":0.065},"250":{"atk":0.2625,"def":0.245},"251":{"killHeal":0.06,"matk":0.039,"hp":0.039},"252":{"atk":0.0825},"253":{"matk":0.065,"spd":0.05},"254":{"spd":0.15},"255":{"pierce":0.04,"def":0.028},"256":{"atk":0.075},"257":{"crit":0.05},"258":{"atk":0.0825,"def":0.077},"259":{"atk":0.105,"spd":0.07},"260":{"matk":0.0715,"hp":0.0715},"261":{"atk":0.09,"matk":0.078,"hp":0.078},"262":{"atk":0.09,"def":0.084},"263":{"dodge":0.05},"264":{"atk":0.0675},"265":{"hp":0.13},"266":{"foodSave":0.15},"267":{"prod":0.18,"surv":0.108,"job":"inn"},"268":{"prod":0.12,"job":"mine"},"269":{"prod":0.04,"smith":0.04,"job":"smith","noBreak":0.12},"270":{"prod":0.12,"job":"restaurant"},"271":{"prod":0.12,"job":"store"},"272":{"gold":0.12,"prod":0.12,"job":"lobby"},"273":{"prod":0.12,"surv":0.072,"job":"inn","peace":0.12},"274":{"surv":0.12,"noSick":0},"275":{"loot":0.1,"expSpd":0.1},"276":{"fishSpd":0.12,"fishRar":0.06},"277":{"gold":0.11,"loot":0.11},"278":{"xp":0.12},"279":{"xp":0.18},"280":{"gold":0.12},"281":{"auraProd":0.06},"282":{"surv":0.3,"noSick":0},"283":{"prod":0.12,"job":"mine"},"284":{"potDup":0.1},"285":{"gold":0.07,"loot":0.07},"286":{"peace":0.25},"287":{"carry":0.12},"288":{"loy":0.18},"289":{"prod":0.1,"surv":0.06,"job":"inn","loot":0.1,"expSpd":0.1},"290":{"loot":0.08},"291":{"loot":0.06},"292":{"loot":0.03},"293":{"xp":0.13,"idleXp":3},"294":{"prod":0.1125},"295":{"prod":0.015,"smith":0.015,"job":"smith","enh":0.015},"296":{"peace":0.35},"297":{"buffDur":0.18},"298":{"prod":0.11,"job":"mine"},"299":{"loot":0.18,"noAmbush":0.18},"300":{"xp":0.15,"grow":0.15},"301":{"atk":0.12},"302":{"crit":0.07,"atk":0.105,"def":0.098},"303":{"crit":0.07},"304":{"atk":0.21},"305":{"atk":0.1125},"306":{"atk":0.105},"307":{"lifesteal":0.07,"atk":0.0525},"308":{"matk":0.091},"309":{"atk":0.12,"spd":0.08},"310":{"atk":0.0188},"311":{"atk":0.2625,"def":0.245},"312":{"atk":0.165,"def":0.154},"313":{"atk":0.165,"def":0.154},"314":{"atk":0.165,"def":0.154,"spd":0.11},"315":{"dodge":0.11,"hp":0.0715},"316":{"def":0.098,"hp":0.091},"317":{"atk":0.1125,"def":0.105},"318":{"pierce":0.14,"atk":0.105,"def":0.098},"319":{"atk":0.105,"matk":0.091,"def":0.098,"mdef":0.098},"320":{"atk":0.12},"321":{"crit":0.11,"atk":0.165},"322":{"exec":0.35,"atk":0.2625},"323":{"shield":0.14,"hp":0.091},"324":{"heal":0.15,"hp":0.0975},"325":{"def":0.07,"hp":0.065,"spd":0.05},"326":{"atk":0.15},"327":{"atk":0.15},"328":{"atk":0.15},"329":{"atk":0.15,"spd":0.1},"330":{"mTower":0.11,"all":0.11},"331":{"mWave":0.14,"atk":0.105,"hp":0.091},"332":{"mArena":0.11,"crit":0.055,"spd":0.055},"333":{"mLobby":0.15,"atk":0.1125,"def":0.105},"334":{"def":0.224},"335":{"all":0.14},"336":{"hp":0.1625},"337":{"boss":0.16,"atk":0.12},"338":{"atk":0.225},"339":{"atk":0.2625,"hp":0.2275},"340":{"teamAtk":0.06,"atk":0.045},"341":{"teamDef":0.08,"atk":0.06,"def":0.056},"342":{"reflect":0.14,"atk":0.105},"343":{"atk":0.0375,"matk":0.0325},"344":{"cdr":0.16},"345":{"crit":0.07,"atk":0.105},"346":{"atk":0.1125,"matk":0.0975,"mdef":0.105},"347":{"atk":0.1125},"348":{"mStorm":0.16,"atk":0.12},"349":{"mStorm":0.14,"heal":0.14,"def":0.098,"hp":0.091},"350":{"atk":0.3375,"def":0.315},"351":{"killHeal":0.08,"matk":0.052,"hp":0.052},"352":{"atk":0.1125},"353":{"matk":0.091,"spd":0.07},"354":{"spd":0.15},"355":{"pierce":0.05,"def":0.035},"356":{"atk":0.105},"357":{"crit":0.07},"358":{"atk":0.1125,"def":0.105},"359":{"atk":0.135,"spd":0.09},"360":{"matk":0.0975,"hp":0.0975},"361":{"atk":0.12,"matk":0.104,"hp":0.104},"362":{"atk":0.12,"def":0.112},"363":{"dodge":0.07},"364":{"atk":0.09},"365":{"hp":0.13},"366":{"foodSave":0.2},"367":{"prod":0.24,"surv":0.144,"job":"inn"},"368":{"prod":0.16,"job":"mine"},"369":{"prod":0.06,"smith":0.06,"job":"smith","noBreak":0.18},"370":{"buffDur":0.16,"prod":0.16,"job":"restaurant"},"371":{"prod":0.16,"job":"store"},"372":{"gold":0.16,"prod":0.16,"job":"lobby"},"373":{"prod":0.16,"surv":0.096,"job":"inn","peace":0.16},"374":{"surv":0.16,"noSick":0},"375":{"loot":0.14,"expSpd":0.14},"376":{"fishSpd":0.16,"fishRar":0.08},"377":{"gold":0.15,"loot":0.15},"378":{"xp":0.16},"379":{"xp":0.24},"380":{"gold":0.16},"381":{"auraProd":0.09},"382":{"surv":0.4,"noSick":0},"383":{"prod":0.16,"job":"mine"},"384":{"potDup":0.14},"385":{"gold":0.1,"loot":0.1},"386":{"peace":0.35},"387":{"carry":0.16},"388":{"loy":0.24},"389":{"prod":0.14,"surv":0.084,"job":"inn","loot":0.14,"expSpd":0.14},"390":{"loot":0.11},"391":{"loot":0.09},"392":{"loot":0.045},"393":{"xp":0.18,"idleXp":4},"394":{"gold":0.2},"395":{"prod":0.02,"smith":0.02,"job":"smith","enh":0.02},"396":{"gold":0.5,"prod":0.5,"job":"lobby","peace":0.5},"397":{"buffDur":0.25},"398":{"prod":0.15,"job":"mine"},"399":{"loot":0.25,"noAmbush":0.25},"400":{"xp":0.22,"grow":0.22},"401":{"atk":0.165},"402":{"crit":0.09,"atk":0.135,"def":0.126},"403":{"crit":0.09},"404":{"atk":0.24},"405":{"atk":0.15},"406":{"atk":0.135},"407":{"lifesteal":0.1,"atk":0.075},"408":{"matk":0.117},"409":{"atk":0.15,"spd":0.1},"410":{"atk":0.0263},"411":{"atk":0.375,"def":0.35},"412":{"atk":0.21,"def":0.196},"413":{"atk":0.21,"def":0.196},"414":{"atk":0.21,"def":0.196,"spd":0.14},"415":{"dodge":0.14,"hp":0.091},"416":{"def":0.126,"hp":0.117},"417":{"atk":0.15,"def":0.14},"418":{"pierce":0.18,"atk":0.135,"def":0.126},"419":{"atk":0.135,"matk":0.117,"def":0.126,"mdef":0.126},"420":{"atk":0.165},"421":{"crit":0.14,"atk":0.21},"422":{"exec":0.4,"atk":0.3},"423":{"shield":0.18,"hp":0.117},"424":{"heal":0.2,"hp":0.13},"425":{"def":0.084,"hp":0.078,"spd":0.06},"426":{"atk":0.1875},"427":{"atk":0.1875},"428":{"atk":0.1875},"429":{"atk":0.165,"spd":0.11},"430":{"mTower":0.15,"all":0.15},"431":{"mWave":0.18,"atk":0.135,"hp":0.117},"432":{"mArena":0.14,"crit":0.07,"spd":0.07},"433":{"mLobby":0.2,"atk":0.15,"def":0.14},"434":{"def":0.294},"435":{"all":0.18},"436":{"hp":0.195},"437":{"boss":0.22,"atk":0.165},"438":{"atk":0.3},"439":{"atk":0.3,"hp":0.26},"440":{"teamAtk":0.08,"atk":0.06},"441":{"teamDef":0.11,"atk":0.0825,"def":0.077},"442":{"reflect":0.18,"atk":0.135},"443":{"atk":0.0525,"matk":0.0455},"444":{"cdr":0.2},"445":{"crit":0.09,"atk":0.135},"446":{"atk":0.15,"matk":0.13,"mdef":0.14},"447":{"atk":0.15},"448":{"mStorm":0.2,"atk":0.15},"449":{"mStorm":0.18,"heal":0.18,"def":0.126,"hp":0.117},"450":{"atk":0.4125,"def":0.385},"451":{"killHeal":0.1,"matk":0.065,"hp":0.065},"452":{"atk":0.15},"453":{"matk":0.117,"spd":0.09},"454":{"spd":0.15},"455":{"pierce":0.06,"def":0.042},"456":{"atk":0.135},"457":{"crit":0.09},"458":{"atk":0.1425,"def":0.133},"459":{"atk":0.165,"spd":0.11},"460":{"matk":0.13,"hp":0.13},"461":{"atk":0.165,"matk":0.143,"hp":0.143},"462":{"atk":0.15,"def":0.14},"463":{"dodge":0.09},"464":{"atk":0.1125},"465":{"hp":0.13},"466":{"foodSave":0.28},"467":{"prod":0.3,"surv":0.18,"job":"inn"},"468":{"prod":0.22,"job":"mine"},"469":{"prod":0.08,"smith":0.08,"job":"smith","noBreak":0.25},"470":{"buffDur":0.22,"prod":0.22,"job":"restaurant"},"471":{"prod":0.22,"job":"store"},"472":{"gold":0.22,"prod":0.22,"job":"lobby"},"473":{"prod":0.22,"surv":0.132,"job":"inn","peace":0.22},"474":{"surv":0.22,"noSick":0},"475":{"loot":0.18,"expSpd":0.18},"476":{"fishSpd":0.22,"fishRar":0.1},"477":{"gold":0.2,"loot":0.2},"478":{"xp":0.22},"479":{"xp":0.3},"480":{"gold":0.22},"481":{"auraProd":0.12},"482":{"surv":0.55,"noSick":0},"483":{"prod":0.22,"job":"mine"},"484":{"potDup":0.2},"485":{"gold":0.14,"loot":0.14},"486":{"peace":0.45},"487":{"carry":0.22},"488":{"loy":0.3},"489":{"prod":0.18,"surv":0.108,"job":"inn","loot":0.18,"expSpd":0.18},"490":{"loot":0.15},"491":{"loot":0.12},"492":{"loot":0.06},"493":{"xp":0.23,"idleXp":5},"494":{"gold":0.28},"495":{"prod":0.03,"smith":0.03,"job":"smith","enh":0.03},"496":{"gold":0.65,"prod":0.65,"job":"lobby","peace":0.65},"497":{"buffDur":0.35},"498":{"prod":0.2,"job":"mine"},"499":{"loot":0.35,"noAmbush":0.35},"500":{"xp":0.3,"grow":0.3},"501":{"atk":0.225},"502":{"crit":0.125,"atk":0.1875,"def":0.175},"503":{"crit":0.12},"504":{"atk":0.285},"505":{"atk":0.21},"506":{"atk":0.1875},"507":{"lifesteal":0.14,"atk":0.105},"508":{"matk":0.156},"509":{"atk":0.195,"spd":0.13},"510":{"atk":0.0338},"511":{"atk":0.4875,"def":0.455},"512":{"atk":0.2625,"def":0.245},"513":{"atk":0.2625,"def":0.245},"514":{"atk":0.2625,"def":0.245,"spd":0.175},"515":{"dodge":0.18,"hp":0.117},"516":{"def":0.168,"hp":0.156},"517":{"atk":0.21,"def":0.196},"518":{"pierce":0.24,"atk":0.18,"def":0.168},"519":{"atk":0.18,"matk":0.156,"def":0.168,"mdef":0.168},"520":{"atk":0.21},"521":{"crit":0.175,"atk":0.2625},"522":{"exec":0.4,"atk":0.3},"523":{"shield":0.24,"hp":0.156},"524":{"heal":0.26,"hp":0.169},"525":{"def":0.098,"hp":0.091,"spd":0.07},"526":{"atk":0.225},"527":{"atk":0.225},"528":{"atk":0.225},"529":{"atk":0.21,"spd":0.14},"530":{"mTower":0.2,"all":0.2},"531":{"mWave":0.25,"atk":0.1875,"hp":0.1625},"532":{"mArena":0.18,"crit":0.09,"spd":0.09},"533":{"mLobby":0.26,"atk":0.195,"def":0.182},"534":{"def":0.385},"535":{"all":0.22},"536":{"hp":0.195},"537":{"boss":0.3,"atk":0.225},"538":{"atk":0.375},"539":{"atk":0.3375,"hp":0.2925},"540":{"teamAtk":0.11,"atk":0.0825},"541":{"teamDef":0.15,"atk":0.1125,"def":0.105},"542":{"reflect":0.24,"atk":0.18},"543":{"atk":0.0675,"matk":0.0585},"544":{"cdr":0.25},"545":{"crit":0.12,"atk":0.18},"546":{"atk":0.195,"matk":0.169,"mdef":0.182},"547":{"atk":0.195},"548":{"mStorm":0.26,"atk":0.195},"549":{"mStorm":0.24,"heal":0.24,"def":0.168,"hp":0.156},"550":{"atk":0.4875,"def":0.455},"551":{"killHeal":0.13,"matk":0.0845,"hp":0.0845},"552":{"atk":0.195},"553":{"matk":0.143,"spd":0.11},"554":{"spd":0.15},"555":{"pierce":0.08,"def":0.056},"556":{"atk":0.18},"557":{"crit":0.12},"558":{"atk":0.18,"def":0.168},"559":{"atk":0.195,"spd":0.13},"560":{"matk":0.169,"hp":0.169},"561":{"atk":0.21,"matk":0.182,"hp":0.182},"562":{"atk":0.195,"def":0.182},"563":{"dodge":0.12},"564":{"atk":0.135},"565":{"hp":0.13},"566":{"foodSave":0.36},"567":{"prod":0.38,"surv":0.228,"job":"inn"},"568":{"prod":0.28,"job":"mine"},"569":{"prod":0.1,"smith":0.1,"job":"smith","noBreak":0.32},"570":{"buffDur":0.28,"prod":0.28,"job":"restaurant"},"571":{"prod":0.28,"job":"store"},"572":{"gold":0.28,"prod":0.28,"job":"lobby"},"573":{"prod":0.28,"surv":0.168,"job":"inn","peace":0.28},"574":{"surv":0.28,"noSick":0},"575":{"loot":0.22,"expSpd":0.22},"576":{"fishSpd":0.28,"fishRar":0.12},"577":{"gold":0.26,"loot":0.26},"578":{"xp":0.28},"579":{"xp":0.38},"580":{"gold":0.28},"581":{"auraProd":0.16},"582":{"surv":0.7,"noSick":0},"583":{"prod":0.28,"job":"mine"},"584":{"potDup":0.26},"585":{"gold":0.18,"loot":0.18},"586":{"peace":0.6},"587":{"carry":0.28},"588":{"loy":1},"589":{"prod":0.24,"surv":0.144,"job":"inn","loot":0.24,"expSpd":0.24},"590":{"loot":0.2},"591":{"loot":0.16},"592":{"loot":0.08},"593":{"xp":0.28,"idleXp":6},"594":{"gold":0.36},"595":{"prod":0.04,"smith":0.04,"job":"smith","enh":0.04},"596":{"gold":0.8,"prod":0.8,"job":"lobby","peace":0.8},"597":{"buffDur":0.45},"598":{"prod":0.26,"job":"mine"},"599":{"loot":0.45,"noAmbush":0.45},"600":{"xp":0.4,"grow":0.4},"601":{"atk":0.285},"602":{"crit":0.16,"atk":0.24,"def":0.224},"603":{"crit":0.15},"604":{"atk":0.3375},"605":{"atk":0.27},"606":{"atk":0.24},"607":{"lifesteal":0.18,"atk":0.135},"608":{"matk":0.195},"609":{"atk":0.255,"spd":0.17},"610":{"atk":0.045},"611":{"atk":0.6,"def":0.56},"612":{"atk":0.315,"def":0.294},"613":{"atk":0.315,"def":0.294},"614":{"atk":0.315,"def":0.294,"spd":0.21},"615":{"dodge":0.22,"hp":0.143},"616":{"def":0.224,"hp":0.208},"617":{"atk":0.27,"def":0.252},"618":{"pierce":0.32,"atk":0.24,"def":0.224},"619":{"atk":0.24,"matk":0.208,"def":0.224,"mdef":0.224},"620":{"atk":0.27},"621":{"crit":0.225,"atk":0.3375},"622":{"exec":0.45,"atk":0.3375},"623":{"shield":0.3,"hp":0.195},"624":{"heal":0.34,"hp":0.221},"625":{"def":0.112,"hp":0.104,"spd":0.08},"626":{"atk":0.27},"627":{"atk":0.27},"628":{"atk":0.27},"629":{"atk":0.255,"spd":0.17},"630":{"mTower":0.26,"all":0.26},"631":{"mWave":0.32,"atk":0.24,"hp":0.208},"632":{"mArena":0.24,"crit":0.12,"spd":0.12},"633":{"mLobby":0.34,"atk":0.255,"def":0.238},"634":{"def":0.49},"635":{"all":0.26},"636":{"revive":1,"hp":0.13},"637":{"boss":0.4,"atk":0.3},"638":{"atk":0.4875},"639":{"atk":0.4125,"hp":0.3575},"640":{"teamAtk":0.14,"atk":0.105},"641":{"teamDef":0.2,"atk":0.15,"def":0.14},"642":{"reflect":0.3,"atk":0.225},"643":{"atk":0.09,"matk":0.078},"644":{"twin":0.12,"matk":0.078},"645":{"crit":0.16,"atk":0.24},"646":{"atk":0.255,"matk":0.221,"mdef":0.238},"647":{"atk":0.255},"648":{"mStorm":0.34,"atk":0.255},"649":{"mStorm":0.3,"heal":0.3,"def":0.21,"hp":0.195},"650":{"atk":0.5625,"def":0.525},"651":{"killHeal":0.16,"matk":0.104,"hp":0.104,"spd":0.08},"652":{"atk":0.255},"653":{"matk":0.182,"spd":0.14},"654":{"spd":0.15},"655":{"pierce":0.1,"def":0.07},"656":{"atk":0.24},"657":{"crit":0.15},"658":{"atk":0.225,"def":0.21},"659":{"atk":0.24,"spd":0.16},"660":{"matk":0.221,"hp":0.221},"661":{"atk":0.2625,"matk":0.2275,"hp":0.2275},"662":{"atk":0.24,"def":0.224},"663":{"dodge":0.16},"664":{"atk":0.165},"665":{"all":0.12},"666":{"foodSave":0.45},"667":{"prod":0.48,"surv":0.288,"job":"inn"},"668":{"prod":0.36,"job":"mine"},"669":{"prod":0.13,"smith":0.13,"job":"smith","noBreak":0.42},"670":{"buffDur":0.35,"prod":0.35,"job":"restaurant"},"671":{"prod":0.36,"job":"store"},"672":{"gold":0.36,"prod":0.36,"job":"lobby"},"673":{"prod":0.36,"surv":0.216,"job":"inn","peace":0.36},"674":{"surv":0.36,"noSick":0},"675":{"loot":0.28,"expSpd":0.28},"676":{"fishSpd":0.36,"fishRar":0.14},"677":{"gold":0.34,"loot":0.34},"678":{"xp":0.36},"679":{"xp":0.48},"680":{"gold":0.36},"681":{"auraProd":0.22},"682":{"surv":1,"noSick":1},"683":{"prod":0.36,"job":"mine"},"684":{"potDup":0.34},"685":{"gold":0.24,"loot":0.24},"686":{"peace":0.75},"687":{"carry":0.36},"688":{"loy":1},"689":{"prod":0.32,"surv":0.192,"job":"inn","loot":0.32,"expSpd":0.32},"690":{"loot":0.26},"691":{"loot":0.22},"692":{"loot":0.11},"693":{"xp":0.33,"idleXp":7},"694":{"gold":0.45},"695":{"prod":0.055,"smith":0.055,"job":"smith","enh":0.055},"696":{"gold":0.9,"prod":0.9,"job":"lobby","peace":0.9},"697":{"buffDur":0.6},"698":{"prod":0.34,"job":"mine"},"699":{"loot":0.6,"noAmbush":0.6},"700":{"xp":0.15,"grow":0.15},"701":{"atk":0.375},"702":{"crit":0.22,"atk":0.33,"def":0.308},"703":{"crit":0.2},"704":{"atk":0.4125},"705":{"atk":0.36},"706":{"atk":0.33},"707":{"lifesteal":0.24,"atk":0.18},"708":{"matk":0.26},"709":{"atk":0.3375,"spd":0.225},"710":{"atk":0.06},"711":{"def":0.7,"hp":0.65},"712":{"atk":0.375,"def":0.35},"713":{"atk":0.375,"def":0.35},"714":{"atk":0.375,"def":0.35,"spd":0.25},"715":{"dodge":0.28,"hp":0.182},"716":{"def":0.294,"hp":0.273},"717":{"atk":0.36,"def":0.336},"718":{"pierce":0.42,"atk":0.315,"def":0.294},"719":{"atk":0.315,"matk":0.273,"def":0.294,"mdef":0.294},"720":{"atk":0.36},"721":{"crit":0.3,"atk":0.45},"722":{"exec":0.45,"atk":0.3375},"723":{"shield":0.4,"hp":0.26},"724":{"heal":0.45,"hp":0.2925},"725":{"def":0.126,"hp":0.117,"spd":0.09},"726":{"atk":0.33},"727":{"atk":0.33},"728":{"atk":0.33},"729":{"atk":0.3,"spd":0.2},"730":{"mTower":0.34,"all":0.34},"731":{"mWave":0.44,"atk":0.33,"hp":0.286},"732":{"mArena":0.3,"crit":0.15,"spd":0.15},"733":{"mLobby":0.45,"atk":0.3375,"def":0.315},"734":{"def":0.595},"735":{"all":0.3},"736":{"revive":1,"def":0.266},"737":{"boss":0.55,"atk":0.4125},"738":{"atk":0.6375},"739":{"atk":0.4875,"hp":0.4225},"740":{"teamAtk":0.18,"atk":0.135},"741":{"teamDef":0.26,"atk":0.195,"def":0.182},"742":{"reflect":0.38,"atk":0.285},"743":{"atk":0.12,"matk":0.104},"744":{"twin":0.18,"matk":0.117},"745":{"crit":0.21,"atk":0.315},"746":{"atk":0.3375,"matk":0.2925,"mdef":0.315},"747":{"atk":0.3375},"748":{"mStorm":0.46,"atk":0.345},"749":{"mStorm":0.4,"heal":0.4,"def":0.28,"hp":0.26},"750":{"def":0.63},"751":{"killHeal":0.22,"matk":0.143,"hp":0.143,"spd":0.11},"752":{"atk":0.3375},"753":{"matk":0.234,"spd":0.18},"754":{"spd":0.15},"755":{"pierce":0.14,"def":0.098},"756":{"atk":0.33},"757":{"crit":0.19},"758":{"atk":0.285,"def":0.266},"759":{"atk":0.285,"spd":0.19},"760":{"matk":0.299,"hp":0.299},"761":{"atk":0.36,"matk":0.312,"hp":0.312},"762":{"atk":0.3,"def":0.28},"763":{"dodge":0.22},"764":{"atk":0.195},"765":{"all":0.18},"766":{"foodSave":0.55},"767":{"prod":0.6,"surv":0.36,"job":"inn"},"768":{"prod":0.48,"job":"mine"},"769":{"prod":0.16,"smith":0.16,"job":"smith","noBreak":0.55},"770":{"buffDur":0.45,"prod":0.45,"job":"restaurant"},"771":{"prod":0.48,"job":"store"},"772":{"gold":0.48,"prod":0.48,"job":"lobby"},"773":{"prod":0.48,"surv":0.288,"job":"inn","peace":0.48},"774":{"surv":0.48,"noSick":0},"775":{"loot":0.34,"expSpd":0.34},"776":{"fishSpd":0.48,"fishRar":0.16},"777":{"gold":0.45,"loot":0.45},"778":{"xp":0.48},"779":{"xp":0.6},"780":{"gold":0.48},"781":{"auraProd":0.28},"782":{"surv":0.6,"noSick":0,"loot":0.6},"783":{"prod":0.48,"job":"mine"},"784":{"potDup":0.45},"785":{"gold":0.32,"loot":0.32},"786":{"peace":0.9},"787":{"carry":0.48},"788":{"loy":1},"789":{"prod":0.42,"surv":0.252,"job":"inn","loot":0.42,"expSpd":0.42},"790":{"loot":0.34},"791":{"loot":0.28},"792":{"loot":0.15},"793":{"xp":0.38,"idleXp":8},"794":{"gold":0.6},"795":{"prod":0.07,"smith":0.07,"job":"smith","enh":0.07},"796":{"peace":1},"797":{"buffDur":0.8},"798":{"prod":0.45,"job":"mine"},"799":{"loot":0.75,"noAmbush":0.75},"800":{"xp":0.24,"grow":0.24},"801":{"atk":0.51},"802":{"crit":0.29,"atk":0.435,"def":0.406},"803":{"crit":0.25},"804":{"atk":0.4875},"805":{"atk":0.465},"806":{"atk":0.42},"807":{"lifesteal":0.3,"atk":0.225,"hp":0.195},"808":{"matk":0.325},"809":{"atk":0.435,"spd":0.29},"810":{"atk":0.075},"811":{"reflect":0.75,"def":0.7},"812":{"atk":0.45,"def":0.42},"813":{"atk":0.45,"def":0.42},"814":{"atk":0.45,"def":0.42,"spd":0.3},"815":{"dodge":0.34,"hp":0.221,"spd":0.17},"816":{"def":0.385,"hp":0.3575},"817":{"atk":0.465,"def":0.434},"818":{"pierce":0.55,"atk":0.4125,"def":0.385},"819":{"atk":0.4125,"matk":0.3575,"def":0.385,"mdef":0.385},"820":{"atk":0.45},"821":{"crit":0.5,"atk":0.75},"822":{"exec":0.5,"atk":0.375},"823":{"shield":0.52,"hp":0.338},"824":{"heal":0.58,"hp":0.377},"825":{"def":0.14,"hp":0.13,"spd":0.1},"826":{"atk":0.39},"827":{"atk":0.39},"828":{"atk":0.39},"829":{"atk":0.36,"spd":0.24},"830":{"mTower":0.45,"all":0.45},"831":{"mWave":0.58,"atk":0.435,"hp":0.377},"832":{"mArena":0.38,"crit":0.19,"spd":0.19},"833":{"mLobby":0.58,"atk":0.435,"def":0.406},"834":{"def":0.7},"835":{"all":0.34},"836":{"revive":1,"def":0.14},"837":{"boss":0.72,"atk":0.54},"838":{"atk":0.825,"spd":0.55},"839":{"atk":0.5625,"hp":0.4875},"840":{"teamAtk":0.24,"atk":0.18},"841":{"teamDef":0.32,"atk":0.24,"def":0.224},"842":{"reflect":0.45,"atk":0.3375},"843":{"atk":0.15,"matk":0.13},"844":{"twin":0.25,"matk":0.1625},"845":{"crit":0.275,"atk":0.4125},"846":{"atk":0.435,"matk":0.377,"mdef":0.406},"847":{"atk":0.435},"848":{"mStorm":0.6,"atk":0.45},"849":{"mStorm":0.52,"heal":0.52,"def":0.364,"hp":0.338},"850":{"def":0.7},"851":{"killHeal":0.28,"matk":0.182,"hp":0.182,"spd":0.14},"852":{"atk":0.435},"853":{"matk":0.2925,"spd":0.225},"854":{"spd":0.15},"855":{"pierce":0.18,"def":0.126},"856":{"atk":0.42},"857":{"crit":0.24},"858":{"atk":0.345,"def":0.322},"859":{"atk":0.3375,"spd":0.225},"860":{"matk":0.39,"hp":0.39},"861":{"atk":0.465,"matk":0.403,"hp":0.403},"862":{"atk":0.36,"def":0.336},"863":{"dodge":0.28},"864":{"atk":0.24},"865":{"all":0.26},"866":{"foodSave":0.7},"867":{"prod":0.75,"surv":0.45,"job":"inn"},"868":{"prod":0.62,"job":"mine"},"869":{"prod":0.2,"smith":0.2,"job":"smith","noBreak":0.7},"870":{"buffDur":0.55,"prod":0.55,"job":"restaurant"},"871":{"prod":0.62,"job":"store"},"872":{"gold":0.62,"prod":0.62,"job":"lobby"},"873":{"prod":0.62,"surv":0.372,"job":"inn","peace":0.62},"874":{"surv":0.62,"noSick":0},"875":{"loot":0.42,"expSpd":0.42},"876":{"fishSpd":0.6,"fishRar":0.2},"877":{"gold":0.58,"loot":0.58},"878":{"xp":0.62},"879":{"xp":0.75},"880":{"gold":0.6},"881":{"auraProd":0.36},"882":{"surv":1,"noSick":1,"loot":0.8},"883":{"prod":0.62,"job":"mine"},"884":{"potDup":0.55},"885":{"gold":0.42,"loot":0.42},"886":{"peace":1},"887":{"carry":0.62},"888":{"loy":1},"889":{"prod":0.55,"surv":0.33,"job":"inn","loot":0.55,"expSpd":0.5},"890":{"loot":0.44},"891":{"loot":0.36},"892":{"loot":0.2},"893":{"xp":0.43,"idleXp":9},"894":{"gold":0.75},"895":{"prod":0.09,"smith":0.09,"job":"smith","enh":0.09},"896":{"peace":0.8},"897":{"buffDur":1},"898":{"prod":0.58,"job":"mine"},"899":{"loot":0.8,"noAmbush":0.9},"900":{"xp":0.35,"grow":0.35},"901":{"atk":0.675},"902":{"crit":0.39,"atk":0.585,"def":0.546},"903":{"crit":0.325},"904":{"atk":0.585},"905":{"atk":0.615},"906":{"atk":0.5625},"907":{"lifesteal":0.38,"atk":0.285,"hp":0.247},"908":{"matk":0.403},"909":{"atk":0.5625,"spd":0.375},"910":{"atk":0.105},"911":{"atk":0.75,"def":0.7,"hp":0.65},"912":{"atk":0.5625,"def":0.525},"913":{"atk":0.5625,"def":0.525},"914":{"atk":0.5625,"def":0.525,"spd":0.375},"915":{"dodge":0.42,"hp":0.273,"spd":0.21},"916":{"def":0.504,"hp":0.468},"917":{"atk":0.615,"def":0.574},"918":{"pierce":0.7,"atk":0.525,"def":0.49},"919":{"atk":0.525,"matk":0.455,"def":0.49,"mdef":0.49},"920":{"atk":0.6},"921":{"crit":0.5,"atk":0.75},"922":{"exec":0.5,"atk":0.375},"923":{"shield":0.68,"hp":0.442},"924":{"heal":0.76,"hp":0.494},"925":{"def":0.154,"hp":0.143,"spd":0.11},"926":{"atk":0.465},"927":{"atk":0.465},"928":{"atk":0.465},"929":{"atk":0.42,"spd":0.28},"930":{"mTower":0.6,"all":0.6},"931":{"mWave":0.76,"atk":0.57,"hp":0.494},"932":{"mArena":0.48,"crit":0.24,"spd":0.24},"933":{"mLobby":0.75,"atk":0.5625,"def":0.525},"934":{"def":0.7},"935":{"all":0.38},"936":{"revive":2,"def":0.245},"937":{"boss":0.95,"atk":0.7125},"938":{"atk":1.125,"spd":0.75},"939":{"atk":0.135,"hp":0.117},"940":{"teamAtk":0.32,"atk":0.24},"941":{"teamDef":0.35,"atk":0.3,"def":0.28},"942":{"reflect":0.58,"atk":0.435},"943":{"atk":0.195,"matk":0.169},"944":{"twin":0.34,"matk":0.221},"945":{"crit":0.36,"atk":0.54},"946":{"atk":0.57,"matk":0.494,"mdef":0.532},"947":{"atk":0.57},"948":{"mStorm":0.78,"atk":0.585},"949":{"mStorm":0.68,"heal":0.68,"def":0.476,"hp":0.442},"950":{"reflect":0.75,"def":0.7},"951":{"killHeal":0.35,"matk":0.2275,"hp":0.2275,"spd":0.175},"952":{"atk":0.57},"953":{"matk":0.377,"spd":0.29},"954":{"spd":0.15},"955":{"pierce":0.22,"def":0.154},"956":{"atk":0.555},"957":{"crit":0.3},"958":{"atk":0.42,"def":0.392},"959":{"atk":0.4125,"spd":0.275},"960":{"matk":0.52,"hp":0.52},"961":{"atk":0.6,"matk":0.52,"hp":0.52},"962":{"atk":0.435,"def":0.406},"963":{"dodge":0.36},"964":{"atk":0.33},"965":{"all":0.36},"966":{"foodSave":1},"967":{"prod":1,"surv":0.6,"job":"inn"},"968":{"prod":0.82,"job":"mine"},"969":{"prod":0.26,"smith":0.26,"job":"smith","noBreak":0.85},"970":{"buffDur":0.7,"prod":0.7,"job":"restaurant"},"971":{"prod":0.82,"job":"store"},"972":{"gold":0.82,"prod":0.82,"job":"lobby"},"973":{"prod":0.82,"surv":0.492,"job":"inn","peace":0.82},"974":{"surv":0.82,"noSick":0},"975":{"loot":0.5,"expSpd":0.5},"976":{"fishSpd":0.78,"fishRar":0.25},"977":{"gold":0.76,"loot":0.76},"978":{"xp":0.82},"979":{"xp":0.95},"980":{"gold":0.75},"981":{"auraProd":0.48},"982":{"surv":1,"noSick":1,"loot":0.8},"983":{"prod":0.82,"job":"mine"},"984":{"potDup":0.7},"985":{"gold":0.55,"loot":0.55},"986":{"gold":1,"prod":1,"job":"lobby","peace":1},"987":{"carry":0.82},"988":{"loy":1},"989":{"prod":0.7,"surv":0.42,"job":"inn","loot":0.7,"expSpd":0.5},"990":{"loot":0.58},"991":{"loot":0.48},"992":{"loot":0.28},"993":{"xp":0.48,"idleXp":10},"994":{"gold":1},"995":{"prod":0.12,"smith":0.12,"job":"smith","enh":0.12},"996":{"peace":1},"997":{"buffDur":1.5},"998":{"prod":0.76,"job":"mine"},"999":{"loot":0,"noAmbush":1},"1000":{"xp":0.5,"grow":0.5},"1001":{"underdog":1,"all":0.5},"1002":{"atk":0.9375,"hp":0.8125},"1003":{"crit":0.525,"atk":0.7875,"def":0.735},"1004":{"crit":0.5},"1005":{"atk":0.75},"1006":{"atk":0.8625},"1007":{"atk":0.7875},"1008":{"lifesteal":0.5,"atk":0.375,"hp":0.325},"1009":{"matk":0.52},"1010":{"spd":0.5},"1011":{"atk":0.135,"def":0.126},"1012":{"atk":0.75,"def":0.7,"hp":0.65},"1013":{"atk":0.675,"def":0.63},"1014":{"def":0.63},"1015":{"def":0.63},"1016":{"dodge":0.5,"atk":0.375,"hp":0.325},"1017":{"teamDef":0.35,"atk":0.75,"def":0.7,"hp":0.65},"1018":{"atk":0.825,"def":0.77},"1019":{"pierce":0.85,"atk":0.6375,"def":0.595},"1020":{"atk":0.6375,"matk":0.5525,"def":0.595,"mdef":0.595},"1021":{"atk":0.225},"1022":{"crit":0.5,"atk":0.75},"1023":{"exec":0.5,"atk":0.375},"1024":{"shield":0.85,"hp":0.5525},"1025":{"heal":1,"hp":0.65},"1026":{"def":0.175,"hp":0.1625,"spd":0.125},"1027":{"atk":0.45,"hp":0.39},"1028":{"atk":0.3975},"1029":{"atk":0.3975},"1030":{"atk":0.3,"spd":0.2},"1031":{"mTower":0.85,"all":0.85},"1032":{"mWave":1.05,"atk":0.7875,"matk":0.6825,"hp":0.6825},"1033":{"mArena":0.6,"crit":0.3,"spd":0.3},"1034":{"mLobby":1,"atk":0.75,"def":0.7},"1035":{"def":0.7},"1036":{"atk":0.1125},"1037":{"revive":1,"def":0.42},"1038":{"all":0.42},"1039":{"atk":1.125},"1040":{"hp":0.078},"1041":{"teamAtk":0.35,"teamDef":0.35,"atk":0.2625,"def":0.245},"1042":{"atk":0.2625,"def":0.245},"1043":{"reflect":0.75,"atk":0.5625,"hp":0.4875},"1044":{"atk":0.2625,"matk":0.2275},"1045":{"twin":0.45,"cdr":0.4,"matk":0.2925},"1046":{"crit":0.475,"atk":0.7125,"spd":0.475},"1047":{"atk":0.75,"matk":0.65,"mdef":0.7},"1048":{"atk":0.75},"1049":{"mStorm":0.8,"crit":0.4,"atk":0.6},"1050":{"reflect":0.75,"def":0.7},"1051":{"killHeal":0.4,"matk":0.26,"hp":0.26},"1052":{"atk":0.75},"1053":{"cdr":0.35,"matk":0.2275},"1054":{"hp":0.195},"1055":{"pierce":0.25,"def":0.175},"1056":{"all":0.45},"1057":{"all":0.35},"1058":{"atk":0.525,"def":0.49},"1059":{"atk":0.4875,"spd":0.325},"1060":{"matk":0.715,"hp":0.715},"1061":{"atk":0.9,"matk":0.78,"hp":0.78},"1062":{"reflect":0.7,"atk":0.525,"def":0.49},"1063":{"dodge":0.45,"spd":0.15},"1064":{"atk":0.45},"1065":{"all":0.5},"1066":{"foodSave":1},"1067":{"prod":0.53,"surv":0.318,"job":"inn"},"1068":{"prod":1,"job":"mine"},"1069":{"prod":1,"smith":0.35,"job":"smith","noBreak":1},"1070":{"buffDur":0.6,"prod":0.6,"job":"restaurant"},"1071":{"prod":0.3,"job":"store"},"1072":{"gold":1,"prod":1,"job":"lobby"},"1073":{"prod":0.53,"surv":0.318,"job":"inn","peace":0.53},"1074":{"surv":0.53,"noSick":0},"1075":{"loot":0.5,"expSpd":0.5},"1076":{"fishSpd":1,"fishRar":1},"1077":{"gold":1,"loot":0.8},"1078":{"xp":1},"1079":{"xp":1.2},"1080":{"gold":0.9},"1081":{"auraProd":0.65},"1082":{"surv":1,"noSick":1,"peace":1},"1083":{"prod":1,"job":"mine"},"1084":{"gold":0.2,"potDup":0.2},"1085":{"gold":0.75,"loot":0.75},"1086":{"gold":1,"prod":1,"job":"lobby","loy":1,"peace":1},"1087":{"loot":0.8,"carry":1.2},"1088":{"loy":1},"1089":{"prod":0.85,"surv":0.51,"job":"inn","loot":0.8,"expSpd":0.5},"1090":{"loot":0.8},"1091":{"loot":0.65},"1092":{"loot":0.4},"1093":{"xp":0.53,"idleXp":11},"1094":{"gold":0.53},"1095":{"prod":0.15,"smith":0.15,"job":"smith","enh":0.15},"1096":{"peace":1},"1097":{"buffDur":1.5},"1098":{"prod":1,"job":"mine"},"1099":{"loot":0.8,"noAmbush":1},"1100":{"xp":0.75,"grow":0.75}},"sets":{"z1a":[{"n":3,"st":{"pdef":3,"mdef":3,"hp":3}},{"n":6,"st":{"patk":4,"matk":4,"pdef":5,"mdef":4}},{"n":10,"st":{"patk":7,"matk":7,"pdef":8,"mdef":8,"hp":9}}],"z1b":[{"n":3,"st":{"patk":3,"hp":3}},{"n":6,"st":{"patk":5,"matk":4,"pdef":4,"mdef":4}},{"n":10,"st":{"patk":8,"matk":7,"pdef":8,"mdef":7,"hp":8}}],"z2a":[{"n":3,"st":{"patk":3,"hp":3}},{"n":6,"st":{"patk":5,"matk":4,"pdef":4,"mdef":4}},{"n":10,"st":{"patk":8,"matk":7,"pdef":8,"mdef":7,"hp":8}}],"z2b":[{"n":3,"st":{"matk":3,"mdef":3,"hp":3}},{"n":6,"st":{"patk":4,"matk":5,"pdef":4,"mdef":5}},{"n":10,"st":{"patk":7,"matk":8,"pdef":7,"mdef":8,"hp":8}}],"z3a":[{"n":3,"st":{"pdef":3,"mdef":3,"hp":3}},{"n":6,"st":{"patk":4,"matk":4,"pdef":5,"mdef":4}},{"n":10,"st":{"patk":7,"matk":7,"pdef":8,"mdef":8,"hp":9}}],"z3b":[{"n":3,"st":{"patk":3,"hp":3}},{"n":6,"st":{"patk":6,"matk":5,"pdef":5,"mdef":5}},{"n":10,"st":{"patk":8,"matk":7,"pdef":8,"mdef":7,"hp":8}}],"z4a":[{"n":3,"st":{"patk":3,"matk":3,"hp":3}},{"n":6,"st":{"patk":6,"matk":6,"pdef":6,"mdef":6}},{"n":10,"st":{"patk":8,"matk":8,"pdef":8,"mdef":8,"hp":9}}],"z4b":[{"n":3,"st":{"matk":5,"mdef":4,"hp":5}},{"n":6,"st":{"patk":7,"matk":8,"pdef":7,"mdef":8}},{"n":10,"st":{"patk":8,"matk":10,"pdef":8,"mdef":10,"hp":10}}],"z5a":[{"n":3,"st":{"matk":5,"mdef":4,"hp":5}},{"n":6,"st":{"patk":8,"matk":9,"pdef":8,"mdef":9}},{"n":10,"st":{"patk":9,"matk":11,"pdef":9,"mdef":10,"hp":12}}],"z5b":[{"n":3,"st":{"patk":6,"matk":6,"hp":6}},{"n":6,"st":{"patk":11,"matk":11,"pdef":10,"mdef":10}},{"n":10,"st":{"patk":15,"matk":15,"pdef":14,"mdef":14,"hp":16}}],"z6a":[{"n":3,"st":{"pdef":7,"mdef":6,"hp":8}},{"n":6,"st":{"patk":10,"matk":10,"pdef":12,"mdef":11}},{"n":10,"st":{"patk":14,"matk":13,"pdef":15,"mdef":14,"hp":16}}],"z6b":[{"n":3,"st":{"matk":9,"mdef":8,"hp":9}},{"n":6,"st":{"patk":13,"matk":15,"pdef":13,"mdef":14}},{"n":10,"st":{"patk":17,"matk":20,"pdef":17,"mdef":19,"hp":21}}],"z7a":[{"n":3,"st":{"patk":9,"hp":9}},{"n":6,"st":{"patk":16,"matk":14,"pdef":14,"mdef":14}},{"n":10,"st":{"patk":22,"matk":19,"pdef":21,"mdef":19,"hp":23}}],"z7b":[{"n":3,"st":{"patk":10,"matk":10,"hp":10}},{"n":6,"st":{"patk":17,"matk":17,"pdef":16,"mdef":16}},{"n":10,"st":{"patk":22,"matk":22,"pdef":21,"mdef":21,"hp":24}}],"z8a":[{"n":3,"st":{"pdef":12,"mdef":11,"hp":13}},{"n":6,"st":{"patk":18,"matk":17,"pdef":21,"mdef":19}},{"n":10,"st":{"patk":25,"matk":24,"pdef":28,"mdef":27,"hp":31}}],"z8b":[{"n":3,"st":{"patk":13,"matk":13,"hp":14}},{"n":6,"st":{"patk":22,"matk":22,"pdef":21,"mdef":21}},{"n":10,"st":{"patk":29,"matk":29,"pdef":28,"mdef":28,"hp":32}}],"z9a":[{"n":3,"st":{"matk":13,"mdef":12,"hp":13}},{"n":6,"st":{"patk":20,"matk":23,"pdef":20,"mdef":22}},{"n":10,"st":{"patk":26,"matk":30,"pdef":26,"mdef":28,"hp":32}}],"z9b":[{"n":3,"st":{"patk":14,"matk":14,"hp":15}},{"n":6,"st":{"patk":24,"matk":24,"pdef":23,"mdef":23}},{"n":10,"st":{"patk":32,"matk":32,"pdef":30,"mdef":30,"hp":35}}],"z10a":[{"n":3,"st":{"patk":16,"hp":16}},{"n":6,"st":{"patk":29,"matk":25,"pdef":26,"mdef":25}},{"n":10,"st":{"patk":37,"matk":31,"pdef":35,"mdef":31,"hp":39}}],"z10b":[{"n":3,"st":{"patk":17,"matk":17,"hp":18}},{"n":6,"st":{"patk":30,"matk":30,"pdef":28,"mdef":28}},{"n":10,"st":{"patk":39,"matk":39,"pdef":37,"mdef":37,"hp":43}}],"z11a":[{"n":3,"st":{"matk":18,"mdef":16,"hp":18}},{"n":6,"st":{"patk":26,"matk":31,"pdef":26,"mdef":29}},{"n":10,"st":{"patk":34,"matk":40,"pdef":34,"mdef":38,"hp":42}}],"z11b":[{"n":3,"st":{"patk":19,"matk":19,"hp":20}},{"n":6,"st":{"patk":33,"matk":33,"pdef":31,"mdef":31}},{"n":10,"st":{"patk":42,"matk":42,"pdef":40,"mdef":40,"hp":46}}],"z12a":[{"n":3,"st":{"pdef":22,"mdef":20,"hp":24}},{"n":6,"st":{"patk":32,"matk":30,"pdef":38,"mdef":34}},{"n":10,"st":{"patk":45,"matk":42,"pdef":50,"mdef":48,"hp":55}}],"z12b":[{"n":3,"st":{"patk":23,"matk":23,"hp":24}},{"n":6,"st":{"patk":40,"matk":40,"pdef":38,"mdef":38}},{"n":10,"st":{"patk":51,"matk":51,"pdef":48,"mdef":48,"hp":56}}],"z13a":[{"n":3,"st":{"pdef":24,"mdef":22,"hp":26}},{"n":6,"st":{"patk":35,"matk":33,"pdef":41,"mdef":37}},{"n":10,"st":{"patk":48,"matk":45,"pdef":53,"mdef":50,"hp":58}}],"z13b":[{"n":3,"st":{"patk":24,"hp":24}},{"n":6,"st":{"patk":43,"matk":37,"pdef":39,"mdef":37}},{"n":10,"st":{"patk":55,"matk":47,"pdef":52,"mdef":47,"hp":58}}],"z14a":[{"n":3,"st":{"matk":26,"mdef":23,"hp":26}},{"n":6,"st":{"patk":38,"matk":45,"pdef":38,"mdef":43}},{"n":10,"st":{"patk":48,"matk":57,"pdef":48,"mdef":54,"hp":60}}],"z14b":[{"n":3,"st":{"patk":27,"matk":27,"hp":28}},{"n":6,"st":{"patk":47,"matk":47,"pdef":45,"mdef":45}},{"n":10,"st":{"patk":59,"matk":59,"pdef":56,"mdef":56,"hp":65}}],"z15a":[{"n":3,"st":{"pdef":29,"mdef":26,"hp":32}},{"n":6,"st":{"patk":43,"matk":41,"pdef":51,"mdef":46}},{"n":10,"st":{"patk":60,"matk":57,"pdef":67,"mdef":64,"hp":74}}],"z15b":[{"n":3,"st":{"matk":30,"mdef":27,"hp":30}},{"n":6,"st":{"patk":45,"matk":53,"pdef":45,"mdef":50}},{"n":10,"st":{"patk":59,"matk":69,"pdef":59,"mdef":66,"hp":72}}],"z16a":[{"n":3,"st":{"patk":31,"matk":31,"hp":33}},{"n":6,"st":{"patk":55,"matk":55,"pdef":52,"mdef":52}},{"n":10,"st":{"patk":71,"matk":71,"pdef":67,"mdef":67,"hp":78}}],"z16b":[{"n":3,"st":{"patk":33,"hp":33}},{"n":6,"st":{"patk":57,"matk":48,"pdef":51,"mdef":48}},{"n":10,"st":{"patk":73,"matk":62,"pdef":69,"mdef":62,"hp":77}}],"z17a":[{"n":3,"st":{"pdef":34,"mdef":31,"hp":37}},{"n":6,"st":{"patk":50,"matk":47,"pdef":59,"mdef":53}},{"n":10,"st":{"patk":69,"matk":65,"pdef":77,"mdef":73,"hp":85}}],"z17b":[{"n":3,"st":{"patk":36,"matk":36,"hp":38}},{"n":6,"st":{"patk":62,"matk":62,"pdef":59,"mdef":59}},{"n":10,"st":{"patk":80,"matk":80,"pdef":76,"mdef":76,"hp":88}}],"z18a":[{"n":3,"st":{"matk":40,"mdef":36,"hp":40}},{"n":6,"st":{"patk":60,"matk":70,"pdef":60,"mdef":66}},{"n":10,"st":{"patk":76,"matk":90,"pdef":76,"mdef":86,"hp":94}}],"z18b":[{"n":3,"st":{"patk":41,"matk":41,"hp":43}},{"n":6,"st":{"patk":72,"matk":72,"pdef":68,"mdef":68}},{"n":10,"st":{"patk":93,"matk":93,"pdef":88,"mdef":88,"hp":102}}],"z19a":[{"n":3,"st":{"pdef":43,"mdef":39,"hp":47}},{"n":6,"st":{"patk":64,"matk":60,"pdef":75,"mdef":68}},{"n":10,"st":{"patk":86,"matk":82,"pdef":96,"mdef":91,"hp":106}}],"z19b":[{"n":3,"st":{"patk":44,"matk":44,"hp":46}},{"n":6,"st":{"patk":77,"matk":77,"pdef":73,"mdef":73}},{"n":10,"st":{"patk":100,"matk":100,"pdef":95,"mdef":95,"hp":110}}],"z20a":[{"n":3,"st":{"pdef":46,"mdef":44,"hp":50}},{"n":6,"st":{"patk":74,"matk":74,"pdef":81,"mdef":78}},{"n":10,"st":{"patk":96,"matk":96,"pdef":104,"mdef":100,"hp":114}}],"z20b":[{"n":3,"st":{"patk":48,"matk":48,"hp":52}},{"n":6,"st":{"patk":84,"matk":84,"pdef":80,"mdef":80}},{"n":10,"st":{"patk":109,"matk":109,"pdef":104,"mdef":104,"hp":120}}]},"trait":{"loyal":1,"dil":1,"lazy":1,"thief":1,"greed":1,"aggr":1.1,"coward":0.85,"amb":1,"psycho":1.1,"sadist":1.05,"jealous":1,"vengeful":1.05,"cold":1.1,"paranoid":1,"fanatic":1,"berserk":1.3,"cunning":1,"proud":1.05,"liar":1,"traitor":1,"glutton":1,"kind":0.95,"calm":1,"cheerful":1,"genius":1,"brave":1.2,"pacifist":0.9,"gloomy":1,"hero":1.15,"lucky":1,"noble":1.05,"gambler":1,"drunkard":1,"pious":1,"curious":1,"stoic":1.05,"vain":1,"nihilist":0.95,"protective":1.1,"manipulator":1,"bloodthirst":1.2,"silent":1,"romantic":1,"tactician":1.15,"scavenger":1,"trickster":1,"feral":1.15,"packbond":1.05,"playful":1,"contract":1.05,"tempter":1,"chaotic":1.15,"repent":1.1,"diplomat":1},"petKeys":["cat_or","mouse","lizard","dog","slime","dove","cat_gy","crow","mouse_w","slime_b","liz_sand","pup","cat_wh","bat","fox","owl","slime_r","liz_p","wolf","cat_wt","foxice","bat_g","owl_s","bone","wolfsn","foxgold","slime_k","crow_s","fbird","wolffire","catthunder","emerald","tbird","shdrag","wolfmoon","owlstar","phoenix","stardrag","catdivine","cat_bk","n_turtle","n_squirrel","n_platypus","n_roach","n_pangolin","n_sheep","n_goat","n_penguin","n_salamander","n_anteater","n_chameleon","n_raccoon","n_capybara","n_pumpkin","n_seahorse","n_saber","n_redpanda","n_shadowdog","n_yeti","n_unicorn","n_orthrus","n_sloth","n_baku","n_kappa","n_skywhale","n_manticore","n_sleipnir","n_tardigrade","n_otter","n_blacktort","n_basilisk","n_pegasus","n_carbuncle","n_behemoth","n_sphinx","n_baize","n_karavek","n_garuda","n_gajasimha","n_yak","n_rahu","n_devourer","n_simurgh","n_worldturt","n_longma","n_ophanim","n_seraph","n_baihu","n_kaiju","n_argus"]};
// Source-matched B95 principal-stat adapter, version 2.92.00-r3.
// Runs in server and preview browser on saved hero/equipment data only.
// Fashion wardrobe native stat contribution (same five-slot ownership and rune ranges as the browser).
// No distribution path here. The VPS must independently validate ownership and inventory transitions.
// Exact V2H weaponOf resolution, generated from deployed native DATA.wi (1,226) + tower TWEQ registrations (680).
// Names precede game keys and native drop fallback; no proficiency, guessed families, or phantom fists.
// Keep this identical on browser and authoritative GW calculator.
const fashionWeaponNative14=(()=>{
 const fams=["axe","bow","crossbow","dual_daggers","fist","grimoire","hammer","hmg","pistol","scepter","scythe","shield","smg","sniper","spear","staff","sword","whip"];
 const tables=[[["ขวานผุพัง","ขวานฝึกหัด","ขวานเหล็ก","ขวานเหล็กกล้า","ขวานอัศวิน","ขวานมิธริล","ขวานอาดามันไทต์","ขวานตำนาน","ขวานเทพเจ้า","ขวานอมตะ","ขวานปฐมกาล","ขวานคู่คมผุพัง","ขวานคู่คมฝึกหัด","ขวานคู่คมเหล็ก","ขวานคู่คมเหล็กกล้า","ขวานคู่คมอัศวิน","ขวานคู่คมมิธริล","ขวานคู่คมอาดามันไทต์","ขวานคู่คมตำนาน","ขวานคู่คมเทพเจ้า","ขวานคู่คมอมตะ","ขวานคู่คมปฐมกาล","ขวานโยนผุพัง","ขวานโยนฝึกหัด","ขวานโยนเหล็ก","ขวานโยนเหล็กกล้า","ขวานโยนอัศวิน","ขวานโยนมิธริล","ขวานโยนอาดามันไทต์","ขวานโยนตำนาน","ขวานโยนเทพเจ้า","ขวานโยนอมตะ","ขวานโยนปฐมกาล","ขวานเพชฌฆาตผุพัง","ขวานเพชฌฆาตฝึกหัด","ขวานเพชฌฆาตเหล็ก","ขวานเพชฌฆาตเหล็กกล้า","ขวานเพชฌฆาตอัศวิน","ขวานเพชฌฆาตมิธริล","ขวานเพชฌฆาตอาดามันไทต์","ขวานเพชฌฆาตตำนาน","ขวานเพชฌฆาตเทพเจ้า","ขวานเพชฌฆาตอมตะ","ขวานเพชฌฆาตปฐมกาล","ขวานเคราไวกิ้งผุพัง","ขวานเคราไวกิ้งฝึกหัด","ขวานเคราไวกิ้งเหล็ก","ขวานเคราไวกิ้งเหล็กกล้า","ขวานเคราไวกิ้งอัศวิน","ขวานเคราไวกิ้งมิธริล","ขวานเคราไวกิ้งอาดามันไทต์","ขวานเคราไวกิ้งตำนาน","ขวานเคราไวกิ้งเทพเจ้า","ขวานเคราไวกิ้งอมตะ","ขวานเคราไวกิ้งปฐมกาล","ขวานจันทร์เสี้ยวผุพัง","ขวานจันทร์เสี้ยวฝึกหัด","ขวานจันทร์เสี้ยวเหล็ก","ขวานจันทร์เสี้ยวเหล็กกล้า","ขวานจันทร์เสี้ยวอัศวิน","ขวานจันทร์เสี้ยวมิธริล","ขวานจันทร์เสี้ยวอาดามันไทต์","ขวานจันทร์เสี้ยวตำนาน","ขวานจันทร์เสี้ยวเทพเจ้า","ขวานจันทร์เสี้ยวอมตะ","ขวานจันทร์เสี้ยวปฐมกาล","ขวานรูนมรกต","ขวานถ่านเพลิง","ขวานกระดูกเงา","ขวานผลึกเหมันต์","ขวานอัสนีบาต","ขวานเพลิงโลกันตร์","ขวานจันทร์โลหิต ✧","ขวานสุริยะเทพ ★","ขวานห้วงดารา ✦","ขวานสุริยันอมตะ ✶","ขวานปฐมกาล ❂","ขวานศึกจอมทัพอสูร","ขวานสองคมกระหายเลือด","ขวานฟืนป้อมยาม","ขวานศึกผู้คุมคุกหลวง","ขวานประหารเพชฌฆาตหลวง","ขวานศึกหมีเกราะเวลเดรน","ขวานเขี้ยวหมูป่าหิน","ขวานจันทร์เสี้ยวหมาป่าคลั่ง","ขวานจอบขุดแร่คนแคระ","ขวานยักษ์โกเลมเตาหลอม","ขวานปล้นสะพานเชือก","ขวานราชสีห์ทองเฝ้าคลัง","ขวานตัดเล่มบรรณารักษ์","ขวานผู้เฝ้าดาวทองเหลือง","ขวานสมอเรือจมน้ำ","ขวานครีบคลื่นน้ำวน","ขวานคีมแมลงปอเลือด","ขวานกลีบทานตะวันปากฟัน","ขวานตะขอผู้คุมเรือนจำป้อม","ขวานผ่าศพศัลยแพทย์สนาม","ขวานคริสตัลโคมระย้าคลาน","ขวานกระจกยักษ์ช่างตีกระจก","ขวานเหล็กเกราะจักรกลร้าง","ขวานฝาโลงผู้แบกโลงศพ","ขวานเหล็กผู้ช่วยไร้ตา","ขวานกรงเหล็กเดินได้","ขวานลิ่มเลือดเดินได้","ขวานผู้ถูกกลืนครึ่งร่าง","ขวานกระดองปูหินลาวา","ขวานทั่งเหล็กยักษ์หลอมเหล็ก","ขวานระฆังหลอนวิหาร","ขวานพิพากษาวิญญาณฮีโร่","ขวานน้ำแข็งมนุษย์หิมะ","ขวานกระจกน้ำแข็งราชินีผู้ลืม","ขวานศึกโยตุนน้ำแข็งพายุ","ขวานยักษ์เกรนเดลกลางพายุ","ขวานขนทองแกะดาวศพ","ขวานมาสเตอร์ที่ไม่ยอมหยุด","ขวานปากยักษ์เดินได้ซากโลก","ขวานอสูรศึกหน้ากากเหล็ก","ขวานผู้พิพากษาประตูทอง","ขวานผู้แบกบัลลังก์ยอดหอ"],["ธนูผุพัง","ธนูฝึกหัด","ธนูเหล็ก","ธนูเหล็กกล้า","ธนูอัศวิน","ธนูมิธริล","ธนูอาดามันไทต์","ธนูตำนาน","ธนูเทพเจ้า","ธนูอมตะ","ธนูปฐมกาล","ธนูยาวผุพัง","ธนูยาวฝึกหัด","ธนูยาวเหล็ก","ธนูยาวเหล็กกล้า","ธนูยาวอัศวิน","ธนูยาวมิธริล","ธนูยาวอาดามันไทต์","ธนูยาวตำนาน","ธนูยาวเทพเจ้า","ธนูยาวอมตะ","ธนูยาวปฐมกาล","ธนูกระดูกผุพัง","ธนูกระดูกฝึกหัด","ธนูกระดูกเหล็ก","ธนูกระดูกเหล็กกล้า","ธนูกระดูกอัศวิน","ธนูกระดูกมิธริล","ธนูกระดูกอาดามันไทต์","ธนูกระดูกตำนาน","ธนูกระดูกเทพเจ้า","ธนูกระดูกอมตะ","ธนูกระดูกปฐมกาล","ธนูโค้งกลับผุพัง","ธนูโค้งกลับฝึกหัด","ธนูโค้งกลับเหล็ก","ธนูโค้งกลับเหล็กกล้า","ธนูโค้งกลับอัศวิน","ธนูโค้งกลับมิธริล","ธนูโค้งกลับอาดามันไทต์","ธนูโค้งกลับตำนาน","ธนูโค้งกลับเทพเจ้า","ธนูโค้งกลับอมตะ","ธนูโค้งกลับปฐมกาล","ธนูเขาสัตว์ผุพัง","ธนูเขาสัตว์ฝึกหัด","ธนูเขาสัตว์เหล็ก","ธนูเขาสัตว์เหล็กกล้า","ธนูเขาสัตว์อัศวิน","ธนูเขาสัตว์มิธริล","ธนูเขาสัตว์อาดามันไทต์","ธนูเขาสัตว์ตำนาน","ธนูเขาสัตว์เทพเจ้า","ธนูเขาสัตว์อมตะ","ธนูเขาสัตว์ปฐมกาล","ธนูรูนมรกต","ธนูถ่านเพลิง","ธนูกระดูกเงา","ธนูผลึกเหมันต์","ธนูอัสนีบาต","ธนูเพลิงโลกันตร์","ธนูจันทร์โลหิต ✧","ธนูสุริยะเทพ ★","ธนูห้วงดารา ✦","ธนูสุริยันอมตะ ✶","ธนูปฐมกาล ❂","ธนูขนนกพายุอัสนี","ธนูไม้แนวหน้า","ธนูยาวหอคอยปราสาท","ธนูผู้ส่งสารที่ไม่เคยถึง","ธนูเหยี่ยวล่าราชสำนักเวลเดรน","ธนูไม้บิดแสงวิญญาณ","ธนูเขากวางทรีแอนต์","ธนูเหล็กกล้าสายเหมือง","ธนูโครงเหล็กเตาหลอม","หน้าไม้รับจ้างตลาดมืด","ธนูทองคำคลังวิญญาณ","ธนูขนนักปราชญ์ไร้หน้า","ธนูวงโคจรหอดูดาว","ธนูซากเรือประมงใต้ดิน","ธนูครีบงูน้ำผู้หิวโหย","ธนูปีกกริฟฟินเมฆา","ธนูกิ่งตะวันนางไม้หนาม","หน้าไม้หกขาป้อมสนิม","ธนูเขี้ยวปากในกำแพง","ธนูกรอบภาพเหมือนมีชีวิต","ธนูรุ้งปริซึมช่างเจียระไน","ธนูกระดูกนักธนูต่างโลก","ธนูกระดูกผู้บูชาหัวใจ","ธนูเขี้ยวไคเมราห้องทดลอง","ธนูกระดูกประติมากรรมเนื้อ","ธนูเส้นประสาทกระตุก","ธนูเส้นเอ็นแมงมุมโพรงใจ","ธนูปีกนกฟีนิกซ์เน่า","ธนูปีกลูกมังกรเถ้า","ธนูเรือนกระจกสีวิหาร","ธนูปีกพิราบเน่าแท่นบูชา","ธนูปีกนกฮูกกินความจำ","ธนูเขากวางโครงกระดูกหิมะ","ธนูขนเหล็กนกสติมฟาเลียน","ธนูเกร็ดมังกรลินด์วอร์มพายุ","ธนูเซนทอร์ทางช้างเผือก","ธนูผู้จุดตะเกียงบันไดดาว","ธนูผีพายุทรายสี่แขน","ธนูผู้แบกเศษโลกแตกสลาย","ธนูปีกไร้ร่างยอดหอคอย","ธนูขนมีดภูตยอดหอคอย"],["หน้าไม้ผุพัง","หน้าไม้ฝึกหัด","หน้าไม้เหล็ก","หน้าไม้เหล็กกล้า","หน้าไม้อัศวิน","หน้าไม้มิธริล","หน้าไม้อาดามันไทต์","หน้าไม้ตำนาน","หน้าไม้เทพเจ้า","หน้าไม้อมตะ","หน้าไม้ปฐมกาล","หน้าไม้หนักผุพัง","หน้าไม้หนักฝึกหัด","หน้าไม้หนักเหล็ก","หน้าไม้หนักเหล็กกล้า","หน้าไม้หนักอัศวิน","หน้าไม้หนักมิธริล","หน้าไม้หนักอาดามันไทต์","หน้าไม้หนักตำนาน","หน้าไม้หนักเทพเจ้า","หน้าไม้หนักอมตะ","หน้าไม้หนักปฐมกาล"],["มีดสั้นผุพัง","มีดสั้นฝึกหัด","มีดสั้นเหล็ก","มีดสั้นเหล็กกล้า","มีดสั้นอัศวิน","มีดสั้นมิธริล","มีดสั้นอาดามันไทต์","มีดสั้นตำนาน","มีดสั้นเทพเจ้า","มีดสั้นอมตะ","มีดสั้นปฐมกาล","มีดคู่ผุพัง","มีดคู่ฝึกหัด","มีดคู่เหล็ก","มีดคู่เหล็กกล้า","มีดคู่อัศวิน","มีดคู่มิธริล","มีดคู่อาดามันไทต์","มีดคู่ตำนาน","มีดคู่เทพเจ้า","มีดคู่อมตะ","มีดคู่ปฐมกาล","คุไนผุพัง","คุไนฝึกหัด","คุไนเหล็ก","คุไนเหล็กกล้า","คุไนอัศวิน","คุไนมิธริล","คุไนอาดามันไทต์","คุไนตำนาน","คุไนเทพเจ้า","คุไนอมตะ","คุไนปฐมกาล","กริชผุพัง","กริชฝึกหัด","กริชเหล็ก","กริชเหล็กกล้า","กริชอัศวิน","กริชมิธริล","กริชอาดามันไทต์","กริชตำนาน","กริชเทพเจ้า","กริชอมตะ","กริชปฐมกาล","คารัมบิตผุพัง","คารัมบิตฝึกหัด","คารัมบิตเหล็ก","คารัมบิตเหล็กกล้า","คารัมบิตอัศวิน","คารัมบิตมิธริล","คารัมบิตอาดามันไทต์","คารัมบิตตำนาน","คารัมบิตเทพเจ้า","คารัมบิตอมตะ","คารัมบิตปฐมกาล","มีดแล่เนื้อผุพัง","มีดแล่เนื้อฝึกหัด","มีดแล่เนื้อเหล็ก","มีดแล่เนื้อเหล็กกล้า","มีดแล่เนื้ออัศวิน","มีดแล่เนื้อมิธริล","มีดแล่เนื้ออาดามันไทต์","มีดแล่เนื้อตำนาน","มีดแล่เนื้อเทพเจ้า","มีดแล่เนื้ออมตะ","มีดแล่เนื้อปฐมกาล","สติเลตโตผุพัง","สติเลตโตฝึกหัด","สติเลตโตเหล็ก","สติเลตโตเหล็กกล้า","สติเลตโตอัศวิน","สติเลตโตมิธริล","สติเลตโตอาดามันไทต์","สติเลตโตตำนาน","สติเลตโตเทพเจ้า","สติเลตโตอมตะ","สติเลตโตปฐมกาล","กริชรูนมรกต","กริชถ่านเพลิง","กริชกระดูกเงา","กริชผลึกเหมันต์","กริชอัสนีบาต","กริชเพลิงโลกันตร์","กริชจันทร์โลหิต ✧","กริชสุริยะเทพ ★","กริชห้วงดารา ✦","กริชสุริยันอมตะ ✶","กริชปฐมกาล ❂","มีดเขี้ยวแวมไพร์","มีดพกทหารเกณฑ์","มีดสั้นหน่วยสอดแนมหลวง","มีดหินดำทหารราบเวลเดรน","มีดขุนนางกอดทรัพย์เวลเดรน","มีดเขี้ยวจิ้งจอกสามหาง","กริชพิษแมงมุมเลือด","มีดสกัดผลึกปูคริสตัล","มีดเหล็กแดงโรงหลอม","มีดไพ่สังหารตลาดมืด","กริชนักฆ่าเงาตลาดมืด","มีดกรีดกระดาษต้องสาป","กริชสะเก็ดดาวอัสเทเรีย","มีดแล่ปลาผีบินได้","กริชเขี้ยวงูน้ำผู้หิวโหย","มีดเหล็กในผึ้งสวนยักษ์","กริชหนามกุหลาบโลหิต","มีดเลาะหนังหมาสงคราม","มีดผ่าตัดศัลยแพทย์สนาม","มีดกรีดแก้วพ่อบ้านไร้หน้า","มีดเหลาเพชรช่างเจียระไน","มีดเขี้ยวหมาสามหัวกระดูก","มีดควักหัวใจนักฆ่าลัทธิ","มีดผ่าตัดหมาเย็บปะ","มีดปากกาผีผู้จดบันทึก","มีดเขี้ยวหนอนเส้นเลือด","กริชเขี้ยวแมงมุมเส้นเอ็น","มีดเขี้ยวค้างคาวถ่าน","มีดเขี้ยวหมาป่าเปลวไฟ","มีดเศษกระจกสีต้องสาป","มีดเขี้ยวงูแท่นบูชา","มีดเกล็ดหิมะไร้ความทรงจำ","มีดเงาในกระจกน้ำแข็ง","มีดเขี้ยวเวนดิโกหุบเหว","มีดเขี้ยวงูกอร์กอนพายุ","มีดครีบปลาคู่ว่ายฟ้า","มีดเขี้ยวอสรพิษโอฟิอูคัส","มีดผลึกน้ำแข็งตัวคลาน","มีดนักล่าเก้าหน้าซากโลก","มีดเข็มเย็บปากนักร้องทูต","มีดขนมีดภูตเฝ้าบัลลังก์"],["หมัดผุพัง","หมัดฝึกหัด","หมัดเหล็ก","หมัดเหล็กกล้า","หมัดอัศวิน","หมัดมิธริล","หมัดอาดามันไทต์","หมัดตำนาน","หมัดเทพเจ้า","หมัดอมตะ","หมัดปฐมกาล","ถุงมือเหล็กผุพัง","ถุงมือเหล็กฝึกหัด","ถุงมือเหล็กเหล็ก","ถุงมือเหล็กเหล็กกล้า","ถุงมือเหล็กอัศวิน","ถุงมือเหล็กมิธริล","ถุงมือเหล็กอาดามันไทต์","ถุงมือเหล็กตำนาน","ถุงมือเหล็กเทพเจ้า","ถุงมือเหล็กอมตะ","ถุงมือเหล็กปฐมกาล","กรงเล็บผุพัง","กรงเล็บฝึกหัด","กรงเล็บเหล็ก","กรงเล็บเหล็กกล้า","กรงเล็บอัศวิน","กรงเล็บมิธริล","กรงเล็บอาดามันไทต์","กรงเล็บตำนาน","กรงเล็บเทพเจ้า","กรงเล็บอมตะ","กรงเล็บปฐมกาล","สนับมือหนามผุพัง","สนับมือหนามฝึกหัด","สนับมือหนามเหล็ก","สนับมือหนามเหล็กกล้า","สนับมือหนามอัศวิน","สนับมือหนามมิธริล","สนับมือหนามอาดามันไทต์","สนับมือหนามตำนาน","สนับมือหนามเทพเจ้า","สนับมือหนามอมตะ","สนับมือหนามปฐมกาล","ถุงมือเพลิงผุพัง","ถุงมือเพลิงฝึกหัด","ถุงมือเพลิงเหล็ก","ถุงมือเพลิงเหล็กกล้า","ถุงมือเพลิงอัศวิน","ถุงมือเพลิงมิธริล","ถุงมือเพลิงอาดามันไทต์","ถุงมือเพลิงตำนาน","ถุงมือเพลิงเทพเจ้า","ถุงมือเพลิงอมตะ","ถุงมือเพลิงปฐมกาล","คาทาร์ผุพัง","คาทาร์ฝึกหัด","คาทาร์เหล็ก","คาทาร์เหล็กกล้า","คาทาร์อัศวิน","คาทาร์มิธริล","คาทาร์อาดามันไทต์","คาทาร์ตำนาน","คาทาร์เทพเจ้า","คาทาร์อมตะ","คาทาร์ปฐมกาล","สนับมือรูนมรกต","สนับมือถ่านเพลิง","สนับมือกระดูกเงา","สนับมือผลึกเหมันต์","สนับมืออัสนีบาต","สนับมือเพลิงโลกันตร์","สนับมือจันทร์โลหิต ✧","สนับมือสุริยะเทพ ★","สนับมือห้วงดารา ✦","สนับมือสุริยันอมตะ ✶","สนับมือปฐมกาล ❂","สนับมือกระดูกมังกรโบราณ","สนับมือเหล็กหยาบ","ปลอกหมัดองครักษ์เหล็ก","สนับมือองครักษ์หลวงไร้หน้า","กรงเล็บสิงโตตราแผ่นดินหลวง","กรงเล็บแมวป่าสี่ตา","กรงเล็บมนุษย์หมาป่าคลั่ง","สว่านหมัดด้วงศิลา","หมัดลูกสูบโกเลมเตาหลอม","สนับมือเกรมลินล้วงกระเป๋า","กรงเล็บสิงโตทองเฝ้าคลัง","กรงเล็บหมึกคลาน","หมัดเกราะผู้เฝ้าดาว","ก้ามเหล็กปูเกราะถ้ำ","กรงเล็บเกล็ดนาคิน","สนับกรงเล็บหมาพุ่มไม้","กรงเล็บเถาหนามผู้เฝ้าสวน","สนับกรงเล็บแร้งสองหัว","กรงเล็บเงาผู้ย่องราตรี","สนับมือกระเบื้องตุ๊กตา","กรงเล็บลิงกระจกขโมยเงา","สนับเหล็กเกราะโครงกระดูก","กรงเล็บวิญญาณมาสเตอร์","กรงเล็บไคเมราเย็บปะ","หมัดประติมากรรมเนื้อต้องห้าม","สนับกรงเล็บปรสิตหัวใจ","หมัดก้อนไขมันกลืนกิน","ก้ามหินปูลาวาเดือด","กรงเล็บมังกรเถ้าถ่าน","สนับมือหินอ่อนทหารรูปปั้น","กรงเล็บอ้อมแขนเทพธิดา","กรงเล็บนกฮูกกินความจำ","เขี้ยวเล็บหมาลากเลื่อนผี","กรงเล็บเวนดิโกกลางพายุ","กรงเล็บหมาป่าเฟนริร์กลืนเทพ","สนับมือฝาแฝดเงาดาว","กรงเล็บอสรพิษราศีสิบสาม","สนับมือลูกเฟืองเนื้อแตกสลาย","กรงเล็บผู้กลืนโลกต่างมิติ","สนับมือโซ่ทองผู้ล่ามทูต","สนับมืองาช้างหุ้มทองบัลลังก์"],["ตำราเวทผุพัง","ตำราเวทฝึกหัด","ตำราเวทเหล็ก","ตำราเวทเหล็กกล้า","ตำราเวทอัศวิน","ตำราเวทมิธริล","ตำราเวทอาดามันไทต์","ตำราเวทตำนาน","ตำราเวทเทพเจ้า","ตำราเวทอมตะ","ตำราเวทปฐมกาล","กริมัวร์ผุพัง","กริมัวร์ฝึกหัด","กริมัวร์เหล็ก","กริมัวร์เหล็กกล้า","กริมัวร์อัศวิน","กริมัวร์มิธริล","กริมัวร์อาดามันไทต์","กริมัวร์ตำนาน","กริมัวร์เทพเจ้า","กริมัวร์อมตะ","กริมัวร์ปฐมกาล","ม้วนคาถาผุพัง","ม้วนคาถาฝึกหัด","ม้วนคาถาเหล็ก","ม้วนคาถาเหล็กกล้า","ม้วนคาถาอัศวิน","ม้วนคาถามิธริล","ม้วนคาถาอาดามันไทต์","ม้วนคาถาตำนาน","ม้วนคาถาเทพเจ้า","ม้วนคาถาอมตะ","ม้วนคาถาปฐมกาล","ตำราต้องห้ามผุพัง","ตำราต้องห้ามฝึกหัด","ตำราต้องห้ามเหล็ก","ตำราต้องห้ามเหล็กกล้า","ตำราต้องห้ามอัศวิน","ตำราต้องห้ามมิธริล","ตำราต้องห้ามอาดามันไทต์","ตำราต้องห้ามตำนาน","ตำราต้องห้ามเทพเจ้า","ตำราต้องห้ามอมตะ","ตำราต้องห้ามปฐมกาล","ตำราเวทรูนมรกต","ตำราเวทถ่านเพลิง","ตำราเวทกระดูกเงา","ตำราเวทผลึกเหมันต์","ตำราเวทอัสนีบาต","ตำราเวทเพลิงโลกันตร์","ตำราเวทจันทร์โลหิต ✧","ตำราเวทสุริยะเทพ ★","ตำราเวทห้วงดารา ✦","ตำราเวทสุริยันอมตะ ✶","ตำราเวทปฐมกาล ❂","กริมัวร์รูนมรกต","กริมัวร์ถ่านเพลิง","กริมัวร์กระดูกเงา","กริมัวร์ผลึกเหมันต์","กริมัวร์อัสนีบาต","กริมัวร์เพลิงโลกันตร์","กริมัวร์จันทร์โลหิต ✧","กริมัวร์สุริยะเทพ ★","กริมัวร์ห้วงดารา ✦","กริมัวร์สุริยันอมตะ ✶","กริมัวร์ปฐมกาล ❂","ม้วนคาถารูนมรกต","ม้วนคาถาถ่านเพลิง","ม้วนคาถากระดูกเงา","ม้วนคาถาผลึกเหมันต์","ม้วนคาถาอัสนีบาต","ม้วนคาถาเพลิงโลกันตร์","ม้วนคาถาจันทร์โลหิต ✧","ม้วนคาถาสุริยะเทพ ★","ม้วนคาถาห้วงดารา ✦","ม้วนคาถาสุริยันอมตะ ✶","ม้วนคาถาปฐมกาล ❂","ตำราต้องห้ามรูนมรกต","ตำราต้องห้ามถ่านเพลิง","ตำราต้องห้ามกระดูกเงา","ตำราต้องห้ามผลึกเหมันต์","ตำราต้องห้ามอัสนีบาต","ตำราต้องห้ามเพลิงโลกันตร์","ตำราต้องห้ามจันทร์โลหิต ✧","ตำราต้องห้ามสุริยะเทพ ★","ตำราต้องห้ามห้วงดารา ✦","ตำราต้องห้ามสุริยันอมตะ ✶","ตำราต้องห้ามปฐมกาล ❂","คัมภีร์ห้วงอเวจีนับพันตา","สมุดคำสั่งแนวหน้า","บันทึกเวทราชสำนักเวลเดรน","ตำราพิธีหลวงเวลเดรนล่ม","ตำราเวทราชสำนักเวลเดรน","คัมภีร์ภูตป่าแสงหลอน","ตำราต้องห้ามเห็ดพิษ","แผนผังอุโมงค์คนแคระ","คัมภีร์วิศวกรรมเตาหลอม","บัญชีหนี้ตลาดมืดลอยฟ้า","สัญญาแลกวิญญาณตลาดมืด","คัมภีร์หน้าว่างอัสเทเรีย","มหาตำราผู้หิวโหย","สมุดปูมเรือกะลาสีจมน้ำ","ศิลาจารึกคลื่นนาคิน","ตำราผีเสื้อราตรีสวนฟ้า","คัมภีร์สวนบุปผาต้องห้าม","ตำราวางเพลิงน้ำมันดิบ","บันทึกคำสาบานอัสเทเรีย","ตำราเป่าแก้วสะท้อนวิญญาณ","คัมภีร์เงาสะท้อนกระจกต้นแบบ","บันทึกต่างโลกผู้เรียกศพ","คัมภีร์มาสเตอร์ที่ไม่ยอมตาย","ตำราอักขระอัญเชิญที่ล้มเหลว","บันทึกการทดลองผลงานชิ้นแรก","คัมภีร์สวดเลือดนักบวชเลือด","บันทึกชีพจรห้องล่างหัวใจ","ตำรากำมะถันเหมืองภูเขาไฟ","ตำราหลอมศาสตรามังกรเถ้า","ตำราสวดมนต์แม่ชีไร้หน้า","คัมภีร์กินคนแท่นบูชา","ตำราความทรงจำที่ถูกลืม","ตำราไหมพรมถักความทรงจำ","ตำราอสนีธันเดอร์เบิร์ด","ตำราพันธนาการหมาป่าเฟนริร์","ตำราแผนที่กลุ่มดาวอัสเทเรีย","ตำราราศีที่สิบสามโอฟิอูคัส","ตำราเศษโลกเย็บต่อมิติ","ตำราเงาของหัวใจซากโลก","ตำราบทสวดนักร้องเย็บปาก","ตำรารายนามห้องยอดหอคอย"],["ค้อนผุพัง","ค้อนฝึกหัด","ค้อนเหล็ก","ค้อนเหล็กกล้า","ค้อนอัศวิน","ค้อนมิธริล","ค้อนอาดามันไทต์","ค้อนตำนาน","ค้อนเทพเจ้า","ค้อนอมตะ","ค้อนปฐมกาล","ค้อนศึกผุพัง","ค้อนศึกฝึกหัด","ค้อนศึกเหล็ก","ค้อนศึกเหล็กกล้า","ค้อนศึกอัศวิน","ค้อนศึกมิธริล","ค้อนศึกอาดามันไทต์","ค้อนศึกตำนาน","ค้อนศึกเทพเจ้า","ค้อนศึกอมตะ","ค้อนศึกปฐมกาล","กระบองหนามผุพัง","กระบองหนามฝึกหัด","กระบองหนามเหล็ก","กระบองหนามเหล็กกล้า","กระบองหนามอัศวิน","กระบองหนามมิธริล","กระบองหนามอาดามันไทต์","กระบองหนามตำนาน","กระบองหนามเทพเจ้า","กระบองหนามอมตะ","กระบองหนามปฐมกาล","มอร์นิ่งสตาร์ผุพัง","มอร์นิ่งสตาร์ฝึกหัด","มอร์นิ่งสตาร์เหล็ก","มอร์นิ่งสตาร์เหล็กกล้า","มอร์นิ่งสตาร์อัศวิน","มอร์นิ่งสตาร์มิธริล","มอร์นิ่งสตาร์อาดามันไทต์","มอร์นิ่งสตาร์ตำนาน","มอร์นิ่งสตาร์เทพเจ้า","มอร์นิ่งสตาร์อมตะ","มอร์นิ่งสตาร์ปฐมกาล","ค้อนจะงอยปากผุพัง","ค้อนจะงอยปากฝึกหัด","ค้อนจะงอยปากเหล็ก","ค้อนจะงอยปากเหล็กกล้า","ค้อนจะงอยปากอัศวิน","ค้อนจะงอยปากมิธริล","ค้อนจะงอยปากอาดามันไทต์","ค้อนจะงอยปากตำนาน","ค้อนจะงอยปากเทพเจ้า","ค้อนจะงอยปากอมตะ","ค้อนจะงอยปากปฐมกาล","ค้อนยักษ์ผุพัง","ค้อนยักษ์ฝึกหัด","ค้อนยักษ์เหล็ก","ค้อนยักษ์เหล็กกล้า","ค้อนยักษ์อัศวิน","ค้อนยักษ์มิธริล","ค้อนยักษ์อาดามันไทต์","ค้อนยักษ์ตำนาน","ค้อนยักษ์เทพเจ้า","ค้อนยักษ์อมตะ","ค้อนยักษ์ปฐมกาล","ค้อนรูนมรกต","ค้อนถ่านเพลิง","ค้อนกระดูกเงา","ค้อนผลึกเหมันต์","ค้อนอัสนีบาต","ค้อนเพลิงโลกันตร์","ค้อนจันทร์โลหิต ✧","ค้อนสุริยะเทพ ★","ค้อนห้วงดารา ✦","ค้อนสุริยันอมตะ ✶","ค้อนปฐมกาล ❂","ค้อนไททันพิฆาตเทพ","กระบองหนามกริมล็อก","ค้อนตอกสลักกำแพง","ค้อนเหล็กทุบประตูวัง","ค้อนช่างก่อกำแพงศพเวลเดรน","ค้อนสิงโตตราแผ่นดินเวลเดรน","ค้อนเปลือกไม้หมีป่า","ค้อนกะโหลกกวางเขากิ่งไม้","ค้อนทุบแร่ด้วงเจาะหิน","ค้อนตีเหล็กหัวหน้าคนงาน","ค้อนทวงหนี้ใต้ดิน","ค้อนสิงโตทองคำ","ค้อนประทับตราขี้ผึ้ง","ค้อนโกเลมตราผนึกดาว","ค้อนสมอเหล็กทะเลสาบมืด","ค้อนเปลือกหอยบาดาล","ค้อนเปลือกหอยทากกรดหนาม","ค้อนศิลาคนแคระหินคลั่ง","ค้อนซุงสัตว์กระทุ้งประตู","ค้อนหินป้อมปราการผู้หิวโหย","ค้อนตุ๊กตากระเบื้องแตกร้าว","ค้อนปรอทเหลวช่างตีกระจก","ค้อนซี่โครงกองศพเดินได้","ค้อนโลงศพเหล็กผู้แบกโลง","ค้อนถังหมักก้อนเนื้อ","ค้อนหินดำผลงานชิ้นแรก","ค้อนเม็ดเลือดขาวกลายพันธุ์","ค้อนห้องล่างของหัวใจ","ค้อนหินโกเลมภูเขาไฟ","ค้อนตีเหล็กช่างตีเหล็กปีศาจ","ค้อนระฆังทองหม่นวิหาร","ค้อนแท่นบูชาอัสเทเรีย","ค้อนตุ๊กตาหิมะสิงวิญญาณ","ค้อนลูกตุ้มผู้เฝ้าหอนาฬิกา","ค้อนสายฟ้าไรจูสะพานพายุ","ค้อนโซ่ตรวนเฟนริร์กลืนพายุ","ค้อนกระทิงดาวเหล็กหอดูดาว","ค้อนดาวตกถล่มหอดูดาว","ค้อนลูกเฟืองเนื้อเมืองจักร","ค้อนผู้แบกเศษโลกถล่มมิติ","ค้อนกระถางไฟทูตสวรรค์","ค้อนระฆังเดินได้ยอดหอคอย"],["ปืนกลหนักผุพัง","ปืนกลหนักฝึกหัด","ปืนกลหนักเหล็ก","ปืนกลหนักเหล็กกล้า","ปืนกลหนักอัศวิน","ปืนกลหนักมิธริล","ปืนกลหนักอาดามันไทต์","ปืนกลหนักตำนาน","ปืนกลหนักเทพเจ้า","ปืนกลหนักอมตะ","ปืนกลหนักปฐมกาล","ปืนกลหนักรูนมรกต","ปืนกลหนักถ่านเพลิง","ปืนกลหนักกระดูกเงา","ปืนกลหนักผลึกเหมันต์","ปืนกลหนักอัสนีบาต","ปืนกลหนักเพลิงโลกันตร์","ปืนกลหนักจันทร์โลหิต ✧","ปืนกลหนักสุริยะเทพ ★","ปืนกลหนักห้วงดารา ✦","ปืนกลหนักสุริยันอมตะ ✶","ปืนกลหนักปฐมกาล ❂","ปืนกลตั้งแท่นกำแพง","ปืนกลหนักป้อมปราสาท","ปืนใหญ่เครื่องยิงหินเวลเดรน","ปืนใหญ่ราชสีห์ปราการเวลเดรน","ปืนกลหนักขุนเขาหมอก","ปืนกลหนักปราการรากไม้","ปืนกลหนักรางรถแร่","ปืนใหญ่ไอน้ำโกเลม","ปืนใหญ่ดาดฟ้าตลาดมืด","ปืนใหญ่ป้อมคลังทอง","ปืนใหญ่แท่นอ่านคัมภีร์","ปืนใหญ่ป้อมหอดูดาว","ปืนใหญ่กราบเรือใต้ดิน","ปืนใหญ่กระแสน้ำวนบาดาล","ปืนใหญ่ละอองดอกไม้กินคน","ปืนใหญ่ศิลาคนแคระหินคลั่ง","ปืนใหญ่กระทุ้งกำแพงป้อม","ปืนใหญ่ศิลาป้อมผู้หิวโหย","ปืนใหญ่หลอมแก้วคนเป่าแก้ว","ปืนใหญ่สะท้อนความกลัว","ปืนใหญ่พลาสม่าจักรกลร้าง","ปืนใหญ่โลงศพทุ่งเถ้า","ปืนใหญ่ถังหมักชีวภาพ","ปืนใหญ่ระเบิดผนึกห้องอัญเชิญ","ปืนใหญ่ลิ่มเลือดระเบิด","ปืนใหญ่สูบฉีดห้องล่างหัวใจ","ปืนใหญ่แมกมาหนอนลาวา","ปืนใหญ่ลมหายใจมังกรเถ้า","ปืนใหญ่เสียงระฆังหลอน","ปืนใหญ่วิญญาณฮีโร่ถูกขัง","ปืนใหญ่ลูกหิมะสิงวิญญาณ","ปืนใหญ่ฟันหนอนน้ำแข็งยักษ์","ปืนใหญ่อสนีธันเดอร์เบิร์ด","ปืนใหญ่เสียงคำรามเฟนริร์","ปืนใหญ่กล้องดูดาวอัสเทเรีย","ปืนใหญ่ดาราจักรโอฟิอูคัส","ปืนใหญ่ปากยักษ์เดินได้","ปืนใหญ่ผู้กลืนโลกความว่างดำ","ปืนใหญ่กระถางไฟยอดหอคอย","ปืนใหญ่ระฆังยอดหอคอยนิรันดร์"],["ปืนพกผุพัง","ปืนพกฝึกหัด","ปืนพกเหล็ก","ปืนพกเหล็กกล้า","ปืนพกอัศวิน","ปืนพกมิธริล","ปืนพกอาดามันไทต์","ปืนพกตำนาน","ปืนพกเทพเจ้า","ปืนพกอมตะ","ปืนพกปฐมกาล","ปืนพกรูนมรกต","ปืนพกถ่านเพลิง","ปืนพกกระดูกเงา","ปืนพกผลึกเหมันต์","ปืนพกอัสนีบาต","ปืนพกเพลิงโลกันตร์","ปืนพกจันทร์โลหิต ✧","ปืนพกสุริยะเทพ ★","ปืนพกห้วงดารา ✦","ปืนพกสุริยันอมตะ ✶","ปืนพกปฐมกาล ❂","ปืนพกเหล็กคาบศิลาเวลเดรน","ปืนพกนายกองเวลเดรน","ปืนพกผู้ส่งสารปราการหลวง","ปืนพกทองขุนนางเวลเดรน","ปืนพกไม้เงาป่ามืด","ปืนพกเขี้ยวเลือดป่ามืด","ปืนพกสกัดหินคนแคระ","ปืนพกปะทุลาวาคนแคระ","ปืนพกโจรสลัดลอยฟ้า","ปืนพกทองคำคลังมืด","ปืนพกสลักอักษรรูน","ปืนพกกลไกดวงดาว","ปืนพกยิงฉมวกชาวประมง","ปืนพกไข่มุกน้ำลึก","ปืนพกหนามกรดหอยทาก","ปืนพกหนามกุหลาบนางไม้","ปืนพกเพลิงน้ำมันช่างวางเพลิง","ปืนพกเงาสังหารผู้ย่องราตรี","ปืนพกเศษแก้วนักเต้นคู่","ปืนพกปรอทเหลวร่างปรอท","ปืนพกทหารปืนต่างโลก","ปืนพกสังหารนักฆ่าลัทธิ","ปืนพกเข็มฉีดยาโฮมุนคูลัส","ปืนพกหุ่นทดลองไร้หน้า","ปืนพกเข็มดูดไรดูดเลือด","ปืนพกชีพจรผู้คุมจังหวะ","ปืนพกเหล็กไนออบซิเดียน","ปืนพกสะเก็ดไฟช่างตีเหล็กปีศาจ","ปืนพกหน้ากากทองนักบวช","ปืนพกเขี้ยวงูแท่นบูชา","ปืนพกโคมไฟยามประตูหิมะ","ปืนพกเข็มถักแม่มดไหมพรม","ปืนพกสายฟ้าไรจูพายุ","ปืนพกเหล็กไนแมนติคอร์พายุ","ปืนพกเข็มทิศหอดูดาว","ปืนพกตะเกียงดาวผู้เฝ้าบันได","ปืนพกฟันเฟืองเนื้อแตกสลาย","ปืนพกนักล่าเก้าหน้าต่างโลก","ปืนพกแสงพิพากษาประตูทอง","ปืนพกขนมีดภูตบัลลังก์"],["คทาแสงผุพัง","คทาแสงฝึกหัด","คทาแสงเหล็ก","คทาแสงเหล็กกล้า","คทาแสงอัศวิน","คทาแสงมิธริล","คทาแสงอาดามันไทต์","คทาแสงตำนาน","คทาแสงเทพเจ้า","คทาแสงอมตะ","คทาแสงปฐมกาล","คทาปีกเทวดาผุพัง","คทาปีกเทวดาฝึกหัด","คทาปีกเทวดาเหล็ก","คทาปีกเทวดาเหล็กกล้า","คทาปีกเทวดาอัศวิน","คทาปีกเทวดามิธริล","คทาปีกเทวดาอาดามันไทต์","คทาปีกเทวดาตำนาน","คทาปีกเทวดาเทพเจ้า","คทาปีกเทวดาอมตะ","คทาปีกเทวดาปฐมกาล","คทาตะเกียงศักดิ์สิทธิ์ผุพัง","คทาตะเกียงศักดิ์สิทธิ์ฝึกหัด","คทาตะเกียงศักดิ์สิทธิ์เหล็ก","คทาตะเกียงศักดิ์สิทธิ์เหล็กกล้า","คทาตะเกียงศักดิ์สิทธิ์อัศวิน","คทาตะเกียงศักดิ์สิทธิ์มิธริล","คทาตะเกียงศักดิ์สิทธิ์อาดามันไทต์","คทาตะเกียงศักดิ์สิทธิ์ตำนาน","คทาตะเกียงศักดิ์สิทธิ์เทพเจ้า","คทาตะเกียงศักดิ์สิทธิ์อมตะ","คทาตะเกียงศักดิ์สิทธิ์ปฐมกาล","คทาคริสตัลเทพผุพัง","คทาคริสตัลเทพฝึกหัด","คทาคริสตัลเทพเหล็ก","คทาคริสตัลเทพเหล็กกล้า","คทาคริสตัลเทพอัศวิน","คทาคริสตัลเทพมิธริล","คทาคริสตัลเทพอาดามันไทต์","คทาคริสตัลเทพตำนาน","คทาคริสตัลเทพเทพเจ้า","คทาคริสตัลเทพอมตะ","คทาคริสตัลเทพปฐมกาล","คทาแสงรูนมรกต","คทาแสงถ่านเพลิง","คทาแสงกระดูกเงา","คทาแสงผลึกเหมันต์","คทาแสงอัสนีบาต","คทาแสงเพลิงโลกันตร์","คทาแสงจันทร์โลหิต ✧","คทาแสงสุริยะเทพ ★","คทาแสงห้วงดารา ✦","คทาแสงสุริยันอมตะ ✶","คทาแสงปฐมกาล ❂","คทาปีกเทวดารูนมรกต","คทาปีกเทวดาถ่านเพลิง","คทาปีกเทวดากระดูกเงา","คทาปีกเทวดาผลึกเหมันต์","คทาปีกเทวดาอัสนีบาต","คทาปีกเทวดาเพลิงโลกันตร์","คทาปีกเทวดาจันทร์โลหิต ✧","คทาปีกเทวดาสุริยะเทพ ★","คทาปีกเทวดาห้วงดารา ✦","คทาปีกเทวดาสุริยันอมตะ ✶","คทาปีกเทวดาปฐมกาล ❂","คทาตะเกียงศักดิ์สิทธิ์รูนมรกต","คทาตะเกียงศักดิ์สิทธิ์ถ่านเพลิง","คทาตะเกียงศักดิ์สิทธิ์กระดูกเงา","คทาตะเกียงศักดิ์สิทธิ์ผลึกเหมันต์","คทาตะเกียงศักดิ์สิทธิ์อัสนีบาต","คทาตะเกียงศักดิ์สิทธิ์เพลิงโลกันตร์","คทาตะเกียงศักดิ์สิทธิ์จันทร์โลหิต ✧","คทาตะเกียงศักดิ์สิทธิ์สุริยะเทพ ★","คทาตะเกียงศักดิ์สิทธิ์ห้วงดารา ✦","คทาตะเกียงศักดิ์สิทธิ์สุริยันอมตะ ✶","คทาตะเกียงศักดิ์สิทธิ์ปฐมกาล ❂","คทาคริสตัลเทพรูนมรกต","คทาคริสตัลเทพถ่านเพลิง","คทาคริสตัลเทพกระดูกเงา","คทาคริสตัลเทพผลึกเหมันต์","คทาคริสตัลเทพอัสนีบาต","คทาคริสตัลเทพเพลิงโลกันตร์","คทาคริสตัลเทพจันทร์โลหิต ✧","คทาคริสตัลเทพสุริยะเทพ ★","คทาคริสตัลเทพห้วงดารา ✦","คทาคริสตัลเทพสุริยันอมตะ ✶","คทาคริสตัลเทพปฐมกาล ❂","คทาสวดสนามรบ","คทาโบสถ์ปราสาทหลวง","คทานักบวชหลวงหินดำ","คทาราชาแห่งเวลเดรนหินดำ","คทาพฤกษาเรืองแสง","คทาอำพันป่าดึกดำบรรพ์","คทาจีโอดเรืองแสง","คทาเฟืองเพลิงสุริยะ","คทาหมุนวงล้อปีศาจ","คทาตราชั่งนายตลาดมืด","คทาบรรณารักษ์ไร้หน้า","คทาวงแหวนดาราศาสตร์","คทาเข็มทิศกะลาสีเพรียง","คทาไข่มุกจ้าวบาดาล","คทาเกสรผึ้งสวนกลางฟ้า","คทามงกุฎพฤกษาผู้เฝ้าสวน","คทาไม้กลองมือกลองศพ","คทากุญแจหอคอยป้อมร้าง","คทาถาดเงินพ่อบ้านไร้หน้า","คทานกยูงกระจกปริซึม","คทากะโหลกสามหัวกระดูก","คทาอัญเชิญมาสเตอร์อมตะ","คทาภูตมานาห้องทดลอง","คทาวงเวทผู้คุมห้องอัญเชิญ","คทานักบวชเลือดชีพจร","คทาชีพจรห้องล่างหัวใจ","คทาขนนกฟีนิกซ์เน่า","คทาเพลิงเถ้าถ่านราชันมังกร","คทาเทียนศักดิ์สิทธิ์ริบหรี่","คทาอ้อมแขนเทพธิดาห้วงดาว","คทาภูตเกล็ดหิมะเมืองหนาว","คทาผลึกน้ำแข็งราชินีผู้ลืม","คทาอสนีวาลคิรีสะพานพายุ","คทาการล่าป่าเถื่อนเหวพายุ","คทาโถดาวผู้แบกทางช้างเผือก","คทาอสรพิษโอฟิอูคัสดาราจักร","คทาป่าเห็ดยักษ์ต่างมิติ","คทาผู้กลืนโลกเศษแสงขาว","คทากระถางไฟยอดหอคอย","คทาสิ่งที่หลับในยอดหอคอย"],["เคียวมรณะผุพัง","เคียวมรณะฝึกหัด","เคียวมรณะเหล็ก","เคียวมรณะเหล็กกล้า","เคียวมรณะอัศวิน","เคียวมรณะมิธริล","เคียวมรณะอาดามันไทต์","เคียวมรณะตำนาน","เคียวมรณะเทพเจ้า","เคียวมรณะอมตะ","เคียวมรณะปฐมกาล","เคียวยมทูตผุพัง","เคียวยมทูตฝึกหัด","เคียวยมทูตเหล็ก","เคียวยมทูตเหล็กกล้า","เคียวยมทูตอัศวิน","เคียวยมทูตมิธริล","เคียวยมทูตอาดามันไทต์","เคียวยมทูตตำนาน","เคียวยมทูตเทพเจ้า","เคียวยมทูตอมตะ","เคียวยมทูตปฐมกาล","เคียวคู่ผุพัง","เคียวคู่ฝึกหัด","เคียวคู่เหล็ก","เคียวคู่เหล็กกล้า","เคียวคู่อัศวิน","เคียวคู่มิธริล","เคียวคู่อาดามันไทต์","เคียวคู่ตำนาน","เคียวคู่เทพเจ้า","เคียวคู่อมตะ","เคียวคู่ปฐมกาล","เคียวจันทร์ดำผุพัง","เคียวจันทร์ดำฝึกหัด","เคียวจันทร์ดำเหล็ก","เคียวจันทร์ดำเหล็กกล้า","เคียวจันทร์ดำอัศวิน","เคียวจันทร์ดำมิธริล","เคียวจันทร์ดำอาดามันไทต์","เคียวจันทร์ดำตำนาน","เคียวจันทร์ดำเทพเจ้า","เคียวจันทร์ดำอมตะ","เคียวจันทร์ดำปฐมกาล","คุซาริกามะผุพัง","คุซาริกามะฝึกหัด","คุซาริกามะเหล็ก","คุซาริกามะเหล็กกล้า","คุซาริกามะอัศวิน","คุซาริกามะมิธริล","คุซาริกามะอาดามันไทต์","คุซาริกามะตำนาน","คุซาริกามะเทพเจ้า","คุซาริกามะอมตะ","คุซาริกามะปฐมกาล","เคียวยมทูตรูนมรกต","เคียวยมทูตถ่านเพลิง","เคียวยมทูตกระดูกเงา","เคียวยมทูตผลึกเหมันต์","เคียวยมทูตอัสนีบาต","เคียวยมทูตเพลิงโลกันตร์","เคียวยมทูตจันทร์โลหิต ✧","เคียวยมทูตสุริยะเทพ ★","เคียวยมทูตห้วงดารา ✦","เคียวยมทูตสุริยันอมตะ ✶","เคียวยมทูตปฐมกาล ❂","เคียวคู่รูนมรกต","เคียวคู่ถ่านเพลิง","เคียวคู่กระดูกเงา","เคียวคู่ผลึกเหมันต์","เคียวคู่อัสนีบาต","เคียวคู่เพลิงโลกันตร์","เคียวคู่จันทร์โลหิต ✧","เคียวคู่สุริยะเทพ ★","เคียวคู่ห้วงดารา ✦","เคียวคู่สุริยันอมตะ ✶","เคียวคู่ปฐมกาล ❂","เคียวจันทร์ดำรูนมรกต","เคียวจันทร์ดำถ่านเพลิง","เคียวจันทร์ดำกระดูกเงา","เคียวจันทร์ดำผลึกเหมันต์","เคียวจันทร์ดำอัสนีบาต","เคียวจันทร์ดำเพลิงโลกันตร์","เคียวจันทร์ดำจันทร์โลหิต ✧","เคียวจันทร์ดำสุริยะเทพ ★","เคียวจันทร์ดำห้วงดารา ✦","เคียวจันทร์ดำสุริยันอมตะ ✶","เคียวจันทร์ดำปฐมกาล ❂","คุซาริกามะรูนมรกต","คุซาริกามะถ่านเพลิง","คุซาริกามะกระดูกเงา","คุซาริกามะผลึกเหมันต์","คุซาริกามะอัสนีบาต","คุซาริกามะเพลิงโลกันตร์","คุซาริกามะจันทร์โลหิต ✧","คุซาริกามะสุริยะเทพ ★","คุซาริกามะห้วงดารา ✦","คุซาริกามะสุริยันอมตะ ✶","คุซาริกามะปฐมกาล ❂","เคียวกระดูกมังกรศพ","เคียวเกี่ยวเถากำแพง","เคียวผู้เฝ้าสุสานปราสาท","เคียวเพชฌฆาตหลวงเวลเดรน","เคียวทหารเกณฑ์ชาวนาเวลเดรน","เคียวเถาหนามเกาะลอย","เคียวขาแมงมุมเลือด","เคียวเกี่ยวผลึกถ้ำลึก","เคียวโซ่ตรวนโกเลม","เคียวกรงเล็บฮาร์ปี้ลมกรด","เคียวเก็บเกี่ยววิญญาณตลาดมืด","เคียวปีกกระดาษหนังสือบิน","เคียวสุริยุปราคาหอสมุด","เคียวตะขอจับปลาถ้ำลึก","เคียวกระแสน้ำวนใต้พิภพ","เคียวหุ่นไล่กากลางฟ้า","เคียวตัดบุปผาร่วงโรย","เคียวตะขอเกี่ยวศพคูน้ำ","เคียวเก็บวิญญาณผู้ถือคำสาบาน","เคียวผีในกระจกสะท้อน","เคียวตัดเงาคนไร้เงา","เคียวกระดูกม้าศึกซากศพ","เคียวผู้เก็บเกี่ยวทุ่งศพ","เคียวภูตมานาหลุดผนึก","เคียวตัดโซ่ผู้คุมห้องอัญเชิญ","เคียวลิ้นหัวใจกลืนเลือด","เคียวตัดชีพจรผู้คุมจังหวะ","เคียวภูตเถ้าควันพิษ","เคียวเปลวเพลิงยักษ์หลอมเหล็ก","เคียวแม่ชีไร้หน้าวิหาร","เคียวเก็บเกี่ยววิญญาณถูกขัง","เคียวภูตเกล็ดหิมะเยือกแข็ง","เคียวหนอนน้ำแข็งใต้พื้นหิมะ","เคียวเกือกม้าไนต์แมร์พายุ","เคียวอัศวินไร้หนังนัคเกลาวี","เคียวหางแพะทะเลดวงดาว","เคียวโซ่ตรวนนักโทษแอนโดรเมดา","เคียวภูตน้ำแข็งไร้หน้าต่างโลก","เคียวเงาของหัวใจผู้กลืนโลก","เคียวปีกไร้ร่างประตูทอง","เคียวทูตตกสวรรค์นิรันดร์"],["โล่กลมผุพัง","โล่กลมฝึกหัด","โล่กลมเหล็ก","โล่กลมเหล็กกล้า","โล่กลมอัศวิน","โล่กลมมิธริล","โล่กลมอาดามันไทต์","โล่กลมตำนาน","โล่กลมเทพเจ้า","โล่กลมอมตะ","โล่กลมปฐมกาล","โล่หยดน้ำผุพัง","โล่หยดน้ำฝึกหัด","โล่หยดน้ำเหล็ก","โล่หยดน้ำเหล็กกล้า","โล่หยดน้ำอัศวิน","โล่หยดน้ำมิธริล","โล่หยดน้ำอาดามันไทต์","โล่หยดน้ำตำนาน","โล่หยดน้ำเทพเจ้า","โล่หยดน้ำอมตะ","โล่หยดน้ำปฐมกาล","โล่ทาวเวอร์ผุพัง","โล่ทาวเวอร์ฝึกหัด","โล่ทาวเวอร์เหล็ก","โล่ทาวเวอร์เหล็กกล้า","โล่ทาวเวอร์อัศวิน","โล่ทาวเวอร์มิธริล","โล่ทาวเวอร์อาดามันไทต์","โล่ทาวเวอร์ตำนาน","โล่ทาวเวอร์เทพเจ้า","โล่ทาวเวอร์อมตะ","โล่ทาวเวอร์ปฐมกาล","โล่หนามผุพัง","โล่หนามฝึกหัด","โล่หนามเหล็ก","โล่หนามเหล็กกล้า","โล่หนามอัศวิน","โล่หนามมิธริล","โล่หนามอาดามันไทต์","โล่หนามตำนาน","โล่หนามเทพเจ้า","โล่หนามอมตะ","โล่หนามปฐมกาล","โล่กลมรูนมรกต","โล่กลมถ่านเพลิง","โล่กลมกระดูกเงา","โล่กลมผลึกเหมันต์","โล่กลมอัสนีบาต","โล่กลมเพลิงโลกันตร์","โล่กลมจันทร์โลหิต ✧","โล่กลมสุริยะเทพ ★","โล่กลมห้วงดารา ✦","โล่กลมสุริยันอมตะ ✶","โล่กลมปฐมกาล ❂","โล่หยดน้ำรูนมรกต","โล่หยดน้ำถ่านเพลิง","โล่หยดน้ำกระดูกเงา","โล่หยดน้ำผลึกเหมันต์","โล่หยดน้ำอัสนีบาต","โล่หยดน้ำเพลิงโลกันตร์","โล่หยดน้ำจันทร์โลหิต ✧","โล่หยดน้ำสุริยะเทพ ★","โล่หยดน้ำห้วงดารา ✦","โล่หยดน้ำสุริยันอมตะ ✶","โล่หยดน้ำปฐมกาล ❂","โล่ทาวเวอร์รูนมรกต","โล่ทาวเวอร์ถ่านเพลิง","โล่ทาวเวอร์กระดูกเงา","โล่ทาวเวอร์ผลึกเหมันต์","โล่ทาวเวอร์อัสนีบาต","โล่ทาวเวอร์เพลิงโลกันตร์","โล่ทาวเวอร์จันทร์โลหิต ✧","โล่ทาวเวอร์สุริยะเทพ ★","โล่ทาวเวอร์ห้วงดารา ✦","โล่ทาวเวอร์สุริยันอมตะ ✶","โล่ทาวเวอร์ปฐมกาล ❂","โล่หนามรูนมรกต","โล่หนามถ่านเพลิง","โล่หนามกระดูกเงา","โล่หนามผลึกเหมันต์","โล่หนามอัสนีบาต","โล่หนามเพลิงโลกันตร์","โล่หนามจันทร์โลหิต ✧","โล่หนามสุริยะเทพ ★","โล่หนามห้วงดารา ✦","โล่หนามสุริยันอมตะ ✶","โล่หนามปฐมกาล ❂","โล่ไม้ตอกเหล็กเวลเดรน","โล่ตราสิงโตเวลเดรน","โล่แนวรบศพปราการเวลเดรน","โล่อัลดริกปราการสุดท้าย","โล่เปลือกไม้โบราณเกาะลอย","โล่กระดองแม่แมงมุมเลือด","โล่คริสตัลปูเหมือง","โล่ประตูเตาหลอมคนแคระ","โล่ตราไพ่โพธิ์ดำ","โล่ตราสิงโตทองคำ","โล่ศิลาผนึกหอสมุด","โล่ตราผนึกอัสเทเรีย","โล่กระดองปูเกราะเหล็ก","โล่เกล็ดงูน้ำผู้หิวโหย","โล่กลีบดอกไม้กินคน","โล่ทานตะวันเขี้ยวเหล็ก","โล่เหล็กหนาป้อมหน้าไม้","โล่กำแพงศิลาป้อมผู้หิวโหย","โล่กรอบภาพเหมือนต้องสาป","โล่กระจกต้นแบบสะท้อนกลับ","โล่โครงเหล็กจักรกลร้าง","โล่ฝาโลงศพต้องสาป","โล่อักขระผู้พิทักษ์ผนึก","โล่ซี่กรงเดินได้ต้องสาป","โล่เม็ดเลือดขาวกลายพันธุ์","โล่กระดูกอ่อนอัศวินหัวใจ","โล่หินบะซอลต์โกเลมลาวา","โล่เกล็ดอกมังกรเถ้าถ่าน","โล่กระจกสีภูตวิหาร","โล่ศรัทธาแตกอัศวินต้องสาป","โล่เกราะอัศวินแช่แข็ง","โล่หน้าปัดหอนาฬิกาน้ำแข็ง","โล่ปีกเหล็กวาลคิรีถูกสาป","โล่เกล็ดลินด์วอร์มกันพายุ","โล่ปีกหงส์ดาวทางช้างเผือก","โล่บัลลังก์ดาวราชินีฟ้า","โล่ตัวชนหัวหินหกขา","โล่หน้ากากเหล็กอสูรศึก","โล่ทองทูตเฝ้าประตูยอดหอ","โล่บัลลังก์ยอดหอคอยนิรันดร์"],["ปืนกลเบาผุพัง","ปืนกลเบาฝึกหัด","ปืนกลเบาเหล็ก","ปืนกลเบาเหล็กกล้า","ปืนกลเบาอัศวิน","ปืนกลเบามิธริล","ปืนกลเบาอาดามันไทต์","ปืนกลเบาตำนาน","ปืนกลเบาเทพเจ้า","ปืนกลเบาอมตะ","ปืนกลเบาปฐมกาล","ปืนกลเบารูนมรกต","ปืนกลเบาถ่านเพลิง","ปืนกลเบากระดูกเงา","ปืนกลเบาผลึกเหมันต์","ปืนกลเบาอัสนีบาต","ปืนกลเบาเพลิงโลกันตร์","ปืนกลเบาจันทร์โลหิต ✧","ปืนกลเบาสุริยะเทพ ★","ปืนกลเบาห้วงดารา ✦","ปืนกลเบาสุริยันอมตะ ✶","ปืนกลเบาปฐมกาล ❂","ปืนยิงเร็วลำกล้องสั้น","ปืนกลเบาราชองครักษ์","ปืนกลเบาองครักษ์หลวงไร้หน้า","ปืนกลเบาเหยี่ยวล่าราชสำนัก","ปืนยิงเร็วพรานเกาะลอย","ปืนกลเบาใยโลหิต","ปืนกลเบาแรงดันไอน้ำ","ปืนกลเบาหม้อไอน้ำ","ปืนกลเบาเรือเหาะเถื่อน","ปืนกลเบามังกรพายุ","ปืนกลเบาหมึกกระหายเลือด","ปืนกลเบาแสงดารา","ปืนกลเบาแรงดันน้ำถ้ำ","ปืนกลเบาฟองอากาศมรณะ","ปืนกลเบาเข็มผึ้งสวนยักษ์","ปืนกลเบาเมล็ดทานตะวันเขี้ยว","ปืนกลเบาลูกดอกกลจักรหกขา","ปืนกลเบาเข็มผ่าตัดสนาม","ปืนกลเบาเข็มคริสตัลโคมระย้า","ปืนกลเบาลำแสงปริซึมเจียระไน","ปืนกลเบาเกราะจักรกลร้าง","ปืนกลเบาโลหิตผู้บูชาหัวใจ","ปืนกลเบามานาหลุดผนึก","ปืนกลเบาปลิงดูดมานา","ปืนกลเบาแรงดันเส้นเลือด","ปืนกลเบาใยเส้นเอ็นแมงมุม","ปืนกลเบาถ่านเพลิงค้างคาว","ปืนกลเบาเขี้ยวหมาป่าเปลวไฟ","ปืนกลเบาเศษกระจกสีวิหาร","ปืนกลเบาฝูงพิราบเน่าวิหาร","ปืนกลเบาเกล็ดหิมะพายุหนาว","ปืนกลเบาหมาลากเลื่อนผีหิมะ","ปืนกลเบาขนเหล็กสติมฟาเลียน","ปืนกลเบาเกล็ดงูกอร์กอน","ปืนกลเบาขนนกหงส์ดาว","ปืนกลเบาฝนดาวตกมีชีวิต","ปืนกลเบาผลึกน้ำแข็งต่างโลก","ปืนกลเบาตัวจิกสามคอซากโลก","ปืนกลเบาตาวงล้อเฝ้าหอคอย","ปืนกลเบาทูตวงแหวนพันตา"],["สไนเปอร์ผุพัง","สไนเปอร์ฝึกหัด","สไนเปอร์เหล็ก","สไนเปอร์เหล็กกล้า","สไนเปอร์อัศวิน","สไนเปอร์มิธริล","สไนเปอร์อาดามันไทต์","สไนเปอร์ตำนาน","สไนเปอร์เทพเจ้า","สไนเปอร์อมตะ","สไนเปอร์ปฐมกาล","สไนเปอร์รูนมรกต","สไนเปอร์ถ่านเพลิง","สไนเปอร์กระดูกเงา","สไนเปอร์ผลึกเหมันต์","สไนเปอร์อัสนีบาต","สไนเปอร์เพลิงโลกันตร์","สไนเปอร์จันทร์โลหิต ✧","สไนเปอร์สุริยะเทพ ★","สไนเปอร์ห้วงดารา ✦","สไนเปอร์สุริยันอมตะ ✶","สไนเปอร์ปฐมกาล ❂","ปืนยาวหอสังเกตการณ์","ปืนสไนเปอร์ยอดหอคอยหลวง","ปืนสไนเปอร์หอคอยปราการหลวง","ปืนสไนเปอร์นักเวทราชสำนัก","ปืนยาวซุ่มยิงยอดไม้","ปืนสไนเปอร์กวางเงา","ปืนยาวส่องไฟอุโมงค์","ปืนสไนเปอร์ลำกล้องเพลิง","ปืนยาวซุ่มยิงสะพานเชือก","ปืนสไนเปอร์เงาตลาดมืด","ปืนยาวสไนเปอร์หอสมุดมืด","ปืนสไนเปอร์ลำแสงอัสเทเรีย","ปืนยาวล่าซาลาแมนเดอร์ถ้ำ","ปืนสไนเปอร์แสงปลาโคม","ปืนสไนเปอร์ขนนกกริฟฟินเมฆ","ปืนสไนเปอร์ตะวันผู้เฝ้าสวน","ปืนยาวน้ำแข็งทหารแช่แข็ง","ปืนสไนเปอร์คำสาบานผู้ถือสัตย์","ปืนสไนเปอร์เลนส์ผีในกระจก","ปืนสไนเปอร์เงาสะท้อนต้นแบบ","ปืนสไนเปอร์ทหารปืนต่างโลก","ปืนสไนเปอร์วิญญาณมาสเตอร์","ปืนสไนเปอร์คลื่นสมองในโหล","ปืนสไนเปอร์ผีผู้จดบันทึก","ปืนสไนเปอร์ไฟฟ้าเส้นประสาท","ปืนสไนเปอร์งูหลอดเลือดแดง","ปืนสไนเปอร์ควันพิษภูเขาไฟ","ปืนสไนเปอร์ฉมวกโรงหลอมยักษ์","ปืนสไนเปอร์ปีกหักเทวดา","ปืนสไนเปอร์ห้วงดาวเทพธิดา","ปืนสไนเปอร์ตานกฮูกกินความจำ","ปืนสไนเปอร์เงากระจกน้ำแข็ง","ปืนสไนเปอร์หอกวาลคิรีพายุ","ปืนสไนเปอร์หนวดคราเคนพายุ","ปืนสไนเปอร์ศรเซนทอร์ดาว","ปืนสไนเปอร์มาสเตอร์ไร้จุดจบ","ปืนสไนเปอร์พายุทรายสี่แขน","ปืนสไนเปอร์เงาของหัวใจ","ปืนสไนเปอร์หอกแสงยอดหอ","ปืนสไนเปอร์บัลลังก์ยอดหอคอย"],["หอกผุพัง","หอกฝึกหัด","หอกเหล็ก","หอกเหล็กกล้า","หอกอัศวิน","หอกมิธริล","หอกอาดามันไทต์","หอกตำนาน","หอกเทพเจ้า","หอกอมตะ","หอกปฐมกาล","ง้าวยาวผุพัง","ง้าวยาวฝึกหัด","ง้าวยาวเหล็ก","ง้าวยาวเหล็กกล้า","ง้าวยาวอัศวิน","ง้าวยาวมิธริล","ง้าวยาวอาดามันไทต์","ง้าวยาวตำนาน","ง้าวยาวเทพเจ้า","ง้าวยาวอมตะ","ง้าวยาวปฐมกาล","ตรีศูลผุพัง","ตรีศูลฝึกหัด","ตรีศูลเหล็ก","ตรีศูลเหล็กกล้า","ตรีศูลอัศวิน","ตรีศูลมิธริล","ตรีศูลอาดามันไทต์","ตรีศูลตำนาน","ตรีศูลเทพเจ้า","ตรีศูลอมตะ","ตรีศูลปฐมกาล","ฮัลเบิร์ดผุพัง","ฮัลเบิร์ดฝึกหัด","ฮัลเบิร์ดเหล็ก","ฮัลเบิร์ดเหล็กกล้า","ฮัลเบิร์ดอัศวิน","ฮัลเบิร์ดมิธริล","ฮัลเบิร์ดอาดามันไทต์","ฮัลเบิร์ดตำนาน","ฮัลเบิร์ดเทพเจ้า","ฮัลเบิร์ดอมตะ","ฮัลเบิร์ดปฐมกาล","หอกฉมวกผุพัง","หอกฉมวกฝึกหัด","หอกฉมวกเหล็ก","หอกฉมวกเหล็กกล้า","หอกฉมวกอัศวิน","หอกฉมวกมิธริล","หอกฉมวกอาดามันไทต์","หอกฉมวกตำนาน","หอกฉมวกเทพเจ้า","หอกฉมวกอมตะ","หอกฉมวกปฐมกาล","ง้าวจีนผุพัง","ง้าวจีนฝึกหัด","ง้าวจีนเหล็ก","ง้าวจีนเหล็กกล้า","ง้าวจีนอัศวิน","ง้าวจีนมิธริล","ง้าวจีนอาดามันไทต์","ง้าวจีนตำนาน","ง้าวจีนเทพเจ้า","ง้าวจีนอมตะ","ง้าวจีนปฐมกาล","หอกอัศวินผุพัง","หอกอัศวินฝึกหัด","หอกอัศวินเหล็ก","หอกอัศวินเหล็กกล้า","หอกอัศวินอัศวิน","หอกอัศวินมิธริล","หอกอัศวินอาดามันไทต์","หอกอัศวินตำนาน","หอกอัศวินเทพเจ้า","หอกอัศวินอมตะ","หอกอัศวินปฐมกาล","หอกรูนมรกต","หอกถ่านเพลิง","หอกกระดูกเงา","หอกผลึกเหมันต์","หอกอัสนีบาต","หอกเพลิงโลกันตร์","หอกจันทร์โลหิต ✧","หอกสุริยะเทพ ★","หอกห้วงดารา ✦","หอกสุริยันอมตะ ✶","หอกปฐมกาล ❂","หอกไข่มุกห้วงลึก","ตรีศูลโลหิตแห่งราคะ","หอกยามประตูเมือง","หอกธงสิงโตเหล็ก","หอกทหารราบถูกหอคอยกลืน","หอกอัลดริกหัวหน้าองครักษ์หลวง","หอกหนามพฤกษาเกาะลอย","หอกเขี้ยวแม่แมงมุมเลือด","หอกเจาะศิลาคนแคระ","หอกซาลาแมนเดอร์เพลิง","หอกเข็มกระเบนเมฆ","หอกมังกรน้อยพายุ","หอกเทียนละลายหอสมุด","หอกเข็มทิศดวงดาวทองเหลือง","ฉมวกเหล็กปูเกราะถ้ำ","ตรีศูลจ้าวทะเลสาบนาคิน","หอกจะงอยนกเข็มดูดเลือด","หอกเถาวัลย์ผู้เฝ้าสวน","หอกสามง่ามทหารสามร่าง","หอกกำแพงป้อมผู้หิวโหย","หอกท่อเป่าแก้วเมืองกระจก","หอกขนหางนกยูงกระจก","ทวนม้าศึกซากศพต่างโลก","หอกบูชายัญมหาปุโรหิตลัทธิ","หอกอักขระผู้พิทักษ์ผนึก","หอกวงอัญเชิญผู้คุมห้อง","หอกเข็มดูดปรสิตหัวใจ","หอกเขี้ยวงูหลอดเลือดแดง","หอกเขี้ยวซาลาแมนเดอร์ลาวา","หอกฉมวกลาวาพิฆาตมังกร","หอกปีกหักเทวดาวิหาร","หอกอ้อมแขนเทพธิดาต้องสาป","หอกยามประตูถือโคมหิมะ","หอกฉมวกชาวประมงหลุมน้ำแข็ง","หอกวาลคิรีถูกสาปอสนี","หอกหางหนามแมนติคอร์พายุ","หอกเขาเหล็กกระทิงดาว","หอกเศษดาวตกมีชีวิต","หอกเขาตัวชนหัวหินหกขา","หอกตัวจิกสามคอซากโลก","หอกแสงทหารเฝ้ายอดหอคอย","หอกทูตตกสวรรค์ยอดหอคอย"],["ไม้เท้าผุพัง","ไม้เท้าฝึกหัด","ไม้เท้าเหล็ก","ไม้เท้าเหล็กกล้า","ไม้เท้าอัศวิน","ไม้เท้ามิธริล","ไม้เท้าอาดามันไทต์","ไม้เท้าตำนาน","ไม้เท้าเทพเจ้า","ไม้เท้าอมตะ","ไม้เท้าปฐมกาล","คทาผลึกผุพัง","คทาผลึกฝึกหัด","คทาผลึกเหล็ก","คทาผลึกเหล็กกล้า","คทาผลึกอัศวิน","คทาผลึกมิธริล","คทาผลึกอาดามันไทต์","คทาผลึกตำนาน","คทาผลึกเทพเจ้า","คทาผลึกอมตะ","คทาผลึกปฐมกาล","คทากะโหลกผุพัง","คทากะโหลกฝึกหัด","คทากะโหลกเหล็ก","คทากะโหลกเหล็กกล้า","คทากะโหลกอัศวิน","คทากะโหลกมิธริล","คทากะโหลกอาดามันไทต์","คทากะโหลกตำนาน","คทากะโหลกเทพเจ้า","คทากะโหลกอมตะ","คทากะโหลกปฐมกาล","คทารากบิดผุพัง","คทารากบิดฝึกหัด","คทารากบิดเหล็ก","คทารากบิดเหล็กกล้า","คทารากบิดอัศวิน","คทารากบิดมิธริล","คทารากบิดอาดามันไทต์","คทารากบิดตำนาน","คทารากบิดเทพเจ้า","คทารากบิดอมตะ","คทารากบิดปฐมกาล","คทาอสรพิษผุพัง","คทาอสรพิษฝึกหัด","คทาอสรพิษเหล็ก","คทาอสรพิษเหล็กกล้า","คทาอสรพิษอัศวิน","คทาอสรพิษมิธริล","คทาอสรพิษอาดามันไทต์","คทาอสรพิษตำนาน","คทาอสรพิษเทพเจ้า","คทาอสรพิษอมตะ","คทาอสรพิษปฐมกาล","คทาจันทราผุพัง","คทาจันทราฝึกหัด","คทาจันทราเหล็ก","คทาจันทราเหล็กกล้า","คทาจันทราอัศวิน","คทาจันทรามิธริล","คทาจันทราอาดามันไทต์","คทาจันทราตำนาน","คทาจันทราเทพเจ้า","คทาจันทราอมตะ","คทาจันทราปฐมกาล","คทาตะเกียงวิญญาณผุพัง","คทาตะเกียงวิญญาณฝึกหัด","คทาตะเกียงวิญญาณเหล็ก","คทาตะเกียงวิญญาณเหล็กกล้า","คทาตะเกียงวิญญาณอัศวิน","คทาตะเกียงวิญญาณมิธริล","คทาตะเกียงวิญญาณอาดามันไทต์","คทาตะเกียงวิญญาณตำนาน","คทาตะเกียงวิญญาณเทพเจ้า","คทาตะเกียงวิญญาณอมตะ","คทาตะเกียงวิญญาณปฐมกาล","คทารูนมรกต","คทาถ่านเพลิง","คทากระดูกเงา","คทาผลึกเหมันต์","คทาอัสนีบาต","คทาเพลิงโลกันตร์","คทาจันทร์โลหิต ✧","คทาสุริยะเทพ ★","คทาห้วงดารา ✦","คทาสุริยันอมตะ ✶","คทาปฐมกาล ❂","ไม้เท้าเฟืองกาลเวลา","ไม้เท้าเถ้าตะเกียง","ไม้เท้าคบเพลิงโถงบัลลังก์","ไม้เท้านักบวชหลวงเวลเดรน","ไม้เท้านักเวทราชสำนักเวลเดรน","ไม้เท้าดวงไฟผีป่ามืด","คทารากเลือดทรีแอนต์","ไม้เท้าตะเกียงวิญญาณเหมือง","ไม้เท้าแกนธาตุไฟลาวา","ไม้เท้าเจ้ามือบ่อนปีศาจ","ไม้เท้าตาชั่งวิญญาณ","ไม้เท้าตะเกียงห้องอ่าน","ไม้เท้ากลไกแอสโตรแลบ","ไม้เท้าตะเกียงเรือผี","ไม้เท้าปลาโคมเหยื่อล่อ","ไม้เท้าบึงบัวกบยักษ์","ไม้เท้าบุปผาสวรรค์ผู้เฝ้าสวน","ไม้เท้าธงวิญญาณสนามรบ","ไม้เท้าคบเพลิงดับป้อมร้าง","ไม้เท้าโคมระย้าแก้วใส","ไม้เท้าผู้สะท้อนความกลัว","ไม้เท้าผู้เรียกศพทุ่งเถ้า","ไม้เท้าหัวใจมหาปุโรหิต","ไม้เท้าสมองในโหลแก้ว","ไม้เท้าปลิงดูดผนึกมานา","ไม้เท้าหัวใจลูกเต้นรัว","ไม้เท้าผู้คุมจังหวะหัวใจ","ไม้เท้านักบวชกำมะถัน","ไม้เท้าเพลิงปากปล่องมังกร","ไม้เท้านักบวชหน้ากากทอง","ไม้เท้าห้วงดาวเทพธิดา","ไม้เท้าโคมไฟยามประตูหิมะ","ไม้เท้าหอนาฬิกาเมืองหิมะ","ไม้เท้าปีกธันเดอร์เบิร์ด","ไม้เท้าเนตรกอร์กอนสะพานพายุ","ไม้เท้าผู้แบกโถดาวอัสเทเรีย","ไม้เท้าตะเกียงดาวบันไดฟ้า","ไม้เท้าผู้เดินขาเห็ดต่างโลก","ไม้เท้าผู้กลืนโลกความว่างดำ","ไม้เท้าตาวงล้อยอดหอคอย","ไม้เท้าวงแหวนพันตายอดหอ"],["ดาบผุพัง","ดาบฝึกหัด","ดาบเหล็ก","ดาบเหล็กกล้า","ดาบอัศวิน","ดาบมิธริล","ดาบอาดามันไทต์","ดาบตำนาน","ดาบเทพเจ้า","ดาบอมตะ","ดาบปฐมกาล","คาตานะผุพัง","คาตานะฝึกหัด","คาตานะเหล็ก","คาตานะเหล็กกล้า","คาตานะอัศวิน","คาตานะมิธริล","คาตานะอาดามันไทต์","คาตานะตำนาน","คาตานะเทพเจ้า","คาตานะอมตะ","คาตานะปฐมกาล","ดาบใหญ่ผุพัง","ดาบใหญ่ฝึกหัด","ดาบใหญ่เหล็ก","ดาบใหญ่เหล็กกล้า","ดาบใหญ่อัศวิน","ดาบใหญ่มิธริล","ดาบใหญ่อาดามันไทต์","ดาบใหญ่ตำนาน","ดาบใหญ่เทพเจ้า","ดาบใหญ่อมตะ","ดาบใหญ่ปฐมกาล","ซิมิตาร์ผุพัง","ซิมิตาร์ฝึกหัด","ซิมิตาร์เหล็ก","ซิมิตาร์เหล็กกล้า","ซิมิตาร์อัศวิน","ซิมิตาร์มิธริล","ซิมิตาร์อาดามันไทต์","ซิมิตาร์ตำนาน","ซิมิตาร์เทพเจ้า","ซิมิตาร์อมตะ","ซิมิตาร์ปฐมกาล","ดาบฟันเลื่อยผุพัง","ดาบฟันเลื่อยฝึกหัด","ดาบฟันเลื่อยเหล็ก","ดาบฟันเลื่อยเหล็กกล้า","ดาบฟันเลื่อยอัศวิน","ดาบฟันเลื่อยมิธริล","ดาบฟันเลื่อยอาดามันไทต์","ดาบฟันเลื่อยตำนาน","ดาบฟันเลื่อยเทพเจ้า","ดาบฟันเลื่อยอมตะ","ดาบฟันเลื่อยปฐมกาล","แฟลมเบิร์จผุพัง","แฟลมเบิร์จฝึกหัด","แฟลมเบิร์จเหล็ก","แฟลมเบิร์จเหล็กกล้า","แฟลมเบิร์จอัศวิน","แฟลมเบิร์จมิธริล","แฟลมเบิร์จอาดามันไทต์","แฟลมเบิร์จตำนาน","แฟลมเบิร์จเทพเจ้า","แฟลมเบิร์จอมตะ","แฟลมเบิร์จปฐมกาล","เคลย์มอร์ผุพัง","เคลย์มอร์ฝึกหัด","เคลย์มอร์เหล็ก","เคลย์มอร์เหล็กกล้า","เคลย์มอร์อัศวิน","เคลย์มอร์มิธริล","เคลย์มอร์อาดามันไทต์","เคลย์มอร์ตำนาน","เคลย์มอร์เทพเจ้า","เคลย์มอร์อมตะ","เคลย์มอร์ปฐมกาล","ดาบรูนมรกต","ดาบถ่านเพลิง","ดาบกระดูกเงา","ดาบผลึกเหมันต์","ดาบอัสนีบาต","ดาบเพลิงโลกันตร์","ดาบจันทร์โลหิต ✧","ดาบสุริยะเทพ ★","ดาบห้วงดารา ✦","ดาบสุริยันอมตะ ✶","ดาบปฐมกาล ❂","ดาบใบเลือดบึงโลหิต","ดาบดาราความว่างเปล่า","ดาบเพลิงนรกแห่งลูซิเฟอร์","ดาบใหญ่ไฟวิญญาณมรณะ","ดาบเหล็กกำแพงเวลเดรน","ดาบราชองครักษ์เวลเดรน","ดาบองครักษ์หลวงเวลเดรน","ดาบราชันแห่งเวลเดรนล่มสลาย","ดาบเขี้ยวเงาป่ามืด","ดาบแก่นไม้ทรีแอนต์โบราณ","ดาบผลึกคริสตัลเหมืองร้าง","ดาบเหล็กหลอมเตาคนแคระ","ดาบโจรสลัดเวหา","ดาบนักฆ่าคลังทองคำ","ดาบปากกาขนนกหมึกเวท","ดาบดาราจักรอัสเทเรีย","ดาบตัดเชือกกะลาสีเพรียง","ดาบคลื่นบาดาลนาคิน","ดาบใบมีดตั๊กแตนมรกต","ดาบกุหลาบหนามนางไม้","ดาบเหล็กสนิมทหารยามป้อม","ดาบคำสาบานผู้ถือสัตย์","ดาบเศษกระจกนักเต้นคู่","ดาบปรอทกระจกต้นแบบ","ดาบอัศวินไร้หัวทุ่งศพ","ดาบบัลลังก์มาสเตอร์อมตะ","ดาบหลอดแก้วโฮมุนคูลัส","ดาบโซ่ผนึกผลงานชิ้นแรก","ดาบเขี้ยวลิ้นหัวใจงับ","ดาบอัศวินกระดูกอ่อน","ดาบหางแมงป่องออบซิเดียน","ดาบเกล็ดมังกรเถ้าถ่าน","ดาบหินอ่อนทหารรูปปั้นวิหาร","ดาบอัศวินศรัทธาถูกสาป","ดาบอัศวินต่างโลกแช่แข็ง","ดาบเข็มนาฬิกาผู้เฝ้าหอหิมะ","ดาบดรอว์เกอร์สะพานพายุ","ดาบเขี้ยวหมาป่าเฟนริร์","ดาบฝาแฝดเงาดาวหอดูดาว","ดาบอสรพิษโอฟิอูคัสราศีสิบสาม","ดาบเศษโลกต่างมิติแตกสลาย","ดาบเงาของหัวใจความว่างดำ","ดาบผู้พิพากษาปากแยกยอดหอ","ดาบผู้เฝ้าคนแรกยอดหอคอย"],["แส้หนังผุพัง","แส้หนังฝึกหัด","แส้หนังเหล็ก","แส้หนังเหล็กกล้า","แส้หนังอัศวิน","แส้หนังมิธริล","แส้หนังอาดามันไทต์","แส้หนังตำนาน","แส้หนังเทพเจ้า","แส้หนังอมตะ","แส้หนังปฐมกาล","แส้หนามผุพัง","แส้หนามฝึกหัด","แส้หนามเหล็ก","แส้หนามเหล็กกล้า","แส้หนามอัศวิน","แส้หนามมิธริล","แส้หนามอาดามันไทต์","แส้หนามตำนาน","แส้หนามเทพเจ้า","แส้หนามอมตะ","แส้หนามปฐมกาล","แส้โซ่ผุพัง","แส้โซ่ฝึกหัด","แส้โซ่เหล็ก","แส้โซ่เหล็กกล้า","แส้โซ่อัศวิน","แส้โซ่มิธริล","แส้โซ่อาดามันไทต์","แส้โซ่ตำนาน","แส้โซ่เทพเจ้า","แส้โซ่อมตะ","แส้โซ่ปฐมกาล","แส้อสรพิษผุพัง","แส้อสรพิษฝึกหัด","แส้อสรพิษเหล็ก","แส้อสรพิษเหล็กกล้า","แส้อสรพิษอัศวิน","แส้อสรพิษมิธริล","แส้อสรพิษอาดามันไทต์","แส้อสรพิษตำนาน","แส้อสรพิษเทพเจ้า","แส้อสรพิษอมตะ","แส้อสรพิษปฐมกาล","แส้หนังรูนมรกต","แส้หนังถ่านเพลิง","แส้หนังกระดูกเงา","แส้หนังผลึกเหมันต์","แส้หนังอัสนีบาต","แส้หนังเพลิงโลกันตร์","แส้หนังจันทร์โลหิต ✧","แส้หนังสุริยะเทพ ★","แส้หนังห้วงดารา ✦","แส้หนังสุริยันอมตะ ✶","แส้หนังปฐมกาล ❂","แส้หนามรูนมรกต","แส้หนามถ่านเพลิง","แส้หนามกระดูกเงา","แส้หนามผลึกเหมันต์","แส้หนามอัสนีบาต","แส้หนามเพลิงโลกันตร์","แส้หนามจันทร์โลหิต ✧","แส้หนามสุริยะเทพ ★","แส้หนามห้วงดารา ✦","แส้หนามสุริยันอมตะ ✶","แส้หนามปฐมกาล ❂","แส้โซ่รูนมรกต","แส้โซ่ถ่านเพลิง","แส้โซ่กระดูกเงา","แส้โซ่ผลึกเหมันต์","แส้โซ่อัสนีบาต","แส้โซ่เพลิงโลกันตร์","แส้โซ่จันทร์โลหิต ✧","แส้โซ่สุริยะเทพ ★","แส้โซ่ห้วงดารา ✦","แส้โซ่สุริยันอมตะ ✶","แส้โซ่ปฐมกาล ❂","แส้อสรพิษรูนมรกต","แส้อสรพิษถ่านเพลิง","แส้อสรพิษกระดูกเงา","แส้อสรพิษผลึกเหมันต์","แส้อสรพิษอัสนีบาต","แส้อสรพิษเพลิงโลกันตร์","แส้อสรพิษจันทร์โลหิต ✧","แส้อสรพิษสุริยะเทพ ★","แส้อสรพิษห้วงดารา ✦","แส้อสรพิษสุริยันอมตะ ✶","แส้อสรพิษปฐมกาล ❂","แส้หนังคุมเสบียง","แส้โซ่ผู้คุมหอคอย","แส้ธงรบเวลเดรนขาดวิ่น","แส้ทองราชสำนักเวลเดรน","แส้เถาวัลย์มีหนาม","แส้ใยไหมโลหิต","แส้สายเคเบิลรางแร่","แส้โซ่เหล็กแดงเตาหลอม","แส้หางกระเบนเมฆ","แส้โซ่ทองคำชั่งวิญญาณ","แส้หนวดหมึกอักษรเวท","แส้สายดาราจักรทองเหลือง","แส้ตาข่ายหนอนเลือดถ้ำ","แส้หนวดปลาไหลบาดาล","แส้ใยหนอนไหมยักษ์","แส้เถากุหลาบนางไม้หนาม","แส้โซ่ตรวนผู้คุมตะขอ","แส้ลิ้นศิลาปากในกำแพง","แส้โซ่คริสตัลโคมระย้า","แส้ปรอทเหลวร่างปรอท","แส้กระดูกสันหลังกองศพ","แส้เส้นเลือดผู้บูชาหัวใจ","แส้สายยางหลอดแก้วทดลอง","แส้ปลิงดูดผนึกอักขระ","แส้เส้นประสาทช็อตไฟฟ้า","แส้หลอดเลือดแดงใหญ่","แส้หนอนแมกมาหลอมเหลว","แส้โซ่เหล็กหลอมโรงหลอมยักษ์","แส้ไส้เทียนมีชีวิตวิหาร","แส้หนามผู้เฆี่ยนตัวเอง","แส้ผ้าพันคอเด็กไร้หน้า","แส้ไหมพรมต้องสาปแม่มดหิมะ","แส้สายฟ้าไรจูสะพานเชือก","แส้หนวดคราเคนกลางพายุ","แส้สายน้ำทางช้างเผือก","แส้โซ่ดาวแอนโดรเมดาถูกตรึง","แส้หนอนปากวงทรายทะเลแดง","แส้หนวดผีกะพรุนดูดชีวิต","แส้โซ่พิพากษาผู้ล่ามยอดหอ","แส้แสงรายนามผู้ถูกอัญเชิญ"]],[["axe|0|0","axe|0|1","axe|0|2","axe|0|3","axe|0|4","axe|0|5","axe|0|6","axe|0|7","axe|0|8","axe|0|9","axe|0|10","axe|1|0","axe|1|1","axe|1|2","axe|1|3","axe|1|4","axe|1|5","axe|1|6","axe|1|7","axe|1|8","axe|1|9","axe|1|10","axe|3|0","axe|3|1","axe|3|2","axe|3|3","axe|3|4","axe|3|5","axe|3|6","axe|3|7","axe|3|8","axe|3|9","axe|3|10","axe|4|0","axe|4|1","axe|4|2","axe|4|3","axe|4|4","axe|4|5","axe|4|6","axe|4|7","axe|4|8","axe|4|9","axe|4|10","axe|5|0","axe|5|1","axe|5|2","axe|5|3","axe|5|4","axe|5|5","axe|5|6","axe|5|7","axe|5|8","axe|5|9","axe|5|10","axe|6|0","axe|6|1","axe|6|2","axe|6|3","axe|6|4","axe|6|5","axe|6|6","axe|6|7","axe|6|8","axe|6|9","axe|6|10","axe|100|0","axe|101|1","axe|102|2","axe|103|3","axe|104|4","axe|105|5","axe|106|6","axe|107|7","axe|108|8","axe|109|9","axe|110|10","l_waxe","r_bloodaxe"],["bow|0|0","bow|0|1","bow|0|2","bow|0|3","bow|0|4","bow|0|5","bow|0|6","bow|0|7","bow|0|8","bow|0|9","bow|0|10","bow|1|0","bow|1|1","bow|1|2","bow|1|3","bow|1|4","bow|1|5","bow|1|6","bow|1|7","bow|1|8","bow|1|9","bow|1|10","bow|3|0","bow|3|1","bow|3|2","bow|3|3","bow|3|4","bow|3|5","bow|3|6","bow|3|7","bow|3|8","bow|3|9","bow|3|10","bow|4|0","bow|4|1","bow|4|2","bow|4|3","bow|4|4","bow|4|5","bow|4|6","bow|4|7","bow|4|8","bow|4|9","bow|4|10","bow|6|0","bow|6|1","bow|6|2","bow|6|3","bow|6|4","bow|6|5","bow|6|6","bow|6|7","bow|6|8","bow|6|9","bow|6|10","bow|100|0","bow|101|1","bow|102|2","bow|103|3","bow|104|4","bow|105|5","bow|106|6","bow|107|7","bow|108|8","bow|109|9","bow|110|10","l_sbow"],["bow|2|0","bow|2|1","bow|2|2","bow|2|3","bow|2|4","bow|2|5","bow|2|6","bow|2|7","bow|2|8","bow|2|9","bow|2|10","bow|5|0","bow|5|1","bow|5|2","bow|5|3","bow|5|4","bow|5|5","bow|5|6","bow|5|7","bow|5|8","bow|5|9","bow|5|10"],["dagger|0|0","dagger|0|1","dagger|0|2","dagger|0|3","dagger|0|4","dagger|0|5","dagger|0|6","dagger|0|7","dagger|0|8","dagger|0|9","dagger|0|10","dagger|1|0","dagger|1|1","dagger|1|2","dagger|1|3","dagger|1|4","dagger|1|5","dagger|1|6","dagger|1|7","dagger|1|8","dagger|1|9","dagger|1|10","dagger|2|0","dagger|2|1","dagger|2|2","dagger|2|3","dagger|2|4","dagger|2|5","dagger|2|6","dagger|2|7","dagger|2|8","dagger|2|9","dagger|2|10","dagger|3|0","dagger|3|1","dagger|3|2","dagger|3|3","dagger|3|4","dagger|3|5","dagger|3|6","dagger|3|7","dagger|3|8","dagger|3|9","dagger|3|10","dagger|4|0","dagger|4|1","dagger|4|2","dagger|4|3","dagger|4|4","dagger|4|5","dagger|4|6","dagger|4|7","dagger|4|8","dagger|4|9","dagger|4|10","dagger|5|0","dagger|5|1","dagger|5|2","dagger|5|3","dagger|5|4","dagger|5|5","dagger|5|6","dagger|5|7","dagger|5|8","dagger|5|9","dagger|5|10","dagger|6|0","dagger|6|1","dagger|6|2","dagger|6|3","dagger|6|4","dagger|6|5","dagger|6|6","dagger|6|7","dagger|6|8","dagger|6|9","dagger|6|10","dagger|100|0","dagger|101|1","dagger|102|2","dagger|103|3","dagger|104|4","dagger|105|5","dagger|106|6","dagger|107|7","dagger|108|8","dagger|109|9","dagger|110|10","l_vdagger"],["fist|0|0","fist|0|1","fist|0|2","fist|0|3","fist|0|4","fist|0|5","fist|0|6","fist|0|7","fist|0|8","fist|0|9","fist|0|10","fist|1|0","fist|1|1","fist|1|2","fist|1|3","fist|1|4","fist|1|5","fist|1|6","fist|1|7","fist|1|8","fist|1|9","fist|1|10","fist|2|0","fist|2|1","fist|2|2","fist|2|3","fist|2|4","fist|2|5","fist|2|6","fist|2|7","fist|2|8","fist|2|9","fist|2|10","fist|3|0","fist|3|1","fist|3|2","fist|3|3","fist|3|4","fist|3|5","fist|3|6","fist|3|7","fist|3|8","fist|3|9","fist|3|10","fist|4|0","fist|4|1","fist|4|2","fist|4|3","fist|4|4","fist|4|5","fist|4|6","fist|4|7","fist|4|8","fist|4|9","fist|4|10","fist|5|0","fist|5|1","fist|5|2","fist|5|3","fist|5|4","fist|5|5","fist|5|6","fist|5|7","fist|5|8","fist|5|9","fist|5|10","fist|100|0","fist|101|1","fist|102|2","fist|103|3","fist|104|4","fist|105|5","fist|106|6","fist|107|7","fist|108|8","fist|109|9","fist|110|10","l_wfist"],["tome|0|0","tome|0|1","tome|0|2","tome|0|3","tome|0|4","tome|0|5","tome|0|6","tome|0|7","tome|0|8","tome|0|9","tome|0|10","tome|1|0","tome|1|1","tome|1|2","tome|1|3","tome|1|4","tome|1|5","tome|1|6","tome|1|7","tome|1|8","tome|1|9","tome|1|10","tome|2|0","tome|2|1","tome|2|2","tome|2|3","tome|2|4","tome|2|5","tome|2|6","tome|2|7","tome|2|8","tome|2|9","tome|2|10","tome|3|0","tome|3|1","tome|3|2","tome|3|3","tome|3|4","tome|3|5","tome|3|6","tome|3|7","tome|3|8","tome|3|9","tome|3|10","tome|50|0","tome|50|1","tome|50|2","tome|50|3","tome|50|4","tome|50|5","tome|50|6","tome|50|7","tome|50|8","tome|50|9","tome|50|10","tome|51|0","tome|51|1","tome|51|2","tome|51|3","tome|51|4","tome|51|5","tome|51|6","tome|51|7","tome|51|8","tome|51|9","tome|51|10","tome|52|0","tome|52|1","tome|52|2","tome|52|3","tome|52|4","tome|52|5","tome|52|6","tome|52|7","tome|52|8","tome|52|9","tome|52|10","tome|53|0","tome|53|1","tome|53|2","tome|53|3","tome|53|4","tome|53|5","tome|53|6","tome|53|7","tome|53|8","tome|53|9","tome|53|10","r_abyss"],["hammer|0|0","hammer|0|1","hammer|0|2","hammer|0|3","hammer|0|4","hammer|0|5","hammer|0|6","hammer|0|7","hammer|0|8","hammer|0|9","hammer|0|10","hammer|1|0","hammer|1|1","hammer|1|2","hammer|1|3","hammer|1|4","hammer|1|5","hammer|1|6","hammer|1|7","hammer|1|8","hammer|1|9","hammer|1|10","hammer|2|0","hammer|2|1","hammer|2|2","hammer|2|3","hammer|2|4","hammer|2|5","hammer|2|6","hammer|2|7","hammer|2|8","hammer|2|9","hammer|2|10","hammer|3|0","hammer|3|1","hammer|3|2","hammer|3|3","hammer|3|4","hammer|3|5","hammer|3|6","hammer|3|7","hammer|3|8","hammer|3|9","hammer|3|10","hammer|4|0","hammer|4|1","hammer|4|2","hammer|4|3","hammer|4|4","hammer|4|5","hammer|4|6","hammer|4|7","hammer|4|8","hammer|4|9","hammer|4|10","hammer|5|0","hammer|5|1","hammer|5|2","hammer|5|3","hammer|5|4","hammer|5|5","hammer|5|6","hammer|5|7","hammer|5|8","hammer|5|9","hammer|5|10","hammer|100|0","hammer|101|1","hammer|102|2","hammer|103|3","hammer|104|4","hammer|105|5","hammer|106|6","hammer|107|7","hammer|108|8","hammer|109|9","hammer|110|10","l_thammer","r_grimlock"],["gun|2|0","gun|2|1","gun|2|2","gun|2|3","gun|2|4","gun|2|5","gun|2|6","gun|2|7","gun|2|8","gun|2|9","gun|2|10","gun|52|0","gun|52|1","gun|52|2","gun|52|3","gun|52|4","gun|52|5","gun|52|6","gun|52|7","gun|52|8","gun|52|9","gun|52|10"],["gun|0|0","gun|0|1","gun|0|2","gun|0|3","gun|0|4","gun|0|5","gun|0|6","gun|0|7","gun|0|8","gun|0|9","gun|0|10","gun|50|0","gun|50|1","gun|50|2","gun|50|3","gun|50|4","gun|50|5","gun|50|6","gun|50|7","gun|50|8","gun|50|9","gun|50|10"],["scepter|0|0","scepter|0|1","scepter|0|2","scepter|0|3","scepter|0|4","scepter|0|5","scepter|0|6","scepter|0|7","scepter|0|8","scepter|0|9","scepter|0|10","scepter|1|0","scepter|1|1","scepter|1|2","scepter|1|3","scepter|1|4","scepter|1|5","scepter|1|6","scepter|1|7","scepter|1|8","scepter|1|9","scepter|1|10","scepter|2|0","scepter|2|1","scepter|2|2","scepter|2|3","scepter|2|4","scepter|2|5","scepter|2|6","scepter|2|7","scepter|2|8","scepter|2|9","scepter|2|10","scepter|3|0","scepter|3|1","scepter|3|2","scepter|3|3","scepter|3|4","scepter|3|5","scepter|3|6","scepter|3|7","scepter|3|8","scepter|3|9","scepter|3|10","scepter|50|0","scepter|50|1","scepter|50|2","scepter|50|3","scepter|50|4","scepter|50|5","scepter|50|6","scepter|50|7","scepter|50|8","scepter|50|9","scepter|50|10","scepter|51|0","scepter|51|1","scepter|51|2","scepter|51|3","scepter|51|4","scepter|51|5","scepter|51|6","scepter|51|7","scepter|51|8","scepter|51|9","scepter|51|10","scepter|52|0","scepter|52|1","scepter|52|2","scepter|52|3","scepter|52|4","scepter|52|5","scepter|52|6","scepter|52|7","scepter|52|8","scepter|52|9","scepter|52|10","scepter|53|0","scepter|53|1","scepter|53|2","scepter|53|3","scepter|53|4","scepter|53|5","scepter|53|6","scepter|53|7","scepter|53|8","scepter|53|9","scepter|53|10"],["axe|2|0","axe|2|1","axe|2|2","axe|2|3","axe|2|4","axe|2|5","axe|2|6","axe|2|7","axe|2|8","axe|2|9","axe|2|10","scythe|0|0","scythe|0|1","scythe|0|2","scythe|0|3","scythe|0|4","scythe|0|5","scythe|0|6","scythe|0|7","scythe|0|8","scythe|0|9","scythe|0|10","scythe|1|0","scythe|1|1","scythe|1|2","scythe|1|3","scythe|1|4","scythe|1|5","scythe|1|6","scythe|1|7","scythe|1|8","scythe|1|9","scythe|1|10","scythe|2|0","scythe|2|1","scythe|2|2","scythe|2|3","scythe|2|4","scythe|2|5","scythe|2|6","scythe|2|7","scythe|2|8","scythe|2|9","scythe|2|10","scythe|3|0","scythe|3|1","scythe|3|2","scythe|3|3","scythe|3|4","scythe|3|5","scythe|3|6","scythe|3|7","scythe|3|8","scythe|3|9","scythe|3|10","scythe|50|0","scythe|50|1","scythe|50|2","scythe|50|3","scythe|50|4","scythe|50|5","scythe|50|6","scythe|50|7","scythe|50|8","scythe|50|9","scythe|50|10","scythe|51|0","scythe|51|1","scythe|51|2","scythe|51|3","scythe|51|4","scythe|51|5","scythe|51|6","scythe|51|7","scythe|51|8","scythe|51|9","scythe|51|10","scythe|52|0","scythe|52|1","scythe|52|2","scythe|52|3","scythe|52|4","scythe|52|5","scythe|52|6","scythe|52|7","scythe|52|8","scythe|52|9","scythe|52|10","scythe|53|0","scythe|53|1","scythe|53|2","scythe|53|3","scythe|53|4","scythe|53|5","scythe|53|6","scythe|53|7","scythe|53|8","scythe|53|9","scythe|53|10","r_dragscythe","scythe|4|0","scythe|54|0","scythe|4|1","scythe|54|1","scythe|4|2","scythe|54|2","scythe|4|3","scythe|54|3","scythe|4|4","scythe|54|4","scythe|4|5","scythe|54|5","scythe|4|6","scythe|54|6","scythe|4|7","scythe|54|7","scythe|4|8","scythe|54|8","scythe|4|9","scythe|54|9","scythe|4|10","scythe|54|10"],["shield|0|0","shield|0|1","shield|0|2","shield|0|3","shield|0|4","shield|0|5","shield|0|6","shield|0|7","shield|0|8","shield|0|9","shield|0|10","shield|1|0","shield|1|1","shield|1|2","shield|1|3","shield|1|4","shield|1|5","shield|1|6","shield|1|7","shield|1|8","shield|1|9","shield|1|10","shield|2|0","shield|2|1","shield|2|2","shield|2|3","shield|2|4","shield|2|5","shield|2|6","shield|2|7","shield|2|8","shield|2|9","shield|2|10","shield|3|0","shield|3|1","shield|3|2","shield|3|3","shield|3|4","shield|3|5","shield|3|6","shield|3|7","shield|3|8","shield|3|9","shield|3|10","shield|50|0","shield|50|1","shield|50|2","shield|50|3","shield|50|4","shield|50|5","shield|50|6","shield|50|7","shield|50|8","shield|50|9","shield|50|10","shield|51|0","shield|51|1","shield|51|2","shield|51|3","shield|51|4","shield|51|5","shield|51|6","shield|51|7","shield|51|8","shield|51|9","shield|51|10","shield|52|0","shield|52|1","shield|52|2","shield|52|3","shield|52|4","shield|52|5","shield|52|6","shield|52|7","shield|52|8","shield|52|9","shield|52|10","shield|53|0","shield|53|1","shield|53|2","shield|53|3","shield|53|4","shield|53|5","shield|53|6","shield|53|7","shield|53|8","shield|53|9","shield|53|10"],["gun|1|0","gun|1|1","gun|1|2","gun|1|3","gun|1|4","gun|1|5","gun|1|6","gun|1|7","gun|1|8","gun|1|9","gun|1|10","gun|51|0","gun|51|1","gun|51|2","gun|51|3","gun|51|4","gun|51|5","gun|51|6","gun|51|7","gun|51|8","gun|51|9","gun|51|10"],["gun|3|0","gun|3|1","gun|3|2","gun|3|3","gun|3|4","gun|3|5","gun|3|6","gun|3|7","gun|3|8","gun|3|9","gun|3|10","gun|53|0","gun|53|1","gun|53|2","gun|53|3","gun|53|4","gun|53|5","gun|53|6","gun|53|7","gun|53|8","gun|53|9","gun|53|10"],["spear|0|0","spear|0|1","spear|0|2","spear|0|3","spear|0|4","spear|0|5","spear|0|6","spear|0|7","spear|0|8","spear|0|9","spear|0|10","spear|1|0","spear|1|1","spear|1|2","spear|1|3","spear|1|4","spear|1|5","spear|1|6","spear|1|7","spear|1|8","spear|1|9","spear|1|10","spear|2|0","spear|2|1","spear|2|2","spear|2|3","spear|2|4","spear|2|5","spear|2|6","spear|2|7","spear|2|8","spear|2|9","spear|2|10","spear|3|0","spear|3|1","spear|3|2","spear|3|3","spear|3|4","spear|3|5","spear|3|6","spear|3|7","spear|3|8","spear|3|9","spear|3|10","spear|4|0","spear|4|1","spear|4|2","spear|4|3","spear|4|4","spear|4|5","spear|4|6","spear|4|7","spear|4|8","spear|4|9","spear|4|10","spear|5|0","spear|5|1","spear|5|2","spear|5|3","spear|5|4","spear|5|5","spear|5|6","spear|5|7","spear|5|8","spear|5|9","spear|5|10","spear|6|0","spear|6|1","spear|6|2","spear|6|3","spear|6|4","spear|6|5","spear|6|6","spear|6|7","spear|6|8","spear|6|9","spear|6|10","spear|100|0","spear|101|1","spear|102|2","spear|103|3","spear|104|4","spear|105|5","spear|106|6","spear|107|7","spear|108|8","spear|109|9","spear|110|10","l_pspear","r_lust"],["staff|0|0","staff|0|1","staff|0|2","staff|0|3","staff|0|4","staff|0|5","staff|0|6","staff|0|7","staff|0|8","staff|0|9","staff|0|10","staff|1|0","staff|1|1","staff|1|2","staff|1|3","staff|1|4","staff|1|5","staff|1|6","staff|1|7","staff|1|8","staff|1|9","staff|1|10","staff|2|0","staff|2|1","staff|2|2","staff|2|3","staff|2|4","staff|2|5","staff|2|6","staff|2|7","staff|2|8","staff|2|9","staff|2|10","staff|3|0","staff|3|1","staff|3|2","staff|3|3","staff|3|4","staff|3|5","staff|3|6","staff|3|7","staff|3|8","staff|3|9","staff|3|10","staff|4|0","staff|4|1","staff|4|2","staff|4|3","staff|4|4","staff|4|5","staff|4|6","staff|4|7","staff|4|8","staff|4|9","staff|4|10","staff|5|0","staff|5|1","staff|5|2","staff|5|3","staff|5|4","staff|5|5","staff|5|6","staff|5|7","staff|5|8","staff|5|9","staff|5|10","staff|6|0","staff|6|1","staff|6|2","staff|6|3","staff|6|4","staff|6|5","staff|6|6","staff|6|7","staff|6|8","staff|6|9","staff|6|10","staff|100|0","staff|101|1","staff|102|2","staff|103|3","staff|104|4","staff|105|5","staff|106|6","staff|107|7","staff|108|8","staff|109|9","staff|110|10","l_cstaff"],["sword|0|0","sword|0|1","sword|0|2","sword|0|3","sword|0|4","sword|0|5","sword|0|6","sword|0|7","sword|0|8","sword|0|9","sword|0|10","sword|1|0","sword|1|1","sword|1|2","sword|1|3","sword|1|4","sword|1|5","sword|1|6","sword|1|7","sword|1|8","sword|1|9","sword|1|10","sword|2|0","sword|2|1","sword|2|2","sword|2|3","sword|2|4","sword|2|5","sword|2|6","sword|2|7","sword|2|8","sword|2|9","sword|2|10","sword|3|0","sword|3|1","sword|3|2","sword|3|3","sword|3|4","sword|3|5","sword|3|6","sword|3|7","sword|3|8","sword|3|9","sword|3|10","sword|4|0","sword|4|1","sword|4|2","sword|4|3","sword|4|4","sword|4|5","sword|4|6","sword|4|7","sword|4|8","sword|4|9","sword|4|10","sword|5|0","sword|5|1","sword|5|2","sword|5|3","sword|5|4","sword|5|5","sword|5|6","sword|5|7","sword|5|8","sword|5|9","sword|5|10","sword|6|0","sword|6|1","sword|6|2","sword|6|3","sword|6|4","sword|6|5","sword|6|6","sword|6|7","sword|6|8","sword|6|9","sword|6|10","sword|100|0","sword|101|1","sword|102|2","sword|103|3","sword|104|4","sword|105|5","sword|106|6","sword|107|7","sword|108|8","sword|109|9","sword|110|10","l_bsword","l_vsword","r_lucifer","r_soulgs"],["whip|0|0","whip|0|1","whip|0|2","whip|0|3","whip|0|4","whip|0|5","whip|0|6","whip|0|7","whip|0|8","whip|0|9","whip|0|10","whip|1|0","whip|1|1","whip|1|2","whip|1|3","whip|1|4","whip|1|5","whip|1|6","whip|1|7","whip|1|8","whip|1|9","whip|1|10","whip|2|0","whip|2|1","whip|2|2","whip|2|3","whip|2|4","whip|2|5","whip|2|6","whip|2|7","whip|2|8","whip|2|9","whip|2|10","whip|3|0","whip|3|1","whip|3|2","whip|3|3","whip|3|4","whip|3|5","whip|3|6","whip|3|7","whip|3|8","whip|3|9","whip|3|10","whip|50|0","whip|50|1","whip|50|2","whip|50|3","whip|50|4","whip|50|5","whip|50|6","whip|50|7","whip|50|8","whip|50|9","whip|50|10","whip|51|0","whip|51|1","whip|51|2","whip|51|3","whip|51|4","whip|51|5","whip|51|6","whip|51|7","whip|51|8","whip|51|9","whip|51|10","whip|52|0","whip|52|1","whip|52|2","whip|52|3","whip|52|4","whip|52|5","whip|52|6","whip|52|7","whip|52|8","whip|52|9","whip|52|10","whip|53|0","whip|53|1","whip|53|2","whip|53|3","whip|53|4","whip|53|5","whip|53|6","whip|53|7","whip|53|8","whip|53|9","whip|53|10"]],[["axe_0_0","axe_0_1","axe_0_2","axe_0_3","axe_0_4","axe_0_5","axe_0_6","axe_0_7","axe_0_8","axe_0_9","axe_0_10","axe_1_0","axe_1_1","axe_1_2","axe_1_3","axe_1_4","axe_1_5","axe_1_6","axe_1_7","axe_1_8","axe_1_9","axe_1_10","axe_3_0","axe_3_1","axe_3_2","axe_3_3","axe_3_4","axe_3_5","axe_3_6","axe_3_7","axe_3_8","axe_3_9","axe_3_10","axe_4_0","axe_4_1","axe_4_2","axe_4_3","axe_4_4","axe_4_5","axe_4_6","axe_4_7","axe_4_8","axe_4_9","axe_4_10","axe_5_0","axe_5_1","axe_5_2","axe_5_3","axe_5_4","axe_5_5","axe_5_6","axe_5_7","axe_5_8","axe_5_9","axe_5_10","axe_6_0","axe_6_1","axe_6_2","axe_6_3","axe_6_4","axe_6_5","axe_6_6","axe_6_7","axe_6_8","axe_6_9","axe_6_10"],["bow_0_0","bow_0_1","bow_0_2","bow_0_3","bow_0_4","bow_0_5","bow_0_6","bow_0_7","bow_0_8","bow_0_9","bow_0_10","bow_1_0","bow_1_1","bow_1_2","bow_1_3","bow_1_4","bow_1_5","bow_1_6","bow_1_7","bow_1_8","bow_1_9","bow_1_10","bow_3_0","bow_3_1","bow_3_2","bow_3_3","bow_3_4","bow_3_5","bow_3_6","bow_3_7","bow_3_8","bow_3_9","bow_3_10","bow_4_0","bow_4_1","bow_4_2","bow_4_3","bow_4_4","bow_4_5","bow_4_6","bow_4_7","bow_4_8","bow_4_9","bow_4_10","bow_6_0","bow_6_1","bow_6_2","bow_6_3","bow_6_4","bow_6_5","bow_6_6","bow_6_7","bow_6_8","bow_6_9","bow_6_10"],["bow_2_0","bow_2_1","bow_2_2","bow_2_3","bow_2_4","bow_2_5","bow_2_6","bow_2_7","bow_2_8","bow_2_9","bow_2_10","bow_5_0","bow_5_1","bow_5_2","bow_5_3","bow_5_4","bow_5_5","bow_5_6","bow_5_7","bow_5_8","bow_5_9","bow_5_10"],["dagger_0_0","dagger_0_1","dagger_0_2","dagger_0_3","dagger_0_4","dagger_0_5","dagger_0_6","dagger_0_7","dagger_0_8","dagger_0_9","dagger_0_10","dagger_1_0","dagger_1_1","dagger_1_2","dagger_1_3","dagger_1_4","dagger_1_5","dagger_1_6","dagger_1_7","dagger_1_8","dagger_1_9","dagger_1_10","dagger_2_0","dagger_2_1","dagger_2_2","dagger_2_3","dagger_2_4","dagger_2_5","dagger_2_6","dagger_2_7","dagger_2_8","dagger_2_9","dagger_2_10","dagger_3_0","dagger_3_1","dagger_3_2","dagger_3_3","dagger_3_4","dagger_3_5","dagger_3_6","dagger_3_7","dagger_3_8","dagger_3_9","dagger_3_10","dagger_4_0","dagger_4_1","dagger_4_2","dagger_4_3","dagger_4_4","dagger_4_5","dagger_4_6","dagger_4_7","dagger_4_8","dagger_4_9","dagger_4_10","dagger_5_0","dagger_5_1","dagger_5_2","dagger_5_3","dagger_5_4","dagger_5_5","dagger_5_6","dagger_5_7","dagger_5_8","dagger_5_9","dagger_5_10","dagger_6_0","dagger_6_1","dagger_6_2","dagger_6_3","dagger_6_4","dagger_6_5","dagger_6_6","dagger_6_7","dagger_6_8","dagger_6_9","dagger_6_10"],["fist_0_0","fist_0_1","fist_0_2","fist_0_3","fist_0_4","fist_0_5","fist_0_6","fist_0_7","fist_0_8","fist_0_9","fist_0_10","fist_1_0","fist_1_1","fist_1_2","fist_1_3","fist_1_4","fist_1_5","fist_1_6","fist_1_7","fist_1_8","fist_1_9","fist_1_10","fist_2_0","fist_2_1","fist_2_2","fist_2_3","fist_2_4","fist_2_5","fist_2_6","fist_2_7","fist_2_8","fist_2_9","fist_2_10","fist_3_0","fist_3_1","fist_3_2","fist_3_3","fist_3_4","fist_3_5","fist_3_6","fist_3_7","fist_3_8","fist_3_9","fist_3_10","fist_4_0","fist_4_1","fist_4_2","fist_4_3","fist_4_4","fist_4_5","fist_4_6","fist_4_7","fist_4_8","fist_4_9","fist_4_10","fist_5_0","fist_5_1","fist_5_2","fist_5_3","fist_5_4","fist_5_5","fist_5_6","fist_5_7","fist_5_8","fist_5_9","fist_5_10"],["tome_0_0","tome_0_1","tome_0_2","tome_0_3","tome_0_4","tome_0_5","tome_0_6","tome_0_7","tome_0_8","tome_0_9","tome_0_10","tome_1_0","tome_1_1","tome_1_2","tome_1_3","tome_1_4","tome_1_5","tome_1_6","tome_1_7","tome_1_8","tome_1_9","tome_1_10","tome_2_0","tome_2_1","tome_2_2","tome_2_3","tome_2_4","tome_2_5","tome_2_6","tome_2_7","tome_2_8","tome_2_9","tome_2_10","tome_3_0","tome_3_1","tome_3_2","tome_3_3","tome_3_4","tome_3_5","tome_3_6","tome_3_7","tome_3_8","tome_3_9","tome_3_10"],["hammer_0_0","hammer_0_1","hammer_0_2","hammer_0_3","hammer_0_4","hammer_0_5","hammer_0_6","hammer_0_7","hammer_0_8","hammer_0_9","hammer_0_10","hammer_1_0","hammer_1_1","hammer_1_2","hammer_1_3","hammer_1_4","hammer_1_5","hammer_1_6","hammer_1_7","hammer_1_8","hammer_1_9","hammer_1_10","hammer_2_0","hammer_2_1","hammer_2_2","hammer_2_3","hammer_2_4","hammer_2_5","hammer_2_6","hammer_2_7","hammer_2_8","hammer_2_9","hammer_2_10","hammer_3_0","hammer_3_1","hammer_3_2","hammer_3_3","hammer_3_4","hammer_3_5","hammer_3_6","hammer_3_7","hammer_3_8","hammer_3_9","hammer_3_10","hammer_4_0","hammer_4_1","hammer_4_2","hammer_4_3","hammer_4_4","hammer_4_5","hammer_4_6","hammer_4_7","hammer_4_8","hammer_4_9","hammer_4_10","hammer_5_0","hammer_5_1","hammer_5_2","hammer_5_3","hammer_5_4","hammer_5_5","hammer_5_6","hammer_5_7","hammer_5_8","hammer_5_9","hammer_5_10"],["gun_2_0","gun_2_1","gun_2_2","gun_2_3","gun_2_4","gun_2_5","gun_2_6","gun_2_7","gun_2_8","gun_2_9","gun_2_10"],["gun_0_0","gun_0_1","gun_0_2","gun_0_3","gun_0_4","gun_0_5","gun_0_6","gun_0_7","gun_0_8","gun_0_9","gun_0_10"],["scepter_0_0","scepter_0_1","scepter_0_2","scepter_0_3","scepter_0_4","scepter_0_5","scepter_0_6","scepter_0_7","scepter_0_8","scepter_0_9","scepter_0_10","scepter_1_0","scepter_1_1","scepter_1_2","scepter_1_3","scepter_1_4","scepter_1_5","scepter_1_6","scepter_1_7","scepter_1_8","scepter_1_9","scepter_1_10","scepter_2_0","scepter_2_1","scepter_2_2","scepter_2_3","scepter_2_4","scepter_2_5","scepter_2_6","scepter_2_7","scepter_2_8","scepter_2_9","scepter_2_10","scepter_3_0","scepter_3_1","scepter_3_2","scepter_3_3","scepter_3_4","scepter_3_5","scepter_3_6","scepter_3_7","scepter_3_8","scepter_3_9","scepter_3_10"],["axe_2_0","axe_2_1","axe_2_2","axe_2_3","axe_2_4","axe_2_5","axe_2_6","axe_2_7","axe_2_8","axe_2_9","axe_2_10","scythe_0_0","scythe_0_1","scythe_0_2","scythe_0_3","scythe_0_4","scythe_0_5","scythe_0_6","scythe_0_7","scythe_0_8","scythe_0_9","scythe_0_10","scythe_1_0","scythe_1_1","scythe_1_2","scythe_1_3","scythe_1_4","scythe_1_5","scythe_1_6","scythe_1_7","scythe_1_8","scythe_1_9","scythe_1_10","scythe_2_0","scythe_2_1","scythe_2_2","scythe_2_3","scythe_2_4","scythe_2_5","scythe_2_6","scythe_2_7","scythe_2_8","scythe_2_9","scythe_2_10","scythe_3_0","scythe_3_1","scythe_3_2","scythe_3_3","scythe_3_4","scythe_3_5","scythe_3_6","scythe_3_7","scythe_3_8","scythe_3_9","scythe_3_10"],["shield_0_0","shield_0_1","shield_0_2","shield_0_3","shield_0_4","shield_0_5","shield_0_6","shield_0_7","shield_0_8","shield_0_9","shield_0_10","shield_1_0","shield_1_1","shield_1_2","shield_1_3","shield_1_4","shield_1_5","shield_1_6","shield_1_7","shield_1_8","shield_1_9","shield_1_10","shield_2_0","shield_2_1","shield_2_2","shield_2_3","shield_2_4","shield_2_5","shield_2_6","shield_2_7","shield_2_8","shield_2_9","shield_2_10","shield_3_0","shield_3_1","shield_3_2","shield_3_3","shield_3_4","shield_3_5","shield_3_6","shield_3_7","shield_3_8","shield_3_9","shield_3_10"],["gun_1_0","gun_1_1","gun_1_2","gun_1_3","gun_1_4","gun_1_5","gun_1_6","gun_1_7","gun_1_8","gun_1_9","gun_1_10"],["gun_3_0","gun_3_1","gun_3_2","gun_3_3","gun_3_4","gun_3_5","gun_3_6","gun_3_7","gun_3_8","gun_3_9","gun_3_10"],["spear_0_0","spear_0_1","spear_0_2","spear_0_3","spear_0_4","spear_0_5","spear_0_6","spear_0_7","spear_0_8","spear_0_9","spear_0_10","spear_1_0","spear_1_1","spear_1_2","spear_1_3","spear_1_4","spear_1_5","spear_1_6","spear_1_7","spear_1_8","spear_1_9","spear_1_10","spear_2_0","spear_2_1","spear_2_2","spear_2_3","spear_2_4","spear_2_5","spear_2_6","spear_2_7","spear_2_8","spear_2_9","spear_2_10","spear_3_0","spear_3_1","spear_3_2","spear_3_3","spear_3_4","spear_3_5","spear_3_6","spear_3_7","spear_3_8","spear_3_9","spear_3_10","spear_4_0","spear_4_1","spear_4_2","spear_4_3","spear_4_4","spear_4_5","spear_4_6","spear_4_7","spear_4_8","spear_4_9","spear_4_10","spear_5_0","spear_5_1","spear_5_2","spear_5_3","spear_5_4","spear_5_5","spear_5_6","spear_5_7","spear_5_8","spear_5_9","spear_5_10","spear_6_0","spear_6_1","spear_6_2","spear_6_3","spear_6_4","spear_6_5","spear_6_6","spear_6_7","spear_6_8","spear_6_9","spear_6_10"],["staff_0_0","staff_0_1","staff_0_2","staff_0_3","staff_0_4","staff_0_5","staff_0_6","staff_0_7","staff_0_8","staff_0_9","staff_0_10","staff_1_0","staff_1_1","staff_1_2","staff_1_3","staff_1_4","staff_1_5","staff_1_6","staff_1_7","staff_1_8","staff_1_9","staff_1_10","staff_2_0","staff_2_1","staff_2_2","staff_2_3","staff_2_4","staff_2_5","staff_2_6","staff_2_7","staff_2_8","staff_2_9","staff_2_10","staff_3_0","staff_3_1","staff_3_2","staff_3_3","staff_3_4","staff_3_5","staff_3_6","staff_3_7","staff_3_8","staff_3_9","staff_3_10","staff_4_0","staff_4_1","staff_4_2","staff_4_3","staff_4_4","staff_4_5","staff_4_6","staff_4_7","staff_4_8","staff_4_9","staff_4_10","staff_5_0","staff_5_1","staff_5_2","staff_5_3","staff_5_4","staff_5_5","staff_5_6","staff_5_7","staff_5_8","staff_5_9","staff_5_10","staff_6_0","staff_6_1","staff_6_2","staff_6_3","staff_6_4","staff_6_5","staff_6_6","staff_6_7","staff_6_8","staff_6_9","staff_6_10"],["sword_0_0","sword_0_1","sword_0_2","sword_0_3","sword_0_4","sword_0_5","sword_0_6","sword_0_7","sword_0_8","sword_0_9","sword_0_10","sword_1_0","sword_1_1","sword_1_2","sword_1_3","sword_1_4","sword_1_5","sword_1_6","sword_1_7","sword_1_8","sword_1_9","sword_1_10","sword_2_0","sword_2_1","sword_2_2","sword_2_3","sword_2_4","sword_2_5","sword_2_6","sword_2_7","sword_2_8","sword_2_9","sword_2_10","sword_3_0","sword_3_1","sword_3_2","sword_3_3","sword_3_4","sword_3_5","sword_3_6","sword_3_7","sword_3_8","sword_3_9","sword_3_10","sword_4_0","sword_4_1","sword_4_2","sword_4_3","sword_4_4","sword_4_5","sword_4_6","sword_4_7","sword_4_8","sword_4_9","sword_4_10","sword_5_0","sword_5_1","sword_5_2","sword_5_3","sword_5_4","sword_5_5","sword_5_6","sword_5_7","sword_5_8","sword_5_9","sword_5_10","sword_6_0","sword_6_1","sword_6_2","sword_6_3","sword_6_4","sword_6_5","sword_6_6","sword_6_7","sword_6_8","sword_6_9","sword_6_10"],["whip_0_0","whip_0_1","whip_0_2","whip_0_3","whip_0_4","whip_0_5","whip_0_6","whip_0_7","whip_0_8","whip_0_9","whip_0_10","whip_1_0","whip_1_1","whip_1_2","whip_1_3","whip_1_4","whip_1_5","whip_1_6","whip_1_7","whip_1_8","whip_1_9","whip_1_10","whip_2_0","whip_2_1","whip_2_2","whip_2_3","whip_2_4","whip_2_5","whip_2_6","whip_2_7","whip_2_8","whip_2_9","whip_2_10","whip_3_0","whip_3_1","whip_3_2","whip_3_3","whip_3_4","whip_3_5","whip_3_6","whip_3_7","whip_3_8","whip_3_9","whip_3_10"]]];
 return tables.map(groups=>{const map=new Map();groups.forEach((keys,i)=>keys.forEach(key=>map.set(key,fams[i])));return map});
})();
function fashionWeaponActual14(S,h){
 if(!Array.isArray(S?.inv)||!h||!h.eqp||typeof h.eqp!=='object'||!Object.prototype.hasOwnProperty.call(h.eqp,'w'))return {known:false,family:null};
 const id=h.eqp.w;if(id===null||id===undefined)return {known:true,family:null};
 if((typeof id!=='number'&&typeof id!=='string')||h.id==null)return {known:false,family:null};
 let it=null;for(const x of S.inv){if(!x||x.id!==id)continue;if(it)return {known:false,family:null};it=x}
 if(!it||it.k!=='w'||it.by!==h.id)return {known:false,family:null};
 const [n,g,f]=fashionWeaponNative14;
 const family=n.get(it.n)||g.get(it.wt+'|'+it.wv+'|'+it.g)||f.get(it.wt+'_'+(it.wv|0)+'_'+(it.g|0))||null;
 return {known:!!family,family};
}

// Canonical wardrobe bonus table derived from the release catalog, never from
// client-provided stat values. Exact 1281 ids: 440 Limited and 841 regular.
// Only the independently authenticated DEV owner may enable this feature.
const fashionGrades26=Object.freeze({"01-Celestial-Emperor":"Limited","02-Abyssal-Monarch":"Limited","03-Crimson-Blood-Moon":"Limited","04-Frostborne-Sovereign":"Limited","05-Solar-Phoenix":"Limited","06-Lunar-Eclipse":"Limited","07-Ancient-Dragon":"Limited","08-Verdant-Fae":"Limited","09-Arcane-Chronomancer":"Limited","10-Fallen-Cathedral":"Limited","11-Void-Astral":"Limited","12-Thunderstorm":"Limited","13-Desert-Seraph":"Limited","14-Deep-Sea-Leviathan":"Limited","15-Imperial-Kitsune":"Limited","16-Obsidian-Forge":"Limited","17-Crystal-Oracle":"Limited","18-Soul-Reaper":"Limited","19-Royal-Automaton":"Limited","20-Dreamweaver":"Limited","N01":"Normal","N02":"Normal","N03":"Normal","N04":"Normal","N05":"Normal","N06":"Normal","N07":"Normal","N08":"Normal","N09":"Normal","N10":"Normal","N11":"Rare","N12":"Rare","N13":"Rare","N14":"Rare","N15":"Super Rare","N16":"Normal","N17":"Rare","N18":"Normal","N19":"Normal","N20":"Rare","N21":"Rare","N22":"Rare","N23":"Normal","N24":"Rare","N25":"Super Rare","N26":"Rare","N27":"Rare","N28":"Super Rare","N29":"Normal","N30":"Rare","N31":"Super Rare","N32":"Super Rare","N33":"Super Rare","N34":"Rare","N35":"Super Rare","N36":"Super Rare","N37":"Normal","N38":"Rare","N39":"Super Rare","N40":"Super Rare"});
const fashionTier26=Object.freeze({"Normal":[0.4,0.5],"Rare":[0.7,0.8],"Super Rare":[1,1.2],"Limited":[1.4,1.8]});
const fashionKeys26=Object.freeze({"head":["hp","mdef"],"body":["hp","pdef"],"back":["pdef","mdef"],"weapon":["patk","matk"],"effect":["patk","matk"]});
const fashionFamilies26=new Set(["axe","bow","crossbow","dual_daggers","fist","grimoire","hammer","hmg","pistol","scepter","scythe","shield","smg","sniper","spear","staff","sword","whip"]);
const fashionMain26=['patk','matk','pdef','mdef','hp'];
const fashionRegSlots26=['head','body','back','weapon'],fashionLimitedSlots26=[...fashionRegSlots26,'effect'];
function fashionItem26(id){
 if(typeof id!=='string')return null;
 const slash=id.split('/');let setId,slot,family=null,femaleOnly=false;
 if(slash.length>=2){setId=slash[0];slot=slash[1];
  if(fashionGrades26[setId]!=='Limited')return null;
  if(slot==='weapon'){if(slash.length!==3||!fashionFamilies26.has(slash[2]))return null;family=slash[2]}
  else if(slash.length!==2||!fashionLimitedSlots26.includes(slot))return null;
 }else{
  const m=/^(N(?:0[1-9]|[1-3][0-9]|40))-(.+)$/.exec(id);if(!m)return null;
  setId=m[1];const part=m[2];if(!Object.prototype.hasOwnProperty.call(fashionGrades26,setId)||fashionGrades26[setId]==='Limited')return null;
  if(part==='body-onepiece'&&setId==='N01'){slot='body';femaleOnly=true}
  else if(['head','body','back'].includes(part))slot=part;
  else if(fashionFamilies26.has(part)){slot='weapon';family=part}
  else return null;
 }
 const grade=fashionGrades26[setId];return {setId,slot,family,femaleOnly,grade,limited:grade==='Limited'};
}
function fashionAdult26(h){const age=h?.age??h?.look?.age;return !!h&&!h._npc&&!h.look?.dgn&&!h.look?.kid&&!h.look?.child&&!h.look?.isChild&&!h.kid&&!h.child&&!h.isChild&&!(age!=null&&Number(age)<18)}
function fashionSelection26(S,hero,opts){
 const selected={};
 if(!Array.isArray(S?.h)||!hero||hero.dead||hero._bot95||hero._trial||S.h.filter(h=>h&&h.id===hero.id).length!==1)return selected;
 // Ledger arrives from server query only, not the unauthenticated save. DEV seed stays backward-compatible.
 const seed=opts?.fashionDev===true&&S.fashionDevGrant==='atelier20-v1'&&Array.isArray(S.fashionCloset)?S.fashionCloset:[];
 const issued=Array.isArray(opts?.fashionLedger)?opts.fashionLedger:[];
 const seenSeed=new Set(seed.map(x=>x?.itemId)),closet=[...seed,...issued.filter(x=>x&&typeof x.uid==='string'&&/^f41:[a-f0-9]{64}$/.test(x.uid)&&!seenSeed.has(x.itemId))];
 if(!closet.length)return selected;
 const id=x=>typeof x==='string'&&x.length>0&&x.length<=180,counts=new Map(),items=new Map(),n={};
 for(const x of closet){if(x&&id(x.uid))counts.set(x.uid,(counts.get(x.uid)||0)+1);if(x&&id(x.itemId))items.set(x.itemId,(items.get(x.itemId)||0)+1)}
 for(const x of closet){if(!x||x.by!==hero.id||!id(x.uid)||counts.get(x.uid)!==1||!id(x.itemId)||items.get(x.itemId)!==1)continue;
  const item=fashionItem26(x.itemId);if(!item)continue;const slot=item.slot;n[slot]=(n[slot]||0)+1;selected[slot]={x,item}
 }
 const held=selected.weapon?fashionWeaponActual14(S,hero).family:null;
 for(const [slot,{item}] of Object.entries(selected))if(n[slot]!==1||slot==='weapon'&&item.family!==held||!item.limited&&(!fashionAdult26(hero)||item.femaleOnly&&hero.look?.sx!=='f'))delete selected[slot];
 return selected;
}
function fashionStatBonus26(S,hero,opts){
 const out={};const eq=fashionSelection26(S,hero,opts);
 for(const {item} of Object.values(eq)){const t=fashionTier26[item.grade];for(const k of fashionKeys26[item.slot])out[k]=(out[k]||0)+t[0]}
 for(const {item} of Object.values(eq)){if((item.limited?fashionLimitedSlots26:fashionRegSlots26).every(k=>eq[k]?.item?.setId===item.setId)){
  for(const k of fashionMain26)out[k]=(out[k]||0)+fashionTier26[item.grade][1];break;
 }}
 for(const k of Object.keys(out))out[k]=Math.min(4.6,Math.round(out[k]*100)/100);return out;
}
function fashionRuneBonus13(S,hero,runeFamilies,rn0,rf,gear,opts,visual=false){
 const out={},selected=fashionSelection26(S,hero,opts);
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const rv=[[.3,.6],[.5,.9],[.8,1.3],[1.2,1.8],[1.7,2.5],[2.3,3.3],[3,4.2],[3.8,5.2],[4.8,6.4],[6,8],[7.5,10]];
 const round2=v=>Math.round(v*100)/100;
 for(const [slot,{x,item}] of Object.entries(selected)){
  if(visual){out[slot]=x.itemId;continue}
  if(!item.limited)continue; // Regular grades have no rune slots, including corrupted saves.
  const r=x.rune;if(!r||typeof r!=='object'||Array.isArray(r))continue;
  if(r.kind==='old'&&Number.isInteger(r.grade)&&r.grade>=0&&r.grade<9){const v=rn0[r.grade]*rf[Math.max(0,Math.min(9,hero.r|0))];for(const z of fashionMain26)out[z]=(out[z]||0)+v;continue}
  const d=r.data;if(r.kind!=='new'||!d||!own(runeFamilies,d.t)||!Number.isInteger(d.g)||d.g<0||d.g>10||!Number.isFinite(d.v)||d.v<=0)continue;
  const l=runeFamilies[d.t],factor=l.length===1?1:l.length===2?.6:.35,lo=round2(rv[d.g][0]*factor),hi=round2(rv[d.g][1]*factor);
  if(d.v<lo-1e-6||d.v>hi+1e-6)continue;for(const z of l)out[z]=(out[z]||0)+d.v;
 }
 // Native Rune elemental/monster-affix resistance rules remain unchanged.
 return out;
}
function calculateGameB95(saveObj, sourceHero, guildDoc, uid, opts) {
  const S=saveObj, h={...sourceHero}, G={}, window=G, warnings=new Set(), num=x=>Number.isFinite(+x)?+x:0;
  const main=['patk','matk','pdef','mdef','hp'],r1=v=>Math.round(v*10)/10, rn0=[.15,.3,.5,.8,1.25,2,3.5,5.5,8],rf=[.6,.7,.8,.9,1,1.1,1.2,1.35,1.5,1.7];
  G.BAL2={ek:.05,rk:.5};G.RUNE={RBON:rn0};G.R22ON=1;
  const byId=new Map((Array.isArray(S.inv)?S.inv:[]).filter(Boolean).map(x=>[x.id,{...x,st:x.st?{...x.st}:x.st}]));
  const itemOf=id=>id==null?null:byId.get(typeof id==='object'?id.id:id)||null,gear=(hero,slot)=>itemOf(hero.eqp?.[slot]);
  const add=(o,x,round=false)=>{for(const k of Object.keys(x||{})){if(!['__proto__','constructor','prototype'].includes(k))o[k]=round?r1(num(o[k])+num(x[k])):num(o[k])+num(x[k]);}return o};
  const oldSum=it=>(Array.isArray(it?.rn)?it.rn:[]).reduce((a,g)=>a+(rn0[g]||0),0);
  const newSlots={hd:'hat',pt:'pants',bt:'boots',bl:'belt'};
  const isNew=it=>it?.k==='a'&&['hat','pants','boots'].includes(it.at)||it?.k==='c'&&it.ct==='belt';
  const roundGear=(it)=>{const m=1+.05*num(it.up)+oldSum(it)/100,o={};for(const k of Object.keys(it.st||{}))o[k]=r1(b95GearPct(it.st[k])*m);return o};
  function norm(it){
    if(!it||!['a','c'].includes(it.k)||it.st)return it;
    if(isNew(it)){warnings.add('legacy_new_slot_missing_roll');return it}
    let a=fnv1a(it.id+'|'+it.k+'|'+it.g+'|'+(it.n||''))>>>0||1;
    const rng=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
    const shuf=items=>{const z=items.slice();for(let i=z.length-1;i>0;i--){let j=rng()*(i+1)|0;[z[i],z[j]]=[z[j],z[i]]}return z};
    const name=String(it.n||''),g=clamp(it.g|0,0,10),o={};
    if(it.k==='a')it.at=it.at||(/คลุมเวท|เสื้อคลุม/.test(name)?'robe':/ผ้าคลุม/.test(name)?'cloak':/หนัง|ชุดเกราะ/.test(name)?'leather':'plate');
    else it.ct=it.ct||(/แหวน/.test(name)?'ring':/ต่างหู/.test(name)?'ear':/กำไล/.test(name)?'brace':'neck');
    const q=it.gg?1+rng()*.1:.9+rng()*.2;
    if(it.k==='a'){
      const v=({plate:['pdef','hp','mdef'],leather:['hp','pdef','mdef'],robe:['mdef','hp','pdef'],cloak:['mdef','pdef','hp']})[it.at]||['pdef','hp','mdef'];
      const order=[v[0],...shuf(v.slice(1))],n=[1,1,2,2,2,3,3,3,3,3,3][g],base=[6,10,15,22,30,42,58,78,105,140,190][g];
      for(let i=0;i<n;i++)o[order[i]]=r1(base*[1,.75,.6][i]*q);
    }else{
      const order=shuf(main),n=[1,1,2,2,3,3,4,5,5,5,5][g],base=[4,7,11,16,22,30,40,54,72,95,125][g];
      for(let i=0;i<n;i++)o[order[i]]=r1(base*[1,.8,.7,.6,.5][i]*q);
    }
    it.st=o;return it;
  }
  const guildMember=guildDoc?.members?.[uid];const guildLv=guildMember?clamp(guildDoc?.lv|0||1,1,10):0;
  const runeFamilies={patk:['patk'],matk:['matk'],pdef:['pdef'],mdef:['mdef'],hp:['hp'],atk:['patk','matk'],def:['pdef','mdef'],war:['patk','pdef'],arc:['matk','mdef'],vit:['hp','pdef'],all:main};
  const titles=[GW_B95_TABLES.H[h.ti],GW_B95_TABLES.M[S.mt]].filter(Boolean);
  if(h.ti&&!GW_B95_TABLES.H[h.ti])warnings.add('unknown_hero_title');
  if(S.mt&&!GW_B95_TABLES.M[S.mt])warnings.add('unknown_master_title');
  const titleP={};for(const b of titles)for(const k of main)if(b[k])titleP[k]=r1(num(titleP[k])+num(b[k]));
  function collection(){
    const result={},col=S.col;if(!col)return result;
    const weights={hero:[.25,main],pet:[.5,['hp']],eq:[.5,['pdef','mdef']],rune:[.5,['patk','matk']],aura:[.25,['patk','matk']],title:[.25,main],fish:[.5,['hp']]};
    const known={
      hero:['restaurant','store','inn','lobby','smith','mine','warrior','mage','healer','scout','none'].flatMap(k=>Array.from({length:10},(_,r)=>k+'|'+r)),
      pet:GW_B95_TABLES.petKeys,
      title:[...Object.keys(GW_B95_TABLES.H).map(k=>'h_'+k),...Object.keys(GW_B95_TABLES.M).map(k=>'m_'+k)]
    };
    for(const [k,[step,keys]] of Object.entries(weights)){
      let m=clamp(col.ms?.[k]|0,0,4);
      if(known[k]?.length){const n=known[k].filter(key=>col[k]?.[key]).length;m=Math.max(m, [.25,.5,.75,1].filter(p=>n>=Math.ceil(known[k].length*p)).length);}
      // Other catalogs depend on the loaded game registries; saved milestone is the verified lower bound.
      else if(col[k]&&Object.keys(col[k]).length&&m<4)warnings.add('collection_milestone_'+k+'_needs_parity_check');
      for(const s of keys)result[s]=num(result[s])+step*m;
    }
    return result;
  }
  G.GEARSTAT=hero=>{
    const o={};
    const a=gear(hero,'a');if(a){norm(a);add(o,roundGear(a));}
    const L=new Set();for(const slot of ['n','r','e','b','c']){const it=gear(hero,slot);if(it?.k==='c'){norm(it);L.add(it)}}
    for(const e of L)add(o,roundGear(e));for(const k in o)o[k]=r1(o[k]);
    // TTLSTAT, G21STAT, R22STAT, COLSTAT and GLDSTAT are wrapped in this order in index.html.
    if(!hero._bot95){
      add(o,titleP);
      for(const [slot,type] of Object.entries(newSlots)){const it=gear(hero,slot);if(it&&isNew(it)&&(it.at===type||it.ct===type)){
        if(!it.p21||!it.st) warnings.add('legacy_new_slot_missing_roll');
        add(o,roundGear(it),true);
      }}
      const rune={};for(const id of Object.values(hero.eqp||{})){
        const it=itemOf(id);if(!it||!['w','a','c'].includes(it.k))continue;
        for(const r of Array.isArray(it.r2)?it.r2:[]){if(r&&runeFamilies[r.t]&&r.g>=0&&r.g<=10&&r.v>0)for(const k of runeFamilies[r.t])rune[k]=num(rune[k])+num(r.v);}
      }
      const w=gear(hero,'w'),old=oldSum(w)*rf[clamp(hero.r|0,0,9)];if(old>0)for(const k of main)rune[k]=num(rune[k])+old;
      const fs=fashionRuneBonus13(S,hero,runeFamilies,rn0,rf,gear,opts);for(const k in fs)rune[k]=(rune[k]||0)+fs[k];
      add(o,Object.fromEntries(Object.entries(rune).map(([k,v])=>[k,rd(v)])),true);
      add(o,fashionStatBonus26(S,hero,opts),true);
      add(o,collection(),true);
      const sk=guildMember?.sk||{},gstats={};for(const k of main)gstats[k]=r1(clamp(sk[k]|0,0,5)*(k==='hp'?2:1.5)+clamp(sk.all|0,0,5));add(o,gstats,true);
    }
    // Cursed gear wrapper installed in index.html, no new enchantment rolls.
    const seen=new Set();for(const slot of ['w','a','hd','pt','bt','c','n','r','e','b','bl']){const it=gear(hero,slot);if(it&&!seen.has(it.id)){seen.add(it.id);add(o,it.c63?.mod,true)}}
    // Tower set wrapper from tweq.js, exact extracted 40-set thresholds/bonuses.
    const cnt={};for(const slot of ['w','a','hd','pt','bt','n','r','e','b','bl']){const tw=gear(hero,slot)?.tw;if(tw&&GW_B95_TABLES.sets[tw])cnt[tw]=(cnt[tw]||0)+1;}
    for(const [tw,c] of Object.entries(cnt))for(const tier of GW_B95_TABLES.sets[tw])if(c>=tier.n)add(o,tier.st);
    return o;
  };
  G.PETSTAT=hero=>{
    const o={};const pet=(Array.isArray(S.pets)?S.pets:[]).find(p=>p?.id===hero.pet);
    if(pet){if(!pet.sr?.length)warnings.add('pet_roll_not_saved');else for(const k of pet.sr)if(main.includes(k))o[k]=num(o[k])+[3,4,5,6,8,10,12,15,19,24][clamp(pet.g|0,0,9)];}
    const BSB={lobby:['wspd','aspd','hp'],store:['wspd','pdef','hp'],inn:['wspd','hp','mdef'],restaurant:['wspd','hp','patk'],smith:['wspd','patk','pdef'],mine:['wspd','pdef','hp'],train:['aspd','patk','matk'],infirmary:['wspd','mdef','matk']};
    if(!hero.bx&&!hero.trn&&BSB[hero.job]){
      const fit=(x,k)=>k==='train'?['warrior','mage','healer','scout'].includes(x.sk):k==='infirmary'?x.sk==='healer':x.sk===k;
      const st=S.h.filter(x=>x&&!x.bx&&!x.hub&&!x.trn&&x.job===hero.job&&fit(x,hero.job)).reduce((z,x)=>z+(x.star||1),0),seq=BSB[hero.job];
      for(let i=0;i<Math.min(12,Math.floor(st/5));i++){const k=seq[i%seq.length];if(main.includes(k))o[k]=num(o[k])+5;}
    }
    for(const leg of Array.isArray(hero.leg)?hero.leg:[])if(main.includes(leg?.k))o[leg.k]=num(o[leg.k])+num(leg.v);
    return o;
  };
  G.HTAL={sumFx(hero){const out={};for(const id of Array.isArray(hero.ht)?hero.ht:[]){const f=GW_B95_TABLES.talents[id];if(!f){warnings.add('unknown_hidden_talent');continue;}for(const [k,v] of Object.entries(f))if(typeof v==='number')out[k]=['underdog','noSick'].includes(k)?Math.max(num(out[k]),v):num(out[k])+v;}return out;},teamFx:()=>({})};
  const stateEffects={blessed:{atk:15},iron:{surv:15},injured:{atk:-25},cursed:{atk:-20},poisoned:{atk:-15},fear:{atk:-15,surv:-10}};
  const stsBon=(hero,k)=>(Array.isArray(hero.fx)?hero.fx:[]).reduce((v,e)=>v+num(stateEffects[e?.k]?.[k]),0);
  const bon=(hero,k)=>num(GW_B95_TABLES.H[hero.ti]?.[k])+(!hero._bot95?num(GW_B95_TABLES.M[S.mt]?.[k]):0)+stsBon(hero,k);
  const T=hero=>[0,0,0,0,0,0,GW_B95_TABLES.trait[hero.tr]??1];
  G.STARM=hero=>[1,1.15,1.35,1.6,1.9][clamp((hero.star||1)-1,0,4)];
  G.SKP={pas:()=>1};G.RUNE_M=()=>1+(!h._bot95?guildLv*.01:0);
  const dualOf=hero=>{if(hero.dual==null)hero.dual=fnv1a('dual|'+hero.id+'|'+hero.n)%1000<[20,25,30,40,50,60,80,100,100,100][clamp(hero.r|0,0,9)]?1:0;return hero.dual};
  const isNight=()=>{const hour=Math.floor(num(S.time)%1440/60);return hour<6||hour>=19};
  const document={getElementById:()=>null},W=()=>null;
  // No combat/tower-specific team context is active during registration.
  // BEGIN_VERBATIM_B95
  window.B95=(()=>{
 'use strict';
 const G=window, clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),num=x=>Number.isFinite(+x)?+x:0,rd=x=>Math.round(x*100)/100;
 const bands=[[5,14,2,9],[9,21,6,15],[16,29,14,21],[23,36,19,27],[30,43,25,33],[37,50,30,39],[44,57,36,45],[51,64,41,51],[58,71,47,57],[65,78,52,63]];
 const growth=[1.90,1.95,2,2.05,2.10,2.15,2.20,2.25,2.30,2.35];
 const level=h=>(clamp(h.lv|0,1,100)-1)*growth[clamp(h.r|0,0,9)];
 const labels={pa:'P.Atk',ma:'M.Atk',pd:'P.Def',md:'M.Def',hp:'HP'},map={pa:'patk',ma:'matk',pd:'pdef',md:'mdef',hp:'hp'},keys=Object.keys(map);
 const zero=()=>({pa:0,ma:0,pd:0,md:0,hp:0});
 // The ordinal is independent of the grade. Rebirth changes the range, never re-rolls the percentile.
 function seed(s){let x=2166136261;for(let i=0;i<s.length;i++)x=Math.imul(x^s.charCodeAt(i),16777619);return x>>>0}
 function roll(x,n,a,b){x^=Math.imul(n,0x9e3779b9);x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return a+Math.floor(((x^(x>>>16))>>>0)/4294967296*(b-a+1))}
 function birth(h){
   const r=clamp(h.r|0,0,9),[a,b,c,d]=bands[r],x=seed('H/'+(h.birth95??h.id??0)+'/'+(h.m0??h.m??1));
   const atk=roll(x,1,a,b), dual=h.dual==null?!!read(()=>dualOf(h)):!!h.dual,mag=!dual&&(h.cs==='magic'||['staff','scepter','tome'].includes(h.wp));
   return {pa:dual?Math.ceil(atk/2):mag?0:atk,ma:dual?Math.floor(atk/2):mag?atk:0,pd:roll(x,2,c,d),md:roll(x,3,c,d),hp:roll(x,4,58+28*r,77+31*r)};
 }
 // Read legacy rolls without rewriting inventory, enhancement history or trade data.
 function gearPct(value){const v=num(value);return rd(v<=30?v:30+(v-30)*.50)}
 function weaponValue(it){const up=1+num(it.ek??G.BAL2?.ek??.05)*num(it.up);return rd(gearPct(num(it.v)/up)*up)}
 function points(it){const o=flat(it);return Object.entries(o).filter(([,v])=>v).map(([k,v])=>(labels[k]||'ATK')+' +'+v).join(' · ')}
 function talent(h,k){return num(read(()=>G.HTAL.sumFx(h)[k]))}
 function stamp(it){
   if(it.roll95==null)it.roll95=read(()=>G.crypto.getRandomValues(new Uint32Array(1))[0],it.id);
   return it;
 }
 function flat(it,weaponPct=0){
   const o=zero();if(!it)return o;
   const g=clamp(it.g|0,0,10),x=seed('I/'+(it.roll95??it.id??0)+'/'+it.k+'/'+(it.tw||'')+'/'+(it.wt||it.at||it.ct||''));
   if(it.k==='w'){
     const rn=Array.isArray(it.rn)&&G.RUNE&&G.RUNE.RBON?it.rn.reduce((s,i)=>s+num(G.RUNE.RBON[i]),0):0;
     o.atk=rd(roll(x,1,8+4*g,10+5*g)*(1+(num(weaponPct)+num(it.weaponPct)+rn)/100));
   }else if(it.k==='a'){
     const mode=roll(x,1,0,2);
     if(mode===2){o.pd=roll(x,2,2+g,3+g);o.md=roll(x,3,2+g,3+g)}
     else o[mode?'md':'pd']=roll(x,2,4+2*g,7+2*g);
   }else if(it.k==='c'){
     const t=({ring:'atk',ear:'md',neck:'hp',brace:'pd',belt:'hp'})[it.ct]||'hp';
     o[t]=roll(x,1,2+g,4+g)*(t==='hp'?5:1);
   }
   return o;
 }
 const read=(f,d=0)=>{try{return f()??d}catch(e){return d}};
 const sum=(raw,pct)=>Math.max(0,Math.round((raw*(100+Math.max(-90,pct))+1e-8)/100));
 const power=o=>Math.max(1,Math.round(2.4*(o.pa+o.ma)+o.hp*.25/1.15+.30*(o.pd+o.md)));
 function apply(raw,pct){const o=zero();for(const k of keys)o[k]=sum(raw[k],pct[k]);o.hp=Math.max(1,o.hp);o.tp=power(o);return o}
 function basePower(h){return apply(birth(h),Object.fromEntries(keys.map(k=>[k,level(h)]))).tp}
 let context=null;
 function within(tm,bonus,fn){const prev=context;try{context={ids:new Set(tm),bonus,tf:read(()=>G.HTAL.teamFx(tm),{})};return fn()}finally{context=prev}}
 function stats(h,detail=false){
   const origin=birth(h),raw={...origin},pct=zero(),gearP=read(()=>G.GEARSTAT(h),{}),pet=read(()=>G.PETSTAT(h),{});
   const team=context?.ids.has(h)?context.bonus:null;
   const atk=v=>{pct.pa+=v;pct.ma+=v},def=v=>{pct.pd+=v;pct.md+=v};
   const fx=read(()=>G.HTAL?.sumFx(h),{}),tf=team?context.tf:{};
   const lv=level(h),r=clamp(h.r|0,0,9),aw=Array.isArray(h.awk)?h.awk.length:(h.aw|0);
   let all=lv+8*clamp(aw,0,3)+6*Math.max(0,h.elx|0)+num(h.perm95)+read(()=>(G.STARM(h)-1)*100);
   all+=100*(num(fx.all)+Math.min(2.5,(clamp(h.lv|0,1,100)-1)*.015*num(fx.grow)));
   if(fx.underdog&&r<4)all+=(4-r)*8*Math.max(.25,Math.min(1,(h.lv||1)/100*.65+((h.star||1)-1)*.0875));
   all+=100*read(()=>{const b=typeof B!=='undefined'&&B,mode=G.DG?._R?.()?.fb?.mode||(b&&b.mode);
     let v=G.__MW_ACTIVE?fx.mWave:mode==='arena'?fx.mArena:mode==='pvp'||mode==='raid'?fx.mLobby:document.getElementById('dgov')||mode==='tower'?fx.mTower:0;
     const w=typeof W==='function'?W():null;
     return num(v)+num(typeof isNight==='function'&&isNight()?fx.mNight:fx.mDay)+num(w&&/rain|storm|snow|blizzard|fog/.test(w.id||w.k)?fx.mStorm:0)});
   const seen=new Set();let weapon=null;
   for(const id of Object.values(h.eqp||{})){
     if(id==null)continue;const it=read(()=>itemOf(id));if(!it||seen.has(it.id??it))continue;seen.add(it.id??it);
     if(it.k==='w')weapon=it;
     const f=flat(it,num(gearP.weaponPct)+num(pet.weaponPct)+num(h.weaponPct));
     for(const k of keys)raw[k]+=f[k];
     if(f.atk){if(h.dual){raw.pa+=Math.floor((f.atk+1)/2);raw.ma+=f.atk-Math.floor((f.atk+1)/2)}else raw[origin.ma?'ma':'pa']+=f.atk}
   }
   if(weapon)atk(weaponValue(weapon));
   if(weapon?weapon.wt===h.wp:h.wp==='fist')atk(2*clamp(h.wg|0,0,6));
   if(h.sk==='warrior'||h.sk==='mage')atk(2*(1+clamp(h.sg|0,0,6)));
   atk(read(()=>num(bon(h,'atk')))+100*num(tf.teamAtk));
   def(read(()=>num(bon(h,'surv')))+100*num(tf.teamDef));
   atk(read(()=>100*(T(h)[6]-1))+read(()=>100*(G.SKP.pas(h)-1)));
   // Guild base level is distinct from the guild skill percentages in GEARSTAT.
   atk(read(()=>100*(G.RUNE_M(h)-1)));
   pct.pa+=100*num(fx.atk);pct.ma+=100*(num(fx.matk)+.3*num(fx.atk));
   pct.hp+=100*num(fx.hp);pct.pd+=100*num(fx.def);pct.md+=100*(num(fx.mdef)+.35*num(fx.def));
   const role=AX.STYLE.role(h.cs);
   if(role){pct.pa+=role[0];pct.ma+=role[0];pct.hp+=role[1];pct.pd+=role[2];pct.md+=role[3]}
   for(const k of keys){const s=map[k];pct[k]=rd(pct[k]+all+num(gearP[s])+num(pet[s])+read(()=>num(stsBon(h,s)))+100*num(team&&team[s]))}
   const o=apply(raw,pct);o.dual=h.dual?1:0;o.mag=!!origin.ma&&!o.dual;
   if(detail)Object.assign(o,{origin,raw,pct,lv});
   return o;
 }
 // Each coordinate is the total target for five heroes. DFT, encounter scripts and boss phases stay independent.
 const curve=[[1,210],[5,390],[10,650],[20,1120],[30,1710],[40,2430],[50,3280],[60,4110],[70,5040],[80,6090],[90,7240],[100,8440],[120,11100],[140,14100],[160,17400],[180,21000],[200,25000]];
 function tower(f){f=clamp(num(f),1,200);let i=1;while(i<curve.length-1&&f>curve[i][0])i++;const [a,b]=curve[i-1],[c,d]=curve[i];return Math.round(b+(d-b)*(f-a)/(c-a))}
 const botGrade=p=>clamp(Math.floor(Math.sqrt(Math.max(1,p)/55))-1,0,9);
 function online(x){
   const p=num(x.P);
   if(x.st?.bal===95)return clamp(p,1,30000);
   // An unversioned old opponent has no gear ledger. Use a bounded estimate until republished.
   const r=clamp(x.r|0,0,9),lv=clamp(x.lv|0,1,100),[a,b,c,d]=bands[r];
   const ref=(1.2*(a+b)+.3*(c+d)+(65+29*r)/4.6)*(1+level({r,lv})/100);
   return Math.round(ref*clamp(.8+.45*Math.log2(1+Math.max(0,p)/(8*3**r*(1+(lv-1)*[.006,.008,.01,.012,.015,.018,.022,.027,.033,.04][r]))),.8,5));
 }
 function itemText(it){
   if(!it||!['w','a','c'].includes(it.k))return '';
   return '<b style="color:#eec885">ฐาน '+points(it)+'</b> · ';
 }
 function panel(h){
  const s=stats(h,true);
  return '<details style="margin:6px 0;color:#e6d8c1;font-size:12px"><summary style="cursor:pointer;color:#f8d594">พลังดิบและโบนัส · Lv. +'+rd(s.lv)+'%</summary><table style="width:100%;text-align:right;font-size:12px;font-variant-numeric:tabular-nums"><tr><th>ค่า</th><th>กำเนิด</th><th>ของ</th><th>ดิบ</th><th>รวม %</th><th>สุทธิ</th></tr>'+keys.filter(k=>s.raw[k]).map(k=>'<tr><td>'+labels[k]+'</td><td>'+s.origin[k]+'</td><td>+'+rd(s.raw[k]-s.origin[k])+'</td><td>'+rd(s.raw[k])+'</td><td>'+s.pct[k]+'</td><td style="color:#ffdda1">'+s[k]+'</td></tr>').join('')+'</table>โบนัสทั้งหมดในคอลัมน์ % คิดจากค่าดิบเดียวกัน · ยังไม่รวมผลเฉพาะทีมและเป้าหมาย</details>';
 }
 const equipment=[33.473234,26,19,16,4,1.5,.025,.0015,.00023,.000028,.000008];
 const rates=()=>[+(RATE[0]*.6).toFixed(6),+(RATE[0]*.4).toFixed(6),...RATE.slice(1)];
 function grade(rates,x=Math.random()){let v=x*100;for(let i=0;i<rates.length-1;i++){v-=rates[i];if(v<0)return i}return rates.length-1}
 // Legacy turn handlers wrap one another. Pass modifiers down, then resolve once per target.
 let turn=null;
 function mods(u,x){return turn&&turn.u===u&&turn.x===x?turn:{bonus:0,crit:false}}
 function during(u,x,bonus,crit,fn){
   const old=turn,prior=mods(u,x);
   try{turn={u,x,bonus:prior.bonus+num(bonus),crit:crit||prior.crit};return fn()}finally{turn=old}
 }
 function hit(v,bonus,crit,cd,boss,bd){return v*Math.max(.1,1+num(bonus)+(crit?num(cd)/100:0)+(boss?num(bd)/100:0))}
 const boss=x=>!!x&&(x.kind==='boss'||x.boss===true||x.boss===1||x._bs===true);
 return {during,mods,stamp,gearPct,weaponValue,points,talent,bands,growth,level,birth,flat,stats,apply,power,basePower,within,tower,curve,online,botGrade,itemText,panel,equipment,rates,grade,hit,boss};
})();
  // END_VERBATIM_B95
  const result=G.B95.stats(h,true),st={bal:95,pa:result.pa,ma:result.ma,pd:result.pd,md:result.md,hp:result.hp,tp:result.tp,dual:result.dual,mag:result.mag?1:0};
  const talent=G.HTAL.sumFx(h),base=100*num(isNight()?talent.mNight:talent.mDay);
  const variant=k=>G.B95.apply(result.raw,Object.fromEntries(Object.entries(result.pct).map(([a,v])=>[a,v-base+100*num(talent[k])])));
  return {stats:st,dayNight:{day:variant('mDay'),night:variant('mNight'),dayTalent:num(talent.mDay),nightTalent:num(talent.mNight)},detail:{origin:result.origin,raw:result.raw,pct:result.pct,gear:G.GEARSTAT(h),pet:G.PETSTAT(h),warnings:[...warnings]}};
}

  // 990 canonical Tower skill definitions, extracted from the current repository's SK170 and HLR2
  // static tables. Client-provided skill category/range/weapon cannot override the catalogue.
  const SKILL_CATALOG7=Object.freeze({"sword.0.a0":{"n":"ฟันตรง","t":"single","g":0,"wt":"sword","sub":null,"role":"atk","h":1,"cd":2,"k":1,"ef":{}},"sword.0.a1":{"n":"ฟันสวนจังหวะ","t":"single","g":0,"wt":"sword","sub":null,"role":"atk","h":1,"cd":1,"k":0.9,"ef":{"c":0.1}},"sword.0.sb":{"n":"ตั้งท่าดาบ","t":"sbuff","g":0,"wt":"sword","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"sword.0.tb":{"n":"ธงศึกนำทัพ","t":"buff","g":0,"wt":"sword","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"sword.1.a0":{"n":"ฟันคู่","t":"multi","g":1,"wt":"sword","sub":null,"role":"atk","h":2,"cd":2,"k":1,"ef":{}},"sword.1.a1":{"n":"แทงปลายดาบ","t":"pierce","g":1,"wt":"sword","sub":null,"role":"atk","h":1,"cd":3,"k":1.05,"ef":{"r":10}},"sword.1.sb":{"n":"สายตานักดาบ","t":"sbuff","g":1,"wt":"sword","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"sword.1.tb":{"n":"เสียงดาบปลุกใจ","t":"buff","g":1,"wt":"sword","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"sword.2.a0":{"n":"ฟันกวาดแนว","t":"aoe","g":2,"wt":"sword","sub":null,"role":"atk","h":1,"cd":3,"k":0.95,"ef":{}},"sword.2.a1":{"n":"ฟันข้ามไหล่","t":"single","g":2,"wt":"sword","sub":null,"role":"atk","h":1,"cd":3,"k":1.15,"ef":{"s":0.15}},"sword.2.sb":{"n":"ลมหายใจคมดาบ","t":"sbuff","g":2,"wt":"sword","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"sword.2.tb":{"n":"แนวดาบกันทัพ","t":"guard","g":2,"wt":"sword","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"sword.3.a0":{"n":"สามคมต่อเนื่อง","t":"burst","g":3,"wt":"sword","sub":null,"role":"atk","h":3,"cd":3,"k":1.05,"ef":{}},"sword.3.a1":{"n":"กรีดเอ็นร้อยหวาย","t":"dot","g":3,"wt":"sword","sub":null,"role":"atk","h":1,"cd":3,"k":1,"ef":{"p":0.3,"w":15}},"sword.3.sb":{"n":"เลือดนักสู้","t":"sbuff","g":3,"wt":"sword","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"sword.3.tb":{"n":"คำสาบานใต้คมดาบ","t":"buff","g":3,"wt":"sword","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"sword.4.a0":{"n":"ฟันทะลวงเกราะ","t":"pierce","g":4,"wt":"sword","sub":null,"role":"atk","h":1,"cd":3,"k":1.2,"ef":{"r":15}},"sword.4.a1":{"n":"ลีลาดาบเงา","t":"multi","g":4,"wt":"sword","sub":null,"role":"atk","h":4,"cd":3,"k":1.05,"ef":{}},"sword.4.sb":{"n":"จิตดาบไร้ลังเล","t":"sbuff","g":4,"wt":"sword","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"sword.4.tb":{"n":"กำแพงดาบเหล็ก","t":"guard","g":4,"wt":"sword","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"sword.5.a0":{"n":"ฟันตัดหัว","t":"exec","g":5,"wt":"sword","sub":null,"role":"atk","h":1,"cd":4,"k":1.15,"ef":{}},"sword.5.a1":{"n":"วงดาบรอบกาย","t":"aoe","g":5,"wt":"sword","sub":null,"role":"atk","h":1,"cd":4,"k":1.05,"ef":{}},"sword.5.sb":{"n":"คมดาบกระหายเลือด","t":"sbuff","g":5,"wt":"sword","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"sword.5.tb":{"n":"บทเพลงนักดาบ","t":"buff","g":5,"wt":"sword","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"sword.6.a0":{"n":"พันคมดาบ","t":"multi","g":6,"wt":"sword","sub":null,"role":"atk","h":6,"cd":4,"k":1.15,"ef":{}},"sword.6.a1":{"n":"ผ่าเกราะเหล็ก","t":"pierce","g":6,"wt":"sword","sub":null,"role":"atk","h":1,"cd":4,"k":1.35,"ef":{"b":0.4}},"sword.6.sb":{"n":"กายเหล็กใจหิน","t":"sbuff","g":6,"wt":"sword","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"sword.6.tb":{"n":"ดาบชูฟ้า","t":"buff","g":6,"wt":"sword","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"sword.7.a0":{"n":"ฟันเลือดสาด","t":"dot","g":7,"wt":"sword","sub":null,"role":"atk","h":1,"cd":4,"k":1.2,"ef":{"p":0.45,"l":0.1}},"sword.7.a1":{"n":"ดาบพายุหมุน","t":"aoe","g":7,"wt":"sword","sub":null,"role":"atk","h":1,"cd":4,"k":1.2,"ef":{"w":20}},"sword.7.sb":{"n":"ท่าดาบมรณะ","t":"sbuff","g":7,"wt":"sword","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"sword.7.tb":{"n":"กองทัพไม่ถอย","t":"guard","g":7,"wt":"sword","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"sword.8.a0":{"n":"ฟันสะบั้นชีพ","t":"exec","g":8,"wt":"sword","sub":null,"role":"atk","h":1,"cd":5,"k":1.35,"ef":{"c":0.25}},"sword.8.a1":{"n":"สิบคมพิฆาต","t":"burst","g":8,"wt":"sword","sub":null,"role":"atk","h":5,"cd":5,"k":1.3,"ef":{}},"sword.8.sb":{"n":"วิญญาณนักดาบ","t":"sbuff","g":8,"wt":"sword","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"sword.8.tb":{"n":"ราชันย์สนามรบ","t":"buff","g":8,"wt":"sword","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"sword.9.a0":{"n":"ดาบอมตะผ่าศึก","t":"aoe","g":9,"wt":"sword","sub":null,"role":"atk","h":1,"cd":5,"k":1.4,"ef":{"r":20}},"sword.9.a1":{"n":"ฟันไร้เงา","t":"burst","g":9,"wt":"sword","sub":null,"role":"atk","h":7,"cd":5,"k":1.45,"ef":{"c":0.2}},"sword.9.sb":{"n":"ดาบอมตะในใจ","t":"sbuff","g":9,"wt":"sword","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"sword.9.tb":{"n":"คำสั่งจอมดาบอมตะ","t":"buff","g":9,"wt":"sword","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"b","ef":{}},"sword.10.a0":{"n":"ฟันปฐมกาล","t":"pierce","g":10,"wt":"sword","sub":null,"role":"atk","h":1,"cd":6,"k":1.8,"ef":{"b":0.8,"s":0.3}},"sword.10.a1":{"n":"ดาบล้างกองทัพ","t":"aoe","g":10,"wt":"sword","sub":null,"role":"atk","h":1,"cd":6,"k":1.6,"ef":{"p":0.4}},"sword.10.sb":{"n":"ปฐมจิตดาบ","t":"sbuff","g":10,"wt":"sword","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"sword.10.tb":{"n":"ธงศึกปฐมกาล","t":"buff","g":10,"wt":"sword","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"b","ef":{}},"spear.0.a0":{"n":"แทงตรง","t":"pierce","g":0,"wt":"spear","sub":null,"role":"atk","h":1,"cd":2,"k":1,"ef":{}},"spear.0.a1":{"n":"ปัดด้ามหอก","t":"single","g":0,"wt":"spear","sub":null,"role":"atk","h":1,"cd":1,"k":0.9,"ef":{"s":0.1}},"spear.0.sb":{"n":"ตั้งการ์ดหอก","t":"sbuff","g":0,"wt":"spear","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"spear.0.tb":{"n":"แถวหอกกันชน","t":"guard","g":0,"wt":"spear","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"spear.1.a0":{"n":"แทงคู่","t":"burst","g":1,"wt":"spear","sub":null,"role":"atk","h":2,"cd":2,"k":1,"ef":{}},"spear.1.a1":{"n":"กวาดด้ามหอก","t":"aoe","g":1,"wt":"spear","sub":null,"role":"atk","h":1,"cd":3,"k":0.85,"ef":{}},"spear.1.sb":{"n":"สายตาทหารหอก","t":"sbuff","g":1,"wt":"spear","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"spear.1.tb":{"n":"ตั้งแนวฟาแลงซ์","t":"guard","g":1,"wt":"spear","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"spear.2.a0":{"n":"พุ่งแทงทะลุ","t":"pierce","g":2,"wt":"spear","sub":null,"role":"atk","h":1,"cd":3,"k":1.15,"ef":{"r":10}},"spear.2.a1":{"n":"หอกตรึงเท้า","t":"single","g":2,"wt":"spear","sub":null,"role":"atk","h":1,"cd":3,"k":1,"ef":{"w":25}},"spear.2.sb":{"n":"ท่ายืนเสือ","t":"sbuff","g":2,"wt":"spear","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"spear.2.tb":{"n":"เสียงกลองศึก","t":"buff","g":2,"wt":"spear","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"spear.3.a0":{"n":"ร้อยแทง","t":"multi","g":3,"wt":"spear","sub":null,"role":"atk","h":4,"cd":3,"k":1,"ef":{}},"spear.3.a1":{"n":"หอกทะลุสองแถว","t":"line","g":3,"wt":"spear","sub":null,"role":"atk","h":1,"cd":3,"k":1.1,"ef":{}},"spear.3.sb":{"n":"หายใจลึกกลางแนวรบ","t":"sbuff","g":3,"wt":"spear","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"spear.3.tb":{"n":"หอกเรียงแถว","t":"guard","g":3,"wt":"spear","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"spear.4.a0":{"n":"ทวนกระแทกม้า","t":"pierce","g":4,"wt":"spear","sub":null,"role":"atk","h":1,"cd":4,"k":1.25,"ef":{"s":0.2}},"spear.4.a1":{"n":"วงหอกพายุ","t":"aoe","g":4,"wt":"spear","sub":null,"role":"atk","h":1,"cd":4,"k":1.05,"ef":{}},"spear.4.sb":{"n":"จิตทหารผ่านศึก","t":"sbuff","g":4,"wt":"spear","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"spear.4.tb":{"n":"ทัพหอกบุก","t":"buff","g":4,"wt":"spear","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"spear.5.a0":{"n":"แทงจุดตาย","t":"exec","g":5,"wt":"spear","sub":null,"role":"atk","h":1,"cd":4,"k":1.2,"ef":{"c":0.15}},"spear.5.a1":{"n":"หอกเกี่ยวเลือด","t":"dot","g":5,"wt":"spear","sub":null,"role":"atk","h":1,"cd":4,"k":1.1,"ef":{"p":0.4}},"spear.5.sb":{"n":"ทวนกระหายเลือด","t":"sbuff","g":5,"wt":"spear","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"spear.5.tb":{"n":"ป้อมเหล็กมีชีวิต","t":"guard","g":5,"wt":"spear","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"spear.6.a0":{"n":"กำแพงหอกพุ่ง","t":"line","g":6,"wt":"spear","sub":null,"role":"atk","h":1,"cd":4,"k":1.3,"ef":{"r":15}},"spear.6.a1":{"n":"พันแทงไม่หยุด","t":"burst","g":6,"wt":"spear","sub":null,"role":"atk","h":6,"cd":4,"k":1.2,"ef":{}},"spear.6.sb":{"n":"เกราะใจ","t":"sbuff","g":6,"wt":"spear","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"spear.6.tb":{"n":"แนวรบไม่แตก","t":"guard","g":6,"wt":"spear","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"spear.7.a0":{"n":"ทวนผ่าแนวรบ","t":"aoe","g":7,"wt":"spear","sub":null,"role":"atk","h":1,"cd":4,"k":1.2,"ef":{"s":0.15}},"spear.7.a1":{"n":"หอกเจาะโล่","t":"pierce","g":7,"wt":"spear","sub":null,"role":"atk","h":1,"cd":5,"k":1.45,"ef":{"b":0.4}},"spear.7.sb":{"n":"ทหารหอกคลั่ง","t":"sbuff","g":7,"wt":"spear","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"spear.7.tb":{"n":"กองทัพสายฟ้า","t":"buff","g":7,"wt":"spear","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"spear.8.a0":{"n":"แทงสวนฟ้า","t":"exec","g":8,"wt":"spear","sub":null,"role":"atk","h":1,"cd":5,"k":1.4,"ef":{}},"spear.8.a1":{"n":"พายุหอกพันสาย","t":"multi","g":8,"wt":"spear","sub":null,"role":"atk","h":8,"cd":5,"k":1.3,"ef":{}},"spear.8.sb":{"n":"สมาธิปลายหอก","t":"sbuff","g":8,"wt":"spear","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"spear.8.tb":{"n":"ป้อมปราการหอก","t":"guard","g":8,"wt":"spear","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"spear.9.a0":{"n":"หอกอมตะทะลวงทัพ","t":"line","g":9,"wt":"spear","sub":null,"role":"atk","h":1,"cd":5,"k":1.6,"ef":{"r":20}},"spear.9.a1":{"n":"ทวนพิฆาตยักษ์","t":"pierce","g":9,"wt":"spear","sub":null,"role":"atk","h":1,"cd":6,"k":1.7,"ef":{"b":0.7}},"spear.9.sb":{"n":"อมตะแห่งแนวหน้า","t":"sbuff","g":9,"wt":"spear","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"spear.9.tb":{"n":"กำแพงอมตะ","t":"guard","g":9,"wt":"spear","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"g","ef":{}},"spear.10.a0":{"n":"หอกปฐมกาลเจาะฟ้า","t":"pierce","g":10,"wt":"spear","sub":null,"role":"atk","h":1,"cd":6,"k":1.9,"ef":{"b":0.8,"r":25}},"spear.10.a1":{"n":"คลื่นหอกล้างแนว","t":"aoe","g":10,"wt":"spear","sub":null,"role":"atk","h":1,"cd":6,"k":1.6,"ef":{"w":30}},"spear.10.sb":{"n":"ปฐมทหาร","t":"sbuff","g":10,"wt":"spear","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"spear.10.tb":{"n":"แนวรบปฐมกาล","t":"buff","g":10,"wt":"spear","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"b","ef":{}},"bow.0.a0":{"n":"ยิงศรตรง","t":"single","g":0,"wt":"bow","sub":null,"role":"atk","h":1,"cd":2,"k":1,"ef":{}},"bow.0.a1":{"n":"ศรคู่","t":"multi","g":0,"wt":"bow","sub":null,"role":"atk","h":2,"cd":2,"k":0.9,"ef":{}},"bow.0.sb":{"n":"สายตาเหยี่ยว","t":"sbuff","g":0,"wt":"bow","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"bow.0.tb":{"n":"เป้าหมายเดียวกัน","t":"buff","g":0,"wt":"bow","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"bow.1.a0":{"n":"เล็งยิงหัวใจ","t":"single","g":1,"wt":"bow","sub":null,"role":"atk","h":1,"cd":3,"k":1.1,"ef":{"c":0.15}},"bow.1.a1":{"n":"ห่าศรสามดอก","t":"multi","g":1,"wt":"bow","sub":null,"role":"atk","h":3,"cd":2,"k":0.95,"ef":{}},"bow.1.sb":{"n":"ง้างสายเต็ม","t":"sbuff","g":1,"wt":"bow","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"bow.1.tb":{"n":"สัญญาณนักล่า","t":"buff","g":1,"wt":"bow","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"bow.2.a0":{"n":"ศรตรึงเงา","t":"single","g":2,"wt":"bow","sub":null,"role":"atk","h":1,"cd":3,"k":1,"ef":{"w":25}},"bow.2.a1":{"n":"ฝนธนู","t":"aoe","g":2,"wt":"bow","sub":null,"role":"atk","h":1,"cd":3,"k":0.9,"ef":{}},"bow.2.sb":{"n":"ลมนิ่ง","t":"sbuff","g":2,"wt":"bow","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"bow.2.tb":{"n":"ม่านศรกำบัง","t":"guard","g":2,"wt":"bow","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"bow.3.a0":{"n":"ศรทะลุเกราะ","t":"pierce","g":3,"wt":"bow","sub":null,"role":"atk","h":1,"cd":3,"k":1.15,"ef":{"r":10}},"bow.3.a1":{"n":"ศรอาบพิษ","t":"dot","g":3,"wt":"bow","sub":null,"role":"atk","h":1,"cd":3,"k":1,"ef":{"p":0.4}},"bow.3.sb":{"n":"นักล่าเงียบ","t":"sbuff","g":3,"wt":"bow","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"bow.3.tb":{"n":"ฝูงเหยี่ยวล่า","t":"buff","g":3,"wt":"bow","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"bow.4.a0":{"n":"ศรทะลุสองร่าง","t":"line","g":4,"wt":"bow","sub":null,"role":"atk","h":1,"cd":3,"k":1.15,"ef":{}},"bow.4.a1":{"n":"ห่าศรห้าดอก","t":"multi","g":4,"wt":"bow","sub":null,"role":"atk","h":5,"cd":3,"k":1.05,"ef":{}},"bow.4.sb":{"n":"ตาคมยามค่ำ","t":"sbuff","g":4,"wt":"bow","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"bow.4.tb":{"n":"ธงนักธนู","t":"buff","g":4,"wt":"bow","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"bow.5.a0":{"n":"ศรเพชฌฆาต","t":"exec","g":5,"wt":"bow","sub":null,"role":"atk","h":1,"cd":4,"k":1.2,"ef":{}},"bow.5.a1":{"n":"ฝนธนูเพลิง","t":"aoe","g":5,"wt":"bow","sub":null,"role":"atk","h":1,"cd":4,"k":1.1,"ef":{"p":0.25}},"bow.5.sb":{"n":"จิตนักล่า","t":"sbuff","g":5,"wt":"bow","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"bow.5.tb":{"n":"ศรสัญญาณ","t":"buff","g":5,"wt":"bow","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"bow.6.a0":{"n":"ศรยิงไกลสุดสายตา","t":"pierce","g":6,"wt":"bow","sub":null,"role":"atk","h":1,"cd":4,"k":1.4,"ef":{"b":0.4}},"bow.6.a1":{"n":"พายุศรแปดดอก","t":"multi","g":6,"wt":"bow","sub":null,"role":"atk","h":8,"cd":4,"k":1.15,"ef":{}},"bow.6.sb":{"n":"หลบหลังเงา","t":"sbuff","g":6,"wt":"bow","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"bow.6.tb":{"n":"กำแพงศร","t":"guard","g":6,"wt":"bow","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"bow.7.a0":{"n":"ศรสะท้านฟ้า","t":"single","g":7,"wt":"bow","sub":null,"role":"atk","h":1,"cd":5,"k":1.4,"ef":{"s":0.25}},"bow.7.a1":{"n":"ห่าศรถล่มทัพ","t":"aoe","g":7,"wt":"bow","sub":null,"role":"atk","h":1,"cd":5,"k":1.25,"ef":{}},"bow.7.sb":{"n":"สายเลือดพราน","t":"sbuff","g":7,"wt":"bow","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"bow.7.tb":{"n":"กองทัพพราน","t":"buff","g":7,"wt":"bow","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"bow.8.a0":{"n":"ศรเจาะวิญญาณ","t":"exec","g":8,"wt":"bow","sub":null,"role":"atk","h":1,"cd":5,"k":1.45,"ef":{"c":0.25}},"bow.8.a1":{"n":"ยิงต่อเนื่องสิบดอก","t":"burst","g":8,"wt":"bow","sub":null,"role":"atk","h":10,"cd":5,"k":1.3,"ef":{}},"bow.8.sb":{"n":"ตาเหยี่ยวราชันย์","t":"sbuff","g":8,"wt":"bow","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"bow.8.tb":{"n":"ตาอินทรีทั้งทัพ","t":"buff","g":8,"wt":"bow","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"bow.9.a0":{"n":"ศรอมตะทะลุทัพ","t":"line","g":9,"wt":"bow","sub":null,"role":"atk","h":1,"cd":5,"k":1.6,"ef":{"r":20}},"bow.9.a1":{"n":"ฝนศรพันดอก","t":"aoe","g":9,"wt":"bow","sub":null,"role":"atk","h":1,"cd":6,"k":1.5,"ef":{}},"bow.9.sb":{"n":"นักล่าอมตะ","t":"sbuff","g":9,"wt":"bow","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"bow.9.tb":{"n":"ล่าข้ามแผ่นดิน","t":"buff","g":9,"wt":"bow","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"b","ef":{}},"bow.10.a0":{"n":"ศรปฐมกาลทะลุฟ้า","t":"pierce","g":10,"wt":"bow","sub":null,"role":"atk","h":1,"cd":6,"k":1.85,"ef":{"b":0.8,"c":0.2}},"bow.10.a1":{"n":"ห่าศรปฐมกาล","t":"multi","g":10,"wt":"bow","sub":null,"role":"atk","h":12,"cd":6,"k":1.6,"ef":{}},"bow.10.sb":{"n":"ปฐมพราน","t":"sbuff","g":10,"wt":"bow","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"bow.10.tb":{"n":"เสียงศรปฐมกาล","t":"buff","g":10,"wt":"bow","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"b","ef":{}},"axe.0.a0":{"n":"ฟันขวานลง","t":"single","g":0,"wt":"axe","sub":null,"role":"atk","h":1,"cd":2,"k":1.05,"ef":{}},"axe.0.a1":{"n":"ขวานผ่าไม้","t":"single","g":0,"wt":"axe","sub":null,"role":"atk","h":1,"cd":2,"k":1,"ef":{"r":5}},"axe.0.sb":{"n":"เลือดขึ้นหน้า","t":"sbuff","g":0,"wt":"axe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"axe.0.tb":{"n":"เสียงคำรามศึก","t":"buff","g":0,"wt":"axe","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"axe.1.a0":{"n":"เหวี่ยงขวานกวาด","t":"aoe","g":1,"wt":"axe","sub":null,"role":"atk","h":1,"cd":3,"k":0.9,"ef":{}},"axe.1.a1":{"n":"สับคู่","t":"burst","g":1,"wt":"axe","sub":null,"role":"atk","h":2,"cd":2,"k":1,"ef":{}},"axe.1.sb":{"n":"คลั่งศึก","t":"sbuff","g":1,"wt":"axe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"axe.1.tb":{"n":"ตีกลองขวาน","t":"buff","g":1,"wt":"axe","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"axe.2.a0":{"n":"ขวานผ่ากระดูก","t":"single","g":2,"wt":"axe","sub":null,"role":"atk","h":1,"cd":3,"k":1.15,"ef":{"s":0.15}},"axe.2.a1":{"n":"หมุนตัวฟัน","t":"aoe","g":2,"wt":"axe","sub":null,"role":"atk","h":1,"cd":3,"k":1,"ef":{}},"axe.2.sb":{"n":"ผิวหนาเหมือนหิน","t":"sbuff","g":2,"wt":"axe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"axe.2.tb":{"n":"ไหล่ชนไหล่","t":"guard","g":2,"wt":"axe","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"axe.3.a0":{"n":"สับเลือดสาด","t":"dot","g":3,"wt":"axe","sub":null,"role":"atk","h":1,"cd":3,"k":1.05,"ef":{"p":0.4}},"axe.3.a1":{"n":"ขวานทุบเกราะ","t":"pierce","g":3,"wt":"axe","sub":null,"role":"atk","h":1,"cd":3,"k":1.15,"ef":{"r":15}},"axe.3.sb":{"n":"ความโกรธพุ่ง","t":"sbuff","g":3,"wt":"axe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"axe.3.tb":{"n":"เลือดเดือดทั้งทัพ","t":"buff","g":3,"wt":"axe","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"axe.4.a0":{"n":"ขวานคลั่ง","t":"multi","g":4,"wt":"axe","sub":null,"role":"atk","h":3,"cd":3,"k":1.1,"ef":{"l":0.08}},"axe.4.a1":{"n":"ผ่าปฐพี","t":"aoe","g":4,"wt":"axe","sub":null,"role":"atk","h":1,"cd":4,"k":1.1,"ef":{"s":0.15}},"axe.4.sb":{"n":"สัญชาตญาณฆ่า","t":"sbuff","g":4,"wt":"axe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"axe.4.tb":{"n":"ตะโกนข่มขวัญ","t":"guard","g":4,"wt":"axe","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"axe.5.a0":{"n":"บั่นคอ","t":"exec","g":5,"wt":"axe","sub":null,"role":"atk","h":1,"cd":4,"k":1.25,"ef":{}},"axe.5.a1":{"n":"ขวานบินคู่","t":"multi","g":5,"wt":"axe","sub":null,"role":"atk","h":2,"cd":3,"k":1.1,"ef":{}},"axe.5.sb":{"n":"กระหายเลือด","t":"sbuff","g":5,"wt":"axe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"axe.5.tb":{"n":"บ้าเลือดหมู่","t":"buff","g":5,"wt":"axe","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"axe.6.a0":{"n":"พายุขวานหมุน","t":"aoe","g":6,"wt":"axe","sub":null,"role":"atk","h":1,"cd":4,"k":1.2,"ef":{}},"axe.6.a1":{"n":"สับไม่ยั้ง","t":"burst","g":6,"wt":"axe","sub":null,"role":"atk","h":5,"cd":4,"k":1.2,"ef":{"l":0.1}},"axe.6.sb":{"n":"ไม่รู้จักเจ็บ","t":"sbuff","g":6,"wt":"axe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"axe.6.tb":{"n":"ตะลุมบอน","t":"buff","g":6,"wt":"axe","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"axe.7.a0":{"n":"ขวานแยกแผ่นดิน","t":"aoe","g":7,"wt":"axe","sub":null,"role":"atk","h":1,"cd":5,"k":1.3,"ef":{"s":0.2}},"axe.7.a1":{"n":"ผ่าโล่ยักษ์","t":"pierce","g":7,"wt":"axe","sub":null,"role":"atk","h":1,"cd":4,"k":1.4,"ef":{"b":0.4,"r":15}},"axe.7.sb":{"n":"บ้าเลือดเต็มขั้น","t":"sbuff","g":7,"wt":"axe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"axe.7.tb":{"n":"กองทัพเบอร์เซิร์ก","t":"buff","g":7,"wt":"axe","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"axe.8.a0":{"n":"เพชฌฆาตขวาน","t":"exec","g":8,"wt":"axe","sub":null,"role":"atk","h":1,"cd":5,"k":1.45,"ef":{"l":0.12}},"axe.8.a1":{"n":"ขวานพายุเลือด","t":"aoe","g":8,"wt":"axe","sub":null,"role":"atk","h":1,"cd":5,"k":1.35,"ef":{"p":0.35}},"axe.8.sb":{"n":"ใจสัตว์ร้าย","t":"sbuff","g":8,"wt":"axe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"axe.8.tb":{"n":"แนวรบเลือด","t":"guard","g":8,"wt":"axe","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"axe.9.a0":{"n":"ขวานอมตะผ่าศึก","t":"aoe","g":9,"wt":"axe","sub":null,"role":"atk","h":1,"cd":5,"k":1.5,"ef":{"r":20}},"axe.9.a1":{"n":"บั่นหัวยักษ์","t":"exec","g":9,"wt":"axe","sub":null,"role":"atk","h":1,"cd":5,"k":1.6,"ef":{"b":0.5}},"axe.9.sb":{"n":"คลั่งอมตะ","t":"sbuff","g":9,"wt":"axe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"axe.9.tb":{"n":"เสียงคำรามอมตะ","t":"buff","g":9,"wt":"axe","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"b","ef":{}},"axe.10.a0":{"n":"ขวานปฐมกาลแยกพิภพ","t":"aoe","g":10,"wt":"axe","sub":null,"role":"atk","h":1,"cd":6,"k":1.7,"ef":{"s":0.3}},"axe.10.a1":{"n":"สับล้างภูเขา","t":"burst","g":10,"wt":"axe","sub":null,"role":"atk","h":6,"cd":6,"k":1.7,"ef":{"l":0.15}},"axe.10.sb":{"n":"ปฐมคลั่ง","t":"sbuff","g":10,"wt":"axe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"axe.10.tb":{"n":"พายุศึกปฐมกาล","t":"buff","g":10,"wt":"axe","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"b","ef":{}},"staff.0.a0":{"n":"ลูกไฟ","t":"single","g":0,"wt":"staff","sub":null,"role":"atk","h":1,"cd":2,"k":1,"ef":{}},"staff.0.a1":{"n":"ลูกศรเวท","t":"multi","g":0,"wt":"staff","sub":null,"role":"atk","h":2,"cd":2,"k":0.9,"ef":{}},"staff.0.sb":{"n":"สมาธิเวท","t":"sbuff","g":0,"wt":"staff","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"staff.0.tb":{"n":"แสงฟื้นฟู","t":"heal","g":0,"wt":"staff","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"h","ef":{}},"staff.1.a0":{"n":"เปลวเพลิงลาม","t":"dot","g":1,"wt":"staff","sub":null,"role":"atk","h":1,"cd":3,"k":0.95,"ef":{"p":0.35}},"staff.1.a1":{"n":"ลูกเห็บ","t":"aoe","g":1,"wt":"staff","sub":null,"role":"atk","h":1,"cd":3,"k":0.85,"ef":{"w":15}},"staff.1.sb":{"n":"เพ่งจิต","t":"sbuff","g":1,"wt":"staff","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"staff.1.tb":{"n":"วงเวทเสริมพลัง","t":"buff","g":1,"wt":"staff","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"staff.2.a0":{"n":"สายฟ้าฟาด","t":"single","g":2,"wt":"staff","sub":null,"role":"atk","h":1,"cd":3,"k":1.15,"ef":{"s":0.15}},"staff.2.a1":{"n":"ห่าลูกไฟ","t":"multi","g":2,"wt":"staff","sub":null,"role":"atk","h":3,"cd":3,"k":1,"ef":{}},"staff.2.sb":{"n":"เกราะเวท","t":"sbuff","g":2,"wt":"staff","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"staff.2.tb":{"n":"ม่านเวทกำบัง","t":"guard","g":2,"wt":"staff","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"staff.3.a0":{"n":"สาปเน่า","t":"dot","g":3,"wt":"staff","sub":null,"role":"atk","h":1,"cd":3,"k":1,"ef":{"p":0.5}},"staff.3.a1":{"n":"วงไฟระเบิด","t":"aoe","g":3,"wt":"staff","sub":null,"role":"atk","h":1,"cd":3,"k":1,"ef":{}},"staff.3.sb":{"n":"มานาล้น","t":"sbuff","g":3,"wt":"staff","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"staff.3.tb":{"n":"ฝนรักษา","t":"heal","g":3,"wt":"staff","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"h","ef":{}},"staff.4.a0":{"n":"หอกเวท","t":"pierce","g":4,"wt":"staff","sub":null,"role":"atk","h":1,"cd":3,"k":1.2,"ef":{"r":15}},"staff.4.a1":{"n":"โซ่สายฟ้า","t":"multi","g":4,"wt":"staff","sub":null,"role":"atk","h":4,"cd":3,"k":1.05,"ef":{"s":0.1}},"staff.4.sb":{"n":"ตาที่สาม","t":"sbuff","g":4,"wt":"staff","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"staff.4.tb":{"n":"เวทเร่งเลือด","t":"buff","g":4,"wt":"staff","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"staff.5.a0":{"n":"พิพากษาเวท","t":"exec","g":5,"wt":"staff","sub":null,"role":"atk","h":1,"cd":4,"k":1.2,"ef":{}},"staff.5.a1":{"n":"พายุหิมะ","t":"aoe","g":5,"wt":"staff","sub":null,"role":"atk","h":1,"cd":4,"k":1.1,"ef":{"w":25}},"staff.5.sb":{"n":"ดูดพลังชีวิต","t":"sbuff","g":5,"wt":"staff","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"staff.5.tb":{"n":"วงเวทป้องกัน","t":"guard","g":5,"wt":"staff","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"staff.6.a0":{"n":"อุกกาบาตตก","t":"aoe","g":6,"wt":"staff","sub":null,"role":"atk","h":1,"cd":5,"k":1.25,"ef":{"s":0.15}},"staff.6.a1":{"n":"หลอมกระดูก","t":"dot","g":6,"wt":"staff","sub":null,"role":"atk","h":1,"cd":4,"k":1.2,"ef":{"p":0.6}},"staff.6.sb":{"n":"โล่มานา","t":"sbuff","g":6,"wt":"staff","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"staff.6.tb":{"n":"น้ำพุชีวิต","t":"heal","g":6,"wt":"staff","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"h","ef":{}},"staff.7.a0":{"n":"สายฟ้าพันสาย","t":"multi","g":7,"wt":"staff","sub":null,"role":"atk","h":7,"cd":4,"k":1.2,"ef":{}},"staff.7.a1":{"n":"ลำแสงเผาเกราะ","t":"pierce","g":7,"wt":"staff","sub":null,"role":"atk","h":1,"cd":4,"k":1.4,"ef":{"r":20}},"staff.7.sb":{"n":"เวทต้องห้าม","t":"sbuff","g":7,"wt":"staff","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"staff.7.tb":{"n":"พรจอมเวท","t":"buff","g":7,"wt":"staff","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"staff.8.a0":{"n":"หลุมดำเล็ก","t":"aoe","g":8,"wt":"staff","sub":null,"role":"atk","h":1,"cd":5,"k":1.35,"ef":{"w":30}},"staff.8.a1":{"n":"คำสาปมรณะ","t":"exec","g":8,"wt":"staff","sub":null,"role":"atk","h":1,"cd":5,"k":1.45,"ef":{"p":0.3}},"staff.8.sb":{"n":"จิตเหนือร่าง","t":"sbuff","g":8,"wt":"staff","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"staff.8.tb":{"n":"เกราะเวทหมู่","t":"guard","g":8,"wt":"staff","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"staff.9.a0":{"n":"ฝนอุกกาบาตอมตะ","t":"aoe","g":9,"wt":"staff","sub":null,"role":"atk","h":1,"cd":6,"k":1.5,"ef":{"s":0.2}},"staff.9.a1":{"n":"ลำแสงอมตะ","t":"pierce","g":9,"wt":"staff","sub":null,"role":"atk","h":1,"cd":5,"k":1.65,"ef":{"b":0.6}},"staff.9.sb":{"n":"มานาอมตะ","t":"sbuff","g":9,"wt":"staff","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"staff.9.tb":{"n":"ฟื้นคืนอมตะ","t":"heal","g":9,"wt":"staff","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"h","ef":{}},"staff.10.a0":{"n":"ประตูนรกปฐมกาล","t":"aoe","g":10,"wt":"staff","sub":null,"role":"atk","h":1,"cd":6,"k":1.7,"ef":{"p":0.5}},"staff.10.a1":{"n":"สายฟ้าปฐมกาล","t":"burst","g":10,"wt":"staff","sub":null,"role":"atk","h":8,"cd":6,"k":1.7,"ef":{"s":0.25}},"staff.10.sb":{"n":"ปฐมเวท","t":"sbuff","g":10,"wt":"staff","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"staff.10.tb":{"n":"ปฐมพรแห่งชีวิต","t":"heal","g":10,"wt":"staff","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"h","ef":{}},"dagger.0.a0":{"n":"แทงข้างหลัง","t":"single","g":0,"wt":"dagger","sub":null,"role":"atk","h":1,"cd":2,"k":1.05,"ef":{"c":0.1}},"dagger.0.a1":{"n":"ปาดคอเร็ว","t":"multi","g":0,"wt":"dagger","sub":null,"role":"atk","h":2,"cd":1,"k":0.9,"ef":{}},"dagger.0.sb":{"n":"หายในเงา","t":"sbuff","g":0,"wt":"dagger","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"dagger.0.tb":{"n":"ระเบิดควัน","t":"guard","g":0,"wt":"dagger","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"dagger.1.a0":{"n":"มีดพิษ","t":"dot","g":1,"wt":"dagger","sub":null,"role":"atk","h":1,"cd":2,"k":0.95,"ef":{"p":0.4}},"dagger.1.a1":{"n":"แทงสามจุด","t":"burst","g":1,"wt":"dagger","sub":null,"role":"atk","h":3,"cd":2,"k":0.95,"ef":{}},"dagger.1.sb":{"n":"ตาเพชฌฆาต","t":"sbuff","g":1,"wt":"dagger","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"dagger.1.tb":{"n":"อาบพิษทั้งทีม","t":"buff","g":1,"wt":"dagger","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"dagger.2.a0":{"n":"ลอบสังหาร","t":"exec","g":2,"wt":"dagger","sub":null,"role":"atk","h":1,"cd":3,"k":1.05,"ef":{}},"dagger.2.a1":{"n":"ปามีดคู่","t":"multi","g":2,"wt":"dagger","sub":null,"role":"atk","h":2,"cd":2,"k":1,"ef":{}},"dagger.2.sb":{"n":"มีดอาบพิษ","t":"sbuff","g":2,"wt":"dagger","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"dagger.2.tb":{"n":"สัญญาณมือ","t":"buff","g":2,"wt":"dagger","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"dagger.3.a0":{"n":"กรีดเส้นเลือด","t":"dot","g":3,"wt":"dagger","sub":null,"role":"atk","h":1,"cd":3,"k":1.05,"ef":{"p":0.5}},"dagger.3.a1":{"n":"แทงจุดชีพ","t":"single","g":3,"wt":"dagger","sub":null,"role":"atk","h":1,"cd":3,"k":1.15,"ef":{"c":0.25}},"dagger.3.sb":{"n":"ฝีเท้าแมว","t":"sbuff","g":3,"wt":"dagger","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"dagger.3.tb":{"n":"ม่านควันหนา","t":"guard","g":3,"wt":"dagger","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"dagger.4.a0":{"n":"เงาฟันพริบตา","t":"multi","g":4,"wt":"dagger","sub":null,"role":"atk","h":5,"cd":3,"k":1.05,"ef":{}},"dagger.4.a1":{"n":"มีดเจาะเกราะ","t":"pierce","g":4,"wt":"dagger","sub":null,"role":"atk","h":1,"cd":3,"k":1.15,"ef":{"r":15}},"dagger.4.sb":{"n":"จุดอ่อนชัดเจน","t":"sbuff","g":4,"wt":"dagger","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"dagger.4.tb":{"n":"ล่าเหยื่อพร้อมกัน","t":"buff","g":4,"wt":"dagger","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"dagger.5.a0":{"n":"ประหารเงียบ","t":"exec","g":5,"wt":"dagger","sub":null,"role":"atk","h":1,"cd":4,"k":1.25,"ef":{"c":0.2}},"dagger.5.a1":{"n":"ฝนมีดบิน","t":"aoe","g":5,"wt":"dagger","sub":null,"role":"atk","h":1,"cd":4,"k":1.05,"ef":{"p":0.2}},"dagger.5.sb":{"n":"กระหายเลือดเงียบ","t":"sbuff","g":5,"wt":"dagger","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"dagger.5.tb":{"n":"ซุ่มโจมตี","t":"buff","g":5,"wt":"dagger","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"dagger.6.a0":{"n":"พันแผลพิษ","t":"burst","g":6,"wt":"dagger","sub":null,"role":"atk","h":6,"cd":4,"k":1.2,"ef":{"p":0.3}},"dagger.6.a1":{"n":"ปาดเงามืด","t":"single","g":6,"wt":"dagger","sub":null,"role":"atk","h":1,"cd":4,"k":1.4,"ef":{"c":0.3}},"dagger.6.sb":{"n":"เงาพรางตัว","t":"sbuff","g":6,"wt":"dagger","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"dagger.6.tb":{"n":"กลุ่มนักฆ่า","t":"buff","g":6,"wt":"dagger","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"dagger.7.a0":{"n":"แทงหัวใจ","t":"exec","g":7,"wt":"dagger","sub":null,"role":"atk","h":1,"cd":5,"k":1.45,"ef":{}},"dagger.7.a1":{"n":"ร่างแยกสังหาร","t":"multi","g":7,"wt":"dagger","sub":null,"role":"atk","h":7,"cd":4,"k":1.25,"ef":{}},"dagger.7.sb":{"n":"สัญชาตญาณนักฆ่า","t":"sbuff","g":7,"wt":"dagger","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"dagger.7.tb":{"n":"ม่านเงา","t":"guard","g":7,"wt":"dagger","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"dagger.8.a0":{"n":"พิษร้ายแรง","t":"dot","g":8,"wt":"dagger","sub":null,"role":"atk","h":1,"cd":5,"k":1.35,"ef":{"p":0.8}},"dagger.8.a1":{"n":"เงาประหาร","t":"exec","g":8,"wt":"dagger","sub":null,"role":"atk","h":1,"cd":5,"k":1.55,"ef":{"c":0.3}},"dagger.8.sb":{"n":"ลอบเร้นไร้ร่องรอย","t":"sbuff","g":8,"wt":"dagger","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"dagger.8.tb":{"n":"คำสั่งสังหาร","t":"buff","g":8,"wt":"dagger","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"dagger.9.a0":{"n":"นักฆ่าอมตะ","t":"burst","g":9,"wt":"dagger","sub":null,"role":"atk","h":9,"cd":5,"k":1.5,"ef":{"c":0.25}},"dagger.9.a1":{"n":"มีดเงาอมตะ","t":"aoe","g":9,"wt":"dagger","sub":null,"role":"atk","h":1,"cd":5,"k":1.45,"ef":{"p":0.35}},"dagger.9.sb":{"n":"เงาอมตะ","t":"sbuff","g":9,"wt":"dagger","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"dagger.9.tb":{"n":"สมาคมนักฆ่าอมตะ","t":"buff","g":9,"wt":"dagger","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"b","ef":{}},"dagger.10.a0":{"n":"ปฐมสังหาร","t":"exec","g":10,"wt":"dagger","sub":null,"role":"atk","h":1,"cd":6,"k":1.9,"ef":{"c":0.35}},"dagger.10.a1":{"n":"พันเงาปฐมกาล","t":"multi","g":10,"wt":"dagger","sub":null,"role":"atk","h":12,"cd":6,"k":1.65,"ef":{"p":0.3}},"dagger.10.sb":{"n":"ปฐมเงา","t":"sbuff","g":10,"wt":"dagger","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"dagger.10.tb":{"n":"เงาปฐมกาลคลุมทัพ","t":"guard","g":10,"wt":"dagger","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"g","ef":{}},"hammer.0.a0":{"n":"ทุบลง","t":"single","g":0,"wt":"hammer","sub":null,"role":"atk","h":1,"cd":2,"k":1.05,"ef":{}},"hammer.0.a1":{"n":"กระแทกด้ามค้อน","t":"single","g":0,"wt":"hammer","sub":null,"role":"atk","h":1,"cd":2,"k":0.95,"ef":{"s":0.1}},"hammer.0.sb":{"n":"กายเหล็ก","t":"sbuff","g":0,"wt":"hammer","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"hammer.0.tb":{"n":"โล่หินคุ้มกัน","t":"guard","g":0,"wt":"hammer","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"hammer.1.a0":{"n":"ทุบแผ่นดิน","t":"aoe","g":1,"wt":"hammer","sub":null,"role":"atk","h":1,"cd":3,"k":0.9,"ef":{}},"hammer.1.a1":{"n":"ทุบเกราะ","t":"pierce","g":1,"wt":"hammer","sub":null,"role":"atk","h":1,"cd":3,"k":1.05,"ef":{"r":10}},"hammer.1.sb":{"n":"แรงช้างสาร","t":"sbuff","g":1,"wt":"hammer","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"hammer.1.tb":{"n":"ตอกเสาเข็ม","t":"guard","g":1,"wt":"hammer","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"hammer.2.a0":{"n":"เหวี่ยงค้อนหนัก","t":"single","g":2,"wt":"hammer","sub":null,"role":"atk","h":1,"cd":3,"k":1.2,"ef":{"s":0.2}},"hammer.2.a1":{"n":"คลื่นกระแทก","t":"aoe","g":2,"wt":"hammer","sub":null,"role":"atk","h":1,"cd":3,"k":0.95,"ef":{"w":15}},"hammer.2.sb":{"n":"ยืนหยัดไม่ล้ม","t":"sbuff","g":2,"wt":"hammer","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"hammer.2.tb":{"n":"เสียงค้อนปลุกใจ","t":"buff","g":2,"wt":"hammer","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"hammer.3.a0":{"n":"ทุบคู่","t":"burst","g":3,"wt":"hammer","sub":null,"role":"atk","h":2,"cd":3,"k":1.1,"ef":{}},"hammer.3.a1":{"n":"ทุบกะโหลก","t":"exec","g":3,"wt":"hammer","sub":null,"role":"atk","h":1,"cd":3,"k":1.1,"ef":{"s":0.15}},"hammer.3.sb":{"n":"กล้ามเนื้อพลุ่ง","t":"sbuff","g":3,"wt":"hammer","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"hammer.3.tb":{"n":"ป้อมหินมีชีวิต","t":"guard","g":3,"wt":"hammer","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"hammer.4.a0":{"n":"ค้อนบดเกราะ","t":"pierce","g":4,"wt":"hammer","sub":null,"role":"atk","h":1,"cd":4,"k":1.25,"ef":{"r":20}},"hammer.4.a1":{"n":"แผ่นดินไหว","t":"aoe","g":4,"wt":"hammer","sub":null,"role":"atk","h":1,"cd":4,"k":1.1,"ef":{"s":0.15}},"hammer.4.sb":{"n":"ใจหิน","t":"sbuff","g":4,"wt":"hammer","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"hammer.4.tb":{"n":"จังหวะค้อนศึก","t":"buff","g":4,"wt":"hammer","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"hammer.5.a0":{"n":"ค้อนพายุ","t":"multi","g":5,"wt":"hammer","sub":null,"role":"atk","h":3,"cd":4,"k":1.15,"ef":{}},"hammer.5.a1":{"n":"ทุบไม่ยั้ง","t":"burst","g":5,"wt":"hammer","sub":null,"role":"atk","h":4,"cd":4,"k":1.2,"ef":{}},"hammer.5.sb":{"n":"จังหวะทุบ","t":"sbuff","g":5,"wt":"hammer","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"hammer.5.tb":{"n":"กำแพงเหล็ก","t":"guard","g":5,"wt":"hammer","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"hammer.6.a0":{"n":"ค้อนทลายภูผา","t":"aoe","g":6,"wt":"hammer","sub":null,"role":"atk","h":1,"cd":5,"k":1.25,"ef":{"s":0.2}},"hammer.6.a1":{"n":"ทุบหัวยักษ์","t":"pierce","g":6,"wt":"hammer","sub":null,"role":"atk","h":1,"cd":4,"k":1.4,"ef":{"b":0.4,"s":0.15}},"hammer.6.sb":{"n":"เกราะเนื้อ","t":"sbuff","g":6,"wt":"hammer","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"hammer.6.tb":{"n":"เตาหลอมกลางสนาม","t":"buff","g":6,"wt":"hammer","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"hammer.7.a0":{"n":"ทุบกระดูกแหลก","t":"exec","g":7,"wt":"hammer","sub":null,"role":"atk","h":1,"cd":5,"k":1.4,"ef":{"s":0.2}},"hammer.7.a1":{"n":"คลื่นแผ่นดินถล่ม","t":"aoe","g":7,"wt":"hammer","sub":null,"role":"atk","h":1,"cd":5,"k":1.3,"ef":{"w":25}},"hammer.7.sb":{"n":"เลือดยักษ์","t":"sbuff","g":7,"wt":"hammer","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"hammer.7.tb":{"n":"ปราการภูผา","t":"guard","g":7,"wt":"hammer","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"hammer.8.a0":{"n":"ค้อนพิพากษา","t":"single","g":8,"wt":"hammer","sub":null,"role":"atk","h":1,"cd":5,"k":1.6,"ef":{"s":0.3}},"hammer.8.a1":{"n":"ทุบล้างแนวรบ","t":"aoe","g":8,"wt":"hammer","sub":null,"role":"atk","h":1,"cd":5,"k":1.4,"ef":{"r":20}},"hammer.8.sb":{"n":"แรงยักษ์","t":"sbuff","g":8,"wt":"hammer","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"hammer.8.tb":{"n":"กองทัพเหล็กกล้า","t":"buff","g":8,"wt":"hammer","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"hammer.9.a0":{"n":"ค้อนอมตะทลายเมือง","t":"aoe","g":9,"wt":"hammer","sub":null,"role":"atk","h":1,"cd":6,"k":1.55,"ef":{"s":0.25}},"hammer.9.a1":{"n":"ทุบดาวตก","t":"pierce","g":9,"wt":"hammer","sub":null,"role":"atk","h":1,"cd":5,"k":1.7,"ef":{"b":0.6}},"hammer.9.sb":{"n":"กายอมตะ","t":"sbuff","g":9,"wt":"hammer","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"hammer.9.tb":{"n":"ป้อมอมตะ","t":"guard","g":9,"wt":"hammer","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"g","ef":{}},"hammer.10.a0":{"n":"ค้อนปฐมกาลถล่มโลก","t":"aoe","g":10,"wt":"hammer","sub":null,"role":"atk","h":1,"cd":6,"k":1.75,"ef":{"s":0.3,"r":25}},"hammer.10.a1":{"n":"ทุบสิบครั้งไม่ยั้ง","t":"burst","g":10,"wt":"hammer","sub":null,"role":"atk","h":10,"cd":6,"k":1.7,"ef":{}},"hammer.10.sb":{"n":"ปฐมยักษ์","t":"sbuff","g":10,"wt":"hammer","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"hammer.10.tb":{"n":"ภูผาปฐมกาล","t":"guard","g":10,"wt":"hammer","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"g","ef":{}},"fist.0.a0":{"n":"หมัดตรง","t":"single","g":0,"wt":"fist","sub":null,"role":"atk","h":1,"cd":1,"k":1,"ef":{}},"fist.0.a1":{"n":"หมัดชุด","t":"multi","g":0,"wt":"fist","sub":null,"role":"atk","h":3,"cd":2,"k":0.9,"ef":{}},"fist.0.sb":{"n":"ตั้งการ์ด","t":"sbuff","g":0,"wt":"fist","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"fist.0.tb":{"n":"เสียงเชียร์ข้างเวที","t":"buff","g":0,"wt":"fist","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"fist.1.a0":{"n":"เตะก้านคอ","t":"single","g":1,"wt":"fist","sub":null,"role":"atk","h":1,"cd":2,"k":1.1,"ef":{"s":0.1}},"fist.1.a1":{"n":"หมัดคู่","t":"burst","g":1,"wt":"fist","sub":null,"role":"atk","h":2,"cd":2,"k":1,"ef":{}},"fist.1.sb":{"n":"ลมปราณ","t":"sbuff","g":1,"wt":"fist","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"fist.1.tb":{"n":"พันมือช่วยพยุง","t":"heal","g":1,"wt":"fist","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"h","ef":{}},"fist.2.a0":{"n":"อัปเปอร์คัต","t":"single","g":2,"wt":"fist","sub":null,"role":"atk","h":1,"cd":3,"k":1.15,"ef":{"s":0.2}},"fist.2.a1":{"n":"เตะกวาด","t":"aoe","g":2,"wt":"fist","sub":null,"role":"atk","h":1,"cd":3,"k":0.9,"ef":{"w":15}},"fist.2.sb":{"n":"ตาไว","t":"sbuff","g":2,"wt":"fist","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"fist.2.tb":{"n":"ลมปราณหมู่","t":"heal","g":2,"wt":"fist","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"h","ef":{}},"fist.3.a0":{"n":"หมัดห้าชุด","t":"burst","g":3,"wt":"fist","sub":null,"role":"atk","h":5,"cd":3,"k":1.05,"ef":{}},"fist.3.a1":{"n":"ศอกทะลวง","t":"pierce","g":3,"wt":"fist","sub":null,"role":"atk","h":1,"cd":3,"k":1.1,"ef":{"r":10}},"fist.3.sb":{"n":"กายแกร่ง","t":"sbuff","g":3,"wt":"fist","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"fist.3.tb":{"n":"วงล้อมนักสู้","t":"guard","g":3,"wt":"fist","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"fist.4.a0":{"n":"เข่าลอย","t":"single","g":4,"wt":"fist","sub":null,"role":"atk","h":1,"cd":3,"k":1.25,"ef":{"s":0.2}},"fist.4.a1":{"n":"พายุหมัด","t":"multi","g":4,"wt":"fist","sub":null,"role":"atk","h":6,"cd":3,"k":1.1,"ef":{}},"fist.4.sb":{"n":"เลือดนักสู้ข้างเวที","t":"sbuff","g":4,"wt":"fist","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"fist.4.tb":{"n":"สปิริตนักมวย","t":"buff","g":4,"wt":"fist","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"fist.5.a0":{"n":"หมัดจุดตาย","t":"exec","g":5,"wt":"fist","sub":null,"role":"atk","h":1,"cd":4,"k":1.2,"ef":{"c":0.2}},"fist.5.a1":{"n":"เตะหมุนรอบตัว","t":"aoe","g":5,"wt":"fist","sub":null,"role":"atk","h":1,"cd":4,"k":1.05,"ef":{}},"fist.5.sb":{"n":"จังหวะเท้า","t":"sbuff","g":5,"wt":"fist","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"fist.5.tb":{"n":"เลือดนักสู้ทั้งทีม","t":"buff","g":5,"wt":"fist","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"fist.6.a0":{"n":"ร้อยหมัด","t":"burst","g":6,"wt":"fist","sub":null,"role":"atk","h":10,"cd":4,"k":1.2,"ef":{}},"fist.6.a1":{"n":"ฝ่ามือทะลวงเกราะ","t":"pierce","g":6,"wt":"fist","sub":null,"role":"atk","h":1,"cd":4,"k":1.35,"ef":{"r":20}},"fist.6.sb":{"n":"ฮึดสู้","t":"sbuff","g":6,"wt":"fist","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"fist.6.tb":{"n":"ยาหม่องนักมวย","t":"heal","g":6,"wt":"fist","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"h","ef":{}},"fist.7.a0":{"n":"หมัดสะท้านพื้น","t":"aoe","g":7,"wt":"fist","sub":null,"role":"atk","h":1,"cd":5,"k":1.25,"ef":{"s":0.2}},"fist.7.a1":{"n":"ศอกกลับหลัง","t":"exec","g":7,"wt":"fist","sub":null,"role":"atk","h":1,"cd":4,"k":1.4,"ef":{"c":0.25}},"fist.7.sb":{"n":"สมาธินักมวย","t":"sbuff","g":7,"wt":"fist","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"fist.7.tb":{"n":"ฮึดสู้พร้อมกัน","t":"buff","g":7,"wt":"fist","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"fist.8.a0":{"n":"หมัดพันครั้ง","t":"multi","g":8,"wt":"fist","sub":null,"role":"atk","h":12,"cd":5,"k":1.35,"ef":{}},"fist.8.a1":{"n":"ฝ่ามือทลายภูเขา","t":"single","g":8,"wt":"fist","sub":null,"role":"atk","h":1,"cd":5,"k":1.6,"ef":{"s":0.3}},"fist.8.sb":{"n":"กำปั้นเหล็ก","t":"sbuff","g":8,"wt":"fist","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"fist.8.tb":{"n":"ค่ายมวยเหล็ก","t":"guard","g":8,"wt":"fist","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"fist.9.a0":{"n":"หมัดอมตะ","t":"burst","g":9,"wt":"fist","sub":null,"role":"atk","h":14,"cd":5,"k":1.55,"ef":{"l":0.1}},"fist.9.a1":{"n":"เตะพายุอมตะ","t":"aoe","g":9,"wt":"fist","sub":null,"role":"atk","h":1,"cd":5,"k":1.5,"ef":{"w":30}},"fist.9.sb":{"n":"ใจอมตะ","t":"sbuff","g":9,"wt":"fist","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"fist.9.tb":{"n":"เข็มขัดแชมป์อมตะ","t":"buff","g":9,"wt":"fist","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"b","ef":{}},"fist.10.a0":{"n":"หมัดปฐมกาล","t":"single","g":10,"wt":"fist","sub":null,"role":"atk","h":1,"cd":6,"k":1.9,"ef":{"s":0.35,"b":0.6}},"fist.10.a1":{"n":"ร้อยหมัดปฐมกาล","t":"burst","g":10,"wt":"fist","sub":null,"role":"atk","h":16,"cd":6,"k":1.75,"ef":{}},"fist.10.sb":{"n":"ปฐมกำปั้น","t":"sbuff","g":10,"wt":"fist","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"fist.10.tb":{"n":"ปฐมสังเวียน","t":"buff","g":10,"wt":"fist","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"b","ef":{}},"scythe.0.a0":{"n":"เกี่ยวคอ","t":"single","g":0,"wt":"scythe","sub":null,"role":"atk","h":1,"cd":2,"k":1,"ef":{}},"scythe.0.a1":{"n":"กวาดเคียว","t":"aoe","g":0,"wt":"scythe","sub":null,"role":"atk","h":1,"cd":3,"k":0.85,"ef":{}},"scythe.0.sb":{"n":"กลิ่นความตาย","t":"sbuff","g":0,"wt":"scythe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"scythe.0.tb":{"n":"ม่านหมอกศพ","t":"guard","g":0,"wt":"scythe","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"scythe.1.a0":{"n":"เคียวเกี่ยวเลือด","t":"dot","g":1,"wt":"scythe","sub":null,"role":"atk","h":1,"cd":3,"k":1,"ef":{"p":0.4}},"scythe.1.a1":{"n":"ฟันเคียวคู่","t":"burst","g":1,"wt":"scythe","sub":null,"role":"atk","h":2,"cd":2,"k":1,"ef":{}},"scythe.1.sb":{"n":"ดูดวิญญาณ","t":"sbuff","g":1,"wt":"scythe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"scythe.1.tb":{"n":"สัญญาโลหิต","t":"buff","g":1,"wt":"scythe","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"scythe.2.a0":{"n":"เก็บเกี่ยวชีวิต","t":"single","g":2,"wt":"scythe","sub":null,"role":"atk","h":1,"cd":3,"k":1.1,"ef":{"l":0.1}},"scythe.2.a1":{"n":"วงเคียวรอบตัว","t":"aoe","g":2,"wt":"scythe","sub":null,"role":"atk","h":1,"cd":3,"k":0.95,"ef":{}},"scythe.2.sb":{"n":"ผ้าคลุมเงา","t":"sbuff","g":2,"wt":"scythe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"scythe.2.tb":{"n":"วิญญาณคุ้มภัย","t":"guard","g":2,"wt":"scythe","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"scythe.3.a0":{"n":"เคียวตัดวิญญาณ","t":"exec","g":3,"wt":"scythe","sub":null,"role":"atk","h":1,"cd":3,"k":1.1,"ef":{}},"scythe.3.a1":{"n":"กรีดสามรอย","t":"multi","g":3,"wt":"scythe","sub":null,"role":"atk","h":3,"cd":3,"k":1,"ef":{"p":0.2}},"scythe.3.sb":{"n":"ใจยมทูต","t":"sbuff","g":3,"wt":"scythe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"scythe.3.tb":{"n":"ระฆังมรณะ","t":"buff","g":3,"wt":"scythe","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"scythe.4.a0":{"n":"เคียวพายุ","t":"aoe","g":4,"wt":"scythe","sub":null,"role":"atk","h":1,"cd":4,"k":1.1,"ef":{"w":20}},"scythe.4.a1":{"n":"ดูดชีพ","t":"single","g":4,"wt":"scythe","sub":null,"role":"atk","h":1,"cd":4,"k":1.25,"ef":{"l":0.15}},"scythe.4.sb":{"n":"เก็บเกี่ยว","t":"sbuff","g":4,"wt":"scythe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"scythe.4.tb":{"n":"แบ่งปันชีวิต","t":"heal","g":4,"wt":"scythe","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"h","ef":{}},"scythe.5.a0":{"n":"เกี่ยววิญญาณ","t":"exec","g":5,"wt":"scythe","sub":null,"role":"atk","h":1,"cd":4,"k":1.25,"ef":{"l":0.1}},"scythe.5.a1":{"n":"เคียวเลือดหยด","t":"dot","g":5,"wt":"scythe","sub":null,"role":"atk","h":1,"cd":4,"k":1.15,"ef":{"p":0.55}},"scythe.5.sb":{"n":"เงามรณะ","t":"sbuff","g":5,"wt":"scythe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"scythe.5.tb":{"n":"กองทัพผี","t":"buff","g":5,"wt":"scythe","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"scythe.6.a0":{"n":"จันทร์ดับ","t":"aoe","g":6,"wt":"scythe","sub":null,"role":"atk","h":1,"cd":5,"k":1.25,"ef":{}},"scythe.6.a1":{"n":"เคียวทะลวง","t":"pierce","g":6,"wt":"scythe","sub":null,"role":"atk","h":1,"cd":4,"k":1.35,"ef":{"r":15}},"scythe.6.sb":{"n":"สัญญากับความตาย","t":"sbuff","g":6,"wt":"scythe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"scythe.6.tb":{"n":"ม่านวิญญาณ","t":"guard","g":6,"wt":"scythe","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"scythe.7.a0":{"n":"พิธีเก็บวิญญาณ","t":"exec","g":7,"wt":"scythe","sub":null,"role":"atk","h":1,"cd":5,"k":1.45,"ef":{"l":0.15}},"scythe.7.a1":{"n":"พายุเคียวโลหิต","t":"aoe","g":7,"wt":"scythe","sub":null,"role":"atk","h":1,"cd":5,"k":1.3,"ef":{"p":0.35}},"scythe.7.sb":{"n":"เคียวกระหาย","t":"sbuff","g":7,"wt":"scythe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"scythe.7.tb":{"n":"พิธีเลือด","t":"heal","g":7,"wt":"scythe","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"h","ef":{}},"scythe.8.a0":{"n":"เคียวคุซาริ","t":"multi","g":8,"wt":"scythe","sub":null,"role":"atk","h":6,"cd":5,"k":1.35,"ef":{"w":25}},"scythe.8.a1":{"n":"คำตัดสินยมทูต","t":"exec","g":8,"wt":"scythe","sub":null,"role":"atk","h":1,"cd":5,"k":1.55,"ef":{"c":0.25}},"scythe.8.sb":{"n":"ยมทูตตื่น","t":"sbuff","g":8,"wt":"scythe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"scythe.8.tb":{"n":"ยมทูตนำทาง","t":"buff","g":8,"wt":"scythe","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"scythe.9.a0":{"n":"เคียวอมตะ","t":"aoe","g":9,"wt":"scythe","sub":null,"role":"atk","h":1,"cd":5,"k":1.55,"ef":{"l":0.12}},"scythe.9.a1":{"n":"ตัดเส้นชีวิต","t":"exec","g":9,"wt":"scythe","sub":null,"role":"atk","h":1,"cd":6,"k":1.7,"ef":{"b":0.5}},"scythe.9.sb":{"n":"ยมทูตอมตะ","t":"sbuff","g":9,"wt":"scythe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"scythe.9.tb":{"n":"คำสาปอมตะ","t":"buff","g":9,"wt":"scythe","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"b","ef":{}},"scythe.10.a0":{"n":"เคียวปฐมกาลเกี่ยวโลก","t":"aoe","g":10,"wt":"scythe","sub":null,"role":"atk","h":1,"cd":6,"k":1.75,"ef":{"l":0.15,"p":0.4}},"scythe.10.a1":{"n":"วงล้อมรณะ","t":"burst","g":10,"wt":"scythe","sub":null,"role":"atk","h":8,"cd":6,"k":1.75,"ef":{"l":0.12}},"scythe.10.sb":{"n":"ปฐมมรณะ","t":"sbuff","g":10,"wt":"scythe","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"scythe.10.tb":{"n":"ปฐมยมโลก","t":"buff","g":10,"wt":"scythe","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"b","ef":{}},"whip.0.a0":{"n":"ฟาดแส้","t":"single","g":0,"wt":"whip","sub":null,"role":"atk","h":1,"cd":1,"k":1,"ef":{}},"whip.0.a1":{"n":"ฟาดคู่","t":"burst","g":0,"wt":"whip","sub":null,"role":"atk","h":2,"cd":2,"k":0.9,"ef":{}},"whip.0.sb":{"n":"จังหวะแส้","t":"sbuff","g":0,"wt":"whip","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"whip.0.tb":{"n":"เสียงแส้ปลุกใจ","t":"buff","g":0,"wt":"whip","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"whip.1.a0":{"n":"แส้รัดข้อเท้า","t":"single","g":1,"wt":"whip","sub":null,"role":"atk","h":1,"cd":2,"k":1,"ef":{"w":25}},"whip.1.a1":{"n":"ฟาดกวาด","t":"aoe","g":1,"wt":"whip","sub":null,"role":"atk","h":1,"cd":3,"k":0.85,"ef":{}},"whip.1.sb":{"n":"ข้อมือไว","t":"sbuff","g":1,"wt":"whip","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"whip.1.tb":{"n":"ไล่ต้อนเหยื่อ","t":"buff","g":1,"wt":"whip","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"whip.2.a0":{"n":"แส้หนาม","t":"dot","g":2,"wt":"whip","sub":null,"role":"atk","h":1,"cd":3,"k":1,"ef":{"p":0.35}},"whip.2.a1":{"n":"ฟาดสามจังหวะ","t":"burst","g":2,"wt":"whip","sub":null,"role":"atk","h":3,"cd":2,"k":1,"ef":{}},"whip.2.sb":{"n":"ระยะปลอดภัย","t":"sbuff","g":2,"wt":"whip","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"whip.2.tb":{"n":"วงแส้กันศัตรู","t":"guard","g":2,"wt":"whip","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"whip.3.a0":{"n":"แส้รัดคอ","t":"single","g":3,"wt":"whip","sub":null,"role":"atk","h":1,"cd":3,"k":1.1,"ef":{"s":0.2}},"whip.3.a1":{"n":"ระบำแส้","t":"multi","g":3,"wt":"whip","sub":null,"role":"atk","h":4,"cd":3,"k":1,"ef":{}},"whip.3.sb":{"n":"ฟาดกระหายเลือด","t":"sbuff","g":3,"wt":"whip","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"whip.3.tb":{"n":"ฝูงล่า","t":"buff","g":3,"wt":"whip","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"whip.4.a0":{"n":"แส้เกี่ยวกระชาก","t":"pierce","g":4,"wt":"whip","sub":null,"role":"atk","h":1,"cd":3,"k":1.15,"ef":{"r":10}},"whip.4.a1":{"n":"ฟาดเสียงแตก","t":"aoe","g":4,"wt":"whip","sub":null,"role":"atk","h":1,"cd":4,"k":1,"ef":{"s":0.1}},"whip.4.sb":{"n":"ตานักล่า","t":"sbuff","g":4,"wt":"whip","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"whip.4.tb":{"n":"เสียงแส้ข่มขวัญ","t":"guard","g":4,"wt":"whip","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"whip.5.a0":{"n":"แส้ฉีกเนื้อ","t":"dot","g":5,"wt":"whip","sub":null,"role":"atk","h":1,"cd":4,"k":1.15,"ef":{"p":0.55}},"whip.5.a1":{"n":"พายุแส้","t":"multi","g":5,"wt":"whip","sub":null,"role":"atk","h":6,"cd":4,"k":1.1,"ef":{}},"whip.5.sb":{"n":"ระบำนักล่า","t":"sbuff","g":5,"wt":"whip","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"whip.5.tb":{"n":"ล่าเป็นฝูง","t":"buff","g":5,"wt":"whip","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"whip.6.a0":{"n":"แส้มัดเหยื่อ","t":"single","g":6,"wt":"whip","sub":null,"role":"atk","h":1,"cd":4,"k":1.3,"ef":{"s":0.3}},"whip.6.a1":{"n":"ฟาดวงกว้าง","t":"aoe","g":6,"wt":"whip","sub":null,"role":"atk","h":1,"cd":4,"k":1.15,"ef":{"w":30}},"whip.6.sb":{"n":"ถอยตั้งหลัก","t":"sbuff","g":6,"wt":"whip","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"whip.6.tb":{"n":"กับดักนักล่า","t":"guard","g":6,"wt":"whip","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"whip.7.a0":{"n":"แส้เหล็กหนาม","t":"burst","g":7,"wt":"whip","sub":null,"role":"atk","h":5,"cd":4,"k":1.3,"ef":{"p":0.3}},"whip.7.a1":{"n":"รัดจนขาด","t":"exec","g":7,"wt":"whip","sub":null,"role":"atk","h":1,"cd":5,"k":1.45,"ef":{}},"whip.7.sb":{"n":"สัญชาตญาณสัตว์","t":"sbuff","g":7,"wt":"whip","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"whip.7.tb":{"n":"ฝีเท้านักล่า","t":"buff","g":7,"wt":"whip","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"whip.8.a0":{"n":"แส้นาคา","t":"multi","g":8,"wt":"whip","sub":null,"role":"atk","h":8,"cd":5,"k":1.35,"ef":{"w":25}},"whip.8.a1":{"n":"ฟาดทลายเกราะ","t":"pierce","g":8,"wt":"whip","sub":null,"role":"atk","h":1,"cd":5,"k":1.5,"ef":{"r":25}},"whip.8.sb":{"n":"จังหวะมรณะ","t":"sbuff","g":8,"wt":"whip","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"whip.8.tb":{"n":"ราชานักล่า","t":"buff","g":8,"wt":"whip","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"whip.9.a0":{"n":"แส้อมตะ","t":"aoe","g":9,"wt":"whip","sub":null,"role":"atk","h":1,"cd":5,"k":1.5,"ef":{"s":0.2}},"whip.9.a1":{"n":"พันแส้ไม่หยุด","t":"burst","g":9,"wt":"whip","sub":null,"role":"atk","h":9,"cd":5,"k":1.55,"ef":{}},"whip.9.sb":{"n":"นักล่าแส้อมตะ","t":"sbuff","g":9,"wt":"whip","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"whip.9.tb":{"n":"ฝูงอมตะ","t":"buff","g":9,"wt":"whip","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"b","ef":{}},"whip.10.a0":{"n":"แส้ปฐมกาล","t":"multi","g":10,"wt":"whip","sub":null,"role":"atk","h":12,"cd":6,"k":1.7,"ef":{"p":0.4}},"whip.10.a1":{"n":"รัดดวงวิญญาณ","t":"exec","g":10,"wt":"whip","sub":null,"role":"atk","h":1,"cd":6,"k":1.85,"ef":{"s":0.35}},"whip.10.sb":{"n":"ปฐมนักล่า","t":"sbuff","g":10,"wt":"whip","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"whip.10.tb":{"n":"ปฐมฝูงล่า","t":"buff","g":10,"wt":"whip","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"b","ef":{}},"tome.0.a0":{"n":"อักขระไฟ","t":"single","g":0,"wt":"tome","sub":null,"role":"atk","h":1,"cd":2,"k":1,"ef":{}},"tome.0.a1":{"n":"หน้ากระดาษคม","t":"multi","g":0,"wt":"tome","sub":null,"role":"atk","h":2,"cd":2,"k":0.9,"ef":{}},"tome.0.sb":{"n":"อ่านเร็ว","t":"sbuff","g":0,"wt":"tome","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"tome.0.tb":{"n":"บทสวดรักษา","t":"heal","g":0,"wt":"tome","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"h","ef":{}},"tome.1.a0":{"n":"คำสาปอ่อนแรง","t":"dot","g":1,"wt":"tome","sub":null,"role":"atk","h":1,"cd":3,"k":0.95,"ef":{"p":0.3,"r":10}},"tome.1.a1":{"n":"อักขระน้ำแข็ง","t":"aoe","g":1,"wt":"tome","sub":null,"role":"atk","h":1,"cd":3,"k":0.85,"ef":{"w":20}},"tome.1.sb":{"n":"จดจำทุกบท","t":"sbuff","g":1,"wt":"tome","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"tome.1.tb":{"n":"ผนึกคุ้มกัน","t":"guard","g":1,"wt":"tome","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"tome.2.a0":{"n":"สายฟ้าตัวอักษร","t":"multi","g":2,"wt":"tome","sub":null,"role":"atk","h":3,"cd":3,"k":1,"ef":{}},"tome.2.a1":{"n":"ผนึกเงา","t":"single","g":2,"wt":"tome","sub":null,"role":"atk","h":1,"cd":3,"k":1.05,"ef":{"s":0.15}},"tome.2.sb":{"n":"ผนึกป้องกันตน","t":"sbuff","g":2,"wt":"tome","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"tome.2.tb":{"n":"บทเพลงปลุกใจ","t":"buff","g":2,"wt":"tome","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"tome.3.a0":{"n":"คัมภีร์ระเบิด","t":"aoe","g":3,"wt":"tome","sub":null,"role":"atk","h":1,"cd":3,"k":1,"ef":{}},"tome.3.a1":{"n":"อ่านคำสาป","t":"dot","g":3,"wt":"tome","sub":null,"role":"atk","h":1,"cd":3,"k":1.05,"ef":{"p":0.5}},"tome.3.sb":{"n":"ความรู้ต้องห้าม","t":"sbuff","g":3,"wt":"tome","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"tome.3.tb":{"n":"หน้ารักษาแผล","t":"heal","g":3,"wt":"tome","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"h","ef":{}},"tome.4.a0":{"n":"ลูกโซ่อักขระ","t":"multi","g":4,"wt":"tome","sub":null,"role":"atk","h":4,"cd":3,"k":1.05,"ef":{"s":0.1}},"tome.4.a1":{"n":"หอกตัวอักษร","t":"pierce","g":4,"wt":"tome","sub":null,"role":"atk","h":1,"cd":3,"k":1.2,"ef":{"r":15}},"tome.4.sb":{"n":"ตาอักขระ","t":"sbuff","g":4,"wt":"tome","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"tome.4.tb":{"n":"ผนึกเกราะหมู่","t":"guard","g":4,"wt":"tome","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"tome.5.a0":{"n":"บทลงโทษ","t":"exec","g":5,"wt":"tome","sub":null,"role":"atk","h":1,"cd":4,"k":1.2,"ef":{}},"tome.5.a1":{"n":"พายุหน้ากระดาษ","t":"aoe","g":5,"wt":"tome","sub":null,"role":"atk","h":1,"cd":4,"k":1.1,"ef":{}},"tome.5.sb":{"n":"ดูดอักษรชีวิต","t":"sbuff","g":5,"wt":"tome","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"tome.5.tb":{"n":"บทสรรเสริญ","t":"buff","g":5,"wt":"tome","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"tome.6.a0":{"n":"ผนึกต้องห้าม","t":"single","g":6,"wt":"tome","sub":null,"role":"atk","h":1,"cd":4,"k":1.35,"ef":{"s":0.3}},"tome.6.a1":{"n":"คำสาปเน่าเปื่อย","t":"dot","g":6,"wt":"tome","sub":null,"role":"atk","h":1,"cd":4,"k":1.25,"ef":{"p":0.7}},"tome.6.sb":{"n":"เกราะกระดาษ","t":"sbuff","g":6,"wt":"tome","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"tome.6.tb":{"n":"คัมภีร์ฟื้นชีพ","t":"heal","g":6,"wt":"tome","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"h","ef":{}},"tome.7.a0":{"n":"บทสวดสายฟ้า","t":"multi","g":7,"wt":"tome","sub":null,"role":"atk","h":7,"cd":5,"k":1.25,"ef":{}},"tome.7.a1":{"n":"วงอักขระล้างผลาญ","t":"aoe","g":7,"wt":"tome","sub":null,"role":"atk","h":1,"cd":5,"k":1.3,"ef":{"r":15}},"tome.7.sb":{"n":"จิตนักปราชญ์","t":"sbuff","g":7,"wt":"tome","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"tome.7.tb":{"n":"วงผนึกใหญ่","t":"guard","g":7,"wt":"tome","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"tome.8.a0":{"n":"คัมภีร์มรณะ","t":"exec","g":8,"wt":"tome","sub":null,"role":"atk","h":1,"cd":5,"k":1.5,"ef":{"p":0.3}},"tome.8.a1":{"n":"ลำแสงตัวอักษร","t":"pierce","g":8,"wt":"tome","sub":null,"role":"atk","h":1,"cd":5,"k":1.55,"ef":{"b":0.5}},"tome.8.sb":{"n":"บทลับเฉพาะตน","t":"sbuff","g":8,"wt":"tome","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"tome.8.tb":{"n":"บทนำทัพ","t":"buff","g":8,"wt":"tome","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"tome.9.a0":{"n":"ตำราอมตะ","t":"aoe","g":9,"wt":"tome","sub":null,"role":"atk","h":1,"cd":6,"k":1.5,"ef":{"s":0.2}},"tome.9.a1":{"n":"บทสาปอมตะ","t":"dot","g":9,"wt":"tome","sub":null,"role":"atk","h":1,"cd":5,"k":1.55,"ef":{"p":0.8}},"tome.9.sb":{"n":"ปราชญ์อมตะ","t":"sbuff","g":9,"wt":"tome","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"tome.9.tb":{"n":"คัมภีร์อมตะ","t":"heal","g":9,"wt":"tome","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"h","ef":{}},"tome.10.a0":{"n":"คัมภีร์ปฐมกาล","t":"aoe","g":10,"wt":"tome","sub":null,"role":"atk","h":1,"cd":6,"k":1.75,"ef":{"r":25}},"tome.10.a1":{"n":"ผนึกปฐมกาล","t":"single","g":10,"wt":"tome","sub":null,"role":"atk","h":1,"cd":6,"k":1.9,"ef":{"s":0.4}},"tome.10.sb":{"n":"ปฐมปราชญ์","t":"sbuff","g":10,"wt":"tome","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"tome.10.tb":{"n":"ปฐมบทแห่งชีวิต","t":"heal","g":10,"wt":"tome","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"h","ef":{}},"shield.0.a0":{"n":"กระแทกโล่","t":"single","g":0,"wt":"shield","sub":null,"role":"atk","h":1,"cd":2,"k":0.95,"ef":{"s":0.1}},"shield.0.a1":{"n":"ดันโล่","t":"single","g":0,"wt":"shield","sub":null,"role":"atk","h":1,"cd":1,"k":0.9,"ef":{}},"shield.0.sb":{"n":"ตั้งโล่","t":"sbuff","g":0,"wt":"shield","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"shield.0.tb":{"n":"กำแพงโล่","t":"guard","g":0,"wt":"shield","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"shield.1.a0":{"n":"ทุบขอบโล่","t":"single","g":1,"wt":"shield","sub":null,"role":"atk","h":1,"cd":2,"k":1.05,"ef":{"s":0.15}},"shield.1.a1":{"n":"คลื่นโล่","t":"aoe","g":1,"wt":"shield","sub":null,"role":"atk","h":1,"cd":3,"k":0.8,"ef":{}},"shield.1.sb":{"n":"กายใต้โล่","t":"sbuff","g":1,"wt":"shield","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"shield.1.tb":{"n":"คุ้มกันพวกพ้อง","t":"guard","g":1,"wt":"shield","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"shield.2.a0":{"n":"พุ่งชนโล่","t":"pierce","g":2,"wt":"shield","sub":null,"role":"atk","h":1,"cd":3,"k":1.05,"ef":{"s":0.2}},"shield.2.a1":{"n":"ปัดสวน","t":"multi","g":2,"wt":"shield","sub":null,"role":"atk","h":2,"cd":2,"k":0.95,"ef":{}},"shield.2.sb":{"n":"ยั่วยุ","t":"sbuff","g":2,"wt":"shield","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"shield.2.tb":{"n":"คำปฏิญาณอัศวิน","t":"buff","g":2,"wt":"shield","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"shield.3.a0":{"n":"โล่หนาม","t":"dot","g":3,"wt":"shield","sub":null,"role":"atk","h":1,"cd":3,"k":1,"ef":{"p":0.3}},"shield.3.a1":{"n":"กระแทกคู่","t":"burst","g":3,"wt":"shield","sub":null,"role":"atk","h":2,"cd":3,"k":1.05,"ef":{"s":0.1}},"shield.3.sb":{"n":"ใจอัศวิน","t":"sbuff","g":3,"wt":"shield","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"shield.3.tb":{"n":"ป้อมโล่","t":"guard","g":3,"wt":"shield","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"shield.4.a0":{"n":"กำแพงพุ่งชน","t":"aoe","g":4,"wt":"shield","sub":null,"role":"atk","h":1,"cd":4,"k":1,"ef":{"s":0.15}},"shield.4.a1":{"n":"ทุบเกราะด้วยโล่","t":"pierce","g":4,"wt":"shield","sub":null,"role":"atk","h":1,"cd":3,"k":1.15,"ef":{"r":20}},"shield.4.sb":{"n":"สายตาอัศวิน","t":"sbuff","g":4,"wt":"shield","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"shield.4.tb":{"n":"พรอัศวิน","t":"heal","g":4,"wt":"shield","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"h","ef":{}},"shield.5.a0":{"n":"โล่บดขยี้","t":"exec","g":5,"wt":"shield","sub":null,"role":"atk","h":1,"cd":4,"k":1.15,"ef":{"s":0.2}},"shield.5.a1":{"n":"คลื่นกระแทกโล่","t":"aoe","g":5,"wt":"shield","sub":null,"role":"atk","h":1,"cd":4,"k":1.05,"ef":{"w":25}},"shield.5.sb":{"n":"โล่ดูดซับ","t":"sbuff","g":5,"wt":"shield","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"l","ef":{}},"shield.5.tb":{"n":"แนวโล่เหล็ก","t":"guard","g":5,"wt":"shield","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"shield.6.a0":{"n":"พายุโล่","t":"multi","g":6,"wt":"shield","sub":null,"role":"atk","h":4,"cd":4,"k":1.15,"ef":{"s":0.15}},"shield.6.a1":{"n":"โล่ทลายแนว","t":"pierce","g":6,"wt":"shield","sub":null,"role":"atk","h":1,"cd":4,"k":1.3,"ef":{"b":0.4}},"shield.6.sb":{"n":"ป้อมเคลื่อนที่","t":"sbuff","g":6,"wt":"shield","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"shield.6.tb":{"n":"ธงอัศวิน","t":"buff","g":6,"wt":"shield","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"shield.7.a0":{"n":"อัศวินพุ่งชน","t":"aoe","g":7,"wt":"shield","sub":null,"role":"atk","h":1,"cd":5,"k":1.2,"ef":{"s":0.25}},"shield.7.a1":{"n":"ทุบขอบคม","t":"exec","g":7,"wt":"shield","sub":null,"role":"atk","h":1,"cd":5,"k":1.35,"ef":{}},"shield.7.sb":{"n":"เกียรติอัศวิน","t":"sbuff","g":7,"wt":"shield","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"shield.7.tb":{"n":"ป้อมปราการเคลื่อนที่","t":"guard","g":7,"wt":"shield","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"shield.8.a0":{"n":"ป้อมพุ่งชน","t":"aoe","g":8,"wt":"shield","sub":null,"role":"atk","h":1,"cd":5,"k":1.35,"ef":{"s":0.3}},"shield.8.a1":{"n":"โล่สวนกลับ","t":"burst","g":8,"wt":"shield","sub":null,"role":"atk","h":5,"cd":5,"k":1.35,"ef":{}},"shield.8.sb":{"n":"ไม่ถอยแม้ก้าว","t":"sbuff","g":8,"wt":"shield","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"shield.8.tb":{"n":"กองอัศวินศักดิ์สิทธิ์","t":"heal","g":8,"wt":"shield","sub":null,"role":"team","h":1,"cd":5,"k":0,"kind":"h","ef":{}},"shield.9.a0":{"n":"โล่อมตะกระแทก","t":"aoe","g":9,"wt":"shield","sub":null,"role":"atk","h":1,"cd":5,"k":1.45,"ef":{"s":0.3}},"shield.9.a1":{"n":"ทุบเกราะอมตะ","t":"pierce","g":9,"wt":"shield","sub":null,"role":"atk","h":1,"cd":5,"k":1.6,"ef":{"r":25}},"shield.9.sb":{"n":"อัศวินอมตะ","t":"sbuff","g":9,"wt":"shield","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"shield.9.tb":{"n":"ปราการอมตะ","t":"guard","g":9,"wt":"shield","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"g","ef":{}},"shield.10.a0":{"n":"โล่ปฐมกาล","t":"aoe","g":10,"wt":"shield","sub":null,"role":"atk","h":1,"cd":6,"k":1.6,"ef":{"s":0.4}},"shield.10.a1":{"n":"กำแพงถล่ม","t":"single","g":10,"wt":"shield","sub":null,"role":"atk","h":1,"cd":6,"k":1.85,"ef":{"s":0.4,"b":0.5}},"shield.10.sb":{"n":"ปฐมอัศวิน","t":"sbuff","g":10,"wt":"shield","sub":null,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"shield.10.tb":{"n":"ปฐมปราการ","t":"guard","g":10,"wt":"shield","sub":null,"role":"team","h":1,"cd":4,"k":0,"kind":"g","ef":{}},"gun0.0.a0":{"n":"ดับเบิ้ลแทป","t":"burst","g":0,"wt":"gun","sub":0,"role":"atk","h":2,"cd":1,"k":0.9,"ef":{}},"gun0.0.a1":{"n":"ยิงชักไว","t":"single","g":0,"wt":"gun","sub":0,"role":"atk","h":1,"cd":2,"k":1,"ef":{"c":0.1}},"gun0.0.sb":{"n":"จับปืนนิ่ง","t":"sbuff","g":0,"wt":"gun","sub":0,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"gun0.0.tb":{"n":"ยิงคุ้มกัน","t":"buff","g":0,"wt":"gun","sub":0,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"gun0.1.a0":{"n":"ยิงสามนัดซ้อน","t":"burst","g":1,"wt":"gun","sub":0,"role":"atk","h":3,"cd":2,"k":0.95,"ef":{}},"gun0.1.a1":{"n":"ยิงขา","t":"single","g":1,"wt":"gun","sub":0,"role":"atk","h":1,"cd":2,"k":1,"ef":{"w":25}},"gun0.1.sb":{"n":"ขึ้นนกรอ","t":"sbuff","g":1,"wt":"gun","sub":0,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"gun0.1.tb":{"n":"สัญญาณมือปืน","t":"buff","g":1,"wt":"gun","sub":0,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"gun0.2.a0":{"n":"ยิงเลือกเป้า","t":"multi","g":2,"wt":"gun","sub":0,"role":"atk","h":3,"cd":2,"k":0.95,"ef":{}},"gun0.2.a1":{"n":"ยิงกลางหน้าผาก","t":"single","g":2,"wt":"gun","sub":0,"role":"atk","h":1,"cd":3,"k":1.15,"ef":{"c":0.2}},"gun0.2.sb":{"n":"ยิงจากที่กำบัง","t":"sbuff","g":2,"wt":"gun","sub":0,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"gun0.2.tb":{"n":"ยิงกดหัว","t":"guard","g":2,"wt":"gun","sub":0,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"gun0.3.a0":{"n":"กระสุนแฉก","t":"dot","g":3,"wt":"gun","sub":0,"role":"atk","h":1,"cd":3,"k":1,"ef":{"p":0.4}},"gun0.3.a1":{"n":"ปืนสองมือ","t":"multi","g":3,"wt":"gun","sub":0,"role":"atk","h":4,"cd":3,"k":1,"ef":{}},"gun0.3.sb":{"n":"สายตามือปืน","t":"sbuff","g":3,"wt":"gun","sub":0,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"gun0.3.tb":{"n":"แจกกระสุน","t":"buff","g":3,"wt":"gun","sub":0,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"gun0.4.a0":{"n":"พัดนกสับ","t":"burst","g":4,"wt":"gun","sub":0,"role":"atk","h":6,"cd":3,"k":1.05,"ef":{}},"gun0.4.a1":{"n":"กระสุนกระดอน","t":"multi","g":4,"wt":"gun","sub":0,"role":"atk","h":3,"cd":3,"k":1.1,"ef":{}},"gun0.4.sb":{"n":"เลือดเย็น","t":"sbuff","g":4,"wt":"gun","sub":0,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"gun0.4.tb":{"n":"ยิงสลับกำบัง","t":"guard","g":4,"wt":"gun","sub":0,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"gun0.5.a0":{"n":"ยิงจ่อหัว","t":"exec","g":5,"wt":"gun","sub":0,"role":"atk","h":1,"cd":4,"k":1.25,"ef":{"c":0.2}},"gun0.5.a1":{"n":"กระสุนเจาะเกราะพก","t":"pierce","g":5,"wt":"gun","sub":0,"role":"atk","h":1,"cd":3,"k":1.2,"ef":{"r":15}},"gun0.5.sb":{"n":"เปลี่ยนแม็กไว","t":"sbuff","g":5,"wt":"gun","sub":0,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"gun0.5.tb":{"n":"ปืนพร้อมทุกกระบอก","t":"buff","g":5,"wt":"gun","sub":0,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"gun0.6.a0":{"n":"กราดยิงสองมือ","t":"multi","g":6,"wt":"gun","sub":0,"role":"atk","h":6,"cd":4,"k":1.15,"ef":{}},"gun0.6.a1":{"n":"ยิงสวนจังหวะ","t":"single","g":6,"wt":"gun","sub":0,"role":"atk","h":1,"cd":4,"k":1.35,"ef":{"c":0.3}},"gun0.6.sb":{"n":"หมอบหลบ","t":"sbuff","g":6,"wt":"gun","sub":0,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"gun0.6.tb":{"n":"ยิงเปิดทาง","t":"buff","g":6,"wt":"gun","sub":0,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"gun0.7.a0":{"n":"ชักปืนเร็วที่สุด","t":"burst","g":7,"wt":"gun","sub":0,"role":"atk","h":6,"cd":4,"k":1.3,"ef":{"c":0.15}},"gun0.7.a1":{"n":"ยิงพลิกตัว","t":"aoe","g":7,"wt":"gun","sub":0,"role":"atk","h":1,"cd":5,"k":1.2,"ef":{}},"gun0.7.sb":{"n":"มือปืนเก๋า","t":"sbuff","g":7,"wt":"gun","sub":0,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"gun0.7.tb":{"n":"ทีมจู่โจม","t":"buff","g":7,"wt":"gun","sub":0,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"gun0.8.a0":{"n":"กระสุนนัดสุดท้าย","t":"exec","g":8,"wt":"gun","sub":0,"role":"atk","h":1,"cd":5,"k":1.55,"ef":{"c":0.3}},"gun0.8.a1":{"n":"กระสุนสะท้อนสามทอด","t":"multi","g":8,"wt":"gun","sub":0,"role":"atk","h":6,"cd":5,"k":1.35,"ef":{}},"gun0.8.sb":{"n":"ใจนิ่งตอนเหนี่ยวไก","t":"sbuff","g":8,"wt":"gun","sub":0,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"gun0.8.tb":{"n":"ยิงคุ้มกันถอย","t":"guard","g":8,"wt":"gun","sub":0,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"gun0.9.a0":{"n":"ปืนพกอมตะ","t":"burst","g":9,"wt":"gun","sub":0,"role":"atk","h":8,"cd":5,"k":1.5,"ef":{"c":0.2}},"gun0.9.a1":{"n":"ยิงข้ามไหล่","t":"pierce","g":9,"wt":"gun","sub":0,"role":"atk","h":1,"cd":5,"k":1.6,"ef":{"b":0.5}},"gun0.9.sb":{"n":"มือปืนอมตะ","t":"sbuff","g":9,"wt":"gun","sub":0,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"gun0.9.tb":{"n":"แก๊งมือปืนอมตะ","t":"buff","g":9,"wt":"gun","sub":0,"role":"team","h":1,"cd":4,"k":0,"kind":"b","ef":{}},"gun0.10.a0":{"n":"ปฐมกระสุน","t":"exec","g":10,"wt":"gun","sub":0,"role":"atk","h":1,"cd":6,"k":1.85,"ef":{"c":0.4}},"gun0.10.a1":{"n":"ห่ากระสุนปืนพก","t":"burst","g":10,"wt":"gun","sub":0,"role":"atk","h":12,"cd":6,"k":1.7,"ef":{}},"gun0.10.sb":{"n":"ปฐมมือปืน","t":"sbuff","g":10,"wt":"gun","sub":0,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"gun0.10.tb":{"n":"ปฐมกองปืน","t":"buff","g":10,"wt":"gun","sub":0,"role":"team","h":1,"cd":4,"k":0,"kind":"b","ef":{}},"gun1.0.a0":{"n":"ยิงเป็นชุดสั้น","t":"burst","g":0,"wt":"gun","sub":1,"role":"atk","h":3,"cd":2,"k":0.9,"ef":{}},"gun1.0.a1":{"n":"กราดเบา","t":"multi","g":0,"wt":"gun","sub":1,"role":"atk","h":4,"cd":2,"k":0.85,"ef":{}},"gun1.0.sb":{"n":"อุ่นลำกล้อง","t":"sbuff","g":0,"wt":"gun","sub":1,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"gun1.0.tb":{"n":"ยิงกดดันคุ้มกัน","t":"guard","g":0,"wt":"gun","sub":1,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"gun1.1.a0":{"n":"ชาร์จแล้วยิงชุด","t":"burst","g":1,"wt":"gun","sub":1,"role":"atk","h":5,"cd":3,"k":1,"ef":{}},"gun1.1.a1":{"n":"ยิงกดหัวศัตรู","t":"aoe","g":1,"wt":"gun","sub":1,"role":"atk","h":1,"cd":3,"k":0.85,"ef":{"w":20}},"gun1.1.sb":{"n":"ขาตั้งยิง","t":"sbuff","g":1,"wt":"gun","sub":1,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"gun1.1.tb":{"n":"ยิงสนับสนุน","t":"buff","g":1,"wt":"gun","sub":1,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"gun1.2.a0":{"n":"กราดซ้ายขวา","t":"multi","g":2,"wt":"gun","sub":1,"role":"atk","h":5,"cd":3,"k":0.95,"ef":{}},"gun1.2.a1":{"n":"ชุดเจาะเกราะ","t":"burst","g":2,"wt":"gun","sub":1,"role":"atk","h":4,"cd":3,"k":1,"ef":{"r":10}},"gun1.2.sb":{"n":"เล็งผ่านศูนย์","t":"sbuff","g":2,"wt":"gun","sub":1,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"gun1.2.tb":{"n":"ม่านกระสุน","t":"guard","g":2,"wt":"gun","sub":1,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"gun1.3.a0":{"n":"สาดกระสุน","t":"aoe","g":3,"wt":"gun","sub":1,"role":"atk","h":1,"cd":3,"k":0.95,"ef":{}},"gun1.3.a1":{"n":"กระสุนเพลิง","t":"dot","g":3,"wt":"gun","sub":1,"role":"atk","h":1,"cd":3,"k":1,"ef":{"p":0.4}},"gun1.3.sb":{"n":"แม็กขยาย","t":"sbuff","g":3,"wt":"gun","sub":1,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"gun1.3.tb":{"n":"แจกแม็ก","t":"buff","g":3,"wt":"gun","sub":1,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"gun1.4.a0":{"n":"ชาร์จยิงยาว","t":"burst","g":4,"wt":"gun","sub":1,"role":"atk","h":7,"cd":4,"k":1.1,"ef":{}},"gun1.4.a1":{"n":"ยิงขณะวิ่ง","t":"multi","g":4,"wt":"gun","sub":1,"role":"atk","h":6,"cd":3,"k":1.05,"ef":{}},"gun1.4.sb":{"n":"ระบายความร้อน","t":"sbuff","g":4,"wt":"gun","sub":1,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"gun1.4.tb":{"n":"ยิงกดหัวแนวหน้า","t":"guard","g":4,"wt":"gun","sub":1,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"gun1.5.a0":{"n":"ยิงกดดัน","t":"aoe","g":5,"wt":"gun","sub":1,"role":"atk","h":1,"cd":4,"k":1.05,"ef":{"w":25}},"gun1.5.a1":{"n":"ชุดกระสุนจุดตาย","t":"burst","g":5,"wt":"gun","sub":1,"role":"atk","h":6,"cd":4,"k":1.15,"ef":{"c":0.15}},"gun1.5.sb":{"n":"เกราะกันกระสุน","t":"sbuff","g":5,"wt":"gun","sub":1,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"gun1.5.tb":{"n":"ฐานยิงชั่วคราว","t":"guard","g":5,"wt":"gun","sub":1,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"gun1.6.a0":{"n":"ชาร์จเต็มแม็ก","t":"burst","g":6,"wt":"gun","sub":1,"role":"atk","h":10,"cd":5,"k":1.2,"ef":{}},"gun1.6.a1":{"n":"กราดเป็นแนว","t":"aoe","g":6,"wt":"gun","sub":1,"role":"atk","h":1,"cd":4,"k":1.15,"ef":{}},"gun1.6.sb":{"n":"จังหวะกราด","t":"sbuff","g":6,"wt":"gun","sub":1,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"gun1.6.tb":{"n":"ยิงเปิดช่อง","t":"buff","g":6,"wt":"gun","sub":1,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"gun1.7.a0":{"n":"กระสุนส่องวิถี","t":"multi","g":7,"wt":"gun","sub":1,"role":"atk","h":8,"cd":4,"k":1.25,"ef":{"c":0.1}},"gun1.7.a1":{"n":"ยิงกดหัวทั้งแนว","t":"aoe","g":7,"wt":"gun","sub":1,"role":"atk","h":1,"cd":5,"k":1.2,"ef":{"w":30}},"gun1.7.sb":{"n":"ลำกล้องร้อนแดง","t":"sbuff","g":7,"wt":"gun","sub":1,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"gun1.7.tb":{"n":"ยิงคุมพื้นที่","t":"guard","g":7,"wt":"gun","sub":1,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"gun1.8.a0":{"n":"กระสุนเจาะเกราะเต็มแม็ก","t":"burst","g":8,"wt":"gun","sub":1,"role":"atk","h":10,"cd":5,"k":1.35,"ef":{"r":20}},"gun1.8.a1":{"n":"ห่ากระสุนเพลิง","t":"aoe","g":8,"wt":"gun","sub":1,"role":"atk","h":1,"cd":5,"k":1.3,"ef":{"p":0.4}},"gun1.8.sb":{"n":"ศูนย์เล็งเลเซอร์","t":"sbuff","g":8,"wt":"gun","sub":1,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"gun1.8.tb":{"n":"ทีมยิงสนับสนุน","t":"buff","g":8,"wt":"gun","sub":1,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"gun1.9.a0":{"n":"ปืนกลอมตะ","t":"burst","g":9,"wt":"gun","sub":1,"role":"atk","h":12,"cd":5,"k":1.5,"ef":{}},"gun1.9.a1":{"n":"กราดเผาแนวรบ","t":"aoe","g":9,"wt":"gun","sub":1,"role":"atk","h":1,"cd":5,"k":1.45,"ef":{"p":0.45}},"gun1.9.sb":{"n":"พลปืนกลอมตะ","t":"sbuff","g":9,"wt":"gun","sub":1,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"gun1.9.tb":{"n":"ม่านเหล็กอมตะ","t":"guard","g":9,"wt":"gun","sub":1,"role":"team","h":1,"cd":4,"k":0,"kind":"g","ef":{}},"gun1.10.a0":{"n":"ปฐมกาลไม่หยุดยิง","t":"burst","g":10,"wt":"gun","sub":1,"role":"atk","h":16,"cd":6,"k":1.7,"ef":{"c":0.15}},"gun1.10.a1":{"n":"สาดกระสุนล้างสนาม","t":"aoe","g":10,"wt":"gun","sub":1,"role":"atk","h":1,"cd":6,"k":1.6,"ef":{"w":35}},"gun1.10.sb":{"n":"ปฐมลำกล้อง","t":"sbuff","g":10,"wt":"gun","sub":1,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"gun1.10.tb":{"n":"ปฐมม่านกระสุน","t":"guard","g":10,"wt":"gun","sub":1,"role":"team","h":1,"cd":4,"k":0,"kind":"g","ef":{}},"gun2.0.a0":{"n":"ยิงตั้งขา","t":"aoe","g":0,"wt":"gun","sub":2,"role":"atk","h":1,"cd":3,"k":0.85,"ef":{}},"gun2.0.a1":{"n":"ยิงหนักนัดเดี่ยว","t":"single","g":0,"wt":"gun","sub":2,"role":"atk","h":1,"cd":2,"k":1.05,"ef":{}},"gun2.0.sb":{"n":"ปักขาตั้ง","t":"sbuff","g":0,"wt":"gun","sub":2,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"gun2.0.tb":{"n":"รังปืนกล","t":"guard","g":0,"wt":"gun","sub":2,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"gun2.1.a0":{"n":"ระดมยิง","t":"aoe","g":1,"wt":"gun","sub":2,"role":"atk","h":1,"cd":3,"k":0.9,"ef":{"w":15}},"gun2.1.a1":{"n":"กระสุนหนัก","t":"pierce","g":1,"wt":"gun","sub":2,"role":"atk","h":1,"cd":3,"k":1.05,"ef":{"r":10}},"gun2.1.sb":{"n":"ลำกล้องหนัก","t":"sbuff","g":1,"wt":"gun","sub":2,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"gun2.1.tb":{"n":"กระสอบทราย","t":"guard","g":1,"wt":"gun","sub":2,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"gun2.2.a0":{"n":"สายพานกระสุน","t":"burst","g":2,"wt":"gun","sub":2,"role":"atk","h":5,"cd":3,"k":1,"ef":{}},"gun2.2.a1":{"n":"ยิงทลายที่กำบัง","t":"pierce","g":2,"wt":"gun","sub":2,"role":"atk","h":1,"cd":3,"k":1.1,"ef":{"r":15}},"gun2.2.sb":{"n":"ศูนย์ยิงไกล","t":"sbuff","g":2,"wt":"gun","sub":2,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"gun2.2.tb":{"n":"ยิงคุ้มกันหนัก","t":"buff","g":2,"wt":"gun","sub":2,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"gun2.3.a0":{"n":"ระดมยิงต่อเนื่อง","t":"aoe","g":3,"wt":"gun","sub":2,"role":"atk","h":1,"cd":4,"k":1,"ef":{}},"gun2.3.a1":{"n":"กระสุนระเบิด","t":"aoe","g":3,"wt":"gun","sub":2,"role":"atk","h":1,"cd":3,"k":1,"ef":{"s":0.1}},"gun2.3.sb":{"n":"เกราะหน้าปืน","t":"sbuff","g":3,"wt":"gun","sub":2,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"gun2.3.tb":{"n":"แนวรั้วเหล็ก","t":"guard","g":3,"wt":"gun","sub":2,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"gun2.4.a0":{"n":"ห่าเหล็กหนัก","t":"burst","g":4,"wt":"gun","sub":2,"role":"atk","h":7,"cd":4,"k":1.1,"ef":{}},"gun2.4.a1":{"n":"ยิงเจาะยานเกราะ","t":"pierce","g":4,"wt":"gun","sub":2,"role":"atk","h":1,"cd":4,"k":1.25,"ef":{"b":0.4}},"gun2.4.sb":{"n":"สายพานคู่","t":"sbuff","g":4,"wt":"gun","sub":2,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"gun2.4.tb":{"n":"ยิงกดหัวหนัก","t":"guard","g":4,"wt":"gun","sub":2,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"gun2.5.a0":{"n":"กดแนวรบ","t":"aoe","g":5,"wt":"gun","sub":2,"role":"atk","h":1,"cd":4,"k":1.1,"ef":{"w":30}},"gun2.5.a1":{"n":"กระสุนเพลิงหนัก","t":"dot","g":5,"wt":"gun","sub":2,"role":"atk","h":1,"cd":4,"k":1.15,"ef":{"p":0.55}},"gun2.5.sb":{"n":"โล่กันกระสุน","t":"sbuff","g":5,"wt":"gun","sub":2,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"gun2.5.tb":{"n":"ระดมยิงเปิดทาง","t":"buff","g":5,"wt":"gun","sub":2,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"gun2.6.a0":{"n":"สายพานไม่สิ้นสุด","t":"burst","g":6,"wt":"gun","sub":2,"role":"atk","h":10,"cd":5,"k":1.25,"ef":{}},"gun2.6.a1":{"n":"ระเบิดกระสุนหนัก","t":"aoe","g":6,"wt":"gun","sub":2,"role":"atk","h":1,"cd":5,"k":1.25,"ef":{"s":0.15}},"gun2.6.sb":{"n":"คุมแรงสะท้อน","t":"sbuff","g":6,"wt":"gun","sub":2,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"gun2.6.tb":{"n":"ป้อมคุ้มกัน","t":"guard","g":6,"wt":"gun","sub":2,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"gun2.7.a0":{"n":"ยิงทะลวงป้อม","t":"pierce","g":7,"wt":"gun","sub":2,"role":"atk","h":1,"cd":5,"k":1.5,"ef":{"b":0.5,"r":20}},"gun2.7.a1":{"n":"พายุเหล็ก","t":"aoe","g":7,"wt":"gun","sub":2,"role":"atk","h":1,"cd":5,"k":1.3,"ef":{}},"gun2.7.sb":{"n":"ลำกล้องเหล็กกล้า","t":"sbuff","g":7,"wt":"gun","sub":2,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"gun2.7.tb":{"n":"ฐานยิงหนัก","t":"guard","g":7,"wt":"gun","sub":2,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"gun2.8.a0":{"n":"ระดมยิงเผาผลาญ","t":"aoe","g":8,"wt":"gun","sub":2,"role":"atk","h":1,"cd":5,"k":1.4,"ef":{"p":0.45}},"gun2.8.a1":{"n":"สายพานเจาะเกราะ","t":"burst","g":8,"wt":"gun","sub":2,"role":"atk","h":12,"cd":5,"k":1.4,"ef":{"r":20}},"gun2.8.sb":{"n":"ป้อมปืนเคลื่อนที่","t":"sbuff","g":8,"wt":"gun","sub":2,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"gun2.8.tb":{"n":"กองร้อยปืนหนัก","t":"buff","g":8,"wt":"gun","sub":2,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"gun2.9.a0":{"n":"ปืนกลหนักอมตะ","t":"aoe","g":9,"wt":"gun","sub":2,"role":"atk","h":1,"cd":6,"k":1.55,"ef":{"s":0.2}},"gun2.9.a1":{"n":"กระสุนทลายเกราะอมตะ","t":"pierce","g":9,"wt":"gun","sub":2,"role":"atk","h":1,"cd":5,"k":1.7,"ef":{"b":0.6}},"gun2.9.sb":{"n":"ป้อมปืนอมตะ","t":"sbuff","g":9,"wt":"gun","sub":2,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"gun2.9.tb":{"n":"ป้อมเหล็กอมตะ","t":"guard","g":9,"wt":"gun","sub":2,"role":"team","h":1,"cd":4,"k":0,"kind":"g","ef":{}},"gun2.10.a0":{"n":"ปฐมกาลถล่มแผ่นดิน","t":"aoe","g":10,"wt":"gun","sub":2,"role":"atk","h":1,"cd":6,"k":1.8,"ef":{"s":0.3,"r":25}},"gun2.10.a1":{"n":"สายพานปฐมกาล","t":"burst","g":10,"wt":"gun","sub":2,"role":"atk","h":18,"cd":6,"k":1.75,"ef":{}},"gun2.10.sb":{"n":"ปฐมป้อมปืน","t":"sbuff","g":10,"wt":"gun","sub":2,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"gun2.10.tb":{"n":"ปฐมฐานยิง","t":"guard","g":10,"wt":"gun","sub":2,"role":"team","h":1,"cd":4,"k":0,"kind":"g","ef":{}},"gun3.0.a0":{"n":"ยิงนัดเดียว","t":"single","g":0,"wt":"gun","sub":3,"role":"atk","h":1,"cd":3,"k":1.3,"ef":{"c":0.15}},"gun3.0.a1":{"n":"ยิงเจาะเกราะ","t":"pierce","g":0,"wt":"gun","sub":3,"role":"atk","h":1,"cd":3,"k":1.25,"ef":{"r":10}},"gun3.0.sb":{"n":"กลั้นหายใจ","t":"sbuff","g":0,"wt":"gun","sub":3,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"gun3.0.tb":{"n":"ผู้ชี้เป้า","t":"buff","g":0,"wt":"gun","sub":3,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"gun3.1.a0":{"n":"เล็งหัว","t":"exec","g":1,"wt":"gun","sub":3,"role":"atk","h":1,"cd":4,"k":1.3,"ef":{"c":0.25}},"gun3.1.a1":{"n":"ยิงทะลุสองร่าง","t":"line","g":1,"wt":"gun","sub":3,"role":"atk","h":1,"cd":4,"k":1.25,"ef":{}},"gun3.1.sb":{"n":"ซุ่มนิ่ง","t":"sbuff","g":1,"wt":"gun","sub":3,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"gun3.1.tb":{"n":"ยิงคุ้มกันระยะไกล","t":"guard","g":1,"wt":"gun","sub":3,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"gun3.2.a0":{"n":"กระสุนเจาะเกราะหนัก","t":"pierce","g":2,"wt":"gun","sub":3,"role":"atk","h":1,"cd":4,"k":1.5,"ef":{"b":0.3}},"gun3.2.a1":{"n":"ยิงตัดขา","t":"single","g":2,"wt":"gun","sub":3,"role":"atk","h":1,"cd":4,"k":1.35,"ef":{"w":35}},"gun3.2.sb":{"n":"ปรับศูนย์","t":"sbuff","g":2,"wt":"gun","sub":3,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"gun3.2.tb":{"n":"แจ้งพิกัด","t":"buff","g":2,"wt":"gun","sub":3,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"gun3.3.a0":{"n":"นัดเดียวจบ","t":"exec","g":3,"wt":"gun","sub":3,"role":"atk","h":1,"cd":5,"k":1.6,"ef":{"c":0.3}},"gun3.3.a1":{"n":"ยิงข้ามสนาม","t":"pierce","g":3,"wt":"gun","sub":3,"role":"atk","h":1,"cd":5,"k":1.55,"ef":{"r":20}},"gun3.3.sb":{"n":"ลายพราง","t":"sbuff","g":3,"wt":"gun","sub":3,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"gun3.3.tb":{"n":"ระวังหลังให้","t":"guard","g":3,"wt":"gun","sub":3,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"gun3.4.a0":{"n":"กระสุนระเบิดเป้า","t":"single","g":4,"wt":"gun","sub":3,"role":"atk","h":1,"cd":5,"k":1.55,"ef":{"s":0.25}},"gun3.4.a1":{"n":"ยิงซ้ำจุดเดิม","t":"burst","g":4,"wt":"gun","sub":3,"role":"atk","h":2,"cd":5,"k":1.5,"ef":{"c":0.2}},"gun3.4.sb":{"n":"อ่านลม","t":"sbuff","g":4,"wt":"gun","sub":3,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"gun3.4.tb":{"n":"ชี้จุดอ่อน","t":"buff","g":4,"wt":"gun","sub":3,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"gun3.5.a0":{"n":"ฆ่าผู้นำ","t":"exec","g":5,"wt":"gun","sub":3,"role":"atk","h":1,"cd":5,"k":1.8,"ef":{"b":0.5}},"gun3.5.a1":{"n":"ทะลุสามร่าง","t":"line","g":5,"wt":"gun","sub":3,"role":"atk","h":1,"cd":5,"k":1.6,"ef":{"r":15}},"gun3.5.sb":{"n":"ใจเย็นเฉียบ","t":"sbuff","g":5,"wt":"gun","sub":3,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"gun3.5.tb":{"n":"หน่วยซุ่มยิง","t":"buff","g":5,"wt":"gun","sub":3,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"gun3.6.a0":{"n":"ยิงเจาะเกราะรุนแรง","t":"pierce","g":6,"wt":"gun","sub":3,"role":"atk","h":1,"cd":6,"k":2,"ef":{"b":0.6,"r":20}},"gun3.6.a1":{"n":"นัดสังหารเงียบ","t":"exec","g":6,"wt":"gun","sub":3,"role":"atk","h":1,"cd":6,"k":1.9,"ef":{"c":0.35}},"gun3.6.sb":{"n":"ซุ่มในพุ่มไม้","t":"sbuff","g":6,"wt":"gun","sub":3,"role":"self","h":1,"cd":5,"k":0,"kind":"d","ef":{}},"gun3.6.tb":{"n":"ยิงคุ้มกันถอยทัพ","t":"guard","g":6,"wt":"gun","sub":3,"role":"team","h":1,"cd":5,"k":0,"kind":"g","ef":{}},"gun3.7.a0":{"n":"ยิงหยุดหัวใจ","t":"single","g":7,"wt":"gun","sub":3,"role":"atk","h":1,"cd":6,"k":2.05,"ef":{"s":0.35}},"gun3.7.a1":{"n":"กระสุนทังสเตน","t":"pierce","g":7,"wt":"gun","sub":3,"role":"atk","h":1,"cd":6,"k":2.1,"ef":{"b":0.7}},"gun3.7.sb":{"n":"ล็อกเป้า","t":"sbuff","g":7,"wt":"gun","sub":3,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"gun3.7.tb":{"n":"ข้อมูลข่าวกรอง","t":"buff","g":7,"wt":"gun","sub":3,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"gun3.8.a0":{"n":"นัดล่าบอส","t":"pierce","g":8,"wt":"gun","sub":3,"role":"atk","h":1,"cd":6,"k":2.3,"ef":{"b":0.9}},"gun3.8.a1":{"n":"สองนัดสองศพ","t":"burst","g":8,"wt":"gun","sub":3,"role":"atk","h":2,"cd":6,"k":2.1,"ef":{"c":0.3}},"gun3.8.sb":{"n":"สมาธิสไนเปอร์","t":"sbuff","g":8,"wt":"gun","sub":3,"role":"self","h":1,"cd":5,"k":0,"kind":"a","ef":{}},"gun3.8.tb":{"n":"ทีมซุ่มยิง","t":"buff","g":8,"wt":"gun","sub":3,"role":"team","h":1,"cd":5,"k":0,"kind":"b","ef":{}},"gun3.9.a0":{"n":"สไนเปอร์อมตะ","t":"exec","g":9,"wt":"gun","sub":3,"role":"atk","h":1,"cd":6,"k":2.4,"ef":{"c":0.4}},"gun3.9.a1":{"n":"กระสุนทะลุป้อม","t":"line","g":9,"wt":"gun","sub":3,"role":"atk","h":1,"cd":6,"k":2.3,"ef":{"r":25}},"gun3.9.sb":{"n":"ตาเหยี่ยวอมตะ","t":"sbuff","g":9,"wt":"gun","sub":3,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"gun3.9.tb":{"n":"หน่วยซุ่มยิงอมตะ","t":"buff","g":9,"wt":"gun","sub":3,"role":"team","h":1,"cd":4,"k":0,"kind":"b","ef":{}},"gun3.10.a0":{"n":"ปฐมนัดสังหาร","t":"pierce","g":10,"wt":"gun","sub":3,"role":"atk","h":1,"cd":7,"k":2.7,"ef":{"b":1,"c":0.4}},"gun3.10.a1":{"n":"ยิงข้ามขอบฟ้า","t":"exec","g":10,"wt":"gun","sub":3,"role":"atk","h":1,"cd":7,"k":2.6,"ef":{"s":0.4}},"gun3.10.sb":{"n":"ปฐมเล็ง","t":"sbuff","g":10,"wt":"gun","sub":3,"role":"self","h":1,"cd":5,"k":0,"kind":"c","ef":{}},"gun3.10.tb":{"n":"ปฐมผู้ชี้เป้า","t":"buff","g":10,"wt":"gun","sub":3,"role":"team","h":1,"cd":4,"k":0,"kind":"b","ef":{}},"tome.0.c0":{"n":"ชำระล้าง·ฝึกหัด","t":"heal","g":0,"wt":"tome","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"c","ct":"cleanse","ef":{}},"tome.0.c1":{"n":"พรฟื้นฟู·ฝึกหัด","t":"heal","g":0,"wt":"tome","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"c","ct":"hot","ef":{}},"tome.1.c0":{"n":"ฮีลหมู่·สามัญ","t":"heal","g":1,"wt":"tome","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"c","ct":"mheal","ef":{}},"tome.1.c1":{"n":"คำสาปทัณฑ์·สามัญ","t":"single","g":1,"wt":"tome","sub":null,"role":"cls","h":1,"cd":6,"k":0.6,"kind":"b","ct":"hex","ef":{"s":0.2}},"tome.2.c0":{"n":"พรแห่งความเร็ว·ชำนาญ","t":"buff","g":2,"wt":"tome","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"a","ct":"haste","ef":{}},"tome.2.c1":{"n":"พรศักดิ์สิทธิ์·ชำนาญ","t":"buff","g":2,"wt":"tome","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"a","ct":"bless","ef":{}},"tome.3.c0":{"n":"ชำระล้าง·ขั้นสูง","t":"heal","g":3,"wt":"tome","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"c","ct":"cleanse","ef":{}},"tome.3.c1":{"n":"พรฟื้นฟู·ขั้นสูง","t":"heal","g":3,"wt":"tome","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"c","ct":"hot","ef":{}},"tome.4.c0":{"n":"ฮีลหมู่·ยอดฝีมือ","t":"heal","g":4,"wt":"tome","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"c","ct":"mheal","ef":{}},"tome.4.c1":{"n":"คำสาปทัณฑ์·ยอดฝีมือ","t":"single","g":4,"wt":"tome","sub":null,"role":"cls","h":1,"cd":5,"k":0.6,"kind":"b","ct":"hex","ef":{"s":0.2}},"tome.5.c0":{"n":"พรแห่งความเร็ว·ปรมาจารย์","t":"buff","g":5,"wt":"tome","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"a","ct":"haste","ef":{}},"tome.5.c1":{"n":"พรศักดิ์สิทธิ์·ปรมาจารย์","t":"buff","g":5,"wt":"tome","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"a","ct":"bless","ef":{}},"tome.6.c0":{"n":"ชำระล้าง·ตำนาน","t":"heal","g":6,"wt":"tome","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"c","ct":"cleanse","ef":{}},"tome.6.c1":{"n":"พรฟื้นฟู·ตำนาน","t":"heal","g":6,"wt":"tome","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"c","ct":"hot","ef":{}},"tome.7.c0":{"n":"ฮีลหมู่·เทพ","t":"heal","g":7,"wt":"tome","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"c","ct":"mheal","ef":{}},"tome.7.c1":{"n":"คำสาปทัณฑ์·เทพ","t":"single","g":7,"wt":"tome","sub":null,"role":"cls","h":1,"cd":4,"k":0.6,"kind":"b","ct":"hex","ef":{"s":0.2}},"tome.8.c0":{"n":"พรแห่งความเร็ว·ราชันย์","t":"buff","g":8,"wt":"tome","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"a","ct":"haste","ef":{}},"tome.8.c1":{"n":"พรศักดิ์สิทธิ์·ราชันย์","t":"buff","g":8,"wt":"tome","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"a","ct":"bless","ef":{}},"tome.9.c0":{"n":"ชำระล้าง·อมตะ","t":"heal","g":9,"wt":"tome","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"c","ct":"cleanse","ef":{}},"tome.9.c1":{"n":"พรฟื้นฟู·อมตะ","t":"heal","g":9,"wt":"tome","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"c","ct":"hot","ef":{}},"tome.10.c0":{"n":"ฮีลหมู่·ปฐมกาล","t":"heal","g":10,"wt":"tome","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"c","ct":"mheal","ef":{}},"tome.10.c1":{"n":"คำสาปทัณฑ์·ปฐมกาล","t":"single","g":10,"wt":"tome","sub":null,"role":"cls","h":1,"cd":3,"k":0.6,"kind":"b","ct":"hex","ef":{"s":0.2}},"staff.0.c0":{"n":"ลูกเวทธาตุ·ฝึกหัด","t":"single","g":0,"wt":"staff","sub":null,"role":"cls","h":1,"cd":6,"k":1.4,"kind":"b","ct":"ebolt","ef":{}},"staff.0.c1":{"n":"ระเบิดธาตุ·ฝึกหัด","t":"aoe","g":0,"wt":"staff","sub":null,"role":"cls","h":1,"cd":6,"k":1.2,"kind":"b","ct":"enova","ef":{}},"staff.1.c0":{"n":"ลูกเวทธาตุ·สามัญ","t":"single","g":1,"wt":"staff","sub":null,"role":"cls","h":1,"cd":6,"k":1.4,"kind":"b","ct":"ebolt","ef":{}},"staff.1.c1":{"n":"ระเบิดธาตุ·สามัญ","t":"aoe","g":1,"wt":"staff","sub":null,"role":"cls","h":1,"cd":6,"k":1.2,"kind":"b","ct":"enova","ef":{}},"staff.2.c0":{"n":"ลูกเวทธาตุ·ชำนาญ","t":"single","g":2,"wt":"staff","sub":null,"role":"cls","h":1,"cd":6,"k":1.4,"kind":"b","ct":"ebolt","ef":{}},"staff.2.c1":{"n":"ระเบิดธาตุ·ชำนาญ","t":"aoe","g":2,"wt":"staff","sub":null,"role":"cls","h":1,"cd":6,"k":1.2,"kind":"b","ct":"enova","ef":{}},"staff.3.c0":{"n":"ลูกเวทธาตุ·ขั้นสูง","t":"single","g":3,"wt":"staff","sub":null,"role":"cls","h":1,"cd":5,"k":1.4,"kind":"b","ct":"ebolt","ef":{}},"staff.3.c1":{"n":"ระเบิดธาตุ·ขั้นสูง","t":"aoe","g":3,"wt":"staff","sub":null,"role":"cls","h":1,"cd":5,"k":1.2,"kind":"b","ct":"enova","ef":{}},"staff.4.c0":{"n":"ลูกเวทธาตุ·ยอดฝีมือ","t":"single","g":4,"wt":"staff","sub":null,"role":"cls","h":1,"cd":5,"k":1.4,"kind":"b","ct":"ebolt","ef":{}},"staff.4.c1":{"n":"ระเบิดธาตุ·ยอดฝีมือ","t":"aoe","g":4,"wt":"staff","sub":null,"role":"cls","h":1,"cd":5,"k":1.2,"kind":"b","ct":"enova","ef":{}},"staff.5.c0":{"n":"ลูกเวทธาตุ·ปรมาจารย์","t":"single","g":5,"wt":"staff","sub":null,"role":"cls","h":1,"cd":5,"k":1.4,"kind":"b","ct":"ebolt","ef":{}},"staff.5.c1":{"n":"ระเบิดธาตุ·ปรมาจารย์","t":"aoe","g":5,"wt":"staff","sub":null,"role":"cls","h":1,"cd":5,"k":1.2,"kind":"b","ct":"enova","ef":{}},"staff.6.c0":{"n":"ลูกเวทธาตุ·ตำนาน","t":"single","g":6,"wt":"staff","sub":null,"role":"cls","h":1,"cd":4,"k":1.4,"kind":"b","ct":"ebolt","ef":{}},"staff.6.c1":{"n":"ระเบิดธาตุ·ตำนาน","t":"aoe","g":6,"wt":"staff","sub":null,"role":"cls","h":1,"cd":4,"k":1.2,"kind":"b","ct":"enova","ef":{}},"staff.7.c0":{"n":"ลูกเวทธาตุ·เทพ","t":"single","g":7,"wt":"staff","sub":null,"role":"cls","h":1,"cd":4,"k":1.4,"kind":"b","ct":"ebolt","ef":{}},"staff.7.c1":{"n":"ระเบิดธาตุ·เทพ","t":"aoe","g":7,"wt":"staff","sub":null,"role":"cls","h":1,"cd":4,"k":1.2,"kind":"b","ct":"enova","ef":{}},"staff.8.c0":{"n":"ลูกเวทธาตุ·ราชันย์","t":"single","g":8,"wt":"staff","sub":null,"role":"cls","h":1,"cd":4,"k":1.4,"kind":"b","ct":"ebolt","ef":{}},"staff.8.c1":{"n":"ระเบิดธาตุ·ราชันย์","t":"aoe","g":8,"wt":"staff","sub":null,"role":"cls","h":1,"cd":4,"k":1.2,"kind":"b","ct":"enova","ef":{}},"staff.9.c0":{"n":"ลูกเวทธาตุ·อมตะ","t":"single","g":9,"wt":"staff","sub":null,"role":"cls","h":1,"cd":3,"k":1.4,"kind":"b","ct":"ebolt","ef":{}},"staff.9.c1":{"n":"ระเบิดธาตุ·อมตะ","t":"aoe","g":9,"wt":"staff","sub":null,"role":"cls","h":1,"cd":3,"k":1.2,"kind":"b","ct":"enova","ef":{}},"staff.10.c0":{"n":"ลูกเวทธาตุ·ปฐมกาล","t":"single","g":10,"wt":"staff","sub":null,"role":"cls","h":1,"cd":3,"k":1.4,"kind":"b","ct":"ebolt","ef":{}},"staff.10.c1":{"n":"ระเบิดธาตุ·ปฐมกาล","t":"aoe","g":10,"wt":"staff","sub":null,"role":"cls","h":1,"cd":3,"k":1.2,"kind":"b","ct":"enova","ef":{}},"shield.0.c0":{"n":"ยั่วยุ·ฝึกหัด","t":"guard","g":0,"wt":"shield","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"b","ct":"taunt","ef":{}},"shield.0.c1":{"n":"กระแทกโล่·ฝึกหัด","t":"single","g":0,"wt":"shield","sub":null,"role":"cls","h":1,"cd":6,"k":0.9,"kind":"b","ct":"bash","ef":{"s":0.35}},"shield.1.c0":{"n":"บังเพื่อน·สามัญ","t":"guard","g":1,"wt":"shield","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"b","ct":"cover","ef":{}},"shield.1.c1":{"n":"โล่ทั้งทีม·สามัญ","t":"guard","g":1,"wt":"shield","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"b","ct":"tguard","ef":{}},"shield.2.c0":{"n":"ยั่วยุ·ชำนาญ","t":"guard","g":2,"wt":"shield","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"b","ct":"taunt","ef":{}},"shield.2.c1":{"n":"กระแทกโล่·ชำนาญ","t":"single","g":2,"wt":"shield","sub":null,"role":"cls","h":1,"cd":6,"k":0.9,"kind":"b","ct":"bash","ef":{"s":0.35}},"shield.3.c0":{"n":"บังเพื่อน·ขั้นสูง","t":"guard","g":3,"wt":"shield","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"b","ct":"cover","ef":{}},"shield.3.c1":{"n":"โล่ทั้งทีม·ขั้นสูง","t":"guard","g":3,"wt":"shield","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"b","ct":"tguard","ef":{}},"shield.4.c0":{"n":"ยั่วยุ·ยอดฝีมือ","t":"guard","g":4,"wt":"shield","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"b","ct":"taunt","ef":{}},"shield.4.c1":{"n":"กระแทกโล่·ยอดฝีมือ","t":"single","g":4,"wt":"shield","sub":null,"role":"cls","h":1,"cd":5,"k":0.9,"kind":"b","ct":"bash","ef":{"s":0.35}},"shield.5.c0":{"n":"บังเพื่อน·ปรมาจารย์","t":"guard","g":5,"wt":"shield","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"b","ct":"cover","ef":{}},"shield.5.c1":{"n":"โล่ทั้งทีม·ปรมาจารย์","t":"guard","g":5,"wt":"shield","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"b","ct":"tguard","ef":{}},"shield.6.c0":{"n":"ยั่วยุ·ตำนาน","t":"guard","g":6,"wt":"shield","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"b","ct":"taunt","ef":{}},"shield.6.c1":{"n":"กระแทกโล่·ตำนาน","t":"single","g":6,"wt":"shield","sub":null,"role":"cls","h":1,"cd":4,"k":0.9,"kind":"b","ct":"bash","ef":{"s":0.35}},"shield.7.c0":{"n":"บังเพื่อน·เทพ","t":"guard","g":7,"wt":"shield","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"b","ct":"cover","ef":{}},"shield.7.c1":{"n":"โล่ทั้งทีม·เทพ","t":"guard","g":7,"wt":"shield","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"b","ct":"tguard","ef":{}},"shield.8.c0":{"n":"ยั่วยุ·ราชันย์","t":"guard","g":8,"wt":"shield","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"b","ct":"taunt","ef":{}},"shield.8.c1":{"n":"กระแทกโล่·ราชันย์","t":"single","g":8,"wt":"shield","sub":null,"role":"cls","h":1,"cd":4,"k":0.9,"kind":"b","ct":"bash","ef":{"s":0.35}},"shield.9.c0":{"n":"บังเพื่อน·อมตะ","t":"guard","g":9,"wt":"shield","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"b","ct":"cover","ef":{}},"shield.9.c1":{"n":"โล่ทั้งทีม·อมตะ","t":"guard","g":9,"wt":"shield","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"b","ct":"tguard","ef":{}},"shield.10.c0":{"n":"ยั่วยุ·ปฐมกาล","t":"guard","g":10,"wt":"shield","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"b","ct":"taunt","ef":{}},"shield.10.c1":{"n":"กระแทกโล่·ปฐมกาล","t":"single","g":10,"wt":"shield","sub":null,"role":"cls","h":1,"cd":3,"k":0.9,"kind":"b","ct":"bash","ef":{"s":0.35}},"sword.0.c0":{"n":"ฟันกวาดดาบ·ฝึกหัด","t":"aoe","g":0,"wt":"sword","sub":null,"role":"cls","h":1,"cd":6,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"sword.0.c1":{"n":"คลั่งสงครามดาบ·ฝึกหัด","t":"sbuff","g":0,"wt":"sword","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"a","ct":"berserk","ef":{}},"sword.1.c0":{"n":"ฟันกวาดดาบ·สามัญ","t":"aoe","g":1,"wt":"sword","sub":null,"role":"cls","h":1,"cd":6,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"sword.1.c1":{"n":"คลั่งสงครามดาบ·สามัญ","t":"sbuff","g":1,"wt":"sword","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"a","ct":"berserk","ef":{}},"sword.2.c0":{"n":"ฟันกวาดดาบ·ชำนาญ","t":"aoe","g":2,"wt":"sword","sub":null,"role":"cls","h":1,"cd":6,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"sword.2.c1":{"n":"คลั่งสงครามดาบ·ชำนาญ","t":"sbuff","g":2,"wt":"sword","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"a","ct":"berserk","ef":{}},"sword.3.c0":{"n":"ฟันกวาดดาบ·ขั้นสูง","t":"aoe","g":3,"wt":"sword","sub":null,"role":"cls","h":1,"cd":5,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"sword.3.c1":{"n":"คลั่งสงครามดาบ·ขั้นสูง","t":"sbuff","g":3,"wt":"sword","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"a","ct":"berserk","ef":{}},"sword.4.c0":{"n":"ฟันกวาดดาบ·ยอดฝีมือ","t":"aoe","g":4,"wt":"sword","sub":null,"role":"cls","h":1,"cd":5,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"sword.4.c1":{"n":"คลั่งสงครามดาบ·ยอดฝีมือ","t":"sbuff","g":4,"wt":"sword","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"a","ct":"berserk","ef":{}},"sword.5.c0":{"n":"ฟันกวาดดาบ·ปรมาจารย์","t":"aoe","g":5,"wt":"sword","sub":null,"role":"cls","h":1,"cd":5,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"sword.5.c1":{"n":"คลั่งสงครามดาบ·ปรมาจารย์","t":"sbuff","g":5,"wt":"sword","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"a","ct":"berserk","ef":{}},"sword.6.c0":{"n":"ฟันกวาดดาบ·ตำนาน","t":"aoe","g":6,"wt":"sword","sub":null,"role":"cls","h":1,"cd":4,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"sword.6.c1":{"n":"คลั่งสงครามดาบ·ตำนาน","t":"sbuff","g":6,"wt":"sword","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"a","ct":"berserk","ef":{}},"sword.7.c0":{"n":"ฟันกวาดดาบ·เทพ","t":"aoe","g":7,"wt":"sword","sub":null,"role":"cls","h":1,"cd":4,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"sword.7.c1":{"n":"คลั่งสงครามดาบ·เทพ","t":"sbuff","g":7,"wt":"sword","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"a","ct":"berserk","ef":{}},"sword.8.c0":{"n":"ฟันกวาดดาบ·ราชันย์","t":"aoe","g":8,"wt":"sword","sub":null,"role":"cls","h":1,"cd":4,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"sword.8.c1":{"n":"คลั่งสงครามดาบ·ราชันย์","t":"sbuff","g":8,"wt":"sword","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"a","ct":"berserk","ef":{}},"sword.9.c0":{"n":"ฟันกวาดดาบ·อมตะ","t":"aoe","g":9,"wt":"sword","sub":null,"role":"cls","h":1,"cd":3,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"sword.9.c1":{"n":"คลั่งสงครามดาบ·อมตะ","t":"sbuff","g":9,"wt":"sword","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"a","ct":"berserk","ef":{}},"sword.10.c0":{"n":"ฟันกวาดดาบ·ปฐมกาล","t":"aoe","g":10,"wt":"sword","sub":null,"role":"cls","h":1,"cd":3,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"sword.10.c1":{"n":"คลั่งสงครามดาบ·ปฐมกาล","t":"sbuff","g":10,"wt":"sword","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"a","ct":"berserk","ef":{}},"axe.0.c0":{"n":"ฟันกวาดขวาน·ฝึกหัด","t":"aoe","g":0,"wt":"axe","sub":null,"role":"cls","h":1,"cd":6,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"axe.0.c1":{"n":"คลั่งสงครามขวาน·ฝึกหัด","t":"sbuff","g":0,"wt":"axe","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"a","ct":"berserk","ef":{}},"axe.1.c0":{"n":"ฟันกวาดขวาน·สามัญ","t":"aoe","g":1,"wt":"axe","sub":null,"role":"cls","h":1,"cd":6,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"axe.1.c1":{"n":"คลั่งสงครามขวาน·สามัญ","t":"sbuff","g":1,"wt":"axe","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"a","ct":"berserk","ef":{}},"axe.2.c0":{"n":"ฟันกวาดขวาน·ชำนาญ","t":"aoe","g":2,"wt":"axe","sub":null,"role":"cls","h":1,"cd":6,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"axe.2.c1":{"n":"คลั่งสงครามขวาน·ชำนาญ","t":"sbuff","g":2,"wt":"axe","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"a","ct":"berserk","ef":{}},"axe.3.c0":{"n":"ฟันกวาดขวาน·ขั้นสูง","t":"aoe","g":3,"wt":"axe","sub":null,"role":"cls","h":1,"cd":5,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"axe.3.c1":{"n":"คลั่งสงครามขวาน·ขั้นสูง","t":"sbuff","g":3,"wt":"axe","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"a","ct":"berserk","ef":{}},"axe.4.c0":{"n":"ฟันกวาดขวาน·ยอดฝีมือ","t":"aoe","g":4,"wt":"axe","sub":null,"role":"cls","h":1,"cd":5,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"axe.4.c1":{"n":"คลั่งสงครามขวาน·ยอดฝีมือ","t":"sbuff","g":4,"wt":"axe","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"a","ct":"berserk","ef":{}},"axe.5.c0":{"n":"ฟันกวาดขวาน·ปรมาจารย์","t":"aoe","g":5,"wt":"axe","sub":null,"role":"cls","h":1,"cd":5,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"axe.5.c1":{"n":"คลั่งสงครามขวาน·ปรมาจารย์","t":"sbuff","g":5,"wt":"axe","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"a","ct":"berserk","ef":{}},"axe.6.c0":{"n":"ฟันกวาดขวาน·ตำนาน","t":"aoe","g":6,"wt":"axe","sub":null,"role":"cls","h":1,"cd":4,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"axe.6.c1":{"n":"คลั่งสงครามขวาน·ตำนาน","t":"sbuff","g":6,"wt":"axe","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"a","ct":"berserk","ef":{}},"axe.7.c0":{"n":"ฟันกวาดขวาน·เทพ","t":"aoe","g":7,"wt":"axe","sub":null,"role":"cls","h":1,"cd":4,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"axe.7.c1":{"n":"คลั่งสงครามขวาน·เทพ","t":"sbuff","g":7,"wt":"axe","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"a","ct":"berserk","ef":{}},"axe.8.c0":{"n":"ฟันกวาดขวาน·ราชันย์","t":"aoe","g":8,"wt":"axe","sub":null,"role":"cls","h":1,"cd":4,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"axe.8.c1":{"n":"คลั่งสงครามขวาน·ราชันย์","t":"sbuff","g":8,"wt":"axe","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"a","ct":"berserk","ef":{}},"axe.9.c0":{"n":"ฟันกวาดขวาน·อมตะ","t":"aoe","g":9,"wt":"axe","sub":null,"role":"cls","h":1,"cd":3,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"axe.9.c1":{"n":"คลั่งสงครามขวาน·อมตะ","t":"sbuff","g":9,"wt":"axe","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"a","ct":"berserk","ef":{}},"axe.10.c0":{"n":"ฟันกวาดขวาน·ปฐมกาล","t":"aoe","g":10,"wt":"axe","sub":null,"role":"cls","h":1,"cd":3,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"axe.10.c1":{"n":"คลั่งสงครามขวาน·ปฐมกาล","t":"sbuff","g":10,"wt":"axe","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"a","ct":"berserk","ef":{}},"hammer.0.c0":{"n":"ฟันกวาดค้อน·ฝึกหัด","t":"aoe","g":0,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":6,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"hammer.0.c1":{"n":"คลั่งสงครามค้อน·ฝึกหัด","t":"sbuff","g":0,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"a","ct":"berserk","ef":{}},"hammer.1.c0":{"n":"ฟันกวาดค้อน·สามัญ","t":"aoe","g":1,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":6,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"hammer.1.c1":{"n":"คลั่งสงครามค้อน·สามัญ","t":"sbuff","g":1,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"a","ct":"berserk","ef":{}},"hammer.2.c0":{"n":"ฟันกวาดค้อน·ชำนาญ","t":"aoe","g":2,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":6,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"hammer.2.c1":{"n":"คลั่งสงครามค้อน·ชำนาญ","t":"sbuff","g":2,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"a","ct":"berserk","ef":{}},"hammer.3.c0":{"n":"ฟันกวาดค้อน·ขั้นสูง","t":"aoe","g":3,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":5,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"hammer.3.c1":{"n":"คลั่งสงครามค้อน·ขั้นสูง","t":"sbuff","g":3,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"a","ct":"berserk","ef":{}},"hammer.4.c0":{"n":"ฟันกวาดค้อน·ยอดฝีมือ","t":"aoe","g":4,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":5,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"hammer.4.c1":{"n":"คลั่งสงครามค้อน·ยอดฝีมือ","t":"sbuff","g":4,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"a","ct":"berserk","ef":{}},"hammer.5.c0":{"n":"ฟันกวาดค้อน·ปรมาจารย์","t":"aoe","g":5,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":5,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"hammer.5.c1":{"n":"คลั่งสงครามค้อน·ปรมาจารย์","t":"sbuff","g":5,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"a","ct":"berserk","ef":{}},"hammer.6.c0":{"n":"ฟันกวาดค้อน·ตำนาน","t":"aoe","g":6,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":4,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"hammer.6.c1":{"n":"คลั่งสงครามค้อน·ตำนาน","t":"sbuff","g":6,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"a","ct":"berserk","ef":{}},"hammer.7.c0":{"n":"ฟันกวาดค้อน·เทพ","t":"aoe","g":7,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":4,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"hammer.7.c1":{"n":"คลั่งสงครามค้อน·เทพ","t":"sbuff","g":7,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"a","ct":"berserk","ef":{}},"hammer.8.c0":{"n":"ฟันกวาดค้อน·ราชันย์","t":"aoe","g":8,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":4,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"hammer.8.c1":{"n":"คลั่งสงครามค้อน·ราชันย์","t":"sbuff","g":8,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"a","ct":"berserk","ef":{}},"hammer.9.c0":{"n":"ฟันกวาดค้อน·อมตะ","t":"aoe","g":9,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":3,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"hammer.9.c1":{"n":"คลั่งสงครามค้อน·อมตะ","t":"sbuff","g":9,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"a","ct":"berserk","ef":{}},"hammer.10.c0":{"n":"ฟันกวาดค้อน·ปฐมกาล","t":"aoe","g":10,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":3,"k":1.1,"kind":"b","ct":"cleave","ef":{}},"hammer.10.c1":{"n":"คลั่งสงครามค้อน·ปฐมกาล","t":"sbuff","g":10,"wt":"hammer","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"a","ct":"berserk","ef":{}},"bow.0.c0":{"n":"เล็งจุดตายศร·ฝึกหัด","t":"sbuff","g":0,"wt":"bow","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"c","ct":"aim","ef":{}},"bow.0.c1":{"n":"ทำเครื่องหมายศร·ฝึกหัด","t":"single","g":0,"wt":"bow","sub":null,"role":"cls","h":1,"cd":6,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"bow.1.c0":{"n":"วางกับดักศร·สามัญ","t":"single","g":1,"wt":"bow","sub":null,"role":"cls","h":1,"cd":6,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"bow.1.c1":{"n":"เล็งจุดตายศร·สามัญ","t":"sbuff","g":1,"wt":"bow","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"c","ct":"aim","ef":{}},"bow.2.c0":{"n":"เล็งจุดตายศร·ชำนาญ","t":"sbuff","g":2,"wt":"bow","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"c","ct":"aim","ef":{}},"bow.2.c1":{"n":"ทำเครื่องหมายศร·ชำนาญ","t":"single","g":2,"wt":"bow","sub":null,"role":"cls","h":1,"cd":6,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"bow.3.c0":{"n":"วางกับดักศร·ขั้นสูง","t":"single","g":3,"wt":"bow","sub":null,"role":"cls","h":1,"cd":5,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"bow.3.c1":{"n":"เล็งจุดตายศร·ขั้นสูง","t":"sbuff","g":3,"wt":"bow","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"c","ct":"aim","ef":{}},"bow.4.c0":{"n":"เล็งจุดตายศร·ยอดฝีมือ","t":"sbuff","g":4,"wt":"bow","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"c","ct":"aim","ef":{}},"bow.4.c1":{"n":"ทำเครื่องหมายศร·ยอดฝีมือ","t":"single","g":4,"wt":"bow","sub":null,"role":"cls","h":1,"cd":5,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"bow.5.c0":{"n":"วางกับดักศร·ปรมาจารย์","t":"single","g":5,"wt":"bow","sub":null,"role":"cls","h":1,"cd":5,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"bow.5.c1":{"n":"เล็งจุดตายศร·ปรมาจารย์","t":"sbuff","g":5,"wt":"bow","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"c","ct":"aim","ef":{}},"bow.6.c0":{"n":"เล็งจุดตายศร·ตำนาน","t":"sbuff","g":6,"wt":"bow","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"c","ct":"aim","ef":{}},"bow.6.c1":{"n":"ทำเครื่องหมายศร·ตำนาน","t":"single","g":6,"wt":"bow","sub":null,"role":"cls","h":1,"cd":4,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"bow.7.c0":{"n":"วางกับดักศร·เทพ","t":"single","g":7,"wt":"bow","sub":null,"role":"cls","h":1,"cd":4,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"bow.7.c1":{"n":"เล็งจุดตายศร·เทพ","t":"sbuff","g":7,"wt":"bow","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"c","ct":"aim","ef":{}},"bow.8.c0":{"n":"เล็งจุดตายศร·ราชันย์","t":"sbuff","g":8,"wt":"bow","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"c","ct":"aim","ef":{}},"bow.8.c1":{"n":"ทำเครื่องหมายศร·ราชันย์","t":"single","g":8,"wt":"bow","sub":null,"role":"cls","h":1,"cd":4,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"bow.9.c0":{"n":"วางกับดักศร·อมตะ","t":"single","g":9,"wt":"bow","sub":null,"role":"cls","h":1,"cd":3,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"bow.9.c1":{"n":"เล็งจุดตายศร·อมตะ","t":"sbuff","g":9,"wt":"bow","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"c","ct":"aim","ef":{}},"bow.10.c0":{"n":"เล็งจุดตายศร·ปฐมกาล","t":"sbuff","g":10,"wt":"bow","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"c","ct":"aim","ef":{}},"bow.10.c1":{"n":"ทำเครื่องหมายศร·ปฐมกาล","t":"single","g":10,"wt":"bow","sub":null,"role":"cls","h":1,"cd":3,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun0.0.c0":{"n":"เล็งจุดตายปืนพก·ฝึกหัด","t":"sbuff","g":0,"wt":"gun","sub":0,"role":"cls","h":1,"cd":6,"k":0,"kind":"c","ct":"aim","ef":{}},"gun0.0.c1":{"n":"ทำเครื่องหมายปืนพก·ฝึกหัด","t":"single","g":0,"wt":"gun","sub":0,"role":"cls","h":1,"cd":6,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun0.1.c0":{"n":"วางกับดักปืนพก·สามัญ","t":"single","g":1,"wt":"gun","sub":0,"role":"cls","h":1,"cd":6,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun0.1.c1":{"n":"ทำเครื่องหมายปืนพก·สามัญ","t":"single","g":1,"wt":"gun","sub":0,"role":"cls","h":1,"cd":6,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun0.2.c0":{"n":"เล็งจุดตายปืนพก·ชำนาญ","t":"sbuff","g":2,"wt":"gun","sub":0,"role":"cls","h":1,"cd":6,"k":0,"kind":"c","ct":"aim","ef":{}},"gun0.2.c1":{"n":"ทำเครื่องหมายปืนพก·ชำนาญ","t":"single","g":2,"wt":"gun","sub":0,"role":"cls","h":1,"cd":6,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun0.3.c0":{"n":"วางกับดักปืนพก·ขั้นสูง","t":"single","g":3,"wt":"gun","sub":0,"role":"cls","h":1,"cd":5,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun0.3.c1":{"n":"ทำเครื่องหมายปืนพก·ขั้นสูง","t":"single","g":3,"wt":"gun","sub":0,"role":"cls","h":1,"cd":5,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun0.4.c0":{"n":"เล็งจุดตายปืนพก·ยอดฝีมือ","t":"sbuff","g":4,"wt":"gun","sub":0,"role":"cls","h":1,"cd":5,"k":0,"kind":"c","ct":"aim","ef":{}},"gun0.4.c1":{"n":"ทำเครื่องหมายปืนพก·ยอดฝีมือ","t":"single","g":4,"wt":"gun","sub":0,"role":"cls","h":1,"cd":5,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun0.5.c0":{"n":"วางกับดักปืนพก·ปรมาจารย์","t":"single","g":5,"wt":"gun","sub":0,"role":"cls","h":1,"cd":5,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun0.5.c1":{"n":"ทำเครื่องหมายปืนพก·ปรมาจารย์","t":"single","g":5,"wt":"gun","sub":0,"role":"cls","h":1,"cd":5,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun0.6.c0":{"n":"เล็งจุดตายปืนพก·ตำนาน","t":"sbuff","g":6,"wt":"gun","sub":0,"role":"cls","h":1,"cd":4,"k":0,"kind":"c","ct":"aim","ef":{}},"gun0.6.c1":{"n":"ทำเครื่องหมายปืนพก·ตำนาน","t":"single","g":6,"wt":"gun","sub":0,"role":"cls","h":1,"cd":4,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun0.7.c0":{"n":"วางกับดักปืนพก·เทพ","t":"single","g":7,"wt":"gun","sub":0,"role":"cls","h":1,"cd":4,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun0.7.c1":{"n":"ทำเครื่องหมายปืนพก·เทพ","t":"single","g":7,"wt":"gun","sub":0,"role":"cls","h":1,"cd":4,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun0.8.c0":{"n":"เล็งจุดตายปืนพก·ราชันย์","t":"sbuff","g":8,"wt":"gun","sub":0,"role":"cls","h":1,"cd":4,"k":0,"kind":"c","ct":"aim","ef":{}},"gun0.8.c1":{"n":"ทำเครื่องหมายปืนพก·ราชันย์","t":"single","g":8,"wt":"gun","sub":0,"role":"cls","h":1,"cd":4,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun0.9.c0":{"n":"วางกับดักปืนพก·อมตะ","t":"single","g":9,"wt":"gun","sub":0,"role":"cls","h":1,"cd":3,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun0.9.c1":{"n":"ทำเครื่องหมายปืนพก·อมตะ","t":"single","g":9,"wt":"gun","sub":0,"role":"cls","h":1,"cd":3,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun0.10.c0":{"n":"เล็งจุดตายปืนพก·ปฐมกาล","t":"sbuff","g":10,"wt":"gun","sub":0,"role":"cls","h":1,"cd":3,"k":0,"kind":"c","ct":"aim","ef":{}},"gun0.10.c1":{"n":"ทำเครื่องหมายปืนพก·ปฐมกาล","t":"single","g":10,"wt":"gun","sub":0,"role":"cls","h":1,"cd":3,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun1.0.c0":{"n":"ทำเครื่องหมายปืนกล·ฝึกหัด","t":"single","g":0,"wt":"gun","sub":1,"role":"cls","h":1,"cd":6,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun1.0.c1":{"n":"วางกับดักปืนกล·ฝึกหัด","t":"single","g":0,"wt":"gun","sub":1,"role":"cls","h":1,"cd":6,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun1.1.c0":{"n":"ทำเครื่องหมายปืนกล·สามัญ","t":"single","g":1,"wt":"gun","sub":1,"role":"cls","h":1,"cd":6,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun1.1.c1":{"n":"วางกับดักปืนกล·สามัญ","t":"single","g":1,"wt":"gun","sub":1,"role":"cls","h":1,"cd":6,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun1.2.c0":{"n":"ทำเครื่องหมายปืนกล·ชำนาญ","t":"single","g":2,"wt":"gun","sub":1,"role":"cls","h":1,"cd":6,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun1.2.c1":{"n":"วางกับดักปืนกล·ชำนาญ","t":"single","g":2,"wt":"gun","sub":1,"role":"cls","h":1,"cd":6,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun1.3.c0":{"n":"ทำเครื่องหมายปืนกล·ขั้นสูง","t":"single","g":3,"wt":"gun","sub":1,"role":"cls","h":1,"cd":5,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun1.3.c1":{"n":"วางกับดักปืนกล·ขั้นสูง","t":"single","g":3,"wt":"gun","sub":1,"role":"cls","h":1,"cd":5,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun1.4.c0":{"n":"ทำเครื่องหมายปืนกล·ยอดฝีมือ","t":"single","g":4,"wt":"gun","sub":1,"role":"cls","h":1,"cd":5,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun1.4.c1":{"n":"วางกับดักปืนกล·ยอดฝีมือ","t":"single","g":4,"wt":"gun","sub":1,"role":"cls","h":1,"cd":5,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun1.5.c0":{"n":"ทำเครื่องหมายปืนกล·ปรมาจารย์","t":"single","g":5,"wt":"gun","sub":1,"role":"cls","h":1,"cd":5,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun1.5.c1":{"n":"วางกับดักปืนกล·ปรมาจารย์","t":"single","g":5,"wt":"gun","sub":1,"role":"cls","h":1,"cd":5,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun1.6.c0":{"n":"ทำเครื่องหมายปืนกล·ตำนาน","t":"single","g":6,"wt":"gun","sub":1,"role":"cls","h":1,"cd":4,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun1.6.c1":{"n":"วางกับดักปืนกล·ตำนาน","t":"single","g":6,"wt":"gun","sub":1,"role":"cls","h":1,"cd":4,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun1.7.c0":{"n":"ทำเครื่องหมายปืนกล·เทพ","t":"single","g":7,"wt":"gun","sub":1,"role":"cls","h":1,"cd":4,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun1.7.c1":{"n":"วางกับดักปืนกล·เทพ","t":"single","g":7,"wt":"gun","sub":1,"role":"cls","h":1,"cd":4,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun1.8.c0":{"n":"ทำเครื่องหมายปืนกล·ราชันย์","t":"single","g":8,"wt":"gun","sub":1,"role":"cls","h":1,"cd":4,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun1.8.c1":{"n":"วางกับดักปืนกล·ราชันย์","t":"single","g":8,"wt":"gun","sub":1,"role":"cls","h":1,"cd":4,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun1.9.c0":{"n":"ทำเครื่องหมายปืนกล·อมตะ","t":"single","g":9,"wt":"gun","sub":1,"role":"cls","h":1,"cd":3,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun1.9.c1":{"n":"วางกับดักปืนกล·อมตะ","t":"single","g":9,"wt":"gun","sub":1,"role":"cls","h":1,"cd":3,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun1.10.c0":{"n":"ทำเครื่องหมายปืนกล·ปฐมกาล","t":"single","g":10,"wt":"gun","sub":1,"role":"cls","h":1,"cd":3,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun1.10.c1":{"n":"วางกับดักปืนกล·ปฐมกาล","t":"single","g":10,"wt":"gun","sub":1,"role":"cls","h":1,"cd":3,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun2.0.c0":{"n":"ทำเครื่องหมายปืนหนัก·ฝึกหัด","t":"single","g":0,"wt":"gun","sub":2,"role":"cls","h":1,"cd":6,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun2.0.c1":{"n":"วางกับดักปืนหนัก·ฝึกหัด","t":"single","g":0,"wt":"gun","sub":2,"role":"cls","h":1,"cd":6,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun2.1.c0":{"n":"ทำเครื่องหมายปืนหนัก·สามัญ","t":"single","g":1,"wt":"gun","sub":2,"role":"cls","h":1,"cd":6,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun2.1.c1":{"n":"วางกับดักปืนหนัก·สามัญ","t":"single","g":1,"wt":"gun","sub":2,"role":"cls","h":1,"cd":6,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun2.2.c0":{"n":"ทำเครื่องหมายปืนหนัก·ชำนาญ","t":"single","g":2,"wt":"gun","sub":2,"role":"cls","h":1,"cd":6,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun2.2.c1":{"n":"วางกับดักปืนหนัก·ชำนาญ","t":"single","g":2,"wt":"gun","sub":2,"role":"cls","h":1,"cd":6,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun2.3.c0":{"n":"ทำเครื่องหมายปืนหนัก·ขั้นสูง","t":"single","g":3,"wt":"gun","sub":2,"role":"cls","h":1,"cd":5,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun2.3.c1":{"n":"วางกับดักปืนหนัก·ขั้นสูง","t":"single","g":3,"wt":"gun","sub":2,"role":"cls","h":1,"cd":5,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun2.4.c0":{"n":"ทำเครื่องหมายปืนหนัก·ยอดฝีมือ","t":"single","g":4,"wt":"gun","sub":2,"role":"cls","h":1,"cd":5,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun2.4.c1":{"n":"วางกับดักปืนหนัก·ยอดฝีมือ","t":"single","g":4,"wt":"gun","sub":2,"role":"cls","h":1,"cd":5,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun2.5.c0":{"n":"ทำเครื่องหมายปืนหนัก·ปรมาจารย์","t":"single","g":5,"wt":"gun","sub":2,"role":"cls","h":1,"cd":5,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun2.5.c1":{"n":"วางกับดักปืนหนัก·ปรมาจารย์","t":"single","g":5,"wt":"gun","sub":2,"role":"cls","h":1,"cd":5,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun2.6.c0":{"n":"ทำเครื่องหมายปืนหนัก·ตำนาน","t":"single","g":6,"wt":"gun","sub":2,"role":"cls","h":1,"cd":4,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun2.6.c1":{"n":"วางกับดักปืนหนัก·ตำนาน","t":"single","g":6,"wt":"gun","sub":2,"role":"cls","h":1,"cd":4,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun2.7.c0":{"n":"ทำเครื่องหมายปืนหนัก·เทพ","t":"single","g":7,"wt":"gun","sub":2,"role":"cls","h":1,"cd":4,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun2.7.c1":{"n":"วางกับดักปืนหนัก·เทพ","t":"single","g":7,"wt":"gun","sub":2,"role":"cls","h":1,"cd":4,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun2.8.c0":{"n":"ทำเครื่องหมายปืนหนัก·ราชันย์","t":"single","g":8,"wt":"gun","sub":2,"role":"cls","h":1,"cd":4,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun2.8.c1":{"n":"วางกับดักปืนหนัก·ราชันย์","t":"single","g":8,"wt":"gun","sub":2,"role":"cls","h":1,"cd":4,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun2.9.c0":{"n":"ทำเครื่องหมายปืนหนัก·อมตะ","t":"single","g":9,"wt":"gun","sub":2,"role":"cls","h":1,"cd":3,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun2.9.c1":{"n":"วางกับดักปืนหนัก·อมตะ","t":"single","g":9,"wt":"gun","sub":2,"role":"cls","h":1,"cd":3,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun2.10.c0":{"n":"ทำเครื่องหมายปืนหนัก·ปฐมกาล","t":"single","g":10,"wt":"gun","sub":2,"role":"cls","h":1,"cd":3,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun2.10.c1":{"n":"วางกับดักปืนหนัก·ปฐมกาล","t":"single","g":10,"wt":"gun","sub":2,"role":"cls","h":1,"cd":3,"k":0.7,"kind":"b","ct":"trap","ef":{"s":0.3}},"gun3.0.c0":{"n":"เล็งจุดตายสไนเปอร์·ฝึกหัด","t":"sbuff","g":0,"wt":"gun","sub":3,"role":"cls","h":1,"cd":6,"k":0,"kind":"c","ct":"aim","ef":{}},"gun3.0.c1":{"n":"ทำเครื่องหมายสไนเปอร์·ฝึกหัด","t":"single","g":0,"wt":"gun","sub":3,"role":"cls","h":1,"cd":6,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun3.1.c0":{"n":"เล็งจุดตายสไนเปอร์·สามัญ","t":"sbuff","g":1,"wt":"gun","sub":3,"role":"cls","h":1,"cd":6,"k":0,"kind":"c","ct":"aim","ef":{}},"gun3.1.c1":{"n":"ทำเครื่องหมายสไนเปอร์·สามัญ","t":"single","g":1,"wt":"gun","sub":3,"role":"cls","h":1,"cd":6,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun3.2.c0":{"n":"เล็งจุดตายสไนเปอร์·ชำนาญ","t":"sbuff","g":2,"wt":"gun","sub":3,"role":"cls","h":1,"cd":6,"k":0,"kind":"c","ct":"aim","ef":{}},"gun3.2.c1":{"n":"ทำเครื่องหมายสไนเปอร์·ชำนาญ","t":"single","g":2,"wt":"gun","sub":3,"role":"cls","h":1,"cd":6,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun3.3.c0":{"n":"เล็งจุดตายสไนเปอร์·ขั้นสูง","t":"sbuff","g":3,"wt":"gun","sub":3,"role":"cls","h":1,"cd":5,"k":0,"kind":"c","ct":"aim","ef":{}},"gun3.3.c1":{"n":"ทำเครื่องหมายสไนเปอร์·ขั้นสูง","t":"single","g":3,"wt":"gun","sub":3,"role":"cls","h":1,"cd":5,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun3.4.c0":{"n":"เล็งจุดตายสไนเปอร์·ยอดฝีมือ","t":"sbuff","g":4,"wt":"gun","sub":3,"role":"cls","h":1,"cd":5,"k":0,"kind":"c","ct":"aim","ef":{}},"gun3.4.c1":{"n":"ทำเครื่องหมายสไนเปอร์·ยอดฝีมือ","t":"single","g":4,"wt":"gun","sub":3,"role":"cls","h":1,"cd":5,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun3.5.c0":{"n":"เล็งจุดตายสไนเปอร์·ปรมาจารย์","t":"sbuff","g":5,"wt":"gun","sub":3,"role":"cls","h":1,"cd":5,"k":0,"kind":"c","ct":"aim","ef":{}},"gun3.5.c1":{"n":"ทำเครื่องหมายสไนเปอร์·ปรมาจารย์","t":"single","g":5,"wt":"gun","sub":3,"role":"cls","h":1,"cd":5,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun3.6.c0":{"n":"เล็งจุดตายสไนเปอร์·ตำนาน","t":"sbuff","g":6,"wt":"gun","sub":3,"role":"cls","h":1,"cd":4,"k":0,"kind":"c","ct":"aim","ef":{}},"gun3.6.c1":{"n":"ทำเครื่องหมายสไนเปอร์·ตำนาน","t":"single","g":6,"wt":"gun","sub":3,"role":"cls","h":1,"cd":4,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun3.7.c0":{"n":"เล็งจุดตายสไนเปอร์·เทพ","t":"sbuff","g":7,"wt":"gun","sub":3,"role":"cls","h":1,"cd":4,"k":0,"kind":"c","ct":"aim","ef":{}},"gun3.7.c1":{"n":"ทำเครื่องหมายสไนเปอร์·เทพ","t":"single","g":7,"wt":"gun","sub":3,"role":"cls","h":1,"cd":4,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun3.8.c0":{"n":"เล็งจุดตายสไนเปอร์·ราชันย์","t":"sbuff","g":8,"wt":"gun","sub":3,"role":"cls","h":1,"cd":4,"k":0,"kind":"c","ct":"aim","ef":{}},"gun3.8.c1":{"n":"ทำเครื่องหมายสไนเปอร์·ราชันย์","t":"single","g":8,"wt":"gun","sub":3,"role":"cls","h":1,"cd":4,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun3.9.c0":{"n":"เล็งจุดตายสไนเปอร์·อมตะ","t":"sbuff","g":9,"wt":"gun","sub":3,"role":"cls","h":1,"cd":3,"k":0,"kind":"c","ct":"aim","ef":{}},"gun3.9.c1":{"n":"ทำเครื่องหมายสไนเปอร์·อมตะ","t":"single","g":9,"wt":"gun","sub":3,"role":"cls","h":1,"cd":3,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"gun3.10.c0":{"n":"เล็งจุดตายสไนเปอร์·ปฐมกาล","t":"sbuff","g":10,"wt":"gun","sub":3,"role":"cls","h":1,"cd":3,"k":0,"kind":"c","ct":"aim","ef":{}},"gun3.10.c1":{"n":"ทำเครื่องหมายสไนเปอร์·ปฐมกาล","t":"single","g":10,"wt":"gun","sub":3,"role":"cls","h":1,"cd":3,"k":0.8,"kind":"b","ct":"mark","ef":{"r":20}},"scepter.0.a0":{"n":"มือแสงรักษา","t":"heal","g":0,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"h","ct":"h_sh","ef":{}},"scepter.0.a1":{"n":"น้ำมนต์หยดเดียว","t":"heal","g":0,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"h","ct":"h_hot","ef":{}},"scepter.0.sb":{"n":"บทสวดปลุกใจ","t":"buff","g":0,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"b","ct":"h_atk","ef":{}},"scepter.0.tb":{"n":"ลูกแสงจางๆ","t":"single","g":0,"wt":"scepter","sub":null,"role":"atk","h":1,"cd":2,"k":0.6,"ef":{}},"scepter.1.a0":{"n":"แสงอุ่นทั่วทีม","t":"heal","g":1,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"h","ct":"h_mh","ef":{}},"scepter.1.a1":{"n":"ม่านแสงบาง","t":"guard","g":1,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"g","ct":"h_bar","ef":{}},"scepter.1.sb":{"n":"ล้างมลทิน","t":"heal","g":1,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"h","ct":"h_cl","ef":{}},"scepter.1.tb":{"n":"บทสวดคุ้มภัย","t":"guard","g":1,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"g","ct":"h_def","ef":{}},"scepter.2.a0":{"n":"สัมผัสเยียวยา","t":"heal","g":2,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"h","ct":"h_sh","ef":{}},"scepter.2.a1":{"n":"สายลมฟื้นใจ","t":"heal","g":2,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"h","ct":"h_rg","ef":{}},"scepter.2.sb":{"n":"บทสวดคืนพลัง","t":"buff","g":2,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"b","ct":"h_mana","ef":{}},"scepter.2.tb":{"n":"วงแสงขับไล่","t":"aoe","g":2,"wt":"scepter","sub":null,"role":"atk","h":1,"cd":3,"k":0.55,"ef":{}},"scepter.3.a0":{"n":"หยาดน้ำค้างศักดิ์สิทธิ์","t":"heal","g":3,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"h","ct":"h_hot","ef":{}},"scepter.3.a1":{"n":"โล่แห่งศรัทธา","t":"guard","g":3,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"g","ct":"h_prt","ef":{}},"scepter.3.sb":{"n":"พรแห่งรุ่งอรุณ","t":"buff","g":3,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"b","ct":"h_bls","ef":{}},"scepter.3.tb":{"n":"ม่านแสงคุ้มทีม","t":"guard","g":3,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"g","ct":"h_mbar","ef":{}},"scepter.4.a0":{"n":"บทสวดฟื้นฟูหมู่","t":"heal","g":4,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"h","ct":"h_mh","ef":{}},"scepter.4.a1":{"n":"ปีกพิทักษ์ชีวิต","t":"guard","g":4,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"g","ct":"h_wd","ef":{}},"scepter.4.sb":{"n":"ระฆังเร่งจังหวะ","t":"buff","g":4,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"b","ct":"h_hst","ef":{}},"scepter.4.tb":{"n":"ตราแสงแผดเผา","t":"dot","g":4,"wt":"scepter","sub":null,"role":"atk","h":1,"cd":3,"k":0.5,"ef":{"p":0.3}},"scepter.5.a0":{"n":"พรเยียวยาลึก","t":"heal","g":5,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"h","ct":"h_sh","ef":{}},"scepter.5.a1":{"n":"เกราะแสงสวรรค์","t":"guard","g":5,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"g","ct":"h_bar","ef":{}},"scepter.5.sb":{"n":"น้ำมนต์ชำระล้าง","t":"heal","g":5,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"h","ct":"h_cl","ef":{}},"scepter.5.tb":{"n":"คำอวยพรนักรบ","t":"buff","g":5,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"b","ct":"h_atk","ef":{}},"scepter.6.a0":{"n":"น้ำพุแห่งชีวิต","t":"heal","g":6,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"h","ct":"h_rg","ef":{}},"scepter.6.a1":{"n":"กำแพงศรัทธา","t":"guard","g":6,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"g","ct":"h_def","ef":{}},"scepter.6.sb":{"n":"แสงคืนวิญญาณ","t":"buff","g":6,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"b","ct":"h_mana","ef":{}},"scepter.6.tb":{"n":"หอกแสงตัดสิน","t":"single","g":6,"wt":"scepter","sub":null,"role":"atk","h":1,"cd":2,"k":0.65,"ef":{}},"scepter.7.a0":{"n":"บทเพลงแห่งการฟื้นคืน","t":"heal","g":7,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"h","ct":"h_mh","ef":{}},"scepter.7.a1":{"n":"คำสาบานไม่ให้ใครตาย","t":"guard","g":7,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"g","ct":"h_wd","ef":{}},"scepter.7.sb":{"n":"พรเทพธิดา","t":"buff","g":7,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"b","ct":"h_bls","ef":{}},"scepter.7.tb":{"n":"แสงพิพากษา","t":"aoe","g":7,"wt":"scepter","sub":null,"role":"atk","h":1,"cd":3,"k":0.6,"ef":{}},"scepter.8.a0":{"n":"สัมผัสแห่งปาฏิหาริย์","t":"heal","g":8,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"h","ct":"h_sh","ef":{}},"scepter.8.a1":{"n":"ม่านศักดิ์สิทธิ์คุ้มทัพ","t":"guard","g":8,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"g","ct":"h_mbar","ef":{}},"scepter.8.sb":{"n":"ปราการศรัทธา","t":"guard","g":8,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"g","ct":"h_prt","ef":{}},"scepter.8.tb":{"n":"ระฆังสวรรค์","t":"buff","g":8,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":5,"k":0,"kind":"b","ct":"h_hst","ef":{}},"scepter.9.a0":{"n":"ฝนพรแห่งชีวิต","t":"heal","g":9,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"h","ct":"h_rg","ef":{}},"scepter.9.a1":{"n":"ต้นไม้แห่งชีวิตในใจ","t":"heal","g":9,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"h","ct":"h_hot","ef":{}},"scepter.9.sb":{"n":"แสงล้างคำสาป","t":"heal","g":9,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":3,"k":0,"kind":"h","ct":"h_cl","ef":{}},"scepter.9.tb":{"n":"ลำแสงไถ่บาป","t":"single","g":9,"wt":"scepter","sub":null,"role":"atk","h":1,"cd":2,"k":0.7,"ef":{}},"scepter.10.a0":{"n":"ปาฏิหาริย์ฟื้นคืนชีพ","t":"heal","g":10,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"h","ct":"h_rv","ef":{}},"scepter.10.a1":{"n":"อ้อมกอดเทพธิดา","t":"heal","g":10,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":4,"k":0,"kind":"h","ct":"h_mh","ef":{}},"scepter.10.sb":{"n":"พันธสัญญาแห่งชีวิต","t":"guard","g":10,"wt":"scepter","sub":null,"role":"cls","h":1,"cd":6,"k":0,"kind":"g","ct":"h_wdall","ef":{}},"scepter.10.tb":{"n":"อรุณแห่งการพิพากษา","t":"aoe","g":10,"wt":"scepter","sub":null,"role":"atk","h":1,"cd":3,"k":0.65,"ef":{}}});
  // Tower gear encodes the gun family relative to 1050, not relative to the gacha offset.
  const gunFamily7=it=>{const v=it?.wv|0;if(v>=1050&&v<1300)return ((v-1050)%4+4)%4;if(Number.isInteger(it?.sub)&&it.sub>=0&&it.sub<=3)return it.sub;return ((v>=50?v-50:v)%4+4)%4;};
  const VIS_SLOTS8=['w','a','hd','pt','bt','bl','n','r','e','b','c'];
  function itemVisual8(it){if(!it||!['w','a','c','hd'].includes(it.k))return null;const o={k:it.k,g:clamp(it.g|0,0,10)};
    for(const key of ['n','wt','at','ct','tw'])if(typeof it[key]==='string')o[key]=it[key].slice(0,key==='n'?100:40);
    for(const key of ['wv','sub','twZ','twT','gw','gg','sp','up'])if(Number.isFinite(+it[key])&&it[key]!=null)o[key]=Math.trunc(+it[key]);
    if(it.k==='w'&&it.wt==='gun')o.sub=gunFamily7(it);const af=AX.normalize(it);if(af!==undefined)o.ax60=af;
    return o;
  }
  // Inventory IDs are resolved against the server-validated save; never copy arbitrary
  // client supplied embedded inventory objects or leak item IDs/hidden roll/stat data.
  function equipVisual8(h,inv){const out={},seen=new Set();for(const k of VIS_SLOTS8){const ref=h.eqp?.[k]??(k==='hd'?h.eqp?.h:null);if(ref==null)continue;const id=typeof ref==='object'?ref.id:ref;const it=inv.find(x=>x&&x.id===id);
    if(!it||seen.has(it.id))continue;const valid=k==='w'?it.k==='w':k==='a'?it.k==='a'&&!['hat','pants','boots'].includes(it.at):k==='hd'?(it.k==='a'&&it.at==='hat'||it.k==='hd'):k==='pt'?it.k==='a'&&it.at==='pants':k==='bt'?it.k==='a'&&it.at==='boots':it.k==='c';
    if(valid){out[k]=itemVisual8(it);seen.add(it.id);}}
    return out;
  }
  const newBag7=()=>({hp:5,mp:5,food:5});
  const SKMEANS7=AX.SKILL.means(SKILL_CATALOG7);
  function realSkillList7(h,weapon){
    return (Array.isArray(h.sks)?h.sks:[]).filter(s=>s&&s.eq).slice(0,5).flatMap(s=>{
      const C=s.ck?SKILL_CATALOG7[s.ck]:null;
      if(s.ck&&(!C||C.wt!==h.wp||(!weapon&&C.wt!=='fist')||(weapon&&weapon.wt!==C.wt)||(C.sub!=null&&gunFamily7(weapon)!==C.sub)))return [];
      if(!s.ck&&s.wt&&s.wt!=='any'&&s.wt!==h.wp)return [];
      const t=C?.t||s.t||'single',g=C?.g??clamp(s.g|0,0,10);
      if(!['single','multi','pierce','burst','aoe','dot','exec','line','heal','buff','guard','sbuff'].includes(t))return [];
      const lv=clamp(s.lv|0||1,1,10),aw=!!s.aw;
      return [{ck:C?.ck||s.ck||null,n:String(C?.n||s.n||'สกิล').slice(0,60),t,g,lv,
        h:clamp(C?.h||s.h|0||1,1,18),cd:clamp(num(C?.cd??s.cd)||4,1,18),d:C?AX.SKILL.rawD(C,lv,aw,SKMEANS7):clamp(num(s.d)||(120+g*18),60,480),
        ct:C?.ct||null,kind:C?.kind||null,role:C?.role||null,ef:C?.ef||{},aw:!!s.aw}];
    });
  }
  function demoSkills7(wp,sub,i){
    const pk=wp==='gun'?'gun'+sub:wp,grade=clamp(3+(i%5),0,10),keys=['a0','a1','sb','tb','c'+(i%2)].map(k=>pk+'.'+grade+'.'+k);
    return keys.filter(k=>SKILL_CATALOG7[k]).map(k=>{const c=SKILL_CATALOG7[k];return{ck:k,n:c.n,t:c.t,g:c.g,lv:8,h:c.h,cd:c.cd,d:120+c.g*18,eq:1,wt:c.wt,sub:c.sub};});
  }
  function combatLookup7(sim,id){return id==null?null:typeof sim._combatLookup==='function'?sim._combatLookup(id):sim.units.find(u=>u.id===id);}
  function visibleEnemies7(sim,u,range){
    const H=sim.grid.query(u.x,u.y,range).filter(e=>e.side!==u.side&&!e.dead&&!e.retreated&&sim.fow[u.side]?.has(e.id));
    if(typeof sim._npcDetect==='function')for(const e of sim.npcs||[])if(e&&!e.dead&&Math.hypot(e.x-u.x,e.y-u.y)<=range&&!H.some(h=>h.id===e.id)&&sim._npcDetect(u.side,e.x,e.y))H.push(e);
    return H;
  }
  function nightFactor7(elapsed){const t=((Math.max(0,elapsed||0)%420)+420)%420,smooth=x=>x*x*(3-2*x);return t<120?0:t<180?smooth((t-120)/60):t<330?1:t<390?1-smooth((t-330)/60):0;}
  function lightRadius7(p){const a=ChoirAtlas[p.id];return a?.light?({lamp0:65,brazier0:80,fire0:95}[p.id]||65)*clamp((p.sc||2.1)/2.1,.7,1.4):0;}
  const lightCache7=new WeakMap();
  function lightNear7(map,u){let lights=lightCache7.get(map);if(!lights){lights=(map.props||[]).filter(p=>ChoirAtlas[p.id]?.light).map(p=>{const a=ChoirAtlas[p.id];return {x:p.x+(a.light[0]-a.pivot[0])*p.sc,y:p.y+(a.light[1]-a.pivot[1])*p.sc,r:lightRadius7(p)}});lightCache7.set(map,lights);}
    let lit=0;for(const p of lights){const d=Math.hypot(u.x-p.x,u.y-p.y);if(d<p.r&&hasLOS(map,u.x,u.y,p.x,p.y))lit=Math.max(lit,1-d/p.r);}return lit;}
  function updateDayNight7(sim,u,factor){if(u.isNpc)return;const night=factor*.66>.3,phase=night?'night':'day',d=u.dayNight;
    if(d&&u.dayPhase7!==phase){const st=d[phase],guard=u.isGuard,old=Math.max(1,u.mx),mx=Math.max(120,Math.round(DGST.KH*(st.hp||900)*(guard?1.6:1)))+(u.auraAct8?.m?.hp||0);
      u.hp=Math.max(0,Math.min(mx,u.hp/old*mx));u.mx=mx;u.atk=Math.max(10,DGST.KA*((st.pa||0)+(st.ma||0))*(guard?.55:1));u.pa=st.pa;u.ma=st.ma;u.pdU=DGST.KA*(st.pd||40);u.mdU=DGST.KA*(st.md||40);u.atk+=u.auraAct8?.m?.atk||0;u.pdU+=u.auraAct8?.m?.pd||0;u.mdU+=u.auraAct8?.m?.md||0;u.dayPhase7=phase;}
    const assassin=u.cs==='assassin'&&(night||u.wx==='fog'),beast=u.race==='beast'&&(night||u.wx==='fog');
    u.nightFogStyle=night||u.wx==='fog';u.nightAtk7=(assassin&&u.styleV!==1?1.25:1)*(beast?1.12:1);
    const v=factor>.005?1-factor*(.32-.23*lightNear7(sim.map,u)):1;u.nightVision7=v;
    const info=[];if(assassin)info.push(u.styleV===1?'ลอบสังหาร +15% โจมตีโดยตรง':'ลอบสังหาร +25% โจมตี');if(beast)info.push('เผ่าสัตว์ +12% โจมตี');
    const talent=night?d?.nightTalent:d?.dayTalent,other=night?d?.dayTalent:d?.nightTalent;
    if(talent)info.push('พรสวรรค์ '+(night?'กลางคืน':'กลางวัน')+' +'+Math.round(talent*100)+' จุด% ค่าสถานะ');
    if(other&&!talent)info.push('หมดโบนัสพรสวรรค์ '+(night?'กลางวัน':'กลางคืน'));
    if(factor>.02)info.push('ระยะมองเห็น −'+Math.round((1-v)*100)+'%');
    u.nightInfo7=info.join(' · ');u.nightGood7=assassin||beast||!!talent;u.nightBad7=factor>.02||!!(other&&!talent);
  }
  const alive7=a=>a&&!a.dead&&!a.retreated&&a.hp>0;
  const hurt7=a=>a.hp/Math.max(1,a.mx);
  const skillNear7=(a,b,r)=>Math.hypot(a.x-b.x,a.y-b.y)<=r;
  const statusLabels7=Object.freeze({aura8:'ออร่าทำงาน',confuse8:'สับสนจากออร่า',curse8:'คำสาปออร่า',nightup:'ได้เปรียบจากเวลา/หมอก',nightdown:'การมองเห็นหรือโบนัสลดลง',dot:'ความเสียหายต่อเนื่อง',atk:'พลังโจมตีเพิ่ม',def:'ป้องกันเพิ่ม',spd:'โจมตีเร็วขึ้น',hot:'ฟื้น HP ต่อเนื่อง',shd:'โล่ดูดซับ',ward:'พิทักษ์กันล้มหนึ่งครั้ง',prt:'ลดดาเมจที่ได้รับ',crit:'เพิ่มโอกาสคริติคอล',ls:'ดูดเลือด',rage:'คลั่งสงคราม',awk:'ตื่นรู้',poi:'พิษ',bld:'เลือดไหล',slw:'เคลื่อนที่ช้าลง',para:'อัมพาต',ddown:'เกราะแตก / รับดาเมจเพิ่ม',stun:'มึนงง',burn:'ไฟไหม้',weak:'พลังโจมตีลด',mark:'ถูกทำเครื่องหมาย',fear:'ขวัญเสีย',hide:'ซ่อนตัว',safe:'คุ้มครองเกิดใหม่',taunt:'ถูกยั่วยุ',cover:'มีผู้รับการโจมตีแทน',recover:'ฟื้นพลังที่ฐาน',drink:'กำลังดื่มยา',food:'กำลังกินเสบียง',cast:'กำลังร่ายสกิล'});
  // Compact, deterministic, visible-only HUD state. Quantize duration so 20Hz simulation does not spam packets.
  function statusList7(u,now){
    if(!alive7(u))return [];const out=[],add=(k,v,max=0)=>{if(!(v>0))return;out.push([k,max?Math.max(1,Math.min(10,Math.ceil(v/max*10))):0,max?Math.ceil(v):0]);};
    const abs=k=>Math.max(0,num(u[k])-now);
    add('atk',Math.max(num(u.bf),num(u.blsA),abs('sba')),10);
    add('def',Math.max(num(u.gd),num(u.blsD),abs('sbd')),10);
    add('spd',u.asb,8);add('hot',u.hot,8);
    if((u.shield||0)>0||(u.hshd||0)>0)add('shd',u.shield>0?1:abs('hshT'),u.shield>0?0:10);
    add('ward',abs('hwd'),12);add('prt',abs('hprt'),8);add('crit',Math.max(abs('sbc'),abs('aimT')),10);
    add('ls',abs('sbl'),10);add('rage',abs('bsk'),10);
    if(u.awk)add('awk',1);add('poi',u.poi,5);add('bld',u.bld,5);add('slw',Math.max(u.slw||0,(u._ssSlowUntil||0)-now),4);add('para',u.para,2);add('burn',u.burn,4);add('weak',u.wk,6);add('ddown',abs('armorBreakUntil'),6);add('mark',abs('mk'),6);
    if(u.rout)add('fear',1);if(u.stealthed)add('hide',1);add('safe',abs('protectedUntil'),4);add('taunt',abs('tauntUntil'),4);add('cover',abs('covUntil'),4);
    if(u.recovering)add('recover',1);if(u.nightGood7)add('nightup',1);if(u.nightBad7)add('nightdown',1);add('dot',Math.max(0,...(u.dots7||[]).map(d=>d.until-now)),4);
    if(u.auraAct8)add('aura8',u.auraAct8.until-now,Math.max(1,u.auraAct8.until-u.auraAct8.start));
    if(u.auraConfuseUntil8>now)add('confuse8',u.auraConfuseUntil8-now,10);if(u.auraCurseUntil8>now)add('curse8',u.auraCurseUntil8-now,3);if(u.auraShield8>0&&!u.shield&&!u.hshd)add('shd',1);
    if(u.use7)add(u.use7.kind==='food'?'food':'drink',u.use7.until-now,u.use7.duration);
    if(u.cast7)add('cast',u.cast7.until-now,u.cast7.duration);
    return out;
  }
  const packStatus7=(u,now)=>statusList7(u,now).map(([k,f,t])=>k+':'+f+':'+t).join('|');
  function unpackStatus7(v){return String(v||'').split('|').filter(Boolean).map(s=>{const [k,f,t]=s.split(':');return [k,+f||0,+t||0]});}
  function computeAuthoritativeSnapshot(saveObj, heroId, guildDoc, uid, opts) {
    if (!saveObj || !Array.isArray(saveObj.h)) return null;
    const h = saveObj.h.find(x => x && Number(x.id) === Number(heroId) && !x.dead);
    if (!h) return null;

    const r = clamp(h.r | 0, 0, 9);
    const lv = clamp(h.lv | 0 || 1, 1, 100);
    const star = clamp(h.star | 0 || 1, 1, 5);
    const [a0, b0, c0, d0] = B95_BANDS[r];
    const seedX = fnv1a('H/' + (h.birth95 ?? h.id ?? 0) + '/' + (h.m0 ?? h.m ?? 1));
    const atk0 = b95Roll(seedX, 1, a0, b0);
    const dual = !!h.dual;
    const wp = h.wp || 'sword';
    const mag = !dual && (h.cs === 'magic' || ['staff', 'scepter', 'tome'].includes(wp));
    const origin = {
      pa: dual ? Math.ceil(atk0 / 2) : mag ? 0 : atk0,
      ma: dual ? Math.floor(atk0 / 2) : mag ? atk0 : 0,
      pd: b95Roll(seedX, 2, c0, d0),
      md: b95Roll(seedX, 3, c0, d0),
      hp: b95Roll(seedX, 4, 58 + 28 * r, 77 + 31 * r)
    };
    const raw = { ...origin };
    const pct = { pa: 0, ma: 0, pd: 0, md: 0, hp: 0 };
    const lvPct = (lv - 1) * B95_GROWTH[r];
    const aw = Array.isArray(h.awk) ? h.awk.length : (h.aw | 0);
    let all = lvPct + 8 * clamp(aw, 0, 3) + 6 * Math.max(0, h.elx | 0) + num(h.perm95) + (STARM[star - 1] - 1) * 100;

    // Guild level (+1%/lv) & personal Guild Skills (GSK)
    const gLv = guildDoc ? clamp(guildDoc.lv | 0 || 1, 1, 10) : 0;
    pct.pa += gLv; pct.ma += gLv;
    const combatMods = { crit: 5, cdmg: 50, dodge: 0, parry: 0, aspd: 0, hrec: 0, cdr: 0, ppen: 0, mpen: 0, regen: 0 };
    const elRes = { poi: 0, fire: 0, cold: 0, bld: 0, stun: 0, fear: 0 };
    const mem = guildDoc && guildDoc.members && uid ? guildDoc.members[uid] : null;
    if (mem && mem.sk && typeof mem.sk === 'object') {
      for (const [k, def] of Object.entries(GSK_STEP)) {
        const slv = clamp(mem.sk[k] | 0, 0, 5);
        if (!slv) continue;
        const val = rd(slv * def[2]);
        if (def[0] === 'stat') {
          const mapK = { patk: 'pa', matk: 'ma', hp: 'hp', pdef: 'pd', mdef: 'md' }[def[1]];
          if (mapK) pct[mapK] += val;
        } else if (def[0] === 'all') all += val;
        else if (def[0] === 'res' && combatMods[def[1]] != null) combatMods[def[1]] += val;
        else if (def[0] === 'elres' && elRes[def[1]] != null) elRes[def[1]] += val / 100;
        else if (def[0] === 'pen') { combatMods.ppen += val / 100; combatMods.mpen += val / 100; }
      }
    }

    // Validate all equipped gear across 10 slots from authoritative save.inv
    const inv = Array.isArray(saveObj.inv) ? saveObj.inv : [];
    const ax60=AX.aggregate(h,id=>inv.find(it=>it&&it.id===id));
    const seen = new Set();
    let weapon = null, armor = null, helm = null;
    const gearSummary = [];
    for (const [slot, iid] of Object.entries(h.eqp || {})) {
      if (iid == null) continue;
      const it = inv.find(x => x && x.id === iid);
      if (!it || seen.has(it.id)) continue;
      seen.add(it.id);
      if (it.k === 'w') weapon = it;
      else if (slot === 'a' || (it.k === 'a' && !armor)) armor = it;
      else if (slot === 'h') helm = it;
      const f = b95Flat(it, 0);
      raw.pa += f.pa; raw.ma += f.ma; raw.pd += f.pd; raw.md += f.md; raw.hp += f.hp;
      if (f.atk) {
        if (dual) { raw.pa += Math.floor((f.atk + 1) / 2); raw.ma += f.atk - Math.floor((f.atk + 1) / 2); }
        else raw[origin.ma ? 'ma' : 'pa'] += f.atk;
      }
      if (Array.isArray(it.r22)) {
        for (const rn of it.r22) {
          if (!rn || typeof rn !== 'object') continue;
          const v = num(rn.v);
          if (rn.t === 'patk') pct.pa += v;
          else if (rn.t === 'matk') pct.ma += v;
          else if (rn.t === 'pdef') pct.pd += v;
          else if (rn.t === 'mdef') pct.md += v;
          else if (rn.t === 'hp') pct.hp += v;
          else if (rn.t === 'crit') combatMods.crit += v;
          else if (rn.t === 'dodge') combatMods.dodge += v;
          else if (rn.t === 'parry') combatMods.parry += v;
        }
      }
      if (!Object.prototype.hasOwnProperty.call(it,"ax60") && it.rp && it.rp.k) {
        if (combatMods[it.rp.k] != null) combatMods[it.rp.k] += num(it.rp.v);
        else if (elRes[it.rp.k] != null) elRes[it.rp.k] += num(it.rp.v) / 100;
      }
      gearSummary.push({ slot, id: it.id, roll: it.roll95 ?? it.id, k: it.k, wt: it.wt || null, wv: it.wv ?? 0, g: it.g | 0, up: it.up | 0, tw: it.tw || null, ...(Object.prototype.hasOwnProperty.call(it,"ax60")?{ax60:AX.normalize(it)}:{}) });
    }

    // Weapon value, mastery & SRFX 15 passives
    const srfx = computeSRFX(weapon);
    if (srfx.dodge) combatMods.dodge += srfx.dodge.v;
    if (srfx.regen) combatMods.regen += srfx.regen.v;
    if (weapon) {
      const wv = b95WeaponValue(weapon);
      pct.pa += wv; pct.ma += wv;
      if (weapon.wt === wp) { pct.pa += 2 * clamp(h.wg | 0, 0, 6); pct.ma += 2 * clamp(h.wg | 0, 0, 6); }
    } else if (wp === 'fist') {
      pct.pa += 2 * clamp(h.wg | 0, 0, 6); pct.ma += 2 * clamp(h.wg | 0, 0, 6);
    }
    if (h.sk === 'warrior' || h.sk === 'mage') {
      const sb = 2 * (1 + clamp(h.sg | 0, 0, 6));
      pct.pa += sb; pct.ma += sb;
    }

    // Pet companion bonus (authoritative from save.pets)
    let petSnap = null;
    if (h.pet != null && Array.isArray(saveObj.pets)) {
      const pt = saveObj.pets.find(p => p && p.id === h.pet);
      if (pt) {
        const pg = clamp(pt.g | 0, 0, 9);
        all += (pg + 1) * 1.6;
        petSnap = { id: pt.id, k: pt.k, g: pg, n: pt.n || pt.k };
      }
    }

    // Equipped aura uses the game's actual S.au22.own and h.au type.
    const auraSnap=equippedAura8(saveObj,h);

    // Trait & Combat Style role modifiers (exact index.html L1729, L1734)
    const trMul = (TR_CBT[h.tr] || 1) - 1;
    pct.pa += trMul * 100; pct.ma += trMul * 100;
    const roleMod = AX.STYLE.role(h.cs);
    if (roleMod) { pct.pa += roleMod[0]; pct.ma += roleMod[0]; pct.hp += roleMod[1]; pct.pd += roleMod[2]; pct.md += roleMod[3]; }

    const calculation=calculateGameB95(saveObj,h,guildDoc,uid,opts);
    const st=calculation.stats;
    if(ax60.maxhp){for(const v of [st,calculation.dayNight.day,calculation.dayNight.night]){v.hp=AX.max(v.hp,ax60,'maxhp');v.tp=Math.max(1,Math.round(2.4*(v.pa+v.ma)+v.hp*.25/1.15+.30*(v.pd+v.md)));}}
    for(const k of ['crit','cdmg','dodge','parry','aspd','hrec','cdr','regen','boss','bdmg']){
      if(ax60[k])combatMods[k]=Math.min(Math.max(combatMods[k]||0,AX.D[k].cap),num(combatMods[k])+ax60[k]);
    }
    for(const k in elRes)if(ax60[k])elRes[k]=Math.min(AX.D[k].cap/100,elRes[k]+ax60[k]/100);

    // Apply the current Tower's SKOK weapon/proficiency checks; no synthetic skill on a real hero.
    const sks=realSkillList7(h,weapon);

    // Intra-account real relationships ONLY (never fabricated cross-account)
    const rels = {};
    if (saveObj.rel && typeof saveObj.rel === 'object') {
      for (const [k, v] of Object.entries(saveObj.rel)) {
        const parts = k.split('-').map(Number);
        if (parts[0] === h.id || parts[1] === h.id) rels[parts[0] === h.id ? parts[1] : parts[0]] = v;
      }
    }

    const eqWp = weapon ? weapon.wt : wp;
    const gunSub = eqWp === 'gun' ? gunFamily7(weapon||h) : 0;
    const aspd = eqWp === 'gun' ? GUNS[gunSub] : (ASPD[eqWp] || 0.8);

    // Enforce exact DGPRY / PEN caps
    combatMods.crit = clamp(combatMods.crit, 0, 75);
    combatMods.dodge = clamp(combatMods.dodge, 0, 40);
    combatMods.parry = clamp(combatMods.parry, 0, 45);
    combatMods.ppen = clamp(combatMods.ppen, 0, 0.6);
    combatMods.mpen = clamp(combatMods.mpen, 0, 0.6);
    for (const rk in elRes) elRes[rk] = clamp(elRes[rk], 0, 0.75);

    const eqv8=equipVisual8(h,inv);const fashionVisual8=fashionRuneBonus13(saveObj,h,{},[],[],(hero,slot)=>inv.find(it=>it&&it.id===hero.eqp?.[slot]),opts,true);
    const snapshot = {
      v: 4, // Arena-parity + Guild War full snapshot
      id: h.id, n: String(h.n || 'ฮีโร่').slice(0, 20),
      r, lv, star,
      tr: TR_CBT[h.tr] ? h.tr : 'calm',
      loy: clamp(num(h.loy ?? 65), 0, 100),
      wp: eqWp, wt97: weapon?eqWp:wp==='fist'?'fist':null, baseWp: wp,
      wv: weapon ? (weapon.wv | 0) : (h.wv | 0),
      wgl: weapon ? (weapon.g | 0) : -1,
      wtw: weapon ? (weapon.tw || null) : null,
      weaponVisual:eqv8.w||null, arm:eqv8.a||null,hlm:eqv8.hd||null,eqv8,...(Object.keys(fashionVisual8).length?{fashionVisual8}:{}),visualAge8:h.age!=null&&Number.isFinite(+h.age)?+h.age:null,visualAw8:clamp(h.aw|0||aw,0,3),
      gunSub, aspd,
      cs: h.cs || 'rush', styleV:1, sk: h.sk || 'none',
      race: h.race || (h.look && h.look.race) || 'human',
      elm: h.elm && ELK.includes(h.elm) ? h.elm : ELK[Math.abs((h.id | 0) * 2654435761 >>> 0) % 8],
      look: h.look || null,
      st, auraRaw8:calculation.detail.raw, dayNight:calculation.dayNight, mods: combatMods, elRes, fx: srfx, sks, pet: petSnap, aura: auraSnap,
      ...(Object.keys(ax60).length?{ax60}:{}),...(gearSummary.some(x=>Object.prototype.hasOwnProperty.call(x,"ax60"))?{axSchema60:1}:{}),
      gearCount: gearSummary.length,
      intraRels: rels,
      trauma: Array.isArray(h.fx) ? h.fx.filter(e => e && /^tr_/.test(e.k)).map(e => e.k) : []
    };

    return {
      snapshot,
      heroPower: st.tp,
      statAudit: calculation.detail,
      gearFingerprintData: gearSummary.sort((a, b) => a.id - b.id)
    };
  }

  // ---------- 5. Grand Battlefield 20v20 Map (4800 x 3200), Terrain Grid, A* & LOS ----------
const ChoirAtlas={"keep_tide":{"w":96,"h":116,"pivot":[48,114],"scale":3,"collision":[{"x":0,"y":0,"rx":39,"ry":11}],"layer":"depth","x":1,"y":1},"keep_blood":{"w":96,"h":116,"pivot":[48,114],"scale":3,"collision":[{"x":0,"y":0,"rx":39,"ry":11}],"layer":"depth","x":99,"y":1},"keep_verdigris":{"w":96,"h":116,"pivot":[48,114],"scale":3,"collision":[{"x":0,"y":0,"rx":39,"ry":11}],"layer":"depth","x":197,"y":1},"tower_tide":{"w":40,"h":86,"pivot":[20,84],"scale":3,"collision":[{"x":0,"y":0,"rx":12,"ry":6}],"layer":"depth","x":295,"y":1},"tower_blood":{"w":40,"h":86,"pivot":[20,84],"scale":3,"collision":[{"x":0,"y":0,"rx":12,"ry":6}],"layer":"depth","x":337,"y":1},"tower_verdigris":{"w":40,"h":86,"pivot":[20,84],"scale":3,"collision":[{"x":0,"y":0,"rx":12,"ry":6}],"layer":"depth","x":379,"y":1},"tree0":{"w":52,"h":74,"pivot":[26,72],"scale":3,"collision":[{"x":0,"y":0,"rx":5,"ry":4}],"layer":"depth","x":421,"y":1},"tree1":{"w":52,"h":74,"pivot":[26,72],"scale":3,"collision":[{"x":0,"y":0,"rx":5,"ry":4}],"layer":"depth","x":1,"y":119},"tree2":{"w":52,"h":74,"pivot":[26,72],"scale":3,"collision":[{"x":0,"y":0,"rx":5,"ry":4}],"layer":"depth","x":55,"y":119},"tree3":{"w":52,"h":74,"pivot":[26,72],"scale":3,"collision":[{"x":0,"y":0,"rx":5,"ry":4}],"layer":"depth","x":109,"y":119},"tree4":{"w":52,"h":74,"pivot":[26,72],"scale":3,"collision":[{"x":0,"y":0,"rx":5,"ry":4}],"layer":"depth","x":163,"y":119},"tree5":{"w":52,"h":74,"pivot":[26,72],"scale":3,"collision":[{"x":0,"y":0,"rx":5,"ry":4}],"layer":"depth","x":217,"y":119},"tree6":{"w":52,"h":74,"pivot":[26,72],"scale":3,"collision":[{"x":0,"y":0,"rx":5,"ry":4}],"layer":"depth","x":271,"y":119},"tree7":{"w":52,"h":74,"pivot":[26,72],"scale":3,"collision":[{"x":0,"y":0,"rx":5,"ry":4}],"layer":"depth","x":325,"y":119},"tree8":{"w":52,"h":74,"pivot":[26,72],"scale":3,"collision":[{"x":0,"y":0,"rx":5,"ry":4}],"layer":"depth","x":379,"y":119},"tree9":{"w":52,"h":74,"pivot":[26,72],"scale":3,"collision":[{"x":0,"y":0,"rx":5,"ry":4}],"layer":"depth","x":433,"y":119},"tree10":{"w":52,"h":74,"pivot":[26,72],"scale":3,"collision":[{"x":0,"y":0,"rx":5,"ry":4}],"layer":"depth","x":1,"y":195},"tree11":{"w":52,"h":74,"pivot":[26,72],"scale":3,"collision":[{"x":0,"y":0,"rx":5,"ry":4}],"layer":"depth","x":55,"y":195},"tree12":{"w":52,"h":74,"pivot":[26,72],"scale":3,"collision":[{"x":0,"y":0,"rx":5,"ry":4}],"layer":"depth","x":109,"y":195},"tree13":{"w":52,"h":74,"pivot":[26,72],"scale":3,"collision":[{"x":0,"y":0,"rx":5,"ry":4}],"layer":"depth","x":163,"y":195},"tree14":{"w":52,"h":74,"pivot":[26,72],"scale":3,"collision":[{"x":0,"y":0,"rx":5,"ry":4}],"layer":"depth","x":217,"y":195},"tree15":{"w":52,"h":74,"pivot":[26,72],"scale":3,"collision":[{"x":0,"y":0,"rx":5,"ry":4}],"layer":"depth","x":271,"y":195},"gate":{"w":80,"h":66,"pivot":[40,64],"scale":3,"collision":[{"x":-31,"y":0,"rx":8,"ry":5},{"x":31,"y":0,"rx":8,"ry":5}],"layer":"depth","x":325,"y":195},"bridge_wood":{"w":32,"h":64,"pivot":[16,32],"scale":3,"collision":[{"x":0,"y":-29,"rx":16,"ry":3},{"x":0,"y":29,"rx":16,"ry":3}],"layer":"ground","x":407,"y":195},"bridge_stone":{"w":32,"h":64,"pivot":[16,32],"scale":3,"collision":[{"x":0,"y":-29,"rx":16,"ry":3},{"x":0,"y":29,"rx":16,"ry":3}],"layer":"ground","x":441,"y":195},"bridge_ford":{"w":32,"h":64,"pivot":[16,32],"scale":3,"collision":[],"layer":"ground","x":475,"y":195},"shrine0":{"w":38,"h":56,"pivot":[19,54],"scale":3,"collision":[{"x":0,"y":0,"rx":14,"ry":6}],"layer":"depth","x":1,"y":271},"shrine1":{"w":38,"h":56,"pivot":[19,54],"scale":3,"collision":[{"x":0,"y":0,"rx":14,"ry":6}],"layer":"depth","x":41,"y":271},"shrine2":{"w":38,"h":56,"pivot":[19,54],"scale":3,"collision":[{"x":0,"y":0,"rx":14,"ry":6}],"layer":"depth","x":81,"y":271},"banner_tide":{"w":24,"h":45,"pivot":[6,42],"scale":3,"collision":[{"x":0,"y":0,"rx":2,"ry":2}],"layer":"depth","x":121,"y":271},"banner_blood":{"w":24,"h":45,"pivot":[6,42],"scale":3,"collision":[{"x":0,"y":0,"rx":2,"ry":2}],"layer":"depth","x":147,"y":271},"banner_verdigris":{"w":24,"h":45,"pivot":[6,42],"scale":3,"collision":[{"x":0,"y":0,"rx":2,"ry":2}],"layer":"depth","x":173,"y":271},"ruin0":{"w":32,"h":42,"pivot":[16,40],"scale":3,"collision":[{"x":0,"y":0,"rx":14,"ry":5}],"layer":"depth","x":199,"y":271},"ruin1":{"w":32,"h":42,"pivot":[16,40],"scale":3,"collision":[{"x":0,"y":0,"rx":14,"ry":5}],"layer":"depth","x":233,"y":271},"ruin2":{"w":32,"h":42,"pivot":[16,40],"scale":3,"collision":[{"x":0,"y":0,"rx":14,"ry":5}],"layer":"depth","x":267,"y":271},"lamp0":{"w":24,"h":42,"pivot":[12,40],"scale":3,"collision":[{"x":0,"y":0,"rx":4,"ry":3}],"layer":"depth","light":[12,9],"x":301,"y":271,"frames":[[301,271,24,42],[327,271,24,42],[353,271,24,42],[379,271,24,42]],"frameMs":145,"fallback":"lamp0"},"lamp1":{"w":24,"h":42,"pivot":[12,40],"scale":3,"collision":[{"x":0,"y":0,"rx":4,"ry":3}],"layer":"depth","light":[12,9],"x":327,"y":271},"lamp2":{"w":24,"h":42,"pivot":[12,40],"scale":3,"collision":[{"x":0,"y":0,"rx":4,"ry":3}],"layer":"depth","light":[12,9],"x":353,"y":271},"lamp3":{"w":24,"h":42,"pivot":[12,40],"scale":3,"collision":[{"x":0,"y":0,"rx":4,"ry":3}],"layer":"depth","light":[12,9],"x":379,"y":271},"brazier0":{"w":24,"h":42,"pivot":[12,40],"scale":3,"collision":[{"x":0,"y":0,"rx":4,"ry":3}],"layer":"depth","light":[12,19],"x":405,"y":271,"frames":[[405,271,24,42],[431,271,24,42],[457,271,24,42],[483,271,24,42]],"frameMs":145,"fallback":"brazier0"},"brazier1":{"w":24,"h":42,"pivot":[12,40],"scale":3,"collision":[{"x":0,"y":0,"rx":4,"ry":3}],"layer":"depth","light":[12,19],"x":431,"y":271},"brazier2":{"w":24,"h":42,"pivot":[12,40],"scale":3,"collision":[{"x":0,"y":0,"rx":4,"ry":3}],"layer":"depth","light":[12,19],"x":457,"y":271},"brazier3":{"w":24,"h":42,"pivot":[12,40],"scale":3,"collision":[{"x":0,"y":0,"rx":4,"ry":3}],"layer":"depth","light":[12,19],"x":483,"y":271},"fire0":{"w":24,"h":42,"pivot":[12,40],"scale":3,"collision":[{"x":0,"y":0,"rx":7,"ry":3}],"layer":"depth","light":[12,30],"x":1,"y":329,"frames":[[1,329,24,42],[27,329,24,42],[53,329,24,42],[79,329,24,42]],"frameMs":145,"fallback":"fire0"},"fire1":{"w":24,"h":42,"pivot":[12,40],"scale":3,"collision":[{"x":0,"y":0,"rx":7,"ry":3}],"layer":"depth","light":[12,30],"x":27,"y":329},"fire2":{"w":24,"h":42,"pivot":[12,40],"scale":3,"collision":[{"x":0,"y":0,"rx":7,"ry":3}],"layer":"depth","light":[12,30],"x":53,"y":329},"fire3":{"w":24,"h":42,"pivot":[12,40],"scale":3,"collision":[{"x":0,"y":0,"rx":7,"ry":3}],"layer":"depth","light":[12,30],"x":79,"y":329},"tent_tide":{"w":52,"h":40,"pivot":[26,38],"scale":3,"collision":[{"x":0,"y":0,"rx":21,"ry":8}],"layer":"depth","x":105,"y":329},"tent_blood":{"w":52,"h":40,"pivot":[26,38],"scale":3,"collision":[{"x":0,"y":0,"rx":21,"ry":8}],"layer":"depth","x":159,"y":329},"tent_verdigris":{"w":52,"h":40,"pivot":[26,38],"scale":3,"collision":[{"x":0,"y":0,"rx":21,"ry":8}],"layer":"depth","x":213,"y":329},"wall0":{"w":32,"h":34,"pivot":[16,32],"scale":3,"collision":[{"x":0,"y":0,"rx":16,"ry":4}],"layer":"depth","x":267,"y":329},"wall1":{"w":32,"h":34,"pivot":[16,32],"scale":3,"collision":[{"x":0,"y":0,"rx":16,"ry":4}],"layer":"depth","x":301,"y":329},"wall2":{"w":32,"h":34,"pivot":[16,32],"scale":3,"collision":[{"x":0,"y":0,"rx":16,"ry":4}],"layer":"depth","x":335,"y":329},"cart":{"w":44,"h":34,"pivot":[22,32],"scale":3,"collision":[{"x":0,"y":0,"rx":16,"ry":7}],"layer":"depth","x":369,"y":329},"cliff0":{"w":40,"h":32,"pivot":[20,30],"scale":3,"collision":[{"x":0,"y":0,"rx":19,"ry":7}],"layer":"depth","x":415,"y":329},"cliff1":{"w":40,"h":32,"pivot":[20,30],"scale":3,"collision":[{"x":0,"y":0,"rx":19,"ry":7}],"layer":"depth","x":457,"y":329},"cliff2":{"w":40,"h":32,"pivot":[20,30],"scale":3,"collision":[{"x":0,"y":0,"rx":19,"ry":7}],"layer":"depth","x":1,"y":373},"cliff3":{"w":40,"h":32,"pivot":[20,30],"scale":3,"collision":[{"x":0,"y":0,"rx":19,"ry":7}],"layer":"depth","x":43,"y":373},"cliff4":{"w":40,"h":32,"pivot":[20,30],"scale":3,"collision":[{"x":0,"y":0,"rx":19,"ry":7}],"layer":"depth","x":85,"y":373},"crates":{"w":34,"h":32,"pivot":[17,30],"scale":3,"collision":[{"x":0,"y":0,"rx":15,"ry":6}],"layer":"depth","x":127,"y":373},"grass":{"w":32,"h":32,"pivot":[16,16],"scale":3,"collision":[],"layer":"tile","x":163,"y":373},"moss":{"w":32,"h":32,"pivot":[16,16],"scale":3,"collision":[],"layer":"tile","x":197,"y":373},"road":{"w":32,"h":32,"pivot":[16,16],"scale":3,"collision":[],"layer":"tile","x":231,"y":373},"shore":{"w":32,"h":32,"pivot":[16,16],"scale":3,"collision":[],"layer":"tile","x":265,"y":373},"water":{"w":32,"h":32,"pivot":[16,16],"scale":3,"collision":[],"layer":"tile","x":299,"y":373},"cobbles":{"w":32,"h":32,"pivot":[16,16],"scale":3,"collision":[],"layer":"tile","x":333,"y":373},"shrub0":{"w":28,"h":21,"pivot":[14,19],"scale":3,"collision":[],"layer":"low","x":367,"y":373},"shrub1":{"w":28,"h":21,"pivot":[14,19],"scale":3,"collision":[],"layer":"low","x":397,"y":373},"shrub2":{"w":28,"h":21,"pivot":[14,19],"scale":3,"collision":[],"layer":"low","x":427,"y":373},"shrub3":{"w":28,"h":21,"pivot":[14,19],"scale":3,"collision":[],"layer":"low","x":457,"y":373},"shrub4":{"w":28,"h":21,"pivot":[14,19],"scale":3,"collision":[],"layer":"low","x":1,"y":407},"shrub5":{"w":28,"h":21,"pivot":[14,19],"scale":3,"collision":[],"layer":"low","x":31,"y":407},"shrub6":{"w":28,"h":21,"pivot":[14,19],"scale":3,"collision":[],"layer":"low","x":61,"y":407},"shrub7":{"w":28,"h":21,"pivot":[14,19],"scale":3,"collision":[],"layer":"low","x":91,"y":407},"shrub8":{"w":28,"h":21,"pivot":[14,19],"scale":3,"collision":[],"layer":"low","x":121,"y":407},"shrub9":{"w":28,"h":21,"pivot":[14,19],"scale":3,"collision":[],"layer":"low","x":151,"y":407},"shrub10":{"w":28,"h":21,"pivot":[14,19],"scale":3,"collision":[],"layer":"low","x":181,"y":407},"shrub11":{"w":28,"h":21,"pivot":[14,19],"scale":3,"collision":[],"layer":"low","x":211,"y":407},"shrub12":{"w":28,"h":21,"pivot":[14,19],"scale":3,"collision":[],"layer":"low","x":241,"y":407},"shrub13":{"w":28,"h":21,"pivot":[14,19],"scale":3,"collision":[],"layer":"low","x":271,"y":407},"shrub14":{"w":28,"h":21,"pivot":[14,19],"scale":3,"collision":[],"layer":"low","x":301,"y":407},"shrub15":{"w":28,"h":21,"pivot":[14,19],"scale":3,"collision":[],"layer":"low","x":331,"y":407},"rock0":{"w":24,"h":19,"pivot":[12,14],"scale":3,"collision":[{"x":0,"y":0,"rx":9,"ry":5}],"layer":"depth","x":361,"y":407},"rock1":{"w":24,"h":19,"pivot":[12,14],"scale":3,"collision":[{"x":0,"y":0,"rx":9,"ry":5}],"layer":"depth","x":387,"y":407},"rock2":{"w":24,"h":19,"pivot":[12,14],"scale":3,"collision":[{"x":0,"y":0,"rx":9,"ry":5}],"layer":"depth","x":413,"y":407},"rock3":{"w":24,"h":19,"pivot":[12,14],"scale":3,"collision":[{"x":0,"y":0,"rx":9,"ry":5}],"layer":"depth","x":439,"y":407},"rock4":{"w":24,"h":19,"pivot":[12,14],"scale":3,"collision":[{"x":0,"y":0,"rx":9,"ry":5}],"layer":"depth","x":465,"y":407},"plant0":{"w":15,"h":14,"pivot":[7,12],"scale":3,"collision":[],"layer":"low","x":491,"y":407},"plant1":{"w":15,"h":14,"pivot":[7,12],"scale":3,"collision":[],"layer":"low","x":1,"y":430},"plant2":{"w":15,"h":14,"pivot":[7,12],"scale":3,"collision":[],"layer":"low","x":18,"y":430}};
// Choir Reach • authoritative geometry. No DOM or simulation state.
const ChoirGeo=(()=>{
const atlas=typeof ChoirAtlas==='undefined'?require('./assets/atlas.js'):ChoirAtlas,clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
  const MAP_W = 4800, MAP_H = 3200, NAV_CELL = 40;
  const NAV_COLS = MAP_W / NAV_CELL;
  const NAV_ROWS = MAP_H / NAV_CELL;
  const navDirections=[[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]];
  const gwPropHash=(x,y,n=0)=>{let z=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(n+1,1442695041);z=Math.imul(z^(z>>>13),1274126177);return ((z^(z>>>16))>>>0)/4294967296;};
  function road6(points){
    // Round only corners, retain long straight bridge approaches.
    const out=[points[0]];
    for(let i=1;i<points.length-1;i++){const a=points[i-1],b=points[i],d=points[i+1],r=.19;
      const p=[b[0]+(a[0]-b[0])*r,b[1]+(a[1]-b[1])*r],q=[b[0]+(d[0]-b[0])*r,b[1]+(d[1]-b[1])*r];
      out.push(p);for(let t=1;t<=5;t++){const u=t/5,k=1-u;out.push([k*k*p[0]+2*k*u*b[0]+u*u*q[0],k*k*p[1]+2*k*u*b[1]+u*u*q[1]]);}
    }out.push(points.at(-1));return out;
  }
  function freePoint(map,x,y,b=null){
    const fit=(x,y)=>!pointBlocked(map,x,y,14)&&(!b||x>=b.x+28&&x<=b.x+b.w-28&&y>=b.y+28&&y<=b.y+b.h-28);
    if(fit(x,y))return {x,y};
    for(let r=14;r<=180;r+=14)for(let i=0;i<16;i++){const a=i*Math.PI/8,nx=x+Math.cos(a)*r,ny=y+Math.sin(a)*r;if(fit(nx,ny))return {x:nx,y:ny};}
    return null;
  }

  function zoneContains6(z,x,y){
    if(x<z.x||x>z.x+z.w||y<z.y||y>z.y+z.h)return false;
    if(!z.poly?.length)return true;let inside=false;
    for(let i=0,j=z.poly.length-1;i<z.poly.length;j=i++){const a=z.poly[i],b=z.poly[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;}
    return inside;
  }
  function weatherAtPoint(zones,x,y){for(let i=zones.length-1;i>=1;i--)if(zoneContains6(zones[i],x,y))return zones[i];return zones[0];}
  function terrainAt(map,x,y){
    if(pointBlocked(map,x,y,0))return 1;
    if(map.bridges.some(b=>crossContains6(b,x,y,0)))return 2;
    if(map.fords.some(b=>crossContains6(b,x,y,0)))return 4;
    if(map.forests.some(f=>forestContains6(f,x,y)))return 3;
    if(map.highGrounds.some(h=>inRect(h,x,y)))return 5;
    return 0;
  }
  function segIntersectsRect(x0, y0, x1, y1, r) {
    let t0 = 0, t1 = 1;
    const dx = x1 - x0, dy = y1 - y0;
    const checks = [[-dx, x0 - r.x], [dx, r.x + r.w - x0], [-dy, y0 - r.y], [dy, r.y + r.h - y0]];
    for (let k = 0; k < 4; k++) {
      const p = checks[k][0], q = checks[k][1];
      if (p === 0) { if (q < 0) return false; }
      else {
        const t = q / p;
        if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
        else { if (t < t0) return false; if (t < t1) t1 = t; }
      }
    }
    return t0 <= t1;
  }

  function hasLOS(map, x0, y0, x1, y1) {
    const lx=Math.min(x0,x1),hx=Math.max(x0,x1),ly=Math.min(y0,y1),hy=Math.max(y0,y1);
    for (let i = 0; i < map.walls.length; i++) {
      const w=map.walls[i];if(hx<w.x||lx>w.x+w.w||hy<w.y||ly>w.y+w.h)continue;
      if (segIntersectsRect(x0, y0, x1, y1, w)) return false;
    }
    return true;
  }

function rng32(n){return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)}
const mirror=([x,y])=>[4800-x,3200-y];
function channel(i,y){
 const t=i?3200-y:y;
 const x=1610+97*Math.sin(t/253)+61*Math.sin(t/443+.5)+24*Math.sin(t/94);
 return [i?4800-x+53*Math.cos(t/310)-17*Math.sin(t/113):x,95+13*Math.sin(t/169)+11*Math.cos(t/63)+6*Math.sin(t/27)]
}
function bank(x,y){let [mid,r]=channel(x>2400,y);return Math.abs(x-mid)-r}
function crossContains6(b,x,y,pad=0){return Math.abs(x-b.cx)<=b.half-pad&&Math.abs(y-b.cy)<=b.width/2-pad}
function waterBlocked(m,x,y,pad=0){if(Math.abs(x-(x>2400?3190:1610))>377+Math.max(0,pad)*1.45)return false;return bank(x,y)<=pad*1.45&&!m.crossings.some(b=>crossContains6(b,x,y,pad))}
function railBlocked6(m,x,y,pad=14){return m.bridges.some(b=>Math.abs(x-b.cx)<b.half+pad&&atlas.bridge_stone.collision.some(r=>Math.abs(y-b.cy-r.y*atlas.bridge_stone.scale)<=pad+r.ry*atlas.bridge_stone.scale))}
function forestContains6(f,x,y,p=0){let u=(x-f.x-f.w/2)/(f.w/2+p),v=(y-f.y-f.h/2)/(f.h/2+p);return u*u+v*v<1+.13*Math.sin(x/73+f.seed)+.11*Math.sin(y/56)}
function propsFootprints(p){return atlas[p.id].collision.map(b=>({x:p.x+b.x*p.sc,y:p.y+b.y*p.sc,rx:b.rx*p.sc,ry:b.ry*p.sc,rect:true}))}
function buildPropIndex(props){
 const I=new Map();
 for(let p of props)for(let b of propsFootprints(p))for(let x=Math.floor((b.x-b.rx-64)/128);x<=Math.floor((b.x+b.rx+64)/128);x++)for(let y=Math.floor((b.y-b.ry-64)/128);y<=Math.floor((b.y+b.ry+64)/128);y++){const k=x+','+y;if(!I.has(k))I.set(k,[]);I.get(k).push(b)}
 return I
}
function propBlocked(m,x,y,p=14){const list=p<=64?m.propIndex.get(Math.floor(x/128)+','+Math.floor(y/128)):m.props.flatMap(propsFootprints);return !!list?.some(q=>Math.abs(x-q.x)<=q.rx+p&&Math.abs(y-q.y)<=q.ry+p)}
const inRect=(q,x,y,p=0)=>x>=q.x-p&&x<=q.x+q.w+p&&y>=q.y-p&&y<=q.y+q.h+p;
function pointBlocked(m,x,y,p=14){return x<80||x>4720||y<80||y>3120||waterBlocked(m,x,y,p)||railBlocked6(m,x,y,p)||propBlocked(m,x,y,p)||m.walls.some(q=>inRect(q,x,y,p))}
// Conservative open-ground shortcut: only skip the original 5px samples when
// the segment bounding box cannot touch any water, rail, wall or indexed prop.
function walkClear(m,x,y,X,Y,p=14){
 const lx=Math.min(x,X),hx=Math.max(x,X),ly=Math.min(y,Y),hy=Math.max(y,Y),pad=377+Math.max(0,p)*1.45;
 if((hx-lx>40||hy-ly>40)&&p>=0&&p<=64&&lx>=80&&hx<=4720&&ly>=80&&hy<=3120&&
    (hx<1610-pad||lx>1610+pad)&&(hx<3190-pad||lx>3190+pad)){
   let maybe=false;
   for(const b of m.bridges){if(hx>=b.cx-b.half-p&&lx<=b.cx+b.half+p){maybe=true;break;}}
   if(!maybe)for(const w of m.walls){if(hx>=w.x-p&&lx<=w.x+w.w+p&&hy>=w.y-p&&ly<=w.y+w.h+p){maybe=true;break;}}
   if(!maybe){const seen=new Set();outer:for(let i=Math.floor(lx/128);i<=Math.floor(hx/128);i++)for(let j=Math.floor(ly/128);j<=Math.floor(hy/128);j++){
     const list=m.propIndex.get(i+','+j);if(!list)continue;for(const q of list){if(seen.has(q))continue;seen.add(q);
       const l=q.x-q.rx-p,r=q.x+q.rx+p,t=q.y-q.ry-p,b=q.y+q.ry+p;
       if(hx<l||lx>r||hy<t||ly>b)continue;
       if(segIntersectsRect(x,y,X,Y,{x:l,y:t,w:r-l,h:b-t})){maybe=true;break outer;}
     }
   }}
   if(!maybe)return true;
 }
 let steps=Math.max(1,Math.ceil(Math.hypot(X-x,Y-y)/5));for(let i=0;i<=steps;i++)if(pointBlocked(m,x+(X-x)*i/steps,y+(Y-y)*i/steps,p))return false;return true;
}
function region(id,name,wx,cx,cy,a,b,i){
 const poly=Array.from({length:52},(_,j)=>{let t=j*Math.PI/26,r=1+.096*Math.sin(3*t+i)+.064*Math.sin(5*t+i*2)+.031*Math.sin(9*t);return [Math.round(cx+a*Math.cos(t)*r),Math.round(cy+b*Math.sin(t)*r)]});
 const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);return {id,name,wx,x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y,blend:140,poly}
}
function segmentD(x,y,[a,b],[c,d]){let u=c-a,v=d-b,t=clamp(((x-a)*u+(y-b)*v)/(u*u+v*v||1),0,1);return Math.hypot(x-a-t*u,y-b-t*v)}
function createGrandBattlefieldMap(seed=29204){
 const rand=rng32(seed>>>0),R=n=>Math.floor(rand()*n),props=[],walls=[],roads=[],forests=[],highGrounds=[],bridges=[],fords=[],bases={};
 let specials=['fog','rain','storm','snow','blood'];for(let i=4;i;i--){let j=R(i+1);[specials[j],specials[i]]=[specials[i],specials[j]]}
 const weatherZones=[{id:'wz_center',name:'ลานระฆัง',wx:'clear',x:0,y:0,w:4800,h:3200,blend:160},...[
 ['wz_nwoods','สวนเถ้าถ่าน',2350,555,815,477],['wz_swoods','ป่าสนเพลิง',2430,2640,802,451],['wz_river','ร่องน้ำจันทร์',3220,1490,419,605],['wz_nwridge','ผาหินคราม',838,970,648,649],['wz_seridge','เนินโลหิต',4010,2260,611,654]].map(([id,name,...pos],i)=>region(id,name,specials[i],...pos,i))];
 const objectives=[
      { id: 'obj_center', name: 'ป้อมโบราณกลางสนาม', type: 'citadel',    x: 2420, y: 1580, r: 155, owner: null, cap: 0, ptsPerSec: 4 },
      { id: 'obj_nwatch', name: 'หอสังเกตการณ์เหนือ', type: 'watchtower', x: 2260, y: 580,  r: 120, owner: null, cap: 0, ptsPerSec: 2, visionR: 720 },
      { id: 'obj_swatch', name: 'หอสังเกตการณ์ใต้',   type: 'watchtower', x: 2540, y: 2620, r: 120, owner: null, cap: 0, ptsPerSec: 2, visionR: 720 },
      { id: 'obj_wsup',   name: 'จุดเสบียงตะวันตก',   type: 'supply',     x: 1100, y: 1260, r: 115, owner: null, cap: 0, ptsPerSec: 2 },
      { id: 'obj_esup',   name: 'จุดเสบียงตะวันออก',  type: 'supply',     x: 3700, y: 1940, r: 115, owner: null, cap: 0, ptsPerSec: 2 }
 ];
 const bossSpawns=[{x:2400,y:1600},{x:2500,y:980},{x:2300,y:2220}];
 const add=(id,x,y,sc=3)=>props.push({id,x,y,sc,rad:(atlas[id].collision[0]?.rx||0)*sc});
 for(let i=0;i<2;i++){
 const pt=(x,y)=>i?mirror([x,y]):[x,y],put=(id,x,y,s)=>add(id,...pt(x,y),s),road=(...a)=>roads.push(road6(a.map(p=>pt(...p)))),faction=i?'blood':'tide';
 let [cx,cy]=pt(420,1740);bases[i?'east':'west']={cx,cy,x:cx-245,y:cy-300,w:490,h:600};
 const cross=(cy,id,kind)=>{
 let cx=Math.round(i?4800-channel(1,3200-cy)[0]:channel(0,cy)[0]),[x,y]=pt(cx,cy),width=kind==='ford'?140:156,half=240;
 (kind==='ford'?fords:bridges).push({id:id+i,cx:x,cy:y,x:x-half,y:y-width/2,w:480,h:width,width,half,kind,raised:kind!=='ford',angle:0,a:[x-half,y],b:[x+half,y]});
 if(kind!=='ford')for(let j of [-1,1])for(let k of [-1,1])put('brazier0',cx+j*224,cy+k*97,2);
 return [[cx-310,cy],[cx+310,cy]]
 };
 const n=cross(540,'spire','wood'),m=cross(1500,'nave','stone'),s=cross(2180,'salt','ford'),t=cross(2780,'reed','ford');
 const B=[420,1740],S=[1100,1260],C=[2420,1580];
 road(B,[870,1740],[i?1020:1110,i?1690:1580],...m,C);
 road(B,[445,1260],[760,1120],S,[1230,1430],m[0]);
 road(S,[i?910:1050,i?920:850],[i?1110:1220,540],...n,[2260,580],[2580,580]);
 road(B,[i?610:480,i?2200:2120],[855,2350],[1210,2180],...s,[2130,1980],C);
 road([855,2350],[1010,2670],...t,[2080,2800],[2540,2620]);
 road([2260,580],[2160,960],[2250,1220],C);
 road([2580,580],[i?2750:2670,840],[i?2530:2570,1170],C);
 for(const [x,y,w,h] of [[630,580,900,700],[1180,1930,650,470],[552,2680,840,680],[2120,1050,490,730],[2060,2500,515,550],[850,1430,455,330]]){
 let [a,b]=pt(x,y);forests.push({id:'for_'+forests.length,name:i?'ป่าสนทมิฬ':'ดงใบอำพัน',x:a-w/2,y:b-h/2,w,h,seed:rand()*6})}
 for(let [x,y,id] of [[1070,448,i?'se':'nw'],[585,2650,i?'ne':'sw']]){
 let [a,b]=pt(x,y);highGrounds.push({id:'hg_'+id,x:a-225,y:b-155,w:450,h:310});
 for(let j=-1;j<=1;j++)put('cliff'+R(5),x+j*115,y-162+Math.abs(j)*26,3)}
 // Gatehouse court, interrupted curtain walls and perimeter lanterns.
 put('keep_'+faction,i?208:262,i?1960:1500,3);put('gate',i?462:437,i?1290:1392,3);
 for(let j of [-1,1]){
 put('tower_'+faction,730,1740+j*368,2.6);
 for(let a of [176,270]){let [x,y]=pt(730,1740+j*a);walls.push({x:x-47,y:y-12,w:94,h:24,skin:'wall'+R(3)})}
 put('banner_'+faction,600,1740+j*107,2.4);put('lamp0',360,1740+j*104,2.5)}
 put('tent_'+faction,220,i?1440:1970);put('fire0',i?296:322,i?1510:1920,2);put('cart',597,1510,2.6);
 put('crates',940,1385,2.5);put('tent_'+faction,1230,1060,2.6);put('banner_'+faction,1250,1145,2.2);
 put('tower_verdigris',i?2130:2350,i?817:397,2.6);put('lamp0',i?2340:2440,737,2);
 put('ruin'+R(3),2050,376,2.4);put('ruin'+R(3),2750,293,2.7);
 put('shrine'+i,2420,1348,2.8);put('brazier0',2200,1370,2);put('brazier0',2650,1370,2);
 }
 const crossings=[...bridges,...fords],m={id:'choir-1',seed:seed>>>0,W:4800,H:3200,navCell:40,cols:120,rows:80,bases,objectives,weatherZones,bossSpawns,bridges,fords,crossings,walls,forests,highGrounds,props,roads};
 const seg=roads.flatMap(r=>r.slice(1).map((a,i)=>[a,r[i]]));
 function free(x,y,r){
 if(bank(x,y)<r+35||crossings.some(b=>inRect(b,x,y,r+38))||Object.values(bases).some(b=>inRect(b,x,y,r+80))||objectives.some(b=>Math.hypot(x-b.x,y-b.y)<b.r+r+50)||bossSpawns.some(b=>Math.hypot(x-b.x,y-b.y)<r+124)||walls.some(b=>inRect(b,x,y,r+85)))return false;
 if(props.some(b=>Math.abs(x-b.x)<r+Math.max(b.rad,b.id==='gate'?122:30)+50&&Math.abs(y-b.y)<r+Math.max(b.rad*.54,24)+36))return false;
 return !seg.some(([a,b])=>segmentD(x,y,a,b)<r+70)
 }
 for(let i=0;i<2500;i++){
 let x=100+R(4600),y=210+R(2860),f=forests.find(t=>forestContains6(t,x,y));if(!f&&i>355)continue;
 if(!free(x,y,30))continue;
 let family=x<1450?1:x>3400?2:y<1670?3:0;
 const tree=f||R(3)===0;
 add(tree?'tree'+(R(4)*4+(R(4)?family:R(4))):R(3)?'rock'+R(5):'ruin'+R(3),x,y,tree?1.65+R(11)/10:2.3);
 }
 for(let p of props.slice())if(/tree|rock|ruin|cliff/.test(p.id)){
 let x=p.x+R(60)-30,y=p.y+22+R(21);if(bank(x,y)>26&&!crossings.some(c=>inRect(c,x,y,20))&&!seg.some(([a,b])=>segmentD(x,y,a,b)<48))add(R(2)?'shrub'+R(16):'plant'+R(3),x,y,1.5)}
 for(let i=0;i<2;i++)for(let side of [-1,1])for(let y=66;y<3160;y+=39+R(77)){
 let [cx,r]=channel(i,y),x=Math.round(cx+side*(r+42+R(18)));
 if(!crossings.some(b=>inRect(b,x,y,85))&&!props.some(p=>Math.abs(p.x-x)<46&&Math.abs(p.y-y)<46))add(R(3)?'plant'+R(3):'shrub'+R(16),x,y,1.4)
 }
 m.propIndex=buildPropIndex(props);
 const nav=m.nav=new Uint8Array(9600),mask=m.navMask=new Uint8Array(9600);
 for(let i=0;i<nav.length;i++){
 let x=i%120*40+20,y=Math.floor(i/120)*40+20;
 nav[i]=pointBlocked(m,x,y)?1:bridges.some(b=>crossContains6(b,x,y))?2:fords.some(b=>crossContains6(b,x,y))?4:forests.some(b=>forestContains6(b,x,y))?3:highGrounds.some(b=>inRect(b,x,y))?5:0;
 if(nav[i]===1)continue;
 for(let k=0;k<4;k++){let [u,v]=navDirections[k],j=i+u+120*v;if(nav[j]!==1&&walkClear(m,x,y,x+40*u,y+40*v)){mask[i]|=1<<k;mask[j]|=1<<(7-k)}}
 }
 return m
}
  const TERRAIN_COST = [1.0, 999, 0.85, 1.12, 1.75, 1.05];
  const navWxCache=new WeakMap();
  function navWx(map){
    let c=navWxCache.get(map);
    if(c?.zones!==map.weatherZones){c={zones:map.weatherZones,idx:new Int8Array(map.nav.length).fill(-1)};navWxCache.set(map,c);}
    return c.idx;
  }
  const pathCostCache=new WeakMap();
  function pathCost(map,opts){
    const zones=map.weatherZones, signature=zones.map(z=>z.wx).join('|');
    let c=pathCostCache.get(map);
    if(c?.zones!==zones||c?.signature!==signature){c={zones,signature,sets:new Map()};pathCostCache.set(map,c);}
    const key=(opts.preferForest?1:0)+'/'+(opts.avoidMud?1:0)+'/'+[...(opts.avoidWx||[])].sort().join(',');
    let set=c.sets.get(key);if(set)return set;
    const wx=opts.avoidWx?.size?navWx(map):null,weights=new Float32Array(map.nav.length),flags=new Uint8Array(map.nav.length);
    const get=idx=>{
      if(weights[idx])return weights[idx];
      let t=map.nav[idx],v=TERRAIN_COST[t===1?0:t]||1,f=0;
      if(opts.preferForest&&t===3)v*=.72;
      if(opts.avoidMud&&t===4){v*=2.1;f|=1;}
      if(wx){
        if(wx[idx]<0){const z=weatherAtPoint(zones,(idx%map.cols+.5)*map.navCell,((idx/map.cols|0)+.5)*map.navCell);wx[idx]=Math.max(0,zones.indexOf(z));}
        if(opts.avoidWx.has(zones[wx[idx]]?.wx)){v*=1.9;f|=2;}
      }
      flags[idx]=f;weights[idx]=v;return v;
    };
    set={get,flags};c.sets.set(key,set);return set;
  }
  // Integrate over actual nav-cell intersections. Each touched cell is charged
  // once, regardless of segment length; zero-length/tangent points have zero cost.
  function lineCost(map,x,y,X,Y,cost){
    let dx=X-x,dy=Y-y,ds=Math.hypot(dx,dy);
    if(ds<1e-8)return [0,0,0];
    const cell=map.navCell,C=map.cols,R=map.rows,ix0=Math.floor((x+(dx<0?-1e-7:0))/cell),iy0=Math.floor((y+(dy<0?-1e-7:0))/cell),
      sx=Math.sign(dx),sy=Math.sign(dy),stepX=dx?cell/Math.abs(dx):Infinity,stepY=dy?cell/Math.abs(dy):Infinity;
    let ix=ix0,iy=iy0,tx=dx?((ix+(sx>0?1:0))*cell-x)/dx:Infinity,ty=dy?((iy+(sy>0?1:0))*cell-y)/dy:Infinity,t=0,total=0,mud=0,bad=0;
    for(let guard=0;t<1&&guard<C+R+4;guard++){
      const q=Math.min(1,tx,ty),d=Math.max(0,q-t)*ds,idx=clamp(iy,0,R-1)*C+clamp(ix,0,C-1),v=cost.get(idx),f=cost.flags[idx];
      total+=v*d;if(f&1)mud+=d;if(f&2)bad+=d;t=q;
      if(tx<=q+1e-9){ix+=sx;tx+=stepX;}if(ty<=q+1e-9){iy+=sy;ty+=stepY;}
    }
    return [total,mud,bad];
  }
  function similarCost(a,b){return a[0]<=b[0]*1.035+3&&a[1]<=b[1]+2&&a[2]<=b[2]+2;}
  // Deterministic individual footpaths: small lateral displacement in broad open
  // space, two segments still inside the same collision and tactical cost bounds.
  function lanePath(map,sx,sy,pts,opts,cost){
    if(!opts.lane||!pts.length)return pts;
    const out=[];let x=sx,y=sy;
    for(const p of pts){const dx=p.x-x,dy=p.y-y,L=Math.hypot(dx,dy);
      if(L>170){const mx=x+dx*.5,my=y+dy*.5,shift=Math.min(64,L*.125)*opts.lane,
        q={x:mx-dy/L*shift,y:my+dx/L*shift};
        if(walkClear(map,x,y,q.x,q.y)&&walkClear(map,q.x,q.y,p.x,p.y)){
          if(!cost)out.push(q);else{const a=lineCost(map,x,y,q.x,q.y,cost),b=lineCost(map,q.x,q.y,p.x,p.y,cost),c=lineCost(map,x,y,p.x,p.y,cost);if(similarCost(a.map((v,i)=>v+b[i]),c))out.push(q);}
        }
      }out.push(p);x=p.x;y=p.y;
    }return out;
  }

  const heurTables=new Map(),routeCache=new WeakMap();
  function findPath(map, sx, sy, tx, ty, opts) {
    opts = opts || {};
    const C = map.cols, R = map.rows, N = C * R;
    const startPoint=freePoint(map,sx,sy),end=freePoint(map,tx,ty);
    if(!startPoint||!end)return [];
    tx=end.x;ty=end.y;
    const resolve=(x,y,from)=>{const i=clamp(Math.floor(x/map.navCell),1,C-2),j=clamp(Math.floor(y/map.navCell),1,R-2),arr=[];
      for(let dj=-3;dj<=3;dj++)for(let di=-3;di<=3;di++){const ni=i+di,nj=j+dj;if(ni<1||nj<1||ni>=C-1||nj>=R-1||map.nav[nj*C+ni]===1)continue;const xx=(ni+.5)*map.navCell,yy=(nj+.5)*map.navCell;arr.push([ni,nj,xx,yy,Math.hypot(xx-x,yy-y)]);}
      arr.sort((a,b)=>a[4]-b[4]);for(const a of arr)if(!from||walkClear(map,x,y,a[2],a[3]))return a;return null;};
    const weighted=!!(opts.avoidMud||opts.preferForest||opts.avoidWx?.size),cost=weighted?pathCost(map,opts):null;
    if(walkClear(map,sx,sy,tx,ty)){
      const dc=cost&&lineCost(map,sx,sy,tx,ty,cost);
      // When line has no strategic penalties and forest preference is off, A*
      // is unnecessary on grass. Ford/weather penalties still trigger routing.
      if(!weighted||(!opts.preferForest&&dc[1]===0&&dc[2]===0))return lanePath(map,sx,sy,[{x:tx,y:ty}],opts,cost);
    }
    const si0=resolve(startPoint.x,startPoint.y,true),ti0=resolve(tx,ty,true);if(!si0||!ti0)return [];
    const [si,sj]=si0,[ti,tj]=ti0;
    const start = sj * C + si, goal = tj * C + ti,cacheKey=start+'/'+goal+'/'+(opts.avoidMud?1:0)+'/'+(opts.preferForest?1:0)+'/'+[...(opts.avoidWx||[])].sort().join(',')+'/'+map.weatherZones.map(z=>z.wx).join(':');
    let routes=routeCache.get(map);if(routes?.zones!==map.weatherZones){routes={zones:map.weatherZones,items:new Map()};routeCache.set(map,routes);}
    let cached=routes.items.get(cacheKey),bestNode,pts;
    if(cached){bestNode=cached.bestNode;pts=cached.pts.slice(cached.offset||0);}
    else{
    const hk=C+'/'+R;let ht=heurTables.get(hk);if(!ht){ht=new Float64Array(C*R);for(let y=0;y<R;y++)for(let x=0;x<C;x++)ht[y*C+x]=Math.hypot(x,y);heurTables.set(hk,ht);}
    const H=(i,j)=>ht[Math.abs(tj-j)*C+Math.abs(ti-i)];
    const gScore = new Float32Array(N).fill(1e9);
    const parent = new Int32Array(N).fill(-1);
    const closed = new Uint8Array(N);
    gScore[start] = 0;
    const heap = [[H(si,sj), start]];
    const push = (f, idx) => {
      heap.push([f, idx]);
      let k = heap.length - 1;
      while (k > 0) {
        const p = (k - 1) >> 1;
        if (heap[p][0] <= heap[k][0]) break;
        const tmp = heap[p]; heap[p] = heap[k]; heap[k] = tmp; k = p;
      }
    };
    const pop = () => {
      const top = heap[0], end = heap.pop();
      if (heap.length) {
        heap[0] = end;
        let k = 0;
        for (;;) {
          const l = 2 * k + 1, r = l + 1;
          let m = k;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === k) break;
          const tmp = heap[m]; heap[m] = heap[k]; heap[k] = tmp; k = m;
        }
      }
      return top;
    };

    let it = 0, bestH = H(si,sj);bestNode=start;
    while (heap.length && it++ < N*3) {
      const [, cur] = pop();
      if (cur === goal) { bestNode = goal; break; }
      if (closed[cur]) continue;
      closed[cur] = 1;
      const ci = cur % C, cj = (cur / C) | 0;
      const hCur = H(ci,cj);
      if (hCur < bestH) { bestH = hCur; bestNode = cur; }

      for (let k=0;k<navDirections.length;k++) {
          if(!(map.navMask[cur]&(1<<k)))continue;
          const [di,dj]=navDirections[k];
          const ni = ci + di, nj = cj + dj;
          if (ni <= 0 || nj <= 0 || ni >= C - 1 || nj >= R - 1) continue;
          const nIdx = nj * C + ni;
          const terr = map.nav[nIdx];
          if (terr === 1 || closed[nIdx]) continue;

          let stepCost = (di && dj ? 1.414 : 1.0) * TERRAIN_COST[terr];
          if (opts.preferForest && terr === 3) stepCost *= 0.72;
          if (opts.avoidMud && terr === 4) stepCost *= 2.1;
          if(opts.avoidWx?.size){cost.get(nIdx);if(cost.flags[nIdx]&2)stepCost*=1.9;}
          const ng = gScore[cur] + stepCost;
          if (ng < gScore[nIdx]) {
            gScore[nIdx] = ng;
            parent[nIdx] = cur;
            push(ng + .80*H(ni,nj), nIdx);
          }
      }
    }

    pts = [];
    for (let n = bestNode; n !== -1 && n !== start; n = parent[n]) {
      pts.push({ x: (n % C + 0.5) * map.navCell, y: (((n / C) | 0) + 0.5) * map.navCell });
    }
    pts.reverse();const stored=pts.slice(),put=(key,offset)=>{if(routes.items.size>=2048)routes.items.delete(routes.items.keys().next().value);routes.items.set(key,{bestNode,pts:stored,offset});};
    put(cacheKey,0);
    
    }
    const first={x:(si+.5)*map.navCell,y:(sj+.5)*map.navCell};
    if(Math.hypot(first.x-sx,first.y-sy)>3)pts.unshift(first);
    if(bestNode===goal&&walkClear(map,pts.at(-1)?.x??sx,pts.at(-1)?.y??sy,tx,ty))pts.push({x:tx,y:ty});
    // shortcut only if the entire path has body-radius clearance. Never walk directly
    // into an unreachable target when A* hits its search budget.
    const smooth=[];let x=sx,y=sy,k=0;
    if(!routes.clearance)routes.clearance=new Map();
    const safe=(x,y,X,Y)=>{
      const c=map.navCell;if(x%c!==c/2||y%c!==c/2||X%c!==c/2||Y%c!==c/2)return walkClear(map,x,y,X,Y);
      let a=Math.floor(y/c)*C+Math.floor(x/c),b=Math.floor(Y/c)*C+Math.floor(X/c),key=a*N+b,v=routes.clearance.get(key);
      if(v===undefined){v=walkClear(map,x,y,X,Y);if(routes.clearance.size>=4096)routes.clearance.delete(routes.clearance.keys().next().value);routes.clearance.set(key,v);}return v;
    };
    while(k<pts.length){let far=-1,lim=Math.min(pts.length-1,k+24),cumul=null;
      if(cost){cumul=[];let px=x,py=y,acc=[0,0,0];for(let q=k;q<=lim;q++){const v=lineCost(map,px,py,pts[q].x,pts[q].y,cost);acc=acc.map((a,i)=>a+v[i]);cumul.push(acc);px=pts[q].x;py=pts[q].y;}}
      for(let q=lim;q>=k;q=q===k?k-1:Math.max(k,q-4)){
        if(cost&&q>k&&!similarCost(lineCost(map,x,y,pts[q].x,pts[q].y,cost),cumul[q-k]))continue;
        if(safe(x,y,pts[q].x,pts[q].y)){far=q;break;}
      }
      if(far<k)break;smooth.push(pts[far]);x=pts[far].x;y=pts[far].y;k=far+1;
    }return lanePath(map,sx,sy,smooth,opts,cost);
  }

return {propBlocked,gwPropHash,road6,createGrandBattlefieldMap,channel,bank,forestContains6,propsFootprints,buildPropIndex,waterBlocked,railBlocked6,pointBlocked,crossContains6,walkClear,zoneContains6,weatherAtPoint,freePoint,hasLOS,segIntersectsRect,terrainAt,navDirections,findPath,TERRAIN_COST};
})();

// 01 replacement bindings within the existing scope. Keep native weatherEffects6.
const MAP_W=4800,MAP_H=3200,NAV_CELL=40,NAV_COLS=120,NAV_ROWS=80;
const {propBlocked,gwPropHash,road6,navDirections,createGrandBattlefieldMap,forestContains6,propsFootprints,buildPropIndex,waterBlocked,railBlocked6,pointBlocked,crossContains6,walkClear,zoneContains6,weatherAtPoint,freePoint,hasLOS,segIntersectsRect,terrainAt,findPath,TERRAIN_COST}=ChoirGeo;
  function worldArea6(map,x,y,wx){
    const z=weatherAtPoint(map.weatherZones,x,y),weather=TOWER_WX[wx||z?.wx]||TOWER_WX.clear;
    const cross=[...map.bridges,...map.fords].find(b=>crossContains6(b,x,y,0));
    const base=Object.entries(map.bases).find(([_,b])=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
    const obj=map.objectives.find(o=>Math.hypot(x-o.x,y-o.y)<=o.r);
    const f=map.forests.find(f=>forestContains6(f,x,y)),h=map.highGrounds.find(h=>x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h);
    let id,name,terrain;
    if(base){id='base_'+base[0];name='ฐานทัพ'+(base[0]==='west'?'ตะวันตก':'ตะวันออก');terrain='จุดกลับฐานฟื้น HP / MP / STA';}
    else if(obj){id=obj.id;name=obj.name;terrain='เขตยึดครอง · สะสมคะแนนเมื่อครองพื้นที่';}
    else if(cross){id=cross.id;name=cross.kind==='wood'?(cross.cy<1600?'สะพานไม้เหนือ':'สะพานไม้ใต้'):cross.kind==='stone'?'ทางข้ามหินป้อมโบราณ':'ช่องน้ำตื้น'+(cross.cy<1600?'เหนือ':'ใต้');terrain=cross.kind==='ford'?'ลุยน้ำตื้น · ความเร็ว -42%':'ทางข้ามแม่น้ำ · ความเร็ว +12%';}
    else if(f){id=f.id;name=f.name;terrain='ป่ากำบัง · ความเร็ว -10% · ซ่อนตัวเมื่อไม่โจมตี 3 วินาที';}
    else if(h){id=h.id;name='เนินสูง'+({hg_nw:'ตะวันตกเฉียงเหนือ',hg_se:'ตะวันออกเฉียงใต้',hg_ne:'ตะวันออกเฉียงเหนือ',hg_sw:'ตะวันตกเฉียงใต้'}[h.id]||'');terrain='จุดสูง · วิสัยทัศน์ +28% · ระยะยิง +22%';}
    else if(ChoirGeo.bank(x,y)<130){id='riverbank';name='ตลิ่งริมแม่น้ำ';terrain='น้ำลึกผ่านไม่ได้ · ใช้สะพานหรือช่องน้ำตื้น';}
    else{id=x<map.W/2?'westplain':'eastplain';name='ที่ราบ'+(x<map.W/2?'ตะวันตก':'ตะวันออก');terrain='พื้นที่เปิดโล่ง · ไม่มีโบนัสภูมิประเทศ';}
    return {id,name,terrain,wx:wx||z?.wx||'clear',weatherZone:z?.name||'',weatherName:weather.name};
  }

  function weatherEffects6(key){
    const w=TOWER_WX[key]||TOWER_WX.clear,out=[],pct=v=>Math.round((v-1)*100),fmt=v=>(v>0?'+':'')+v+'%';
    if(w.visionMul!==1)out.push('วิสัยทัศน์ '+fmt(pct(w.visionMul)));
    if(w.rangeMul!==1)out.push('ระยะยิง '+fmt(pct(w.rangeMul))+' (ยกเว้นสอดแนม)');
    if(w.rangedMiss)out.push('ระยะไกลพลาด '+Math.round(w.rangedMiss*100)+'%');
    if(w.moveMul!==1)out.push('ความเร็ว '+fmt(pct(w.moveMul)));
    if(w.atkMul!==1)out.push('โจมตี '+fmt(pct(w.atkMul)));
    if(w.stamMul!==1)out.push('ใช้ STA '+fmt(pct(w.stamMul)));
    if(w.fearMul!==1)out.push('ผลความกลัว '+fmt(pct(w.fearMul)));
    if(w.beastMul!==1)out.push('ครึ่งสัตว์โจมตี '+fmt(pct(w.beastMul)));
    const th={earth:'ดิน',water:'น้ำ',wind:'ลม',fire:'ไฟ',dark:'มืด',light:'แสง',thunder:'สายฟ้า',ice:'น้ำแข็ง'};
    for(const [k,m] of Object.entries(w.el||{}))if(m!==1)out.push((th[k]||k)+' '+fmt(pct(m)));
    return out.length?out:['ไม่มีผลกระทบจากสภาพอากาศ'];
  }

  // ---------- 6. Spatial Hash Grid (128x128) ----------
  class SpatialGrid {
    constructor(cs = 128) { this.cs = cs; this.buckets = new Map(); }
    clear() { this.buckets.clear(); }
    _k(cx, cy) { return (cx << 16) ^ cy; }
    insert(u) {
      const k = this._k(Math.floor(u.x / this.cs), Math.floor(u.y / this.cs));
      let b = this.buckets.get(k);
      if (!b) { b = []; this.buckets.set(k, b); }
      b.push(u);
    }
    query(x, y, rad) {
      const r = Math.ceil(rad / this.cs), r2 = rad * rad;
      const cx0 = Math.floor(x / this.cs), cy0 = Math.floor(y / this.cs);
      const out = [];
      for (let cy = cy0 - r; cy <= cy0 + r; cy++) {
        for (let cx = cx0 - r; cx <= cx0 + r; cx++) {
          const b = this.buckets.get(this._k(cx, cy));
          if (!b) continue;
          for (let i = 0; i < b.length; i++) {
            const u = b[i], dx = u.x - x, dy = u.y - y;
            if (dx * dx + dy * dy <= r2) out.push(u);
          }
        }
      }
      return out;
    }
  }

  // ---------- 7. Full Tower & Arena Parity Battlefield Simulation Engine (20 vs 20) ----------
  class GrandBattlefieldSim {
    constructor(opts) {
      opts = opts || {};
      this.matchId = opts.matchId || ('gwm_sim_' + Date.now().toString(36));
      this.seasonId = opts.seasonId || 'sandbox';
      this.rules = Object.assign({
        prepDurationSec: 300,
        battleDurationSec: 900,
        scoreToWin: 12000,
        minBattleSec: 180, moveSpeed: 42, respawnEnabled: true, respawnSec: 15, spawnProtectionSec: 4,
        simHz: 20,
        aiHz: 4,
        commandCooldownMs: 8000,
        commandBurstLimit: 4,
        casualtyPolicy: 'PENDING_DEV_APPROVAL'
      }, opts.rules || {});
      // Enforce bounded rules shared by Sandbox and the authoritative VPS.
      for(const [k,lo,hi,df] of [['moveSpeed',24,70,42],['respawnSec',5,60,15],['spawnProtectionSec',1,8,4],['minBattleSec',0,300,180],['scoreToWin',1000,50000,12000],['prepDurationSec',0,600,300],['battleDurationSec',30,1800,900]]) this.rules[k]=clamp(Number.isFinite(+this.rules[k])?+this.rules[k]:df,lo,hi);
      this.seed = (Number(opts.mapSeed) || 20261224) >>> 0;
      this.rng = mulberry32(this.seed);
      this.map = createGrandBattlefieldMap(this.seed);
      if (Array.isArray(opts.weatherZones) && opts.weatherZones.length) {
        this.map.weatherZones = opts.weatherZones;
      }
      this.grid = new SpatialGrid(128);
      this.tick = 0;
      this.time = 0;
      this.phase = opts.startLive ? 'live' : 'prep';
      this.prepLeft = this.phase === 'prep' ? this.rules.prepDurationSec : 0;
      this.battleLeft = this.rules.battleDurationSec;
      this.score = { west: 0, east: 0 };
      this.guildNames = { west: opts.westName || 'ภาคีตะวันตก', east: opts.eastName || 'ภาคีตะวันออก' };
      this.units = [];this._npcInit();
      this.projectiles = [];this.traps7=[];
      this.vfxQueue = [];this.prevVfx=[];
      this.events = [];this.dialogueSide={west:0,east:0};
      this.fow = { west: new Set(), east: new Set() };
      this.lastDeltaSnap = { west: new Map(), east: new Map() };
      this.deltaSeq = { west: 0, east: 0 };
      this.onFinish = opts.onFinish || null;

      this._spawnRoster('west', opts.westRoster || []);
      this._spawnRoster('east', opts.eastRoster || []);
      this._rebuildGridAndFoW();
    }

    _spawnRoster(side, roster) {
      const base = this.map.bases[side];
      const dir = side === 'west' ? 1 : -1;
      const sectorY = { north: base.cy-150, center:base.cy, south:base.cy+150 };
      roster.slice(0, 20).forEach((entry, idx) => {
        const snap = entry.snapshot_json || entry.snapshot || entry;
        const st = snap.st || { pa: 100, ma: 0, pd: 60, md: 60, hp: 900, tp: 500 };
        const mods = snap.mods || { crit: 5, cdmg: 50, dodge: 0, parry: 0, aspd: 0, hrec: 0, cdr: 0, ppen: 0, mpen: 0, regen: 0 };
        const elRes = snap.elRes || { poi: 0, fire: 0, cold: 0, bld: 0, stun: 0, fear: 0 };
        const fx = snap.fx || {};
        const role = entry.squad_role || entry.role || (RANGED_WP.has(snap.wp) ? (snap.wp === 'scepter' ? 'support' : 'flank') : 'vanguard');
        const sector = entry.deploy_sector || entry.sector || (idx % 3 === 0 ? 'north' : idx % 3 === 1 ? 'center' : 'south');
        const col = idx % 4, row = Math.floor(idx / 4);
        let sx=clamp(base.cx+dir*((col-1.5)*64),base.x+28,base.x+base.w-28),sy=clamp((sectorY[sector]||base.cy)+(row-2)*50+(col%2)*24,base.y+32,base.y+base.h-32);
        const clear=(x,y)=>!pointBlocked(this.map,x,y,14)&&!this.units.some(q=>Math.hypot(q.x-x,q.y-y)<30);
        let fp=freePoint(this.map,sx,sy,base);if(!fp||!clear(fp.x,fp.y)){
          const candidates=[];for(let y=base.y+28;y<=base.y+base.h-28;y+=32)for(let x=base.x+28;x<=base.x+base.w-28;x+=32)if(clear(x,y))candidates.push({x,y});
          candidates.sort((a,b)=>Math.hypot(a.x-sx,a.y-sy)-Math.hypot(b.x-sx,b.y-sy));fp=candidates[0];
        }if(!fp)throw new Error('choir_spawn_blocked');sx=fp.x;sy=fp.y;

        const wp = snap.wp || 'sword';
        const isRanged = RANGED_WP.has(wp);
        const isHealer = wp === 'scepter' || snap.cs === 'support';
        const isGuard = wp === 'shield' || snap.cs === 'guard';
        const isScout = role === 'scout' || wp === 'dagger' || snap.cs === 'assassin';

        // Exact Tower/Arena DGST + Guard role scaling (tower.js L1135, L9369, L10519)
        const hpM = isGuard ? 1.6 : 1.0;
        const atkM = isGuard ? 0.55 : 1.0;
        const maxHp = Math.max(120, Math.round(DGST.KH * (st.hp || 900) * hpM));
        const baseAtk = Math.max(10, DGST.KA * ((st.pa || 0) + (st.ma || 0)) * atkM);
        const pdU = DGST.KA * (st.pd || 40);
        const mdU = DGST.KA * (st.md || 40);
        const af=snap.ax60||{},maxMp60=AX.max(100,af,'maxmp'),maxSta60=AX.max(100,af,'maxsta');
        const initShield=Math.round(maxHp*((fx.shd?.v||0)/100+AX.fraction(af,'startshield'))*(1+AX.fraction(af,'shieldpower')));

        const rng = wp === 'bow' ? 250 : wp === 'gun' ? (snap.gunSub === 3 ? 290 : 230) : (wp === 'staff' || wp === 'tome' || wp === 'scepter') ? 215 : (wp === 'spear' || wp === 'whip' || wp === 'scythe') ? 56 : 42;
        const aspd = snap.aspd || (wp === 'gun' ? GUNS[clamp(snap.gunSub | 0, 0, 3)] : (ASPD[wp] || 0.8));

        const sks=(Array.isArray(snap.sks)?snap.sks:[]).map(s=>({...s,cl:this.rng()*2.5}));

        this.units.push({
          id: `${side}_${idx}`,
          uid: entry.uid || `${side}_u${idx}`,
          side,
          heroId: snap.id || (idx + 1),
          n: snap.n || entry.hero_name || `ฮีโร่ ${idx + 1}`,
          masterName: entry.master_name || entry.masterName || 'มาสเตอร์',
          r: snap.r | 0, lv: snap.lv | 0 || 1, star: snap.star | 0 || 1,
          tr: snap.tr || 'calm', g: traitGroup(snap.tr || 'calm'),
          loy: clamp(num(snap.loy ?? 65), 0, 100),
          wp, wt97: snap.wt97===null?null:snap.wt97||wp, wv: snap.wv | 0, wgl: snap.wgl ?? -1, wtw: snap.wtw || null,
          weaponVisual:snap.weaponVisual||null,arm: snap.arm || null, hlm: snap.hlm || null,eqv8:snap.eqv8||null,...(snap.fashionVisual8?{fashionVisual8:snap.fashionVisual8}:{}),visualAge8:snap.visualAge8??null,visualAw8:snap.visualAw8||0, ak: AK_MAP[wp] || 'sw',
          cs: snap.cs || 'rush', styleV:snap.styleV===1?1:0, race: snap.race || 'human', elm: snap.elm || 'fire',
          look: snap.look || null, aura: snap.aura || null, pet: snap.pet || null,
          intraRels: snap.intraRels || {},
          role, sector,
          x: sx, y: sy, homeX: sx, homeY: sy, dir, mv: 0,
          hp: maxHp, mx: maxHp, shield: initShield, dayNight:snap.dayNight||null, dayPhase7:null, nightAtk7:1, nightVision7:1, nightInfo7:"",
          atk: baseAtk, pa: st.pa || 0, ma: st.ma || 0, shM: (st.pa + st.ma) > 0 ? (st.ma || 0) / (st.pa + st.ma) : 0,
          pdU, mdU, mods, elRes, fx,
          ...(Object.keys(af).length?{ax60:af,maxMp60,maxSta60}:{}),...(snap.axSchema60===1?{axSchema60:1}:{}),
          st: maxSta60, mp:(st.mag||isHealer||wp==='staff'||wp==='tome')?maxMp60:0, mag: !!(st.mag || isHealer || wp === 'staff' || wp === 'tome'),
          aspd, rng, isRanged, isHealer, isGuard, isScout,
          cd: this.rng() * 0.6, at: 0, ad: 0.45, hit: 0,
          auraCd:8+this.rng()*4,auraCd8:Math.max(0,((snap.aura?.cdUntil||0)-Date.now())/1000),auraAct8:null,auraShield8:0,auraBase8:{pa:(snap.auraRaw8||st.raw||st).pa||0,ma:(snap.auraRaw8||st.raw||st).ma||0,pd:(snap.auraRaw8||st.raw||st).pd||0,md:(snap.auraRaw8||st.raw||st).md||0,hp:(snap.auraRaw8||st.raw||st).hp||0,hpUnit:maxHp/Math.max(1,st.hp||900)},sks,bag:newBag7(),itemUsed:{hp:0,mp:0,food:0},itemNext:0,use7:null,cast7:null,skillThinkAt:0,skillLock:0,hitQueue7:[],dots7:[],
          bld: 0, slw: 0, para: 0, poi: 0, burn: 0, wk: 0, mk: 0, fear: 0, bf: 0, gd: 0, asb: 0,blsA:0,blsD:0,sba:0,sbd:0,sbc:0,sbl:0,aimT:0,bsk:0,hot:0,hotv:0,hshd:0,hshT:0,hwd:0,hprt:0,hprv:0,covUntil:0,tauntUntil:0,armorBreakUntil:0,armorBreakV:0,
          morale: 85, rout: false,
          wx: 'clear', wxZoneId: 'wz_center', terr: 0, inForest: false, onHighGround: false,
          stealthed: false, lastActTime: -10,
          dead:false,retreated:false,koAt:0,koSeen:{},koTy:'stab',respawnAt:0,recovering:false, speechNext:0, speechType:'',lastTalkWx:'', protectedUntil:0, life:0, damageBy:{}, supportBy:{}, initialShield:initShield,
          cmd: null, cmdState: 'idle', cmdReason: '', intent: 'advance', speech: '', speechUntil: 0,
          targetId: null, tx: sx, ty: sy, path: null, pi: 0, pathUntil: 0,
          patrolIdx: idx % 4,
          stats: { dmg: 0, tank: 0, heal: 0, kills: 0, deaths: 0, assists: 0, objSec: 0, recon: 0, cmdFollow: 0, rescues: 0 }
        });
      });
    }

    // Allow master to adjust starting position strictly inside friendly base during Prep phase
    setPrepDeploy(uid, side, x, y) {
      if (this.phase !== 'prep') return { ok: false, error: 'not_in_prep' };
      const u = this.units.find(a => a.uid === uid && a.side === side && !a.dead);
      if (!u) return { ok: false, error: 'hero_not_found' };
      const b = this.map.bases[side];
      const fp=freePoint(this.map,clamp(num(x),b.x+28,b.x+b.w-28),clamp(num(y),b.y+28,b.y+b.h-28),b);
      if(!fp)return {ok:false,error:'blocked_spawn'};const nx=fp.x,ny=fp.y;
      u.x = u.homeX = u.tx = nx;
      u.y = u.homeY = u.ty = ny;
      this._rebuildGridAndFoW();
      return { ok: true, x: Math.round(nx), y: Math.round(ny) };
    }

    exportCheckpoint() {
      return structuredClone({version:2,mapSchema:'choir-1',tick:this.tick,time:this.time,phase:this.phase,dialogueSide:this.dialogueSide,rngState:this.rng.state(),prepLeft:this.prepLeft,battleLeft:this.battleLeft,score:this.score,objectives:this.map.objectives.map(o=>({id:o.id,owner:o.owner,cap:o.cap})),units:this.units,projectiles:this.projectiles,traps7:this.traps7,events:this.events,npc:this._npcCheckpoint()});
    }
    restoreCheckpoint(cp) {
      if(!cp||cp.version!==2||cp.mapSchema!=='choir-1'||!Array.isArray(cp.units)||cp.units.length!==this.units.length||!Number.isInteger(cp.rngState)||!['prep','live','finished'].includes(cp.phase))return false;
      const keys=new Set(this.units.map(u=>u.id));if(cp.units.some(u=>!u||!keys.delete(u.id))||keys.size)return false;
      this.tick=cp.tick;this.time=cp.time;this.phase=cp.phase;this.dialogueSide=cp.dialogueSide||{west:0,east:0};this.prepLeft=cp.prepLeft;this.battleLeft=cp.battleLeft;this.score=structuredClone(cp.score);this.rng.restore(cp.rngState);
      for(const co of cp.objectives||[]){const o=this.map.objectives.find(x=>x.id===co.id);if(o){o.owner=co.owner;o.cap=co.cap;}}
      this.units=structuredClone(cp.units);for(const u of this.units){u.stats.deaths??=u.dead?1:0;u.life??=0;u.damageBy??={};u.supportBy??={};u.initialShield??=0;u.bag??=newBag7();u.itemUsed??={hp:0,mp:0,food:0};u.dots7??=[];u.hitQueue7??=[];u.protectedUntil??=0;u.respawnAt??=u.dead?this.time+this.rules.respawnSec:0;}this.projectiles=structuredClone(cp.projectiles||[]);this.traps7=structuredClone(cp.traps7||[]);this.events=structuredClone(cp.events||[]);this.lastDeltaSnap={west:new Map(),east:new Map()};this.deltaSeq={west:0,east:0};this._npcRestore(cp.npc);this._rebuildGridAndFoW();return true;
    }

    issueCommand(uid, side, cmdId, target) {
      if(cmdId==='activate_aura')return this._activateAura8(uid,side);
      if (!VALID_COMMANDS.has(cmdId)) return { ok: false, error: 'invalid_command' };
      const u = this.units.find(x => x.uid === uid && x.side === side && !x.dead && !x.retreated);
      if (!u) return { ok: false, error: 'hero_unavailable' };
      if (this.phase === 'finished') return { ok: false, error: 'match_finished' };
      if (this.phase !== 'live') return {ok:false,error:'command_live_only'};
      const need=CMD_MAP[cmdId].needTarget;
      if(target!=null){
        if(typeof target!=='object'||Array.isArray(target))return {ok:false,error:'invalid_command_target'};
        if(need==='obj'){
          if(typeof target.objId!=='string'||!this.map.objectives.some(o=>o.id===target.objId))return {ok:false,error:'invalid_objective_target'};
          target={objId:target.objId};
        }else if(need==='ally'){
          if(typeof target.allyId!=='string'||!this.units.some(a=>a.id===target.allyId&&a!==u&&a.side===u.side&&alive7(a)))return {ok:false,error:'invalid_ally_target'};
          target={allyId:target.allyId};
        }else return {ok:false,error:'unexpected_command_target'};
      }

      const hpPct = u.hp / u.mx;
      const nearbyEnemies = this.grid.query(u.x, u.y, 260).filter(e => e.side !== u.side && !e.dead && !e.retreated && this.fow[u.side].has(e.id)).length;
      const nearbyAllies = this.grid.query(u.x, u.y, 260).filter(a => a.side === u.side && !a.dead && !a.retreated && a !== u).length;

      let obey = 0.42 + (u.loy / 100) * 0.34 + (u.morale / 100) * 0.16;
      let reason = 'ประเมินคำสั่งเหมาะสมกับสถานการณ์';
      if (['loyal', 'fanatic', 'dil', 'stoic', 'contract'].includes(u.tr)) obey += 0.24;
      if (['traitor', 'psycho', 'chaotic', 'manipulator'].includes(u.tr)) { obey -= 0.28; reason = 'นิสัยไม่ชอบรับคำสั่งตรงๆ'; }
      if (['coward', 'paranoid'].includes(u.tr) && ['attack', 'pressure', 'lure', 'cut_retreat', 'ambush'].includes(cmdId) && (hpPct < 0.55 || nearbyEnemies > nearbyAllies + 1)) {
        obey -= 0.42; reason = 'หวาดกลัวเพราะเสียเปรียบและเลือดน้อย';
      }
      if (['berserk', 'bloodthirst', 'aggr', 'feral'].includes(u.tr) && ['retreat', 'hide', 'observe', 'avoid_hazard'].includes(cmdId)) {
        obey -= 0.46; reason = 'เลือดร้อนคลั่งศึก ไม่ยอมถอยหรือซ่อนตัว';
      }
      if (['hero', 'protective', 'kind', 'romantic'].includes(u.tr) && ['rescue_ally', 'escort', 'guard_backline', 'rally'].includes(cmdId)) {
        obey += 0.22; reason = 'ตรงกับนิสัยรักพวกพ้องและปกป้องเพื่อน';
      }
      if (SMART_TRAITS.has(u.tr) && ['weather_stance', 'avoid_hazard', 'flank_left', 'flank_right', 'ambush', 'lure', 'capture_obj', 'guard_choke'].includes(cmdId)) {
        obey += 0.18; reason = 'เห็นพ้องกับแผนยุทธศาสตร์';
      }
      if(u.rout&&cmdId!=='retreat'&&cmdId!=='recover_base'&&cmdId!=='rally') {
        obey -= 0.35; reason = 'ขวัญกำลังใจตกต่ำจนเสียสมาธิ';
      }
      if(cmdId==='recover_base'&&(hpPct<.45||u.st<35||u.mag&&u.mp<35)){obey+=.12;reason='พลังใกล้หมด ต้องกลับไปฟื้นฟู';}
      obey = clamp(obey, 0.08, 0.97);

      const roll = this.rng();
      const outcome = roll < obey * 0.78 ? 'accepted' : roll < obey ? 'hesitant' : roll < obey + 0.14 ? 'partial' : 'refused';
      const lines = (CMD_SPEECH[u.g] || CMD_SPEECH.solo)[outcome];
      let speech=lines[Math.floor(this.rng()*lines.length)];
      if(cmdId==='recover_base'&&outcome!=='refused')speech=({lead:'กลับฐานฟื้นพลัง แล้วข้าจะกลับเข้าประจำแนว',fear:'ข้าจะกลับไปพักก่อน... ขอบคุณมาสเตอร์',wild:'ข้าจะกลับมาให้มันรู้จักข้า!',care:'ขอกลับไปฟื้นพลัง จะได้ช่วยทุกคนต่อ',proud:'พักนิดเดียว เดี๋ยวข้ากลับมา',lazy:'ได้พักเสียที...',loot:'รักษาพลังไว้ก่อน คุ้มกว่า',creep:'ฮิๆ พักก่อน แล้วค่อยกลับไป',solo:'กลับฐานก่อน'})[u.g]||'ข้าจะกลับฐานฟื้นพลัง';

      if (outcome !== 'refused') {
        u.cmd = {
          id: cmdId, target: target || null,
          anchorX: u.x, anchorY: u.y,
          untilTick:this.tick+this.rules.simHz*(cmdId==='recover_base'?180:24),
          strength: outcome === 'accepted' ? 1.0 : outcome === 'hesitant' ? 0.8 : 0.6
        };
        u.cmdState = outcome;
        u.cmdReason = reason;
        u.path = null;
        u.stats.cmdFollow += outcome === 'accepted' ? 1 : 0.5;
        this._thinkUnit(u, true);
      } else {
        u.cmdState = 'refused';
        u.cmdReason = reason;
      }
      if(outcome!=='refused'&&cmdId!=='recover_base')u.recovering=false;
      u.speech=speech;u.speechType='command';u.speechUntil=this.time+3.6;u.speechNext=this.time+10;

      const ev = { tick: this.tick, t: rd(this.time), type: 'command', uid, side, heroId: u.id, hero: u.n, cmdId, cmdName: CMD_MAP[cmdId].n, outcome, reason, speech };
      this.events.push(ev);
      if (this.events.length > 160) this.events.shift();
      return { ok: true, outcome, reason, speech, cmdId, simTick: this.tick };
    }

    step(dt) {
      if (this.phase === 'finished') return;
      this.tick++;
      this.time += dt;
      this.prevVfx=this.vfxQueue.map((v,i)=>({...v,fxId:(this.tick-1)+'/'+i}));this.vfxQueue.length=0;

      if (this.phase === 'prep') {
        this.prepLeft = Math.max(0, this.prepLeft - dt);
        if (this.prepLeft <= 0) {
          this.phase = 'live';
          this.events.push({ tick: this.tick, t: rd(this.time), type: 'milestone', text: '🎺 หมดเวลาเตรียมทัพ — สงครามกิลด์ 20 vs 20 เริ่มต้นขึ้นแล้ว!' });
        }
        return;
      }

      this.battleLeft = Math.max(0, this.battleLeft - dt);
      if(this.rules.respawnEnabled) for(const u of this.units) if(u.dead && !u.retreated && u.respawnAt && this.time>=u.respawnAt) this._respawnUnit(u);
      this._rebuildGridAndFoW();

      // Staggered 4 Hz Tactical AI (update 1/5th of units per 20Hz tick; capped A* budget = 4/tick)
      let astarBudget = 4;
      const bucket = this.tick % 5;
      for (let i = bucket; i < this.units.length; i += 5) {
        const u = this.units[i];
        if (!u.dead && !u.retreated) {
          if (this._thinkUnit(u, astarBudget > 0)) astarBudget--;
        }
      }

      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (!u.dead && !u.retreated) this._stepUnit(u, dt);
      }
      // Soft unit-to-unit separation via SpatialGrid (prevents 40-hero stacking)
      if (this.tick % 2 === 0) this._separateUnits();
      this._stepProjectiles(dt);
      this._stepTraps7();
      this._npcStep(dt);
      this._stepObjectives(dt);
      if(this.tick%20===0)this._ambientSpeech();

      const wAlive = this.units.filter(u => u.side === 'west' && !u.dead && !u.retreated).length;
      const eAlive = this.units.filter(u => u.side === 'east' && !u.dead && !u.retreated).length;
      if (this.rules.battleDurationSec-this.battleLeft>=Math.min(this.rules.minBattleSec,this.rules.battleDurationSec) && (this.score.west >= this.rules.scoreToWin || this.score.east >= this.rules.scoreToWin)) {
        this._finish(this.score.west >= this.score.east ? 'west' : 'east', 'score_limit');
      } else if (!this.rules.respawnEnabled && (wAlive === 0 || eAlive === 0)) {
        this._finish(wAlive > eAlive ? 'west' : eAlive > wAlive ? 'east' : 'draw', 'elimination');
      } else if (this.battleLeft <= 0) {
        const w = this.score.west > this.score.east ? 'west' : this.score.east > this.score.west ? 'east' : 'draw';
        this._finish(w, 'time_score');
      }
    }

    // r7 neutral Tower encounters. All coordinates, target choices, hits and points
    // originate here in the shared authority. Do not insert NPCs into the hero grid.
    _npcInit() {this.npcs=[];this.npcSeq=0;this.nextBossAt=120;this.npcNotice=null;}
    _npcCheckpoint() {return {npcs:this.npcs,npcSeq:this.npcSeq,nextBossAt:this.nextBossAt,npcNotice:this.npcNotice};}
    _npcRestore(o) {
      if(!o){this._npcInit();this.nextBossAt=(Math.floor((this.rules.battleDurationSec-this.battleLeft)/120)+1)*120;return;}
      this.npcs=structuredClone(o.npcs||[]);this.npcSeq=o.npcSeq||0;this.nextBossAt=o.nextBossAt||120;this.npcNotice=o.npcNotice||null;
    }
    _combatLookup(id) {return this.units.find(u=>u.id===id)||this.npcs.find(u=>u.id===id);}
    _npcDetect(side,x,y) {
      return this.units.some(u=>{
        if(u.side!==side||u.dead||u.retreated)return false;
        const w=TOWER_WX[u.wx]||TOWER_WX.clear,r=(u.isScout?470:350)*(u.nightVision7||1)*w.visionMul*(u.onHighGround?1.28:1)*(u.cmd&&['observe','scout_area','patrol'].includes(u.cmd.id)?1.18:1);
        return Math.hypot(u.x-x,u.y-y)<=r&&hasLOS(this.map,u.x,u.y,x,y);
      })||this.map.objectives.some(o=>o.type==='watchtower'&&o.owner===side&&Math.hypot(o.x-x,o.y-y)<=(o.visionR||720)&&hasLOS(this.map,o.x,o.y,x,y));
    }
    _npcVisible(side) {return this.npcs.filter(n=>!n.dead&&this._npcDetect(side,n.x,n.y));}
    _npcWire(side) {
      return this.npcs.filter(n=>!n.dead?this._npcDetect(side,n.x,n.y):n.koSeen?.[side]&&this.time-n.koAt<2).map(n=>{
        const c=n.cast,cast=c?{n:c.s[0],kind:c.s[1],el:c.s[2],p:{...c.p},shape:c.s[5],left:Math.max(0,c.until-this.time),total:c.s[4]}:null;
        // Warning geometry may contain heroes outside the recipient's own vision.
        if(cast){delete cast.p.t;if(cast.p.z)cast.p.z=cast.p.z.filter(z=>this._npcDetect(side,z.x,z.y));}
        if(cast&&Number.isFinite(cast.p.tx)&&!this._npcDetect(side,cast.p.tx,cast.p.ty)){delete cast.p.tx;delete cast.p.ty;}
        const f=n.skillFx&&this.time<n.skillFx.until?{...n.skillFx,p:{...n.skillFx.p},left:n.skillFx.until-this.time}:null;
        if(f){delete f.p.t;if(f.p.z)f.p.z=f.p.z.filter(z=>this._npcDetect(side,z.x,z.y));if(Number.isFinite(f.p.tx)&&!this._npcDetect(side,f.p.tx,f.p.ty)){delete f.p.tx;delete f.p.ty;}}
        const target=n.lastTarget&&this._combatLookup(n.lastTarget);const face=target&&!target.dead&&this._npcDetect(side,target.x,target.y)?Math.atan2(target.y-n.y,target.x-n.x):null;
        return {id:n.id,k:n.k,n:n.n,face,x:rd(n.x),y:rd(n.y),dir:n.dir,mv:n.mv,hp:Math.round(n.hp),mx:n.mx,hit:n.hit,lunge:n.at,dead:n.dead,age:n.dead?this.time-n.koAt:0,boss:n.isBoss,floor:n.floor,sh:n.sh,col:n.col,big:n.big,cast,skillFx:f,bjz:n.bjz||0};
      });
    }
    _npcAnnounce(type,n,side=null,points=0) {
      this.npcNotice={seq:++this.npcSeq,type,n:n.n,floor:n.floor,side,points};
      this.events.push({tick:this.tick,t:rd(this.time),type:'tower_'+type,hero:n.n,floor:n.floor,side,points});
      if(this.events.length>160)this.events.shift();
    }
    _npcSpawnPoint(cx,cy,spread) {
      for(let i=0;i<90;i++){
        const angle=this.rng()*Math.PI*2,dist=spread*(.2+.8*this.rng()),x=clamp(cx+Math.cos(angle)*dist,160,this.map.W-160),y=clamp(cy+Math.sin(angle)*dist,160,this.map.H-160);
        if(pointBlocked(this.map,x,y)||!walkClear(this.map,x-10,y,x+10,y)||!walkClear(this.map,x,y-10,x,y+10))continue;
        if(Object.values(this.map.bases).some(b=>x>b.x-120&&x<b.x+b.w+120&&y>b.y-120&&y<b.y+b.h+120))continue;
        if(this.npcs.some(n=>!n.dead&&Math.hypot(n.x-x,n.y-y)<48)||this.units.some(u=>!u.dead&&Math.hypot(u.x-x,u.y-y)<42))continue;
        return {x,y};
      } return null;
    }
    _npcCreate(def,pos,floor,isBoss) {
      const hpList=this.units.map(u=>u.mx).filter(x=>Number.isFinite(x)&&x>0).sort((a,b)=>a-b),atkList=this.units.map(u=>u.atk).filter(x=>Number.isFinite(x)&&x>0).sort((a,b)=>a-b);
      const median=hpList[Math.floor(hpList.length/2)]||2000,medAtk=atkList[Math.floor(atkList.length/2)]||120,difficulty=(floor-5)/195;
      const hp=Math.max(200,Math.round(median*(isBoss?8+9*difficulty:.55+.65*difficulty)));
      const n={id:'npc7_'+(++this.npcSeq),isNpc:true,isBoss,side:'neutral',k:def.k,n:def.n,floor,sh:def.sh,col:def.col,big:!!def.big,x:pos.x,y:pos.y,hx:pos.x,hy:pos.y,hp,mx:hp,atk:medAtk*(isBoss?.9+.45*difficulty:.38+.2*difficulty),pdU:medAtk*(isBoss?.45:.22),mdU:medAtk*(isBoss?.45:.22),dir:1,mv:0,dead:false,retreated:false,hit:0,at:0,ad:.3,cd:.8,gd:0,wk:0,bf:0,slw:0,para:0,bld:0,poi:0,burn:0,mk:0,shield:0,st:100,mp:100,elm:'dark',mods:{},elRes:{},fx:{},stats:{dmg:0,tank:0,heal:0,kills:0,deaths:0,assists:0},damageBy:{},supportBy:{},morale:100,movementSpeed:clamp(def.sp||30,18,52),rng:isBoss?60:(def.rng||30),wp:'fist',ak:'claw',wx:'clear',tr:'aggr',g:'wild',protectedUntil:0,life:0,path:null,pi:0,pathUntil:0,skillCd:(def.K||[]).map((s,i)=>3+2.5*i),K:def.K||[],minions:def.minions||[],lastTarget:null,nextMinion:this.time+25};
      this.npcs.push(n);return n;
    }
    _npcSpawnBoss() {
      if(this.npcs.some(n=>n.isBoss&&!n.dead))return false;
      const def=GW_TOWER_BOSSES7[Math.floor(this.rng()*GW_TOWER_BOSSES7.length)],spots=this.map.bossSpawns,anchor=spots[Math.floor(this.rng()*spots.length)],pos=this._npcSpawnPoint(anchor.x,anchor.y,90)||freePoint(this.map,anchor.x,anchor.y);
      if(!pos)return false;
      const n=this._npcCreate(def,pos,def.floor,true);this._npcAnnounce('spawn',n);this._npcMinions(n,15+Math.floor(this.rng()*6));return true;
    }
    _npcMinions(b,n=2,species=null) {
      const count=Math.max(0,Math.min(n,30-this.npcs.filter(q=>!q.isBoss&&!q.dead).length));
      for(let i=0;i<count;i++){
        const pool=b.minions,def=species?pool.find(q=>q.k===species)||pool[Math.floor(this.rng()*pool.length)]:pool[Math.floor(this.rng()*pool.length)];
        if(!def)continue;const p=this._npcSpawnPoint(b.x,b.y,245)||this._npcSpawnPoint(b.x,b.y,360);if(p)this._npcCreate(def,p,b.floor,false);
      }
    }
    _npcHunt(u,allowPath) {
      const targets=this._npcVisible(u.side).sort((a,b)=>(b.isBoss-a.isBoss)||Math.hypot(u.x-a.x,u.y-a.y)-Math.hypot(u.x-b.x,u.y-b.y));
      if(targets.length){
        const t=targets[0];u.targetId=t.id;u.intent='hunt_boss';return this._setDest(u,t.x,t.y,allowPath);
      }
      // Search known public battlefield points, not hidden boss coordinates.
      const pts=this.map.objectives;
      const p=pts[(Math.floor(this.time/16)+fnv1a(u.id))%pts.length]||{x:this.map.W*.5,y:this.map.H*.5};
      u.intent='hunt_boss';u.targetId=null;return this._setDest(u,p.x,p.y,allowPath);
    }
    _npcDefeat(att,tg) {
      if(tg.dead)return;
      tg.dead=true;tg.mv=0;tg.at=0;tg.hp=0;tg.cast=null;tg.koAt=this.time;
      tg.koSeen={west:this._npcDetect('west',tg.x,tg.y),east:this._npcDetect('east',tg.x,tg.y)};
      if(!att.isNpc&&(att.side==='west'||att.side==='east')){
        const points=tg.isBoss?Math.round(100+tg.floor*1.5):Math.round(5+tg.floor/30);this.score[att.side]+=points;
        if(tg.isBoss)this._npcAnnounce('defeat',tg,att.side,points);
      }
      this.vfxQueue.push({k:'ko',x:tg.x,y:tg.y,id:tg.id});
    }
    _npcHeroCandidates(n,r=500) {return this.grid.query(n.x,n.y,r).filter(u=>!u.dead&&!u.retreated&&u.protectedUntil<=this.time&&Math.hypot(u.x-n.x,u.y-n.y)<=r&&hasLOS(this.map,n.x,n.y,u.x,u.y)).sort((a,b)=>Math.hypot(a.x-n.x,a.y-n.y)*axThreat(a)-Math.hypot(b.x-n.x,b.y-n.y)*axThreat(b));}
    _npcCastPlan(n,s,H){
      const [,kind,, , ,P]=s,dist=h=>Math.hypot(h.x-n.x,h.y-n.y),t=H[0];
      if(!t)return null;
      const p={x:n.x,y:n.y,a:Math.atan2(t.y-n.y,t.x-n.x)};
      if(kind==='summon')return dist(t)<300?p:null;
      if(kind==='zones'){
        const L=H.filter(h=>dist(h)<300);if(!L.length)return null;p.z=[];
        for(let i=0;i<P.n;i++){const h=L[i%L.length],j=i>=L.length?30:5;p.z.push({x:h.x+(this.rng()-.5)*j,y:h.y+(this.rng()-.5)*j});}return p;
      }
      if(kind==='leap'){const h=H.filter(h=>dist(h)>60&&dist(h)<260).pop();if(!h||!walkClear(this.map,n.x,n.y,h.x,h.y))return null;return {...p,tx:h.x,ty:h.y};}
      if(kind==='charge'){const h=H.filter(h=>dist(h)>40&&dist(h)<P.len).pop();if(!h)return null;p.a=Math.atan2(h.y-n.y,h.x-n.x);p.l=Math.min(P.len,dist(h)+12);while(p.l>16&&!walkClear(this.map,p.x,p.y,p.x+Math.cos(p.a)*p.l,p.y+Math.sin(p.a)*p.l))p.l-=8;return p.l>16?p:null;}
      if(kind==='wave')return H.some(h=>dist(h)>P.r0*.8&&dist(h)<P.r1)?p:null;
      if(kind==='drain'){const h=H.filter(h=>dist(h)<260).pop();return h?{...p,t:h.id,tx:h.x,ty:h.y}:null;}
      return dist(t)<(P.r||P.len||150)?p:null;
    }
    _npcResolve(n,c) {
      const s=c.s,P=s[5],p=c.p,kind=s[1],dist=h=>Math.hypot(h.x-p.x,h.y-p.y);
      if(kind==='summon'){this._npcMinions(n,P.n||2,P.species);return;}
      if((kind==='charge'||kind==='leap')&&!c.landed){
        const x=kind==='leap'?p.tx:p.x+Math.cos(p.a)*p.l,y=kind==='leap'?p.ty:p.y+Math.sin(p.a)*p.l;
        if(walkClear(this.map,n.x,n.y,x,y))n.npcAct={c:{...c,landed:true},x,y,x0:n.x,y0:n.y,t:0,dur:kind==='leap'?.5:.34};
        else this._npcResolve(n,{...c,landed:true});
        return;
      }
      if(kind==='roar'){for(const q of this.npcs)if(!q.dead&&Math.hypot(q.x-n.x,q.y-n.y)<(P.r||150))q.npcBuffUntil=this.time+(P.sd||6);}

      const seg=(h,a,len)=>{const dx=Math.cos(a),dy=Math.sin(a),d=(h.x-p.x)*dx+(h.y-p.y)*dy;return d>=0&&d<=len&&Math.abs((h.x-p.x)*dy-(h.y-p.y)*dx)<=((P.w||20)/2+6);};
      const inShape=h=>{
        if(kind==='wave')return dist(h)>=P.r0&&dist(h)<=P.r1;
        if(kind==='zones')return(p.z||[]).some(z=>Math.hypot(z.x-h.x,z.y-h.y)<=P.r);
        if(kind==='cone')return dist(h)<=P.len&&Math.abs(Math.atan2(Math.sin(Math.atan2(h.y-p.y,h.x-p.x)-p.a),Math.cos(Math.atan2(h.y-p.y,h.x-p.x)-p.a)))<=P.ang/2+.08;
        if(kind==='line'||kind==='charge')return seg(h,p.a,p.l||P.len);
        if(kind==='cross')return Array.from({length:P.n},(_,i)=>p.a+i*Math.PI*2/P.n).some(a=>seg(h,a,P.len));
        if(kind==='leap')return Math.hypot(h.x-p.tx,h.y-p.ty)<=P.r;
        if(kind==='drain')return h.id===p.t&&dist(h)<=260;
        return dist(h)<=(P.r||150);
      };
      for(const h of this._npcHeroCandidates(n,550).filter(inShape)){
        if(P.d)this._applyDamage(n,h,h.mx*P.d*(n.hp<n.mx*.25?1.15:1),true,true,false,s[0],false,{aoe:kind!=="drain",element:axElement(s[2])});
        if(h.dead)continue;
        const field={stun:'para',slow:'slw',poison:'poi',bleed:'bld',burn:'burn'}[P.st];
        if(field){const resist={stun:'stun',slow:'rslow',poison:'poi',bleed:'bld',burn:'fire'}[P.st];if(!ax(h,resist)||this.rng()>=ax(h,resist))h[field]=Math.max(h[field]||0,axDur(n,h,P.sd||1));}if(kind==='roar'&&P.st==='slow')h.para=Math.max(h.para||0,.5);
        if(kind==='drain'){n.npcDrain={id:h.id,end:this.time+(P.dur||4),dps:P.dps||.025,name:s[0]};}
        if((P.st==='knock'||kind==='pull')&&(!ax(h,'rknock')||this.rng()>=ax(h,'rknock'))){
          const a=Math.atan2(h.y-p.y,h.x-p.x)+(kind==='pull'?Math.PI:0),x=h.x+Math.cos(a)*42,y=h.y+Math.sin(a)*42;
          if(walkClear(this.map,h.x,h.y,x,y)){h.x=x;h.y=y;h.path=null;h.pathUntil=0;}
        }
      }
      n.at=.3;n.skillFx={kind,shape:P,el:s[2],p,until:this.time+.65};
      this.vfxQueue.push({k:'fct',x:n.x,y:n.y-40,txt:s[0],col:'#ffc1e6',kind:'sk'});
      this.vfxQueue.push({k:'npcSkill7',x:n.x,y:n.y,unitId:n.id,npc:true,boss:!!n.isBoss});
    }
    _npcStep(dt) {
      const elapsed=this.rules.battleDurationSec-this.battleLeft;
      if(this.rules.bossEnabled===false)return;
      if(elapsed+1e-6>=this.nextBossAt){this.nextBossAt+=120;this._npcSpawnBoss();}
      let npcPathBudget=3;
      for(const n of this.npcs){
        if(n.dead)continue;
        if(typeof this._stepSkillQueues7==='function'){this._stepSkillQueues7(n);if(n.dead)continue;}
        n.hit=Math.max(0,n.hit-dt);n.at=Math.max(0,n.at-dt);n.cd=Math.max(0,n.cd-dt);
        for(const k of ['para','slw','gd','wk','bf','bld','poi','burn','asb','blsA','blsD'])if(n[k]>0){if(['bld','poi','burn'].includes(k))n.hp=Math.max(1,n.hp-n.mx*.008*dt);n[k]=Math.max(0,n[k]-dt);}
        if(n.npcDrain){const d=n.npcDrain,t=this._combatLookup(d.id);if(!t||t.dead||this.time>=d.end||Math.hypot(t.x-n.x,t.y-n.y)>320||!hasLOS(this.map,n.x,n.y,t.x,t.y))n.npcDrain=null;
          else {const dv=this._applyDamage(n,t,t.mx*d.dps*dt,true,true,false,d.name,false,{periodic:true});n.hp=Math.min(n.mx,n.hp+dv*.5*axHeal(n,this.time));}}
        if(n.npcAct){const a=n.npcAct;a.t+=dt;const q=Math.min(1,a.t/a.dur),x=a.x0+(a.x-a.x0)*q,y=a.y0+(a.y-a.y0)*q;
          n.bjz=a.c.s[1]==='leap'?Math.sin(q*Math.PI)*32:0;n.at=.18;n.mv=1;
          if(walkClear(this.map,n.x,n.y,x,y)){n.x=x;n.y=y;}else a.t=a.dur;
          if(a.t>=a.dur){n.npcAct=null;n.bjz=0;this._npcResolve(n,a.c);}continue;}
        n.skillCd=n.skillCd.map(cd=>Math.max(0,cd-dt*(n.hp<n.mx*.25?1.4:1)));
        const H=this._npcHeroCandidates(n,510),taunted=n.tauntUntil>this.time?H.find(h=>h.id===n.tauntById):null,t=taunted||H[0];n.mv=0;n.lastTarget=t?.id||null;
        if(n.para>0){n.cast=null;continue;}
        if(n.cast){if(this.time>=n.cast.until){this._npcResolve(n,n.cast);n.cast=null;n.cd=Math.max(n.cd,.6);}continue;}
        if(n.isBoss&&this.time>=n.nextMinion&&t){n.nextMinion=this.time+35;this._npcMinions(n,4+Math.floor(this.rng()*3));}
        if(t&&n.cd<=0){
          for(let i=0;i<n.K.length;i++){
            if(n.skillCd[i]>0)continue;const s=n.K[i],p=this._npcCastPlan(n,s,H);if(!p)continue;
            n.cast={s,p,until:this.time+s[4]};n.skillCd[i]=s[3];n.dir=t.x>=n.x?1:-1;n.at=.3;break;
          }
          if(n.cast)continue;
        }
        if(t&&Math.hypot(t.x-n.x,t.y-n.y)<=n.rng){
          n.dir=t.x>=n.x?1:-1;if(n.cd<=0){n.cd=n.isBoss?1.35:1.8;n.at=.3;this._applyDamage(n,t,n.atk*(n.npcBuffUntil>this.time?1.2:1),false,false,false,null);}
          continue;
        }
        // Reposition and patrol, avoiding water, walls and props; no omniscient tracking.
        if(this.time>=n.pathUntil&&npcPathBudget>0){npcPathBudget--;const a=t||{x:n.hx+Math.cos(this.rng()*Math.PI*2)*115,y:n.hy+Math.sin(this.rng()*Math.PI*2)*115};this._setDest(n,a.x,a.y,true);n.pathUntil=this.time+2.5+(this.npcSeq%7)*.05;}
        let g=n.path?.[n.pi];while(g&&Math.hypot(g.x-n.x,g.y-n.y)<2){n.pi++;g=n.path[n.pi];}
        if(!g)continue;
        const d=Math.hypot(g.x-n.x,g.y-n.y),st=Math.min(d,n.movementSpeed*dt*(n.slw>0?.6:1)*([1,0,1.12,.90,.58,1][terrainAt(this.map,n.x,n.y)]||1)),x=n.x+(g.x-n.x)/Math.max(1,d)*st,y=n.y+(g.y-n.y)/Math.max(1,d)*st;
        if(walkClear(this.map,n.x,n.y,x,y)){n.dir=Math.abs(x-n.x)>.03?(x>=n.x?1:-1):n.dir;n.x=x;n.y=y;n.mv=1;}else{n.path=null;n.pathUntil=0;}
      }
      this.npcs=this.npcs.filter(n=>!n.dead||this.time-n.koAt<2.2);
    }

    _separateUnits() {
      const minSep=26;
      for(let i=0;i<this.units.length;i++){const a=this.units[i];if(a.dead||a.retreated)continue;
        for(const b of this.grid.query(a.x,a.y,minSep)){if(b===a||b.dead||b.retreated||a.id>=b.id)continue;
          let dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy);
          if(d<.01){const ang=(fnv1a(a.id+'/'+b.id)%6283)/1000;dx=Math.cos(ang);dy=Math.sin(ang);d=1;}
          if(d>=minSep)continue;
          const push=Math.min(1.8,(minSep-d)*.10),px=dx/d*push,py=dy/d*push;
          if(walkClear(this.map,a.x,a.y,a.x+px,a.y+py)){a.x+=px;a.y+=py;}
          if(walkClear(this.map,b.x,b.y,b.x-px,b.y-py)){b.x-=px;b.y-=py;}
        }
      }
    }

    _rebuildGridAndFoW() {
      this.grid.clear();
      const nf=this.phase==='prep'?0:nightFactor7(this.rules.battleDurationSec-this.battleLeft);
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (u.dead || u.retreated) continue;
        // Single active Local Zone Weather per unit (zero double-stacking!)
        const wz = weatherAtPoint(this.map.weatherZones, u.x, u.y);
        u.wx = wz ? wz.wx : 'clear';
        u.wxZoneId = wz ? wz.id : 'wz_center';
        u.terr = terrainAt(this.map, u.x, u.y);
        u.inForest = (u.terr === 3);
        u.onHighGround = (u.terr === 5);
        updateDayNight7(this,u,nf);
        u.stealthed = u.inForest && (this.time - u.lastActTime >= 3.0);
        this.grid.insert(u);
      }

      this.fow.west.clear();
      this.fow.east.clear();
      for (const side of ['west', 'east']) {
        const opp = side === 'west' ? 'east' : 'west';
        const detectors = [];
        for (let i = 0; i < this.units.length; i++) {
          const u = this.units[i];
          if (u.side !== side || u.dead || u.retreated) continue;
          const w = TOWER_WX[u.wx] || TOWER_WX.clear;
          const cmdVis = u.cmd && (u.cmd.id === 'observe' || u.cmd.id === 'scout_area' || u.cmd.id === 'patrol') ? 1.18 : 1.0;
          const r = (u.isScout ? 470 : 350) * (u.nightVision7||1) * w.visionMul * (u.onHighGround ? 1.28 : 1.0) * cmdVis;
          detectors.push({ x: u.x, y: u.y, r, u });
        }
        for (let i = 0; i < this.map.objectives.length; i++) {
          const o = this.map.objectives[i];
          if (o.type === 'watchtower' && o.owner === side) detectors.push({ x: o.x, y: o.y, r: o.visionR || 720, u: null });
        }
        for (let i = 0; i < this.units.length; i++) {
          const e = this.units[i];
          if (e.side !== opp || e.dead || e.retreated) continue;
          const stealthMul = e.stealthed ? (e.cmd && (e.cmd.id === 'hide' || e.cmd.id === 'ambush') ? 0.38 : 0.50) : 1.0;
          for (let j = 0; j < detectors.length; j++) {
            const d = detectors[j];
            const effR = d.r * stealthMul;
            const dx = e.x - d.x, dy = e.y - d.y;
            if (dx * dx + dy * dy <= effR * effR && hasLOS(this.map, d.x, d.y, e.x, e.y)) {
              this.fow[side].add(e.id);
              if (d.u) d.u.stats.recon += 0.03;
              break;
            }
          }
        }
      }
    }

    _bestWeatherZoneFor(u) {
      let best = this.map.weatherZones[0], bestVal = -999;
      for (const z of this.map.weatherZones) {
        const w = TOWER_WX[z.wx] || TOWER_WX.clear;
        let sc = ((w.el && w.el[u.elm]) || 1) * 100 - 100;
        if (u.race === 'beast' && z.wx === 'fog') sc += 18;
        if (u.isRanged && w.rangedMiss > 0) sc -= 28;
        if (u.isRanged && w.rangeMul < 1 && !u.isScout) sc -= 20;
        if (z.wx === 'blood' && FEARLESS_TRAITS.has(u.tr)) sc += 20;
        if (z.wx === 'blood' && u.g === 'fear') sc -= 35;
        if (sc > bestVal) { bestVal = sc; best = z; }
      }
      return best;
    }

    _unfavorableWeathersFor(u) {
      const bad = new Set();
      for (const [k, w] of Object.entries(TOWER_WX)) {
        let sc = ((w.el && w.el[u.elm]) || 1) - 1;
        if (u.isRanged && (w.rangedMiss > 0.1 || w.rangeMul < 1)) sc -= 0.25;
        if (k === 'blood' && u.g === 'fear') sc -= 0.35;
        if (k === 'storm') sc -= 0.12;
        if (sc < -0.15) bad.add(k);
      }
      return bad;
    }

    _setDest(u, tx, ty, allowPath, pathOpts) {
      const ix=Number(String(u.id).split('_').pop())||0,lane=((ix%5)-2)/2;
      if(!u.isNpc&&u.targetId&&['combat','attack','pressure','hunt_boss'].includes(u.intent)){
        const tg=this._combatLookup(u.targetId);
        if(tg&&!tg.dead&&Math.hypot(tg.x-tx,tg.y-ty)<1){
          const w=TOWER_WX[u.wx]||TOWER_WX.clear,r=u.rng*(u.isRanged&&!u.isScout?w.rangeMul:1)*(u.isRanged&&u.onHighGround?1.22:1),
           d=Math.hypot(tg.x-u.x,tg.y-u.y);
          if(d<=r&&hasLOS(this.map,u.x,u.y,tg.x,tg.y)){u.tx=u.x;u.ty=u.y;u.path=null;u.pi=0;u.pathUntil=0;return false;}
          if(d>r){const a=Math.atan2(u.y-tg.y,u.x-tg.x)+lane*.52,rad=Math.max(22,r*.75),
              x=tg.x+Math.cos(a)*rad,y=tg.y+Math.sin(a)*rad;
            if(!pointBlocked(this.map,x,y)&&hasLOS(this.map,x,y,tg.x,tg.y)){tx=x;ty=y;}}
        }
      }
      const dest=freePoint(this.map,clamp(tx,100,this.map.W-100),clamp(ty,100,this.map.H-100));
      if(!dest){u.mv=0;return false;}u.tx=dest.x;u.ty=dest.y;
      if(Math.hypot(u.tx-u.x,u.ty-u.y)<2){u.path=null;u.pi=0;u.pathUntil=0;return false;}
      const moved=Math.hypot(u.tx-(u._ptx??u.tx),u.ty-(u._pty??u.ty))>120,
        mode=(pathOpts?.preferForest?1:0)+'/'+(pathOpts?.avoidMud?1:0)+'/'+[...(pathOpts?.avoidWx||[])].sort().join(','),
        active=u.path?.length&&u.pi<u.path.length,
        changed=(u._routeMode!==mode),
        // Static geometry: continue a valid route rather than rerun A* on a timer.
        // Moving targets/preferences get a bounded refresh; failed/blocked routes retry.
        retry=!active&&(!u.path||this.time>=u.pathUntil),
        replan=(moved||changed)&&this.time>=(u.repathAt||0);
      if (allowPath && (retry || replan)) {
        u.path = findPath(this.map, u.x, u.y, u.tx, u.ty, {...pathOpts,lane:u.isNpc?0:lane});
        u.pi = 0;
        u._ptx = u.tx; u._pty = u.ty;u._routeMode=mode;
        u.pathUntil=this.time+(u.path.length?5.0:1.2);u.repathAt=this.time+0.65;
        return true;
      }
      return false;
    }

    _thinkUnit(u, allowPath) {
      if (u.cmd && this.tick > u.cmd.untilTick) { u.cmd = null; u.cmdState = 'idle'; }
      if(u.recovering&&u.cmd?.id!=='recover_base')u.recovering=false;
      const base = this.map.bases[u.side];
      const oppBase = this.map.bases[u.side === 'west' ? 'east' : 'west'];
      if(u.cmd?.id==='recover_base'){
        u.intent=u.recovering?'recovering':'recover_base';u.targetId=null;
        return this._setDest(u,base.cx,base.cy,allowPath,{avoidMud:true});}
      const visEnemies = [...this.units.filter(e => e.side !== u.side && !e.dead && !e.retreated && this.fow[u.side].has(e.id)),...this._npcVisible(u.side)];
      const allies = this.units.filter(a => a.side === u.side && !a.dead && !a.retreated && a !== u);

      const nearAllies = this.grid.query(u.x, u.y, 260).filter(a => a.side === u.side && !a.dead && !a.retreated && a !== u);
      const nearEnemies = this.grid.query(u.x, u.y, 260).filter(e => e.side !== u.side && !e.dead && !e.retreated && this.fow[u.side].has(e.id));
      const rallyAlly = nearAllies.some(a => RALLY_TRAITS.has(a.tr) && a.morale > 60);
      if (rallyAlly) u.morale = Math.min(100, u.morale + 1.8);
      if (nearEnemies.length >= nearAllies.length + 2) {
        const fearM = ((TOWER_WX[u.wx] || TOWER_WX.clear).fearMul || 1) * (1 - (u.elRes.fear || 0));
        u.morale = Math.max(0, u.morale - (u.g === 'fear' ? 4.5 : FEARLESS_TRAITS.has(u.tr) ? 0.8 : 2.2) * fearM);
      } else {
        u.morale = Math.min(100, u.morale + 0.8);
      }
      u.rout = u.morale < (u.g === 'fear' ? 40 : 22) && !FEARLESS_TRAITS.has(u.tr);

      const pickEnemy = (biasFn) => {
        let best = null, bestSc = -1e9;
        for (const e of visEnemies) {
          const d = Math.hypot(e.x - u.x, e.y - u.y);
          const sc = -d + (biasFn ? biasFn(e, d) : 0);
          if (sc > bestSc) { bestSc = sc; best = e; }
        }
        return best;
      };
      const nearestForest = () => this.map.forests.slice().sort((a, b) =>
        Math.hypot(a.x + a.w / 2 - u.x, a.y + a.h / 2 - u.y) - Math.hypot(b.x + b.w / 2 - u.x, b.y + b.h / 2 - u.y)
      )[0];
      const nearestBridge = () => this.map.bridges.slice().sort((a, b) =>
        Math.hypot(a.cx - u.x, a.cy - u.y) - Math.hypot(b.cx - u.x, b.cy - u.y)
      )[0];

      if (u.rout&&u.cmd?.id!=='rally') {
        u.intent = 'rout'; u.targetId = null;
        return this._setDest(u, base.cx, base.cy, allowPath, { avoidMud: true });
      }
      if(u.tauntUntil>this.time&&u.cmd?.id!=='retreat'&&u.cmd?.id!=='hide'){const q=combatLookup7(this,u.tauntById);if(alive7(q)&&q.side!==u.side&&skillNear7(u,q,210)&&hasLOS(this.map,u.x,u.y,q.x,q.y)){u.intent='combat';u.targetId=q.id;return this._setDest(u,q.x,q.y,allowPath);}}

      // ALL 24 MASTER COMMANDS — Distinct Real Behavioral Handlers
      const c = u.cmd;
      if (c) {
        const cid = c.id;
        if(cid==='hunt_boss')return this._npcHunt(u,allowPath);
        if (cid === 'retreat') {
          u.intent = 'retreat'; u.targetId = null;
          return this._setDest(u, base.cx, base.cy, allowPath, { avoidMud: true, avoidWx: this._unfavorableWeathersFor(u) });
        }
        if (cid === 'hold_pos') {
          u.intent = 'hold_pos';
          const inRng = pickEnemy((e, d) => d <= u.rng * 1.15 && hasLOS(this.map, u.x, u.y, e.x, e.y) ? 500 : -5000);
          u.targetId = inRng && Math.hypot(inRng.x - u.x, inRng.y - u.y) <= u.rng * 1.15 ? inRng.id : null;
          return this._setDest(u, c.anchorX, c.anchorY, allowPath);
        }
        if (cid === 'hide') {
          u.intent = 'hide'; u.targetId = null;
          const f = nearestForest();
          return this._setDest(u, f.x + f.w * 0.5, f.y + f.h * 0.5, allowPath, { preferForest: true });
        }
        if (cid === 'ambush') {
          u.intent = 'ambush';
          const f = nearestForest();
          const closeE = pickEnemy((e, d) => d < (u.isRanged ? u.rng : 150) ? 800 : -4000);
          if (u.inForest && closeE && Math.hypot(closeE.x - u.x, closeE.y - u.y) <= (u.isRanged ? u.rng : 150)) {
            u.targetId = closeE.id; u.ambushReady = true;
            return this._setDest(u, closeE.x, closeE.y, allowPath);
          }
          u.targetId = null;
          return this._setDest(u, f.x + f.w * 0.5, f.y + f.h * 0.5, allowPath, { preferForest: true });
        }
        if (cid === 'observe') {
          u.intent = 'observe'; u.targetId = null;
          const e = pickEnemy();
          if (e) {
            const ang = Math.atan2(u.y - e.y, u.x - e.x);
            return this._setDest(u, e.x + Math.cos(ang) * 330, e.y + Math.sin(ang) * 330, allowPath, { preferForest: true });
          }
          const wt = this.map.objectives.find(o => o.type === 'watchtower') || this.map.objectives[0];
          return this._setDest(u, wt.x, wt.y, allowPath);
        }
        if (cid === 'patrol') {
          u.intent = 'patrol';
          const pts = [{ x: 2000, y: 720 }, { x: 2400, y: 1055 }, { x: 2800, y: 2480 }, { x: 2400, y: 2145 }];
          const wp = pts[u.patrolIdx % pts.length];
          if (Math.hypot(wp.x - u.x, wp.y - u.y) < 120) u.patrolIdx = (u.patrolIdx + 1) % pts.length;
          const closeE = pickEnemy((e, d) => d < 280 ? 400 : -2000);
          u.targetId = closeE && Math.hypot(closeE.x - u.x, closeE.y - u.y) < 280 ? closeE.id : null;
          return this._setDest(u, u.targetId ? closeE.x : wp.x, u.targetId ? closeE.y : wp.y, allowPath);
        }
        if (cid === 'scout_area') {
          u.intent = 'scout_area'; u.targetId = null;
          const obj = (c.target && c.target.objId && this.map.objectives.find(o => o.id === c.target.objId))
            || this.map.objectives.find(o => o.owner !== u.side) || this.map.objectives[0];
          if (nearEnemies.length >= 2) return this._setDest(u, base.cx, u.y, allowPath, { preferForest: true });
          return this._setDest(u, obj.x, obj.y, allowPath, { preferForest: true, avoidMud: true });
        }
        if (cid === 'advance_cautious') {
          u.intent = 'advance_cautious';
          const obj = (c.target && c.target.objId && this.map.objectives.find(o => o.id === c.target.objId)) || this.map.objectives[0];
          const e = pickEnemy((en, d) => d < 260 ? 300 : -1500);
          u.targetId = e && Math.hypot(e.x - u.x, e.y - u.y) < 260 ? e.id : null;
          return this._setDest(u, u.targetId ? e.x : obj.x, u.targetId ? e.y : obj.y, allowPath, { preferForest: true, avoidMud: true, avoidWx: this._unfavorableWeathersFor(u) });
        }
        if (cid === 'flank_left' || cid === 'flank_right') {
          u.intent = cid;
          const laneY = cid === 'flank_left' ? 480 : 2720;
          const crossed = u.side === 'west' ? u.x > 2500 : u.x < 2300;
          const backE = pickEnemy(e => (e.isHealer ? 450 : e.isRanged ? 320 : 0));
          if (crossed && backE) {
            u.targetId = backE.id;
            return this._setDest(u, backE.x, backE.y, allowPath, { preferForest: true });
          }
          u.targetId = null;
          return this._setDest(u, u.side === 'west' ? 2850 : 1950, laneY, allowPath, { preferForest: true });
        }
        if (cid === 'lure') {
          u.intent = 'lure';u.lureWithdraw=false;
          const e = pickEnemy();
          if (e) {
            u.targetId = e.id;
            const d = Math.hypot(e.x - u.x, e.y - u.y);
            if (d < Math.max(180, u.rng * 0.85)) {
              u.lureWithdraw=true;
              const fav = this._bestWeatherZoneFor(u),fx=fav.x+fav.w*.5,fy=fav.y+fav.h*.5,dx=u.x-e.x,dy=u.y-e.y,len=Math.hypot(dx,dy)||1;
              // Prefer the favorable zone when it takes us away from the pursuer.
              // Otherwise move outward, not toward the enemy, between attacks.
              if((fx-u.x)*dx+(fy-u.y)*dy>0)return this._setDest(u,fx,fy,allowPath);
              return this._setDest(u,u.x+dx/len*260,u.y+dy/len*260,allowPath);
            }
            return this._setDest(u, e.x, e.y, allowPath);
          }
          const fav = this._bestWeatherZoneFor(u);
          return this._setDest(u, fav.x + fav.w * 0.5, fav.y + fav.h * 0.5, allowPath);
        }
        if (cid === 'cut_retreat') {
          u.intent = 'cut_retreat';
          const lowE = pickEnemy(e => (e.hp / e.mx < 0.45 ? 550 : 0) + (e.intent === 'retreat' || e.intent === 'rout' ? 600 : 0));
          if (lowE) { u.targetId = lowE.id; return this._setDest(u, lowE.x, lowE.y, allowPath); }
          return this._setDest(u, (oppBase.cx + 2400) * 0.5, 1600, allowPath);
        }
        if (cid === 'escort') {
          u.intent = 'escort';
          const vip = c.target?.allyId?allies.find(a=>a.id===c.target.allyId):(allies.find(a => a.isHealer || a.isRanged) || allies[0]);
          if (vip) {
            const threat = pickEnemy(e => Math.hypot(e.x - vip.x, e.y - vip.y) < 220 ? 500 : -1000);
            u.targetId = threat && Math.hypot(threat.x - vip.x, threat.y - vip.y) < 220 ? threat.id : null;
            return this._setDest(u, vip.x + (u.side === 'west' ? 42 : -42), vip.y, allowPath);
          }
          u.cmd=null;u.cmdState='idle';u.targetId=null;
        }
        if (cid === 'rescue_ally') {
          u.intent = 'rescue_ally';
          const hurt = c.target?.allyId?allies.find(a=>a.id===c.target.allyId):allies.slice().sort((a, b) => (a.hp / a.mx) - (b.hp / b.mx))[0];
          if (hurt) {
            const threat = pickEnemy(e => Math.hypot(e.x - hurt.x, e.y - hurt.y) < 200 ? 600 : -800);
            u.targetId = threat && Math.hypot(threat.x - hurt.x, threat.y - hurt.y) < 200 ? threat.id : null;
            if (Math.hypot(hurt.x - u.x, hurt.y - u.y) < 120) u.stats.rescues += 0.1;
            return this._setDest(u, hurt.x, hurt.y, allowPath);
          }
          u.cmd=null;u.cmdState='idle';u.targetId=null;
        }
        if (cid === 'rally') {
          u.intent = 'rally';
          const cx = allies.length ? allies.reduce((s, a) => s + a.x, 0) / allies.length : base.cx;
          const cy = allies.length ? allies.reduce((s, a) => s + a.y, 0) / allies.length : base.cy;
          u.morale = Math.min(100, u.morale + 1.5);
          const closeE = pickEnemy((e, d) => d < 240 ? 300 : -2000);
          u.targetId = closeE && Math.hypot(closeE.x - u.x, closeE.y - u.y) < 240 ? closeE.id : null;
          return this._setDest(u, cx, cy, allowPath);
        }
        if (cid === 'split') {
          u.intent = 'split';
          const pushX = nearAllies.reduce((s, a) => s + (u.x - a.x), 0) || (u.side === 'west' ? 1 : -1);
          const pushY = nearAllies.reduce((s, a) => s + (u.y - a.y), 0) || (u.sector === 'north' ? -1 : 1);
          const m = Math.hypot(pushX, pushY) || 1;
          const e = pickEnemy();
          u.targetId = e ? e.id : null;
          return this._setDest(u, u.x + (pushX / m) * 260, u.y + (pushY / m) * 260, allowPath);
        }
        if (cid === 'guard_backline') {
          u.intent = 'guard_backline';
          const back = allies.filter(a => a.isHealer || a.isRanged);
          const bx = back.length ? back.reduce((s, a) => s + a.x, 0) / back.length : base.cx;
          const by = back.length ? back.reduce((s, a) => s + a.y, 0) / back.length : base.cy;
          const threat = pickEnemy(e => Math.hypot(e.x - bx, e.y - by) < 280 ? 500 : -1000);
          u.targetId = threat && Math.hypot(threat.x - bx, threat.y - by) < 280 ? threat.id : null;
          return this._setDest(u, bx + (u.side === 'west' ? 90 : -90), by, allowPath);
        }
        if (cid === 'guard_choke') {
          u.intent = 'guard_choke';
          const br = nearestBridge();
          const e = pickEnemy(en => Math.hypot(en.x - br.cx, en.y - br.cy) < 280 ? 450 : -1000);
          u.targetId = e && Math.hypot(e.x - br.cx, e.y - br.cy) < 280 ? e.id : null;
          return this._setDest(u, br.cx + (u.side === 'west' ? -40 : 40), br.cy, allowPath);
        }
        if (cid === 'weather_stance') {
          u.intent = 'weather_stance';
          const z = this._bestWeatherZoneFor(u);
          const e = pickEnemy(en => en.wxZoneId === z.id ? 400 : 0);
          u.targetId = e && Math.hypot(e.x - u.x, e.y - u.y) < 380 ? e.id : null;
          return this._setDest(u, z.x + z.w * 0.5, z.y + z.h * 0.5, allowPath);
        }
        if (cid === 'avoid_hazard') {
          u.intent = 'avoid_hazard';
          const z = this._bestWeatherZoneFor(u);
          const e = pickEnemy((en, d) => d < u.rng + 80 ? 200 : -1500);
          u.targetId = e && Math.hypot(e.x - u.x, e.y - u.y) < u.rng + 80 ? e.id : null;
          return this._setDest(u, z.x + z.w * 0.5, z.y + z.h * 0.5, allowPath, { avoidMud: true, avoidWx: this._unfavorableWeathersFor(u) });
        }
        if (cid === 'capture_obj') {
          u.intent = 'capture_obj';
          const obj = (c.target && c.target.objId && this.map.objectives.find(o => o.id === c.target.objId))
            || this.map.objectives.find(o => o.owner !== u.side) || this.map.objectives[0];
          const e = pickEnemy(en => Math.hypot(en.x - obj.x, en.y - obj.y) < 240 ? 400 : -800);
          u.targetId = e && Math.hypot(e.x - obj.x, e.y - obj.y) < 240 ? e.id : null;
          return this._setDest(u, obj.x, obj.y, allowPath, { avoidMud: true });
        }
        if (cid === 'defend') {
          u.intent = 'defend';
          const obj = (c.target && c.target.objId && this.map.objectives.find(o => o.id === c.target.objId))
            || this.map.objectives.find(o => o.owner === u.side) || this.map.objectives[0];
          const e = pickEnemy(en => Math.hypot(en.x - obj.x, en.y - obj.y) < 300 ? 450 : -1500);
          u.targetId = e && Math.hypot(e.x - obj.x, e.y - obj.y) < 300 ? e.id : null;
          return this._setDest(u, obj.x + (u.side === 'west' ? -45 : 45), obj.y, allowPath);
        }
        if (cid === 'attack' || cid === 'pressure') {
          u.intent = cid;
          const e = pickEnemy(en => (cid === 'pressure' && en.hp / en.mx < 0.45 ? 360 : 0));
          if (e) { u.targetId = e.id; return this._setDest(u, e.x, e.y, allowPath); }
          const obj = this.map.objectives.find(o => o.owner !== u.side) || this.map.objectives[0];
          return this._setDest(u, obj.x, obj.y, allowPath);
        }
      }

      // Autonomous Trait-Driven Tactical AI
      if (u.g === 'care' || u.isHealer) {
        const hurt = allies.filter(a => a.hp / a.mx < 0.48).sort((a, b) => (a.hp / a.mx) - (b.hp / b.mx))[0];
        if (hurt && Math.hypot(hurt.x - u.x, hurt.y - u.y) < 620) {
          u.intent = 'support_ally';
          const threat = pickEnemy(e => Math.hypot(e.x - hurt.x, e.y - hurt.y) < 200 ? 500 : -1000);
          u.targetId = threat && Math.hypot(threat.x - hurt.x, threat.y - hurt.y) < 200 ? threat.id : null;
          return this._setDest(u, hurt.x + (u.side === 'west' ? -40 : 40), hurt.y, allowPath);
        }
      }
      const badWx = SMART_TRAITS.has(u.tr) ? this._unfavorableWeathersFor(u) : null;
      if (u.isRanged && !u.onHighGround && !visEnemies.length) {
        const hg = this.map.highGrounds.slice().sort((a, b) =>
          Math.hypot(a.x + a.w / 2 - u.x, a.y + a.h / 2 - u.y) - Math.hypot(b.x + b.w / 2 - u.x, b.y + b.h / 2 - u.y)
        )[0];
        if (hg && Math.hypot(hg.x + hg.w / 2 - u.x, hg.y + hg.h / 2 - u.y) < 550) {
          u.intent = 'take_highground';
          return this._setDest(u, hg.x + hg.w / 2, hg.y + hg.h / 2, allowPath, { avoidWx: badWx });
        }
      }
      if ((u.role === 'flank' || u.role === 'scout' || u.cs === 'assassin') && !visEnemies.length) {
        const goalY=u.sector==='north'?580:u.sector==='south'?2620:1580; const f=this.map.forests.slice().sort((a,b)=>Math.hypot(a.x+a.w/2-u.x,(a.y+a.h/2-goalY)*.85)-Math.hypot(b.x+b.w/2-u.x,(b.y+b.h/2-goalY)*.85))[0];
        u.intent = 'flank_stealth';
        return this._setDest(u, f.x + f.w * 0.5, f.y + f.h * 0.5, allowPath, { preferForest: true, avoidWx: badWx });
      }
      const enemy = pickEnemy(e => {
        let b = 0;
        if (u.role === 'flank' && (e.isHealer || e.isRanged)) b += 260;
        if (SMART_TRAITS.has(u.tr) && e.hp / e.mx < 0.35) b += 220;
        if (u.g === 'wild' && e.mx > u.mx) b += 150;
        if (hasLOS(this.map, u.x, u.y, e.x, e.y)) b += 90;
        return b;
      });
      if (enemy) {
        u.targetId = enemy.id;
        u.intent = u.g === 'fear' && u.hp / u.mx < 0.4 ? 'kite_back' : 'combat';
        if (u.intent === 'kite_back') return this._setDest(u, base.cx, base.cy, allowPath, { avoidMud: true });
        return this._setDest(u, enemy.x, enemy.y, allowPath, { avoidWx: badWx });
      }
      const sectorPref = u.sector === 'north' ? 'obj_nwatch' : u.sector === 'south' ? 'obj_swatch' : 'obj_center';
      const obj = this.map.objectives.find(o => o.id === sectorPref && o.owner !== u.side)
        || this.map.objectives.find(o => o.owner !== u.side)
        || this.map.objectives[0];
      u.intent = 'advance_obj'; u.targetId = null;
      const off=(fnv1a(u.id+'/'+obj.id)%6283)/1000;
      return this._setDest(u,obj.x+Math.cos(off)*82,obj.y+Math.sin(off)*82,allowPath,{avoidMud:true,avoidWx:badWx});
    }

    _say(u,kind,other=null){
      if(!u||u.dead||u.retreated||this.time<(u.speechNext||0)||this.time<(u.speechUntil||0)||this.time<(this.dialogueSide[u.side]||0))return;
      const d=GW_DIALOG_R5,g=u.g||'lead',pool=kind==='wx'?d.wx[u.wx]?.[g]:kind==='trait'?d.trait[u.tr]:d[kind]?.[g];
      if(!pool?.length)return;
      const h=fnv1a(this.matchId+'/'+u.id+'/'+kind+'/'+Math.floor(this.time));
      let text=pool[h%pool.length].replace(/\{X\}/g,other?.n||'เพื่อน').replace(/อย่าตาย/g,'อย่าล้ม').replace(/ตายแล้ว/g,'ล้มแล้ว');
      u.speech=text.slice(0,105);u.speechType=kind;u.speechUntil=this.time+4;u.speechNext=this.time+14+h%12;this.dialogueSide[u.side]=this.time+2.2;
    }
    _ambientSpeech(){
      for(const side of ['west','east']){
        if(this.time<(this.dialogueSide[side]||0))continue;
        const us=this.units.filter(u=>u.side===side&&!u.dead&&!u.retreated&&this.time>=(u.speechNext||0));
        if(!us.length)continue;
        const n=fnv1a(this.matchId+'/'+side+'/'+Math.floor(this.time)),u=us[n%us.length];
        const hurt=this.grid.query(u.x,u.y,220).find(a=>a!==u&&a.side===side&&!a.dead&&a.hp/a.mx<.3);
        if(hurt){this._say(u,'low',hurt);continue;}
        if(u.wx!=='clear'&&u.lastTalkWx!==u.wx){u.lastTalkWx=u.wx;this._say(u,'wx');continue;}
        if(n%6===0)this._say(u,'trait');
      }
    }
    _activateAura8(uid,side) {
      const u=this.units.find(a=>a.uid===uid&&a.side===side&&!a.dead&&!a.retreated);
      if(this.phase!=='live')return {ok:false,error:'aura_live_only'};
      if(!u)return {ok:false,error:'hero_unavailable'};
      if(!u.aura||!GW_AURA8[u.aura.t])return {ok:false,error:'aura_not_equipped'};
      if(u.auraAct8||u.auraCd8>this.time)return {ok:false,error:'aura_cooldown',retryAfterMs:Math.ceil(Math.max(0,u.auraCd8-this.time)*1000)};
      const a=u.aura,t=a.t,d=GW_AURA8[t],v=auraVal8(t,a.g,a.lv),duration=auraDuration8(t,a.g),cd=auraCooldown8(t,a.g,a.lv);
      const E={war:{pa:1},arc:{ma:1},bul:{def:1},vit:{hp:1},kng:{pa:1,ma:1},god:{pa:1,ma:1,def:1,hp:1},bsk:{pa:1,ma:1,aspd:.85},chr:{aspd:1},aby:{pa:1,ma:1,def:1,hp:1}}[t]||{};
      const base=u.auraBase8||{pa:u.pa,ma:u.ma,pd:u.pdU/.64,md:u.mdU/.64,hp:u.mx/3.48,hpUnit:3.48},p=v/100,m={};
      if(E.pa||E.ma){m.atk=((E.pa?base.pa:0)+(E.ma?base.ma:0))*p*.64;u.atk+=m.atk;}
      if(E.def){m.pd=base.pd*p*.64;m.md=base.md*p*.64;u.pdU+=m.pd;u.mdU+=m.md;}
      if(E.hp){m.hp=base.hp*p*base.hpUnit;const ratio=u.hp/u.mx;u.mx+=m.hp;u.hp=u.mx*ratio;}
      if(E.aspd||t==='sto'){m.aspd=v*(E.aspd||1);u.mods.aspd=(u.mods.aspd||0)+m.aspd;}
      if(t==='rea'){m.crit=v;m.cdmg=Math.round(v*2.5);u.mods.crit=(u.mods.crit||0)+m.crit;u.mods.cdmg=(u.mods.cdmg||0)+m.cdmg;}
      if(t==='sha'){m.dodge=v;u.mods.dodge=(u.mods.dodge||0)+m.dodge;}
      if(t==='aeg')u.auraShield8=axShield(u,u.mx*p);
      u.auraAct8={t,v,start:this.time,until:this.time+duration,next:this.time+(t==='thh'||t==='dec'?0:({spr:1,inf:1,bsk:2,frz:2,cur:2,chr:1,sol:3,aby:4}[t]||999)),pulses:0,m};
      u.auraCd8=this.time+duration+cd;
      u.lastActTime=this.time;u.stealthed=false;
      this.vfxQueue.push({k:'fct',x:u.x,y:u.y-40,txt:'✦ '+d.n,col:d.c,kind:'sk'});
      this._stepAura8(u);
      return {ok:true,outcome:'accepted',speech:d.n,reason:'ปลดปล่อยออร่าที่สวมใส่',cmdId:'activate_aura',simTick:this.tick,duration,cooldown:cd};
    }
    _endAura8(u,expired) {
      const a=u.auraAct8;if(!a)return;const m=a.m||{};
      if(m.atk)u.atk-=m.atk;if(m.pd)u.pdU-=m.pd;if(m.md)u.mdU-=m.md;
      if(m.hp){const ratio=u.hp/u.mx;u.mx=Math.max(1,u.mx-m.hp);u.hp=u.mx*ratio;}
      for(const k of ['aspd','crit','cdmg','dodge'])if(m[k])u.mods[k]=(u.mods[k]||0)-m[k];
      if(expired&&a.t==='und'&&!u.dead&&u.hp>0)this._auraHeal8(u,u.mx*a.v/100);
      u.auraShield8=0;u.auraAct8=null;
    }
    _auraHeal8(u,amt){const d=Math.max(0,Math.min(u.mx-u.hp,amt*axHeal(u,this.time)));if(d){u.hp+=d;u.stats.heal+=d;this.vfxQueue.push({k:'fct',x:u.x,y:u.y-34,txt:'+'+Math.round(d),col:'#95e4bb',kind:'heal'});}}
    _stepAura8(u) {
      const a=u.auraAct8;if(!a)return;
      if(u.dead||u.retreated){this._endAura8(u,false);return;}
      if(this.time+1e-6>=a.until){this._endAura8(u,true);return;}
      if(this.time+1e-6<a.next)return;
      const t=a.t,v=a.v,p=v/100,interval=({spr:1,inf:1,bsk:2,frz:2,cur:2,dec:.5,thh:2,chr:1,sol:3,aby:4})[t]||999;
      a.next+=interval;a.pulses++;
      if(t==='spr')this._auraHeal8(u,u.mx*p);
      if(t==='bsk')u.hp=Math.max(1,u.hp-u.mx*.01);
      if(t==='sol')this._auraHeal8(u,u.mx*.015);
      const r=({inf:78,frz:92,cur:102,dec:110,thh:95,chr:130,sol:100,aby:105})[t];if(!r||t==='thh'&&a.pulses>5)return;
      const foes=visibleEnemies7(this,u,r).filter(e=>hasLOS(this.map,u.x,u.y,e.x,e.y));
      for(const e of foes){
        if(t==='frz'&&(!ax(e,'rslow')||this.rng()>=ax(e,'rslow')))e.slw=Math.max(e.slw||0,axDur(u,e,2.5));
        if(t==='cur'&&(!ax(e,'rcurse')||this.rng()>=ax(e,'rcurse'))){e.auraWeak8=Math.max(e.auraWeakUntil8>this.time?e.auraWeak8||0:0,p);e.auraWeakUntil8=this.time+2.5;e.auraCurseUntil8=this.time+2.5;}
        if(t==='dec'){e.auraConfuseUntil8=a.until;e.auraConfuse8=p;}
        if(t==='thh'&&(!ax(e,'stun')||this.rng()>=ax(e,'stun')))e.para=Math.max(e.para||0,axDur(u,e,1));
        if(t==='chr'){if(!ax(e,'rslow')||this.rng()>=ax(e,'rslow'))e.slw=Math.max(e.slw||0,axDur(u,e,2));e.cd=(e.cd||0)+.15;}
        if(['inf','frz','thh','sol','aby'].includes(t))this._applyDamage(u,e,u.atk*p*(t==='aby'?1.5:1),true,true,false,GW_AURA8[t].n,true,{aura:true,periodic:true});
      }
    }

    _respawnUnit(u) {
      this._endAura8(u,false);u.auraConfuseUntil8=u.auraWeakUntil8=u.auraCurseUntil8=0;
      const b=this.map.bases[u.side];
      u.dead=false;u.koAt=0;u.koSeen={};u.respawnAt=0;u.recovering=false;u.speech='';u.speechUntil=0;u.life=(u.life||0)+1;
      u.x=u.tx=clamp(u.homeX,b.x+28,b.x+b.w-28);u.y=u.ty=clamp(u.homeY,b.y+28,b.y+b.h-28);
      u.hp=u.mx;u.shield=u.initialShield||0;u.st=axMax(u,"sta");u.mp=u.mag?axMax(u,"mp"):0;u.axAntiUntil=u.axAntiValue=0;u.morale=85;u.bag=newBag7();u.use7=null;u.cast7=null;u.hitQueue7=[];u.dots7=[];u.itemNext=this.time+1;u.skillThinkAt=this.time+1;u.skillLock=this.time+1;
      u.damageBy={};u.supportBy={};u.protectedUntil=this.time+this.rules.spawnProtectionSec;
      for(const k of ['bld','slw','para','poi','burn','wk','mk','fear','bf','gd','asb','blsA','blsD','sba','sbd','sbc','sbl','aimT','bsk','hot','hotv','hshd','hshT','hwd','hprt','hprv','covUntil','tauntUntil','armorBreakUntil','armorBreakV','_ssSlowUntil','_ssSlowV','hit','at','mv','pi','pathUntil'])u[k]=0;
      u.cmd=null;u.cmdState='idle';u.cmdReason='';u.targetId=null;u.path=null;u.rout=false;u.stealthed=false;u.ambushReady=false;u.intent='advance';u.lastActTime=this.time;u.cd=1;
      for(const k of u.sks)k.cl=Math.max(k.cl||0,2);
      this.events.push({tick:this.tick,t:rd(this.time),type:'respawn',hero:u.n,side:u.side});
      if(this.events.length>160)this.events.shift();
    }
    _applyDamage(att, tg, rawV, isMagic, isSkill, isCrit, skName, noDbl,flags={}) {
      if(!att||!tg||tg.dead||tg.retreated||tg.protectedUntil>this.time||!Number.isFinite(rawV)||rawV<=0)return 0;
      const fx = att.fx || {};
      const aa=att.auraAct8,ta=tg.auraAct8;
      if(att.styleV===1&&!flags.direct&&!flags.aura&&!flags.affixed&&!flags.periodic)rawV*=AX.STYLE.attack(att.cs,isSkill?'skill':'normal',att.nightFogStyle===true);
      if(!flags.direct&&!flags.aura&&!flags.affixed)rawV*=AX.outgoing(att.ax60,{skill:!!isSkill,dot:!!flags.periodic,targetLow:axLow(tg),selfLow:axLow(att)});
      if(!flags.direct&&tg.isBoss&&att.ax60?.bdmg)rawV*=1+ax(att,'bdmg');
      if(!flags.periodic&&!flags.direct&&att.auraConfuseUntil8>this.time&&this.rng()<(att.auraConfuse8||0)){this.vfxQueue.push({k:'fct',x:att.x,y:att.y-30,txt:'มึนงง · พลาด',col:'#e066ff',kind:'miss'});return 0;}
      if(!flags.direct&&att.auraWeakUntil8>this.time)rawV*=1-clamp(att.auraWeak8||0,0,.35);
      if(!flags.direct&&tg.auraCurseUntil8>this.time)rawV*=1.15;
      if(!flags.aura&&!flags.periodic&&aa?.t==='exe'&&tg.hp/tg.mx<.35)rawV*=1+aa.v/100;

      if (!flags.direct&&fx.rage && fx.rage.v && att.hp < att.mx * 0.3) rawV *= 1 + (fx.rage.v / 100);
      if (!flags.direct&&fx.exec && fx.exec.v && tg.hp < tg.mx * 0.3) rawV *= 1 + (fx.exec.v / 100);
      if (!flags.direct&&tg.mk > this.time) rawV *= 1.2;
      if(!flags.direct){rawV*=att.nightAtk7||1;if(att.sba>this.time)rawV*=1+(att.sbav||0);if(att.blsA>0)rawV*=1.15;if(att.bsk>this.time)rawV*=1.30;}

      // Dodge check (Tower RES + SRFX dodge)
      const dodgeP = clamp((tg.mods.dodge || 0) / 100, 0, 0.40)*(1-ax(att,"accuracy"));
      if (!flags.direct&&!flags.periodic&&dodgeP > 0 && this.rng() < dodgeP) {
        this.vfxQueue.push({ k: 'fct', x: tg.x, y: tg.y - 28, txt: 'หลบ!', col: '#bfe4ff', kind: 'miss',unitId:tg.id });
        this.vfxQueue.push({k:'defense7',def:'dodge',unitId:tg.id,x:tg.x,y:tg.y,dir:att.x<tg.x?-1:1});
        if(!att.isRanged&&!isSkill)this.vfxQueue.push({k:'swing7',x:att.x,y:att.y,unitId:att.id,wt:att.wp,wv:att.wv,wf:att.weaponVisual?.sub,ak:att.ak,uid:att.id,npc:!!att.isNpc});
        return 0;
      }
      // Parry + Counter check (Tower DGPRY)
      const parryP = clamp((tg.mods.parry || 0) / 100, 0, 0.45);
      if (!flags.direct&&!flags.periodic&&!isMagic&&!att.isRanged && parryP > 0 && this.rng() < parryP) {
        rawV *= 0.45;
        this.vfxQueue.push({ k: 'fct', x: tg.x, y: tg.y - 28, txt: 'ปัดป้อง!', col: '#ffe29c', kind: 'shield',unitId:tg.id });
        this.vfxQueue.push({k:'defense7',def:'parry',unitId:tg.id,x:tg.x,y:tg.y,dir:att.x<tg.x?-1:1,big:!!att.isNpc});
        if (att && !att.dead && Math.hypot(att.x - tg.x, att.y - tg.y) <= 68) {
          const counterD = Math.max(6, Math.round(tg.atk * 0.55));
          att.hp = Math.max(1, att.hp - counterD);
          tg.stats.dmg += counterD;
          this.vfxQueue.push({k:'fct',x:tg.x,y:tg.y-42,txt:'สวนกลับ!',col:'#ffb07a',sk:true,kind:'sk',unitId:tg.id});
          this.vfxQueue.push({k:'hit',x:att.x,y:att.y-14,dir:att.x<tg.x?-1:1,wt:tg.wp,wv:tg.wv,wf:tg.weaponVisual?.sub,ak:tg.ak,uid:tg.id,unitId:att.id,rng:tg.rng,mag:tg.mag,heal:tg.isHealer,dmg:counterD});
        }
      }

      // Defense mitigation (exact Tower dsInc + ppen/mpen)
      const pen = isMagic ? (att.mods.mpen || 0) : (att.mods.ppen || 0);
      const rawDef = (isMagic ? tg.mdU : tg.pdU) * (1 - pen) * (tg.gd > 0 ? 1+(tg.gdv??.35) : 1) * (tg.wk > 0 ? 0.8 : 1) * (tg.sbd>this.time?1+(tg.sbdv||0):1) * (tg.armorBreakUntil>this.time?1-clamp(tg.armorBreakV||0,0,.6):1);
      const mit = Math.max(0.2, Math.min(2.0, 2 / (1 + Math.max(0, rawDef) / Math.max(1e-6, rawV))));
      let dmg=flags.direct?Math.max(0,Math.round(rawV)):Math.max(5,Math.round(rawV*mit*(tg.blsD>0?.85:1)*(tg.hprt>this.time?1-(tg.hprv||0):1)*(tg.bsk>this.time?1.2:1)));
      if(!flags.direct&&att.isBoss&&tg.ax60?.boss)dmg*=1-ax(tg,'boss');
      if(tg.styleV===1&&tg.cs==='ranged'&&!flags.direct&&!flags.periodic&&!flags.aura&&!flags.affixed)dmg=Math.round(dmg*AX.STYLE.incoming(tg.cs,'direct'));
      if(!flags.direct)dmg=Math.round(dmg*AX.incoming(tg.ax60,{magic:!!isMagic,element:flags.element||((isSkill||isMagic)?axElement(att.elm):null),aoe:!!flags.aoe,dot:!!flags.periodic}));
      if(!flags.direct&&tg.covUntil>this.time&&!tg.isNpc){const cover=combatLookup7(this,tg.covById);if(alive7(cover)&&cover!==tg&&cover.side===tg.side&&skillNear7(cover,tg,95)&&hasLOS(this.map,cover.x,cover.y,tg.x,tg.y)){const v=Math.floor(dmg*.5);if(v>0){dmg-=v;this._applyDamage(att,cover,v,isMagic,isSkill,false,skName,true,{direct:true,periodic:true});}}}
      if(tg.hshT>this.time&&tg.hshd>0){const ab=axAbsorb(tg,"hshd",dmg,att);dmg-=ab;if(ab>0)this.vfxQueue.push({k:'fct',x:tg.x,y:tg.y-22,txt:'🛡️-'+Math.round(ab),col:'#bfe8ff',kind:'shield'});}
      if(tg.hwd>this.time&&tg.shield<=0&&dmg>=tg.hp){dmg=Math.max(0,tg.hp-1);tg.hwd=0;this.vfxQueue.push({k:'fct',x:tg.x,y:tg.y-30,txt:'พิทักษ์รอดล้ม!',col:'#fff6c8',kind:'shield'});}

      if(ta?.t==='roc')dmg*=1-Math.min(.6,ta.v/100);
      if(tg.auraShield8>0){const ab=axAbsorb(tg,"auraShield8",dmg,att);dmg-=ab;}
      if (tg.shield > 0) {
        const ab = axAbsorb(tg,"shield",dmg,att);
        dmg -= ab;
        if (ab > 0) this.vfxQueue.push({ k: 'fct', x: tg.x, y: tg.y - 22, txt: `🛡️-${Math.round(ab)}`, col: '#9ad0ff', kind: 'shield' });
      }
      if(tg.hwd>this.time&&dmg>=tg.hp){dmg=Math.max(0,tg.hp-1);tg.hwd=0;this.vfxQueue.push({k:'fct',x:tg.x,y:tg.y-30,txt:'พิทักษ์รอดล้ม!',col:'#fff6c8',kind:'shield'});}
      if (dmg <= 0) return 0;

      if(ta?.t==='und')dmg=Math.min(dmg,Math.max(0,tg.hp-1));
      if(dmg<=0)return 0;
      dmg=Math.min(dmg,tg.hp);
      tg.hp = Math.max(0, tg.hp - dmg);
      if(att.side!==tg.side && dmg>0){tg.damageBy[att.id]=this.time;for(const [id,t] of Object.entries(tg.damageBy))if(this.time-t>12)delete tg.damageBy[id];}
      tg.hit = 0.24;
      att.stats.dmg += dmg;
      tg.stats.tank += dmg;
      this.vfxQueue.push({
        k: 'fct', x: tg.x, y: tg.y - 26, txt: (isCrit ? '💥' : '') + Math.round(dmg),
        col: isCrit ? '#ffd84a' : isSkill ? '#ff9a5a' : '#ffffff', crit: !!isCrit, sk: !!isSkill, kind: isCrit ? 'crit' : 'dmg'
      });
      if(!flags.periodic)this.vfxQueue.push({k:'hit',x:tg.x,y:tg.y-14,dir:att.dir,wt:att.wp,wv:att.wv,wf:att.weaponVisual?.sub,ak:att.ak,big:!!(isCrit||isSkill),uid:att.id,unitId:tg.id,rng:att.rng,ranged:!!att.isRanged,mag:att.mag,heal:att.isHealer,el:att.elm,npc:!!att.isNpc,boss:!!att.isBoss,dmg,skill:!!isSkill});

      if(!flags.aura&&!flags.periodic){
        if((aa?.t==='vam'||aa?.t==='aby')&&!att.dead)this._auraHeal8(att,dmg*(aa.t==='aby'?.08:aa.v/100));
        if(aa?.t==='psn'&&!tg.dead&&tg.hp>0&&this.rng()<.5){tg.dots7??=[];tg.dots7=tg.dots7.filter(d=>d.owner!==att.id||d.name!=='หมอกพิษ');tg.dots7.push({owner:att.id,life:tg.life||0,ownerLife:att.life||0,until:this.time+5,next:this.time+1,raw:att.atk*aa.v/100,magic:true,name:'หมอกพิษ'});}
        if(ta?.t==='thn'&&!att.dead&&att.hp>0)this._applyDamage(tg,att,dmg*ta.v/100,false,true,false,'เกราะหนาม',true,{direct:true,periodic:true,aura:true});
      }
      // Exact Arena/Tower SRFX On-Hit Passives (ls, thorn, psn, burn, stun, slow, brk, spl, dbl)
      if(!flags.periodic&&!att.dead&&((fx.ls&&fx.ls.v)||att.sbl>this.time)) {
        const lh=Math.min(att.mx-att.hp,Math.round(dmg*((fx.ls?.v||0)/100+(att.sbl>this.time?att.sblv||0:0))*axHeal(att,this.time)));
        if (lh > 0) { att.hp = Math.min(att.mx, att.hp + lh); att.stats.heal += lh; }
      }
      if(!flags.periodic&&!flags.direct&&ax(att,'lifesteal')>0&&!att.dead){
        const v=Math.min(att.mx-att.hp,dmg*ax(att,'lifesteal')*axHeal(att,this.time));if(v>0){att.hp+=v;att.stats.heal+=v;}
      }
      if(!flags.periodic&&!flags.direct&&ax(att,'antiheal')>0){
        tg.axAntiValue=Math.max(tg.axAntiUntil>this.time?(tg.axAntiValue||0):0,ax(att,'antiheal'));tg.axAntiUntil=this.time+4;
      }
      if(!flags.periodic&&!flags.direct&&ax(tg,'reflect')>0&&!att.dead&&att.hp>0&&tg.hp>0)this._applyDamage(tg,att,dmg*ax(tg,'reflect'),false,true,false,'สะท้อนดาเมจ',true,{direct:true,periodic:true});
      const tfx = tg.fx || {};
      if (!flags.periodic&&tfx.thorn && tfx.thorn.v && !att.dead) {
        const refl = Math.max(1, Math.round(dmg * (tfx.thorn.v / 100)));
        att.hp = Math.max(1, att.hp - refl); tg.stats.dmg += refl;
      }
      if (!flags.periodic&&!tg.dead) {
        if (fx.psn && fx.psn.c && this.rng() * 100 < fx.psn.c * (1+ax(att,"statuschance")) * (1 - (tg.elRes.poi || 0))) tg.poi = Math.max(tg.poi, axDur(att,tg,3));
        if (fx.burn && fx.burn.c && this.rng() * 100 < fx.burn.c * (1+ax(att,"statuschance")) * (1 - (tg.elRes.fire || 0))) tg.burn = Math.max(tg.burn, axDur(att,tg,2.5));
        if (fx.stun && fx.stun.c && this.rng() * 100 < fx.stun.c * (1+ax(att,"statuschance")) * (1 - (tg.elRes.stun || 0))) tg.para = Math.max(tg.para, axDur(att,tg,Math.min(2,fx.stun.v||1)));
        if (fx.slow && fx.slow.c && this.rng() * 100 < fx.slow.c * (1+ax(att,"statuschance")) * (1 - (tg.elRes.cold || 0))*(1-ax(tg,"rslow"))) tg.slw = Math.max(tg.slw, axDur(att,tg,3));
        if (fx.brk && fx.brk.c && this.rng() * 100 < fx.brk.c*(1+ax(att,"statuschance"))*(1-ax(tg,"rbreak"))) tg.mk = Math.max(tg.mk, this.time + axDur(att,tg,3));
      }
      if (!flags.periodic&&!noDbl && fx.spl && fx.spl.v) {
        const o2=(tg.isNpc?this.npcs:this.grid.query(tg.x,tg.y,84)).find(o=>o!==tg&&o.side===tg.side&&!o.dead&&!o.retreated&&Math.hypot(o.x-tg.x,o.y-tg.y)<=84);
        if (o2) this._applyDamage(att, o2, rawV * (fx.spl.v / 100), isMagic, isSkill, false, skName, true,{affixed:true});
      }
      if (!flags.periodic&&!noDbl && fx.dbl && fx.dbl.c && !tg.dead && tg.hp>0 && this.rng() * 100 < fx.dbl.c) {
        this._applyDamage(att, tg, rawV * 0.85, isMagic, isSkill, false, skName, true,{affixed:true});
      }

      if(tg.hp<=0&&!tg.dead&&tg.isNpc){this._npcDefeat(att,tg);return dmg;}
      if (tg.hp <= 0 && !tg.dead) {
        this._endAura8(tg,false);
        tg.dead=true;tg.mv=0;tg.at=0;tg.cast7=null;tg.use7=null;tg.hitQueue7=[];tg.stats.deaths++;tg.koAt=this.time;const kt=att.wp==='axe'||att.wp==='scythe'?['arm','halve']:att.wp==='hammer'||att.wp==='fist'?['crush','stab']:['gun','bow','spear','dagger'].includes(att.wp)?['stab','arm']:att.wp==='staff'||att.wp==='tome'?['burn','void','freeze']:['stab','arm','halve','behead'];tg.koTy=kt[fnv1a(tg.id+'/'+tg.stats.deaths)%kt.length];tg.koSeen={west:tg.side==='west'||this.fow.west.has(tg.id),east:tg.side==='east'||this.fow.east.has(tg.id)};
        tg.respawnAt=this.rules.respawnEnabled?this.time+this.rules.respawnSec:0;
        // Credit only recent hostile damage (not everyone merely standing nearby).
        const helpers=new Set(Object.keys(tg.damageBy||{}).filter(id=>this.time-tg.damageBy[id]<=12));
        for(const id of [...helpers,att.id]){const actor=this.units.find(u=>u.id===id);if(actor)for(const [sid,t] of Object.entries(actor.supportBy||{}))if(this.time-t<=12)helpers.add(sid);}
        helpers.delete(att.id);
        for(const id of helpers){const a=this.units.find(u=>u.id===id&&u.side===att.side);if(a)a.stats.assists++;}
        if(!att.isNpc){att.stats.kills++;this.score[att.side]+=40;}else tg.stats.npcDeaths=(tg.stats.npcDeaths||0)+1;
        att.morale = Math.min(100, att.morale + 10);
        const near = this.grid.query(tg.x, tg.y, 340);
        for (let i = 0; i < near.length; i++) {
          const a = near[i];
          if (a.side === tg.side && !a.dead && !a.retreated) {
            const w = TOWER_WX[a.wx] || TOWER_WX.clear;
            const loss = (a.g === 'fear' ? 16 : FEARLESS_TRAITS.has(a.tr) ? 4 : 10) * w.fearMul * (1 - (a.elRes.fear || 0));
            a.morale = Math.max(0, a.morale - loss);
            if(a!==tg)this._say(a,'down',tg);
          } else if (a.side === att.side && a !== att && !a.dead) {
            a.morale = Math.min(100, a.morale + 4);
          }
        }
        this.vfxQueue.push({ k: 'ko', x: tg.x, y: tg.y, id: tg.id });
        this.events.push({ tick: this.tick, t: rd(this.time), type: 'ko', killer: att.n, victim: tg.n, side: att.side, sk: skName || null });
        if (this.events.length > 160) this.events.shift();
      }
      return dmg;
    }

    // Skill decisions operate only on current visible threats and same-team living targets in real range / LOS.
    _planSkill7(u,s,tg,allies,enemies){
      if(s.cl>0||!alive7(u))return null;
      const ct=s.ct||'',t=s.t,g=s.g|0,now=this.time,w=TOWER_WX[u.wx]||TOWER_WX.clear;
      const baseCost=ct?({mheal:25,hot:15,cleanse:10,haste:20,bless:20,hex:15,ebolt:14,enova:26,taunt:6,cover:4,tguard:10,bash:5,cleave:8,berserk:6,aim:5,mark:5,trap:6,
        h_sh:14,h_mh:24,h_hot:15,h_rg:22,h_bar:16,h_mbar:24,h_prt:20,h_def:18,h_atk:18,h_bls:20,h_hst:20,h_mana:8,h_cl:10,h_wd:18,h_wdall:30,h_rv:35}[ct]||6):(u.mag?12:6);
      const cost=AX.cost(baseCost,u.ax60,u.mag?'mpcost':'stacost');
      if((u.mag?u.mp:u.st)+.001<cost)return null;
      const los=(a,b)=>hasLOS(this.map,a.x,a.y,b.x,b.y);
      const A=allies.filter(a=>alive7(a)&&a.side===u.side&&!a.isNpc),E=enemies.filter(e=>alive7(e)&&e.side!==u.side);
      if(!A.includes(u))A.push(u);
      const near=(r,p=()=>true)=>A.filter(a=>skillNear7(u,a,r)&&los(u,a)&&p(a)).sort((a,b)=>hurt7(a)-hurt7(b)||(a.id<b.id?-1:1));
      const threats=E.filter(e=>skillNear7(u,e,Math.max(200,u.rng+42))&&los(u,e));
      const pressured=a=>E.some(e=>skillNear7(a,e,Math.max(72,e.rng||42)+35)&&los(a,e));
      const fight=threats.length>0||A.some(a=>skillNear7(u,a,210)&&pressured(a));
      const care=u.g==='care'||['protective','hero','kind','noble','loyal'].includes(u.tr)||u.role==='support';
      const wild=u.g==='wild'||['berserk','bloodthirst','aggr','feral'].includes(u.tr),fear=u.g==='fear',smart=SMART_TRAITS.has(u.tr),proud=u.g==='proud'||u.g==='loot';
      const injured=(r,h,cond=()=>true)=>near(r,a=>hurt7(a)<h&&cond(a));
      const missing=a=>1-hurt7(a);const emergency=A.some(a=>hurt7(a)<.24&&skillNear7(u,a,170));
      const mk=(kind,targets,score,r,extra={})=>targets.length?{kind,targets:targets.map(a=>({id:a.id,life:a.life||0})),score,r,cost,...extra}:null;
      const helpScore=(list,base)=>base+Math.min(35,list.reduce((n,a)=>n+missing(a)*21,0))+(care?15:0)+(fear?5:0)-(wild?10:0)+(emergency?14:0);
      const byNeed=(r,p=()=>true)=>near(r,p).sort((a,b)=>{const f=x=>(1-hurt7(x))*100+(x===u&&proud?24:0)+(x!==u&&care?12:0)+(pressured(x)?12:0);return f(b)-f(a)||String(a.id).localeCompare(String(b.id));});
      const buffs=(r,p)=>near(r,a=>p(a)&&(a===u||pressured(a)||fight));
      const skillRange=u.rng*(u.isRanged&&!u.isScout?w.rangeMul:1)+24;
      const canAttack=e=>alive7(e)&&skillNear7(u,e,skillRange)&&los(u,e)&&(!(e.protectedUntil>now));
      const atkTargets=E.filter(canAttack),target=tg&&canAttack(tg)?tg:atkTargets.sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y))[0];
      const teamPlan=(kind,r,p,min=1,base=45)=>{if(!fight)return null;const L=buffs(r,p);return L.length>=min?mk(kind,L,base+Math.min(22,L.length*5)+(care?10:0)+(fear?6:0),r):null;};
      switch(ct){
        case'h_sh':{const L=byNeed(170,a=>hurt7(a)<.70).slice(0,1);return mk(ct,L,helpScore(L,58),170)}
        case'h_mh':case'mheal':{const r=170,L=injured(r,ct==='mheal'?.75:.8);return L.length>=2?mk(ct,L,helpScore(L,62),r):null;}
        case'h_hot':case'hot':{const L=byNeed(150,a=>hurt7(a)<.85&&!(a.hot>0)).slice(0,1);return mk(ct,L,helpScore(L,47),150)}
        case'h_rg':{const L=injured(160,.9,a=>!(a.hot>0));return L.length>=2?mk(ct,L,helpScore(L,54),160):null;}
        case'h_bar':{if(!fight)return null;const L=byNeed(160,a=>hurt7(a)<.8&&!(a.hshd>0)).slice(0,1);return mk(ct,L,helpScore(L,55),160)}
        case'h_mbar':return teamPlan(ct,150,a=>!(a.hshd>0),3,54);
        case'h_prt':return threats.length>=3?teamPlan(ct,120,a=>!(a.hprt>now+2),2,59):null;
        case'h_def':return teamPlan(ct,110,a=>!(a.blsD>2),2,49);
        case'h_atk':return threats.length>=2?teamPlan(ct,110,a=>!(a.blsA>2),2,48):null;
        case'h_bls':case'bless':return threats.length>=3?teamPlan(ct,110,a=>!(a.blsA>2)||!(a.blsD>2),2,54):null;
        case'h_hst':case'haste':return threats.length>=3?teamPlan(ct,100,a=>!(a.asb>2),2,53):null;
        case'h_mana':{const L=near(120,a=>a!==u&&(a.mag?a.mp<60:a.st<60));return mk(ct,L,helpScore(L,52)+Math.min(15,L.length*4),120)}
        case'h_cl':case'cleanse':{const r=ct==='h_cl'?150:140,L=byNeed(r,a=>a.bld>0||a.poi>0||(a.slw>1||a._ssSlowUntil>now)||a.para>0||a.burn>0||a.wk>0||a.armorBreakUntil>now||a.mk>now).slice(0,1);return mk(ct,L,helpScore(L,68)+(L[0]?.para>0?15:0),r)}
        case'h_wd':{const L=byNeed(150,a=>hurt7(a)<.4&&!(a.hwd>now)).slice(0,1);return fight?mk(ct,L,helpScore(L,74),150):null;}
        case'h_wdall':return fight&&near(140,a=>hurt7(a)<.45).length?teamPlan(ct,140,a=>!(a.hwd>now+1),1,72):null;
        // Tower real death prevention version of the EX skill: never changes persistent hero death or match respawn.
        case'h_rv':{const L=byNeed(170,a=>hurt7(a)<.3).slice(0,1);return mk(ct,L,helpScore(L,80),170)}
        case'cover':{const L=byNeed(94,a=>a!==u&&hurt7(a)<.35&&!(a.covUntil>now)&&pressured(a)&&hurt7(u)>.30).slice(0,1);return mk(ct,L,helpScore(L,65),94)}
        case'tguard':return threats.length>=3?teamPlan(ct,90,a=>!(a.gd>1),2,62):null;
        case'taunt':{const L=threats.filter(e=>skillNear7(u,e,95)&&!(e.tauntUntil>now));return L.length>=2&&hurt7(u)>.30?mk(ct,L,65+(u.isGuard?14:0),95):null;}
        case'berserk':return fight&&hurt7(u)<.30&&!(u.bsk>now)?mk(ct,[u],76+(wild?20:fear?-12:0),0):null;
        case'aim':return target&&!(u.aimT>now)?mk(ct,[u],60+(smart?9:0),0):null;
        case'mark':case'hex':{const r=ct==='hex'?160:u.rng+60,L=E.filter(e=>skillNear7(u,e,r)&&los(u,e)&&(ct==='mark'?!(e.mk>now):!(e.wk>1||e.para>0||e.slw>1||e.armorBreakUntil>now))).sort((a,b)=>b.mx-a.mx||String(a.id).localeCompare(String(b.id)));return mk(ct,L.slice(0,1),60+(smart?16:0),r)}
        case'trap':{const trapN=this.traps7.filter(x=>x.side===u.side&&x.until>now).length;if(trapN>=6||this.traps7.some(x=>x.owner===u.id&&x.until>now)||!target||Math.hypot(u.x-target.x,u.y-target.y)<60)return null;
          const dx=target.x-u.x,dy=target.y-u.y,L=Math.hypot(dx,dy),p=freePoint(this.map,u.x+dx/L*Math.min(75,L*.45),u.y+dy/L*Math.min(75,L*.45));if(!p||!walkClear(this.map,u.x,u.y,p.x,p.y))return null;
          return mk(ct,[target],58+(smart||u.intent==='ambush'||u.intent==='guard_choke'?14:0),skillRange,{x:p.x,y:p.y});}
      }
      if(t==='heal'){
        const L=byNeed(220,a=>hurt7(a)<(care?.78:proud&&a===u?.72:.66)||a.hp<a.mx*.85&&(a.bld>0||a.poi>0)).slice(0,4);
        return mk('heal',L,helpScore(L,52),220);
      }
      if(t==='buff')return teamPlan('buff',210,a=>!(a.bf>1.5),care?2:1,47);
      if(t==='guard')return teamPlan('guard',210,a=>!(a.gd>1.5)&&(hurt7(a)<.79||pressured(a)),1,55);
      if(t==='sbuff'){
        if(!fight||!target)return null;const k=s.kind||'a',field={a:'sba',c:'sbc',l:'sbl',d:'sbd'}[k]||'sba';
        if(u[field]>now+1)return null;
        return mk('self',[u],51+(proud?13:0)+(k==='d'&&fear?14:0)+(k==='l'&&hurt7(u)<.65?12:0),0);
      }
      if(!target)return null;
      // Contextual offensive choice: finish weak opponents, use AoE on a group, avoid refreshing active DOT.
      let r=skillRange,base=48+(wild?13:0)+(fear&&hurt7(u)<.35?-10:0)+(proud?4:0);
      if(ct==='bash'&&Math.hypot(target.x-u.x,target.y-u.y)>Math.max(40,u.rng))return null;
      if(ct==='enova'||t==='aoe'||t==='dot'){
        const ao=ct==='enova'?90:t==='dot'?72:92;
        const groupFor=e=>E.filter(q=>skillNear7(q,e,ao)&&los(e,q));const centers=atkTargets.map(e=>({e,L:groupFor(e)})).sort((a,b)=>b.L.length-a.L.length||hurt7(a.e)-hurt7(b.e));
        if(!centers.length)return null;const q=centers[0];if(ct==='enova'&&q.L.length<3)return null;
        if(q.L.length<2&&(smart||t==='dot')&&hurt7(q.e)>.45&&!q.e.isBoss)return null;
        if(t==='dot'&&q.L.every(e=>e.dots7?.some(d=>d.owner===u.id&&d.until>now+1)))return null;
        return mk(ct||t,[q.e],base+Math.min(35,(q.L.length-1)*14)+(q.e.isBoss?6:0),r);
      }
      if(t==='exec'){const low=[...atkTargets].sort((a,b)=>hurt7(a)-hurt7(b))[0];if(!low||hurt7(low)>.36&&low.hp>u.atk*.95)return null;
        return mk('exec',[low],base+32+(hurt7(low)<.3?10:0),r);}
      if(t==='line')base+=E.some(e=>e!==target&&skillNear7(e,target,65)&&los(target,e))?13:-8;
      if(ct==='ebolt')base+=smart?6:2;
      if(ct==='bash'&&target.para>0)base-=20;
      if(ct==='cleave')base+=Math.min(22,atkTargets.length*7);
      if(t==='multi'||t==='burst')base+=target.isBoss||target.shield>0?9:0;
      if(hurt7(target)<.2&&target.hp<u.atk*.55)base-=smart?22:8;
      return mk(ct||t,[target],base,r);
    }

    _tryCastSkill(u,tg,allies,visEnemies){
      if(u.cast7||u.use7||u.para>0||u.at>0.04||this.time<(u.skillLock||0)||this.time<(u.skillThinkAt||0))return false;
      if(['hide','observe','recover_base','recovering','retreat','rout','kite_back'].includes(u.intent))return false;
      const next=.19+(u.g==='lazy'?.16:0)+(fnv1a(u.id+'/'+Math.floor(this.time*3))%12)/100;u.skillThinkAt=this.time+next;
      let best=null;
      for(let i=0;i<u.sks.length;i++){const s=u.sks[i],plan=this._planSkill7(u,s,tg,allies,visEnemies);if(!plan)continue;
        const j=(fnv1a(u.id+'/'+(s.ck||s.n)+'/'+Math.floor(this.time*1.4))%9)-4,value=plan.score+j;
        if(!best||value>best.value)best={i,plan,value};}
      if(!best||best.value<44)return false;
      const s=u.sks[best.i],ct=s.ct||'',duration=AX.SKILL.cast(SKILL_CATALOG7[s.ck])||(s.t==='heal'||s.t==='buff'||s.t==='guard'||s.t==='sbuff'?.35:.22+(s.g|0)*.018);
      const C=s.ck&&SKILL_CATALOG7[s.ck],cdr=clamp(u.mods.cdr||0,0,45)/100;
      s.cl=C?AX.SKILL.cd(C,s.lv,cdr,ax(u,'buffdur')):Math.max(2.5,s.cd*2.2*(1-cdr));
      if(u.mag)u.mp=Math.max(0,u.mp-best.plan.cost);else u.st=Math.max(0,u.st-best.plan.cost);
      u.skillLock=Math.max(u.skillLock||0,this.time+(C?AX.SKILL.lock(C):1.5));
      u.cast7={i:best.i,kind:best.plan.kind,plan:{...best.plan,committed:true},until:this.time+duration,duration,life:u.life||0};
      u.mv=0;u.cd=Math.max(u.cd,duration+.20);u.at=0;
      const q=combatLookup7(this,best.plan.targets[0]?.id);if(q&&q!==u)u.dir=q.x>=u.x?1:-1;
      return true;
    }

    _executeSkill7(u,s,plan,allies,enemies){
      if(!alive7(u)||!s||u.para>0||!plan.committed&&(s.cl>0||((u.mag?u.mp:u.st)+.001<plan.cost)))return false;
      const hostile=['single','multi','pierce','burst','aoe','dot','exec','line','ebolt','enova','bash','cleave','taunt','mark','hex','trap'].includes(plan.kind);
      const valid=plan.targets.map(ref=>combatLookup7(this,ref.id)).filter(a=>alive7(a)&&plan.targets.some(ref=>ref.id===a.id&&ref.life===(a.life||0))&&(!hostile?a.side===u.side:enemies.includes(a))&&(a===u||skillNear7(u,a,plan.r)&&hasLOS(this.map,u.x,u.y,a.x,a.y)));
      if(!valid.length)return false;
      const now=this.time,g=s.g|0,kind=plan.kind,w=TOWER_WX[u.wx]||TOWER_WX.clear;
      let target=valid[0],tx=target.x,ty=target.y,zk='hit',changed=0;
      const boom=(k)=>{zk=k;tx=u.x;ty=u.y;};
      const heal=(a,n,clean=false)=>{n*= (1+ax(u,"healout"))*axHeal(a,now,kind!=='heal')*(u.styleV===1?AX.STYLE.heal(u.cs):1);if(!alive7(a))return false;const v=Math.max(0,Math.min(n,a.mx-a.hp));if(clean){for(const k of ['bld','poi','burn','slw','para','wk','mk','armorBreakUntil','armorBreakV','_ssSlowUntil','_ssSlowV'])a[k]=0;a.dots7=[];}
        if(v>0){a.hp+=v;u.stats.heal+=v;if(a!==u)a.supportBy[u.id]=now;this.vfxQueue.push({k:'fct',x:a.x,y:a.y-26,txt:'+'+Math.round(v),col:'#7dff9a',kind:'heal'});}if(v>0||clean)changed++;return v>0;};
      const amt=(a,p)=>Math.min(Math.max(0,u.atk)*25*p,a.mx*p*1.6);
      const buff=(a,k,d,v)=>{d*=1+ax(u,'buffdur');if(a[k]>d-1.5)return false;a[k]=d;if(v!=null)a[k+'v']=v;if(a!==u)a.supportBy[u.id]=now;changed++;this.vfxQueue.push({k:'fct',x:a.x,y:a.y-24,txt:k==='bf'||k==='blsA'?'ATK ↑':k==='asb'?'SPD ↑':'DEF ↑',col:'#ffe3a0',kind:'buff'});return true;};
      const absBuff=(a,k,d,v)=>{d*=a.side===u.side?1+ax(u,'buffdur'):(1+ax(u,'debuffdur'))*(1-ax(a,'statusdur'));if(a[k]>now+d-1.5)return false;a[k]=now+d;if(v!=null)a[k+'v']=v;if(a!==u)a.supportBy[u.id]=now;changed++;return true;};
      const cleanTarget=a=>a.bld>0||a.poi>0||a.burn>0||(a.slw>1||a._ssSlowUntil>now)||a.para>0||a.wk>0||a.mk>now||a.armorBreakUntil>now;
      switch(kind){
        case'heal':for(const a of valid.filter(a=>hurt7(a)<.8||cleanTarget(a))){heal(a,Math.round(u.atk*(1.8+s.g*.22)*(1+(a.mods.hrec||0)/100)));if(a.bld>0||a.poi>0)changed++;a.bld=0;a.poi=0;}boom('heal');break;
        case'h_sh':case'h_mh':case'mheal':{const L=valid.filter(a=>hurt7(a)<.86);if((kind==='h_mh'||kind==='mheal')&&L.length<2)return false;for(const a of L)heal(a,kind==='h_sh'?amt(a,.14+.025*g):kind==='h_mh'?amt(a,.07+.015*g):u.atk*2.5*(1+g*.15));if(kind==='h_sh')zk='heal';else boom('heal');break;}
        case'h_hot':case'h_rg':case'hot':{const L=valid.filter(a=>hurt7(a)<.91&&!(a.hot>0));if(kind==='h_rg'&&L.length<2)return false;for(const a of L){a.hot=(kind==='hot'?6:8)*(1+ax(u,'buffdur'));a.hotv=kind==='hot'?u.atk*.6*(1+g*.15):amt(a,kind==='h_hot'?.20+.03*g:.10+.015*g)/8;a.hotv*=1+ax(u,'healout');a.hotBy=u.id;a.hotLife=u.life||0;changed++;}boom('heal');break;}
        case'h_bar':case'h_mbar':{const L=valid.filter(a=>!(a.hshd>0));if(kind==='h_mbar'&&L.length<3)return false;for(const a of L){a.hshd=axShield(u,amt(a,kind==='h_bar'?.15+.025*g:.07+.012*g));a.hshT=now+10*(1+ax(u,'buffdur'));if(a!==u)a.supportBy[u.id]=now;changed++;}boom('shield');break;}
        case'h_prt':for(const a of valid){if(absBuff(a,'hprt',8))a.hprv=Math.min(.25,.08+.015*g);}boom('shield');break;
        case'h_def':for(const a of valid)buff(a,'blsD',8);boom('shield');break;
        case'h_atk':for(const a of valid)buff(a,'blsA',8);boom('aura');break;
        case'h_bls':case'bless':for(const a of valid){buff(a,'blsA',8);buff(a,'blsD',8);}boom('aura');break;
        case'h_hst':case'haste':for(const a of valid)buff(a,'asb',8);boom('aura');break;
        case'h_mana':for(const a of valid){const old=a.mag?a.mp:a.st;if(old>=60)continue;const v=15+3*g;if(a.mag)a.mp=Math.min(axMax(a,'mp'),a.mp+v*(1+ax(u,'healout')));a.st=Math.min(axMax(a,'sta'),a.st+v*(1+ax(u,'healout')));this.vfxQueue.push({k:'fct',x:a.x,y:a.y-26,txt:a.mag?'MP+':'STA+',col:'#9ad8ff',kind:'heal'});changed++;}boom('aura');break;
        case'h_cl':case'cleanse':for(const a of valid.filter(cleanTarget))heal(a,kind==='h_cl'?amt(a,.05+.01*g):0,true);boom('heal');break;
        case'h_wd':case'h_wdall':for(const a of valid)absBuff(a,'hwd',kind==='h_wd'?12:6);boom('shield');break;
        case'h_rv':if(hurt7(target)<.35){heal(target,amt(target,.4));absBuff(target,'hwd',6);}boom('heal');break;
        case'cover':if(hurt7(target)<.40&&absBuff(target,'covUntil',4)){target.covById=u.id;}boom('shield');break;
        case'tguard':for(const a of valid)if(buff(a,'gd',4))a.gdv=.5;boom('shield');break;
        case'taunt':for(const a of valid)if(absBuff(a,'tauntUntil',4))a.tauntById=u.id;boom('aura');break;
        case'berserk':if(hurt7(u)<.32)absBuff(u,'bsk',10);boom('aura');break;
        case'aim':absBuff(u,'aimT',10);boom('aura');break;
        case'mark':absBuff(target,'mk',6);zk='hit';break;
        case'hex':{const q=['para','slw','wk','armorBreakUntil'].filter(k=>!(target[k]>(k==='armorBreakUntil'?now:0)));if(!q.length)return false;const k=q[fnv1a(u.id+'/'+target.id+'/'+this.tick)%q.length];if(k==='armorBreakUntil'){target.armorBreakUntil=now+axDur(u,target,6)*(1-ax(target,'rcurse'))*(1-ax(target,'rbreak'));target.armorBreakV=.20;}else target[k]=axDur(u,target,k==='para'?1.5:k==='slw'?4:6)*(1-ax(target,'rcurse'))*(k==='slw'?1-ax(target,'rslow'):k==='para'?1-ax(target,'stun'):1);if(this.units.some(x=>x.axSchema60===1)&&!target.isNpc&&target.mag){const drain=Math.min(target.mp,(6+.4*g)*(1-ax(target,'rmanaburn')));target.mp=Math.max(0,target.mp-drain);if(drain>0)this.vfxQueue.push({k:'fct',x:target.x,y:target.y-26,txt:'MP -'+Math.round(drain),col:'#9cb5ff',kind:'hdmg'});}changed++;zk='hit';break;}
        case'trap':{if(this.traps7.filter(x=>x.side===u.side).length>=6||this.traps7.some(x=>x.owner===u.id)||pointBlocked(this.map,plan.x,plan.y,14))return false;
          this.traps7.push({id:u.id+'/'+this.tick,owner:u.id,life:u.life||0,side:u.side,x:plan.x,y:plan.y,until:now+60});tx=plan.x;ty=plan.y;changed++;zk='hit';break;}
        case'buff':for(const a of valid)if(buff(a,'bf',6))a.bfv=s.ck ? .06+.02*g : .18;boom('aura');break;
        case'guard':for(const a of valid)if(buff(a,'gd',5)){a.gdv=s.ck ? .15+.03*g : .35;if(!s.ck)a.shield=Math.max(a.shield,Math.round(axShield(u,a.mx*.14)));}boom('shield');break;
        case'self':{const k=s.kind||'a',d=(3+(g>=5?1:0)+(g>=9?1:0))*2;
          if(k==='c')absBuff(u,'sbc',d,.15+.035*g);else if(k==='d')absBuff(u,'sbd',d,Math.min(.6,.12+.035*g));else if(k==='l'){absBuff(u,'sbl',d,.08+.025*g);absBuff(u,'sba',d,.05);}else absBuff(u,'sba',d,.12+.035*g);boom('aura');break;}
        default:{
          const m=u.mag||u.shM>=.5,mor=(.75+u.morale/100*.35)*w.atkMul*(u.bf>0?1+(u.bfv??.18):1)*(u.wk>0?.85:1);
          const P=u.atk*(s.d/100)*.8*mor*((w.el&&w.el[u.elm])||1)*elemAdvMul(u.elm,target.elm),direct=(e,raw)=>{if(!alive7(e))return false;const crit=(s.ef?.c||0)>0&&this.rng()<s.ef.c*(1-ax(e,'anticrit'));
            const d=this._applyDamage(u,e,raw*(crit?2:1)*(e.isBoss?1+(s.ef?.b||0):1),m,true,crit,s.n,false,{aoe:['aoe','enova','cleave','line'].includes(kind)});if(d>0){changed++;this._skillEffects7(u,e,s,d);}return d>0;};
          u.dir=target.x>=u.x?1:-1;
          if(kind==='aoe'||kind==='enova'||kind==='cleave'){zk='boom';const anchor=kind==='cleave'?u:target,r=kind==='cleave'?u.rng+22:92,L=enemies.filter(e=>alive7(e)&&skillNear7(e,anchor,r)&&hasLOS(this.map,anchor.x,anchor.y,e.x,e.y));if(kind==='enova'&&L.length<2)return false;(kind==='cleave'?L.sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y)).slice(0,3):L).forEach(e=>direct(e,P*.72));}
          else if(kind==='dot'){zk='boom';for(const e of enemies.filter(e=>alive7(e)&&skillNear7(e,target,72)&&hasLOS(this.map,target.x,target.y,e.x,e.y))){e.dots7??=[];e.dots7=e.dots7.filter(d=>d.owner!==u.id);e.dots7.push({owner:u.id,ownerLife:u.life||0,life:e.life||0,until:now+axDur(u,e,4),next:now+1,raw:P*.5/4,magic:m,name:s.n});this._skillEffects7(u,e,s,0);changed++;}}
          else if(kind==='exec'){if(hurt7(target)>.38&&target.hp>u.atk*.95)return false;direct(target,P*(hurt7(target)<.3?1.85:1));}
          else if(kind==='multi'||kind==='burst'){const hits=clamp(s.h|0||1,1,18);u.hitQueue7??=[];for(let k=0;k<hits;k++)u.hitQueue7.push({at:now+k*.13,target:target.id,life:target.life||0,raw:P*.95/hits,magic:m,skill:s,range:plan.r,proc:k===0});changed++;u.skillLock=Math.max(u.skillLock||0,now+hits*.13+.24);}
          else if(kind==='line'){direct(target,P*.55);const q=enemies.find(e=>e!==target&&alive7(e)&&skillNear7(e,target,65)&&hasLOS(this.map,target.x,target.y,e.x,e.y));if(q)direct(q,P*.42);}
          else if(kind==='bash'){if(direct(target,P)&&alive7(target))target.para=Math.max(target.para||0,.8);}
          else direct(target,P);
          // A defended, missed or shielded valid attack still expends the action (not a free retry).
          if(!changed)changed=1;
          break;
        }
      }
      if(!changed)return false;
      const C=s.ck&&SKILL_CATALOG7[s.ck];if(!plan.committed){const cdr=clamp(u.mods.cdr||0,0,45)/100;s.cl=C?AX.SKILL.cd(C,s.lv,cdr,ax(u,'buffdur')):Math.max(2.5,s.cd*2.2*(1-cdr));
      if(u.mag)u.mp=Math.max(0,u.mp-plan.cost);else u.st=Math.max(0,u.st-plan.cost);u.skillLock=Math.max(u.skillLock||0,now+(C?AX.SKILL.lock(C):1.5));}
      const duration=.55;u.at=u.ad=duration;u.cd=Math.max(u.cd,.65);u.skillLock=Math.max(u.skillLock||0,now+.55);
      u.lastActTime=now;u.stealthed=false;u.ambushReady=false;u.mv=0;
      this.vfxQueue.push({k:'zfx',uid:u.id,unitId:u.id,wp:u.wp,wt:u.wp,wv:u.wv,wf:u.weaponVisual?.sub,ak:u.ak,rng:u.rng,ranged:!!u.isRanged,mag:u.mag,heal:u.isHealer,ck:s.ck,sn:s.n,sg:s.g,st:s.t,ct:s.ct,zk,x:u.x,y:u.y,tx,ty,el:u.elm,range:Math.round(plan.r||0)});
      this.vfxQueue.push({k:'fct',x:u.x,y:u.y-42,txt:s.n,col:'#ffd34a',sk:true,kind:'sk'});
      u.lastSkill7={ck:s.ck,n:s.n,t:now,kind,targets:valid.map(a=>a.id),r:plan.r};
      return true;
    }

    _skillEffects7(u,e,s,dmg,proc=true){
      const ef=s.ef||{};if(ef.l&&dmg>0&&alive7(u)){const v=Math.min(u.mx-u.hp,dmg*ef.l*axHeal(u,this.time));u.hp+=v;u.stats.heal+=v;}
      if(!alive7(e)||!proc)return;const now=this.time,res=e.elRes||{};
      const P=AX.SKILL.effect(s,()=>this.rng(),{chance:ax(u,'statuschance'),stun:res.stun||0,cold:res.cold||0,rslow:ax(e,'rslow'),rbreak:ax(e,'rbreak'),poison: u.wp==='dagger'||u.mag?(res.poi||0):(res.bld||0)});
      if(P.stun)e.para=Math.max(e.para||0,axDur(u,e,P.stun));
      if(P.armor){const old=e.armorBreakUntil>now?e.armorBreakV||0:0;if(P.armor>=old){e.armorBreakV=P.armor;e.armorBreakUntil=Math.max(now+axDur(u,e,6),old===P.armor?e.armorBreakUntil||0:0)}}
      if(P.slow)AX.SKILL.status(e,now,'slow',P.slow,axDur(u,e,3));
      if(P.poison){if(u.wp==='dagger'||u.mag)e.poi=Math.max(e.poi||0,axDur(u,e,P.poison));else e.bld=Math.max(e.bld||0,axDur(u,e,P.poison));}
      if(u.elm==='fire'&&(!ax(e,'fire')||this.rng()>=ax(e,'fire')))e.burn=Math.max(e.burn||0,axDur(u,e,3));
      else if((u.elm==='ice'||u.elm==='water')&&(!ax(e,'rslow')||this.rng()>=ax(e,'rslow')))e.slw=Math.max(e.slw||0,axDur(u,e,u.elm==='ice'?3:2));
      else if(u.elm==='thunder'&&this.rng()<axChance(u,e,.15,'stun'))e.para=Math.max(e.para||0,axDur(u,e,1));
      else if(u.elm==='dark'&&(!ax(e,'rcurse')||this.rng()>=ax(e,'rcurse')))e.wk=Math.max(e.wk||0,axDur(u,e,4));
    }

    _stepSkillQueues7(u){
      const now=this.time;
      for(let i=(u.hitQueue7||[]).length-1;i>=0;i--){const q=u.hitQueue7[i];if(q.at>now)continue;u.hitQueue7.splice(i,1);
        if(!alive7(u)||u.para>0)continue;const tg=combatLookup7(this,q.target);
        if(!alive7(tg)||(tg.life||0)!==q.life&&q.life!=null||!visibleEnemies7(this,u,q.range+12).includes(tg)||!skillNear7(u,tg,q.range+10)||!hasLOS(this.map,u.x,u.y,tg.x,tg.y))continue;
        const crit=(q.skill.ef?.c||0)>0&&this.rng()<q.skill.ef.c*(1-ax(tg,'anticrit'));const v=this._applyDamage(u,tg,q.raw*(crit?2:1)*(tg.isBoss?1+(q.skill.ef?.b||0):1),q.magic,true,crit,q.skill.n);if(v>0)this._skillEffects7(u,tg,q.skill,v,q.proc!==false);}
      // Timed, source-attributed DoT ticks (no recursive on-hit/double-proc).
      for(let i=(u.dots7||[]).length-1;i>=0;i--){const d=u.dots7[i];if(d.life!==(u.life||0)||now>d.until+.06){u.dots7.splice(i,1);continue;}if(d.next<=now){d.next+=1;const a=combatLookup7(this,d.owner);if(a&&a.side!==u.side&&alive7(u))this._applyDamage(a,u,d.raw,d.magic,true,false,d.name,true,{periodic:true});}}
    }

    _tryUseItem7(u,enemies){
      if(!alive7(u)||u.para>0||u.cast7||u.use7||u.at>.04||this.time<(u.itemNext||0)||!u.bag||u.recovering)return false;
      const fear=u.g==='fear',wild=u.g==='wild'||['berserk','bloodthirst','aggr'].includes(u.tr),smart=SMART_TRAITS.has(u.tr),proud=u.g==='proud',greedy=u.g==='loot';
      const hpAt=fear?.47:smart?.40:proud?.30:wild?.27:greedy?.29:.35,mpAt=smart?30:fear?25:wild?16:20,staAt=u.tr==='glutton'?40:smart?30:greedy?18:25;
      const d=Math.min(...enemies.filter(alive7).map(e=>Math.hypot(u.x-e.x,u.y-e.y)),1e6),urgent=hurt7(u)<.18;
      let k=null;if(u.bag.hp>0&&hurt7(u)<hpAt&&(d>75||urgent||fear&&hurt7(u)<.28))k='hp';
      else if(u.mag&&u.bag.mp>0&&u.mp<mpAt&&(d>75||u.isHealer&&hurt7(u)>.35||u.mp<7))k='mp';
      else if(u.bag.food>0&&u.st<staAt&&(d>95||u.st<8))k='food';
      if(!k)return false;
      const duration=k==='food'?2.4:2.1;u.use7={kind:k,until:this.time+duration,duration,life:u.life||0};u.mv=0;u.at=0;u.cd=Math.max(u.cd,duration+.25);return true;
    }
    _finishItem7(u){
      const a=u.use7;if(!a||a.life!==(u.life||0)){u.use7=null;return;}
      u.use7=null;if(!alive7(u)||u.para>0||!u.bag||!(u.bag[a.kind]>0))return;
      // Don't waste the item if an ally already recovered the deficit during the drink/eat wind-up.
      if(a.kind==='hp'&&hurt7(u)>.84||a.kind==='mp'&&(!u.mag||u.mp>axMax(u,'mp')*.84)||a.kind==='food'&&u.st>axMax(u,'sta')*.83){u.itemNext=this.time+1;return;}
      const k=a.kind;u.bag[k]--;u.itemUsed??={hp:0,mp:0,food:0};u.itemUsed[k]++;
      let amount,col,txt;
      if(k==='hp'){amount=Math.min(u.mx-u.hp,u.mx*.45*axHeal(u,this.time));u.hp+=amount;col='#7dff9a';txt='HP +'+Math.round(amount);}
      else if(k==='mp'){amount=axMax(u,'mp')-u.mp;u.mp=axMax(u,'mp');col='#7ab0ff';txt='MP +'+Math.round(amount);}
      else{amount=Math.min(55,axMax(u,'sta')-u.st);u.st+=amount;col='#dfbf66';txt='STA +'+Math.round(amount);}
      u.itemNext=this.time+3.2+(fnv1a(u.id+'/'+this.tick)%9)/10;u.cd=Math.max(u.cd,.45);u.lastActTime=this.time;
      this.vfxQueue.push({k:'fct',x:u.x,y:u.y-32,txt,col,kind:'heal'});this.events.push({tick:this.tick,t:rd(this.time),type:'item',hero:u.n,side:u.side,item:k,remaining:u.bag[k]});if(this.events.length>160)this.events.shift();
    }

    _stepTraps7(){
      for(let i=this.traps7.length-1;i>=0;i--){const tr=this.traps7[i];if(tr.until<=this.time){this.traps7.splice(i,1);continue;}
        const e=this.grid.query(tr.x,tr.y,29).find(a=>a.side!==tr.side&&alive7(a)&&skillNear7(a,tr,24)&&!(a.protectedUntil>this.time));
        if(!e)continue;this.traps7.splice(i,1);if(this.rng()>=(e.elRes?.stun||0))e.para=Math.max(e.para||0,1);this.vfxQueue.push({k:'fct',x:e.x,y:e.y-26,txt:'ติดกับดัก!',col:'#ffe04a',kind:'sk'});}
    }

    _stepUnit(u, dt) {
      const w = TOWER_WX[u.wx] || TOWER_WX.clear;
      u.cd = Math.max(0, u.cd - dt * AX.SKILL.slow(u,this.time));
      u.at = Math.max(0, u.at - dt);
      u.hit = Math.max(0, u.hit - dt);
      u.bf = Math.max(0, u.bf - dt);
      u.asb=Math.max(0,(u.asb||0)-dt);u.blsA=Math.max(0,(u.blsA||0)-dt);u.blsD=Math.max(0,(u.blsD||0)-dt);
      if(u.hshT<=this.time)u.hshd=0;
      if(u.hot>0){const v=Math.min(u.mx-u.hp,Math.min(dt,u.hot)*(u.hotv||0)*axHeal(u,this.time));u.hot=Math.max(0,u.hot-dt);u.hp+=v;const src=combatLookup7(this,u.hotBy);if(v>0&&src?.side===u.side){src.stats.heal+=v;if(src!==u)u.supportBy[src.id]=this.time;}}
      u.gd = Math.max(0, u.gd - dt);
      u.slw = Math.max(0, u.slw - dt);
      u.para = Math.max(0, u.para - dt);
      u.wk = Math.max(0, u.wk - dt);
      u.auraCd = Math.max(0, u.auraCd - dt);
      for (let i = 0; i < u.sks.length; i++) u.sks[i].cl = Math.max(0, u.sks[i].cl - dt);

      if (u.bld > 0) { u.bld = Math.max(0, u.bld - dt); u.hp = Math.max(1, u.hp - u.mx * 0.015 * dt * (1-ax(u,'dotdr'))); }
      if (u.poi > 0) { u.poi = Math.max(0, u.poi - dt); u.hp = Math.max(1, u.hp - u.mx * 0.018 * dt * (1-ax(u,'dotdr'))); }
      if (u.burn > 0) { u.burn = Math.max(0, u.burn - dt); u.hp = Math.max(1, u.hp - u.mx * 0.02 * dt * (1-ax(u,'dotdr'))); }
      if (u.mods.regen > 0) u.hp = Math.min(u.mx, u.hp + u.mx * (u.mods.regen / 100) * dt / 10 * axHeal(u,this.time));
      if(u.mag)u.mp=Math.min(axMax(u,'mp'),u.mp+dt*(u.isHealer?3.2:1.8)+AX.regen(axMax(u,'mp'),u.ax60,'mpreg',dt));
      if(!u.mag&&!u.mv||ax(u,'stareg')>0)u.st=Math.min(axMax(u,'sta'),u.st+(!u.mag&&!u.mv?dt*2.5:0)+AX.regen(axMax(u,'sta'),u.ax60,'stareg',dt));

      this._stepAura8(u);

      this._stepSkillQueues7(u);
      if(!alive7(u))return;
      if(u.para>0){u.mv=0;if(u.cast7)u.skillLock=Math.max(u.skillLock||0,this.time+1.5);u.cast7=null;u.use7=null;u.itemNext=Math.max(u.itemNext||0,this.time+.5);u.skillThinkAt=Math.max(u.skillThinkAt||0,this.time+.6);return;}
      if(u.cast7&&(['hide','observe','recover_base','recovering','retreat','rout','kite_back'].includes(u.intent)||['retreat','recover_base'].includes(u.cmd?.id))){u.cast7=null;u.skillLock=Math.max(u.skillLock||0,this.time+.55);}

      const base = this.map.bases[u.side];
      if(u.cmd?.id==='recover_base'&&u.x>=base.x+16&&u.x<=base.x+base.w-16&&u.y>=base.y+16&&u.y<=base.y+base.h-16&&Math.hypot(u.x-base.cx,u.y-base.cy)<145){
        u.recovering=true;u.intent='recovering';u.mv=0;u.at=0;u.targetId=null;
        u.hp=Math.min(u.mx,u.hp+u.mx*.085*dt*axHeal(u,this.time));u.st=Math.min(axMax(u,'sta'),u.st+12*dt);if(u.mag)u.mp=Math.min(axMax(u,'mp'),u.mp+12*dt);u.morale=Math.min(100,u.morale+10*dt);
        if(u.hp>=u.mx-.01&&u.st>=axMax(u,'sta')-.1&&(!u.mag||u.mp>=axMax(u,'mp')-.1)){u.cmd=null;u.cmdState='idle';u.recovering=false;u.intent='advance';u.path=null;u.pathUntil=0;u.rout=false;u.speech='ฟื้นพลังพร้อมแล้ว ข้าจะกลับสู่สนาม!';u.speechType='recovery';u.speechUntil=this.time+4;u.speechNext=this.time+12;}
        return;
      }
      if ((u.intent === 'retreat' || u.intent === 'rout') && u.x >= base.x && u.x <= base.x + base.w && u.y >= base.y && u.y <= base.y + base.h) {
        if (u.cmd && u.cmd.id === 'retreat') {
          u.retreated = true; u.mv = 0;
          this.events.push({ tick: this.tick, t: rd(this.time), type: 'retreat', hero: u.n, side: u.side });
          return;
        }
        u.morale = Math.min(100, u.morale + 14 * dt);
        if (u.morale >= 55) u.rout = false;
      }

      const allies=this.grid.query(u.x,u.y,260).filter(a=>a.side===u.side&&!a.dead&&!a.retreated);
      const visEnemies=visibleEnemies7(this,u,Math.max(340,u.rng+100));
      const tg=u.targetId?visEnemies.find(x=>x.id===u.targetId):null;
      // One committed item or cast animation at a time. Stun/KO cancels; target/life/range rechecked at release.
      if(u.use7){u.mv=0;if(this.time>=u.use7.until)this._finishItem7(u);return;}
      if(u.cast7){const c=u.cast7;u.mv=0;if(this.time>=c.until){u.cast7=null;
        if(c.life===(u.life||0)&&!['hide','observe','recover_base','recovering','retreat','rout','kite_back'].includes(u.intent))this._executeSkill7(u,u.sks[c.i],c.plan,allies,visEnemies);
        else u.skillThinkAt=this.time+.6;
      }return;}
      if(this._tryUseItem7(u,visEnemies))return;
      if(u.cd<=0&&this._tryCastSkill(u,tg,allies,visEnemies))return;

      if (tg && u.intent !== 'hide' && u.intent !== 'observe' && u.intent!=='recover_base'&&u.intent!=='recovering'&&u.intent !== 'retreat' && u.intent !== 'rout' && u.intent!=='kite_back') {
        const effRng = u.rng * (u.isRanged && !u.isScout ? w.rangeMul : 1) * (u.isRanged && u.onHighGround ? 1.22 : 1);
        const d = Math.hypot(tg.x - u.x, tg.y - u.y);
        if (d <= effRng && hasLOS(this.map, u.x, u.y, tg.x, tg.y)&&!(u.intent==='lure'&&u.lureWithdraw&&u.cd>0&&u.at<=.04)) {
          u.mv = 0;
          if (u.cd <= 0) {
            const aspdBonus = 1 + (u.mods.aspd || 0) / 100 + (u.asb > 0 ? 0.2 : 0);
            u.cd = (u.aspd / aspdBonus) * (0.94 + this.rng() * 0.12);
            u.at = u.ad = Math.min(0.45, u.aspd * 0.65);
            u.dir = tg.x >= u.x ? 1 : -1;
            u.lastActTime = this.time;
            const ambushBonus = u.ambushReady || u.stealthed ? 1.30 : 1.0;
            u.stealthed = false; u.ambushReady = false;

            const srCrit = (u.fx && u.fx.crit && u.fx.crit.c) ? u.fx.crit.c / 100 : 0;
            const critP=clamp((u.mods.crit||5)/100+srCrit+(u.tr==='lucky'?.10:SMART_TRAITS.has(u.tr)?.06:0)+(u.sbc>this.time?u.sbcv||0:0)+(u.aimT>this.time?.15:0),0,.85);
            const isCrit = this.rng() < critP*(1-ax(tg,'anticrit'));
            const srCdmg = (u.fx && u.fx.crit && u.fx.crit.v) ? u.fx.crit.v : 0;
            const critMul = isCrit ? (1 + ((u.mods.cdmg || 50) + srCdmg) / 100 + 0.5) : 1.0;
            const elM = ((w.el && w.el[u.elm]) || 1) * elemAdvMul(u.elm, tg.elm);
            const beastM = 1.0; // applied once centrally to all attacks and skills
            const hgM = u.isRanged && u.onHighGround && !tg.onHighGround ? 1.12 : 1.0;
            const mor = (0.75 + (u.morale / 100) * 0.35) * w.atkMul * (u.bf > 0 ? 1+(u.bfv??.18) : 1) * (u.st < 25 ? 0.7 : 1)*(u.wk>0?.85:1);
            const rawV = u.atk * (u.aspd / 0.8) * (u.isHealer ? 0.65 : 1) * critMul * elM * beastM * hgM * ambushBonus * mor * (0.9 + this.rng() * 0.2);

            if (u.isRanged) {
              this.projectiles.push({
                attId: u.id, tgId: tg.id, tgLife:tg.life||0, side: u.side,
                x: u.x, y: u.y - 12, vx: (tg.x - u.x) / Math.max(1, d) * 440, vy: (tg.y - u.y) / Math.max(1, d) * 440,
                life: 0.9, rawV, isMag: u.mag || u.shM >= 0.5, isCrit, missP: w.rangedMiss*(1-ax(u,'accuracy')),
                kind: u.ak, col: u.mag ? (u.isHealer ? '#9fe8ff' : '#c49cff') : '#ffe6a8'
              });
              this.vfxQueue.push({k:'shot',x:u.x,y:u.y-12,tx:tg.x,ty:tg.y-12,ak:u.ak,wt:u.wp,wv:u.wv,wf:u.weaponVisual?.sub,rng:u.rng,ranged:true,mag:u.mag,heal:u.isHealer,uid:u.id,unitId:u.id,col:u.mag?'#c49cff':'#ffe6a8'});
            } else {
              this._applyDamage(u, tg, rawV, u.mag || u.shM >= 0.5, false, isCrit, null);
              if (!tg.dead && this.rng() < Math.min(1,0.12*(1+ax(u,'statuschance'))*(1-(ax(tg,'bld')?tg.elRes?.bld||0:0))) && (u.wp === 'dagger' || u.wp === 'scythe' || u.wp === 'axe')) tg.bld = axDur(u,tg,4);
            }
          }
          return;
        }
      }

      let gx = u.tx, gy = u.ty;
      if (u.path && u.pi < u.path.length) {
        while(u.pi<u.path.length&&Math.hypot(u.path[u.pi].x-u.x,u.path[u.pi].y-u.y)<2&&
          (u.pi===u.path.length-1||walkClear(this.map,u.x,u.y,u.path[u.pi+1].x,u.path[u.pi+1].y)))u.pi++;
        if(u.pi<u.path.length){gx=u.path[u.pi].x;gy=u.path[u.pi].y;}else if(!walkClear(this.map,u.x,u.y,gx,gy)){u.path=null;u.pathUntil=0;u.mv=0;return;}
      }
      if(!u.path?.length){
        if(Math.hypot(gx-u.x,gy-u.y)<=1){u.mv=0;return;}
        if(u.path&&this.time<u.pathUntil&&Math.hypot(gx-(u._ptx??gx),gy-(u._pty??gy))<2){u.mv=0;return;}
        if(!walkClear(this.map,u.x,u.y,gx,gy)){u.mv=0;return;}
      }
      const dx = gx - u.x, dy = gy - u.y, dg = Math.hypot(dx, dy);
      if (dg > 1) {
        const terrMul = u.terr === 4 ? 0.58 : u.terr === 2 ? 1.12 : u.terr === 3 ? 0.90 : 1.0;
        const spd = this.rules.moveSpeed * (1+ax(u,'movespd')) * w.moveMul * terrMul * AX.SKILL.slow(u,this.time) * (u.st < 25 ? 0.65 : 1) * (u.isScout ? 1.14 : u.isGuard ? 0.9 : 1);
        const step = Math.min(dg, spd * dt);
        let nx = u.x + (dx / dg) * step, ny = u.y + (dy / dg) * step;
        if(dg>24){
          const fx=dx/dg,fy=dy/dg;let sidestep=u._laneSteer||0;
          if((u._laneTick??-100)+3<=this.tick||!Number.isFinite(u._laneAngle)||Math.abs(u._laneAngle-Math.atan2(fy,fx))>.32){
           sidestep=0;u._laneTick=this.tick;u._laneAngle=Math.atan2(fy,fx);
           for(const a of this.grid.query(u.x,u.y,54)){
            if(a===u||a.dead||a.retreated||a.side!==u.side)continue;
            const ax=a.x-u.x,ay=a.y-u.y,front=ax*fx+ay*fy,lat=-ax*fy+ay*fx;
            if(front<=4||front>=51||Math.abs(lat)>=27)continue;
            const sign=Math.abs(lat)<2?((Number(String(u.id).split('_').pop())||0)%2?1:-1):(-Math.sign(lat));
            sidestep+=sign*(1-front/54)*(1-Math.abs(lat)/28);
          }
           sidestep=clamp(sidestep,-.60,.60);u._laneSteer=sidestep;
          }
          if(Math.abs(sidestep)>.025){
            const l=Math.hypot(1,sidestep),sx=u.x+(fx-fy*sidestep)/l*step,sy=u.y+(fy+fx*sidestep)/l*step;
            const ahead=Math.min(35,dg),lx=u.x+fx*ahead,ly=u.y+fy*ahead; if(walkClear(this.map,u.x,u.y,sx,sy)&&walkClear(this.map,sx,sy,lx,ly)){nx=sx;ny=sy;}
          }
        }
        if(!walkClear(this.map,u.x,u.y,nx,ny)){
          // A blocked movement invalidates the route instead of sliding repeatedly through a wall.
          u.mv=0;u.path=null;u.pathUntil=0;return;
        }
        if(Math.abs(nx-u.x)>.13)u.dir=nx>=u.x?1:-1;u.mv=1;u.x=nx;u.y=ny;
        u.st = Math.max(0, u.st - AX.cost(dt*.4*w.stamMul,u.ax60,'stacost'));
      } else {
        u.mv = 0;
      }
    }

    _stepProjectiles(dt) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.life -= dt;
        const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
        if (p.life <= 0 || !hasLOS(this.map, p.x, p.y, nx, ny)) {
          this.projectiles.splice(i, 1);
          continue;
        }
        p.x = nx; p.y = ny;
        const t0=combatLookup7(this,p.tgId),tg=alive7(t0)&&(p.tgLife==null||(t0.life||0)===p.tgLife)?t0:null;
        if (!tg) { this.projectiles.splice(i, 1); continue; }
        if (Math.hypot(tg.x - p.x, (tg.y - 10) - p.y) <= 22) {
          const att=combatLookup7(this,p.attId);
          if (p.missP > 0 && this.rng() < p.missP) {
            this.vfxQueue.push({ k: 'fct', x: tg.x, y: tg.y - 24, txt: 'พลาด', col: '#9ab0c8', kind: 'miss' });
          } else if (att) {
            this._applyDamage(att, tg, p.rawV, p.isMag, false, p.isCrit, null);
          }
          this.projectiles.splice(i, 1);
        }
      }
    }

    _stepObjectives(dt) {
      for (let i = 0; i < this.map.objectives.length; i++) {
        const o = this.map.objectives[i];
        let wCnt = 0, eCnt = 0;
        const near = this.grid.query(o.x, o.y, o.r);
        for (let j = 0; j < near.length; j++) {
          const u = near[j];
          if (u.dead || u.retreated) continue;
          if (u.side === 'west') { wCnt++; u.stats.objSec += dt; }
          else { eCnt++; u.stats.objSec += dt; }
          if (o.type === 'supply' && o.owner === u.side) {
            u.st = Math.min(axMax(u,'sta'), u.st + 6 * dt);
            u.morale = Math.min(100, u.morale + 2.5 * dt);
          }
        }
        if (wCnt > eCnt) o.cap = Math.min(100, o.cap + (wCnt - eCnt) * 7.5 * dt);
        else if (eCnt > wCnt) o.cap = Math.max(-100, o.cap - (eCnt - wCnt) * 7.5 * dt);

        const prev = o.owner;
        if (o.cap >= 100) o.owner = 'west';
        else if (o.cap <= -100) o.owner = 'east';
        if (o.owner && o.owner !== prev) {
          this.events.push({ tick: this.tick, t: rd(this.time), type: 'capture', objId: o.id, name: o.name, owner: o.owner });
          for (const u of this.units) {
            if (!u.dead && !u.retreated) u.morale = clamp(u.morale + (u.side === o.owner ? 6 : -5), 0, 100);
          }
        }
        if (o.owner) this.score[o.owner] += o.ptsPerSec * dt;
      }
    }

    encodeSideDelta(side, forceFull) {
      const seq = ++this.deltaSeq[side];
      const full = !!forceFull || (seq % 30 === 1);
      const cache = this.lastDeltaSnap[side];
      if (full) cache.clear();

      const visible=this.units.filter(u=>u.side===side||this.fow[side].has(u.id)||(u.dead&&u.koSeen?.[side]&&this.time-u.koAt<=3.5));
      const visIds = new Set(visible.map(u => u.id));
      const removed = [];
      if (!full) {
        for (const oldId of cache.keys()) {
          if (!visIds.has(oldId)) { removed.push(oldId); cache.delete(oldId); }
        }
      }

      const changedUnits = [];
      for (let i = 0; i < visible.length; i++) {
        const u = visible[i];
        const mine = (u.side === side);
        const cur = {
          id: u.id, x: Math.round(u.x), y: Math.round(u.y), d: u.dir, mv: u.mv,
          hp: Math.round(u.hp), mx: u.mx, sh: Math.round((u.shield||0)+(u.hshd||0)+(u.auraShield8||0)),
          mo: Math.round(u.morale), wx: u.wx, st: u.stealthed ? 1 : 0,
          ko: u.dead ? 1 : 0, rt: u.retreated ? 1 : 0, at: u.at > 0 ? 1 : 0, ht: u.hit > 0 ? 1 : 0,
          ap:Math.round(u.at*100), ad:Math.round(u.ad*100), htMs:Math.round(u.hit*100), life:u.life||0, koTy:u.dead?u.koTy||'stab':'',koAge:u.dead?Math.min(40,Math.round((this.time-(u.koAt??this.time))*10)):0, resp:mine&&u.dead?Math.max(0,Math.ceil(u.respawnAt-this.time)):0, prot:u.protectedUntil>this.time?1:0,
          k:mine?u.stats.kills:0,de:mine?u.stats.deaths:0,ass:mine?u.stats.assists:0,
          mana:Math.round(u.mp),sta:Math.round(u.st),maxMp60:axMax(u,'mp'),maxSta60:axMax(u,'sta'),mg:u.mag?1:0,rec:u.recovering?1:0,bs7:packStatus7(u,this.time),bag7:mine&&u.bag?[u.bag.hp,u.bag.mp,u.bag.food].join('/'):'',using7:u.use7?.kind||'',casting7:u.cast7&&!u.dead&&!u.retreated&&this.phase==='live'&&u.cast7.until>this.time?1:0,...(u.cast7&&!u.dead&&!u.retreated&&this.phase==='live'&&u.cast7.until>this.time?{castLeft7:u.cast7.until-this.time,castTotal7:u.cast7.duration,castId7:u.sks[u.cast7.i]?.ck||'',castName7:u.sks[u.cast7.i]?.n||'',castKind7:u.cast7.kind||'',castElement7:u.elm||''}:{}),nightInfo7:mine?u.nightInfo7||'':'',auraAct8:u.auraAct8?.t||'',auraLeft8:u.auraAct8?Math.ceil(Math.max(0,u.auraAct8.until-this.time)):0,auraAge8:u.auraAct8?Math.min(9,Math.floor((this.time-u.auraAct8.start)*10)):0,auraCd8:mine?Math.ceil(Math.max(0,(u.auraCd8||0)-this.time)):0,
          spch:!u.dead&&u.speechUntil>this.time?u.speech:'',spk:!u.dead&&u.speechUntil>this.time?(u.speechType||''): '',
          in: mine ? u.intent : '', cs: mine ? u.cmdState : ''
        };
        const prev = cache.get(u.id);
        if (full || !prev) {
          changedUnits.push(Object.assign({
            uid: u.uid,s:u.side,heroId:u.heroId,n:u.n,r:u.r,lv:u.lv, wp: u.wp, wv: u.wv, wgl: u.wgl, ak: u.ak,
            look:u.look,weaponVisual:u.weaponVisual,wtw:u.wtw,arm:u.arm,hlm:u.hlm,eqv8:u.eqv8,...(u.fashionVisual8?{fashionVisual8:u.fashionVisual8}:{}),visualAge8:u.visualAge8,visualAw8:u.visualAw8,au:u.aura?{t:u.aura.t,g:u.aura.g,lv:u.aura.lv}:null,star:u.star,tr:u.tr,wt97:u.wt97,cs8:u.cs
          }, cur));
          cache.set(u.id, cur);
        } else {
          const patch = { id: u.id };
          let dirty = false;
          if (Math.abs(cur.x - prev.x) > 2 || Math.abs(cur.y - prev.y) > 2) { patch.x = cur.x; patch.y = cur.y; dirty = true; }
          for (const k of ['d', 'mv', 'hp','mx', 'sh', 'mo', 'wx', 'st', 'ko', 'rt', 'at', 'ht', 'ap', 'ad', 'htMs', 'life','koTy','koAge', 'resp', 'prot', 'k', 'de', 'ass','mana','sta','maxMp60','maxSta60','mg','rec','bs7','bag7','using7','casting7','nightInfo7','auraAct8','auraLeft8','auraAge8','auraCd8','spch','spk','in', 'cs']) {
            if (cur[k] !== prev[k]) { patch[k] = cur[k]; dirty = true; }
          }
          if(cur.castLeft7>0)for(const k of ['castLeft7','castTotal7','castId7','castName7','castKind7','castElement7'])if(cur[k]!==prev[k]){patch[k]=cur[k];dirty=true;}
          if (dirty) { changedUnits.push(patch); cache.set(u.id, {...cur,x:patch.x??prev.x,y:patch.y??prev.y}); }
        }
      }

      // Filter VFX strictly to coordinates visible to `side` (no FoW leak via VFX!)
      const visFx = [];
      const recent=[...(this.prevVfx||[]),...this.vfxQueue.map((v,i)=>({...v,fxId:this.tick+'/'+i}))];
      for (let i=0;i<recent.length&&visFx.length<40;i++){
        const fx=recent[i];
        const sees=(x,y)=>Number.isFinite(x)&&Number.isFinite(y)&&this._npcDetect(side,x,y);
        if(fx.unitId){const unit=this._combatLookup(fx.unitId);if(unit&&!unit.isNpc&&unit.side!==side&&!this.fow[side].has(unit.id)&&!(unit.dead&&unit.koSeen?.[side]))continue;}
        if(sees(fx.x,fx.y)&&(!Number.isFinite(fx.tx)||sees(fx.tx,fx.ty))){const actor=fx.uid?this._combatLookup(fx.uid):null;if(actor&&!actor.isNpc&&actor.side!==side&&!this.fow[side].has(actor.id)){const safe={...fx};delete safe.uid;visFx.push(safe);}else visFx.push(fx);}
      }

      return {
        type: full ? 'gw_keyframe' : 'gw_delta',mapSchema:'choir-1',
        seq, tick: this.tick, phase: this.phase,
        prepLeft: Math.ceil(this.prepLeft), battleLeft: Math.ceil(this.battleLeft),battleElapsed:Math.max(0,this.rules.battleDurationSec-this.battleLeft),nightFactor:this.phase==="prep"?0:nightFactor7(this.rules.battleDurationSec-this.battleLeft),
        score: { west: Math.round(this.score.west), east: Math.round(this.score.east) },
        objectives: this.map.objectives.map(o => ({ id: o.id, o: o.owner, c: Math.round(o.cap) })),
        u: changedUnits,
        traps7:this.traps7.filter(t=>t.side===side&&t.until>this.time).map(t=>({x:Math.round(t.x),y:Math.round(t.y)})),
        rm: removed,
        fx: visFx,npcs:this._npcWire(side),npcNotice:this.npcNotice
      };
    }

    buildReport(winnerSide, winReason) {
      const rows = this.units.map(u => {
        const s = u.stats;
        const combat = Math.round(s.dmg / 40 + s.kills * 120 + s.assists * 50);
        const tank   = Math.round(s.tank / 35);
        const supp   = Math.round(s.heal / 25 + s.rescues * 40);
        const obj    = Math.round(s.objSec * 8);
        const recon  = Math.round(s.recon * 14 + s.cmdFollow * 25);
        const total  = combat + tank + supp + obj + recon + (u.dead ? 0 : 100);
        return {
          uid: u.uid, side: u.side, heroId: u.heroId, heroName: u.n, masterName: u.masterName,
          role: u.role, r: u.r, lv: u.lv, dead: u.dead, retreated: u.retreated, kills:s.kills,deaths:s.deaths||0,npcDeaths:s.npcDeaths||0,assists:s.assists,
          axes: { combat, tank, supp, obj, recon }, total
        };
      }).sort((a, b) => b.total - a.total);
      const avg = rows.reduce((a, r) => a + r.total, 0) / Math.max(1, rows.length);
      rows.forEach(r => {
        const ratio = r.total / Math.max(1, avg);
        r.tier = ratio >= 1.35 ? 'S' : ratio >= 1.0 ? 'A' : ratio >= 0.7 ? 'B' : 'C';
      });
      return {
        matchId: this.matchId, seasonId: this.seasonId,
        winnerSide, winReason,
        guildNames: this.guildNames,
        score: { west: Math.round(this.score.west), east: Math.round(this.score.east) },
        durationSec: Math.round(this.rules.battleDurationSec - this.battleLeft),
        casualtyPolicy: this.rules.casualtyPolicy, respawnEnabled:!!this.rules.respawnEnabled,
        rows, timeline: this.events.slice(-80)
      };
    }

    _finish(winnerSide, winReason) {
      if (this.phase === 'finished') return;
      this.phase = 'finished';for(const u of this.units)u.cast7=null;
      const report = this.buildReport(winnerSide, winReason);
      if (typeof this.onFinish === 'function') this.onFinish(report);
      return report;
    }
  }

  return {
    VERSION: '2.92.08-choir',
    B95_BANDS, B95_GROWTH, STARM, DGST, ASPD, GUNS, SRK,
    TOWER_WX, ELK, elemAdvMul, TR_CBT, TRAIT_GRP, traitGroup,SKILL_CATALOG7,realSkillList7,demoSkills7,newBag7,statusList7,unpackStatus7,statusLabels7,nightFactor7,lightRadius7,itemVisual8,equipVisual8,VIS_SLOTS8,gunFamily7,
    GW_AURA8,auraVal8,auraDuration8,auraCooldown8,equippedAura8,COMMANDS, CMD_MAP, VALID_COMMANDS, CMD_SPEECH,
    computeSRFX, computeAuthoritativeSnapshot,
    createGrandBattlefieldMap, weatherAtPoint, terrainAt, hasLOS, pointBlocked, walkClear,findPath,ChoirGeo,ChoirAtlas,crossContains6,forestContains6,worldArea6,weatherEffects6,zoneContains6,
    GW_TOWER_BOSSES7, SpatialGrid, GrandBattlefieldSim
  };
});
