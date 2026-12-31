// v2.91.04 — Tower 60-200 Power Sync & High-Tier Balance
// =====================================================================
//  1.73.0 มิติพิเศษโฉมใหม่ — แมพใหญ่มุมมองเดียวกับลอบบี้ · 3 เขต (ชั้นใน / ชั้นนอก / แดนปฐมกาล)
//  แตะจุด → ฮีโร่ 3 คนเดินตามถนนไปทำงานจริงบนแมพ (ขุด ตัด เก็บ ล่า แทงปลา ค้นซาก) หลายนาที
//  ระหว่างทำงานคุยกัน · สุ่มมอนสเตอร์บุก (เข้าฉากต่อสู้) · เขตบอสเดินเข้าไปแล้วสู้บอส (จำกัดต่อวัน)
// =====================================================================
(function(){const G=window;if(G.W3)return;
const WD=WarpLayout,WW=WD.W,WH=WD.H,IMG=new Image();WD.nodes.portal=WD.zones.inner.portal
const R01=Math.random,ri=(a,b)=>a+Math.floor(R01()*(b-a+1)),pick=a=>a[Math.floor(R01()*a.length)],cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const PM=()=>G.PXMAT,DB=()=>G.m51_wDbg||{};
// ---------------------------------------------------------------- จุดทั้งหมด
// [id, เขต, ชนิดงาน, ธาตุของเขต]
const NI=[['meadow','inner','hunt','wind'],['lake','inner','spear','water'],['forest','inner','chop','earth'],['mine','inner','mine','earth'],['crypt','inner','boss','dark'],['steelc','inner','boss','earth'],['brood','inner','boss','dark'],['ember','inner','forage','fire'],['keep','inner','boss','dark'],['frost','inner','mine','water'],['abyss','inner','boss','dark'],['hell','inner','boss','fire'],['roost','inner','boss','fire'],['eden','inner','forage','light'],
 ['bloodmarsh','outer','spear','water'],['bonedune','outer','dig','earth'],['glowshroom','outer','chop','wind'],['stormpeak','outer','mine','wind'],['clocktower','outer','boss','light'],['sunkcity','outer','boss','water'],['crystalcave','outer','mine','light'],['warcamp','outer','boss','fire'],['vampcastle','outer','boss','dark'],['starfield','outer','dig','light'],['titanforge','outer','boss','fire'],['wyrmgrave','outer','boss','dark'],['celestial','outer','forage','light'],['voidthrone','outer','boss','dark'],
 ['goldvein','prime','mine','earth'],['silkgrove','prime','forage','light'],['primrift','prime','mine','dark'],['timeruin','prime','dig','wind'],['stonewood','prime','chop','earth'],['heartabyss','prime','boss','dark'],['primkeep','prime','boss','earth'],['origin','prime','boss','light']];
// แดนปฐมกาล: ข้อมูลใหม่ (ชั้นเทียบ 1050–2000)
const NEW3=[
 {id:'goldvein',n:'เหมืองทองอมตะ',rk:5,ty:'g',col:'#ffd27a',d:'สายแร่ทองที่ไม่หมองแม้ผ่านพันปี ผนังเหมืองอุ่นราวกับมีชีวิต',dr:[['eternium',1,1,.05],['mithril',1,3,.9],['steel',1,3,.8],['meteorite',1,1,.18],['mcrys4',1,2,.16],['mcrys5',1,1,.035]],mon:[['โกเลมทองคำ','golem','#e8b830'],['ธาตุแร่อมตะ','elem','#ffd27a'],['การ์กอยล์ทอง','gargoyle','#c8a040']]},
 {id:'silkgrove',n:'สวนไหมแสง',rk:5,ty:'g',col:'#f4f0e0',d:'ต้นไม้สีขาวที่หนอนแสงชักใยเป็นเส้นไหมไม่มีวันขาด',dr:[['eternsilk',1,1,.05],['godcloth',1,1,.2],['angelf',1,2,.4],['linen',2,4,.9]],mon:[['หนอนไหมยักษ์','slime','#f0e8c0'],['ภูตแสงไหม','elem','#fff4c8'],['แมงมุมแสง','spider','#e8e0f0']]},
 {id:'primrift',n:'รอยแยกปฐมกาล',rk:5,ty:'g',col:'#ff8ad8',d:'รอยร้าวของโลกก่อนกำเนิด ผลึกสีชมพูโผล่จากความว่างเปล่า',dr:[['primordium',1,1,.03],['prismore',1,3,.8],['singcrys',1,2,.5],['mcrys',1,2,.5],['mcrys4',1,2,.22],['mcrys5',1,1,.05]],mon:[['ธาตุปฐมกาล','elem','#ff6ad8'],['ดวงตารอยแยก','eye','#c84aa8'],['หนวดก่อนกาล','tentacle','#8a2a6a']]},
 {id:'timeruin',n:'ซากนครก่อนกาล',rk:5,ty:'g',col:'#d8c8a0',d:'เมืองที่ถูกลืมก่อนมีปฏิทิน ของมีค่าจมอยู่ใต้ฝุ่นหนาเป็นศอก',dr:[['starfall',1,1,.25],['divine',1,1,.08],['gtear',1,1,.05],['stardust',1,3,.8],['meteorite',1,2,.5],['mcrys4',1,2,.15],['mcrys5',1,1,.03]],mon:[['ผู้พิทักษ์ศิลา','golem','#a89878'],['วิญญาณนักบวชโบราณ','wraith','#c8c0a0'],['อัศวินฝุ่น','dknight','#8a7a5a']]},
 {id:'stonewood',n:'ป่าศิลา',rk:5,ty:'g',col:'#b0aca0',d:'ต้นไม้กลายเป็นหินทั้งป่า แก่นไม้ข้างในยังเรืองแสงอ่อน ๆ',dr:[['blackw',1,3,.8],['titanbone',1,2,.4],['oak',2,4,.9],['divine',1,1,.04]],mon:[['ต้นไม้ศิลา','treant','#8a8478'],['การ์กอยล์ป่า','gargoyle','#6a6860'],['หมาป่าหิน','wolf','#9a948a']]},
 {id:'heartabyss',n:'หุบเหวหัวใจ',rk:5,ty:'b',env:'lava',col:'#c02040',d:'หุบเหวที่ได้ยินเสียงหัวใจยักษ์เต้นจากก้นเหว',dr:[['abyssheart',1,1,.12],['heart',1,2,.6],['divine',1,1,.1],['mcrys4',1,2,.18],['mcrys5',1,1,.04]],mon:[['ปีศาจหุบเหว','demon','#7a1a2a'],['หนวดอเวจี','tentacle','#5a0a2a'],['ดวงตาเหว','eye','#c02040']],boss:['หัวใจอเวจีคลั่ง','tentacle','#ff3a6a']},
 {id:'primkeep',n:'ป้อมยามปฐมกาล',rk:5,ty:'b',env:'cathedral',col:'#c8c0b0',d:'ป้อมที่เฝ้าประตูสู่ต้นกำเนิดมานานกว่าเวลา',dr:[['eternium',1,1,.1],['eternsilk',1,1,.08],['starfall',1,2,.4],['mcrys4',1,2,.2],['mcrys5',1,1,.05]],mon:[['ทหารยามศิลา','golem','#9a9488'],['อัศวินปฐมกาล','dknight','#6a6458'],['ภูตยาม','wraith','#d8d0c0']],boss:['จอมยามปฐมกาล','dknight','#e8d8a0']},
 {id:'origin',n:'บัลลังก์ต้นกำเนิด',rk:5,ty:'b',env:'void',col:'#ffe8a0',d:'ที่ที่ทุกสิ่งเริ่มต้น และผู้ที่นั่งบนบัลลังก์ไม่อยากให้ใครมาถึง',dr:[['primordium',1,1,.08],['eternium',1,2,.15],['abyssheart',1,1,.08],['gtear',1,1,.2],['mcrys4',1,3,.25],['mcrys5',1,2,.08]],mon:[['เทวทูตต้นกำเนิด','gargoyle','#ffe8a0'],['ธาตุกำเนิด','elem','#fff4c8'],['ลิชผู้จดจำ','lich','#c8b880']],boss:['ผู้นั่งบัลลังก์ต้นกำเนิด','lich','#ffd24a']}];
const FL3={goldvein:1050,silkgrove:1150,primrift:1400,timeruin:1250,stonewood:1100,heartabyss:1300,primkeep:1600,origin:2000};
try{Object.assign(PROG.DIMF,FL3);PROG.DIM3=FL3}catch(e){}
// หมวดงาน
const ACT={mine:['⛏️','ขุดแร่','hammer'],chop:['🪓','ตัดไม้','axe'],forage:['🧺','เก็บของ','dagger'],hunt:['🏹','ล่าสัตว์','bow'],spear:['🔱','แทงปลา','spear'],dig:['🪏','ขุดค้นซาก','hammer'],boss:['👑','ล่าบอส',null]};
const BANDN={inner:['🌀','มิติชั้นใน','#b8a0ff'],outer:['🌌','มิติชั้นนอก','#ff9a7a'],prime:['✨','แดนปฐมกาล','#ffd27a']};
window.WNEW3=NEW3;let LMAP=null;function L(id){if(!LMAP){LMAP={};const all=[...(PM().LOC||[]),...(PM().LOC2||[]),...NEW3];for(const l of all)LMAP[l.id]=l}return LMAP[id]}
const NODES=NI.map(([id,band,act,el])=>({id,band,act,el,p:WD.nodes[id],ld:WD.land[id]||WD.nodes[id]}));const NBY=Object.fromEntries(NODES.map(n=>[n.id,n]));
// เวลาทำงาน (นาที) ตามความหายาก
const durMin0=n=>{const l=L(n.id);if(n.act==='boss')return .9;const rk=l.rk||1;return n.band==='prime'?(n.id==='primrift'||n.id==='goldvein'?15:12+(rk>=5?1:0)):n.band==='outer'?({3:6,4:8,5:11}[rk]||7):({1:3,2:4,3:5,4:7,5:9}[rk]||4)};
const durMin=n=>durMin0(n)*anV(n.id,'dur',1);
const BOSSQ=2;
// ---------------------------------------------------------------- 1.75.0 ความผิดปกติประจำสัปดาห์ (คำนวณจากเลขสัปดาห์ในเครื่อง ไม่อ่าน/เขียนฐานข้อมูล)
const ELS=['fire','water','wind','earth','light','dark'];
const AT={rich:{i:'💰',n:'ของล้นเขต',d:'ของออกมากขึ้น ×2 แต่มอนสเตอร์บุกบ่อยขึ้น ×2',col:'#ffd27a',loot:2,amb:2},
 swift:{i:'💨',n:'กระแสเวลาเร่ง',d:'ทำงานเสร็จเร็วขึ้น 30% ได้ของเท่าเดิม',col:'#7ad8ff',dur:.7},
 toxic:{i:'☣️',n:'หมอกพิษ',d:'บาดเจ็บง่ายขึ้น ×1.6 แต่ได้ EXP ×2',col:'#9ae05a',hurt:1.6,xp:2},
 flux:{i:'🌀',n:'ธาตุแปรปรวน',d:'ธาตุของเขตเปลี่ยนไปทั้งสัปดาห์ · ของออกเพิ่ม ×1.3',col:'#d08aff',loot:1.3,flux:1},
 rage:{i:'🔥',n:'บอสคลั่ง',d:'บอสแข็งแกร่งขึ้น ×1.3 · ของจากบอส ×1.5 · ล่าได้เพิ่ม +1 ครั้ง/วัน',col:'#ff6a5a',boss:1.3,bl:1.5,q:1}};
const wkNo=()=>Math.floor((Math.floor((Date.now()+7*3600000)/86400000)+3)/7);   // เริ่มสัปดาห์ใหม่ทุกวันจันทร์ 00:00 (เวลาไทย)
const wkLeft=()=>{const t=Date.now()+7*3600000;return((wkNo()+1)*7-3)*86400000-t};
function mb32(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
let ANW=-1,ANM={};
function anoms(){const w=wkNo();if(w===ANW)return ANM;ANW=w;ANM={};const r=mb32(w*7919+1750);
 for(const b of['inner','outer','prime']){const L2=NODES.filter(n=>n.band===b),n=L2[Math.floor(r()*L2.length)],ks=n.act==='boss'?['rage','rage','toxic','flux']:['rich','swift','toxic','flux'],k=ks[Math.floor(r()*ks.length)];
  const o=Object.assign({k,id:n.id},AT[k]);if(k==='flux'){const e2=ELS.filter(e=>e!==n.el);o.el=e2[Math.floor(r()*e2.length)]}ANM[n.id]=o}return ANM}
const anOf=id=>anoms()[id]||null,anV=(id,k,d)=>{const a=anOf(id);return a&&a[k]!=null?a[k]:d};
const elN=n=>anV(n.id,'el',n.el);
const bQ=id=>BOSSQ+anV(id,'q',0);
const fmtD=ms=>{const h=Math.max(0,Math.floor(ms/3600000)),d=Math.floor(h/24);return d?`${d} วัน ${h%24} ชม.`:`${h} ชม.`};
// ---------------------------------------------------------------- ค่าพลัง / เกณฑ์
const SK={};function hs(h){try{return STX.stats(h)}catch(e){return null}}
const atkOf=h=>{const s=hs(h);return s?s.pa+s.ma:0},defOf=h=>{const s=hs(h);return s?(s.pd+s.md)/2:0};
const tATK=tm=>tm.reduce((a,h)=>a+atkOf(h),0),tDEF=tm=>tm.reduce((a,h)=>a+defOf(h),0);
// สัดส่วน ATK/DEF ต่อพลังรวม (วัดจากฮีโร่จริงของผู้เล่น · ไม่มีใช้ค่ากลาง)
function fr(){let a=0,d=0,p=0;for(const h of (S.h||[]).slice(0,30)){const s=hs(h);if(!s||!s.tp)continue;a+=s.pa+s.ma;d+=(s.pd+s.md)/2;p+=s.tp}return p>0?{a:a/p,d:d/p}:{a:.3,d:.2}}
const need=n=>{const l=L(n.id);try{return DB().locNeed(l)}catch(e){return 1}},floorOf=n=>{try{return DB().locF(L(n.id))}catch(e){return FL3[n.id]||1}},hiDropMul=n=>{if(!n)return 1;if(n.band==='prime')return 1/3;const f=window.WEN&&WEN.nf?WEN.nf(floorOf(n)):Math.round(floorOf(n)/10);return f>=60?1/3:1};
function req(n,f){const p=need(n);if((window.WEN&&WEN.rd)){const r=WEN.req(p);return{atk:r.atk,def:r.def,p}}f=f||fr();let tw=1;try{tw=W().tw||1}catch(e){}return{atk:Math.round(p*f.a/tw),def:Math.round(p*f.d/tw),p}}
let CA={t:0};function cst(tm){const now=performance.now(),key=tm.map(h=>[h.id,h.r,h.lv,h.star,Object.values(h.eqp||{}).join('.')].join('/')).join(',');if(now-CA.t<2000&&CA.key===key)return CA;CA=(()=>{if((window.WEN&&WEN.rd)){const s=WEN.st(tm);return{t:now,key,a:s.a,d:s.d,f:fr()}}return{t:now,key,a:tATK(tm),d:tDEF(tm),f:fr()}})();return CA}
function fit(n,tm){const c0=cst(tm),r=req(n,c0.f),a=c0.a,d=c0.d;return{a,d,r,ra:r.atk?a/r.atk:9,rd:r.def?d/r.def:9,rr:Math.min(r.atk?a/r.atk:9,r.def?d/r.def:9)}}
const recEl=n=>{try{return elCounter(elN(n))}catch(e){return null}};
const elMatch=(n,tm)=>{const e=recEl(n);return tm.filter(h=>{try{return heroEl(h)===e}catch(x){return false}}).length};
// โควตาบอส
const bq=()=>{const d=wday();if(!S.w3b||S.w3b.d!==d)S.w3b={d,n:{}};return S.w3b},bLeft=id=>bQ(id)-((bq().n[id])|0);
// ---------------------------------------------------------------- เส้นทาง
// ---------------------------------------------------------------- สถานะ
const ST={on:0,bg:0,bgDone:0,bgIv:0,bgLast:0,bgHidAt:0,armClose:0,armCloseT:0,z:.9,cx:WD.nodes.portal[0],cy:WD.nodes.portal[1]-80,drag:0,sel:null,arm:'',at:'portal',J:null,T:[],M:[],FX:[],POP:[],BUB:[],CRIT:[],last:0,raf:0,follow:1,pan:0,lastTalk:0};G.W3=ST;
function isActive(){return !!(ST.J&&ST.J.ph!=='done')}
function busyList(){if(!isActive())return[];const out=[],seen=new Set(),addH=h=>{if(!h||seen.has(h.id))return;if(typeof S!=='undefined'&&S&&Array.isArray(S.h)&&!S.h.includes(h))return;seen.add(h.id);out.push(h)};for(const h of (ST.J.tm||[]))addH(h);for(const t of (ST.T||[]))if(t&&t.h)addH(t.h);return out}
function busyIds(){return new Set(busyList().map(h=>h.id))}
function isBusy(x){if(x==null||!isActive())return false;const id=typeof x==='object'?x.id:x;return busyIds().has(id)}
function jobInfo(x){if(!isBusy(x))return null;const J=ST.J,l=L(J.id)||{};return{id:J.id,name:l.n||J.id,ph:J.ph,rem:(J.ph==='work'||J.ph==='appr')?Math.max(0,(J.dur||0)-(J.el||0)):0}}
function otherBusy(){try{if(typeof B!=='undefined'&&B&&B.ph!=='end'&&B.mode!=='warp')return true;if(G.DG&&G.DG.busy&&G.DG.busy())return true;if(G.__MW_ACTIVE||$('mw-stage'))return true;if(G.GBF&&G.GBF.on)return true;if(typeof RD!=='undefined'&&RD&&RD.open)return true;if(typeof HUB!=='undefined'&&HUB&&HUB.on)return true;if(typeof FS!=='undefined'&&FS&&FS.on)return true;if(typeof smOn!=='undefined'&&smOn)return true}catch(e){}return false}
let cv=null,cx=null,DPR=1;
// ---------------------------------------------------------------- บทพูด
const RC=h=>{try{return RACE.of(h)}catch(e){return'human'}};
const TALK={
 mine:['แร่เส้นนี้แข็งชะมัด','ระวังสะเก็ดเข้าตานะ','ได้ยินเสียงกลวง ๆ ไหม? ข้างในอาจมีโพรง','เคาะตรงรอยร้าว จะแตกง่ายกว่า','แขนข้าชาไปหมดแล้ว','เหงื่อออกยังกับฝนตก','ข้าว่าเส้นนี้ยังลึกอีกเยอะ','ถ้าเจอก้อนใหญ่ แบ่งข้าด้วยนะ','เสียงค้อนดังไปถึงไหนแล้วเนี่ย','อย่ายืนใต้หินที่ร้าวนะ!','ฝุ่นหินเต็มปากเลย','อีกนิดเดียว… อีกนิด!'],
 chop:['ต้นนี้อายุคงเป็นร้อยปี','ระวังมันล้มทับนะ!','ขวานข้าบิ่นแล้วมั้ง','เปลือกไม้หนาเหลือเกิน','กลิ่นยางไม้หอมดีแฮะ','ฟันเฉียง ๆ สิ จะเข้าง่ายกว่า','ข้าได้ยินอะไรขยับในพุ่มไม้','ตัดเสร็จต้นนี้พักหน่อยนะ','เสี้ยนตำมือข้าอีกแล้ว','ไม้เนื้อดีแบบนี้ช่างตีเหล็กชอบแน่'],
 forage:['อันนี้กินได้ไหม?','อย่าเด็ดลูกที่ยังไม่สุก','หนามแทงนิ้วข้า!','กลิ่นหอมจนหิวเลย','ใส่ตะกร้าเบา ๆ เดี๋ยวช้ำ','ข้าเห็นลูกใหญ่อยู่ตรงนั้น','อย่าแอบกินระหว่างเก็บสิ!','ตะกร้าเริ่มหนักแล้ว','ต้นนี้มีแมลงเยอะชะมัด','เก็บให้พอสำหรับร้านอาหารด้วยนะ'],
 hunt:['เงียบ ๆ… มันได้ยินเรา','ลมพัดมาทางเรา ดีแล้ว','ยิงคอนะ อย่ายิงท้อง','พลาดอีกแล้ว!','รอยเท้าสดใหม่ มันอยู่ใกล้ ๆ','ข้าจะอ้อมไปไล่มันออกมา','อย่าเหยียบกิ่งไม้!','คืนนี้มีเนื้อย่างแน่','ตัวนั้นใหญ่กว่าที่คิด','ลูกธนูเหลืออีกไม่กี่ดอก'],
 spear:['น้ำเย็นจนขาชา','เงาปลาใหญ่ผ่านไปแล้ว!','อย่ากระทืบน้ำ ปลาหนีหมด','แทงต่ำกว่าที่เห็น น้ำหักเหแสง','ได้ตัวนึง!','ข้าว่ามีอะไรใหญ่กว่าปลาอยู่ข้างล่าง','กลิ่นคาวติดมือไปสามวันแน่','ระวังตะไคร่ลื่นนะ'],
 dig:['ข้าเจออะไรแข็ง ๆ!','อย่าขุดแรง เดี๋ยวของพัง','ฝุ่นพวกนี้เก่ากว่าปู่ทวดข้าอีก','นี่มันกระดูก… หรือรากไม้?','ขุดเป็นตาราง จะได้ไม่พลาดจุด','ถ้าเจอหีบสมบัติ ข้าขอเปิดเอง!','ดินตรงนี้สีแปลก ๆ','เหนื่อยจนหลังจะหัก'],
 boss:['ได้กลิ่นไหม… กลิ่นเลือด','ทุกคนถืออาวุธไว้','อย่าแยกกันเด็ดขาด','เสียงนั่น… มันรู้แล้วว่าเรามา','ถ้าพลาด วิ่งไปทางเดิมนะ','ข้าไม่ชอบความเงียบแบบนี้เลย','เห็นตาแดง ๆ ในความมืดไหม?','หายใจลึก ๆ เดี๋ยวก็จบ'],
 weak:['พวกเรายังอ่อนเกินไปสำหรับที่นี่…','ข้ารู้สึกไม่ดีกับที่นี่เลย','ถ้ามีอะไรโผล่มา หนีก่อนนะ','มอนแถวนี้แรงกว่าที่เราสู้ไหวนะ'],
 rare:['เดี๋ยว! นี่มันของหายากนี่!','ว้าว! เงาวับเลย!','โชคดีสุด ๆ!','เก็บดี ๆ อย่าทำหล่นนะ!','ช่างตีเหล็กต้องตาลุกแน่'],
 win:['ไล่ไปได้แล้ว กลับมาทำงานต่อ','เกือบไปแล้ว…','เก็บซากมันไปขายด้วย','ใครบาดเจ็บบ้าง?'],
 inner:['ฟ้าที่นี่สีม่วงตลอดเลยนะ','มิติชั้นในยังพอหายใจสะดวก'],outer:['อากาศชั้นนอกมันแสบจมูก','ที่นี่ไม่มีกลางวันเลยรึไง','ข้าคิดถึงล็อบบี้แล้วสิ'],prime:['ที่นี่… เงียบเหมือนโลกยังไม่เกิด','อากาศหนักจนหายใจลำบาก','ข้ารู้สึกเหมือนมีใครเฝ้ามองตลอด']};
const RTALK={'human>demon':['อย่ายืนใกล้ข้า เจ้าปีศาจ','ทำงานไป อย่าแอบเล่นคุณไสย'],'demon>human':['มนุษย์ตัวเล็ก ยกค้อนไหวเหรอ?','เหงื่อมนุษย์กลิ่นแรงจริง ฮิ ๆ','ถ้าเหนื่อยก็บอก ข้าจะสงสาร… นิดนึง'],'demon>beast':['อย่าเข้ามาใกล้ ไอ้ขนร่วง','กลิ่นสาบสัตว์ทำข้าปวดหัว'],'beast>human':['มนุษย์ช้าเหมือนเต่า','อย่าทำเสียงดัง สัตว์หนีหมด'],'beast>demon':['ปีศาจทำงานไม่เป็นหรอก','ข้าไม่ไว้ใจเจ้า'],'beast>beast':['อย่ามาแย่งที่ข้า','หลบไป ข้าทำเอง']};
const RREP={human:['เงียบน่า ทำงานไป','ข้าไม่สนคำพูดเจ้าหรอก'],demon:['ฮึ ข้าแค่พูดเล่น','อ่อนไหวจังนะ'],beast:['ฮื่ออ…','ข้าได้ยินนะ']};
// ---------------------------------------------------------------- DOM
function css(){if($('w3css'))return;const st=document.createElement('style');st.id='w3css';st.textContent=`
#w3mini{position:fixed;left:max(10px,env(safe-area-inset-left,0px));bottom:calc(74px + env(safe-area-inset-bottom,0px));z-index:22;display:flex;align-items:center;gap:9px;max-width:min(310px,calc(100vw - 24px));padding:7px 10px 7px 9px;border-radius:5px;background:linear-gradient(115deg,#30242d,#211b26 56%,#17131e);border:1px solid #b38856;border-left:3px solid #e6bc74;color:#f8e9d1;font:600 12px/1.3 var(--fh,sans-serif);box-shadow:inset 0 0 0 2px #100c15,inset 0 0 0 3px rgba(241,198,136,.16),0 6px 18px rgba(7,5,12,.84);cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
#w3mini::after{content:"";position:absolute;inset:3px;pointer-events:none;background:linear-gradient(#edc47b,#edc47b) top right/8px 1.5px,linear-gradient(#edc47b,#edc47b) top right/1.5px 8px,linear-gradient(#edc47b,#edc47b) bottom right/8px 1.5px,linear-gradient(#edc47b,#edc47b) bottom right/1.5px 8px;background-repeat:no-repeat;opacity:.58}
#w3mini:active{filter:brightness(1.16);border-color:#f5ce8a}
#w3mini .w3m-ico{width:30px;height:30px;flex:none;display:grid;place-items:center;border-radius:4px;border:1px solid #ba9359;background:radial-gradient(ellipse at 50% 100%,#5e3144,#120e19 90%);box-shadow:inset 0 0 0 1.5px #140f18,0 2px 5px rgba(0,0,0,.55);color:#f1c583}
#w3mini .w3m-ico svg{width:17px;height:17px;display:block}
#w3mini.w3m-work .w3m-ico svg{animation:w3mSpin 9s linear infinite}
#w3mini .w3m-body{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
#w3mini .w3m-top{display:flex;align-items:center;gap:6px;min-width:0}
#w3mini .w3m-nm{font:700 12.5px/1.25 var(--fh,sans-serif);color:#f8e9d1;text-shadow:0 1px 2px #000;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0}
#w3mini .w3m-tag{flex:none;font:700 10.5px/1.2 var(--fb,sans-serif);color:#f1c583;background:rgba(16,12,21,.75);border:1px solid #6b5244;border-radius:3px;padding:1px 5px;white-space:nowrap}
#w3mini .w3m-sub{display:flex;align-items:center;gap:6px;min-width:0;font:600 11px/1.25 var(--fb,sans-serif);color:#d6c6be}
#w3mini .w3m-st{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
#w3mini .w3m-bar{display:inline-block;width:46px;height:5px;background:#0e0b14;border:1px solid #59464e;border-radius:2px;overflow:hidden;flex:none}
#w3mini .w3m-bar i{display:block;height:100%;background:linear-gradient(90deg,#9e2438,#f0c978);transition:width .35s ease}
#w3mini.w3m-alert{border-color:#d88a58;border-left-color:#ffd282;background:linear-gradient(115deg,#5a1d2c,#31111c 58%,#1e0b12);color:#ffefc8;animation:w3mPulse 1.25s infinite}
#w3mini.w3m-alert .w3m-ico{border-color:#f0b868;background:radial-gradient(ellipse at 50% 100%,#9e2438,#1b0a10 90%);color:#ffd98a}
#w3mini.w3m-alert .w3m-st{color:#ffd8a8}
#w3mini.w3m-alert .w3m-tag{border-color:#c86a58;color:#ffe2a6;background:rgba(48,12,20,.85)}
#w3mini.w3m-done{border-color:#cfa058;border-left-color:#84d49c;background:linear-gradient(115deg,#22342c,#16211c 58%,#111618);color:#f5ebda}
#w3mini.w3m-done .w3m-ico{border-color:#c8a45c;background:radial-gradient(ellipse at 50% 100%,#2d6649,#101c16 90%);color:#ffe69e}
#w3mini.w3m-done .w3m-st{color:#b9e4c5}
#w3mini .w3m-x{position:relative;z-index:1;background:linear-gradient(180deg,#2d212b,#18121d);border:1px solid #8a6846;color:#f1c583;border-radius:4px;width:24px;height:24px;line-height:22px;text-align:center;padding:0;font-size:12px;font-weight:700;cursor:pointer;flex:none;box-shadow:inset 0 1px 0 rgba(248,225,178,.16)}
#w3mini .w3m-x:active{background:#52202e;border-color:#f1c583;color:#fff2d4}
html.wide61 body.ss59 #w3mini{left:var(--side61,max(10px,env(safe-area-inset-left,0px)));bottom:var(--gap61,calc(74px + env(safe-area-inset-bottom,0px)))}
@media(min-width:1100px){html:not(.wide61) body.ss59 #w3mini{left:260px;bottom:16px}}
@keyframes w3mPulse{50%{box-shadow:inset 0 0 0 2px #100c15,0 0 0 5px rgba(216,138,88,.34),0 6px 18px rgba(7,5,12,.88)}}
@keyframes w3mSpin{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){#w3mini.w3m-work .w3m-ico svg,#w3mini.w3m-alert{animation:none!important}}
`;document.head.append(st)}
const W3_MIN_ICO='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2.5" width="12" height="11" rx="1.5" opacity=".82"/><path d="M5 10.5h6M8 4.8v4.1M6.2 7.2 8 9l1.8-1.8"/></svg>';
const W3_PORTAL_ICO='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7.2" stroke-dasharray="6 3.5" opacity=".78"/><path d="M10 3.4a6.6 6.6 0 0 1 5.6 9.9M10 16.6a6.6 6.6 0 0 1-5.6-9.9"/><circle cx="10" cy="10" r="2.2" fill="currentColor" stroke="none"/></svg>';
const W3_ALERT_ICO='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2.6 17.4 10 10 17.4 2.6 10Z" fill="rgba(168,36,54,.35)"/><path d="M10 6.4v4.4M10 13.7h.01"/></svg>';
const W3_DONE_ICO='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2.5 17.5 10 10 17.5 2.5 10Z" opacity=".48"/><path d="M6.4 10.3 9 12.9 14 7.4"/></svg>';
function el(){let o=$('w3');if(o)return o;css();o=document.createElement('div');o.id='w3';o.hidden=true;
 o.innerHTML=UI.shell()
 document.body.append(o);cv=$('w3c');cx=cv.getContext('2d');bind();return o}
function size(){if(!cv)return;DPR=Math.min(2,G.devicePixelRatio||1);const r=cv.getBoundingClientRect(),w=Math.max(200,Math.round(r.width*DPR)),h=Math.max(200,Math.round(r.height*DPR));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}}
// มุมกล้อง: 1 หน่วยโลก = k พิกเซล
const K=()=>Math.min(cv.width/380,cv.height/345)*ST.z;
function clampCam(){const k=K(),hw=cv.width/2/k,hh=cv.height/2/k;ST.cx=cl(ST.cx,Math.min(hw,WW/2),Math.max(WW-hw,WW/2));ST.cy=cl(ST.cy,Math.min(hh-60,WH/2),Math.max(WH-hh+120,WH/2))}
const toW=(px,py)=>{const k=K();return[(px*DPR-cv.width/2)/k+ST.cx,(py*DPR-cv.height/2)/k+ST.cy]};
function bind(){const P=new Map();ST.clearPointers=()=>{P.clear();st=null;moved=0};let st=null,moved=0;
 cv.addEventListener('pointerdown',e=>{P.set(e.pointerId,{x:e.clientX,y:e.clientY});moved=0;if(P.size===1)st={x:e.clientX,y:e.clientY,cx:ST.cx,cy:ST.cy};else if(P.size===2){const a=[...P.values()];st={d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y),z:ST.z}}});
 addEventListener('pointermove',e=>{if(!ST.on||!P.has(e.pointerId)||!st)return;P.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(P.size===1&&st.d==null){const dx=e.clientX-st.x,dy=e.clientY-st.y;if(!moved&&Math.hypot(dx,dy)<7)return;moved=1;ST.follow=0;const k=K()/DPR;ST.cx=st.cx-dx/k;ST.cy=st.cy-dy/k;clampCam()}
  else if(P.size===2&&st.d){const a=[...P.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);moved=1;manual=true;ST.follow=0;ST.z=cl(st.z*d/st.d,.32,2.6);clampCam()}},{passive:true});
 const up=e=>{if(!P.has(e.pointerId))return;P.delete(e.pointerId);if(!P.size){if(!moved&&st&&st.d==null){const r=cv.getBoundingClientRect();tapAt(...toW(e.clientX-r.left,e.clientY-r.top))}st=null}else{const a=[...P.values()][0];st={x:a.x,y:a.y,cx:ST.cx,cy:ST.cy}}};
 addEventListener('pointerup',up);addEventListener('pointercancel',up);
 cv.addEventListener('wheel',e=>{e.preventDefault();manual=true;ST.z=cl(ST.z*(e.deltaY<0?1.12:1/1.12),.32,2.6);clampCam()},{passive:false});
 addEventListener('resize',()=>{if(ST.on){size();clampCam()}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(isActive()){ST.bgHidAt=performance.now()}}else if(ST.bgHidAt){const dtHid=Math.max(0,performance.now()-ST.bgHidAt);ST.bgHidAt=0;const J=ST.J;if(J&&(J.ph==='work'||J.ph==='appr')){J.pause=(J.pause||0)+dtHid;if(J.tick)J.tick+=dtHid;if(J.amb)J.amb+=dtHid;if(J.talk)J.talk+=dtHid}ST.last=performance.now();ST.bgLast=ST.last}});addEventListener('pagehide',()=>{if(ST.on||ST.bg)leaveCut('ออกจากหน้าจอ')})}
