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
    module.exports = factory();
  } else {
    root.GW_CORE = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const num = x => (Number.isFinite(+x) ? +x : 0);
  const rd = x => Math.round(x * 100) / 100;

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
    { id:'recover_base',cat:'support',n:'กลับฐานฟื้นฟู',ic:'⛺',needTarget:null,d:'กลับฐานฝ่ายเราเพื่อฟื้น HP / Mana / Stamina แล้วกลับเข้าสู่สนามอัตโนมัติ' },
    { id: 'retreat',          cat: 'tactical', n: 'ถอนตัวและถอยทัพ',       ic: '🏃', needTarget: null,  d: 'ถอนกำลังกลับฐานอย่างปลอดภัยเพื่อรักษาชีวิต' }
  ]);
  const CMD_MAP = Object.freeze(Object.fromEntries(COMMANDS.map(c => [c.id, c])));
  const VALID_COMMANDS = new Set(COMMANDS.map(c => c.id));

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
function calculateGameB95(saveObj, sourceHero, guildDoc, uid) {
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
      add(o,Object.fromEntries(Object.entries(rune).map(([k,v])=>[k,rd(v)])),true);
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
   const role=({guard:[25,30,12],assassin:[-8,-5,0],ranged:[-5,-5,0],magic:[-8,-8,20],support:[0,6,14]})[h.cs];
   if(role){pct.hp+=role[0];pct.pd+=role[1];pct.md+=role[2]}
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
  return {stats:st,detail:{origin:result.origin,raw:result.raw,pct:result.pct,gear:G.GEARSTAT(h),pet:G.PETSTAT(h),warnings:[...warnings]}};
}

  function computeAuthoritativeSnapshot(saveObj, heroId, guildDoc, uid) {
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
      if (it.rp && it.rp.k) {
        if (combatMods[it.rp.k] != null) combatMods[it.rp.k] += num(it.rp.v);
        else if (elRes[it.rp.k] != null) elRes[it.rp.k] += num(it.rp.v) / 100;
      }
      gearSummary.push({ slot, id: it.id, roll: it.roll95 ?? it.id, k: it.k, wt: it.wt || null, wv: it.wv ?? 0, g: it.g | 0, up: it.up | 0, tw: it.tw || null });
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

    // Equipped Aura (authoritative from save.auras — AU22)
    let auraSnap = null;
    if (h.au != null && Array.isArray(saveObj.auras)) {
      const au = saveObj.auras.find(a => a && a.id === h.au);
      if (au) auraSnap = { id: au.id, t: au.t, g: clamp(au.g | 0, 0, 10), lv: clamp(au.lv | 0 || 1, 1, 20) };
    }

    // Trait & Combat Style role modifiers (exact index.html L1729, L1734)
    const trMul = (TR_CBT[h.tr] || 1) - 1;
    pct.pa += trMul * 100; pct.ma += trMul * 100;
    const roleMod = ({ guard: [25, 30, 12], assassin: [-8, -5, 0], ranged: [-5, -5, 0], magic: [-8, -8, 20], support: [0, 6, 14] })[h.cs];
    if (roleMod) { pct.hp += roleMod[0]; pct.pd += roleMod[1]; pct.md += roleMod[2]; }

    const calculation=calculateGameB95(saveObj,h,guildDoc,uid);
    const st=calculation.stats;

    // Equipped skills (up to 5, matching Arena snapHero / pvpHero97)
    const sks = (Array.isArray(h.sks) ? h.sks : []).filter(s => s && s.eq).slice(0, 5).map(s => ({
      ck: s.ck || null, n: String(s.n || 'สกิล').slice(0, 28), t: s.t || 'single',
      g: clamp(s.g | 0, 0, 10), lv: clamp(s.lv | 0 || 1, 1, 50),
      h: clamp(s.h | 0 || 1, 1, 8), cd: clamp(num(s.cd) || 4, 2, 18),
      d: clamp(num(s.d) || (120 + (s.g | 0) * 18), 60, 480)
    }));

    // Intra-account real relationships ONLY (never fabricated cross-account)
    const rels = {};
    if (saveObj.rel && typeof saveObj.rel === 'object') {
      for (const [k, v] of Object.entries(saveObj.rel)) {
        const parts = k.split('-').map(Number);
        if (parts[0] === h.id || parts[1] === h.id) rels[parts[0] === h.id ? parts[1] : parts[0]] = v;
      }
    }

    const eqWp = weapon ? weapon.wt : wp;
    const gunSub = eqWp === 'gun' ? clamp((weapon ? weapon.wv : h.wv) | 0, 0, 3) : 0;
    const aspd = eqWp === 'gun' ? GUNS[gunSub] : (ASPD[eqWp] || 0.8);

    // Enforce exact DGPRY / PEN caps
    combatMods.crit = clamp(combatMods.crit, 0, 75);
    combatMods.dodge = clamp(combatMods.dodge, 0, 40);
    combatMods.parry = clamp(combatMods.parry, 0, 45);
    combatMods.ppen = clamp(combatMods.ppen, 0, 0.6);
    combatMods.mpen = clamp(combatMods.mpen, 0, 0.6);
    for (const rk in elRes) elRes[rk] = clamp(elRes[rk], 0, 0.75);

    const snapshot = {
      v: 3, // Arena-parity + Guild War full snapshot
      id: h.id, n: String(h.n || 'ฮีโร่').slice(0, 20),
      r, lv, star,
      tr: TR_CBT[h.tr] ? h.tr : 'calm',
      loy: clamp(num(h.loy ?? 65), 0, 100),
      wp: eqWp, wt97: eqWp, baseWp: wp,
      wv: weapon ? (weapon.wv | 0) : (h.wv | 0),
      wgl: weapon ? (weapon.g | 0) : -1,
      wtw: weapon ? (weapon.tw || null) : null,
      weaponVisual:weapon?{k:'w',wt:weapon.wt||eqWp,wv:weapon.wv|0,g:weapon.g|0,n:weapon.n||null,tw:weapon.tw||null,sub:weapon.sub??null}:null,
      arm: armor ? { g: armor.g | 0, at: armor.at || null, tw: armor.tw || null, n: armor.n || null } : null,
      hlm: helm ? { k:'hd',g:helm.g|0,tw:helm.tw||null,n:helm.n||null } : null,
      gunSub, aspd,
      cs: h.cs || 'rush', sk: h.sk || 'none',
      race: h.race || (h.look && h.look.race) || 'human',
      elm: h.elm && ELK.includes(h.elm) ? h.elm : ELK[Math.abs((h.id | 0) * 2654435761 >>> 0) % 8],
      look: h.look || null,
      st, mods: combatMods, elRes, fx: srfx, sks, pet: petSnap, aura: auraSnap,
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
  const MAP_W = 4800, MAP_H = 3200, NAV_CELL = 40;
  const NAV_COLS = MAP_W / NAV_CELL; // 60
  const NAV_ROWS = MAP_H / NAV_CELL; // 40

  // One authoritative decorative layout used by both the server navmesh and renderer.
  const navDirections=[[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]];
  const gwPropHash=(x,y,n=0)=>{let z=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(n+1,1442695041);z=Math.imul(z^(z>>>13),1274126177);return ((z^(z>>>16))>>>0)/4294967296;};
  // The river, road alignment, bridge deck and physical crossing use exactly the same world geometry.
  const riverCenter6=y=>2400+116*(Math.sin(y/530)-Math.sin(1600/530))+47*(Math.sin(y/238+.7)-Math.sin(1600/238+.7));
  const riverHalf6=(y,side=0)=>86+15*Math.sin(y/315+.4)+9*Math.sin(y/119+.1)+side*(6*Math.sin(y/177+2.2)+4*Math.sin(y/61+.2));
  function crossing6(id,cy,width,kind,angle){
    const cx=riverCenter6(cy),cs=Math.cos(angle),sn=Math.sin(angle);
    let half=130;
    // The entire deck must reach solid ground, not merely the centreline of the river.
    for(;half<440;half+=8){let valid=true;for(const d of [-1,1])for(const t of [-width/2,width/2]){
      const x=cx+d*half*cs-t*sn,y=cy+d*half*sn+t*cs;if(Math.abs(x-riverCenter6(y))<riverHalf6(y,Math.sign(x-riverCenter6(y)))+43)valid=false;
    }if(valid)break;}
    const dx=Math.abs(cs)*half+Math.abs(sn)*width/2,dy=Math.abs(sn)*half+Math.abs(cs)*width/2;
    return {id,cx,cy,angle,half,width,kind,raised:kind==='stone',x:cx-dx,y:cy-dy,w:dx*2,h:dy*2,
      a:[cx-cs*half,cy-sn*half],b:[cx+cs*half,cy+sn*half]};
  }
  function crossContains6(b,x,y,pad=0){
    const dx=x-b.cx,dy=y-b.cy,c=Math.cos(b.angle),s=Math.sin(b.angle);
    return Math.abs(dx*c+dy*s)<=b.half-pad&&Math.abs(-dx*s+dy*c)<=b.width/2-pad;
  }
  function forestContains6(f,x,y,pad=0){
    const nx=(x-f.x-f.w/2)/(f.w/2+pad),ny=(y-f.y-f.h/2)/(f.h/2+pad),a=Math.atan2(ny,nx);
    const rr=.94+.11*Math.sin(a*3+(f.seed||0))+.06*Math.sin(a*7+(f.seed||0)*3);
    return nx*nx+ny*ny<rr*rr;
  }
  function road6(points){
    // Round only corners, retain long straight bridge approaches.
    const out=[points[0]];
    for(let i=1;i<points.length-1;i++){const a=points[i-1],b=points[i],d=points[i+1],r=.19;
      const p=[b[0]+(a[0]-b[0])*r,b[1]+(a[1]-b[1])*r],q=[b[0]+(d[0]-b[0])*r,b[1]+(d[1]-b[1])*r];
      out.push(p);for(let t=1;t<=5;t++){const u=t/5,k=1-u;out.push([k*k*p[0]+2*k*u*b[0]+u*u*q[0],k*k*p[1]+2*k*u*b[1]+u*u*q[1]]);}
    }out.push(points.at(-1));return out;
  }
  function createMapProps(map,seed){
    const P=[],solid=new Map(),trees=new Map(),key=(seed>>>0)%997;const r=(x,y,i)=>gwPropHash(x,y,i+key);
    const cell=128,bucketKey=(x,y)=>Math.floor(x/cell)+','+Math.floor(y/cell),put=(idx,o)=>{const k=bucketKey(o.x,o.y),a=idx.get(k)||[];a.push(o);idx.set(k,a);},nearby=(idx,x,y,d)=>{const a=[];for(let j=Math.floor((y-d)/cell);j<=Math.floor((y+d)/cell);j++)for(let i=Math.floor((x-d)/cell);i<=Math.floor((x+d)/cell);i++)a.push(...(idx.get(i+','+j)||[]));return a;};
    const dseg=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((x-a[0])*dx+(y-a[1])*dy)/Math.max(1,dx*dx+dy*dy),0,1);return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);};
    const segs=map.roads.flatMap(line=>line.slice(1).map((b,i)=>[line[i],b])),roadIndex=new Map();for(const [a,b] of segs)for(let j=Math.floor((Math.min(a[1],b[1])-90)/cell);j<=Math.floor((Math.max(a[1],b[1])+90)/cell);j++)for(let i=Math.floor((Math.min(a[0],b[0])-90)/cell);i<=Math.floor((Math.max(a[0],b[0])+90)/cell);i++){const k=i+','+j,q=roadIndex.get(k)||[];q.push([a,b]);roadIndex.set(k,q);}const nearRoad=(x,y,d)=>(roadIndex.get(bucketKey(x,y))||[]).some(([a,b])=>dseg(x,y,a,b)<d);
    const rectNear=(o,x,y,p)=>x>=o.x-p&&x<=o.x+o.w+p&&y>=o.y-p&&y<=o.y+o.h+p;
    const baseOrObj=(x,y,p)=>Object.values(map.bases).some(b=>rectNear(b,x,y,p))||map.objectives.some(o=>Math.hypot(o.x-x,o.y-y)<o.r+p);
    const crossingNear=(x,y,p)=>[...map.bridges,...map.fords].some(b=>crossContains6(b,x,y,-p));
    const dry=(x,y,p)=>Math.abs(x-riverCenter6(y))>riverHalf6(y,Math.sign(x-riverCenter6(y)))+p;
    const add=(id,x,y,sc=2,src='props',rad=0)=>{
      const p={id,x:Math.round(x),y:Math.round(y),sc,src,rad,flip:r(x,y,94)>.5},feet=propsFootprints(p);
      for(const f of feet){if(waterBlocked(map,f.x,f.y,Math.max(f.rx,f.ry)+4)||railBlocked6(map,f.x,f.y,Math.max(f.rx,f.ry)+3)||map.walls.some(w=>rectNear(w,f.x,f.y,Math.max(f.rx,f.ry)+3)))return false;
        if(nearby(solid,f.x,f.y,110).some(q=>Math.abs(q.x-f.x)<q.rx+f.rx+5&&Math.abs(q.y-f.y)<q.ry+f.ry+5))return false;}
      P.push(p);for(const f of feet)put(solid,f);return true;
    };
    const mature=['oak_a','oak_b','oak_c','oak_d','oak_e','oak_f','pine_a','pine_b','pine_c','pine_d'];
    const tree=(x,y,id,sc)=>{
      const rad=Math.round(sc*3.4),spacing=sc*11;
      if(!dry(x,y,rad+15)||baseOrObj(x,y,42)||nearRoad(x,y,65)||crossingNear(x,y,32)||
        nearby(trees,x,y,95).some(t=>Math.hypot(t.x-x,t.y-y)<(t.sp+spacing)*.77))return false;
      if(add(id,x,y,sc,'forest',rad)){put(trees,{x,y,sp:spacing});return true;}return false;
    };
    // Seeded dart throwing in irregular forest envelopes, not rows or X/Y lattice.
    for(const [j,f] of map.forests.entries()){
      const target=Math.round(f.w*f.h/5500),pool=j%3===0?['oak_a','oak_b','oak_c','oak_d','oak_e','pine_a','oak_red']:j%3===1?['pine_a','pine_b','pine_c','pine_d','oak_f','oak_b']:mature;
      let count=0;for(let i=0;i<target*22&&count<target;i++){
        const x=f.x+r(j,i,10)*f.w,y=f.y+r(j,i,11)*f.h;if(!forestContains6(f,x,y))continue;
        const t=r(j,i,12),id=t<.11?['sapling','sapling2','sapling3'][i%3]:t>.94?'deadwood':pool[Math.floor(r(j,i,13)*pool.length)];
        const sc=t<.11?1.8+r(j,i,14)*.9:3.15+r(j,i,14)*1.55;
        if(!tree(x,y,id,sc))continue;count++;
        const ang=r(j,i,15)*6.283,dist=16+r(j,i,16)*26,xx=x+Math.cos(ang)*dist,yy=y+Math.sin(ang)*dist;
        if(!nearRoad(xx,yy,44)&&dry(xx,yy,18))add(['bush_a','bush_b','bush_c','flowers','mushrooms','stump','tw_log','tw_mush','tw_nest'][i%9],xx,yy,1.65+r(j,i,17)*1.3,i%9>=6?'tower':'forest',i%9===5||i%9===6?5:0);
      }
    }
    // Meadow and forest edge: natural clusters plus genuine open clearings.
    const groveCenters=[[480,440],[490,2620],[850,2750],[1840,2650],[1560,410],[1800,1160],[2930,420],[2840,2870],[3920,570],[4070,2820],[3870,1860],[730,1920],[3340,1700],[2110,2300]];
    for(const [j,[gx,gy]] of groveCenters.entries())for(let i=0;i<38;i++){
      const a=r(j,i,30)*6.283,d=36+Math.sqrt(r(j,i,31))*210,x=gx+Math.cos(a)*d,y=gy+Math.sin(a)*d*.78;
      if(x<100||x>map.W-100||y<100||y>map.H-100)continue;
      tree(x,y,mature[Math.floor(r(j,i,32)*mature.length)],2.65+r(j,i,33)*1.55);
    }
    for(let i=0;i<1800;i++){
      const x=90+r(i,35,0)*(map.W-180),y=90+r(i,35,1)*(map.H-180);
      if(baseOrObj(x,y,40)||crossingNear(x,y,20)||!dry(x,y,13)||nearRoad(x,y,46))continue;
      const t=r(i,35,2);if(t<.09){tree(x,y,mature[i%mature.length],2.7+r(i,35,3)*1.5);continue;}
      if(t<.24)add(['stone_a','stone_b','stone_c'][i%3],x,y,1.8+r(i,35,4)*1.7,'forest',5);
      else if(t<.66)add(['bush_a','bush_b','bush_c','flowers','grass','mushrooms','tw_leaf','tw_mush'][i%8],x,y,1.15+r(i,35,5)*1.8,i%8>=6?'tower':'forest',0);
    }
    for(const [side,b] of Object.entries(map.bases)){
      const f=side==='west'?1:-1;
      // All large props at the flanks of the spawn rectangle, not on the formation.
      const flip=side==='west'?1:-1;
      add('tower_r',b.cx+f*142,b.cy-390,2.9,'props',20);add('tw_flag',b.cx+f*166,b.cy+388,2.5,'props',6);
      add('tw_tent',b.cx-f*132,b.cy-315,2.65,'props',23);add('crate1',b.cx-f*60,b.cy-268,2.0,'props',11);
      add('tw_tent',b.cx-f*145,b.cy+262,2.45,'props',23);add('tw_wagon',b.cx-f*105,b.cy+385,2.4,'props',24);
      add('campfire',b.cx-f*165,b.cy+80,2.25,'props',15);add('rack',b.cx-f*160,b.cy+148,1.9,'props',13);
      add('banner',b.cx+f*177,b.cy-110,2.7,'props',6);add('lamp',b.cx+f*155,b.cy+160,2.4,'props',8);
      add('barrel',b.cx-f*75,b.cy+410,2.3,'forest',7);add('crate2',b.cx-f*42,b.cy+358,2.0,'props',10);
      add('tw_palisade',b.cx-f*110,b.y+42,2.3,'props',18);
      add('brazier',b.cx+f*190,b.cy-290,2.25,'props',9);add('tw_sack',b.cx-f*65,b.cy-312,2.4,'tower',7);add('tw_box',b.cx-f*42,b.cy-296,2.0,'tower',8);add('tw_ingot',b.cx-f*124,b.cy+175,1.7,'tower',0);
    }
    // Each capture site has a clear navigable central lane/cap zone.
    for(const o of map.objectives){
      const x=o.x,y=o.y;
      if(o.type==='citadel'){add('ruined_arch',x-62,y-92,3.2,'forest',18);add('statue',x+100,y-54,2.8,'props',15);add('brazier',x-100,y+68,2.3,'props',9);add('brazier',x+87,y+93,2.15,'props',9);add('fallen_column',x+61,y-114,2.5,'forest',10);add('tw_urn',x+112,y-12,2.2,'tower',7);add('tw_skull',x-64,y-60,1.5,'tower',0);add('tw_candle',x+82,y-102,1.9,'tower',4);}
      else if(o.type==='watchtower'){add('watchtower',x-25,y-67,3.1,'forest',22);add('tw_flag',x-77,y+18,2.25,'props',6);add('lamp',x+65,y+35,2.2,'props',7);}
      else{add('tw_tent',x-22,y-74,2.7,'props',24);add('cart',x-64,y+15,2.4,'props',18);add('crate1',x+63,y-9,2.1,'props',10);add('barrel',x+79,y+23,2.0,'forest',7);}
    }
    for(const [j,h] of map.highGrounds.entries())for(let i=0;i<64;i++){const x=h.x+18+r(j,i,51)*(h.w-36),y=h.y+14+r(j,i,52)*(h.h-28);if(!nearRoad(x,y,65)&&!baseOrObj(x,y,20)&&dry(x,y,24))add(i%8?'stone_'+['a','b','c'][i%3]:'deadwood',x,y,1.8+r(j,i,53)*1.6,'forest',i%8?7:10);}
    // Wet riverbank: clustered willow and reeds, occasional mossy boulder. Keep crossings and road approaches clear.
    for(let i=0;i<260;i++){const y=100+r(i,61,1)*(map.H-200),d=i%2?1:-1,x=riverCenter6(y)+d*(riverHalf6(y,d)+16+r(i,61,2)*72);if(crossingNear(x,y,55)||nearRoad(x,y,65)||baseOrObj(x,y,25))continue;
      if(i%7===0)tree(x+d*32,y,i%2?'willow':'willow2',3.5+r(i,61,4)*1.1);
      else add(i%4===0?'stone_b':i%5===0?'bush_b':'reeds',x,y,1.5+r(i,61,3)*1.9,'forest',i%4===0?6:0);}
    // Organic map-edge woodline instead of one row at each boundary.
    for(let i=0;i<540;i++){const side=i%4,q=r(i,71,1),d=95+r(i,71,2)*180,x=side===0?d:side===1?map.W-d:100+q*(map.W-200),y=side===2?d:side===3?map.H-d:100+q*(map.H-200);
      tree(x,y,mature[i%mature.length],2.9+r(i,71,3)*1.4);}
    return P.sort((a,b)=>a.y-b.y||a.x-b.x);
  }
  function propsFootprints(p){
    if(!p.rad)return[];
    const dims={ruined_arch:[10,5],watchtower:[9,8],fallen_column:[5,5],barrel:[4,4],tw_tent:[16,7],tw_wagon:[13,6],cart:[11,6],tower_r:[8,6],statue:[7,5],rack:[7,4],tw_palisade:[23,4],campfire:[7,5],brazier:[4,4],crate1:[5,5],crate2:[4,4],dead_tr1:[4,5],dead_tr2:[4,4],lamp:[3,4],banner:[3,3],tw_flag:[3,3]};
    // Gate posts only: its visible opening stays walkable.
    if(p.id==='gate'||p.id==='ruined_arch')return [-10,10].map(x=>({x:p.x+x*p.sc,y:p.y-3*p.sc,rx:3.8*p.sc,ry:4.5*p.sc,rect:true}));
    const dim=dims[p.id];if(dim)return [{x:p.x,y:p.y-2*p.sc,rx:dim[0]*p.sc,ry:dim[1]*p.sc,rect:true}];
    return [{x:p.x,y:p.y,rx:p.rad,ry:p.rad,rect:false}];
  }
  function waterBlocked(map,x,y,pad){
    if(Math.abs(x-riverCenter6(y))>riverHalf6(y,Math.sign(x-riverCenter6(y)))+pad)return false;
    return ![...(map.bridges||[]),...(map.fords||[])].some(b=>crossContains6(b,x,y,pad));
  }
  function railBlocked6(map,x,y,pad=14){
    for(const b of [...(map.bridges||[]),...(map.fords||[]).filter(f=>f.raised)]){
      if(x<b.x-pad-7||x>b.x+b.w+pad+7||y<b.y-pad-7||y>b.y+b.h+pad+7)continue;
      const dx=x-b.cx,dy=y-b.cy,c=Math.cos(b.angle),s=Math.sin(b.angle);
      if(Math.abs(dx*c+dy*s)<b.half-8&&Math.abs(Math.abs(-dx*s+dy*c)-b.width/2)<pad+4)return true;
    }return false;
  }
  function buildPropIndex(props){
    const idx=new Map(),cell=128;
    for(const p of props)for(const f of propsFootprints(p)){
      for(let y=Math.floor((f.y-f.ry-18)/cell);y<=Math.floor((f.y+f.ry+18)/cell);y++)for(let x=Math.floor((f.x-f.rx-18)/cell);x<=Math.floor((f.x+f.rx+18)/cell);x++){const k=x+','+y,a=idx.get(k)||[];a.push(f);idx.set(k,a);}
    }return idx;
  }
  function walkClear(map,x0,y0,x1,y1,pad=14){
    if(pointBlocked(map,x0,y0,pad)||pointBlocked(map,x1,y1,pad))return false;
    for(const w of map.walls)if(segIntersectsRect(x0,y0,x1,y1,{x:w.x-pad,y:w.y-pad,w:w.w+pad*2,h:w.h+pad*2}))return false;
    const d=Math.hypot(x1-x0,y1-y0),n=Math.max(1,Math.ceil(d/16));for(let i=1;i<n;i++){const x=x0+(x1-x0)*i/n,y=y0+(y1-y0)*i/n;if(propBlocked(map,x,y,pad+2)||waterBlocked(map,x,y,pad)||railBlocked6(map,x,y,pad))return false;}return true;
  }
  function propBlocked(map,x,y,pad){const a=map.propIndex?.get(Math.floor(x/128)+','+Math.floor(y/128));if(!a)return false;for(const q of a){const dx=Math.abs(q.x-x),dy=Math.abs(q.y-y),rx=q.rx+pad,ry=q.ry+pad;if(q.rect?dx<rx&&dy<ry:(dx/rx)**2+(dy/ry)**2<1)return true;}return false;}
  function freePoint(map,x,y,b=null){
    const fit=(x,y)=>!pointBlocked(map,x,y,14)&&(!b||x>=b.x+28&&x<=b.x+b.w-28&&y>=b.y+28&&y<=b.y+b.h-28);
    if(fit(x,y))return {x,y};
    for(let r=14;r<=180;r+=14)for(let i=0;i<16;i++){const a=i*Math.PI/8,nx=x+Math.cos(a)*r,ny=y+Math.sin(a)*r;if(fit(nx,ny))return {x:nx,y:ny};}
    return null;
  }

  function createGrandBattlefieldMap(seed) {
    const rng = mulberry32((seed >>> 0) ^ 0x9e3779b9);
    const specials = ['fog', 'rain', 'storm', 'snow', 'blood'];
    for (let i = specials.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [specials[i], specials[j]] = [specials[j], specials[i]];
    }

    const weatherZones = [
      { id: 'wz_center',  name: 'ที่ราบกลางสมรภูมิ',     wx: 'clear',     x: 1680, y: 1020, w: 1440, h: 1160, blend: 160 },
      { id: 'wz_nwoods',  name: 'ป่าซุ่มทิศเหนือ',       wx: specials[0], x: 960,  y: 120,  w: 1480, h: 960,  blend: 160 },
      { id: 'wz_swoods',  name: 'ป่าหมอกทิศใต้',         wx: specials[1], x: 2360, y: 2120, w: 1480, h: 960,  blend: 160 },
      { id: 'wz_river',   name: 'ลุ่มแม่น้ำสายหลัก',      wx: specials[2], x: 2080, y: 120,  w: 640,  h: 2960, blend: 140 },
      { id: 'wz_nwridge', name: 'เนินผาตะวันตกเฉียงเหนือ', wx: specials[3], x: 240,  y: 140,  w: 1080, h: 1020, blend: 160 },
      { id: 'wz_seridge', name: 'เนินผาตะวันออกเฉียงใต้',  wx: specials[4], x: 3480, y: 2040, w: 1080, h: 1020, blend: 160 }
    ].map(makeWeatherShape6);

    const bases = {
      west: { x: 120, y: 1080, w: 460, h: 1040, cx: 350, cy: 1600 },
      east: { x: 4220, y: 1080, w: 460, h: 1040, cx: 4450, cy: 1600 }
    };
    const forests = [
      {id:'for_n',name:'ป่าโอ๊กเหนือ',x:860,y:190,w:1160,h:900,seed:.3},
      {id:'for_s',name:'ป่าสนใต้',x:2720,y:2150,w:1180,h:920,seed:2.1},
      {id:'for_w',name:'ดงไม้ตะวันตก',x:690,y:2180,w:1120,h:700,seed:4.5},
      {id:'for_e',name:'พงไพรตะวันออก',x:2940,y:260,w:1190,h:840,seed:5.8},
      {id:'for_nw',name:'ป่าริมหน้าผา',x:170,y:150,w:680,h:700,seed:3.2},
      {id:'for_se',name:'ป่าหุบเขา',x:3910,y:2440,w:760,h:670,seed:6.1},
      {id:'for_midw',name:'แนวป่าริมน้ำตะวันตก',x:1650,y:1860,w:640,h:620,seed:2.6},
      {id:'for_mide',name:'แนวป่าริมน้ำตะวันออก',x:2670,y:1180,w:510,h:730,seed:3.7}
    ];
    const highGrounds = [
      { id: 'hg_nw', x: 600,  y: 440,  w: 560, h: 400 },
      { id: 'hg_se', x: 3640, y: 2360, w: 560, h: 400 },
      { id: 'hg_ne', x: 3200, y: 1120, w: 400, h: 280 },
      { id: 'hg_sw', x: 1200, y: 1800, w: 400, h: 280 }
    ];
    const bridges=[crossing6('br_north',1055,118,'wood',.26),crossing6('br_south',2145,122,'wood',-.29)];
    const fords=[crossing6('fd_mid',1600,340,'stone',-.075),crossing6('fd_top',420,108,'ford',.23),crossing6('fd_bot',2780,112,'ford',-.21)];
    // Old ruined walls on the dry banks; offset to the actual terrain rather than hanging above the river.
    const walls=[];
    for(const [y,side] of [[1360,-1],[1420,1],[1780,-1],[1840,1]]){const edge=riverCenter6(y)+side*(riverHalf6(y,side)+50);walls.push({x:side<0?edge-118:edge,y,w:118,h:32});}
    walls.push({x:1630,y:1480,w:44,h:126},{x:3100,y:1500,w:40,h:142},{x:1420,y:945,w:104,h:34},{x:3200,y:2200,w:142,h:34});
    const objectives = [
      { id: 'obj_center', name: 'ป้อมโบราณกลางสนาม', type: 'citadel',    x: 2400, y: 1600, r: 155, owner: null, cap: 0, ptsPerSec: 4 },
      { id: 'obj_nwatch', name: 'หอสังเกตการณ์เหนือ', type: 'watchtower', x: 2000, y: 720,  r: 120, owner: null, cap: 0, ptsPerSec: 2, visionR: 720 },
      { id: 'obj_swatch', name: 'หอสังเกตการณ์ใต้',   type: 'watchtower', x: 2800, y: 2480, r: 120, owner: null, cap: 0, ptsPerSec: 2, visionR: 720 },
      { id: 'obj_wsup',   name: 'จุดเสบียงตะวันตก',   type: 'supply',     x: 1380, y: 1940, r: 115, owner: null, cap: 0, ptsPerSec: 2 },
      { id: 'obj_esup',   name: 'จุดเสบียงตะวันออก',  type: 'supply',     x: 3420, y: 1260, r: 115, owner: null, cap: 0, ptsPerSec: 2 }
    ];

    const [n,south]=bridges,[mid,top,bot]=fords;
    const approach=b=>{const u=Math.cos(b.angle),v=Math.sin(b.angle);return [[b.a[0]-u*150,b.a[1]-v*150],b.a,b.b,[b.b[0]+u*150,b.b[1]+v*150]];};
    const roads=[
      road6([[350,1600],[740,1510],[1080,1430],[1380,1940],[1780,1670],...approach(mid),[3010,1510],[3420,1260],[3860,1720],[4450,1600]]),
      road6([[350,1600],[660,1140],[990,1050],[1420,1140],[2000,720],...approach(n),[2920,1040],[3420,1260],[4450,1600]]),
      road6([[350,1600],[690,2120],[1380,1940],[1770,2100],...approach(south),[2800,2480],[3460,2350],[3910,2050],[4450,1600]]),
      road6([[2000,720],[1940,470],...approach(top),[2850,510],[2920,1040]]),
      road6([[1770,2100],[1890,2680],...approach(bot),[2800,2480]])
    ];
    const map={W:MAP_W,H:MAP_H,navCell:NAV_CELL,cols:NAV_COLS,rows:NAV_ROWS,bases,forests,highGrounds,bridges,fords,walls,objectives,weatherZones,roads};
    map.props=createMapProps(map,seed);map.propIndex=buildPropIndex(map.props);
    const nav = new Uint8Array(NAV_COLS * NAV_ROWS);map.nav=nav;
    for (let j = 0; j < NAV_ROWS; j++) {
      for (let i = 0; i < NAV_COLS; i++) {
        const cx = (i + 0.5) * NAV_CELL, cy = (j + 0.5) * NAV_CELL;
        let t = 0;
        if(Math.abs(cx-riverCenter6(cy))<riverHalf6(cy,Math.sign(cx-riverCenter6(cy))))t=4;
        const ford=fords.find(f=>crossContains6(f,cx,cy));if(ford)t=ford.raised?2:4;
        if(bridges.some(b=>crossContains6(b,cx,cy)))t=2;
        if(t===0&&forests.some(f=>forestContains6(f,cx,cy)))t=3;
        if (t === 0 && highGrounds.some(h => cx >= h.x && cx <= h.x + h.w && cy >= h.y && cy <= h.y + h.h)) t = 5;
        if (pointBlocked(map,cx,cy,14)) t=1;
        if (i === 0 || j === 0 || i === NAV_COLS - 1 || j === NAV_ROWS - 1) t = 1;
        nav[j * NAV_COLS + i] = t;
      }
    }

    map.navMask=new Uint8Array(nav.length);
    for(let j=1;j<NAV_ROWS-1;j++)for(let i=1;i<NAV_COLS-1;i++){
      const a=j*NAV_COLS+i;if(nav[a]===1)continue;
      for(let k=0;k<navDirections.length;k++){const [dx,dy]=navDirections[k],ni=i+dx,nj=j+dy,b=nj*NAV_COLS+ni;if(b<=a||nav[b]===1)continue;
        if(walkClear(map,(i+.5)*NAV_CELL,(j+.5)*NAV_CELL,(ni+.5)*NAV_CELL,(nj+.5)*NAV_CELL)){map.navMask[a]|=1<<k;map.navMask[b]|=1<<(7-k);}
      }
    }return map;
  }

  function makeWeatherShape6(z,i){
    if(i===0)return z;
    const points=[];
    if(z.id==='wz_river'){
      // Rounded river-valley weather belt follows meanders rather than a rectangle.
      const lo=z.y,hi=z.y+z.h,n=64;
      for(const side of [-1,1])for(let j=0;j<=n;j++){const t=side<0?j/n:1-j/n,y=lo+(hi-lo)*t;
        const width=(230+43*Math.sin(t*14+.9)+24*Math.sin(t*29+1.2))*Math.sqrt(Math.max(.015,Math.min(1,t*13,(1-t)*13)));
        points.push([Math.round(riverCenter6(y)+side*width),Math.round(y)]);}
    }else{
      const cx=z.x+z.w/2,cy=z.y+z.h/2,rx=z.w*.49,ry=z.h*.49;
      for(let j=0;j<48;j++){const a=j/48*Math.PI*2,r=.96+.13*Math.sin(a*3+i*.83)+.06*Math.sin(a*7-i*.88);
        points.push([Math.round(cx+Math.cos(a)*rx*r),Math.round(cy+Math.sin(a)*ry*r)]);}
    }
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);
    return {...z,x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y,poly:points};
  }
  function zoneContains6(z,x,y){
    if(x<z.x||x>z.x+z.w||y<z.y||y>z.y+z.h)return false;
    if(!z.poly?.length)return true;let inside=false;
    for(let i=0,j=z.poly.length-1;i<z.poly.length;j=i++){const a=z.poly[i],b=z.poly[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;}
    return inside;
  }
  function weatherAtPoint(zones,x,y){for(let i=zones.length-1;i>=1;i--)if(zoneContains6(zones[i],x,y))return zones[i];return zones[0];}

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
    else if(Math.abs(x-riverCenter6(y))<riverHalf6(y)+130){id='riverbank';name='ตลิ่งริมแม่น้ำ';terrain='น้ำลึกผ่านไม่ได้ · ใช้สะพานหรือช่องน้ำตื้น';}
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
  function terrainAt(map, x, y) {
    const i = clamp(Math.floor(x / map.navCell), 0, map.cols - 1);
    const j = clamp(Math.floor(y / map.navCell), 0, map.rows - 1);
    return map.nav[j * map.cols + i];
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
    for (let i = 0; i < map.walls.length; i++) {
      if (segIntersectsRect(x0, y0, x1, y1, map.walls[i])) return false;
    }
    return true;
  }

  function pointBlocked(map, x, y, pad) {
    const p = pad || 14;
    if (x < 80 || y < 80 || x > map.W - 80 || y > map.H - 80) return true;
    for (let i = 0; i < map.walls.length; i++) {
      const w = map.walls[i];
      if (x >= w.x - p && x <= w.x + w.w + p && y >= w.y - p && y <= w.y + w.h + p) return true;
    }
    return propBlocked(map,x,y,p)||waterBlocked(map,x,y,p)||railBlocked6(map,x,y,p);
  }

  const TERRAIN_COST = [1.0, 999, 0.85, 1.12, 1.75, 1.05];
  function findPath(map, sx, sy, tx, ty, opts) {
    opts = opts || {};
    const C = map.cols, R = map.rows, N = C * R;
    const startPoint=freePoint(map,sx,sy),end=freePoint(map,tx,ty);
    if(!startPoint||!end)return [];
    tx=end.x;ty=end.y;
    const resolve=(x,y,from)=>{const i=clamp(Math.floor(x/map.navCell),1,C-2),j=clamp(Math.floor(y/map.navCell),1,R-2);let best=null,bestD=Infinity;
      for(let dj=-3;dj<=3;dj++)for(let di=-3;di<=3;di++){const ni=i+di,nj=j+dj;if(ni<1||nj<1||ni>=C-1||nj>=R-1||map.nav[nj*C+ni]===1)continue;const xx=(ni+.5)*map.navCell,yy=(nj+.5)*map.navCell,d=Math.hypot(xx-x,yy-y);if(d<bestD&&(!from||walkClear(map,x,y,xx,yy))){bestD=d;best=[ni,nj];}}
      return best;};
    if(walkClear(map,sx,sy,tx,ty)&&!opts.avoidMud&&!opts.preferForest&&!opts.avoidWx?.size)return [{x:tx,y:ty}];
    const si0=resolve(startPoint.x,startPoint.y,true),ti0=resolve(tx,ty,true);if(!si0||!ti0)return [];
    const [si,sj]=si0,[ti,tj]=ti0;
    const gScore = new Float32Array(N).fill(1e9);
    const parent = new Int32Array(N).fill(-1);
    const closed = new Uint8Array(N);
    const start = sj * C + si, goal = tj * C + ti;
    gScore[start] = 0;
    const heap = [[Math.hypot(ti - si, tj - sj), start]];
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

    let it = 0, bestNode = start, bestH = Math.hypot(ti - si, tj - sj);
    while (heap.length && it++ < 4200) {
      const [, cur] = pop();
      if (cur === goal) { bestNode = goal; break; }
      if (closed[cur]) continue;
      closed[cur] = 1;
      const ci = cur % C, cj = (cur / C) | 0;
      const hCur = Math.hypot(ti - ci, tj - cj);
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
          if (opts.avoidWx && opts.avoidWx.size) {
            const wz = weatherAtPoint(map.weatherZones, (ni + 0.5) * map.navCell, (nj + 0.5) * map.navCell);
            if (wz && opts.avoidWx.has(wz.wx)) stepCost *= 1.9;
          }
          const ng = gScore[cur] + stepCost;
          if (ng < gScore[nIdx]) {
            gScore[nIdx] = ng;
            parent[nIdx] = cur;
            push(ng + Math.hypot(ti - ni, tj - nj), nIdx);
          }
      }
    }

    const pts = [];
    for (let n = bestNode; n !== -1 && n !== start; n = parent[n]) {
      pts.push({ x: (n % C + 0.5) * map.navCell, y: (((n / C) | 0) + 0.5) * map.navCell });
    }
    pts.reverse();
    const first={x:(si+.5)*map.navCell,y:(sj+.5)*map.navCell};
    if(Math.hypot(first.x-sx,first.y-sy)>3)pts.unshift(first);
    if(bestNode===goal&&walkClear(map,pts.at(-1)?.x??sx,pts.at(-1)?.y??sy,tx,ty))pts.push({x:tx,y:ty});
    // shortcut only if the entire path has body-radius clearance. Never walk directly
    // into an unreachable target when A* hits its search budget.
    const smooth=[];let x=sx,y=sy,k=0;
    while(k<pts.length){let far=-1;
      for(let q=Math.min(pts.length-1,k+24);q>=k;q--)if(walkClear(map,x,y,pts[q].x,pts[q].y)){far=q;break;}
      if(far<k)break;smooth.push(pts[far]);x=pts[far].x;y=pts[far].y;k=far+1;
    }return smooth;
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
      this.units = [];
      this.projectiles = [];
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
      const sectorY = { north: 1220, center: 1600, south: 1980 };
      roster.slice(0, 20).forEach((entry, idx) => {
        const snap = entry.snapshot_json || entry.snapshot || entry;
        const st = snap.st || { pa: 100, ma: 0, pd: 60, md: 60, hp: 900, tp: 500 };
        const mods = snap.mods || { crit: 5, cdmg: 50, dodge: 0, parry: 0, aspd: 0, hrec: 0, cdr: 0, ppen: 0, mpen: 0, regen: 0 };
        const elRes = snap.elRes || { poi: 0, fire: 0, cold: 0, bld: 0, stun: 0, fear: 0 };
        const fx = snap.fx || {};
        const role = entry.squad_role || entry.role || (RANGED_WP.has(snap.wp) ? (snap.wp === 'scepter' ? 'support' : 'flank') : 'vanguard');
        const sector = entry.deploy_sector || entry.sector || (idx % 3 === 0 ? 'north' : idx % 3 === 1 ? 'center' : 'south');
        const col = idx % 4, row = Math.floor(idx / 4);
        let sx=clamp(base.cx+dir*((col-1.5)*64),base.x+28,base.x+base.w-28),sy=clamp((sectorY[sector]||1600)+(row-2)*110+(col%2)*32,base.y+32,base.y+base.h-32);
        const fp=freePoint(this.map,sx,sy,base)||{x:base.cx,y:base.cy};sx=fp.x;sy=fp.y;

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
        const initShield = fx.shd && fx.shd.v ? Math.round(maxHp * (fx.shd.v / 100)) : 0;

        const rng = wp === 'bow' ? 250 : wp === 'gun' ? (snap.gunSub === 3 ? 290 : 230) : (wp === 'staff' || wp === 'tome' || wp === 'scepter') ? 215 : (wp === 'spear' || wp === 'whip' || wp === 'scythe') ? 56 : 42;
        const aspd = snap.aspd || (wp === 'gun' ? GUNS[clamp(snap.gunSub | 0, 0, 3)] : (ASPD[wp] || 0.8));

        const sks = (Array.isArray(snap.sks) && snap.sks.length ? snap.sks : [{
          ck: null, n: isHealer ? 'แสงฟื้นฟู' : isRanged ? 'ลูกไฟระเบิด' : 'ฟันหนัก',
          t: isHealer ? 'heal' : isRanged ? 'aoe' : 'single', g: Math.min(8, snap.r | 0), lv: 1, h: 1, cd: 6, d: 150
        }]).map(s => ({ ...s, cl: this.rng() * 2.5 }));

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
          wp, wt97: snap.wt97 || wp, wv: snap.wv | 0, wgl: snap.wgl ?? -1, wtw: snap.wtw || null,
          weaponVisual:snap.weaponVisual||null,arm: snap.arm || null, hlm: snap.hlm || null, ak: AK_MAP[wp] || 'sw',
          cs: snap.cs || 'rush', race: snap.race || 'human', elm: snap.elm || 'fire',
          look: snap.look || null, aura: snap.aura || null, pet: snap.pet || null,
          intraRels: snap.intraRels || {},
          role, sector,
          x: sx, y: sy, homeX: sx, homeY: sy, dir, mv: 0,
          hp: maxHp, mx: maxHp, shield: initShield,
          atk: baseAtk, pa: st.pa || 0, ma: st.ma || 0, shM: (st.pa + st.ma) > 0 ? (st.ma || 0) / (st.pa + st.ma) : 0,
          pdU, mdU, mods, elRes, fx,
          st: 100, mp:(st.mag||isHealer||wp==='staff'||wp==='tome')?100:0, mag: !!(st.mag || isHealer || wp === 'staff' || wp === 'tome'),
          aspd, rng, isRanged, isHealer, isGuard, isScout,
          cd: this.rng() * 0.6, at: 0, ad: 0.45, hit: 0,
          auraCd: 8 + this.rng() * 4, sks,
          bld: 0, slw: 0, para: 0, poi: 0, burn: 0, wk: 0, mk: 0, fear: 0, bf: 0, gd: 0, asb: 0,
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
      return structuredClone({version:2,tick:this.tick,time:this.time,phase:this.phase,dialogueSide:this.dialogueSide,rngState:this.rng.state(),prepLeft:this.prepLeft,battleLeft:this.battleLeft,score:this.score,objectives:this.map.objectives.map(o=>({id:o.id,owner:o.owner,cap:o.cap})),units:this.units,projectiles:this.projectiles,events:this.events});
    }
    restoreCheckpoint(cp) {
      if(!cp||cp.version!==2||!Array.isArray(cp.units)||cp.units.length!==this.units.length||!Number.isInteger(cp.rngState)||!['prep','live','finished'].includes(cp.phase))return false;
      const keys=new Set(this.units.map(u=>u.id));if(cp.units.some(u=>!u||!keys.delete(u.id))||keys.size)return false;
      this.tick=cp.tick;this.time=cp.time;this.phase=cp.phase;this.dialogueSide=cp.dialogueSide||{west:0,east:0};this.prepLeft=cp.prepLeft;this.battleLeft=cp.battleLeft;this.score=structuredClone(cp.score);this.rng.restore(cp.rngState);
      for(const co of cp.objectives||[]){const o=this.map.objectives.find(x=>x.id===co.id);if(o){o.owner=co.owner;o.cap=co.cap;}}
      this.units=structuredClone(cp.units);for(const u of this.units){u.stats.deaths??=u.dead?1:0;u.life??=0;u.damageBy??={};u.supportBy??={};u.initialShield??=0;u.protectedUntil??=0;u.respawnAt??=u.dead?this.time+this.rules.respawnSec:0;}this.projectiles=structuredClone(cp.projectiles||[]);this.events=structuredClone(cp.events||[]);this.lastDeltaSnap={west:new Map(),east:new Map()};this.deltaSeq={west:0,east:0};this._rebuildGridAndFoW();return true;
    }

    issueCommand(uid, side, cmdId, target) {
      if (!VALID_COMMANDS.has(cmdId)) return { ok: false, error: 'invalid_command' };
      const u = this.units.find(x => x.uid === uid && x.side === side && !x.dead && !x.retreated);
      if (!u) return { ok: false, error: 'hero_unavailable' };
      if (this.phase === 'finished') return { ok: false, error: 'match_finished' };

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
          const r = (u.isScout ? 470 : 350) * w.visionMul * (u.onHighGround ? 1.28 : 1.0) * cmdVis;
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
      const dest=freePoint(this.map,clamp(tx,100,this.map.W-100),clamp(ty,100,this.map.H-100));
      if(!dest){u.mv=0;return false;}u.tx=dest.x;u.ty=dest.y;
      const moved=Math.hypot(u.tx-(u._ptx??u.tx),u.ty-(u._pty??u.ty))>100;
      if (allowPath && ((!u.path&&this.time>=(u.repathAt||0)) || this.time>=u.pathUntil || moved)) {
        u.path = findPath(this.map, u.x, u.y, u.tx, u.ty, pathOpts);
        u.pi = 0;
        u._ptx = u.tx; u._pty = u.ty;
        u.pathUntil=this.time+(u.path.length?4.0:0.65);u.repathAt=this.time+0.25;
        return true;
      }
      return false;
    }

    _thinkUnit(u, allowPath) {
      if (u.cmd && this.tick > u.cmd.untilTick) { u.cmd = null; u.cmdState = 'idle'; }
      const base = this.map.bases[u.side];
      const oppBase = this.map.bases[u.side === 'west' ? 'east' : 'west'];
      if(u.cmd?.id==='recover_base'){
        u.intent=u.recovering?'recovering':'recover_base';u.targetId=null;
        return this._setDest(u,base.cx,base.cy,allowPath,{avoidMud:true});}
      const visEnemies = this.units.filter(e => e.side !== u.side && !e.dead && !e.retreated && this.fow[u.side].has(e.id));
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

      if (u.rout) {
        u.intent = 'rout'; u.targetId = null;
        return this._setDest(u, base.cx, base.cy, allowPath, { avoidMud: true });
      }

      // ALL 24 MASTER COMMANDS — Distinct Real Behavioral Handlers
      const c = u.cmd;
      if (c) {
        const cid = c.id;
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
          u.intent = 'lure';
          const e = pickEnemy();
          if (e) {
            u.targetId = e.id;
            const d = Math.hypot(e.x - u.x, e.y - u.y);
            if (d < Math.max(180, u.rng * 0.85)) {
              const fav = this._bestWeatherZoneFor(u);
              return this._setDest(u, fav.x + fav.w * 0.5, fav.y + fav.h * 0.5, allowPath);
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
          const vip = (c.target && c.target.allyId && allies.find(a => a.id === c.target.allyId))
            || allies.find(a => a.isHealer || a.isRanged) || allies[0];
          if (vip) {
            const threat = pickEnemy(e => Math.hypot(e.x - vip.x, e.y - vip.y) < 220 ? 500 : -1000);
            u.targetId = threat && Math.hypot(threat.x - vip.x, threat.y - vip.y) < 220 ? threat.id : null;
            return this._setDest(u, vip.x + (u.side === 'west' ? 42 : -42), vip.y, allowPath);
          }
        }
        if (cid === 'rescue_ally') {
          u.intent = 'rescue_ally';
          const hurt = allies.slice().sort((a, b) => (a.hp / a.mx) - (b.hp / b.mx))[0];
          if (hurt) {
            const threat = pickEnemy(e => Math.hypot(e.x - hurt.x, e.y - hurt.y) < 200 ? 600 : -800);
            u.targetId = threat && Math.hypot(threat.x - hurt.x, threat.y - hurt.y) < 200 ? threat.id : null;
            if (Math.hypot(hurt.x - u.x, hurt.y - u.y) < 120) u.stats.rescues += 0.1;
            return this._setDest(u, hurt.x, hurt.y, allowPath);
          }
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
        const f = this.map.forests[u.sector === 'north' ? 0 : 1];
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
    _respawnUnit(u) {
      const b=this.map.bases[u.side];
      u.dead=false;u.koAt=0;u.koSeen={};u.respawnAt=0;u.recovering=false;u.speech='';u.speechUntil=0;u.life=(u.life||0)+1;
      u.x=u.tx=clamp(u.homeX,b.x+28,b.x+b.w-28);u.y=u.ty=clamp(u.homeY,b.y+28,b.y+b.h-28);
      u.hp=u.mx;u.shield=u.initialShield||0;u.st=100;u.mp=u.mag?100:0;u.morale=85;
      u.damageBy={};u.supportBy={};u.protectedUntil=this.time+this.rules.spawnProtectionSec;
      for(const k of ['bld','slw','para','poi','burn','wk','mk','fear','bf','gd','asb','hit','at','mv','pi','pathUntil'])u[k]=0;
      u.cmd=null;u.cmdState='idle';u.cmdReason='';u.targetId=null;u.path=null;u.rout=false;u.stealthed=false;u.ambushReady=false;u.intent='advance';u.lastActTime=this.time;u.cd=1;
      for(const k of u.sks)k.cl=Math.max(k.cl||0,2);
      this.events.push({tick:this.tick,t:rd(this.time),type:'respawn',hero:u.n,side:u.side});
      if(this.events.length>160)this.events.shift();
    }
    _applyDamage(att, tg, rawV, isMagic, isSkill, isCrit, skName, noDbl) {
      if (!att || !tg || tg.dead || tg.retreated || tg.protectedUntil>this.time) return 0;
      const fx = att.fx || {};
      if (fx.rage && fx.rage.v && att.hp < att.mx * 0.3) rawV *= 1 + (fx.rage.v / 100);
      if (fx.exec && fx.exec.v && tg.hp < tg.mx * 0.3) rawV *= 1 + (fx.exec.v / 100);
      if (tg.mk > this.time) rawV *= 1.2;

      // Dodge check (Tower RES + SRFX dodge)
      const dodgeP = clamp((tg.mods.dodge || 0) / 100, 0, 0.40);
      if (dodgeP > 0 && this.rng() < dodgeP) {
        this.vfxQueue.push({ k: 'fct', x: tg.x, y: tg.y - 28, txt: 'หลบ!', col: '#bfe4ff', kind: 'miss' });
        return 0;
      }
      // Parry + Counter check (Tower DGPRY)
      const parryP = clamp((tg.mods.parry || 0) / 100, 0, 0.45);
      if (!isMagic && parryP > 0 && this.rng() < parryP) {
        rawV *= 0.45;
        this.vfxQueue.push({ k: 'fct', x: tg.x, y: tg.y - 28, txt: 'ปัดป้อง!', col: '#ffe29c', kind: 'shield' });
        if (att && !att.dead && Math.hypot(att.x - tg.x, att.y - tg.y) <= 68) {
          const counterD = Math.max(6, Math.round(tg.atk * 0.55));
          att.hp = Math.max(1, att.hp - counterD);
          tg.stats.dmg += counterD;
        }
      }

      // Defense mitigation (exact Tower dsInc + ppen/mpen)
      const pen = isMagic ? (att.mods.mpen || 0) : (att.mods.ppen || 0);
      const rawDef = (isMagic ? tg.mdU : tg.pdU) * (1 - pen) * (tg.gd > 0 ? 1.35 : 1) * (tg.wk > 0 ? 0.8 : 1);
      const mit = Math.max(0.2, Math.min(2.0, 2 / (1 + Math.max(0, rawDef) / Math.max(1e-6, rawV))));
      let dmg = Math.max(5, Math.round(rawV * mit));

      if (tg.shield > 0) {
        const ab = Math.min(tg.shield, dmg);
        tg.shield -= ab; dmg -= ab;
        if (ab > 0) this.vfxQueue.push({ k: 'fct', x: tg.x, y: tg.y - 22, txt: `🛡️-${Math.round(ab)}`, col: '#9ad0ff', kind: 'shield' });
      }
      if (dmg <= 0) return 0;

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
      this.vfxQueue.push({ k: 'hit', x: tg.x, y: tg.y - 14, dir: att.dir, wt: att.wp, ak: att.ak, big: !!(isCrit || isSkill) });

      // Exact Arena/Tower SRFX On-Hit Passives (ls, thorn, psn, burn, stun, slow, brk, spl, dbl)
      if (fx.ls && fx.ls.v && !att.dead) {
        const lh = Math.round(dmg * (fx.ls.v / 100));
        if (lh > 0) { att.hp = Math.min(att.mx, att.hp + lh); att.stats.heal += lh; }
      }
      const tfx = tg.fx || {};
      if (tfx.thorn && tfx.thorn.v && !att.dead) {
        const refl = Math.max(1, Math.round(dmg * (tfx.thorn.v / 100)));
        att.hp = Math.max(1, att.hp - refl); tg.stats.dmg += refl;
      }
      if (!tg.dead) {
        if (fx.psn && fx.psn.c && this.rng() * 100 < fx.psn.c * (1 - (tg.elRes.poi || 0))) tg.poi = Math.max(tg.poi, 3);
        if (fx.burn && fx.burn.c && this.rng() * 100 < fx.burn.c * (1 - (tg.elRes.fire || 0))) tg.burn = Math.max(tg.burn, 2.5);
        if (fx.stun && fx.stun.c && this.rng() * 100 < fx.stun.c * (1 - (tg.elRes.stun || 0))) tg.para = Math.max(tg.para, Math.min(2, fx.stun.v || 1));
        if (fx.slow && fx.slow.c && this.rng() * 100 < fx.slow.c * (1 - (tg.elRes.cold || 0))) tg.slw = Math.max(tg.slw, 3);
        if (fx.brk && fx.brk.c && this.rng() * 100 < fx.brk.c) tg.mk = Math.max(tg.mk, this.time + 3);
      }
      if (!noDbl && fx.spl && fx.spl.v) {
        const o2 = this.grid.query(tg.x, tg.y, 84).find(o => o !== tg && o.side === tg.side && !o.dead && !o.retreated);
        if (o2) this._applyDamage(att, o2, rawV * (fx.spl.v / 100), isMagic, isSkill, false, skName, true);
      }
      if (!noDbl && fx.dbl && fx.dbl.c && !tg.dead && tg.hp>0 && this.rng() * 100 < fx.dbl.c) {
        this._applyDamage(att, tg, rawV * 0.85, isMagic, isSkill, false, skName, true);
      }

      if (tg.hp <= 0 && !tg.dead) {
        tg.dead=true;tg.mv=0;tg.at=0;tg.stats.deaths++;tg.koAt=this.time;const kt=att.wp==='axe'||att.wp==='scythe'?['arm','halve']:att.wp==='hammer'||att.wp==='fist'?['crush','stab']:['gun','bow','spear','dagger'].includes(att.wp)?['stab','arm']:att.wp==='staff'||att.wp==='tome'?['burn','void','freeze']:['stab','arm','halve','behead'];tg.koTy=kt[fnv1a(tg.id+'/'+tg.stats.deaths)%kt.length];tg.koSeen={west:tg.side==='west'||this.fow.west.has(tg.id),east:tg.side==='east'||this.fow.east.has(tg.id)};
        tg.respawnAt=this.rules.respawnEnabled?this.time+this.rules.respawnSec:0;
        // Credit only recent hostile damage (not everyone merely standing nearby).
        const helpers=new Set(Object.keys(tg.damageBy||{}).filter(id=>this.time-tg.damageBy[id]<=12));
        for(const id of [...helpers,att.id]){const actor=this.units.find(u=>u.id===id);if(actor)for(const [sid,t] of Object.entries(actor.supportBy||{}))if(this.time-t<=12)helpers.add(sid);}
        helpers.delete(att.id);
        for(const id of helpers){const a=this.units.find(u=>u.id===id&&u.side===att.side);if(a)a.stats.assists++;}
        att.stats.kills++;
        this.score[att.side] += 40;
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

    _tryCastSkill(u, tg, allies, visEnemies) {
      for (let i = 0; i < u.sks.length; i++) {
        const s = u.sks[i];
        if (s.cl > 0) continue;
        const cost = u.mag ? 14 : 8;
        if (u.mag ? u.mp < cost : u.st < cost) continue;

        const w = TOWER_WX[u.wx] || TOWER_WX.clear;
        const elM = ((w.el && w.el[u.elm]) || 1) * (tg ? elemAdvMul(u.elm, tg.elm) : 1);
        const mor = (0.75 + (u.morale / 100) * 0.35) * w.atkMul * (u.bf > 0 ? 1.18 : 1) * (u.wk > 0 ? 0.85 : 1);
        const P = u.atk * (s.d / 100) * 0.8 * mor * elM;
        let zk = 'hit', tx = u.x, ty = u.y;

        if (s.t === 'heal') {
          const hurt = allies.filter(a => a.hp < a.mx * 0.78 && Math.hypot(a.x - u.x, a.y - u.y) < 220);
          if (!hurt.length) continue;
          hurt.slice(0, 4).forEach(o => {
            const v = Math.round(u.atk * (1.8 + s.g * 0.22) * (1 + (o.mods.hrec || 0) / 100));
            const actual = Math.min(v, o.mx - o.hp);
            o.hp += actual; o.bld = 0; o.poi = 0; if(actual>0&&o!==u)o.supportBy[u.id]=this.time;
            u.stats.heal += actual;
            this.vfxQueue.push({ k: 'fct', x: o.x, y: o.y - 26, txt: '+' + actual, col: '#7dff9a', kind: 'heal' });
          });
          zk = 'heal';
        } else if (s.t === 'buff' || s.t === 'guard' || s.t === 'sbuff') {
          const near = allies.filter(a => Math.hypot(a.x - u.x, a.y - u.y) < 210);
          near.forEach(o => {
            if (s.t === 'guard') { o.gd = 5; o.shield = Math.max(o.shield, Math.round(o.mx * 0.14)); }
            else o.bf = 6;
          });
          u.stats.heal += Math.round(near.length * u.atk * 0.5);
          zk = s.t === 'guard' ? 'shield' : 'aura';
        } else {
          if (!tg) continue;
          const d = Math.hypot(tg.x - u.x, tg.y - u.y);
          const effRng = u.rng * (u.isRanged && !u.isScout ? w.rangeMul : 1) + 24;
          if (d > effRng || !hasLOS(this.map, u.x, u.y, tg.x, tg.y)) continue;
          u.dir = tg.x >= u.x ? 1 : -1;
          tx = tg.x; ty = tg.y;
          const isM = u.mag || u.shM >= 0.5;
          if (s.t === 'aoe') {
            zk = 'boom';
            visEnemies.filter(e => Math.hypot(e.x - tg.x, e.y - tg.y) < 92).forEach(e => this._applyDamage(u, e, P * 0.72, isM, true, false, s.n));
          } else if (s.t === 'dot') {
            zk = 'boom';
            visEnemies.filter(e => Math.hypot(e.x - tg.x, e.y - tg.y) < 72).forEach(e => { e.poi = 4.5; this._applyDamage(u, e, P * 0.5, isM, true, false, s.n); });
          } else if (s.t === 'exec') {
            zk = 'hit';
            this._applyDamage(u, tg, P * (tg.hp < tg.mx * 0.3 ? 1.85 : 1.0), isM, true, tg.hp < tg.mx * 0.3, s.n);
          } else if (s.t === 'multi' || s.t === 'burst') {
            zk = 'hit';
            const hits = clamp(s.h | 0 || 2, 2, 5);
            for (let k = 0; k < hits; k++) this._applyDamage(u, tg, P * (0.95 / hits), isM, true, false, s.n);
          } else {
            this._applyDamage(u, tg, P, isM, true, false, s.n);
          }
          if (!tg.dead) {
            if (u.elm === 'fire') tg.burn = Math.max(tg.burn, 3);
            else if (u.elm === 'ice' || u.elm === 'water') tg.slw = Math.max(tg.slw, u.elm === 'ice' ? 3 : 2);
            else if (u.elm === 'thunder' && this.rng() < 0.15) tg.para = Math.max(tg.para, 1.0);
            else if (u.elm === 'dark') tg.wk = Math.max(tg.wk, 4);
          }
        }

        const cdr = clamp(u.mods.cdr || 0, 0, 45) / 100;
        s.cl = Math.max(2.5, s.cd * 2.2 * (1 - cdr));
        u.at = u.ad = 0.55; u.cd = 0.6; u.lastActTime = this.time; u.stealthed = false;
        if (u.mag) u.mp = Math.max(0, u.mp - cost);
        else u.st = Math.max(0, u.st - cost);
        this.vfxQueue.push({ k: 'zfx', uid: u.id, wp: u.wp, ck: s.ck, sn: s.n, sg: s.g, zk, x: u.x, y: u.y, tx, ty, el: u.elm });
        this.vfxQueue.push({ k: 'fct', x: u.x, y: u.y - 42, txt: s.n, col: '#ffd34a', sk: true, kind: 'sk' });
        return true;
      }
      return false;
    }

    _stepUnit(u, dt) {
      const w = TOWER_WX[u.wx] || TOWER_WX.clear;
      u.cd = Math.max(0, u.cd - dt * (u.slw > 0 ? 0.6 : 1));
      u.at = Math.max(0, u.at - dt);
      u.hit = Math.max(0, u.hit - dt);
      u.bf = Math.max(0, u.bf - dt);
      u.gd = Math.max(0, u.gd - dt);
      u.slw = Math.max(0, u.slw - dt);
      u.para = Math.max(0, u.para - dt);
      u.wk = Math.max(0, u.wk - dt);
      u.auraCd = Math.max(0, u.auraCd - dt);
      for (let i = 0; i < u.sks.length; i++) u.sks[i].cl = Math.max(0, u.sks[i].cl - dt);

      if (u.bld > 0) { u.bld = Math.max(0, u.bld - dt); u.hp = Math.max(1, u.hp - u.mx * 0.015 * dt); }
      if (u.poi > 0) { u.poi = Math.max(0, u.poi - dt); u.hp = Math.max(1, u.hp - u.mx * 0.018 * dt); }
      if (u.burn > 0) { u.burn = Math.max(0, u.burn - dt); u.hp = Math.max(1, u.hp - u.mx * 0.02 * dt); }
      if (u.mods.regen > 0) u.hp = Math.min(u.mx, u.hp + u.mx * (u.mods.regen / 100) * dt / 10);
      if (u.mag) u.mp = Math.min(100, u.mp + dt * (u.isHealer ? 3.2 : 1.8));
      else if (!u.mv) u.st = Math.min(100, u.st + dt * 2.5);

      // AU22 Aura battlefield pulse
      if (u.aura && u.auraCd <= 0) {
        u.auraCd = 16;
        const allies = this.grid.query(u.x, u.y, 200).filter(a => a.side === u.side && !a.dead && !a.retreated);
        allies.forEach(a => { a.bf = Math.max(a.bf, 5); a.shield = Math.max(a.shield, Math.round(a.mx * (0.04 + (u.aura.g | 0) * 0.008))); });
        u.stats.heal += Math.round(allies.length * 40);
        this.vfxQueue.push({ k: 'zfx', uid: u.id, wp: u.wp, ck: null, sn: 'ออร่า', sg: u.aura.g | 0, zk: 'aura', x: u.x, y: u.y, tx: u.x, ty: u.y, el: u.elm });
      }

      if (u.para > 0) { u.mv = 0; return; }

      const base = this.map.bases[u.side];
      if(u.cmd?.id==='recover_base'&&u.x>=base.x+16&&u.x<=base.x+base.w-16&&u.y>=base.y+16&&u.y<=base.y+base.h-16&&Math.hypot(u.x-base.cx,u.y-base.cy)<145){
        u.recovering=true;u.intent='recovering';u.mv=0;u.at=0;u.targetId=null;
        u.hp=Math.min(u.mx,u.hp+u.mx*.085*dt);u.st=Math.min(100,u.st+12*dt);if(u.mag)u.mp=Math.min(100,u.mp+12*dt);u.morale=Math.min(100,u.morale+10*dt);
        if(u.hp>=u.mx-.01&&u.st>=99.9&&(!u.mag||u.mp>=99.9)){u.cmd=null;u.cmdState='idle';u.recovering=false;u.intent='advance';u.path=null;u.pathUntil=0;u.rout=false;u.speech='ฟื้นพลังพร้อมแล้ว ข้าจะกลับสู่สนาม!';u.speechType='recovery';u.speechUntil=this.time+4;u.speechNext=this.time+12;}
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

      const allies = this.grid.query(u.x, u.y, 260).filter(a => a.side === u.side && !a.dead && !a.retreated);
      const visEnemies = this.grid.query(u.x, u.y, 340).filter(e => e.side !== u.side && !e.dead && !e.retreated && this.fow[u.side].has(e.id));
      const tg = u.targetId ? this.units.find(x => x.id === u.targetId && !x.dead && !x.retreated && this.fow[u.side].has(x.id)) : null;

      if (u.cd <= 0 && u.intent !== 'hide' && u.intent!=='recover_base'&&u.intent!=='recovering'&&u.intent !== 'retreat' && u.intent !== 'rout') {
        if (this._tryCastSkill(u, tg, allies, visEnemies)) { u.mv = 0; return; }
      }

      if (tg && u.intent !== 'hide' && u.intent !== 'observe' && u.intent!=='recover_base'&&u.intent!=='recovering'&&u.intent !== 'retreat' && u.intent !== 'rout') {
        const effRng = u.rng * (u.isRanged && !u.isScout ? w.rangeMul : 1) * (u.isRanged && u.onHighGround ? 1.22 : 1);
        const d = Math.hypot(tg.x - u.x, tg.y - u.y);
        if (d <= effRng && hasLOS(this.map, u.x, u.y, tg.x, tg.y)) {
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
            const critP = clamp((u.mods.crit || 5) / 100 + srCrit + (u.tr === 'lucky' ? 0.1 : SMART_TRAITS.has(u.tr) ? 0.06 : 0), 0, 0.85);
            const isCrit = this.rng() < critP;
            const srCdmg = (u.fx && u.fx.crit && u.fx.crit.v) ? u.fx.crit.v : 0;
            const critMul = isCrit ? (1 + ((u.mods.cdmg || 50) + srCdmg) / 100 + 0.5) : 1.0;
            const elM = ((w.el && w.el[u.elm]) || 1) * elemAdvMul(u.elm, tg.elm);
            const beastM = u.race === 'beast' && u.wx === 'fog' ? w.beastMul : 1.0;
            const hgM = u.isRanged && u.onHighGround && !tg.onHighGround ? 1.12 : 1.0;
            const mor = (0.75 + (u.morale / 100) * 0.35) * w.atkMul * (u.bf > 0 ? 1.18 : 1) * (u.st < 25 ? 0.7 : 1);
            const rawV = u.atk * (u.aspd / 0.8) * (u.isHealer ? 0.65 : 1) * critMul * elM * beastM * hgM * ambushBonus * mor * (0.9 + this.rng() * 0.2);

            if (u.isRanged) {
              this.projectiles.push({
                attId: u.id, tgId: tg.id, tgLife:tg.life||0, side: u.side,
                x: u.x, y: u.y - 12, vx: (tg.x - u.x) / Math.max(1, d) * 440, vy: (tg.y - u.y) / Math.max(1, d) * 440,
                life: 0.9, rawV, isMag: u.mag || u.shM >= 0.5, isCrit, missP: w.rangedMiss,
                kind: u.ak, col: u.mag ? (u.isHealer ? '#9fe8ff' : '#c49cff') : '#ffe6a8'
              });
              this.vfxQueue.push({ k: 'shot', x: u.x, y: u.y - 12, tx: tg.x, ty: tg.y - 12, ak: u.ak, col: u.mag ? '#c49cff' : '#ffe6a8' });
            } else {
              this._applyDamage(u, tg, rawV, u.mag || u.shM >= 0.5, false, isCrit, null);
              if (!tg.dead && this.rng() < 0.12 && (u.wp === 'dagger' || u.wp === 'scythe' || u.wp === 'axe')) tg.bld = 4;
            }
          }
          return;
        }
      }

      let gx = u.tx, gy = u.ty;
      if (u.path && u.pi < u.path.length) {
        while(u.pi<u.path.length&&Math.hypot(u.path[u.pi].x-u.x,u.path[u.pi].y-u.y)<5&&
          (u.pi===u.path.length-1||walkClear(this.map,u.x,u.y,u.path[u.pi+1].x,u.path[u.pi+1].y)))u.pi++;
        if(u.pi<u.path.length){gx=u.path[u.pi].x;gy=u.path[u.pi].y;}else if(!walkClear(this.map,u.x,u.y,gx,gy)){u.path=null;u.pathUntil=0;u.mv=0;return;}
      }
      if(!u.path?.length&&!walkClear(this.map,u.x,u.y,gx,gy)){u.mv=0;return;}
      const dx = gx - u.x, dy = gy - u.y, dg = Math.hypot(dx, dy);
      if (dg > 8) {
        const terrMul = u.terr === 4 ? 0.58 : u.terr === 2 ? 1.12 : u.terr === 3 ? 0.90 : 1.0;
        const spd = this.rules.moveSpeed * w.moveMul * terrMul * (u.slw > 0 ? 0.6 : 1) * (u.st < 25 ? 0.65 : 1) * (u.isScout ? 1.14 : u.isGuard ? 0.9 : 1);
        const step = Math.min(dg, spd * dt);
        let nx = u.x + (dx / dg) * step, ny = u.y + (dy / dg) * step;
        if(!walkClear(this.map,u.x,u.y,nx,ny)){
          // A blocked movement invalidates the route instead of sliding repeatedly through a wall.
          u.mv=0;u.path=null;u.pathUntil=0;return;
        }
        if(Math.abs(nx-u.x)>.13)u.dir=nx>=u.x?1:-1;u.mv=1;u.x=nx;u.y=ny;
        u.st = Math.max(0, u.st - dt * 0.4 * w.stamMul);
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
        const tg = this.units.find(x => x.id === p.tgId && !x.dead && !x.retreated && (p.tgLife==null || (x.life||0)===p.tgLife));
        if (!tg) { this.projectiles.splice(i, 1); continue; }
        if (Math.hypot(tg.x - p.x, (tg.y - 10) - p.y) <= 22) {
          const att = this.units.find(x => x.id === p.attId);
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
            u.st = Math.min(100, u.st + 6 * dt);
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
          hp: Math.round(u.hp), mx: u.mx, sh: Math.round(u.shield),
          mo: Math.round(u.morale), wx: u.wx, st: u.stealthed ? 1 : 0,
          ko: u.dead ? 1 : 0, rt: u.retreated ? 1 : 0, at: u.at > 0 ? 1 : 0, ht: u.hit > 0 ? 1 : 0,
          ap:Math.round(u.at*100), ad:Math.round(u.ad*100), htMs:Math.round(u.hit*100), life:u.life||0, koTy:u.dead?u.koTy||'stab':'',koAge:u.dead?Math.min(40,Math.round((this.time-(u.koAt??this.time))*10)):0, resp:mine&&u.dead?Math.max(0,Math.ceil(u.respawnAt-this.time)):0, prot:u.protectedUntil>this.time?1:0,
          k:mine?u.stats.kills:0,de:mine?u.stats.deaths:0,ass:mine?u.stats.assists:0,
          mana:Math.round(u.mp),sta:Math.round(u.st),mg:u.mag?1:0,rec:u.recovering?1:0,
          spch:!u.dead&&u.speechUntil>this.time?u.speech:'',spk:!u.dead&&u.speechUntil>this.time?(u.speechType||''): '',
          in: mine ? u.intent : '', cs: mine ? u.cmdState : ''
        };
        const prev = cache.get(u.id);
        if (full || !prev) {
          changedUnits.push(Object.assign({
            uid: u.uid,s:u.side,heroId:u.heroId,n:u.n,r:u.r,lv:u.lv, wp: u.wp, wv: u.wv, wgl: u.wgl, ak: u.ak,
            look:u.look,weaponVisual:u.weaponVisual,wtw:u.wtw,arm:u.arm,hlm:u.hlm,au:u.aura,star:u.star,tr:u.tr,wt97:u.wt97
          }, cur));
          cache.set(u.id, cur);
        } else {
          const patch = { id: u.id };
          let dirty = false;
          if (Math.abs(cur.x - prev.x) > 2 || Math.abs(cur.y - prev.y) > 2) { patch.x = cur.x; patch.y = cur.y; dirty = true; }
          for (const k of ['d', 'mv', 'hp', 'sh', 'mo', 'wx', 'st', 'ko', 'rt', 'at', 'ht', 'ap', 'ad', 'htMs', 'life','koTy','koAge', 'resp', 'prot', 'k', 'de', 'ass','mana','sta','mg','rec','spch','spk','in', 'cs']) {
            if (cur[k] !== prev[k]) { patch[k] = cur[k]; dirty = true; }
          }
          if (dirty) { changedUnits.push(patch); cache.set(u.id, {...cur,x:patch.x??prev.x,y:patch.y??prev.y}); }
        }
      }

      // Filter VFX strictly to coordinates visible to `side` (no FoW leak via VFX!)
      const visFx = [];
      const recent=[...(this.prevVfx||[]),...this.vfxQueue.map((v,i)=>({...v,fxId:this.tick+'/'+i}))];
      for (let i=0;i<recent.length&&visFx.length<40;i++){
        const fx=recent[i];
        const sees=(x,y)=>Number.isFinite(x)&&Number.isFinite(y)&&this.grid.query(x,y,440).some(a=>a.side===side&&!a.dead&&!a.retreated&&Math.hypot(a.x-x,a.y-y)<=440&&hasLOS(this.map,a.x,a.y,x,y));
        if(sees(fx.x,fx.y)&&(!Number.isFinite(fx.tx)||sees(fx.tx,fx.ty)))visFx.push(fx);
      }

      return {
        type: full ? 'gw_keyframe' : 'gw_delta',
        seq, tick: this.tick, phase: this.phase,
        prepLeft: Math.ceil(this.prepLeft), battleLeft: Math.ceil(this.battleLeft),
        score: { west: Math.round(this.score.west), east: Math.round(this.score.east) },
        objectives: this.map.objectives.map(o => ({ id: o.id, o: o.owner, c: Math.round(o.cap) })),
        u: changedUnits,
        rm: removed,
        fx: visFx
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
          role: u.role, r: u.r, lv: u.lv, dead: u.dead, retreated: u.retreated, kills:s.kills,deaths:s.deaths||0,assists:s.assists,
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
      this.phase = 'finished';
      const report = this.buildReport(winnerSide, winReason);
      if (typeof this.onFinish === 'function') this.onFinish(report);
      return report;
    }
  }

  return {
    VERSION: '2.92.00',
    B95_BANDS, B95_GROWTH, STARM, DGST, ASPD, GUNS, SRK,
    TOWER_WX, ELK, elemAdvMul, TR_CBT, TRAIT_GRP, traitGroup,
    COMMANDS, CMD_MAP, VALID_COMMANDS, CMD_SPEECH,
    computeSRFX, computeAuthoritativeSnapshot,
    createGrandBattlefieldMap, weatherAtPoint, terrainAt, hasLOS, pointBlocked, walkClear,findPath,riverCenter6,riverHalf6,crossContains6,forestContains6,worldArea6,weatherEffects6,zoneContains6,
    SpatialGrid, GrandBattlefieldSim
  };
});