// ---------------------------------------------------------------- ทีมบนแมพ
function team(){try{return wteam().filter(h=>S.h.includes(h))}catch(e){return[]}}
function repeatLeft(id,tm=team()){const n=NBY[id];if(!n||!tm.length||tm.some(h=>!S.h.includes(h)||h.dead||h.bx||hasSts(h,'exhausted')||G.SSRET?.left(h,'warp')))return 0;const q=Math.min(...tm.map(h=>Math.max(0,WQ-wTrips(h))));return n.act==='boss'?Math.min(q,Math.max(0,bLeft(id))):q}
function sameParty(tm,r){return tm.length===r.ids.length&&tm.every((h,i)=>h.id===r.ids[i])}
function repeatOff(why){if(!ST.repeat)return;ST.repeat=null;if(why)toast(tr(why));if(ST.bg&&!isActive()&&!ST.bot){ST.bgDone=1;stopBg();renderMini()}if(ST.on)panel()}
function repeatStart(id){
 if(ST.repeat?.id===id){repeatOff('repeatStopped');return}
 if(!ST.on||ST.loading||!NBY[id]||!local(NBY[id])||isActive()&&ST.J.id!==id)return
 const tm=team(),left=repeatLeft(id,tm);if(!left){toast(tr('repeatEmpty'));return}
 if(fit(NBY[id],tm).rr<1){toast(tr('repeatUnsafe'));return}
 ST.bot=0;ST.repeat={id,day:wdR(),ids:tm.map(h=>h.id)};if(!isActive()){
  ST.arm='';start(id,true);if(!isActive())repeatOff('repeatStopped')
 }else panel()
}
function repeatTick(now){
 const r=ST.repeat;if(!r)return;
 if(wdR()!==r.day||!sameParty(team(),r)){repeatOff('repeatStopped');return}
 if(isActive())return;if(ST.J&&!ST.J.ok){repeatOff('repeatStopped');return}
 if(!repeatLeft(r.id)){repeatOff('repeatEmpty');return}
 if(fit(NBY[r.id],team()).rr<1){repeatOff('repeatUnsafe');return}
 if(otherBusy()||B||ST.J&&now-(ST.J.finished||0)<1200)return
 ST.arm='';start(r.id,true);if(!isActive())repeatOff('repeatStopped')
}
function payFatigue(J,n,tm=J.tm){if(J.fatiguePaid)return '';J.fatiguePaid=1;return warpFatigue(tm,n.act==='hunt'?'hunt':n.act==='mine'?'mine':'farm')}
function syncTeam(){const tm=team(),old=ST.T;ST.T=tm.map((h,i)=>{const o=old.find(t=>t.h===h);if(o)return o;const b=WD.nodes[ST.at]||WD.nodes.portal;let x=b[0]+(i-1)*24,y=b[1]+6+(i%2)*4;if(!WarpMap.safe(x,y)){x=b[0];y=b[1]}return{h,x,y,dir:1,path:null,pi:0,role:i,sw:0,kneel:0,ph:R01(),carry:0}})}
// ---------------------------------------------------------------- 1.82 เฟส 7: NPC วาร์ป + สัตว์เดิน/พุ่มไม้บนแมพ
// NPC: ทำงานเฉพาะตอนเปิดหน้าวาร์ป · เลือกจุดที่ทีมผ่านเกณฑ์ (ไม่เข้าบอส ไม่ตกปลา) ตามของที่ขาด · คลังอาหารน้อย = เน้นวัตถุดิบอาหาร/น้ำจืด
function botNeed(k){const M=(S.mats||{})[k]|0,mt=(PM().MATS||{})[k]||{};let w=1/(1+M/12);try{const T=G.ND7?ND7.tot():{f:99,d:99},n=act().length;if((mt.cat==='ing'||k==='fwater')&&(T.f<n*2||T.d<n*2))w*=3}catch(e){}return w}
function botPick(){const tm=team();if(!tm.length||tm.some(h=>G.SSRET?.left(h,'warp')))return null;let best=null,bs=0;const rk=warpRisk(tm);if(rk.ex.length||rk.over.length)return null;
 for(const n of visible()){if(n.act==='boss'||n.act==='fish')continue;const l=L(n.id);if(!l||!l.dr||!repeatLeft(n.id,tm))continue;const F=fit(n,tm);if(F.rr<1)continue;let sc=0;for(const[k,a,b,ch]of l.dr)sc+=ch*(a+b)/2*botNeed(k);sc*=.9+R01()*.2;if(sc>bs){bs=sc;best=n.id}}return best}
let botW=0;
function botTick(dt){if(!ST.bot||ST.repeat)return;const J=ST.J;if(B||(J&&J.ph!=='done')){botW=0;return}botW+=dt;if(botW<4)return;botW=0;const id=botPick();if(!id){ST.bot=0;toast('NPC หยุด: ไม่มีจุดที่ทีมผ่านเกณฑ์ หรือมีฮีโร่อ่อนล้า');panel();return}ST.arm='';start(id,true);if(ST.J&&ST.J.id===id)jlog('NPC เลือกที่นี่ ('+(L(id)||{}).n+')')}
ST.botT=()=>{if(!ST.bot)repeatOff();ST.bot=ST.bot?0:1;botW=3;toast(ST.bot?'เปิด NPC: ทีมจะเลือกจุดทำงานเองตามของที่ขาด (ไม่ตีบอส) · ออกจากหน้าวาร์ป = หยุด':'ปิด NPC แล้ว');panel()};
// สัตว์เดิน + พุ่มไม้/สมุนไพร
const RLOOT={deer:{meat:[1,2],hide:[0,1]},boar:{meat:[2,3],hide:[1,1]},rab:{meat:[1,1]}},BLOOT={berry:{veg:[1,2]},herb:{herb:[1,2],moonf:[0,1]},spring:{fwater:[1,3]}};
let roamT=0;
function roamGive(o,x,y){for(const k in o){const v=o[k];if(v<=0)continue;if(ST.J&&ST.J.got){ST.J.got[k]=(ST.J.got[k]||0)+v}try{PXEC.add(k,v)}catch(e){try{S.mats[k]=(S.mats[k]||0)+v}catch(x){}}ST.POP.push({x:x+ri(-6,6),y:y-14,t0:performance.now(),k,v,tx:`+${v} ${mt(k)}`,rare:0})}}
const rr2=r=>r[0]+Math.floor(R01()*(r[1]-r[0]+1));
function roamTick(dt){if(!ST.on||ST.zone!=="inner")return;roamT-=dt;ST.BU=ST.BU||[];const inner=NODES.filter(n=>n.band==='inner'&&n.act!=='boss');
 if(roamT<=0&&inner.length){roamT=6+R01()*6;const live=ST.CRIT.filter(c=>c.roam&&!c.dead).length;if(live<6){const n=pick(inner),a=R01()*6.283,r=90+R01()*80;ST.CRIT.push({roam:1,x:cl(n.p[0]+Math.cos(a)*r,30,WW-30),y:n.p[1]+Math.sin(a)*r*.6,vx:(R01()-.5)*16,vy:(R01()-.5)*8,t:0,dead:0,f:3,k:pick(['rab','rab','deer','boar'])})}
  if(ST.BU.length<5){const n=pick(inner),a=R01()*6.283,r=70+R01()*90;ST.BU.push({x:cl(n.p[0]+Math.cos(a)*r,30,WW-30),y:n.p[1]+Math.sin(a)*r*.6,k:pick(['berry','berry','herb','spring']),t:0})}}
 for(const a of [...ST.CRIT,...ST.BU])if(!WarpMap.safe(a.x,a.y)){
 for(let r=8;r<=128;r+=8){let found=false;for(let d=0;d<6;d++){let x=a.x+Math.cos(d)*r,y=a.y+Math.sin(d)*r;if(WarpMap.safe(x,y)){a.x=x;a.y=y;found=true;break}}if(found)break}}
 for(const c of ST.CRIT){if(!c.roam||c.dead)continue;if(R01()<dt*.3){c.vx=(R01()-.5)*18;c.vy=(R01()-.5)*8}
  for(const t of ST.T){if(Math.hypot(t.x-c.x,t.y-c.y)<46){c.dead=1;c.f=1.5;const o={};for(const k in RLOOT[c.k])o[k]=rr2(RLOOT[c.k][k]);roamGive(o,c.x,c.y);burst(c.x,c.y-4,'#c84a3a',8);if(R01()<.4)say(t,pick(['ได้มื้อเย็นแล้ว!','จับได้!','เนื้อสดๆ เลย']),0);break}}}
 ST.BU=ST.BU.filter(b=>{b.t+=dt;for(const t of ST.T){if(Math.hypot(t.x-b.x,t.y-b.y)<34){const o={};for(const k in BLOOT[b.k])o[k]=rr2(BLOOT[b.k][k]);roamGive(o,b.x,b.y);return false}}return b.t<240})}
function drawBush(b,now){const c=cx,x=Math.round(b.x),y=Math.round(b.y);c.save();c.fillStyle='#0004';c.beginPath();c.ellipse(x,y,6,2,0,0,7);c.fill();
 if(WarpMap.gatherProp?.(c,b.k,x,y,now)){c.restore();return}
 if(b.k==='spring'){c.fillStyle='#3a6a9a';c.beginPath();c.ellipse(x,y-1,6,2.5,0,0,7);c.fill();c.fillStyle='#a8d8ff';c.fillRect(x-2,y-2,3,1);if(((now/300)|0)%2)c.fillRect(x+1,y-3,1,1)}
 else{c.fillStyle=b.k==='herb'?'#3a8a4a':'#2a5a2a';c.beginPath();c.arc(x-2,y-3,3,0,7);c.arc(x+2,y-3,3,0,7);c.arc(x,y-5,3,0,7);c.fill();c.fillStyle=b.k==='herb'?'#a8f0a0':'#c8303a';c.fillRect(x-2,y-5,1,1);c.fillRect(x+1,y-4,1,1);c.fillRect(x,y-7,1,1)}c.restore()}
// ---------------------------------------------------------------- มอนสเตอร์เดินสุ่ม
const SPC={};function speciesOf(n){const l=L(n.id)||{};if(l.mon)return l.mon.map(m=>[m[0],m[1],m[2]||l.col]);const A=(G.WSC_AMB&&WSC_AMB[n.id]);if(A)return A[1].map(x=>[x[0],x[1],l.col||'#8a6aa8']);return[['สัตว์ประหลาดมิติ','wolf',l.col||'#8a6aa8']]}
function spawnMons(){ST.M=[];for(const n of visible()){const sp=speciesOf(n),c=n.act==='boss'?3:2;for(let i=0;i<c;i++){const a=R01()*6.283,r=70+R01()*60,ax=cl(n.p[0]+Math.cos(a)*r,30,WW-30),ay=n.p[1]+Math.sin(a)*r*.7,s=pick(sp);
 let x=ax,y=ay;if(!WarpMap.safe(x,y)){x=n.p[0]+(i-1)*40;y=n.p[1]+22}
 ST.M.push({n:s[0],sh:s[1],col:s[2],kind:'n',x,y,ax:x,ay:y,tx:x,ty:y,wt:R01()*3,hit:0,dir:-1,band:n.band})}}}
// ---------------------------------------------------------------- เปิด / ปิด
function miniEl(){let m=$('w3mini');if(m)return m;css();m=document.createElement('div');m.id='w3mini';m.hidden=true;m.tabIndex=0;m.setAttribute('role','button');m.setAttribute('aria-label',tr('more'));m.onkeydown=e=>{if(e.key==='Enter'&&e.target===m)restore()};m.onclick=e=>{if(e.target&&e.target.classList&&e.target.classList.contains('w3m-x')){e.stopPropagation();dismissMini();return}restore()};document.body.append(m);return m}
function hideMini(){const m=$('w3mini');if(m)m.hidden=true}
function dismissMini(){hideMini();if(!isActive()){stopBg();ST.bg=0;ST.bgDone=0;ST.J=null}}
function renderMini(){const m=miniEl();if(ST.on||(typeof scr!=='undefined'&&scr!=='game')||(!ST.bg&&!ST.bgDone)||!ST.J){m.hidden=true;return}
 const J=ST.J,l=L(J.id)||{},gotN=Object.values(J.got||{}).reduce((a,b)=>a+b,0);
 const pr=(J.ph==='work'||J.ph==='appr')?cl(J.el/Math.max(1,J.dur),0,1):J.ph==='done'?1:0;
 const nm=G.I18N?.t(l.n)||l.n||tr('title');
 let mode='work',cls='w3m-work',ico=W3_PORTAL_ICO,tag=gotN>0?`+${gotN}`:tr('warpShort'),sub='',showBar=0,showX=0;
 if(J.ph==='wait_bt'){mode='alert';cls='w3m-alert';ico=W3_ALERT_ICO;tag=J.pendBoss?tr('boss'):tr('raidTag');sub=tr('fightNow')}
 else if(J.ph==='done'){mode='done';cls='w3m-done';ico=W3_DONE_ICO;tag=`${gotN} ${tr("pieces")}`;sub=tr('finished');showX=1}
 else if(J.ph==='walk'||J.ph==='settle'){sub=tr('travelling')}
 else if(J.ph==='appr'){tag=tr('nest');sub=`${tr("towards")} ${fmtT(Math.max(0,J.dur-J.el))}`;showBar=1}
 else{sub=`${tr("remaining")} ${fmtT(Math.max(0,J.dur-J.el))}`;showBar=1}
 if(m.dataset.mode!==mode){
  m.dataset.mode=mode;
  m.className=cls;
  m.innerHTML=`<span class="w3m-ico">${ico}</span><span class="w3m-body"><span class="w3m-top"><span class="w3m-nm"></span><span class="w3m-tag"></span></span><span class="w3m-sub"><span class="w3m-st"></span><span class="w3m-bar" hidden><i></i></span></span></span>${showX?'<button type="button" class="w3m-x" aria-label="'+tr("dismiss")+'" >✕</button>':''}`;
 }
 const nmEl=m.querySelector('.w3m-nm'),tagEl=m.querySelector('.w3m-tag'),stEl=m.querySelector('.w3m-st'),barEl=m.querySelector('.w3m-bar');
 if(nmEl)nmEl.textContent=nm;
 if(tagEl)tagEl.textContent=tag;
 if(stEl)stEl.textContent=sub;
 if(barEl){barEl.hidden=!showBar;const f=barEl.firstElementChild;if(f)f.style.width=`${(pr*100).toFixed(0)}%`}
 m.hidden=false}
let bgPT=0;
function stopBg(){if(ST.bgIv){clearInterval(ST.bgIv);ST.bgIv=0}}
function startBg(){stopBg();ST.bgLast=performance.now();bgPT=0;ST.bgIv=setInterval(()=>{
 if(!ST.bg||ST.on){stopBg();return}
 // A reward/purchase transaction pauses the game for a durable save; it
 // must not cancel an existing background warp assignment or free its quota.
 if(typeof scr!=='undefined'&&['reward-claim','market-purchase','online-purchase','inv-defense'].includes(scr)){
  const now=performance.now(),elapsed=Math.max(0,now-ST.bgLast);ST.bgLast=now;
  const J=ST.J;if(!document.hidden&&J&&(J.ph==='work'||J.ph==='appr')){J.pause=(J.pause||0)+elapsed;if(J.tick)J.tick+=elapsed;if(J.amb)J.amb+=elapsed;if(J.talk)J.talk+=elapsed}
  return;
 }
 if(typeof scr!=='undefined'&&scr!=='game'){reset();return}
 if(document.hidden){ST.bgLast=performance.now();return}
 const now=performance.now();let rem=Math.min(.5,Math.max(0,(now-ST.bgLast)/1000));ST.bgLast=now;
 try{while(rem>0){const s=Math.min(.05,rem);update(s,now);rem-=s}}catch(e){console.warn('w3bg',e)}
 if(now-bgPT>=900){bgPT=now;renderMini()}
 if(!isActive()&&!ST.bot&&!ST.repeat){stopBg();renderMini()}
},250);renderMini()}
function open(){if(ST.on||scr!=='game')return;
 if(otherBusy())return toast('รอให้การต่อสู้ปัจจุบันจบก่อนจึงเข้ามิติวาร์ปได้');
 const resuming=isActive()||(ST.bgDone&&ST.J);
 stopBg();ST.bg=0;hideMini();clearCloseArm();
 el().hidden=false;ST.on=1;syncCloseBtn();ST.pm=S.w3min?1:0;ST.lsel=ST.sel;size();
 try{WP.on=1;WP.ph=(ST.J&&ST.J.ph==='battle')?'battle':'idle'}catch(e){}
 if(!resuming)clearMap();
 if(resuming){UI.clear();
  ST.T=ST.T.filter(t=>t&&t.h&&S.h.includes(t.h));
  if(!ST.T.length)syncTeam();
  ST.sel=ST.J?ST.J.id:null;ST.follow=1;ST.bgDone=0;
  if(ST.T[0]){ST.cx=ST.T[0].x;ST.cy=ST.T[0].y;clampCam()}
  panel();hud();
  if(ST.J&&ST.J.ph==='wait_bt'){
   const J=ST.J,isBoss=!!J.pendBoss,now=performance.now(),dtW=Math.max(0,now-(J.bt0||now));
   J.pause=(J.pause||0)+dtW;if(J.tick)J.tick+=dtW;if(J.amb)J.amb+=dtW;if(J.talk)J.talk+=dtW;
   J.pendBoss=0;J.ph='wait_bt_go';
   setTimeout(()=>{if(ST.on&&ST.J===J&&J.ph==='wait_bt_go'){if(typeof B!=='undefined'&&B&&B.ph==='end'){B=null;try{btUI()}catch(e){}}J.ph=isBoss?'appr':'work';ambush(isBoss)}},160);
  }
 }else{
  ST.bgDone=0;ST.at='portal';ST.J=null;ST.T=[];const p=WD.nodes.portal;ST.cx=p[0];ST.cy=p[1]-120;ST.z=.9;ST.follow=1;clampCam();ST.sel=null;panel();hud();
 }
 if(!ST.raf){ST.last=performance.now();ST.raf=requestAnimationFrame(loop)}
 if(!S.w3tut){S.w3tut=1;try{save()}catch(e){}}}
function restore(){open()}
function minimize(silent){
 if(ST.J?.ph==='wait_bt_go')return;if(typeof B!=='undefined'&&B&&B.mode==='warp'&&B.ph!=='end')return toast('รอการต่อสู้ในมิติวาร์ปจบก่อน');
 if(!isActive()){close();return}
 ST.clearPointers?.();clearCloseArm();ST.on=0;ST.bg=1;ST.bgDone=0;
 const o=$('w3');if(o)o.hidden=true;
 if(ST.raf){cancelAnimationFrame(ST.raf);ST.raf=0}
 if(cv){cv.width=0;cv.height=0}
 try{WP.on=0;WP.ph='idle'}catch(e){}
 startBg();
 try{refresh()}catch(e){}
 if(!silent)toast(tr('bgToast'))}
function syncCloseBtn(){const b=$('w3x');if(!b)return;const arm=ST.armClose===1&&isActive();b.classList.toggle('w3arm',arm);b.textContent=arm?'ยืนยันออก':'×';b.setAttribute('aria-label',arm?'ยืนยันถอนตัวและออก':'ออก')}
function clearCloseArm(){if(ST.armCloseT){clearTimeout(ST.armCloseT);ST.armCloseT=0}ST.armClose=0;syncCloseBtn()}
function skipCloseLoad(){if(!ST.on)return true;if(typeof B!=='undefined'&&B&&B.mode==='warp'&&B.ph!=='end')return true;if(isActive()&&ST.armClose!==1)return true;return false}
async function close(force){if(typeof B!=='undefined'&&B&&B.mode==='warp'&&B.ph!=='end')return toast('รอการต่อสู้จบก่อน');if(ST.J&&(ST.J.ph==='battle'||ST.J.ph==='alert'))return toast('ออกจากสนามรบด้วยปุ่มถอนตัว');if(ST.J&&ST.J.ph!=='done'){const J=ST.J;if(G.SSRET){if(!(await G.SSRET.ask('warp',J.tm))||ST.J!==J||['done','battle','alert'].includes(J.ph)||!G.SSRET.apply('warp',J.tm))return}else if(!force&&ST.armClose!==1){clearCloseArm();ST.armClose=1;syncCloseBtn();ST.armCloseT=setTimeout(()=>{ST.armCloseT=0;ST.armClose=0;syncCloseBtn()},4500);return toast('ทีมกำลังทำงานอยู่ — แตะพับจอหรือยืนยันออก')}ST.bot=0;clearCloseArm();endJob('ถอนตัวกลับล็อบบี้',0)}else{clearCloseArm()}ST.bot=0;
 stopBg();ST.bg=0;ST.bgDone=0;hideMini();ST.on=0;const o=$('w3');if(o)o.hidden=true;if(ST.raf){cancelAnimationFrame(ST.raf);ST.raf=0}if(cv){cv.width=0;cv.height=0}const _wp=$('w3p');if(_wp)_wp.innerHTML='';try{WP.on=0;WP.ph='enter'}catch(e){}ST.J=null;clearMap();try{refresh()}catch(e){}}
function reset(){ST.hold=0;clearCloseArm();stopBg();if(ST.raf){cancelAnimationFrame(ST.raf);ST.raf=0}ST.on=0;ST.bg=0;ST.bgDone=0;ST.bgHidAt=0;ST.bot=0;ST.J=null;clearMap();cacheCam={};ST.T=[];hideMini();const o=$('w3');if(o)o.hidden=true;if(cv){cv.width=0;cv.height=0}const _wp=$('w3p');if(_wp)_wp.innerHTML='';try{WP.on=0;WP.ph='enter'}catch(e){}}
function leaveCut(why){if(ST.J&&ST.J.ph!=='done'&&!(B&&B.mode==='warp'))endJob(why,0)}
// ---------------------------------------------------------------- งาน
function start(id,auto=false){if(auto?G.SSFW41?.pending?.():G.SSFW41?.guard?.()===false)return;if((!ST.on&&!(auto&&ST.bg&&(ST.bot||ST.repeat)))||ST.loading||!ST.zone||!NBY[id]||!local(NBY[id]))return;const n=NBY[id],l=L(id),tm=team();if(!n||!l)return;if(!tm.length)return toast(tr('noTeam'));if(G.SSRET&&G.SSRET.block('warp',tm))return;if(ST.J&&ST.J.ph!=='done')return toast('ทีมกำลังทำงานอยู่');if(B&&B.ph==='end'&&B.mode==='warp'){B=null;try{btUI()}catch(e){}}if(B)return toast('กำลังต่อสู้อยู่');
 if(n.act==='boss'&&bLeft(id)<=0)return toast(`${l.n}: วันนี้ล่าครบ ${bQ(id)} ครั้งแล้ว รอวันใหม่`);
 const F=fit(n,tm),rk=warpRisk(tm);if(auto&&(!repeatLeft(id,tm)||F.rr<1))return;if(!auto&&ST.repeat&&ST.repeat.id!==id)repeatOff();if((F.rr<1||rk.ex.length)&&ST.arm!==id){ST.arm=id;panel();return toast(rk.ex.length?`${rk.ex.map(h=>h.n).join(', ')} อ่อนล้า (เสี่ยงตาย 12%–60%) แนะนำสลับฮีโร่หรือพักให้หายก่อน — แตะอีกครั้งเพื่อยืนยัน`:'ATK/DEF ทีมต่ำกว่าเกณฑ์ เข้าได้แต่มอนสเตอร์จะบุกบ่อยและแรงขึ้น อาจมีคนตาย — แตะอีกครั้งเพื่อยืนยัน')}ST.arm='';
 CA.t=0;syncTeam();if(!walkTo(id))return toast(tr('noPath'));
 ST.J={id,ph:'walk',tm,F,got:{},t0:0,dur:durMin(n)*60000,el:0,tick:0,amb:0,nAmb:0,log:[],em:elMatch(n,tm)};ST.follow=1;ST.sel=id;ST.bgDone=0;
 let charged=false;if(!rk.ex.length&&!rk.over.length){payFatigue(ST.J,n,tm);charged=true}
 if(n.act==='boss'){const q=bq();q.n[id]=(q.n[id]|0)+1;charged=true}if(charged)try{save()}catch(e){}
 say(ST.T[0],pick(['ไปกันเลย!','ตามข้ามา','ออกเดินทาง!','เตรียมของให้พร้อมนะ']),0);panel();hud()}
function jlog(t){const J=ST.J;if(!J)return;J.log.unshift(t);J.log.length=Math.min(5,J.log.length)}
function lootRoll(l,mul){const o={},hm=ST.J?hiDropMul(NBY[ST.J.id]):1;mul*=(ST.J?anV(ST.J.id,'loot',1):1)*(G.COLB?G.COLB('mat'):1);for(const[k,a,b,ch]of l.dr){let p;try{p=DB().dropCh(ch)}catch(e){p=ch*.25}if(ch<.1)p*=.15;else if(ch<.3)p*=.35;p*=hm;if(R01()<Math.min(1,p*mul))o[k]=(o[k]||0)+Math.max(1,Math.round((a+R01()*(b-a))*Math.max(.6,Math.min(1.4,mul))))}return o}
function give(o,at){const L2=[];const n=NBY[ST.J.id],l=L(ST.J.id);for(const k in o){const v=Math.round(o[k]);if(v<=0)continue;try{PXEC.add(k,v)}catch(e){}ST.J.got[k]=(ST.J.got[k]||0)+v;L2.push(k);
  const M=(PM().MATS||{})[k]||{},rare=(l.dr.find(d=>d[0]===k)||[0,0,0,1])[3]<.3;if(ST.on)ST.POP.push({x:at[0]+ri(-6,6),y:at[1]-14,t0:performance.now(),k,v,tx:`+${v} ${M.n||k}`,rare});
  if(rare){if(ST.on)burst(at[0],at[1]-10,'#ffd27a',18);const h=pick(ST.T);if(h)say(h,pick(TALK.rare),1);jlog(`ได้ของหายาก ${M.n||k}!`)}}
 return L2}
function tickWork(J,n,l){const mul=(1+.05*J.em)*(1+ST.T.reduce((s,t)=>s+(t.h.sk==='scout'?.1:0),0))*(J.F.rr<1?Math.max(.5,J.F.rr):1);const o=lootRoll(l,mul);const at=n.ld;give(o,at);
 const xp=Math.round((4+floorOf(n)*.25)*anV(n.id,'xp',1));for(const t of ST.T)try{gainXp(t.h,xp)}catch(e){}}
function endJob(why,ok){const J=ST.J;if(!J||J.ph==='done')return;$('w3')?.classList.remove('wrCombat');J.finished=performance.now();ST.pm=0;for(let t of ST.T){t.path=null;t.goHome=0;t.mv=0;t.anim=null}clearCloseArm();const n=NBY[J.id],l=L(J.id);const fatigue=payFatigue(J,n);if(fatigue)why+=' · '+fatigue;J.ph='done';J.end=why;J.ok=ok;if(!ok)repeatOff();
 const items=Object.entries(J.got).map(([k,v])=>`${((PM().MATS||{})[k]||{}).n||k}×${v}`).join(' ');
 const m=`${tr("title")} · ${l.n}: ${why}${items?' · ได้ '+items:' · ไม่ได้อะไรติดมือ'}`;log(m);if(ok||J.boss||J.nAmb){try{dc('warp')}catch(e){}try{dc('wch')}catch(e){}}if(ok)try{window.RQ12&&RQ12('wfull')}catch(e){}try{hdr()}catch(e){}try{save()}catch(e){}ST.at=J.id;
 try{if(G.BONDadd)G.BONDadd(ST.T.map(t=>t.h),ok?4:2)}catch(e){}
 for(const t of ST.T){t.sw=0;t.kneel=0;t.carry=0}
 if(ST.bg){ST.bgDone=1;if(!ST.bot&&!ST.repeat)stopBg();renderMini();try{toast(`${tr("title")} (${l.n}): ${why}`)}catch(e){}try{if(!otherBusy()&&typeof refresh==='function')refresh()}catch(e){}}
 else{panel();hud()}}
// มอนสเตอร์บุก (ตัดเข้าฉากต่อสู้)
function ambush(boss){const J=ST.J,n=NBY[J.id],l=L(J.id),tm=(J.tm||[]).filter(h=>S.h.includes(h)&&!h.dead);if(!tm.length)return endJob('ทีมไม่เหลือใคร',0);
 if(!ST.on||ST.bg||otherBusy()){J.ph='wait_bt';J.pendBoss=!!boss;J.bt0=performance.now();jlog(boss?'ถึงรังบอสแล้ว! รอเข้ามิติวาร์ปเพื่อสู้บอส':'มอนสเตอร์บุก! รอเข้ามิติวาร์ปเพื่อเข้าสู้');renderMini();try{toast(boss?`มิติวาร์ป (${l.n}): ถึงรังบอสแล้ว! แตะป้ายมิติวาร์ปเพื่อเข้าสู้`:`มิติวาร์ป (${l.n}): มอนสเตอร์บุก! แตะป้ายมิติวาร์ปเพื่อเข้าสู้`)}catch(e){}return}
 const sp=speciesOf(n),deficit=Math.max(0,1-J.F.rr),e=need(n)*(boss?1.05*anV(n.id,'boss',1):.85+R01()*.25)*(1+deficit*.6),W2=[];
 const nw=boss?3:2;for(let i=0;i<nw;i++){const U=[],k=boss&&i===nw-1;const cnt=k?1:2+(R01()*2|0);for(let j=0;j<cnt;j++)U.push(mkUnit(pick(sp),'n',e*HPK/nw/cnt*(k?.5:1),e/ATKK/cnt*(k?.6:1)));
  if(k){const bs=l.boss||[`เจ้าแห่ง${l.n}`,sp[1%sp.length][1],l.col||sp[0][2]];U.push(mkUnit(bs,'boss',e*HPK/nw*1.4,e/ATKK*.75))}else if(!boss&&i===nw-1&&(l.rk||1)>=3)U.push(mkUnit([`จ่าฝูง${sp[0][0]}`,sp[0][1],sp[0][2]],'mini',e*HPK/nw*.6,e/ATKK*.45));W2.push(U)}
 const th=[l.n,l.env||(G.WSC_AMB&&WSC_AMB[n.id]&&WSC_AMB[n.id][0])||'thorns',['#120c22','#3a2a58'],'#2a2433',sp,[`จ่าฝูง${sp[0][0]}`,sp[0][1],sp[0][2]],l.boss||[`เจ้าแห่ง${l.n}`,sp[1%sp.length][1],sp[0][2]],[['','',''],['','',''],['','','']]];
 J.ph='battle';$('w3').classList.add('wrCombat');panel();J.bt0=performance.now();J.nAmb++;try{WP.ph='battle'}catch(x){}
 newBattle({mode:'warp',warpInline:true,onFieldError:()=>{if(ST.J!==J||J.ph!=='battle')return;J.nAmb=Math.max(0,J.nAmb-1);J.ph='wait_bt';J.pendBoss=!!boss;ST.pm=0;ST.M=ST.M.filter(m=>!m.raid);ST.holdField(false);$('w3')?.classList.remove('wrCombat');panel();toast(tr('retry'))},th,f:floorOf(n),welx:elN(n),waves:W2,title:boss?`${l.n}`:'มอนสเตอร์บุก!',team:tm,onEnd:(win,result)=>{try{WP.ph='idle'}catch(x){}const J2=ST.J;if(!J2||J2!==J||J.ph!=="battle")return;$('w3')?.classList.remove('wrCombat');J.pause=(J.pause||0)+(performance.now()-J.bt0);
  if(Array.isArray(result?.warpPositions))for(const t of ST.T){const a=result.warpPositions.find(a=>a.id===t.h.id);if(a&&!a.ko&&WarpMap.safe(a.x,a.y)){t.x=a.x;t.y=a.y}}
  if(boss){if(win){const o={},hm=hiDropMul(n),RN=anOf(n.id)&&anOf(n.id).bl?(R01()<.5?4:5):3,cb=G.COLB?G.COLB('mat'):1;for(let r=0;r<RN;r++)for(const[k,a1,b1,ch]of l.dr){let p;try{p=DB().dropCh(ch)}catch(x){p=ch*.25}p*=hm;if(R01()<Math.min(1,p*1.6*cb))o[k]=(o[k]||0)+Math.max(1,Math.round(a1+R01()*(b1-a1)))}if(!Object.keys(o).length){const d0=l.dr.slice().sort((a,b)=>b[3]-a[3])[0];o[d0[0]]=ri(d0[1],d0[2])}try{G.P5boss&&G.P5boss(n,o)}catch(x){}give(o,n.ld);try{gain({gold:200+floorOf(n)*20})}catch(x){}for(const t of ST.T)try{gainXp(t.h,(40+floorOf(n))*anV(n.id,'xp',1))}catch(x){}
    const ft=payFatigue(J,n,tm);J.boss='win';ST.T.forEach(t=>say(t,pick(['ชนะแล้ว!!','มันล้มแล้ว!','เราทำได้!']),0));endJob(`โค่นบอสสำเร็จ!${ft?' · '+ft:''}`,1)}
   else{const x=hurt(tm,J,1.4);const ft=payFatigue(J,n,tm);endJob(`พ่ายแพ้บอส ถอยกลับ${x?' · '+x:''}${ft?' · '+ft:''}`,0)}return}
  if(win){const o=lootRoll(l,.8);give(o,n.ld);const h=pick(ST.T);if(h)say(h,pick(TALK.win),1);jlog('⚔️ ขับไล่มอนสเตอร์ที่บุกได้');returnToWork(J,n);panel()}
  else{const x=hurt(tm,J,1);endJob(`แพ้มอนสเตอร์ที่บุก ต้องถอยกลับ${x?' · '+x:''}`,0)}}});
 try{btLine(boss?`${l.n}: ${l.boss?l.boss[0]:'เจ้าถิ่น'}ปรากฏตัว!`:`${l.n}: ${sp[0][0]}และพวกพ้องกระโจนออกมา!`);sfx('ev')}catch(x){}}
function returnToWork(J,n){
 const sp=spotsAt(n.id);let walking=false;
 for(let i=0;i<ST.T.length;i++){const t=ST.T[i],target=sp[i%sp.length],r=WarpMap.path([t.x,t.y],target);t.anim=null;t.carry=0;if(r&&r.length>1&&Math.hypot(t.x-target[0],t.y-target[1])>2){t.path=r;t.d=0;t.pi=0;t.goHome=0;walking=true}}
 J.ph=walking?'return_work':'work';J.returnAt=performance.now()
}
function hurt(tm,J,mul){mul*=anV(J.id,'hurt',1);const x=[],n=NBY[J.id],l=L(J.id),r=J.F.rr;for(const h of tm){if(!S.h.includes(h))continue;if(R01()<(.25+.04*(l.rk||1))*mul*(r<1?2-r:.6)){addSts(h,'injured',.5);x.push(`${h.n} บาดเจ็บ`)}
  if(r<.8&&R01()<(.8-r)*.35*mul){KCTX=`ถูกมอนสเตอร์ใน${l.n}ขย้ำ (มิติพิเศษ)`;try{kill(h)}catch(e){}KCTX='';x.push(`${h.n} เสียชีวิตใน${l.n}`)}}return x.join(' ')}
// ---------------------------------------------------------------- บทพูด
function say(t,tx,rep){if(!t||!ST.on)return;ST.BUB=ST.BUB.filter(b=>b.t!==t);ST.BUB.push({t,tx,t0:performance.now(),dur:3600});if(rep&&ST.T.length>1&&R01()<.5){const o=pick(ST.T.filter(x=>x!==t));const j=ST.J;setTimeout(()=>{if(ST.on&&ST.J===j&&ST.T.includes(o))say(o,pick(['จริงด้วย','ใช่ ๆ','อย่าเพิ่งดีใจไป','ข้าก็ว่างั้น','เงียบแล้วทำงานเถอะ']),0)},1800)}}
function chatter(J,n){const T=ST.T;if(!T.length)return;
 if(T.length>1&&R01()<.22&&G.BONDtalk){const a=pick(T),b=pick(T.filter(x=>x!==a)),q=G.BONDtalk(a.h,b.h);if(q){say(a,q[0],0);setTimeout(()=>{if(ST.on)say(b,q[1],0)},2000);return}}const a=pick(T);let tx;const r=R01();
 if(J.F.rr<1&&r<.18)tx=pick(TALK.weak);else if(r<.55)tx=pick(TALK[n.act]||TALK.mine);else if(r<.68)tx=pick(TALK[n.band]);
 else if(T.length>1){const b=pick(T.filter(x=>x!==a)),k=RC(a.h)+'>'+RC(b.h),pool=RTALK[k];if(pool){say(a,pick(pool),0);setTimeout(()=>{if(ST.on)say(b,pick(RREP[RC(b.h)]||['…']),0)},2000);return}tx=pick(TALK[n.act]||TALK.mine)}else tx=pick(TALK[n.act]||TALK.mine);
 say(a,tx,1)}
// ---------------------------------------------------------------- อัปเดต
function update(dt,now){const J=ST.J;
 if(J?.ph==='done'&&now-J.finished<2500&&!J.ok)for(const t of ST.T){
  if(!t.path){const y=t.y+dt*14;if(WarpMap.safe(t.x,y)){t.y=y;t.dir=1}}
 }try{repeatTick(now);botTick(dt);roamTick(dt)}catch(e){}
 // เดิน
 for(const t of ST.T){if(t.path){t.d+=dt*72;if(t.d<0)continue;let rem=t.d;let i=0,px=t.path[0][0],py=t.path[0][1];for(i=1;i<t.path.length;i++){const sx=t.path[i][0]-t.path[i-1][0],sy=t.path[i][1]-t.path[i-1][1],sl=Math.hypot(sx,sy);if(rem<=sl){px=t.path[i-1][0]+sx*rem/sl;py=t.path[i-1][1]+sy*rem/sl;break}rem-=sl;px=t.path[i][0];py=t.path[i][1]}
  t.facing=WarpMotion.direction(px-t.x,py-t.y);t.dir=px<t.x?-1:px>t.x?1:t.dir;t.x=px;t.y=py;t.mv=1;if(i>=t.path.length){t.path=null;t.mv=0;t.home=null}}else t.mv=J?.ph==="done"&&!J.ok&&now-J.finished<2500}
 if(J&&J.ph==='return_work'&&ST.T.every(t=>!t.path)){const elapsed=now-J.returnAt;J.pause=(J.pause||0)+elapsed;J.tick+=elapsed;J.amb+=elapsed;J.talk+=elapsed;J.ph='work';panel()}
 if(J&&J.ph==='walk'&&ST.T.every(t=>!t.path)){const n=NBY[J.id],sp=spotsAt(J.id);ST.T.forEach((t,i)=>{t.home=sp[i%sp.length];t.goHome=1});J.ph='settle';J.st=now}
 for(const t of ST.T)if(t.goHome&&t.home){const dx=t.home[0]-t.x,dy=t.home[1]-t.y,d=Math.hypot(dx,dy);if(d<1.2){t.goHome=0;t.mv=0}else{const s=Math.min(d,dt*40);t.x+=dx/d*s;t.y+=dy/d*s;t.dir=dx<0?-1:1;t.mv=1}}
 if(J&&J.ph==='settle'&&ST.T.every(t=>!t.goHome)){const n=NBY[J.id];J.ph=n.act==='boss'?'appr':'work';J.t0=now;J.tick=now;J.amb=now;J.talk=now+1500;ST.T.forEach((t,i)=>{t.dir=n.ld[0]<t.x?-1:1});if(n.act==='boss'){J.dur=(45+R01()*25)*1000;say(ST.T[0],pick(TALK.boss),0)}else say(ST.T[1]||ST.T[0],pick(['เริ่มงานกันเลย','ลงมือ!','ใครเหนื่อยก่อนแพ้นะ']),0);panel()}
 if(J&&(J.ph==='work'||J.ph==='appr')){const n=NBY[J.id],l=L(J.id),el=now-J.t0-(J.pause||0);J.el=el;
  if(now>J.talk){chatter(J,n);J.talk=now+6000+R01()*6000}
  if(J.ph==='appr'){if(el>=J.dur){ambush(true);return}
   if(R01()<dt*.15){ST.shake=.5;burst(n.ld[0],n.ld[1]-4,'#8a7a6a',8)}}
  else{
   if(now-J.tick>=(45000-((J.em|0)*2500))*anV(J.id,'dur',1)){J.tick=now;tickWork(J,n,l)}
   if(now-J.amb>=12000){J.amb=now;const base=(.05+.02*(l.rk||1))*12/60,mul=(J.F.rr<1?1+2*(1-J.F.rr):1)*Math.max(.4,1-.15*J.em);if(R01()<base*mul*anV(J.id,'amb',1)&&el>15000){if(!ST.on||ST.bg){ambush(false);return}J.ph='alert';J.at=now;spawnRaid(n);ST.T.forEach(t=>{t.sw=0;t.kneel=0});say(ST.T[0],pick(['มอนสเตอร์!!','ระวัง! มีอะไรมา!','จับอาวุธ!']),0);try{sfx('warn')}catch(e){}panel()}}
   if(el>=J.dur){tickWork(J,n,l);const x=[];for(const t of ST.T)if(S.h.includes(t.h)&&R01()<.04*(l.rk||1)*(J.F.rr<1?2-J.F.rr:.5)){addSts(t.h,'injured',.5);x.push(`🩹 ${t.h.n} บาดเจ็บเล็กน้อย`)}ST.T.forEach(t=>say(t,pick(['เสร็จแล้ว!','กลับบ้านกัน','เหนื่อยแต่คุ้ม']),0));endJob(`ทำงานครบ ${Math.round(J.dur/60000)} นาที${x.length?' · '+x.join(' '):''}`,1)}}}
 if(J&&J.ph==='alert'&&now-J.at>1800){ST.CRIT=ST.CRIT.filter(c=>!c.raid);ambush(false)}
 // มอนสเตอร์เดินสุ่ม
 for(const m of ST.M){if(m.raid){const t=ST.T[0];if(t&&Math.hypot(t.x-m.x,t.y-m.y)>14){let target=m.raidPath?.[m.raidPi];if(target){let dx=target[0]-m.x,dy=target[1]-m.y,d=Math.hypot(dx,dy);if(d<.8){m.raidPi++;target=m.raidPath?.[m.raidPi];if(target){dx=target[0]-m.x;dy=target[1]-m.y;d=Math.hypot(dx,dy)}}if(d>.8){const step=Math.min(d,dt*70);m.x+=dx/d*step;m.y+=dy/d*step;m.dir=dx<0?-1:1}}}continue}
  m.wt-=dt;if(m.wt<=0){const a=R01()*6.283,r=R01()*36;m.tx=m.ax+Math.cos(a)*r;m.ty=m.ay+Math.sin(a)*r*.7;m.wt=3+R01()*5}
  const dx=m.tx-m.x,dy=m.ty-m.y,d=Math.hypot(dx,dy);if(d>1&&WarpMap.line([m.x,m.y],[m.tx,m.ty])){const s=Math.min(d,dt*14);m.x+=dx/d*s;m.y+=dy/d*s;m.dir=dx<0?-1:1;m.mv=1}else m.mv=0}
 ST.M=ST.M.filter(m=>!m.raid||(J&&(J.ph==='alert'||J.ph==='battle')));
 // ฉากทำงาน: ท่าทาง + เอฟเฟกต์
 if(ST.on&&J&&J.ph==='work'){const n=NBY[J.id];WarpMotion.work(ST,n,dt,burst)}
 else if(J&&J.ph==='appr'){const n=NBY[J.id],pr=cl(J.el/J.dur,0,1),sp=spotsAt(J.id);ST.T.forEach((t,i)=>{const ph=(now/1800+i*.33)%1,s0=sp[i%3],g=[s0[0]+(n.ld[0]+(i-1)*24-s0[0])*pr*.85,s0[1]+(n.ld[1]+14-s0[1])*pr*.85];t.kneel=ph<.35;t.sw=Math.sin(now/400+i)*.25;t.wp=undefined;
  if(ph>=.35){const dx=g[0]-t.x,dy=g[1]-t.y,d=Math.hypot(dx,dy);if(d>.8){t.x+=dx/d*Math.min(d,dt*10);t.y+=dy/d*Math.min(d,dt*10);t.mv=1}else t.mv=0}else t.mv=0;t.dir=n.ld[0]<t.x?-1:1})}
 // อนุภาค
 for(const f of ST.FX){f.x+=f.vx*dt;f.y+=f.vy*dt;f.vy+=f.g*dt;f.l-=dt}ST.FX=ST.FX.filter(f=>f.l>0);
 for(const c of ST.CRIT){c.t+=dt;if(!c.dead){if(WarpMap.safe(c.x+c.vx*dt,c.y+c.vy*dt)){c.x+=c.vx*dt;c.y+=c.vy*dt}else{c.vx*=-1;c.vy*=-1}}else c.f-=dt}ST.CRIT=ST.CRIT.filter(c=>(c.roam?c.t<120:c.t<9)&&(!c.dead||c.f>0));
 ST.POP=ST.POP.filter(p=>now-p.t0<2200);ST.BUB=ST.BUB.filter(b=>now-b.t0<b.dur);if(ST.shake>0)ST.shake=Math.max(0,ST.shake-dt*1.5);
 // กล้องตามทีม
 if(ST.on&&ST.follow&&ST.T.length){const t=J&&J.ph==="work"?{x:NBY[J.id].p[0],y:NBY[J.id].p[1]}:ST.T[0],tz=J&&(J.ph==='work'||J.ph==='appr'||J.ph==='settle'||J.ph==='alert')?2.18:J&&J.ph==='walk'?1.15:ST.z;const wide=cv.width>cv.height&&cv.height/DPR<581;ST.cx+=(t.x+(wide?cv.width/K()*.17:0)-ST.cx)*Math.min(1,dt*2.5);const ph_=$('w3p'),off=ph_&&!wide?(ph_.offsetHeight*DPR/K())/2:0;ST.cy+=(t.y-20+off-ST.cy)*Math.min(1,dt*2.5);if(J&&J.ph!=='done')if(!manual)ST.z+=(tz-ST.z)*Math.min(1,dt*1.5);clampCam()}}
function spawnRaid(n){const sp=speciesOf(n),t=ST.T[0];if(!t)return;for(let i=0;i<3;i++){const a=(i-1)*.6+(R01()<.5?0:Math.PI),s=pick(sp),x0=t.x+Math.cos(a)*90,y0=t.y+Math.sin(a)*50;let pos=[x0,y0],route=WarpMap.path(pos,[t.x,t.y]);for(let r=8;!route&&r<=128;r+=8){for(let q=0;q<8;q++){pos=[x0+Math.cos(q*Math.PI/4)*r,y0+Math.sin(q*Math.PI/4)*r];route=WarpMap.path(pos,[t.x,t.y]);if(route)break}}if(!route)continue;ST.M.push({n:s[0],sh:s[1],col:s[2],kind:'n',x:pos[0],y:pos[1],ax:0,ay:0,raid:1,raidPath:route,raidPi:1,dir:-1,hit:0,wt:0})}}
function burst(x,y,col,nn,k){if(!ST.on||ST.FX.length>128)return;for(let i=0;i<(nn||8);i++)ST.FX.push({x,y,vx:(R01()-.5)*60,vy:-20-R01()*50,g:120,l:.5+R01()*.6,col,s:R01()<.3?2:1,k})}
// ท่าทำงานแต่ละแบบ
function drawAll(now){const c=cx,k=K(),W0=cv.width,H0=cv.height;c.setTransform(1,0,0,1,0,0);c.fillStyle='#07050c';c.fillRect(0,0,W0,H0);
 const sh=ST.shake?(R01()-.5)*ST.shake*6:0;c.setTransform(k,0,0,k,W0/2-ST.cx*k+sh,H0/2-ST.cy*k);c.imageSmoothingEnabled=false;
 const vx0=ST.cx-W0/2/k,vy0=ST.cy-H0/2/k,vw=W0/k,vh=H0/k;
 const vis=(x,y,m=40)=>x>vx0-m&&x<vx0+vw+m&&y>vy0-m&&y<vy0+vh+m;
 const E=[];WarpMap.world(c,vx0,vy0,vw,vh,now,E,vis,ST.T)
 for(const n of visible()){if(!vis(n.p[0],n.p[1],80))continue;const l=L(n.id);if(!l)continue;const on=ST.sel===n.id,col=BANDN[n.band][2];if(window.NOCTFIELD)NOCTFIELD.seal(c,n.p[0],n.p[1],now/1000,on?'#ffdc97':col,n.act==='boss'?32:24);c.save();c.globalAlpha=on?.95:.45+.15*Math.sin(now/600+n.p[0]);c.strokeStyle=on?'#ffe14d':col;c.lineWidth=on?1.6:1;c.setLineDash([3,2]);c.beginPath();c.ellipse(n.p[0],n.p[1]+2,n.act==='boss'?30:26,n.act==='boss'?19:16,0,0,7);c.stroke();c.restore()}
 // เอนทิตีเรียงตาม y
 // จุดหมาย (วงแหวนบนพื้น)
 if(ST.J?.ph==='work'&&ST.J.prey&&!ST.J.prey.hide)E.push([ST.J.prey.y,()=>drawCrit(ST.J.prey,now)])
 for(let t of ST.T)if(t.path&&t===ST.T[0]){c.save();c.strokeStyle='#ffe6a690';c.lineWidth=1.5;c.setLineDash([4,5]);c.beginPath();c.moveTo(t.x,t.y);let left=Math.max(0,t.d);for(let i=1;i<t.path.length;i++){let a=t.path[i-1],b=t.path[i];left-=Math.hypot(b[0]-a[0],b[1]-a[1]);if(left<0)c.lineTo(...b)}c.stroke();c.restore()}
 for(const m of ST.M)if(vis(m.x,m.y))E.push([m.y,()=>drawMon(m,now)]);
 for(const t of ST.T)E.push([t.y,()=>drawHero(t,now)]);
 for(const cr of ST.CRIT)if(vis(cr.x,cr.y))E.push([cr.y,()=>drawCrit(cr,now)]);
 for(const bu of (ST.BU||[]))if(vis(bu.x,bu.y))E.push([bu.y,()=>drawBush(bu,now)]);
 E.sort((a,b)=>a[0]-b[0]);for(const e of E)e[1]();WarpMap.air(c,now,vis);if(!ST.miniAt||now-ST.miniAt>100){UI.mini(vw,vh);ST.miniAt=now}
 for(const f of ST.FX){c.fillStyle=f.col;if(f.k==='arrow'){c.strokeStyle=f.col;c.lineWidth=1;c.beginPath();c.moveTo(f.x,f.y);c.lineTo(f.x-f.vx*.03,f.y-f.vy*.03);c.stroke()}else if(f.k==='fish'){c.fillStyle='#c8d8e0';c.fillRect(Math.round(f.x)-2,Math.round(f.y),4,2);c.fillStyle='#5a7a9a';c.fillRect(Math.round(f.x)+2,Math.round(f.y),1,2)}else c.fillRect(Math.round(f.x),Math.round(f.y),f.s,f.s)}
 // ป้ายจุด
 const fz=cl(DPR/K(),.48,3)
 for(let n of visible())if(vis(...n.p,95)&&!(ST.J?.id===n.id&&isActive()))tag(n.p[0],n.p[1]-62,UI.html(L(n.id).n)+(anOf(n.id)?' ✦':''),12*fz,n.act==='boss'?'#ffb684':'#cffff3',ST.sel===n.id)
 if(ST.zone==='inner')tag(WD.nodes.fish[0],WD.nodes.fish[1]-62,tr('fish'),12*fz,'#afeaff',ST.sel==='fish')
 tag(WD.nodes.portal[0],WD.nodes.portal[1]-62,tr('exit'),12*fz,'#fff1ce',false)
 // ของที่เก็บได้ลอยขึ้น
 for(const p of ST.POP){const u=(now-p.t0)/2200;c.globalAlpha=1-u*u;const y=p.y-u*26;try{const im=icon(p.k);if(im&&im.complete)c.drawImage(im,p.x-6,y-12,12,12)}catch(e){}text(p.tx,p.x,y+6,6*fz,p.rare?'#ffd27a':'#ffffff');c.globalAlpha=1}
 // บับเบิ้ลพูด
 for(const b of ST.BUB){const t=b.t;if(!ST.T.includes(t))continue;const u=(now-b.t0)/b.dur;c.globalAlpha=u>.85?(1-u)/.15:1;bubble(t.x,t.y-30,UI.html(b.tx),10*fz);c.globalAlpha=1}}
const ICO={};function icon(k){if(ICO[k])return ICO[k];const i=new Image();try{i.src=PM().iconURL(k)}catch(e){}return ICO[k]=i}
function text(s,x,y,f,col){const c=cx;c.font=`bold ${f}px Kanit,sans-serif`;c.textAlign='center';c.lineWidth=f/3.2;c.strokeStyle='rgba(8,5,12,.95)';c.strokeText(s,x,y);c.fillStyle=col;c.fillText(s,x,y)}
function tag(x,y,s,f,col,on){const c=cx;c.font=`bold ${f}px Kanit,sans-serif`;const w=c.measureText(s).width+f*1.2,h=f*1.5;c.fillStyle=on?'rgba(60,40,10,.92)':'rgba(10,6,16,.82)';c.fillRect(x-w/2,y-h*.78,w,h);c.strokeStyle=on?'#ffe14d':col;c.lineWidth=Math.max(.6,f/9);c.strokeRect(x-w/2,y-h*.78,w,h);c.fillStyle=col;c.textAlign='center';c.fillText(s,x,y)}
function bubble(x,y,s,f){const c=cx;c.font=`bold ${f}px Kanit,sans-serif`;const w=c.measureText(s).width+f*1.1,h=f*1.55;c.fillStyle='rgba(250,246,236,.96)';c.fillRect(x-w/2,y-h,w,h);c.beginPath();c.moveTo(x-2,y);c.lineTo(x+2,y);c.lineTo(x,y+3);c.fill();c.strokeStyle='#2a1c2a';c.lineWidth=f/10;c.strokeRect(x-w/2,y-h,w,h);c.fillStyle='#1a1018';c.textAlign='center';c.fillText(s,x,y-h*.28)}
const mt=k=>((PM().MATS||{})[k]||{}).n||k;
const pctT=v=>{v*=100;return v>=10?Math.round(v)+'%':v>=1?v.toFixed(1)+'%':v>=.05?v.toFixed(2)+'%':v.toFixed(3)+'%'};
const fmtT=ms=>{const s=Math.ceil(ms/1000),m=Math.floor(s/60);return m?`${m} นาที ${s%60} วิ`:`${s} วิ`};
const mIco3=k=>{try{return PXEC.ico(k,18)}catch(e){return''}};
 
const UI=WarpUI({S:ST,L,nodes:NODES,by:NBY,team,fit,anoms,quota:bQ,left:bLeft,minutes:durMin,
 floor:n=>G.WEN?WEN.nf(floorOf(n)):floorOf(n),el:elN,rec:recEl,match:elMatch,mt,ico:mIco3,foes:speciesOf,
 remain:()=>Math.ceil(wkLeft()/3600000)+' h',clock:ms=>Math.floor(Math.ceil(ms/1000)/60)+':'+String(Math.ceil(ms/1000)%60).padStart(2,'0'),
 rate(n,ch){let p;try{p=DB().dropCh(ch)}catch(x){p=ch}if(ch<.1)p*=.15;else if(ch<.3)p*=.35;return pctT(p*hiDropMul(n))}})
const {hud,panel,tr}=UI
let generation=0,cacheCam={},manual=false
const local=n=>n.band===ST.zone,visible=()=>NODES.filter(local)
function clearMap(){
 $('w3')?.classList.remove('wrCombat');ST.clearPointers?.();generation++;WarpMap.release();UI.clear();ST.zone=null;ST.loading=false;ST.IMG=IMG;ST.bot=0;ST.repeat=null
 ST.M=[];ST.BU=[];ST.CRIT=[];ST.FX=[];ST.POP=[];ST.BUB=[];ST.T=[];ST.sel=null;ST.manual=false;ST.pm=typeof S!=='undefined'&&S?.w3min?1:0;ST.arm='';ST.at='portal';ST.ax=false
}
function back(){
 if(!ST.on)return
 if(isActive()){toast(tr('lock'));return}
 if(ST.sel||ST.J||ST.ax){ST.ax=false;ST.J=null;ST.sel=null;ST.arm='';ST.pm=0;ST.ax=false;panel();return}
 if(ST.zone)cacheCam[ST.zone]=[ST.cx,ST.cy,ST.z]
 clearMap();hud()
}
async function enter(id){
 if(!ST.on||!Object.hasOwn(WD.zones,id)||ST.loading)return
 if(isActive()){toast(tr('lock'));return}
 if(!ST.zone)UI.record()
 clearMap();ST.J=null;ST.loading=true;ST.loadingZone=id;hud();let g=generation
 try{
  const card=G.document?.querySelector("#wrGate .ssGate");const [loaded]=await Promise.all([WarpMap.load(id),G.SSLOAD?.awaitArt(card)]);if(card)await G.SSLOAD?.painted();if(!loaded||g!==generation||!ST.on)return
  ST.lang=G.I18N?.get();ST.zone=id;ST.miniAt=0;ST.pm=0;WD.nodes.portal=WD.zones[id].portal;ST.IMG=WarpMap.map.bg
  syncTeam();spawnMons();ST.loading=false;ST.follow=0;manual=false
  const [x,y]=WD.nodes.portal;[ST.cx,ST.cy,ST.z]=cacheCam[id]||[x,y+40,1.18]
  size();clampCam();hud();panel()
 }catch(e){if(g===generation){clearMap();hud();toast(tr('retry'));console.warn('w3 load',e)}}
}
async function focus(id){
 let z=id==='fish'?'inner':NBY[id]?.band
 if(!z||!ST.on||ST.loading)return
 if(z!==ST.zone){await enter(z);if(ST.zone!==z)return}
 if(ST.J?.ph==="done"&&ST.J.id!==id)ST.J=null;ST.sel=id;ST.arm='';ST.ax=false;ST.pm=0;ST.follow=0;ST.z=Math.max(ST.z,1)
 let [x,y]=WD.nodes[id];const landscape=cv.width>cv.height&&cv.height/DPR<581;
 if(!landscape){let low=WH-y;ST.z=Math.min(2.6,Math.max(ST.z,cv.height/(cv.width/380)*.46/low))}
 ST.cx=x+(landscape?cv.width/K()*.17:0);ST.cy=y+(landscape?0:cv.height/K()*.13);clampCam();panel()
}
function tapAt(x,y){
 if(!ST.zone)return
 let ids=visible().map(n=>n.id);if(ST.zone==='inner')ids.push('fish')
 for(let id of [...ids,'portal']){
  const [u,v]=WD.nodes[id],r=22*DPR/K()
  if(Math.hypot(x-u,y-v)<Math.max(45,r)||Math.abs(x-u)<Math.max(55,r*2.7)&&Math.abs(y-v+62)<Math.max(23,r)){
   try{sfx('click')}catch(e){}
   if(id==='portal'){if(isActive())toast(tr('lock'));else W3.close()}else focus(id)
   return
  }
 }
}
function route(a,b){
 const valid=id=>id==='portal'||id==='fish'&&ST.zone==='inner'||NBY[id]?.band===ST.zone
 if(!valid(a)||!valid(b))return null
 return WarpMap.path(WD.nodes[a],WD.nodes[b])
}
function walkTo(id){
 let n=NBY[id];if(!route(ST.at,id))return false
 const dest=spotsAt(id),paths=ST.T.map((t,i)=>WarpMap.path([t.x,t.y],dest[i]))
 if(paths.some(p=>!p))return false
 ST.T.forEach((t,i)=>{t.path=paths[i];t.d=-28*i;t.pi=0;t.goHome=0;t.strike=-1;t.anim=null;t.mv=false})
 ST.walkTo=id;ST.ax=false;ST.follow=1;ST.pm=1;manual=false;return true
}
function spotsAt(id){return WarpMotion.spots(NBY[id])}
function drawMon(m,now){WarpMap.beast(cx,m,now)}
function drawHero(t,now){WarpMotion.draw(cx,t,now,ST,L)}
function drawCrit(c,now){WarpMap.beast(cx,c,now)}
Object.assign(ST,{back,focus,go2:enter,route,spotsAt,
 sites(){ST.sel=null;ST.arm='';ST.ax=true;ST.pm=0;if(!isActive())ST.J=null;panel()},
 panTo(u,v){ST.follow=0;ST.cx=u*WW;ST.cy=v*WH;clampCam()},
 zoom(d){manual=true;ST.z=cl(ST.z*(d>0?1.3:1/1.3),.32,2.6);clampCam()},
 home(){manual=false;ST.follow=1},NODES,data:WD,anoms,anOf})

let pT=0;function loop(now){ST.raf=0;if(!ST.on)return;if(ST.hold){ST.last=now;return}if(!ST.zone||ST.loading||ST.J?.ph==="battle"){ST.last=now;ST.raf=requestAnimationFrame(loop);return}const dt=Math.min(.05,(now-ST.last)/1000);ST.last=now;try{size();update(dt,now);drawAll(now)}catch(e){console.warn('w3',e)}
 if(now-pT>1000){pT=now;if(ST.lang!==G.I18N?.get()){ST.lang=G.I18N?.get();hud();panel()}if(ST.J&&ST.J.ph!=='done')panel()}if(ST.on&&!ST.hold)ST.raf=requestAnimationFrame(loop)}
// ---------------------------------------------------------------- API
Object.assign(ST,{open,close,go:id=>start(id),repeatStart,repeatLeft,
 holdField(v){ST.hold=v?1:0;if(v){if(ST.raf)cancelAnimationFrame(ST.raf);ST.raf=0}else if(ST.on&&!ST.raf){ST.last=performance.now();ST.raf=requestAnimationFrame(loop)}},
 retryFight(){const J=ST.J;if(!ST.on||J?.ph!=='wait_bt'||otherBusy())return;const boss=!!J.pendBoss,dt=Math.max(0,performance.now()-(J.bt0||performance.now()));J.pause=(J.pause||0)+dt;if(J.tick)J.tick+=dt;if(J.amb)J.amb+=dt;if(J.talk)J.talk+=dt;J.pendBoss=0;J.ph=boss?'appr':'work';ambush(boss)},
stop:async()=>{const J=ST.J;if(J&&J.ph!=='done'&&J.ph!=='battle'&&J.ph!=='alert'&&J.ph!=='wait_bt_go'&&!(B&&B.mode==='warp')&&(G.SSRET?await G.SSRET.ask('warp',J.tm):true)&&ST.J===J&&!['done','battle','alert'].includes(J.ph)&&!(B&&B.mode==='warp')&&(!G.SSRET||G.SSRET.apply('warp',J.tm))){ST.bot=0;repeatOff();endJob(tr('midExit'),0)}},retreatBattle:()=>{if(!ST.J||ST.J.ph!=='battle')return false;ST.bot=0;ST.hold=0;try{WP.ph='idle'}catch(e){}endJob(tr('battleExit'),0);return true},again:()=>{if(isActive()||!ST.on)return;const id=ST.J&&ST.J.id;if(id&&!repeatLeft(id))return toast(tr('repeatEmpty'));ST.J=null;if(id){ST.sel=id;start(id)}},
 minimize,restore,reset,isActive,busyIds,isBusy,jobInfo,renderMini,clearCloseArm,skipCloseLoad,syncCloseBtn,
 team:()=>{if(isActive())return toast(tr('teamLock'));openSheet(shead(tr('team')+' (3)')+teamCard('w')+`<button class="btn" style="width:100%;margin-top:8px" onclick="closeSheet();W3.sync()">เสร็จ</button>`)},sync:()=>{if(!ST.J||ST.J.ph==='done'){syncTeam()}hud();panel()},
 pmin:v=>{ST.pm=v?1:0;try{S.w3min=ST.pm}catch(e){}panel()},anx:()=>{ST.ax=!ST.ax;panel()},
 // 1.75.0 รายชื่อมอนสเตอร์ในมิติพิเศษ (ให้สมุดสะสม): [ชื่อ, รูปร่าง, สี, ชั้นเทียบ, ชนิด]
 cat:()=>{const o=[];for(const n of NODES){const l=L(n.id);if(!l)continue;const f=floorOf(n),sp=speciesOf(n);for(const x of sp)o.push([x[0],x[1],x[2],f,'n']);if(n.act==='boss'){const bs=l.boss||[`เจ้าแห่ง${l.n}`,sp[1%sp.length][1],l.col||sp[0][2]];o.push([bs[0],bs[1],bs[2],f,'boss'])}}return o}});
// ปิดหน้าเก่า: ประตูวาร์ปเปิดหน้าใหม่แทน
G.W3open=open;G.W3close=close;G.w3Busy=isBusy;G.w3BusyIds=busyIds;ST.IMG=IMG;ST.WD=WD;ST.dbg={amb:()=>{if(ST.J){ST.J.ph='alert';ST.J.at=performance.now();spawnRaid(NBY[ST.J.id])}},tick:()=>{if(ST.J)tickWork(ST.J,NBY[ST.J.id],L(ST.J.id))}};
})();
