/* Monster Wave — Separate Module (Step 2: Menu, Weekly 2/wk Quota, 5-Hero Prep & 2x Support Bag)
 * Kill switch: ?mwave=0 (re-enable: ?mwave=1)
 * Does not modify Tower (DG), Lobby, Save schema, or Auth.
 */
(function(G){
'use strict';

// ---------- Kill Switch (?mwave=0 / ?mwave=1) ----------
const ON=(()=>{
  try{
    const q=new URLSearchParams(location.search).get('mwave');
    if(q==='0')localStorage.setItem('mwave_off','1');
    if(q==='1')localStorage.removeItem('mwave_off');
    return localStorage.getItem('mwave_off')!=='1';
  }catch(e){return true}
})();
if(!ON){G.MWAVE={on:0};return}

const WEEK_MAX=2;
const MAP_IMG='assets/mwave/mwave_map.webp';
const MAP_META='assets/mwave/mwave_map_meta.json';

// ---------- Safe Helpers (read-only against game globals) ----------
const esc=s=>{
  if(typeof G.esc==='function')return G.esc(s);
  return String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
};
const fmt=n=>{
  try{if(typeof G.fmtN==='function')return G.fmtN(n)}catch(e){}
  return Math.round(+n||0).toLocaleString('en-US');
};
const say=msg=>{try{if(typeof G.toast==='function')G.toast(msg)}catch(e){}};
const getS=()=>{try{return (typeof S!=='undefined'&&S)?S:(G.S||null)}catch(e){return G.S||null}};
const getAct=()=>{
  try{if(typeof act==='function')return act()}catch(e){}
  const st=getS();return (st&&Array.isArray(st.h))?st.h:[];
};
const getCpw=h=>{try{if(typeof cpw==='function')return cpw(h)}catch(e){}return Math.max(10,(h&&h.lv?h.lv*100:100))};
const pxK=v=>{try{if(typeof G.pxK==='function')return G.pxK(v)}catch(e){}return v>=1e6?(v/1e6).toFixed(1)+'M':v>=1e4?(v/1e3).toFixed(1)+'K':Math.round(v)};

// ---------- Weekly Quota (Resets Monday 00:00 Thailand Time UTC+7) ----------
function thNow(){
  return new Date(Date.now()+7*3600*1000);
}
function weekKey(d){
  const t=d||thNow();
  const wd=t.getUTCDay(); // 0=Sun, 1=Mon, ...
  const diff=(wd+6)%7;    // days since Monday
  const mon=new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth(),t.getUTCDate()-diff));
  const y=mon.getUTCFullYear();
  const m=String(mon.getUTCMonth()+1).padStart(2,'0');
  const day=String(mon.getUTCDate()).padStart(2,'0');
  return `${y}-${m}-${day}`;
}
function nextResetLabel(){
  const t=thNow();
  const wd=t.getUTCDay();
  const diff=(wd+6)%7;
  const nextMonMs=Date.UTC(t.getUTCFullYear(),t.getUTCMonth(),t.getUTCDate()-diff+7,0,0,0);
  const remMs=Math.max(0,nextMonMs-t.getTime());
  const hrs=Math.floor(remMs/3600000);
  const days=Math.floor(hrs/24);
  const rh=hrs%24;
  if(days>0)return `รีเซ็ตวันจันทร์ (อีก ${days} วัน ${rh} ชม.)`;
  return `รีเซ็ตวันจันทร์ (อีก ${Math.max(1,rh)} ชม.)`;
}
function ensureState(){
  const wk=weekKey();
  const st=getS();
  if(!st)return {wk,used:0,best:0,totalRuns:0};
  if(!st.mwave||typeof st.mwave!=='object'){
    st.mwave={wk,used:0,best:0,totalRuns:0};
  }
  if(st.mwave.wk!==wk){
    st.mwave.wk=wk;
    st.mwave.used=0;
  }
  if(typeof st.mwave.used!=='number'||st.mwave.used<0)st.mwave.used=0;
  if(typeof st.mwave.best!=='number'||st.mwave.best<0)st.mwave.best=0;
  return st.mwave;
}
function quota(){
  const mw=ensureState();
  const used=Math.min(WEEK_MAX,mw.used|0);
  const left=Math.max(0,WEEK_MAX-used);
  return {max:WEEK_MAX,used,left,wk:mw.wk,best:mw.best|0,reset:nextResetLabel()};
}

// ---------- Hero Roles, Metadata & Portraits (mirrors Tower DG) ----------
const RLN={healer:'นักบวช',mage:'จอมเวท',guard:'ผู้พิทักษ์',scout:'นักสำรวจ',warrior:'นักรบ',melee:'นักสู้ประชิด'};
const RL=h=>{
  const w=h&&h.wp;
  return w==='tome'||w==='scepter'?'healer':w==='staff'?'mage':w==='shield'?'guard':(w==='bow'||w==='gun')?'scout':(w==='sword'||w==='axe'||w==='hammer')?'warrior':'melee';
};
const raceN=h=>{
  const r=(h&&(h.race||(h.look&&h.look.race)))||'human';
  try{if(typeof RACE!=='undefined'&&RACE[r])return RACE[r][0]}catch(e){}
  return {human:'มนุษย์',beast:'ครึ่งสัตว์',demon:'ครึ่งปีศาจ'}[r]||r;
};
const trN=h=>{try{return (typeof TR!=='undefined'&&TR[h.tr])?TR[h.tr][0]:''}catch(e){return''}};
const jobN=h=>{
  try{
    const P=(G.SK170&&G.SK170.POOL)||{};
    if(h.wp==='gun'){
      let it=null;
      try{if(typeof gear==='function')it=gear(h,'w')}catch(e){}
      const sb=it&&it.wt==='gun'&&G.WPN2?G.WPN2.fOf(it):null;
      return sb!=null&&P['gun'+sb]?P['gun'+sb].cls:'มือปืน';
    }
    return (P[h.wp]&&P[h.wp].cls)||(typeof WT!=='undefined'&&WT[h.wp]?WT[h.wp][0]:'ไม่มีสายอาวุธ');
  }catch(e){return h.wp||''}
};
const job2N=h=>{try{return (typeof SN!=='undefined'&&SN[h.sk])||'ไร้ความสามารถ'}catch(e){return h.sk||''}};
const wpnN=h=>{
  try{
    const it=h.eqp&&h.eqp.w!=null&&typeof itemOf==='function'&&itemOf(h.eqp.w);
    if(it)return `${SSUTF8.itemName(it)} [${typeof SG!=='undefined'&&SG[it.g]?SG[it.g]:it.g}]`;
    return `ไม่ได้สวม (สาย${typeof WT!=='undefined'&&WT[h.wp]?WT[h.wp][0]:h.wp||'-'})`;
  }catch(e){return'-'}
};

const PCH={};
function hFace(h){
  if(!h)return '';
  const k=h.lv+':'+JSON.stringify(h.look||{});
  if(PCH[h.id]&&PCH[h.id].k===k)return PCH[h.id].u;
  let u='';
  try{
    const cv=document.createElement('canvas');
    cv.width=cv.height=64;
    const c=cv.getContext('2d');
    if(typeof chibi==='function')chibi(c,32,114,4.2,h,{wp:null,view:'f'});
    u=cv.toDataURL();
  }catch(e){}
  if(!G.V2H||G.V2H_LAST==='v2')PCH[h.id]={k,u};
  return u;
}

// ---------- Support Items (Exact Tower pool, 2x Carry Capacity) ----------
const P7=['F','E','D','C','B','A','S'],PP=[.15,.2,.27,.35,.45,.6,.8];
const PKH=P7.map((_,i)=>'hp'+(i+1)),PKM=P7.map((_,i)=>'mp'+(i+1));
const ITEMS={
  food:['เสบียง',0],
  cure:['ยาล้างพิษสารพัด',0],
  bandage:['ยารักษาบาดแผล',0],
  holy:['น้ำมนต์ชำระวิญญาณ',0],
  might:['ยาพลังเทพ',0],
  ironp:['ยากายเหล็ก',0],
  focus:['ชาสมาธิ',0],
  wine:['ไวน์ชั้นดี',0]
};
P7.forEach((g,i)=>{
  ITEMS['hp'+(i+1)]=['ยาฟื้นเลือด '+g,0];
  ITEMS['mp'+(i+1)]=['ยามานา '+g,0];
});
const IK=[...PKH,...PKM,'food','cure','bandage','holy','might','ironp','focus','wine'];
const IW={food:2,wine:2},iw=k=>IW[k]||1;
const IDESC={
  ...Object.fromEntries(P7.flatMap((_,i)=>[
    ['hp'+(i+1),`ฟื้นเลือด ${PP[i]*100|0}% ตอนเลือดต่ำ`],
    ['mp'+(i+1),`ฟื้นมานา ${PP[i]*100|0}%`]
  ])),
  food:'ฟื้นแรงตอนพัก',
  cure:'ล้างพิษและสถานะ',
  bandage:'ฟื้นเลือด 25%',
  holy:'หายกลัว ไม่หนี',
  might:'โจมตี +15% ทั้งรอบ',
  ironp:'รับดาเมจ −15% ทั้งรอบ',
  focus:'ฟื้นมานา 40%',
  wine:'ดื่มตอนพัก ทีมสนิทกันขึ้น'
};

// 12x12 pixel icons matching Tower
const ICP={k:'#24141a',c:'#a8743a',g:'#e8f4ff',r:'#e0303e',R:'#9a1a28',p:'#ff9a9a',b:'#3a6aff',B:'#1e3a9a',q:'#9ab8ff',G:'#3ab85a',D:'#1e6a32',w:'#f4fff0',y:'#e0a850',Y:'#fff0b0',n:'#9a5a20',
 s:'#c8d0d8',v:'#9a4ad8',V:'#5a1a8a',u:'#d8b0ff',o:'#e8c05a',e:'#8a6a4a',E:'#4a3424',a:'#a8a8b8',A:'#6a6a7a',h:'#bfe6ff',H:'#5aa0d8',m:'#7a1a2a',M:'#c8405a'};
const ICM={
  hp:['....kkkk....','....kcck....','....kkkk....','.....kk.....','....kggk....','...krrrrk...','..krprrrRk..','..krprrrRk..','..krrrrrRk..','..kRrrrRRk..','...kRRRRk...','....kkkk....'],
  mp:['....kkkk....','....kcck....','....kkkk....','....kggk....','...kbbbbk...','...kqbbBk...','...kqbbBk...','...kqbbBk...','...kbbbBk...','...kBbbBk...','...kBBBBk...','....kkkk....'],
  cure:['....kkkk....','....kcck....','...kkkkkk...','..kggggggk..','..kGGwwGGk..','..kGGwwGGk..','..kwwwwwwk..','..kwwwwwwk..','..kGGwwGGk..','..kGGwwGDk..','..kDDDDDDk..','...kkkkkk...'],
  food:['............','............','...kkkkkk...','..kyyyyyyk..','.kyYyyYyyYk.','.kyyYyyYyyk.','kyyyyyyyyyyk','knyyyyyyyynk','knnnnnnnnnnk','.kkkkkkkkkk.','............','............'],
  bandage:['............','..kkkkkkkk..','.kwwwwwwwwk.','.kwwwrrwwwk.','.kwwwrrwwwk.','.kwrrrrrrwk.','.kwrrrrrrwk.','.kwwwrrwwwk.','.kwwwrrwwwk.','.ksssssssskk','..kkkkkkkkww','..........w.'],
  holy:['.....kk.....','....khhk....','....khhk....','...khghhk...','...khghhk...','..khghhhhk..','..khhhhhHk..','..khhhhhHk..','..kHhhhhHk..','...kHHHHk...','....kkkk....','............'],
  might:['....kkkk....','....kook....','....kkkk....','.....kk.....','....kggk....','...kvvvvk...','..kvuvvvVk..','..kvuvovVk..','..kvvooVVk..','..kVvvvVVk..','...kVVVVk...','....kkkk....'],
  ironp:['....kkkk....','....kcck....','...kkkkkk...','..keeeeeek..','..kaaaaaak..','..kAAAAAAk..','..keeeeeek..','..keeeeeEk..','..keeeeeEk..','..kEeeeEEk..','...kEEEEk...','....kkkk....'],
  focus:['...s...s....','....s...s...','...s...s....','............','.kkkkkkkk...','.kGGGGGGkkk.','.kwwwwwwk.k.','.kwwwwwwkkk.','..kwwwwk....','...kkkk.....','.kkkkkkkkk..','............'],
  wine:['.....kk.....','.....kk.....','.....kk.....','....kmmk....','....kmmk....','...kmmmmk...','...kmMmmk...','...kmYYmk...','...kmYYmk...','...kmmmmk...','...kmmmmk...','....kkkk....']
};
PKH.forEach(k=>ICM[k]=ICM.hp);
PKM.forEach(k=>ICM[k]=ICM.mp);
const ICU={};
function icon(k){
  if(ICU[k])return ICU[k];
  try{
    const cv=document.createElement('canvas');cv.width=cv.height=12;
    const c=cv.getContext('2d');
    (ICM[k]||[]).forEach((r,y)=>{for(let x=0;x<12;x++){const p=ICP[r[x]];if(p){c.fillStyle=p;c.fillRect(x,y,1,1)}}});
    ICU[k]=cv.toDataURL();
  }catch(e){ICU[k]=''}
  return ICU[k];
}
const IMG=(k,s)=>`<img src="${icon(k)}" alt="" style="width:${s}px;height:${s}px;image-rendering:pixelated;vertical-align:middle">`;

// 2x Tower Carry Capacity: normal {n:6, w:12}, scout {n:10, w:20}
const capOf=h=>{const b=RL(h)==='scout'?{n:10,w:20}:{n:6,w:12},m=(window.HTAL&&h)?HTAL.carryMul(h):1;return{n:Math.round(b.n*m),w:Math.round(b.w*m)}};
const wOf=b=>Object.keys(b||{}).reduce((t,k)=>t+iw(k)*(b[k]||0),0);
const have=k=>{const st=getS();return Math.max(0,(st&&st.pot&&st.pot[k])|0)};

// ---------- Status & Loyalty Checks (mirrors Tower) ----------
const BAD=['injured','sick','exhausted','cursed','poisoned','fear','depressed'];
const badOf=h=>{
  const st=getS(),now=(st&&st.time)||0;
  return [...(h.fx||[]).filter(x=>BAD.includes(x.k)&&x.u>now).map(x=>x.k),...(h.trn?['training']:[]),...(G.w3Busy&&G.w3Busy(h)?['warpBusy']:[])];
};
const stI=(k,h)=>{if(k==='training')return G.SSHeroReady?.train(h)||'กำลังฝึก';if(k==='warpBusy')return G.SSHeroReady?.warp(h)||'กำลังทำงานในมิติวาร์ป';try{return (typeof STS!=='undefined'&&STS[k])?(STS[k][0]+STS[k][1]):k}catch(e){return k}};
const REFL=['ข้าไม่ไปกับเจ้าหรอก','ไปตายเองสิ ข้าไม่เกี่ยว','ทำไมข้าต้องเสี่ยงชีวิตให้เจ้าด้วย','วันนี้ข้าไม่มีอารมณ์ ไปหาคนอื่นเถอะ'];

let SEL=null;
const used=k=>SEL?SEL.ids.reduce((a,i)=>a+((SEL.bag[i]||{})[k]||0),0):0;
const left=k=>have(k)-used(k);
function refuse(h){
  const l=h.loy==null?100:+h.loy;
  if(l<20)return 1;
  if(l>=40)return 0;
  SEL.ref=SEL.ref||{};
  const st=getS(),day=Math.floor(((st&&st.time)||0)/1440);
  const k=h.id+':'+day;
  if(SEL.ref[k]==null)SEL.ref[k]=Math.random()<.5?1:0;
  return SEL.ref[k];
}
const refShown=h=>{
  const l=h.loy==null?100:+h.loy;
  const st=getS(),day=Math.floor(((st&&st.time)||0)/1440);
  return l<20||(SEL&&SEL.ref&&SEL.ref[h.id+':'+day]===1);
};
function fitBag(){
  if(!SEL)return;
  for(const k of IK){
    let over=used(k)-have(k);
    for(let j=SEL.ids.length-1;j>=0&&over>0;j--){
      const b=SEL.bag[SEL.ids[j]];
      if(b&&b[k]){
        const d=Math.min(b[k],over);
        b[k]-=d;over-=d;
        if(!b[k])delete b[k];
      }
    }
  }
}

// ---------- v2.90.59 ระบบ Loadouts จัดของพกพาฮีโร่ (Monster Wave ×2) ----------
const reopen=()=>G.MWAVE&&typeof G.MWAVE.open==='function'?G.MWAVE.open():open();
function loRoot(){
  const st=getS();
  if(!st)return{mw:[null,null,null],mwh:{}};
  if(!st.lo||typeof st.lo!=='object')st.lo={};
  if(!Array.isArray(st.lo.mw))st.lo.mw=[null,null,null];
  while(st.lo.mw.length<3)st.lo.mw.push(null);
  if(!st.lo.mwh||typeof st.lo.mwh!=='object')st.lo.mwh={};
  return st.lo;
}
function loCleanBag(b){
  const o={};if(!b||typeof b!=='object')return o;
  for(const k of IK){const v=Math.max(0,(b[k]|0));if(v>0)o[k]=v}
  return o;
}
const loBagCnt=b=>Object.values(b||{}).reduce((t,v)=>t+Math.max(0,v|0),0);
function loTryAdd(id,k,maxN){
  const h=getAct().find(x=>x.id===id);if(!h||!IK.includes(k)||maxN<=0)return 0;
  const b=SEL.bag[id]=SEL.bag[id]||{},cp=capOf(h);
  const ks=Object.keys(b).filter(x=>b[x]>0);
  if(!b[k]&&ks.length>=cp.n)return 0;
  const rw=Math.floor((cp.w-wOf(b))/iw(k)),av=Math.max(0,left(k)),add=Math.min(maxN,rw,av);
  if(add>0)b[k]=(b[k]||0)+add;
  return add;
}
function loBestPot(arr){
  for(let i=arr.length-1;i>=0;i--)if(IK.includes(arr[i])&&left(arr[i])>0)return arr[i];
  return null;
}
function loApplyBag(id,src,miss){
  const h=getAct().find(x=>x.id===id);if(!h||!src||typeof src!=='object')return 0;
  let added=0;
  for(const [k,raw] of Object.entries(src)){
    const want=Math.max(0,raw|0);if(!want||!IK.includes(k))continue;
    const b=SEL.bag[id]=SEL.bag[id]||{},cp=capOf(h);
    const ks=Object.keys(b).filter(x=>b[x]>0);
    if(!b[k]&&ks.length>=cp.n)continue;
    const rw=Math.floor((cp.w-wOf(b))/iw(k)),cw=Math.min(want,rw);if(cw<=0)continue;
    const av=Math.max(0,left(k)),tk=Math.min(cw,av);
    if(tk>0){b[k]=(b[k]||0)+tk;added+=tk}
    if(av<cw&&miss)miss[k]=(miss[k]||0)+(cw-av);
  }
  return added;
}
function loMissTxt(miss){
  const es=Object.entries(miss).filter(([,v])=>v>0);if(!es.length)return '';
  const top=es.slice(0,3).map(([k,v])=>`${ITEMS[k]?ITEMS[k][0]:k}×${v}`).join(', ');
  return top+(es.length>3?` (+${es.length-3} ชนิด)`:'');
}
function loAutoPass(id,pass){
  const h=getAct().find(x=>x.id===id);if(!h)return 0;
  const rl=RL(h),mag=rl==='mage'||rl==='healer',sc=rl==='scout',gd=rl==='guard';
  let added=0;
  if(pass===1){
    const hk=loBestPot(PKH);if(hk)added+=loTryAdd(id,hk,sc?3:2);
    if(mag){const mk=loBestPot(PKM);if(mk)added+=loTryAdd(id,mk,2);else added+=loTryAdd(id,'focus',2)}
    else if(gd)added+=loTryAdd(id,'ironp',1);
    else added+=loTryAdd(id,'might',1);
    return added;
  }
  const seq=gd?['ironp','food','cure','bandage','might','holy','wine']
    :mag?['focus','food','cure','ironp','holy','bandage','wine']
    :sc?['might','food','cure','holy','bandage','ironp','wine']
    :['might','food','cure','ironp','bandage','holy','wine'];
  for(const k of seq)added+=loTryAdd(id,k,k==='food'||k==='wine'?1:2);
  for(let guardLoop=0;guardLoop<14;guardLoop++){
    let step=0;
    const hk=loBestPot(PKH);if(hk)step+=loTryAdd(id,hk,1);
    if(mag){const mk=loBestPot(PKM);if(mk)step+=loTryAdd(id,mk,1)}
    step+=loTryAdd(id,'bandage',1);
    if(!step)step+=loTryAdd(id,'cure',1)+loTryAdd(id,'holy',1)+loTryAdd(id,'food',1)+loTryAdd(id,'might',1)+loTryAdd(id,'ironp',1);
    added+=step;if(!step)break;
  }
  return added;
}
function loAutoTeam(){
  if(!SEL||!SEL.ids.length)return say('กรุณาเลือกฮีโร่เข้าทีมก่อนจัดของ');
  SEL.bag={};SEL._loSv=0;
  let tot=0;
  for(const id of SEL.ids)tot+=loAutoPass(id,1);
  for(const id of SEL.ids)tot+=loAutoPass(id,2);
  fitBag();reopen();
  if(!tot)return say('ไม่มีไอเทมซัพพอร์ตในคลัง · ปรุงยาที่โบสถ์หรือทำเสบียงที่คลังเสบียงก่อน');
  say(`⚡ จัดของอัตโนมัติ (×2) ให้ทีมแล้ว ${tot} ชิ้น`);
}
function loAutoHero(id){
  const h=getAct().find(x=>x.id===id);if(!h)return;
  delete SEL.bag[id];SEL._loSv=0;
  const tot=loAutoPass(id,1)+loAutoPass(id,2);
  fitBag();reopen();
  if(!tot)return say(`ไม่มีไอเทมเหลือในคลังสำหรับ ${h.n}`);
  say(`⚡ จัดของให้ ${h.n} แล้ว ${tot} ชิ้น`);
}
function loClrTeam(){
  if(!SEL)return;
  SEL.bag={};SEL._loSv=0;reopen();
  say('🧹 ล้างของพกพาทั้งทีมแล้ว');
}
function loClrHero(id){
  const h=getAct().find(x=>x.id===id);if(!SEL)return;
  delete SEL.bag[id];SEL._loSv=0;reopen();
  say(`🧹 ล้างกระเป๋าของ ${h?h.n:'ฮีโร่'} แล้ว`);
}
function loSvTog(){
  if(!SEL)return;
  if(!SEL.ids.length)return say('เลือกฮีโร่และจัดของก่อนบันทึกชุด');
  const hasAny=SEL.ids.some(id=>loBagCnt(SEL.bag[id])>0);
  if(!SEL._loSv&&!hasAny)return say('ยังไม่มีไอเทมในกระเป๋าทีมที่จะบันทึก');
  SEL._loSv=SEL._loSv?0:1;reopen();
}
function loSlot(idx){
  if(!SEL||idx<0||idx>2)return;
  const R0=loRoot();
  if(SEL._loSv){
    if(!SEL.ids.length){SEL._loSv=0;reopen();return say('ยังไม่มีฮีโร่ในทีม')}
    const rec={h:{},s:[]};let tot=0;
    SEL.ids.forEach((id,i)=>{
      const cb=loCleanBag(SEL.bag[id]),c=loBagCnt(cb);
      rec.s[i]=cb;if(id>=0&&c>0)rec.h[id]=cb;tot+=c;
    });
    if(!tot){SEL._loSv=0;reopen();return say('ยังไม่มีไอเทมในกระเป๋าทีมที่จะบันทึก')}
    R0.mw[idx]=rec;SEL._loSv=0;
    try{if(typeof save==='function')save()}catch(e){}
    reopen();
    return say(`💾 บันทึกชุดพกพา Monster Wave "ชุด ${idx+1}" แล้ว (${tot} ชิ้น)`);
  }
  const rec=R0.mw[idx];
  if(!rec)return say(`ชุด ${idx+1} ยังว่างอยู่ · กด "💾 บันทึกชุดทีม" แล้วเลือกช่องนี้เพื่อบันทึก`);
  if(!SEL.ids.length)return say('กรุณาเลือกฮีโร่เข้าทีมก่อนโหลดชุด');
  SEL.bag={};
  let added=0;const miss={};
  SEL.ids.forEach((id,i)=>{
    const src=(rec.h&&rec.h[id])||(rec.s&&rec.s[i])||null;
    if(src)added+=loApplyBag(id,src,miss);
  });
  fitBag();reopen();
  const mt=loMissTxt(miss);
  if(!added&&mt)return say(`⚠️ โหลดชุด ${idx+1} ไม่ได้ · คลังไม่พอ: ${mt}`);
  if(!added)return say(`ชุด ${idx+1} ไม่มีไอเทมที่ใส่ได้กับทีมนี้`);
  say(mt?`🎒 โหลดชุด ${idx+1} แล้ว (${added} ชิ้น) · ขาด: ${mt}`:`🎒 โหลดชุด ${idx+1} ครบแล้ว (${added} ชิ้น)`);
}
function loSaveHero(id){
  const h=getAct().find(x=>x.id===id);if(!h)return;
  const R0=loRoot(),cb=loCleanBag(SEL.bag[id]),c=loBagCnt(cb);
  if(!c){delete R0.mwh[id];try{if(typeof save==='function')save()}catch(e){}reopen();return say(`ลบสูตรพกพาที่จำไว้ของ ${h.n} แล้ว`)}
  R0.mwh[id]=cb;try{if(typeof save==='function')save()}catch(e){}reopen();
  say(`💾 จำสูตรพกพา (×2) ของ ${h.n} แล้ว (${c} ชิ้น)`);
}
function loLoadHero(id){
  const h=getAct().find(x=>x.id===id);if(!h)return;
  const src=loRoot().mwh[id];
  if(!src)return say(`ยังไม่มีสูตรที่จำไว้สำหรับ ${h.n}`);
  delete SEL.bag[id];
  const miss={},added=loApplyBag(id,src,miss);
  fitBag();reopen();
  const mt=loMissTxt(miss);
  if(!added&&mt)return say(`⚠️ ดึงสูตรของ ${h.n} ไม่ได้ · คลังไม่พอ: ${mt}`);
  say(mt?`🧠 ดึงสูตรของ ${h.n} แล้ว (${added} ชิ้น) · ขาด: ${mt}`:`🧠 ดึงสูตรของ ${h.n} ครบแล้ว (${added} ชิ้น)`);
}
function giveMax(id,k){
  if(!SEL||!IK.includes(k))return;
  const h=getAct().find(x=>x.id===id);if(!h)return;
  const b=SEL.bag[id]=SEL.bag[id]||{},cp=capOf(h);
  if(!b[k]&&Object.keys(b).filter(x=>b[x]).length>=cp.n)return say(`พกได้สูงสุด ${cp.n} ชนิด`);
  const rw=Math.floor((cp.w-wOf(b))/iw(k)),av=Math.max(0,left(k)),add=Math.min(rw,av);
  if(add<=0)return say(av<=0?'ในคลังไม่มีแล้ว':`น้ำหนักเต็มแล้ว (${cp.w})`);
  b[k]=(b[k]||0)+add;SEL.pk=0;reopen();
}

// ---------- Scoped CSS ----------
const MCSS=`<style>
.mws{color:#f2eadc;font-family:var(--fb,Sarabun),sans-serif}
.mws .lg2{font-size:11.5px;color:#b8acc2;line-height:1.45}
/* Banner */
.mws .hero-ban{display:flex;gap:10px;align-items:center;border:1.2px solid #8a5648;border-radius:6px;background:linear-gradient(135deg,#321520 0%,#1c1322 65%,#120d17 100%);padding:9px;margin:0 0 8px;box-shadow:inset 0 1px 0 rgba(255,220,160,.16),0 4px 14px rgba(0,0,0,.5)}
.mws .hero-ban img.mthumb{width:76px;height:76px;object-fit:cover;border-radius:5px;border:1.5px solid #c8a55a;flex:none;background:#0e0a14}
.mws .hero-ban .meta{flex:1;min-width:0}
.mws .hero-ban .ttl{font:800 15px/1.2 var(--fh,Sarabun),sans-serif;color:#ffe4a6;text-shadow:0 1px 3px #000}
.mws .hero-ban .sub{font-size:11px;color:#d6c2b8;margin-top:2px}
.mws .qrow{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
.mws .qpill{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:700;padding:2px 8px;border-radius:4px;border:1px solid #6b4e44;background:#1a111e;color:#f5d48a}
.mws .qpill.ok{border-color:#3a8a5c;background:#11261b;color:#8ef0b2}
.mws .qpill.out{border-color:#9e3240;background:#2a1016;color:#ffa6b0}
.mws .qpill.rec{border-color:#8a6c44;background:#201718;color:#f5d48a}
/* Rules & Chips */
.mws .chips{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 8px}
.mws .chip{font-size:10.5px;color:#d6c8dc;background:#16101d;border:1px solid #4d3b46;border-radius:4px;padding:3px 7px}
.mws .chip.hl{border-color:#b58c52;background:linear-gradient(180deg,#2e1e16,#1b1210);color:#ffe4a6}
/* Primary CTA matching .dgs .btn.dgs-go */
.mws .actbar{display:flex;gap:6px;align-items:center;margin:0 0 8px}
html body #sheet .mws .actbar .btn.mainbtn{flex:1;min-height:42px;font:700 14px var(--fh,Sarabun),sans-serif!important;letter-spacing:.2px;border-radius:5px!important}
html body #sheet .mws .actbar .btn.mainbtn:not([disabled]){background:linear-gradient(180deg,#8c2a3e 0%,#521626 100%)!important;border:1.5px solid #f0c474!important;color:#fff6dc!important;box-shadow:inset 0 1px 0 rgba(255,236,185,.28),0 4px 14px rgba(155,34,54,.38)!important}
html body #sheet .mws .actbar .btn.mainbtn[disabled]{background:linear-gradient(180deg,#211b27,#15111b)!important;border:1px solid #483b4a!important;color:#7e7488!important;opacity:.85!important;box-shadow:none!important}
/* Team Box & Slots matching .dgs .dgs-box & .slots */
.mws .dgs-box{margin:7px 0 8px;padding:8px 9px;border-radius:5px;background:linear-gradient(180deg,#1c1624,#120e19);border:1px solid #584346;box-shadow:inset 0 1px 0 rgba(255,222,166,.08)}
.mws .dgs-hd{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:7px;flex-wrap:wrap}
.mws .dgs-hd-t{font:700 12.5px var(--fh,Sarabun),sans-serif;color:#f3dca8;display:flex;align-items:center;gap:5px}
.mws .dgs-hd-t small{font:600 11px var(--fb,Sarabun),sans-serif;color:#b8acc4;background:#110d17;border:1px solid #4b3b49;border-radius:3px;padding:0 6px}
html body #sheet .mws .dgs-hd .btn.g{padding:4px 9px!important;font-size:11.5px!important;min-height:28px!important;background:linear-gradient(180deg,#2c2231,#1b1521)!important;border:1px solid #8a6c4c!important;color:#f5dfb2!important;border-radius:4px!important}
.mws .slots{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px;margin:0}
.mws .sl{position:relative;border:1px solid #584346;border-radius:5px;background:linear-gradient(180deg,#211929,#130f1a);padding:4px 2px 4px;text-align:center;cursor:pointer;min-width:0;transition:border-color .15s,box-shadow .15s}
.mws .sl.e{border-style:dashed;border-color:#443543;background:#110d17;opacity:.75;cursor:default}
.mws .sl.f{border-color:#f0c474;background:linear-gradient(180deg,#30212b,#19121e);box-shadow:0 0 0 1px rgba(240,196,116,.45),0 0 10px rgba(220,164,74,.28)}
.mws .sl-em{width:44px;height:44px;margin:0 auto;border-radius:4px;border:1px dashed #4a3a48;background:#0c0912;display:flex;align-items:center;justify-content:center;color:#6c5c6e;font-size:17px}
.mws .sl .sl-pic{width:44px;height:44px;margin:0 auto;border-radius:4px;border:1px solid rgba(200,165,90,.28);background:radial-gradient(ellipse at 50% 45%,#281f32,#0e0b14);overflow:hidden;display:flex;align-items:center;justify-content:center}
.mws .sl .sl-pic canvas,.mws .sl img.pt{width:44px;height:44px;object-fit:contain;image-rendering:pixelated;display:block}
.mws .sl .nm{font-size:10px;font-weight:700;color:#f6ebda;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:3px}
.mws .sl.e .nm{color:#6e6274;font-weight:500}
.mws .sl .pos{font-size:8.5px;color:#c9b49a;line-height:1.15;margin-top:1px}
.mws .sl .cr{position:absolute;top:-7px;left:50%;transform:translateX(-50%);color:#ffd86a;font-size:13px;text-shadow:0 1px 3px #000,0 0 6px rgba(255,205,70,.65);z-index:3}
.mws .sl .bg{display:flex;justify-content:center;gap:2px;min-height:12px;flex-wrap:wrap;margin-top:2px}
.mws .sl .bg span{font-size:9px;color:#e6d8c4;display:inline-flex;align-items:center;background:rgba(10,8,14,.75);border:1px solid #433544;border-radius:3px;padding:0 2px}
/* Focus Hero Bag Box matching .dgs .fc */
.mws .fc{border:1px solid #b58c52;border-radius:5px;background:linear-gradient(180deg,#211928,#140f1b);padding:9px;margin:7px 0 9px;box-shadow:inset 0 1px 0 rgba(255,228,175,.14),0 3px 12px rgba(0,0,0,.45)}
.mws .fc .top{display:flex;gap:9px;align-items:center}
.mws .fc .fc-pic{width:56px;height:56px;flex:none;border-radius:5px;border:1px solid #967248;background:radial-gradient(ellipse at 50% 45%,#2c2136,#0e0b14);overflow:hidden;display:flex;align-items:center;justify-content:center}
.mws .fc .fc-pic canvas,.mws .fc img.pt{width:56px;height:56px;object-fit:contain;image-rendering:pixelated;display:block}
.mws .bs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px;margin:8px 0 6px}
.mws .bx{position:relative;height:44px;border-radius:5px;border:1px solid #7d5f42;background:linear-gradient(180deg,#1e1726,#120d18);display:flex;align-items:center;justify-content:center;cursor:pointer}
.mws .bx.e{border-style:dashed;border-color:#53424e;color:#8e7e90;font-size:20px;font-weight:300}
.mws .bx.e:active{background:#281e30}
.mws .bx b{position:absolute;right:3px;bottom:1px;font-size:10.5px;color:#fff3d2;text-shadow:0 1px 2px #000}
.mws .wb{display:flex;align-items:center;gap:6px;font-size:11px;color:#c2b4c8;margin-bottom:4px}
.mws .wb .t{flex:1;height:6px;background:#0e0a14;border:1px solid #443543;border-radius:3px;overflow:hidden}
.mws .wb .t i{display:block;height:100%;background:linear-gradient(90deg,#9c7238,#f0c978)}
.mws .wb .t i.x{background:linear-gradient(90deg,#9a2434,#eb5a6a)}
.mws .x2tag{display:inline-block;font-size:10px;font-weight:700;padding:1px 6px;border-radius:4px;background:#3a2214;color:#ffd88a;border:1px solid #9e6b34;margin-left:4px}
.mws .ir{display:flex;align-items:center;gap:8px;padding:6px 2px;border-top:1px solid #352938}
.mws .ir .n{flex:1;font-size:12px;color:#f2e7d8;min-width:0}
.mws .ir .n small{display:block;color:#a598b0;font-size:10px}
.mws .ir .st{display:flex;align-items:center;gap:5px}
.mws .ir .st b{min-width:18px;text-align:center;color:#ffe6b3}
.mws .ir button{width:30px;height:28px;padding:0!important}
html body #sheet .mws .ir .st .btn.mx{width:auto;padding:2px 7px!important;font-size:10px!important;min-width:36px;color:#f5d48a!important;border-color:#7c5e34!important}
.mws .pk{border:1px solid #7d5f42;border-radius:5px;background:#120d18;padding:7px 8px;margin:8px 0 2px}
.mws .pk .h{display:flex;align-items:center;gap:6px;font-weight:700;color:#f4dfa8;margin-bottom:4px}
.mws .pk .it{display:flex;align-items:center;gap:8px;padding:6px 5px;border-top:1px solid #2e2433;cursor:pointer;border-radius:4px}
.mws .pk .it:active{background:#251c2e}
.mws .pk .it.no{opacity:.42;cursor:default}
.mws .pk .it .n{flex:1;font-size:12px;color:#f0e6d8;min-width:0}
.mws .pk .it .n small{display:block;color:#a598b0;font-size:10px}
.mws .pk .it .q{font-size:11px;color:#d6c8dc;text-align:right;white-space:nowrap}
/* Loadouts matching .dgs .lo */
.mws .lo{border:1px solid #5c4644;border-radius:5px;background:linear-gradient(180deg,#1d1624,#120e19);padding:8px 9px;margin:7px 0 8px;box-shadow:inset 0 1px 0 rgba(255,222,166,.08)}
.mws .lo.sv{border-color:#f0c474;box-shadow:0 0 0 1px rgba(240,196,116,.45),0 0 12px rgba(220,164,74,.22)}
.mws .lo-h{display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;font-size:11.5px;color:#ebd8bc}
.mws .lo-h b{color:#ffe4a6}
.mws .lo-r{display:flex;gap:5px;flex-wrap:wrap;align-items:center}
html body #sheet .mws .lo-r .btn{padding:5px 8px!important;font-size:11.5px!important;min-height:30px!important;border-radius:4px!important}
.mws .lo-slot{flex:1;min-width:58px}
html body #sheet .mws .lo-r .btn.lo-slot.has{border-color:#9e7748!important;background:linear-gradient(180deg,#2e2228,#1a141c)!important;color:#ffe4ac!important}
html body #sheet .mws .lo-r .btn.lo-slot.sva{border-color:#f5c45e!important;background:linear-gradient(180deg,#543716,#2c1b0a)!important;color:#fff0c2!important}
.mws .fc-lo{display:flex;gap:4px;flex-wrap:wrap;margin:7px 0 5px}
html body #sheet .mws .fc-lo .btn{padding:4px 7px!important;font-size:10.5px!important;min-height:26px!important}
/* Hero Card Grid — 100% identical to Tower .dgs .hc + HV63 hv-r0..hv-r9 */
.mws .dgs-hint{font-size:11.5px;color:#c0b2c8;margin:4px 0 6px}
.mws .grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;align-items:stretch}
@media(min-width:520px){.mws .grid{grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}}
@media(max-width:340px){.mws .grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
:where(.mws .hc){position:relative;display:flex;flex-direction:column;min-width:0;padding:4px 4px 5px;border-radius:6px;border:1.5px solid #565b66;background:linear-gradient(180deg,#1d1826 0%,#100d17 100%);cursor:pointer;overflow:hidden;box-shadow:inset 0 1px 0 rgba(255,255,255,.07),0 4px 12px rgba(0,0,0,.48);transition:transform .12s,box-shadow .15s,border-color .15s}
.mws .hc:active{transform:scale(.97)}
:where(.mws .hc)::before{content:"";position:absolute;inset:2px;border-radius:4px;border:1px solid rgba(255,255,255,.07);pointer-events:none;z-index:2}
.mws .hc.on{border-color:#f2c96c!important;box-shadow:inset 0 0 0 1px rgba(255,235,170,.42),0 0 0 1.5px rgba(242,201,108,.65),0 0 14px rgba(235,176,66,.35)!important}
.mws .hc.dg-dis{opacity:.54;filter:saturate(.75)}
.mws .dg-top{position:relative;z-index:4;display:flex;align-items:center;justify-content:space-between;gap:2px;margin-bottom:3px;min-height:15px}
.mws .dg-gr{display:inline-flex;align-items:center;justify-content:center;padding:1px 4.5px;border-radius:2.5px;font:800 8.5px/1.15 var(--fd,Cinzel),serif;letter-spacing:.25px;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.85);border:1px solid rgba(255,255,255,.28);white-space:nowrap}
.mws .dg-rtag{display:inline-flex;align-items:center;gap:2px;padding:1px 4px;border-radius:2.5px;font:700 8.5px/1.15 var(--fh,Sarabun),sans-serif;white-space:nowrap;border:1px solid rgba(255,255,255,.16);background:rgba(12,9,18,.82);color:#d8cee6;max-width:58%;overflow:hidden;text-overflow:ellipsis}
.mws .dg-rtag.lead{background:linear-gradient(180deg,#6e4514,#3c2308);border-color:#ffd86e;color:#fff0be}
.mws .dg-rtag.in{background:rgba(16,58,36,.92);border-color:#5ee092;color:#a6ffc8}
.mws .dg-stage{position:relative;z-index:3;width:100%;aspect-ratio:1/1.02;border-radius:4px;overflow:hidden;border:1px solid rgba(255,255,255,.1);background:radial-gradient(ellipse 84% 76% at 50% 48%,rgba(120,92,155,.18) 0%,rgba(10,8,16,.92) 78%)}
.mws .dg-stage canvas.dg-cv{width:100%;height:100%;display:block;object-fit:contain;image-rendering:pixelated;image-rendering:crisp-edges}
.mws .dg-lv{position:absolute;left:3px;bottom:3px;z-index:4;padding:1px 4px;border-radius:2.5px;background:rgba(10,8,14,.86);border:1px solid rgba(235,200,130,.36);font:700 8.5px/1.15 var(--fb,Sarabun),sans-serif;color:#f6e2b3}
.mws .dg-wpb{position:absolute;right:3px;bottom:3px;z-index:4;padding:1px 4px;border-radius:2.5px;background:rgba(10,8,14,.86);border:1px solid rgba(255,255,255,.15);font:700 9px/1.15 var(--fb,Sarabun),sans-serif;color:#f3e6d0}
.mws .dg-el{position:absolute;right:3px;top:3px;z-index:4;padding:1px 4px;border-radius:2.5px;background:rgba(10,8,16,.86);border:1px solid rgba(255,255,255,.18);font:700 8.5px/1.15 var(--fb,Sarabun),sans-serif;white-space:nowrap}
.mws .dg-band{position:absolute;left:2px;right:2px;top:50%;transform:translateY(-50%);z-index:5;text-align:center;padding:2px 3px;border-radius:3px;font:700 9px/1.2 var(--fb,Sarabun),sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.75)}
.mws .dg-band.bad{background:rgba(66,14,22,.94);border:1px solid #ff6e7e;color:#ffd0d6}
.mws .dg-band.ref{background:rgba(56,34,12,.94);border:1px solid #f0b25a;color:#ffe2b0}
.mws .hc .ck{position:absolute;left:3px;top:3px;z-index:5;width:16px;height:16px;border-radius:3px;background:linear-gradient(180deg,#2ca862,#18683b);border:1px solid #96ffc2;color:#fff;font-size:10px;font-weight:800;line-height:14px;text-align:center}
.mws .dg-body{position:relative;z-index:4;display:flex;flex-direction:column;gap:2px;margin-top:4px;flex:1}
.mws .hc .nm{font:700 11.5px/1.2 var(--fh,Sarabun),sans-serif;color:#fff4dc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center}
.mws .dg-meta{font-size:9px;line-height:1.25;color:#cabfd4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center}
.mws .dg-meta.wp{color:#e6cfa4}
.mws .dg-stats{display:grid;grid-template-columns:1fr 1fr;gap:2px;margin-top:auto;padding-top:3px}
.mws .dg-st{background:rgba(9,7,14,.82);border:1px solid rgba(200,165,90,.2);border-radius:3px;padding:2px 3px;text-align:center;min-width:0}
.mws .dg-st span{display:block;font-size:7.5px;line-height:1.1;color:#a496b2}
.mws .dg-st b{display:block;font:700 9.5px/1.15 var(--fb,Sarabun),sans-serif;color:#f7ecd8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.mws .dg-st.atk b{color:#ffd89a}
.mws .hv-r0 .dg-gr{background:linear-gradient(180deg,#6c727e,#3f434c);border-color:#969ca8}
.mws .hv-r1 .dg-gr{background:linear-gradient(180deg,#3d9458,#1f5732);border-color:#74d694}
.mws .hv-r2 .dg-gr{background:linear-gradient(180deg,#387ee8,#1a468f);border-color:#84bcff}
.mws .hv-r3 .dg-gr{background:linear-gradient(180deg,#8d48e6,#4c1f8a);border-color:#cfa2ff}
.mws .hv-r4 .dg-gr{background:linear-gradient(180deg,#d98216,#7a4107);border-color:#ffd878;color:#fff8dc}
.mws .hv-r5 .dg-gr{background:linear-gradient(180deg,#cc2d64,#6e1134);border-color:#ff9ec0;color:#fff0f6}
.mws .hv-r6 .dg-gr{background:linear-gradient(180deg,#d92534,#751019);border-color:#ff8a94;color:#fff0f2}
.mws .hv-r7 .dg-gr{background:linear-gradient(180deg,#0c9c90,#064f49);border-color:#78fff2;color:#e6fffd}
.mws .hv-r8 .dg-gr{background:linear-gradient(180deg,#e0a018,#7d5106);border-color:#fff09e;color:#fffbe0}
.mws .hv-r9 .dg-gr{background:linear-gradient(135deg,#e832b8,#8f28d6,#d99818);border-color:#ffc4f2;color:#fff}
</style>`;

// ---------- Prep Screen UI (matches Tower .dgs + HV63) ----------
const mwRLab=r=>(typeof G.R!=='undefined'&&G.R[r])||['C','UC','R','SR','SSR','SSR+','UR','UR+','LR','LR+'][r]||'C';
const mwWpIco=h=>{try{return (typeof G.WT!=='undefined'&&G.WT[h.wp]&&G.WT[h.wp][1])||'⚔️'}catch(e){return'⚔️'}};
const mwElChip=h=>{try{if(typeof G.heroEl!=='function'||typeof G.EL!=='object')return'';const ek=G.heroEl(h),e=G.EL[ek];if(!e)return'';return`<span class="dg-el" style="color:${e[2]||'#fff'}" title="ธาตุ${e[0]||''}">${e[1]||''}</span>`}catch(e){return''}};

function open(){
  if(typeof G.B!=='undefined'&&G.B)return say('กำลังต่อสู้อยู่');
  const q=quota();
  const hs=getAct().filter(h=>!h.dead&&!h.bx).sort((a,b)=>getCpw(b)-getCpw(a));
  if(!SEL)SEL={ids:[],lead:null,bag:{},foc:null,pk:0};
  SEL.ids=SEL.ids.filter(i=>{const h=hs.find(x=>x.id===i);return h&&!badOf(h).length&&!refShown(h)});
  if(!SEL.ids.includes(SEL.lead))SEL.lead=SEL.ids.length?SEL.ids[0]:null;
  if(!SEL.ids.includes(SEL.foc)){SEL.foc=SEL.ids[SEL.ids.length-1]??null;SEL.pk=0}
  fitBag();

  const hb=id=>hs.find(h=>h.id===id);
  const useHvCv=!!(G.HV63&&typeof G.HV63.drawPortrait==='function');
  const posNames=['แถวหน้า 1','แถวหน้า 2','กลาง','แถวหลัง 1','แถวหลัง 2'];
  const slot=i=>{
    const id=SEL.ids[i];
    if(id==null)return `<div class="sl e"><div class="sl-em">+</div><div class="nm">ว่าง</div><div class="pos">${esc(posNames[i]||'')}</div><div class="bg"></div></div>`;
    const h=hb(id),b=SEL.bag[id]||{};
    const pos=(typeof G.PX_POSN!=='undefined'&&G.PX_POSN[i])||posNames[i]||'';
    const pic=useHvCv?`<div class="sl-pic"><canvas data-hid="${h.id}" width="88" height="88"></canvas></div>`:`<div class="sl-pic"><img class="pt" src="${hFace(h)}"></div>`;
    return `<div class="sl ${SEL.foc===id?'f':''}" onclick="MWAVE._f(${id})">${SEL.lead===id?'<span class="cr">♛</span>':''}${pic}<div class="nm">${esc(h.n)}</div><div class="pos">${esc(pos)}</div><div class="bg">${Object.keys(b).filter(k=>b[k]).map(k=>`<span>${IMG(k,10)}${b[k]}</span>`).join('')}</div></div>`;
  };

  const f=SEL.foc!=null?hb(SEL.foc):null;
  let foc='';
  if(f){
    const fb=SEL.bag[f.id]||{},cp=capOf(f),ks=Object.keys(fb).filter(k=>fb[k]),w=wOf(fb);
    const box=i=>{
      const k=ks[i];
      return k?`<div class="bx" onclick="MWAVE._pk(1)">${IMG(k,28)}<b>${fb[k]}</b></div>`:`<div class="bx e" onclick="MWAVE._pk(1)">+</div>`;
    };
    const availItems=IK.filter(k=>fb[k]||left(k)>0);
    const pick=SEL.pk?`<div class="pk"><div class="h"><span style="flex:1">เลือกไอเทมให้ ${esc(f.n)}</span><button type="button" class="btn g" style="padding:3px 10px;font-size:12px" onclick="MWAVE._pk(0)">ปิด</button></div>${
      availItems.length?availItems.map(k=>{
        const own=!!fb[k],full=!own&&ks.length>=cp.n,heavy=w+iw(k)>cp.w,lf=left(k),no=!own&&(full||heavy||lf<=0);
        const why=own?'พกอยู่แล้ว':full?'ช่องเต็ม':lf<=0?((PKH.includes(k)||PKM.includes(k))?'ไม่มีในคลัง · ปรุงที่โบสถ์':k==='food'?'ไม่มีในคลัง · ทำที่คลังเสบียง':'ไม่มีในคลัง'):heavy?'หนักเกิน':'';
        return `<div class="it ${no||own?'no':''}" ${no||own?'':`onclick="MWAVE._i(${f.id},'${k}')"`}>${IMG(k,26)}<div class="n">${esc(ITEMS[k][0])}<small>${esc(IDESC[k])} · หนัก ${iw(k)}</small></div><div class="q">ในคลัง ${Math.max(0,lf)}${why?`<br><span style="color:#ff9a8a">${esc(why)}</span>`:''}</div></div>`;
      }).join(''):`<div class="lg2" style="padding:8px 4px">ยังไม่มีของซัพพอร์ตในคลัง — ปรุงยาได้ที่โบสถ์ หรือทำเสบียงที่คลังเสบียง</div>`
    }</div>`:'';
    const fPic=useHvCv?`<div class="fc-pic"><canvas data-hid="${f.id}" width="112" height="112"></canvas></div>`:`<div class="fc-pic"><img class="pt" src="${hFace(f)}"></div>`;
    foc=`<div class="fc">
      <div class="top">
        ${fPic}
        <div style="flex:1;min-width:0">
          <b style="font-size:14px;color:#fff4dc">${SEL.lead===f.id?'<span style="color:#ffd86a">♛</span> ':''}${esc(f.n)}</b>
          <div class="lg2">Lv.${f.lv} · ${esc(raceN(f))} · พลัง ${fmt(getCpw(f))}</div>
          <div class="lg2">อาชีพหลัก <b>${esc(jobN(f))}</b> · อาชีพรอง ${esc(job2N(f))}</div>
          <div class="lg2">นิสัย: ${esc(trN(f))} · บทบาท: ${esc(RLN[RL(f)]||'')}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:4px">
          <button type="button" class="btn ${SEL.lead===f.id?'':'g'}" style="padding:5px 8px;font-size:12px" onclick="MWAVE._l(${f.id})">${SEL.lead===f.id?'♛ ลีดเดอร์':'ตั้งลีดเดอร์'}</button>
          <button type="button" class="btn g" style="padding:5px 8px;font-size:12px" onclick="MWAVE._t(${f.id})">เอาออก</button>
        </div>
      </div>
      <div class="lg2" style="margin-top:8px">ช่องพกของ <b>${ks.length}/${cp.n}</b> ชนิด <span class="x2tag">×2 จากหอคอย</span>${RL(f)==='scout'?' (สายธนู/ปืน พกได้ 10 ชนิด)':''}</div>
      <div class="bs">${Array.from({length:cp.n},(_,i)=>box(i)).join('')}</div>
      <div class="wb">น้ำหนัก <div class="t"><i class="${w>cp.w?'x':''}" style="width:${Math.min(100,w/cp.w*100)}%"></i></div><b style="color:#f3e6c8">${w}/${cp.w}</b></div>
      <div class="fc-lo">
        <button type="button" class="btn g" onclick="MWAVE._loAutoH(${f.id})">⚡ จัดให้ตัวนี้</button>
        <button type="button" class="btn g" onclick="MWAVE._loSvH(${f.id})">💾 จำของตัวนี้</button>
        <button type="button" class="btn ${loRoot().mwh[f.id]?'':'g'}" ${loRoot().mwh[f.id]?'':'disabled'} onclick="MWAVE._loLdH(${f.id})">🧠 ดึงที่จำไว้</button>
        <button type="button" class="btn g" ${ks.length?'':'disabled'} onclick="MWAVE._loClrH(${f.id})">🧹 ล้างตัวนี้</button>
      </div>
      ${ks.map(k=>`<div class="ir">${IMG(k,24)}<div class="n">${esc(ITEMS[k][0])}<small>${esc(IDESC[k])} · หนัก ${iw(k)}/ชิ้น</small></div><div class="st"><button type="button" class="btn g" onclick="MWAVE._r(${f.id},'${k}')">−</button><b>${fb[k]}</b><button type="button" class="btn g" ${left(k)>0&&w+iw(k)<=cp.w?'':'disabled'} onclick="MWAVE._i(${f.id},'${k}')">+</button><button type="button" class="btn g mx" ${left(k)>0&&w+iw(k)<=cp.w?'':'disabled'} onclick="MWAVE._imax(${f.id},'${k}')">MAX</button></div></div>`).join('')}
      ${pick}
    </div>`;
  }

  const card=h=>{
    const on=SEL.ids.includes(h.id),bd=badOf(h),rf=!on&&refShown(h);
    const r=Math.max(0,Math.min(9,h.r|0)),gr=mwRLab(r);
    const crHtml=r>=1?'<i class="hv-cr tl"></i><i class="hv-cr tr"></i><i class="hv-cr bl"></i><i class="hv-cr br"></i>':'';
    const rTag=SEL.lead===h.id?'<span class="dg-rtag lead">♛ ลีด</span>':on?'<span class="dg-rtag in">✓ ในทีม</span>':`<span class="dg-rtag">${esc(raceN(h))}</span>`;
    const reason=bd.map(k=>stI(k,h)).join(' · ')||(rf?'ความภักดีต่ำ: ไม่ยอมไป':'');const band=reason?`<span class="dg-band ${bd.length?'bad':'ref'}">${esc(reason)}</span>`:'';
    const p=getCpw(h),g=RL(h)==='guard',m=RL(h)==='mage'||RL(h)==='healer';
    const hpTx=pxK(p*4*(g?1.6:1)),atkTx=pxK(p*.16*(g?.55:1)),jb=jobN(h),rln=RLN[RL(h)];
    const stageBody=useHvCv?`<canvas class="dg-cv" data-hid="${h.id}" width="148" height="152"></canvas>`:`<img class="pt" src="${hFace(h)}" style="width:100%;height:100%;object-fit:contain;image-rendering:pixelated">`;
    return `<div class="hc hv-r${r}${on?' on':''}${bd.length||rf?' dg-dis':''}" ${bd.length||rf?'aria-disabled="true"':`onclick="MWAVE._t(${h.id})"`}>${crHtml}<div class="dg-top"><span class="dg-gr">${esc(gr)}</span>${rTag}</div><div class="dg-stage">${on?'<span class="ck">✓</span>':''}${mwElChip(h)}${stageBody}${band}<span class="dg-lv">Lv.${h.lv}</span><span class="dg-wpb" title="${esc(wpnN(h))}">${mwWpIco(h)}</span></div><div class="dg-body"><div class="nm">${esc(h.n)}</div><div class="dg-meta wp" title="${esc(wpnN(h))}">${esc(wpnN(h))}</div><div class="dg-meta" title="อาชีพ · นิสัย">${esc(jb)}${rln&&rln!==jb?' · '+esc(rln):''} · ${esc(trN(h))}</div>${reason?G.SSHeroReady?.chip(reason)||'':(!on&&h.loy>=20&&h.loy<40?G.SSHeroReady?.chip('ความภักดีต่ำ: อาจปฏิเสธ',false)||'':'')}<div class="dg-stats"><div class="dg-st" title="HP ในสมรภูมิ"><span>HP</span><b>${hpTx}</b></div><div class="dg-st atk" title="ATK ในสมรภูมิ"><span>${m?'เวท':'กายภาพ'}</span><b>${atkTx}</b></div></div></div></div>`;
  };

  const tp=SEL.ids.reduce((t,i)=>{const h=hb(i);return t+(h?getCpw(h):0)},0);
  const canStart=q.left>0&&SEL.ids.length>0&&SEL.lead!=null;
  const btnTxt=q.left<=0?'ครบโควต้า 2 ครั้ง/สัปดาห์แล้ว (รีเซ็ตวันจันทร์)':!SEL.ids.length?'⚔️ เลือกฮีโร่ก่อน (1–5 ตัว)':SEL.lead==null?'♛ ต้องตั้งลีดเดอร์ก่อน':`⚔️ เริ่มลุย Monster Wave (เหลือ ${q.left}/${q.max} ครั้ง)`;

  const sh=document.getElementById('sheet'),y0=sh?sh.scrollTop:0,cd=sh&&sh.querySelector('.card'),y1=cd?cd.scrollTop:0;
  const head=typeof shead==='function'?shead('Monster Wave · คลื่นมอนสเตอร์ 200 เวฟ'):`<h3 style="margin:0 0 8px">Monster Wave · คลื่นมอนสเตอร์ 200 เวฟ</h3>`;
  const html=head+MCSS+`<div class="mws">
    <div class="hero-ban">
      <img class="mthumb" src="${MAP_IMG}" alt="สมรภูมิล่มสลาย">
      <div class="meta">
        <div class="ttl">สมรภูมิล่มสลาย · 200 เวฟ</div>
        <div class="sub">ยืนหยัดต้านคลื่นมอนสเตอร์ 200 ตัว/เวฟ รอบจุดพักกลางแมพ ไม่มีเควส สู้ล้วนๆ</div>
        <div class="qrow">
          <span class="qpill ${q.left>0?'ok':'out'}">โควต้าสัปดาห์นี้: ${q.left}/${q.max} ครั้ง</span>
          <span class="qpill rec">สถิติสูงสุด: เวฟ ${q.best}/200</span>
        </div>
        <div class="lg2" style="margin-top:4px">${esc(q.reset)}</div>
      </div>
    </div>

    <div class="chips">
      <span class="chip">⏱ นับถอยหลัง 5 นาที/เวฟ</span>
      <span class="chip">🏕 จุดพักกลางแมพฟื้นแรง</span>
      <span class="chip">🌦 สุ่มอากาศ & พัก 2 นาที ทุก 5 เวฟ</span>
      <span class="chip">🚪 8 ประตูมอนเปิด-ปิดเมื่อมอนออก</span>
      <span class="chip hl">🎒 พกของซัพพอร์ต ×2 (ปกติ 6/12 · ธนู/ปืน 10/20)</span>
      <span class="chip">⛪ ล้มแล้วไม่ตายถาวร (ติดอ่อนล้า รักษาที่โบสถ์)</span>
    </div>

    <div class="actbar">
      <button type="button" class="btn mainbtn" ${canStart?'':'disabled'} onclick="MWAVE._go()">${esc(btnTxt)}</button>
    </div>

    <div class="dgs-box">
      <div class="dgs-hd">
        <span class="dgs-hd-t">⚔️ ขบวนทัพ Monster Wave <small>${SEL.ids.length}/5</small>${tp?` <small style="color:#ffe4a6">⚔️ ${fmt(tp)}</small>`:''}</span>
        <div style="display:flex;gap:4px">
          ${SEL.ids.length<5&&hs.length?`<button type="button" class="btn g" onclick="MWAVE._auto()">เลือก 5 ตัวแกร่งสุด</button>`:''}
          ${SEL.ids.length?`<button type="button" class="btn g" onclick="MWAVE._clr()">ล้างทีม</button>`:''}
        </div>
      </div>
      <div class="slots">${[0,1,2,3,4].map(slot).join('')}</div>
    </div>

    ${(()=>{const R0=loRoot(),sv=!!SEL._loSv,totBag=SEL.ids.reduce((t,id)=>t+loBagCnt(SEL.bag[id]),0);return`<div class="lo${sv?' sv':''}"><div class="lo-h"><span>🎒 <b>ชุดพกพาไอเทม (Loadouts ×2)</b></span><span>${sv?'<b style="color:#ffd87a">แตะชุด 1–3 เพื่อบันทึกทับ</b>':totBag?`พกแล้ว <b style="color:#f5d48a">${totBag}</b> ชิ้น`:'จัดของทั้งทีมใน 1 แตะ'}</span></div><div class="lo-r"><button type="button" class="btn" onclick="MWAVE._loAuto()">⚡ จัดอัตโนมัติ</button>${[0,1,2].map(i=>{const has=!!R0.mw[i];return`<button type="button" class="btn g lo-slot${sv?' sva':has?' has':''}" onclick="MWAVE._loSlot(${i})">${sv?`💾 ทับชุด ${i+1}`:`ชุด ${i+1}${has?' ✓':''}`}</button>`}).join('')}</div><div class="lo-r" style="margin-top:5px"><button type="button" class="btn ${sv?'':'g'}" style="flex:1" onclick="MWAVE._loSv()">${sv?'✕ ยกเลิกบันทึก':'💾 บันทึกชุดทีม'}</button><button type="button" class="btn g" style="flex:1" ${totBag?'':'disabled'} onclick="MWAVE._loClr()">🧹 ล้างของทั้งทีม</button></div></div>`})()}
    ${foc||(SEL.ids.length?'':'<div class="dgs-hint">แตะการ์ดฮีโร่ด้านล่างเพื่อจัดเข้าทีม (สูงสุด 5 ตัว) แล้วแตะช่องด้านบนเพื่อจัดกระเป๋า ×2</div>')}

    ${hs.length?`<div class="grid">${hs.map(card).join('')}</div>`:`<div class="lg2" style="padding:14px;text-align:center;border:1px dashed #4a3a48;border-radius:6px">ยังไม่มีฮีโร่ที่พร้อมลงสนาม</div>`}
  </div>`;

  if(typeof openSheet==='function')openSheet(html);
  if(useHvCv){
    try{
      const root=document.querySelector('#sheet .mws');
      if(root)root.querySelectorAll('canvas[data-hid]').forEach(cv=>{
        const h=hb(+cv.dataset.hid);if(h)G.HV63.drawPortrait(cv,h);
      });
    }catch(e){}
  }
  if(sh){sh.scrollTop=y0;const c2=sh.querySelector('.card');if(c2)c2.scrollTop=y1}
}

// ---------- Prep Screen Interactions ----------
function tog(id){
  if(!SEL)SEL={ids:[],lead:null,bag:{},foc:null,pk:0};
  const i=SEL.ids.indexOf(id);
  const hh=getAct().find(x=>x.id===id);
  if(i<0&&(!hh||hh.dead||hh.bx||hh.hub))return;
  if(i<0&&hh){
    const bd=badOf(hh);
    if(bd.length)return say(`${hh.n} ต้องรักษาหรือพักฟื้นก่อน: ${bd.map(k=>stI(k,hh)).join(' · ')}`);
    if(refuse(hh)){say(`${hh.n}: "${REFL[Math.random()*REFL.length|0]}"`);return open()}
  }
  if(i>=0){
    SEL.ids.splice(i,1);
    delete SEL.bag[id];
    if(SEL.lead===id)SEL.lead=SEL.ids.length?SEL.ids[0]:null;
    if(SEL.foc===id){SEL.foc=SEL.ids[SEL.ids.length-1]??null;SEL.pk=0}
  }else{
    if(SEL.ids.length>=5)return say('ทีมละไม่เกิน 5 ตัว');
    SEL.ids.push(id);
    if(SEL.lead==null)SEL.lead=id;
    SEL.foc=id;SEL.pk=0;
  }
  open();
}
function lead(id){if(!SEL)return;SEL.lead=id;open()}
function focus(id){if(!SEL)return;if(SEL.foc!==id)SEL.pk=0;SEL.foc=id;open()}
function pickModal(v){if(!SEL)return;SEL.pk=v?1:0;open()}
function give(id,k){
  if(!SEL||!IK.includes(k))return;
  const h=getAct().find(x=>x.id===id);if(!h)return;
  const b=SEL.bag[id]=SEL.bag[id]||{},cp=capOf(h);
  if(!b[k]&&Object.keys(b).filter(x=>b[x]).length>=cp.n)return say(`พกได้สูงสุด ${cp.n} ชนิด`);
  if(wOf(b)+iw(k)>cp.w)return say(`น้ำหนักเกิน (${cp.w})`);
  if(left(k)<=0)return say('ในคลังไม่มีแล้ว');
  b[k]=(b[k]||0)+1;
  SEL.pk=0;
  open();
}
function bagSub(id,k){
  if(!SEL)return;
  const b=SEL.bag[id];
  if(b&&b[k]>0){b[k]--;if(!b[k])delete b[k]}
  open();
}
function autoFill(){
  if(!SEL)SEL={ids:[],lead:null,bag:{},foc:null,pk:0};
  const hs=getAct().filter(h=>!h.dead&&!h.bx&&!badOf(h).length&&!refShown(h)).sort((a,b)=>getCpw(b)-getCpw(a));
  for(const h of hs){
    if(SEL.ids.length>=5)break;
    if(!SEL.ids.includes(h.id))SEL.ids.push(h.id);
  }
  if(SEL.ids.length&&SEL.lead==null)SEL.lead=SEL.ids[0];
  if(SEL.ids.length&&SEL.foc==null)SEL.foc=SEL.ids[0];
  open();
}
function clearTeam(){
  SEL={ids:[],lead:null,bag:{},foc:null,pk:0};
  open();
}
function startRun(){
  if(G.SSFW41?.guard?.()===false)return;
  const q=quota();
  if(q.left<=0)return say('ครบโควต้า 2 ครั้ง/สัปดาห์แล้ว รีเซ็ตวันจันทร์');
  if(!SEL||!SEL.ids.length)return say('กรุณาเลือกฮีโร่อย่างน้อย 1 ตัว');
  if(SEL.lead==null)return say('กรุณาตั้งลีดเดอร์ก่อนเริ่ม');
  if(SEL.ids.some(id=>{const h=getAct().find(x=>x.id===id);return !h||h.dead||h.bx||h.hub||badOf(h).length||refShown(h)})){say('ฮีโร่ไม่พร้อมลง Monster Wave · กรุณาเลือกใหม่');return open()}
  fitBag();
  for(const k of IK){
    const n=used(k);
    if(n>0&&have(k)<n){reopen();return say('ของในคลังไม่พอ · ปรับกระเป๋าใหม่แล้ว กรุณากดเริ่มอีกครั้ง')}
  }
  // Step 2 placeholder: combat loop connects here in Step 3 without consuming quota/items yet
  if(typeof G.MWAVE._startCombat==='function'){
    const bagSnap=JSON.parse(JSON.stringify(SEL.bag||{}));
    const entry={ids:[...SEL.ids],lead:SEL.lead,bag:bagSnap};
    const loader=G.SSLOAD;
    const state=getS();
    return loader?.on&&!loader.isBusy()?loader.run('',()=>{if(getS()===state&&!G.__SES_KICKED)return G.MWAVE._startCombat(entry)},{mode:'mwave'}):G.MWAVE._startCombat(entry);
  }
  say(`พร้อมลุย Monster Wave (ทีม ${SEL.ids.length} ตัว) · ระบบต่อสู้ 200 เวฟจะเปิดในขั้นที่ 3`);
}

// ---------- Menu Registration (ผจญภัย -> สำรวจ, right after bounty63) ----------
function menuSt(){
  const q=quota();
  if(q.left>0){
    return {
      t:`เหลือ ${q.left}/${q.max} ครั้ง/สัปดาห์`+(q.best?` · สูงสุดเวฟ ${q.best}`:''),
      c:'hot'
    };
  }
  return {t:'ครบโควต้าสัปดาห์นี้แล้ว (รีเซ็ตวันจันทร์)',c:''};
}

let stWrapped=false;
function injectMenuCss(){
  if(document.getElementById('mw-menu-css'))return;
  const st=document.createElement('style');
  st.id='mw-menu-css';
  st.textContent=`.menu59 .link59[data-k="mwave"]{border-color:#7a3848!important;background:linear-gradient(90deg,#2a141e 0%,#1d1328 100%)!important}.menu59 .link59[data-k="mwave"] strong{color:#ffe0b2}`;
  (document.head||document.documentElement).appendChild(st);
}

function registerMenu(){
  try{
    injectMenuCss();
    const U=G.UI2;
    if(!U||!U.FEAT)return;
    if(!U.FEAT.mwave){
      U.FEAT.mwave={
        n:'Monster Wave',
        i:'skull',
        d:'ป้องกันคลื่นมอน 200 เวฟ · เล่นได้ 2 ครั้ง/สัปดาห์',
        go:()=>open(),
        kw:'monster wave คลื่นมอน เวฟ 200 เอาชีวิตรอด ล่มสลาย'
      };
    }
    if(U.HUB&&U.HUB.war&&Array.isArray(U.HUB.war.L)){
      if(!U.HUB.war.L.some(x=>x.f==='mwave'||x.id==='mwave')){
        const bi=U.HUB.war.L.findIndex(x=>x.f==='bounty63');
        const entry={f:'mwave',d:'ป้องกันคลื่นมอน 200 เวฟ · 2 ครั้ง/สัปดาห์'};
        if(bi>=0)U.HUB.war.L.splice(bi+1,0,entry);
        else U.HUB.war.L.push(entry);
      }
    }
    if(Array.isArray(U.GRP)){
      const g=U.GRP.find(x=>x.id==='war');
      if(g&&Array.isArray(g.f)&&!g.f.includes('mwave'))g.f.push('mwave');
    }
    if(U.fx59&&typeof U.fx59.itemSt==='function'&&!stWrapped){
      const orig=U.fx59.itemSt;
      U.fx59.itemSt=function(x){
        if(x&&(x.f==='mwave'||x.id==='mwave'))return menuSt();
        return orig.apply(this,arguments);
      };
      stWrapped=true;
    }
  }catch(e){}
}

// ---------- Public API ----------
G.MWAVE={
  on:1,
  ver:'2.90.14',
  WEEK_MAX,
  MAP_IMG,
  MAP_META,
  open,
  quota,
  weekKey,
  capOf,
  ensureState,
  menuSt,
  _ready:id=>{const h=getAct().find(x=>x.id===id);return !!h&&!h.dead&&!h.bx&&!h.hub&&!badOf(h).length&&!refShown(h)},
  _t:tog,
  _l:lead,
  _f:focus,
  _pk:pickModal,
  _i:give,
  _imax:giveMax,
  _r:bagSub,
  _auto:autoFill,
  _loAuto:loAutoTeam,
  _loAutoH:loAutoHero,
  _loSlot:loSlot,
  _loSv:loSvTog,
  _loClr:loClrTeam,
  _loClrH:loClrHero,
  _loSvH:loSaveHero,
  _loLdH:loLoadHero,
  _clr:clearTeam,
  _go:startRun,
  _hFace:hFace,
  _jobN:jobN,
  _trN:trN,
  _IMG:IMG,
  _IK:IK,
  _ITEMS:ITEMS
};

registerMenu();
setTimeout(registerMenu,0);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',registerMenu);
})(window);

/* ============================================================================
 * Monster Wave — Step 3 & 4 (v2.90.20):
 * - 200-Wave Combat Engine (1-to-1 Tower Floors 1-200 + Real Tower mobDraw)
 * - Live Tower heroDraw() Combat Animations (Walk, 6-Frame Swing, Hurt, V2H)
 * - Real Tower Hero Skills (skl(h) + SK170 + SKX colors + DGSFX + Skill Banners)
 * - 100% Native Tower UI (#mw-stage / .tb / .pb / #mw-zm Zoom 1x/2x/4x / #mw-bar / #mw-log)
 * - Single Animated Pixel-Art Rift Portals + 116 Y-Depth Sorted Props (หน้าบังหลัง)
 * - Modest 5-Wave Milestone Rewards (Gold, Gems, Support Items)
 * ============================================================================ */
(function(G){
'use strict';
if(!G.MWAVE||!G.MWAVE.on)return;
const MW=G.MWAVE;
MW.ver='2.91.10';

const WORLD_W=2800, WORLD_H=2800;
const REST_ZONE={x:1400,y:1400,r:290};
const MAX_WAVE=200, WAVE_MOBS=200, WAVE_TIME=300, BREAK_TIME=120;
const MAX_LIVE_MOBS=38;

const DEFAULT_GATES=[
  {x:2644,y:1400,main:true,deg:0,inwardAngle:3.1416,gateWidth:92},
  {x:2278,y:2278,main:false,deg:45,inwardAngle:-2.3562,gateWidth:92},
  {x:1400,y:2644,main:true,deg:90,inwardAngle:-1.5708,gateWidth:92},
  {x:520,y:2278,main:false,deg:135,inwardAngle:-0.7843,gateWidth:92},
  {x:156,y:1400,main:true,deg:180,inwardAngle:0,gateWidth:92},
  {x:520,y:520,main:false,deg:225,inwardAngle:0.7854,gateWidth:92},
  {x:1398,y:156,main:true,deg:270,inwardAngle:1.5692,gateWidth:92},
  {x:2278,y:520,main:false,deg:315,inwardAngle:2.3551,gateWidth:92}
];

const WX={
  clear:[40,'☀️','แจ่มใส','ท้องฟ้าโปร่ง · ไม่มีผลกระทบจากสภาพอากาศ'],
  rain:[20,'🌧','ฝนตกหนัก','อาวุธระยะไกล/เวท มีโอกาสพลาด 18% · ธาตุน้ำ/สายฟ้า +20% · ธาตุไฟ −25%'],
  fog:[15,'🌫','หมอกหนา','ระยะยิงไกลลด 25% · ธาตุมืด +15% · แสง −10% · ครึ่งสัตว์ตีแรง +12%'],
  storm:[10,'⛈','พายุโหมกระหน่ำ','เคลื่อนที่ช้าลง 15% · พลังโจมตีลด 8% · ธาตุลม/สายฟ้า +25%'],
  snow:[10,'❄','หิมะตก','พลังงาน (Stamina) หมดเร็วขึ้น 50% · ธาตุน้ำแข็ง +25% · ธาตุไฟ −15%'],
  blood:[5,'🌕','จันทร์เลือด','มอนสเตอร์ตีแรงขึ้น 20% · ธาตุมืด +25% · แสง −15%']
};
function pickWx(exclude){
  let x=Math.random()*100;
  for(const k in WX){x-=WX[k][0];if(x<0){if(exclude&&k===exclude&&Math.random()<.65)return pickWx(null);return k}}
  return 'clear';
}

// ---------- Modest 5-Wave Milestone Rewards (Gold, Gems, Support Items & Enhancement Crystals mcrys1..mcrys5) ----------
const MW_CRYS_FALLBACK={
  mcrys1:'ผลึกเวทระดับต่ำสุด',
  mcrys2:'ผลึกเวทระดับต่ำ',
  mcrys:'ผลึกเวทระดับกลาง',
  mcrys4:'ผลึกเวทระดับสูง',
  mcrys5:'ผลึกเวทระดับพิเศษ'
};
function crysName(k){
  try{if(G.MATS&&G.MATS[k]&&G.MATS[k].n)return G.MATS[k].n}catch(e){}
  try{if(G.PXMAT&&G.PXMAT.MATS&&G.PXMAT.MATS[k]&&G.PXMAT.MATS[k].n)return G.PXMAT.MATS[k].n}catch(e){}
  return MW_CRYS_FALLBACK[k]||k;
}
function calcCrystalDrop(w){
  // ไล่ระดับผลึกเวทตีบวกที่มีอยู่จริงในเกมครบ 5 ระดับตลอด 200 เวฟ (ดรอปน้อยๆ พอดีไม่เฟ้อ)
  if(w<=40) return {k:'mcrys1', n:w<=20?1:2};      // เวฟ 5–40: รวม 12 ชิ้น (+1..+4)
  if(w<=80) return {k:'mcrys2', n:w<=60?1:2};      // เวฟ 45–80: รวม 12 ชิ้น (+5..+8)
  if(w<=125) return {k:'mcrys', n:w<=105?1:2};     // เวฟ 85–125: รวม 13 ชิ้น (+9..+12)
  if(w<=165) return {k:'mcrys4', n:w<=150?1:2};    // เวฟ 130–165: รวม 11 ชิ้น (+13..+16)
  return {k:'mcrys5', n:w===200?2:1};              // เวฟ 170–200: รวม 8 ชิ้น (+17..+20)
}
function calcMilestone(w){
  if(w<5||w%5!==0||w>MAX_WAVE)return null;
  let gold=0, gems=0, items=[], mats=[];
  if(w<=50){
    const idx=(w/5)-1;
    gold=400 + idx*120;
    gems=8 + Math.round(idx*1.3);
    if(w%10===0)items.push({k:w<=20?'hp3':'hp4', n:1});
  }else if(w<=100){
    const idx=((w-55)/5);
    gold=1800 + idx*190;
    gems=22 + Math.round(idx*1.4);
    if(w%10===0)items.push(w===60||w===80?{k:'food',n:2}:{k:'hp5',n:1});
  }else if(w<=150){
    const idx=((w-105)/5);
    gold=4000 + idx*280;
    gems=38 + Math.round(idx*1.9);
    if(w%10===0)items.push({k:w<=120?'hp5':'hp6', n:1});
  }else{
    const idx=((w-155)/5);
    gold=7000 + idx*550;
    gems=60 + Math.round(idx*3.3);
    if(w%10===0)items.push({k:w<=180?'hp6':'hp7', n:1});
    if(w===200)gems+=150;
  }
  const cd=calcCrystalDrop(w);
  if(cd&&cd.n>0)mats.push(cd);
  return {wave:w, gold, gems, items, mats};
}

// Reward balances are Numbers in the save, not signed 32-bit integers.
function mwRewardAdd(value, amount){
  const n=Number(value);
  const base=Number.isFinite(n)?Math.max(-Number.MAX_SAFE_INTEGER,Math.min(Number.MAX_SAFE_INTEGER,Math.trunc(n))):0;
  return Math.min(Number.MAX_SAFE_INTEGER,base+amount);
}
function grantMilestone(w){
  const r=calcMilestone(w);
  if(!r||!RUN||RUN.rw.list.some(x=>x.wave===w))return null;
  const st=getS();
  if(st){
    st.gold=mwRewardAdd(st.gold,r.gold);
    st.gems=mwRewardAdd(st.gems,r.gems);
    st.pot=st.pot||{};
    for(const it of r.items)st.pot[it.k]=mwRewardAdd(st.pot[it.k],it.n);
    st.mats=st.mats||{};
    for(const m of (r.mats||[]))st.mats[m.k]=mwRewardAdd(st.mats[m.k],m.n);
    try{if(typeof save==='function')save()}catch(e){}
  }
  RUN.rw.gold+=r.gold;
  RUN.rw.gems+=r.gems;
  for(const it of r.items)RUN.rw.pot[it.k]=(RUN.rw.pot[it.k]|0)+it.n;
  RUN.rw.mats=RUN.rw.mats||{};
  for(const m of (r.mats||[]))RUN.rw.mats[m.k]=(RUN.rw.mats[m.k]|0)+m.n;
  RUN.rw.list.push(r);
  const itTxt=r.items.map(it=>`${(MW._ITEMS&&MW._ITEMS[it.k]?MW._ITEMS[it.k][0]:it.k)} ×${it.n}`).join(', ');
  const mtTxt=(r.mats||[]).map(m=>`🔷 ${crysName(m.k)} ×${m.n}`).join(', ');
  addLog(`🎁 รางวัลผ่านเวฟ ${w}: 🪙 +${r.gold.toLocaleString('en-US')} · 💎 +${r.gems}${mtTxt?' · '+mtTxt:''}${itTxt?' · '+itTxt:''}`);
  return r;
}

// ---------- Real Tower Bridge (DG._mw) ----------
function getDG(){
  try{return (G.DG&&typeof G.DG._mw==='function')?G.DG._mw():null}catch(e){return null}
}

function getFloorRoster(w){
  const dg=getDG();
  const fl=Math.max(1,Math.min(MAX_WAVE,w|0));
  if(!dg||!dg.SP)return {title:`เวฟ ${fl}`,regular:[{k:'wolf',w:1}],bossKey:'knight',allKeys:['wolf','knight']};
  const {SP,SPX,FLS,WAVES,WAVES2,FN}=dg;
  let wvList=null;
  if(fl===1)wvList=WAVES;
  else if(fl===2)wvList=WAVES2;
  else if(FLS&&FLS[fl]&&FLS[fl].waves)wvList=FLS[fl].waves;

  const counts={}, bossKeys=[];
  const addK=(k,c)=>{
    if(!k||!SP[k])return;
    const x=SPX&&SPX[k];
    if(x&&x.obj)return;
    if(x&&x.boss){if(!bossKeys.includes(k))bossKeys.push(k);return}
    counts[k]=(counts[k]||0)+Math.max(1,c|0);
  };
  if(Array.isArray(wvList)){
    for(const wv of wvList){
      if(!wv||!Array.isArray(wv.list))continue;
      for(const e of wv.list){if(Array.isArray(e))addK(e[0],e[2]||1)}
    }
  }
  if(!Object.keys(counts).length){
    for(let fb=fl-1;fb>=1&&!Object.keys(counts).length;fb--){
      const fw=fb===1?WAVES:fb===2?WAVES2:(FLS&&FLS[fb]&&FLS[fb].waves);
      if(Array.isArray(fw))for(const wv of fw)for(const e of (wv.list||[]))if(Array.isArray(e))addK(e[0],e[2]||1);
    }
  }
  if(!Object.keys(counts).length)counts.wolf=1;

  const regular=Object.entries(counts).map(([k,wt])=>({k,w:wt}));
  let bossKey=bossKeys[bossKeys.length-1]||null;
  if(!bossKey){
    const sorted=[...regular].sort((a,b)=>{
      const sa=SP[a.k],sb=SP[b.k];
      const ba=(SPX&&SPX[a.k]&&SPX[a.k].big?5:0)+(sa?sa[3]:1);
      const bb=(SPX&&SPX[b.k]&&SPX[b.k].big?5:0)+(sb?sb[3]:1);
      return bb-ba;
    });
    bossKey=sorted[0]?sorted[0].k:'knight';
  }
  const title=(FN&&FN[fl]&&FN[fl][0])?FN[fl][0]:`ชั้น ${fl}`;
  return {title,regular,bossKey,allKeys:[...new Set([...regular.map(r=>r.k),...(bossKey?[bossKey]:[])])]};
}

function buildWaveSpawnPlan(w){
  const roster=getFloorRoster(w);
  const plan=[];
  const needBoss=(w%5===0);
  const regTotal=needBoss?(WAVE_MOBS-1):WAVE_MOBS;
  const sumW=roster.regular.reduce((a,r)=>a+r.w,0)||1;
  for(const r of roster.regular){
    const cnt=Math.max(1, Math.round(regTotal*(r.w/sumW)));
    for(let i=0;i<cnt&&plan.length<regTotal;i++)plan.push({k:r.k,kind:'mob'});
  }
  let idx=0;
  while(plan.length<regTotal){plan.push({k:roster.regular[idx%roster.regular.length].k,kind:'mob'});idx++}
  for(let i=plan.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    const tmp=plan[i];plan[i]=plan[j];plan[j]=tmp;
  }
  if(needBoss){
    const bPos=Math.min(plan.length, 119);
    plan.splice(bPos, 0, {k:roster.bossKey, kind:(w%10===0?'boss':'miniboss')});
  }
  return {roster,plan};
}

const P7_HEAL=[.15,.2,.27,.35,.45,.6,.8];
const esc=s=>typeof G.esc==='function'?G.esc(s):String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const getS=()=>{try{return (typeof S!=='undefined'&&S)?S:(G.S||null)}catch(e){return G.S||null}};
const getAct=()=>{try{if(typeof act==='function')return act()}catch(e){}const st=getS();return (st&&Array.isArray(st.h))?st.h:[]};
const getCpw=h=>{try{if(typeof cpw==='function')return cpw(h)}catch(e){}return Math.max(10,(h&&h.lv?h.lv*100:100))};
const RL=h=>{
  const w=h&&h.wp;
  return w==='tome'||w==='scepter'?'healer':w==='staff'?'mage':w==='shield'?'guard':(w==='bow'||w==='gun')?'scout':(w==='sword'||w==='axe'||w==='hammer')?'warrior':'melee';
};
const rnd=(a,b)=>a+Math.random()*(b-a);
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const fmtTime=s=>{
  const t=Math.max(0,Math.ceil(s));
  const m=Math.floor(t/60),sec=t%60;
  return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
};
const fmtK=v=>v>=1e6?(v/1e6).toFixed(1)+'M':v>=1e4?(v/1e3).toFixed(1)+'K':Math.round(v);
const hsh=i=>{const v=Math.sin(i*127.1+311.7)*43758.5453;return v-Math.floor(v)};

// Map image loader
let MAP_IMG_EL=null, MAP_IMG_OK=false;
function loadMapImg(){
  if(MAP_IMG_EL)return MAP_IMG_EL;
  MAP_IMG_EL=new Image();
  MAP_IMG_EL.onload=()=>{MAP_IMG_OK=true};
  MAP_IMG_EL.src=MW.MAP_IMG||'assets/mwave/mwave_map.webp';
  return MAP_IMG_EL;
}

// ---------- Y-Depth Sorted Props Atlas (หน้าบังหลัง) ----------
const PROPS_DATA={"atlas":"assets/mwave/mwave_props.webp","rects":{"banner":[4,4,13,33],"brazier":[21,4,12,22],"campfire":[37,4,19,21],"cart":[60,4,27,20],"crate1":[91,4,13,13],"crate2":[108,4,11,12],"crys_p":[123,4,19,19],"dead_tr1":[146,4,23,34],"dead_tr2":[173,4,16,22],"dummy":[193,4,14,24],"gate":[211,4,40,33],"lamp":[255,4,11,28],"obelisk":[270,4,10,26],"rack":[284,4,19,22],"shrine":[307,4,16,26],"statue":[327,4,20,39],"tower_r":[351,4,22,46],"tw9_banner":[377,4,12,26],"tw_flag":[393,4,21,36],"tw_palisade":[418,4,56,24],"tw_tent":[4,54,40,34],"tw_wagon":[48,54,34,30]},"items":[["tower_r",1586,186,5.0,0],["tower_r",1210,188,5.0,0],["brazier",1502,242,4.4,0],["brazier",1294,244,4.4,0],["tw_flag",1602,258,3.8,0],["tw_flag",1194,260,3.8,0],["dead_tr2",1626,354,4.2,0],["dead_tr1",1850,400,4.2,0],["brazier",964,408,4.2,0],["obelisk",678,462,4.2,0],["obelisk",2118,462,4.2,0],["crys_p",620,474,4.4,0],["crys_p",2176,474,4.4,0],["lamp",1294,510,4.0,0],["lamp",1502,510,4.0,0],["crys_p",474,620,4.4,0],["crys_p",2322,620,4.4,0],["obelisk",2334,678,4.2,0],["obelisk",462,678,4.2,0],["dead_tr1",616,710,4.4,0],["dead_tr2",2204,730,4.4,0],["crate1",824,756,4.0,0],["tw_tent",730,780,4.4,0],["gate",2032,790,4.8,0],["brazier",408,820,4.2,0],["tw_flag",650,824,3.8,0],["tw9_banner",1980,830,3.8,0],["tw9_banner",2084,830,3.8,0],["statue",1908,850,4.4,0],["statue",2156,850,4.4,1],["obelisk",2360,852,4.2,0],["tw_wagon",884,856,4.0,0],["brazier",696,884,4.0,0],["brazier",1296,900,4.0,0],["brazier",1504,900,4.0,0],["crys_p",2032,904,4.4,0],["tw_palisade",796,936,3.8,0],["brazier",1928,940,4.2,0],["obelisk",312,1040,4.2,0],["obelisk",2436,1068,4.2,0],["obelisk",1608,1190,4.4,0],["obelisk",1190,1190,4.4,0],["tw_flag",2540,1196,3.8,0],["tw_flag",260,1196,3.8,0],["tower_r",2612,1212,5.0,0],["tower_r",186,1212,5.0,0],["brazier",1234,1234,4.6,0],["brazier",1564,1234,4.6,0],["brazier",1900,1296,4.0,0],["lamp",2290,1296,4.0,0],["brazier",900,1296,4.0,0],["lamp",510,1296,4.0,0],["brazier",2556,1296,4.4,0],["brazier",242,1296,4.4,0],["shrine",1400,1304,4.8,0],["banner",1288,1332,4.4,0],["banner",1512,1332,4.4,1],["campfire",1400,1420,5.4,0],["rack",1496,1448,4.2,0],["crate1",1304,1460,4.2,0],["dummy",1536,1484,3.8,0],["crate2",1344,1492,4.2,0],["brazier",1900,1504,4.0,0],["lamp",2290,1504,4.0,0],["brazier",900,1504,4.0,0],["lamp",510,1504,4.0,0],["brazier",2556,1504,4.4,0],["brazier",244,1504,4.4,0],["brazier",1564,1564,4.6,0],["brazier",1234,1564,4.6,0],["tower_r",2612,1588,5.0,0],["tower_r",188,1588,5.0,0],["tw_flag",2540,1604,3.8,0],["tw_flag",260,1604,3.8,0],["obelisk",1608,1608,4.4,0],["obelisk",1190,1608,4.4,0],["crys_p",2430,1740,4.2,0],["brazier",316,1744,4.2,0],["brazier",816,1896,4.2,0],["brazier",1504,1900,4.0,0],["brazier",1296,1900,4.0,0],["obelisk",924,1916,4.2,0],["obelisk",668,1924,4.4,0],["brazier",1920,1930,4.2,0],["crys_p",2144,1936,4.4,0],["obelisk",2352,1956,4.2,0],["crys_p",414,1960,4.2,0],["tw_flag",908,1970,3.6,0],["tower_r",2032,1980,5.0,0],["cart",792,1990,4.6,0],["tw9_banner",2108,2020,3.8,0],["crate1",892,2030,4.0,0],["crate2",720,2040,4.0,0],["statue",1908,2050,4.4,0],["dead_tr2",2188,2068,4.4,0],["dead_tr1",636,2080,4.4,0],["tw_palisade",2068,2092,3.8,0],["obelisk",2334,2118,4.2,0],["obelisk",462,2118,4.2,0],["crys_p",2322,2176,4.4,0],["crys_p",474,2176,4.4,0],["lamp",1504,2290,4.0,0],["lamp",1296,2290,4.0,0],["crys_p",2176,2322,4.4,0],["crys_p",620,2322,4.4,0],["obelisk",2118,2334,4.2,0],["obelisk",678,2334,4.2,0],["crys_p",1828,2376,4.2,0],["dead_tr2",952,2386,4.2,0],["brazier",1162,2482,4.2,0],["tw_flag",1604,2540,3.8,0],["tw_flag",1196,2540,3.8,0],["brazier",1504,2556,4.4,0],["brazier",1296,2556,4.4,0],["tower_r",1588,2612,5.0,0],["tower_r",1212,2612,5.0,0]]};
let PROP_ATLAS_EL=null, PROP_ATLAS_OK=false;
const SOLID_PROP_R={tower_r:34,obelisk:18,statue:20,shrine:22,tw_tent:28,tw_wagon:26,crys_p:22};
const SOLID_PROPS=(PROPS_DATA&&Array.isArray(PROPS_DATA.items))
  ?PROPS_DATA.items.filter(p=>SOLID_PROP_R[p[0]]).map(p=>({x:p[1],y:p[2],r:SOLID_PROP_R[p[0]]}))
  :[];
function pushOutProps(e, er){
  for(let i=0;i<SOLID_PROPS.length;i++){
    const p=SOLID_PROPS[i], dx=e.x-p.x, dy=e.y-p.y, minD=p.r+er;
    if(Math.abs(dx)>=minD||Math.abs(dy)>=minD)continue;
    const d=Math.hypot(dx,dy);
    if(d<minD){
      const nx=d>0.01?dx/d:1, ny=d>0.01?dy/d:0;
      const push=minD-d;
      e.x+=nx*push; e.y+=ny*push;
    }
  }
}
function loadPropAtlas(){
  if(PROP_ATLAS_EL)return PROP_ATLAS_EL;
  PROP_ATLAS_EL=new Image();
  PROP_ATLAS_EL.onload=()=>{PROP_ATLAS_OK=true};
  PROP_ATLAS_EL.src=PROPS_DATA.atlas||'assets/mwave/mwave_props.webp';
  return PROP_ATLAS_EL;
}

// ---------- Authentic 4-Frame Animated Lobby Props (LPROPS e0a07bdec3.webp) ----------
const MW_LP_SPEC={
  banner:[348,72,287,80,13,33,104,4],
  brazier:[438,101,226,121,12,22,122,4],
  campfire:[49,276,327,385,19,21,296,4],
  crys_p:[666,376,779,525,19,19,394,4],
  lamp:[475,177,871,243,11,28,204,4],
  obelisk:[145,51,128,40,10,26,76,4],
  shrine:[476,135,880,161,16,26,160,4]
};
let MW_ANIM_CV=null, MW_ANIM_MAP=null, MW_ANIM_LOADING=false;
function loadLobbyAnimProps(){
  if(MW_ANIM_CV||MW_ANIM_LOADING)return;
  const src=(G.LPROPS&&G.LPROPS.img)||(G.TWI&&G.TWI['e0a07bdec3'])||'assets/twimg/e0a07bdec3.webp?v=2.67.0';
  MW_ANIM_LOADING=true;
  const im=new Image();
  im.onload=()=>{
    try{
      const keys=Object.keys(MW_LP_SPEC);
      const rows=keys.map(k=>MW_LP_SPEC[k]);
      let pol=im;
      if(G.SSTOWN60&&typeof G.SSTOWN60.sheet==='function'){
        try{const p2=G.SSTOWN60.sheet(im,rows);if(p2&&p2.width)pol=p2}catch(e){}
      }
      let maxW=0, totH=0;
      for(const k of keys){
        const r=MW_LP_SPEC[k], w=r[4], h=r[5], nf=r[7];
        maxW=Math.max(maxW, w*nf + (nf-1));
        totH+=h+2;
      }
      const cv=document.createElement('canvas');
      cv.width=maxW; cv.height=totH;
      const g=cv.getContext('2d');
      g.imageSmoothingEnabled=false;
      const map={}; let cy=0;
      for(const k of keys){
        const r=MW_LP_SPEC[k], sx=r[2], sy=r[3], w=r[4], h=r[5], nf=r[7];
        const stripW=w*nf + (nf-1);
        g.drawImage(pol, sx, sy, stripW, h, 0, cy, stripW, h);
        map[k]={sx:0, sy:cy, w, h, nf};
        cy+=h+2;
      }
      if(pol!==im){try{pol.width=0;pol.height=0}catch(e){}}
      MW_ANIM_CV=cv; MW_ANIM_MAP=map;
    }catch(e){MW_ANIM_LOADING=false}
  };
  im.onerror=()=>{MW_ANIM_LOADING=false};
  im.src=src;
}

// ---------- Single Crisp Pixel-Art Animated Rift Sprite ----------
let RIFT_SPR=null;
function getRiftSprite(){
  if(RIFT_SPR)return RIFT_SPR;
  const sz=64, c0=sz/2, rad=29;
  const cv=document.createElement('canvas');
  cv.width=sz;cv.height=sz;
  const c=cv.getContext('2d');
  for(let y=0;y<sz;y+=2){
    for(let x=0;x<sz;x+=2){
      const dx=x+1-c0, dy=y+1-c0;
      const dr=Math.hypot(dx,dy);
      if(dr>rad+2)continue;
      const ang=Math.atan2(dy,dx);
      const swirl=Math.sin(ang*5 + dr*0.24)*3.2 + Math.cos(ang*9 - dr*0.18)*1.6;
      const eff=dr+swirl;
      let col=null;
      if(eff<rad*0.24)col='#fff0c2';
      else if(eff<rad*0.44)col='#ff4c5e';
      else if(eff<rad*0.68)col='#a81a4e';
      else if(eff<rad*0.88)col='#441038';
      else if(eff<rad)col='rgba(20,6,24,0.75)';
      if(col){c.fillStyle=col;c.fillRect(x,y,2,2)}
    }
  }
  RIFT_SPR=cv;
  return cv;
}

// ---------- 100% Native Tower Combat UI CSS (mirrors #dgov / #dgbar / #dgzm / #dglog) ----------
function ensureCombatCss(){
  if(document.getElementById('mw-combat-css'))return;
  const st=document.createElement('style');
  st.id='mw-combat-css';
  st.textContent=`
#mw-stage{position:fixed;inset:0;z-index:9000;background:#05030a;display:flex;flex-direction:column;user-select:none;-webkit-user-select:none;font:13px var(--fb,Kanit,Sarabun),sans-serif;color:#f4ecff}
#mw-stage .tb{position:relative;display:flex;gap:5px;align-items:center;padding:8px 10px;background:linear-gradient(180deg,#1e132c 0%,#100918 100%);border-bottom:1.5px solid rgba(235,222,255,.72);box-shadow:0 2px 16px rgba(145,85,255,.32),inset 0 -2px 0 #120a1c,inset 0 -3px 0 rgba(210,190,245,.28);z-index:4}
#mw-stage .tt{flex:1;line-height:1.18;min-width:0}
#mw-stage .tt b{display:block;font-size:14px;color:#fff;letter-spacing:.2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 0 8px rgba(185,110,255,.9),0 1px 2px #000}
#mw-stage .tt small{display:block;font-size:10.5px;color:#d2c0f0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 0 6px rgba(155,95,255,.45);cursor:pointer}
#mw-stage .tt small.warn{color:#ffd08a}
#mw-stage .tt small.crit{color:#ff9aa6}
#mw-stage .pb{position:relative;border:1px solid rgba(232,220,255,.68);background:linear-gradient(135deg,#2a1b3f,#150d22);color:#f5eeff;border-radius:3px;padding:5px 9px;font:700 11px var(--fb,Kanit,Sarabun),sans-serif;letter-spacing:.2px;cursor:pointer;white-space:nowrap;box-shadow:inset 0 0 0 1.5px #11091b,inset 0 0 0 2.5px rgba(215,198,248,.22),0 0 10px rgba(145,85,255,.25);text-shadow:0 0 6px rgba(175,105,255,.75)}
#mw-stage .pb.on{background:linear-gradient(135deg,#56348c,#2d1852);color:#fff;border-color:#fff;box-shadow:inset 0 0 0 1.5px #1e1036,inset 0 0 10px rgba(215,170,255,.4),0 0 12px rgba(190,120,255,.78);text-shadow:0 0 8px rgba(220,175,255,1)}
#mw-stage .pb.r{border-color:rgba(255,165,185,.82);background:linear-gradient(135deg,#3e1424,#1d0810);color:#ffe0e6;box-shadow:inset 0 0 0 1.5px #19070e,inset 0 0 0 2.5px rgba(255,150,175,.22),0 0 10px rgba(220,45,85,.35);text-shadow:0 0 7px rgba(255,80,115,.9)}
#mw-bossbar{display:none;padding:5px 10px;background:linear-gradient(180deg,#240d18,#14070e);border-bottom:1px solid rgba(255,150,175,.55);z-index:4}
#mw-bossbar .bn{display:flex;justify-content:space-between;font-size:11px;font-weight:700;color:#ffe0e6;margin-bottom:3px;text-shadow:0 0 6px rgba(255,80,115,.8)}
#mw-bossbar .bt{height:6px;background:rgba(12,6,20,.92);border:1px solid rgba(255,165,185,.35);border-radius:2px;overflow:hidden}
#mw-bossbar .bt i{display:block;height:100%;background:linear-gradient(90deg,#c8303e,#ff7a5a)}
#mw-break{display:none;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;background:linear-gradient(130deg,rgba(32,22,48,.96),rgba(18,28,24,.96));border-bottom:1px solid rgba(168,255,208,.55);z-index:4}
#mw-break .btl{font-size:12px;font-weight:700;color:#a8ffd0;text-shadow:0 0 6px rgba(70,220,140,.65)}
#mw-break .bsub{font-size:10px;color:#dfd2f5}
#mw-wrap{position:relative;flex:1;min-height:0;overflow:hidden;display:flex}
#mw-cv{flex:1;width:100%;min-height:0;touch-action:none;display:block}
#mw-zm{position:absolute;right:8px;top:8px;z-index:4;display:flex;gap:4px;touch-action:manipulation}
#mw-zm .pb{padding:4px 8px;min-width:34px;text-align:center;font-size:11px}
#mw-cap{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);width:min(90vw,390px);z-index:9;pointer-events:none}
#mw-cap .nt.mh{position:relative;padding:6px;filter:drop-shadow(0 0 10px rgba(235,220,255,.88)) drop-shadow(0 0 26px rgba(150,95,255,.68));animation:mwnin .35s cubic-bezier(.2,.9,.3,1) both}
#mw-cap .nt.mh.o{animation:mwnout .4s ease-in both}
#mw-cap .nt.mh .mhin{position:relative;padding:16px 26px;text-align:center;background:linear-gradient(125deg,rgba(44,28,64,.96) 0%,rgba(18,11,28,.98) 40%,rgba(32,20,48,.96) 65%,rgba(14,8,22,.98) 100%);border:1.5px solid rgba(242,234,255,.92);box-shadow:inset 0 0 0 2px #140c1e,inset 0 0 0 3px rgba(220,205,245,.42),inset 0 0 28px rgba(120,65,200,.28),0 10px 34px rgba(0,0,0,.72);border-radius:4px;overflow:hidden}
#mw-cap .nt.mh .mhin::before{content:'';position:absolute;inset:0;background:linear-gradient(115deg,transparent 0%,rgba(255,255,255,.06) 26%,transparent 28%,transparent 62%,rgba(255,255,255,.05) 76%,transparent 78%);pointer-events:none}
#mw-cap .nt.mh .mc{position:absolute;width:30px;height:30px;z-index:2;pointer-events:none;filter:drop-shadow(0 0 5px rgba(255,255,255,.95))}
#mw-cap .nt.mh .mc.tl{top:0;left:0}#mw-cap .nt.mh .mc.tr{top:0;right:0;transform:scaleX(-1)}#mw-cap .nt.mh .mc.bl{bottom:0;left:0;transform:scaleY(-1)}#mw-cap .nt.mh .mc.br{bottom:0;right:0;transform:scale(-1,-1)}
#mw-cap .nt.mh .l1,#mw-cap .nt.mh .l2{position:relative;z-index:1;color:#ffffff;font-family:var(--fb,Kanit,Sarabun),sans-serif;font-weight:800;letter-spacing:.3px;text-shadow:0 0 8px rgba(185,105,255,.98),0 0 18px rgba(150,60,255,.85),0 2px 3px #000}
#mw-cap .nt.mh .l1{font-size:18px;line-height:1.35}
#mw-cap .nt.mh .l2{font-size:13px;font-weight:600;line-height:1.4;margin-top:4px;color:#f6eeff}
#mw-cap .nt.mh.c{filter:drop-shadow(0 0 10px rgba(255,195,210,.92)) drop-shadow(0 0 24px rgba(220,45,85,.72))}
#mw-cap .nt.mh.c .l1,#mw-cap .nt.mh.c .l2{text-shadow:0 0 8px rgba(255,80,115,.98),0 0 16px rgba(210,30,65,.88),0 2px 3px #000}
#mw-cap .nt.mh.a{filter:drop-shadow(0 0 10px rgba(255,240,185,.95)) drop-shadow(0 0 26px rgba(245,180,55,.78))}
#mw-cap .nt.mh.a .mhin{border-color:rgba(255,226,138,.95)}
#mw-cap .nt.mh.a .l1,#mw-cap .nt.mh.a .l2{text-shadow:0 0 8px rgba(255,215,90,.98),0 0 18px rgba(235,155,35,.88),0 2px 3px #000}
#mw-cap .nt.mh.d{filter:drop-shadow(0 0 9px rgba(248,236,210,.9)) drop-shadow(0 0 20px rgba(205,165,95,.68))}
#mw-cap .nt.mh.d .l1,#mw-cap .nt.mh.d .l2{text-shadow:0 0 7px rgba(240,205,130,.95),0 0 15px rgba(185,135,65,.82),0 2px 3px #000}
#mw-cap .nt.mh.w{filter:drop-shadow(0 0 9px rgba(210,235,255,.9)) drop-shadow(0 0 22px rgba(95,165,255,.65))}
#mw-cap .nt.mh.w .l1,#mw-cap .nt.mh.w .l2{text-shadow:0 0 8px rgba(120,195,255,.95),0 0 16px rgba(70,135,235,.82),0 2px 3px #000}
@keyframes mwnin{from{opacity:0;transform:scale(.9) translateY(10px)}to{opacity:1;transform:none}}
@keyframes mwnout{to{opacity:0;transform:scale(.95) translateY(-8px)}}
#mw-cd{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);width:min(86vw,340px);z-index:10;pointer-events:none;display:none}
#mw-cd.show{display:block}
#mw-cd .nt.mh{position:relative;padding:6px;filter:drop-shadow(0 0 10px rgba(210,235,255,.88)) drop-shadow(0 0 24px rgba(110,140,255,.65))}
#mw-cd .nt.mh .mhin{position:relative;padding:16px 22px 14px;text-align:center;background:linear-gradient(135deg,rgba(32,20,52,.96) 0%,rgba(14,9,24,.98) 50%,rgba(24,15,40,.96) 100%);border:1.5px solid rgba(226,238,255,.92);box-shadow:inset 0 0 0 2px #120a1c,inset 0 0 0 3px rgba(180,210,255,.35),0 12px 36px rgba(0,0,0,.78);border-radius:4px}
#mw-cd .nt.mh .mc{position:absolute;width:28px;height:28px;z-index:2;pointer-events:none;filter:drop-shadow(0 0 4px rgba(255,255,255,.95))}
#mw-cd .nt.mh .mc.tl{top:0;left:0}#mw-cd .nt.mh .mc.tr{top:0;right:0;transform:scaleX(-1)}#mw-cd .nt.mh .mc.bl{bottom:0;left:0;transform:scaleY(-1)}#mw-cd .nt.mh .mc.br{bottom:0;right:0;transform:scale(-1,-1)}
#mw-cd .cd-top{font-size:13px;font-weight:700;color:#cfe4ff;letter-spacing:.3px;text-shadow:0 1px 2px #000}
#mw-cd .cd-num{font-size:64px;font-weight:900;line-height:1.05;margin:4px 0;color:#fff;text-shadow:0 0 14px rgba(155,195,255,.98),0 0 32px rgba(120,90,255,.88),0 3px 6px #000;animation:mwcdpop .42s cubic-bezier(.2,.9,.3,1)}
#mw-cd .cd-bar{height:5px;border-radius:3px;background:rgba(255,255,255,.14);overflow:hidden;margin:6px auto 8px;width:82%}
#mw-cd .cd-bar i{display:block;height:100%;background:linear-gradient(90deg,#70b8ff,#d8a8ff);transition:width .12s linear}
#mw-cd .cd-sub{font-size:12px;color:#e6dcff;font-weight:600;text-shadow:0 1px 2px #000}
@keyframes mwcdpop{from{opacity:0;transform:scale(1.45)}to{opacity:1;transform:scale(1)}}
#mw-bar{display:flex;gap:7px;overflow-x:auto;padding:8px 8px 7px;transform:translateZ(0);contain:layout style;background:linear-gradient(180deg,#150d22 0%,#0a0612 100%);border-top:1.5px solid rgba(235,222,255,.7);box-shadow:0 -2px 16px rgba(145,85,255,.3),inset 0 2px 0 #120a1c,inset 0 3px 0 rgba(210,190,245,.22);scrollbar-width:none;z-index:4}
#mw-bar::-webkit-scrollbar{display:none}
#mw-bar .hc{flex:none;width:128px;background:linear-gradient(180deg,rgba(32,23,38,.96),rgba(16,11,20,.98));border:1px solid #755b4e;border-radius:5px;padding:6px 7px;display:flex;gap:6px;cursor:pointer;position:relative;box-shadow:inset 0 1px 0 rgba(240,208,144,.12),0 3px 10px rgba(0,0,0,.6)}
#mw-bar .hc::before,#mw-bar .hc::after{content:'';position:absolute;width:6px;height:6px;pointer-events:none;border-color:#c8a55a;border-style:solid}
#mw-bar .hc::before{top:-1px;left:-1px;border-width:1.5px 0 0 1.5px}
#mw-bar .hc::after{bottom:-1px;right:-1px;border-width:0 1.5px 1.5px 0}
#mw-bar .hc.sel{border-color:#f2c464;background:linear-gradient(180deg,rgba(82,24,40,.96),rgba(24,12,20,.98));box-shadow:inset 0 1px 0 rgba(255,225,160,.25),0 0 12px rgba(242,196,100,.45)}
#mw-bar .hc.dead{filter:grayscale(1) brightness(.68);opacity:.58}
#mw-bar .pt{flex:none;width:32px;height:37px;image-rendering:pixelated;background:radial-gradient(#34244f,#0d0816);border:1px solid rgba(225,210,255,.45);border-radius:3px;box-shadow:inset 0 0 8px rgba(145,85,235,.3)}
#mw-bar .in{flex:1;min-width:0}
#mw-bar .nm{font-size:11.5px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 0 6px rgba(180,110,255,.75),0 1px 1px #000}
#mw-bar .nm .ld{color:#ffe48a;text-shadow:0 0 6px rgba(255,205,70,.95)}
#mw-bar .tg{font-size:9px;color:#cbb8eb;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;height:12px}
#mw-bar .tg.w{color:#ffb885;text-shadow:0 0 6px rgba(255,140,70,.65)}
#mw-bar .b{height:4px;background:rgba(12,6,20,.92);border:1px solid rgba(215,195,245,.2);border-radius:2px;margin-top:2.5px;overflow:hidden}
#mw-bar .b i{display:block;height:100%;transition:width .2s}
#mw-bar .it{display:flex;gap:4px;font-size:9px;color:#dfd2f5;margin-top:3px;min-height:11px}
#mw-bar .it span{display:inline-flex;align-items:center;gap:2px}
#mw-log{padding:5px 11px 9px;font-size:11px;color:#c9b8e6;min-height:46px;background:linear-gradient(180deg,#120a1d,#07040d);border-top:1px solid rgba(220,205,250,.32);box-shadow:inset 0 6px 14px rgba(130,70,220,.14);line-height:1.48;z-index:4}
#mw-log div{opacity:.58;padding-left:6px;border-left:2px solid transparent;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#mw-log div:last-child{opacity:1;color:#fff;border-left-color:rgba(215,165,255,.9);text-shadow:0 0 8px rgba(175,105,255,.68),0 1px 2px #000}
`;
  (document.head||document.documentElement).appendChild(st);
}

// ---------- Active Combat State ----------
let RUN=null;

function addLog(msg){
  if(!RUN)return;
  RUN.logs.push(msg);
  if(RUN.logs.length>3)RUN.logs.shift();
  const el=document.getElementById('mw-log');
  if(el)el.innerHTML=RUN.logs.map(t=>`<div>${esc(t)}</div>`).join('');
}

function getHeroSkills(h){
  const dg=getDG();
  if(dg&&typeof dg.skl==='function'){
    try{
      const L=dg.skl(h);
      if(Array.isArray(L))return L.map(s=>Object.assign({},s,{cl:rnd(0.6,2.2)}));
    }catch(e){}
  }
  // No phantom skills when the tower bridge is unavailable. Actor can still normal attack.
  return [];
}

function skillCol(s, u){
  try{
    if(G.SKX&&typeof G.SKX.colOf==='function'&&s&&s.o){
      const col=G.SKX.colOf(s.o);
      if(col)return col;
    }
  }catch(e){}
  if(s.t==='heal')return '#7dff9a';
  if(s.t==='buff'||s.t==='sbuff')return '#ffd34a';
  if(s.t==='guard')return '#8ac8ff';
  if(s.t==='dot')return '#8adf4a';
  if(s.t==='exec')return '#ff4a68';
  return u.mag?'#c49cff':'#ffb060';
}

function buildHeroUnit(h, idx, isLead, bagObj){
  const dg=getDG();
  const p=getCpw(h), rl=RL(h);
  const st=(window.STX&&typeof STX.stats==='function')?STX.stats(h):null;
  const ax60=G.AX60Stats?G.AX60Stats(h):{};const stHp=st&&st.hp>0?st.hp*3.48:p*4;
  const stAtk=st&&((st.pa||0)+(st.ma||0))>0?((st.pa||0)+(st.ma||0))*0.64:p*0.16;
  const stDef=st?Math.max(1,((st.pd||0)+(st.md||0))/2):p*0.25;
  const crSum=(window.DGCRIT&&typeof DGCRIT.SUM==='function')?DGCRIT.SUM(h):{c:0,d:50,bdmg:0};
  const hpMx=Math.max(50, Math.round(stHp*(rl==='guard'?1.25:rl==='warrior'?1.1:1)));
  const atk=Math.max(4, stAtk*(rl==='guard'?0.65:rl==='healer'?0.78:1));
  const rng=rl==='scout'?220:rl==='mage'?195:rl==='healer'?180:52;
  const spd=rl==='scout'?118:rl==='guard'?84:rl==='melee'?112:96;
  const ang=(idx/5)*Math.PI*2 - Math.PI/2;
  const bag=JSON.parse(JSON.stringify(bagObj||{}));
  let atkMul=1, defMul=1;
  if(bag.might>0){bag.might--;if(!bag.might)delete bag.might;atkMul=1.15}
  if(bag.ironp>0){bag.ironp--;if(!bag.ironp)delete bag.ironp;defMul=0.85}
  const htFx=(window.HTAL&&typeof HTAL.mwaveFx==='function')?HTAL.mwaveFx(h):null;
  const hpMx2=htFx&&htFx.shield>0?Math.round(hpMx*(1+htFx.shield*0.5)):hpMx;
  const spd2=htFx?Math.round(spd*htFx.spdMul):spd;
  if(htFx&&!(window.HTAL&&HTAL.statPct))atkMul*=htFx.atkMul;
  const pt=typeof MW._hFace==='function'?MW._hFace(h):'';
  const jb=typeof MW._jobN==='function'?MW._jobN(h):rl;
  const tr=typeof MW._trN==='function'?MW._trN(h):'';
  let wp=h.wp||'sword', ar=null;
  try{if(dg&&typeof dg.wpo==='function')wp=dg.wpo(h)}catch(e){}
  try{if(dg&&typeof dg.arOf==='function')ar=dg.arOf(h);else if(typeof arOf==='function')ar=arOf(h)}catch(e){}
  return {
    id:h.id, h, n:h.n, rl, mag:(rl==='mage'||rl==='healer'), lead:!!isLead,
    pt, sub:tr?`${jb} · ${tr}`:jb, wp, ar,
    race:h.race||(h.look&&h.look.race)||'human',elm:['earth','water','wind','fire','dark','light','thunder','ice'].includes(h.elm)?h.elm:['earth','water','wind','fire','dark','light','thunder','ice'][Math.abs((h.id|0)*2654435761>>>0)%8],
    x:REST_ZONE.x+Math.cos(ang)*95, y:REST_ZONE.y+Math.sin(ang)*95,
    hx:REST_ZONE.x+Math.cos(ang)*115, hy:REST_ZONE.y+Math.sin(ang)*115,
    hp:hpMx2, mx:hpMx2, mp:mwMax(ax60,"maxmp"), mpMx:mwMax(ax60,"maxmp"), st:mwMax(ax60,"maxsta"), stMx:mwMax(ax60,"maxsta"),ax60,_axShield:hpMx2*(G.AX60?G.AX60.fraction(ax60,"startshield")*(1+G.AX60.fraction(ax60,"shieldpower")):0),
    atk, def:stDef, crC:crSum.c||0, crD:crSum.d||50, bdmg:crSum.bdmg||0, bdmgSkill:G.AX60BossDelta?G.AX60BossDelta(h):0, rng, spd:spd2*(1+(G.AX60?G.AX60.fraction(ax60,"movespd"):0)), cd:rnd(0.1,0.4), atkMul, defMul, wineBuff:0, htFx, htRevived:false,
    bag, sk:getHeroSkills(h), skc:0,
    bf:0, gd:0, at:0, ad:0, mv:false,
    down:false, fell:false, resting:false, dir:1, hit:0, sw:0, poi:0, bld:0
  };
}

function makeMob(wave, gate, mobKey, kind){
  const dg=getDG();
  const SP=dg&&dg.SP, SPX=dg&&dg.SPX, DFT=dg&&dg.DFT;
  const s=(SP&&SP[mobKey])||['หมาป่า','wolf','#6a6070',0.85,0.9,44];
  const X=(SPX&&SPX[mobKey])||{};
  const isMini=kind==='miniboss', isBoss=kind==='boss';
  // 1-to-1 Tower Floor `wave` fixed power (NEVER scaled to player's team power!)
  const flAvg=(dg&&typeof dg.FP==='function')?dg.FP(wave):(Math.pow(1.06,wave-1)*50);
  const dRaw=(DFT&&DFT[wave])||[1,1];
  const dfx=G.DG_DFX||1, dfa=G.DG_DFA||dfx;
  const dfoHp=dRaw[0]*dfx, dfoAtk=dRaw[1]*dfa;
  const twmMh=(G.TWM&&G.TWM.MH)||1;
  const alreadyBoss=!!X.boss;
  const bossHpMul=isBoss?(alreadyBoss?1.35:6.5):isMini?(alreadyBoss?1.15:3.2):1;
  const bossAtkMul=isBoss?(alreadyBoss?1.15:1.55):isMini?(alreadyBoss?1.08:1.25):1;
  // Sync Floor 60-200 Tower balance (HP / ATK / Def + separate Boss tier; Waves 1-59 untouched)
  const _t60=wave<60?0:Math.min(1,(wave-60)/140);
  const _scNorm=(dg&&typeof dg.mobScale==='function')?dg.mobScale(wave,false):{hp:wave<60?1:1+0.25*_t60,atk:wave<60?1:1+0.15*_t60,def:wave<60?1:1+0.20*_t60};
  const _scBoss=(dg&&typeof dg.mobScale==='function')?dg.mobScale(wave,true):{hp:wave<60?1:(1+0.25*_t60)*(1.20+0.25*_t60),atk:wave<60?1:(1+0.15*_t60)*(1.10+0.15*_t60),def:wave<60?1:(1+0.20*_t60)*(1.10+0.20*_t60)};
  const scHp=(isBoss||alreadyBoss)?_scBoss.hp:isMini?(_scNorm.hp+(_scBoss.hp-_scNorm.hp)*0.5):_scNorm.hp;
  const scAtk=(isBoss||alreadyBoss)?_scBoss.atk:isMini?(_scNorm.atk+(_scBoss.atk-_scNorm.atk)*0.5):_scNorm.atk;
  const scDef=(isBoss||alreadyBoss)?_scBoss.def:isMini?(_scNorm.def+(_scBoss.def-_scNorm.def)*0.5):_scNorm.def;
  const defMit=wave<60?1:(1/Math.max(1,scDef));
  const hpBase=Math.max(12, flAvg*0.48*s[3]*dfoHp*(G.DG_MHP||1)*twmMh*bossHpMul*scHp);
  const atkBase=Math.max(1, flAvg*0.036*s[4]*dfoAtk*(RUN.wx==='blood'?1.2:1)*twmMh*bossAtkMul*scAtk);
  const spX=gate.x + Math.cos(gate.inwardAngle)*22 + rnd(-22,22);
  const spY=gate.y + Math.sin(gate.inwardAngle)*22 + rnd(-22,22);
  const big=!!(X.big||isBoss||isMini||mobKey==='knight'||mobKey==='treant');
  const rawRng=X.rng||0;
  const effRng=rawRng?Math.min(285, Math.max(135, Math.round(rawRng*1.55))):0;
  const arrow=mobKey==='goba'||/arch|bow|xbow|sniper/i.test(mobKey)||/ธนู|หน้าไม้/.test(s[0]||'');
  const spSc=X.sc||(mobKey==='knight'?0.75:mobKey==='treant'?0.62:0.42);
  const flankAng=rnd(0, Math.PI*2);
  return {
    _mw:1, _rt:RUN.t,
    id:++RUN.mid, k:mobKey, n:s[0], sh:G.BXS_ON&&G.PXE?.SPEC['bx_'+mobKey]?'bx_'+mobKey:s[1], col:s[2],
    x:spX, y:spY, hp:hpBase, mx:hpBase, atk:atkBase, defMit,
    sp:Math.max(48, s[5]*2.05)*(isBoss?0.80:isMini?0.90:rnd(0.88,1.12)),
    r:isBoss?28:isMini?23:big?21:15, big, rng:effRng, rawRng,
    pc:X.pc||(arrow?'#e8e0cc':'#d8c890'), arrow, spSc, alreadyBoss,
    boss:isBoss, mini:isMini,
    poi:!!(X.poi||mobKey==='spider'),
    burn:!!X.burn,
    asn:!!(X.asn||mobKey==='spider'||mobKey==='bat'||mobKey==='wraith'||mobKey==='harpy'||mobKey==='shade'||mobKey==='hassn'),
    cd:rnd(0.35,1.1), scd:(isBoss||isMini)?rnd(5,8):0,
    hit:0, lunge:0, bcast:-1, mv:0, kt2:0,
    para:0, slw:0, wk:0, sd:0, dot:0, dps:0,
    dead:0, f:0, dk:'cut', dir:spX<REST_ZONE.x?1:-1,
    ox:Math.cos(flankAng)*14, oy:Math.sin(flankAng)*10
  };
}

function triggerGateOpen(g){
  g.hold=Math.max(g.hold, 1.4);
  g.pulse=1.0;
  g.spawnCount++;
  for(let i=0;i<5;i++){
    const spread=g.inwardAngle+rnd(-0.75,0.75);
    const spd=rnd(40,115);
    RUN.fx.push({
      ty:'spark', x:g.x+rnd(-14,14), y:g.y+rnd(-14,14),
      vx:Math.cos(spread)*spd, vy:Math.sin(spread)*spd,
      life:0.55, mx:0.55, col:i%2?'#ff7a4a':'#d45aff', sz:rnd(2.2,4.2)
    });
  }
}

function mwNtDing(k){
  try{
    if(typeof window.ntDing==='function'){window.ntDing(k);return}
    if(document.hidden)return;
    if(typeof SND!=='undefined'&&!SND.sfx)return;
    const ac=(window.AU&&AU.ac)||(typeof AC!=='undefined'&&AC)||null;
    if(!ac||ac.state==='suspended')return;
    const mv=(typeof SND!=='undefined'&&SND.mv!=null)?+SND.mv:.8;
    const sv=(typeof SND!=='undefined'&&SND.sv!=null)?+SND.sv:.9;
    const v0=Math.max(0,Math.min(1,mv*sv));if(v0<=.001)return;
    const out=(window.AU&&AU.mst)||ac.destination;
    const t0=ac.currentTime+.005;
    const ping=(f,dl,dur,amp)=>{
      const o=ac.createOscillator(),g=ac.createGain();
      o.type='triangle';o.frequency.setValueAtTime(f,t0+dl);
      g.gain.setValueAtTime(0.0001,t0+dl);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001,v0*amp),t0+dl+0.015);
      g.gain.exponentialRampToValueAtTime(0.0001,t0+dl+dur);
      o.connect(g);g.connect(out);o.start(t0+dl);o.stop(t0+dl+dur+0.02);
    };
    if(k==='c'){ping(310,0,.22,.16);ping(240,.1,.28,.15)}
    else if(k==='a'){ping(660,0,.18,.14);ping(880,.08,.24,.15);ping(1174,.16,.3,.13)}
    else if(k==='w'){ping(523,0,.16,.13);ping(659,.08,.22,.13)}
    else if(k==='d'){ping(440,0,.2,.12);ping(554,.1,.25,.12)}
    else{ping(587,0,.18,.12);ping(784,.08,.22,.12)}
  }catch(e){}
}

function mwBgmScene(){
  if(!RUN||RUN.ended)return null;
  if(RUN.ph==='break')return 'bld_inn';
  if(RUN.activeBoss&&!RUN.activeBoss.dead&&RUN.activeBoss.boss)return 'tower_boss';
  const z=Math.max(1,Math.min(20,Math.ceil((RUN.wave||1)/10)));
  return 'dgz'+z;
}
function mwPlayBgm(sceneId, fade){
  try{
    if(!sceneId)return;
    if(G.AU&&typeof G.AU.play==='function'){G.AU.play(sceneId,fade||0.7);return}
    if(G.BGM2&&typeof G.BGM2.play==='function'){G.BGM2.play(sceneId,fade||0.7)}
  }catch(e){}
}
function mwSyncWxAudio(wx){
  try{
    if(typeof G.AU26WX!=='function')return;
    const k=(!wx||wx==='clear')?null:wx;
    G.AU26WX(k);
    if(RUN)RUN._wxAu=k;
  }catch(e){}
}

const MW_CORNER_SVG=(cls)=>`<svg class="mc ${cls}" viewBox="0 0 34 34" fill="none"><path d="M2 32C2 20 5 14 10 10C14 5 20 2 32 2L28 6C21 6 16 8 12 12C8 16 6 21 6 28Z" fill="#f7f2ff"/><path d="M0 16C4 14 7 11 9 7C11 4 13 1 16 0C13 5 10 9 6 12C4 14 2 15 0 16Z" fill="#ffffff"/><path d="M3 22C7 19 10 16 13 13C16 10 19 7 22 3" stroke="#e9dcff" stroke-width="1.3" stroke-linecap="round"/><circle cx="11.5" cy="11.5" r="2.2" fill="#170e22" stroke="#f7f2ff" stroke-width="1.2"/><path d="M18 8L20 5L22 8L20 10Z" fill="#ffffff"/><path d="M8 18L5 20L8 22L10 20Z" fill="#ffffff"/></svg>`;

function showBanner(title, sub, dur, kind){
  if(!RUN||!RUN.elCap)return;
  const k=kind||'';
  RUN.elCap.innerHTML=`<div class="nt mh ${k}">${MW_CORNER_SVG('tl')}${MW_CORNER_SVG('tr')}${MW_CORNER_SVG('bl')}${MW_CORNER_SVG('br')}<div class="mhin"><div class="l1">${esc(title)}</div>${sub?`<div class="l2">${esc(sub)}</div>`:''}</div></div>`;
  RUN.capT=dur||2.8;
  RUN.capFading=false;
  mwNtDing(k);
}

function renderCdCard(sec){
  if(!RUN||!RUN.elCd)return;
  const pct=cl((RUN.cdTimer/Math.max(1,RUN.cdMax||5))*100,0,100);
  const title=RUN.roster?RUN.roster.title:`ชั้น ${RUN.wave}`;
  RUN.elCd.classList.add('show');
  RUN.elCd.innerHTML=`<div class="nt mh w">${MW_CORNER_SVG('tl')}${MW_CORNER_SVG('tr')}${MW_CORNER_SVG('bl')}${MW_CORNER_SVG('br')}<div class="mhin"><div class="cd-top">⏳ เตรียมรับมือ · เวฟ ${RUN.wave}/${MAX_WAVE}</div><div class="cd-num">${sec}</div><div class="cd-bar"><i style="width:${pct.toFixed(1)}%"></i></div><div class="cd-sub">${esc(title)} · ${WX[RUN.wx][1]} ${WX[RUN.wx][2]}</div></div></div>`;
}

function startCountdown(nextWave, secs, afterClear){
  RUN.wave=nextWave;
  RUN.ph='countdown';
  RUN.cdMax=secs||5;
  RUN.cdTimer=RUN.cdMax;
  RUN.cdLastSec=Math.ceil(RUN.cdTimer);
  RUN.roster=buildWaveSpawnPlan(nextWave).roster;
  if(RUN.elBreak)RUN.elBreak.style.display='none';
  if(RUN.elCap){RUN.elCap.innerHTML='';RUN.capT=0}
  renderCdCard(RUN.cdLastSec);
  mwPlayBgm(mwBgmScene(),0.8);
  mwSyncWxAudio(RUN.wx);
  mwNtDing('w');
  addLog(`⏳ เตรียมรับมือ เวฟ ${nextWave}/${MAX_WAVE} (${RUN.roster.title}) — เริ่มใน ${RUN.cdLastSec} วิ`);
  syncHud();
}

function startWave(w){
  RUN.wave=w;
  RUN.ph='wave';
  RUN.waveTimer=WAVE_TIME;
  RUN.spawned=0;
  RUN.killed=0;
  RUN.spawnCd=0.35;
  const built=buildWaveSpawnPlan(w);
  RUN.roster=built.roster;
  RUN.spawnPlan=built.plan;
  RUN.bossSpawned=false;
  RUN.activeBoss=null;
  RUN.gateWaveT=0;
  RUN.activeGates=pickActiveGates(w);
  if(RUN.elBreak)RUN.elBreak.style.display='none';
  if(RUN.elCd)RUN.elCd.classList.remove('show');
  try{if(window.DGSFX&&DGSFX.wave)DGSFX.wave()}catch(e){}
  mwPlayBgm(mwBgmScene(),0.8);
  mwSyncWxAudio(RUN.wx);
  const tag=w%10===0?' · บอสใหญ่!':w%5===0?' · มินิบอส!':'';
  const kind=w%10===0?'c':w%5===0?'c':'w';
  showBanner(`เริ่มเวฟ ${w}/${MAX_WAVE} · ${built.roster.title}${tag}`,`มอนหอคอยชั้น ${w} (${built.roster.allKeys.length} ชนิด · ${WAVE_MOBS} ตัว) · ${WX[RUN.wx][1]} ${WX[RUN.wx][2]}`,3.0,kind);
  addLog(`⚔ เริ่มเวฟ ${w}/${MAX_WAVE} (${built.roster.title}) · อากาศ ${WX[RUN.wx][1]} ${WX[RUN.wx][2]}`);
}

function pickActiveGates(w){
  const n=w%10===0?4:3;
  const idx=[0,1,2,3,4,5,6,7].sort(()=>Math.random()-0.5);
  return idx.slice(0,n);
}

function startBreak(milestone){
  RUN.ph='break';
  RUN.breakTimer=BREAK_TIME;
  const nextWx=pickWx(RUN.wx);
  RUN.wx=nextWx;
  mwPlayBgm('bld_inn',0.9);
  mwSyncWxAudio(RUN.wx);
  for(const u of RUN.heroes){
    if(u.down)continue;
    if(u.bag.wine>0){
      u.bag.wine--;if(!u.bag.wine)delete u.bag.wine;
      for(const ally of RUN.heroes){if(!ally.down)ally.wineBuff=5}
      addFloat(u.x,u.y-24,'🍷 ขวัญกำลังใจ +10%','#ffb0d8');
    }
    if(u.bag.food>0&&u.st<85){
      u.bag.food--;if(!u.bag.food)delete u.bag.food;
      u.st=Math.min(u.stMx,u.st+65);
      u.hp=Math.min(u.mx,u.hp+u.mx*0.18);
      addFloat(u.x,u.y-28,'🍞 ฟื้นแรง','#ffd88a');
    }
  }
  const rwTxt=milestone?` · 🎁 🪙+${milestone.gold.toLocaleString('en-US')} 💎+${milestone.gems}`:'';
  if(RUN.elBreak){
    RUN.elBreak.style.display='flex';
    const sub=RUN.elBreak.querySelector('.bsub');
    if(sub)sub.textContent=`อากาศรอบถัดไป: ${WX[nextWx][1]} ${WX[nextWx][2]}${rwTxt}`;
  }
  showBanner(`✨ ผ่านเวฟ ${RUN.wave}/${MAX_WAVE} · พักฟื้น 2 นาที`,`ฮีโร่กลับจุดพักกลางแมพ · อากาศใหม่: ${WX[nextWx][1]} ${WX[nextWx][2]}${rwTxt}`,3.2);
}

function skipBreak(){
  if(!RUN||RUN.ph!=='break')return;
  addLog('⏩ ข้ามช่วงพักฟื้น — นับถอยหลังเริ่มเวฟถัดไป');
  startCountdown(RUN.wave+1, 3, false);
}

function addFloat(x,y,txt,col,sk,opt){
  if(!RUN||RUN.fx.length>160)return;
  const o=opt||{};
  const lf=o.life||(sk?1.15:o.crit?1.05:0.85);
  RUN.fx.push({ty:'txt',x,y,vy:sk?-20:o.crit?-30:-26,txt,col:col||'#fff',sk:!!sk,crit:!!o.crit,big:!!(o.big||o.crit),kind:o.kind||null,life:lf,mx:lf});
}

// ---------- Hero Support Bag Auto-Use ----------
function useBagIfNeeded(u){
  const b=u.bag;
  if(!b)return;
  if(u.hp/u.mx < 0.45){
    for(let i=6;i>=0;i--){
      const k='hp'+(i+1);
      if(b[k]>0){
        b[k]--;if(!b[k])delete b[k];
        const heal=u.mx*P7_HEAL[i];
        u.hp=mwGain(u,heal);
        addFloat(u.x,u.y-26,`+${fmtK(heal)} HP`,'#6aff8a');
        return;
      }
    }
    if(b.bandage>0){
      b.bandage--;if(!b.bandage)delete b.bandage;
      const heal=u.mx*0.25;
      u.hp=mwGain(u,heal);
      addFloat(u.x,u.y-26,`+${fmtK(heal)} HP`,'#8affaa');
      return;
    }
  }
  if(u.poi>0&&b.cure>0){
    b.cure--;if(!b.cure)delete b.cure;
    u.poi=0;
    addFloat(u.x,u.y-26,'ล้างพิษ!','#88ffdd');
  }
  if(u.mp/u.mpMx < 0.35){
    for(let i=6;i>=0;i--){
      const k='mp'+(i+1);
      if(b[k]>0){
        b[k]--;if(!b[k])delete b[k];
        const mp=u.mpMx*P7_HEAL[i];
        u.mp=Math.min(u.mpMx,u.mp+mp);
        addFloat(u.x,u.y-26,`+${Math.round(mp)} MP`,'#7ab8ff');
        return;
      }
    }
    if(b.focus>0){
      b.focus--;if(!b.focus)delete b.focus;
      u.mp=Math.min(u.mpMx,u.mp+40);
      addFloat(u.x,u.y-26,'+40 MP','#7ab8ff');
    }
  }
  if(u.st < 30 && b.food>0){
    b.food--;if(!b.food)delete b.food;
    u.st=Math.min(u.stMx,u.st+60);
    u.hp=Math.min(u.mx,u.hp+u.mx*0.12);
    addFloat(u.x,u.y-26,'🍞 +60 แรง','#ffd88a');
  }
}

// ---------- Real Tower Hero Skill Caster (skl + SK170 + SKX VFX + DGSFX) ----------
function pushTowerZfx(s, caster, zk, o, del){
  const K=G.SKFX13;
  const wpKey=(caster&&caster.wp?caster.wp+':0':'sword:0');
  const fk=(K&&K.on&&typeof K.key==='function'&&K.key(s))||s.fk||(G.SKX&&G.SKX.V&&(G.SKX.V[wpKey]?wpKey:'sword:0'));
  if(!fk||!G.SKX||typeof G.SKX.drawZ!=='function'||!G.SKX.V||!G.SKX.V[fk])return false;
  let ec=null;
  try{ec=(K&&K.on&&typeof K.col==='function'&&K.col(s))||(G.SKX.elOf&&G.SKX.elOf(s))||null}catch(e){}
  const A=(ec&&ec[0]&&String(ec[0])[0]==='#')?ec[0]:'#ffe08a';
  const B=(ec&&ec[1]&&String(ec[1])[0]==='#')?ec[1]:'#ffffff';
  const g=s.g|0;
  const life=g>=9?1.3:g>=6?1.05:0.9;
  const d=del||0;
  const Z=Object.assign({k:'Z',zk,fk,A,B,sg:g,sd:Math.random()*1000,life,t:0,sx:caster.x,sy:caster.y},o);
  RUN.fx.push({ty:'zfx',Z,caster,del:d,elapsed:0,life:life+d,mx:life+d});
  return true;
}

function mwSupport(u,s,apply){
 const ct=s.ct;if(!ct)return false;
 const N=RUN.heroes.filter(o=>!o.down&&o.hp>0),M=RUN.mobs.filter(o=>!o.dead),g=s.g|0,near=r=>N.filter(o=>dist(u,o)<r),low=(r,v)=>near(r).filter(o=>o.hp<o.mx*v).sort((a,b)=>a.hp/a.mx-b.hp/b.mx)[0],fight=M.some(o=>dist(u,o)<200),bt=n=>n*(1+mwAx(u,'buffdur')),amt=(o,p)=>Math.min(u.atk*25*p,o.mx*p*1.6),heal=(o,v)=>{o.hp=mwGain(o,v*(1+mwAx(u,'healout'))*AX60.STYLE.heal(u.h?.cs));};
 let L=[],f=null;
 switch(ct){
 case'mheal':L=near(170).filter(o=>o.hp<o.mx*.75);if(L.length<2)return false;f=o=>heal(o,u.atk*2.5*(1+.15*g));break;
 case'h_sh':L=[low(170,.7)].filter(Boolean);f=o=>heal(o,amt(o,.14+.025*g));break;
 case'h_mh':L=near(170).filter(o=>o.hp<o.mx*.8);if(L.length<2)return false;f=o=>heal(o,amt(o,.07+.015*g));break;
 case'hot':case'h_hot':L=near(150).filter(o=>o.hp<o.mx*.85&&!(o.hot>0)).sort((a,b)=>a.hp/a.mx-b.hp/b.mx).slice(0,1);f=o=>{o.hot=bt(ct==='hot'?6:8);o.hotv=ct==='hot'?u.atk*.6*(1+.15*g):amt(o,.20+.03*g)/8;o.hotv*=1+mwAx(u,'healout')};break;
 case'h_rg':L=near(160).filter(o=>o.hp<o.mx*.9&&!(o.hot>0));if(L.length<2)return false;f=o=>{o.hot=bt(8);o.hotv=amt(o,.10+.015*g)/8*(1+mwAx(u,'healout'))};break;
 case'h_bar':case'h_mbar':if(!fight)return false;L=ct==='h_bar'?[low(160,.8)].filter(o=>o&&!(o.hshd>0)):near(150).filter(o=>!(o.hshd>0));if(ct==='h_mbar'&&L.length<3)return false;f=o=>{o.hshd=amt(o,ct==='h_bar'?.15+.025*g:.07+.012*g)*(1+mwAx(u,'shieldpower'));o.hshT=RUN.t+bt(10)};break;
 case'h_prt':if(M.filter(o=>dist(u,o)<160).length<3)return false;L=N;f=o=>{o.hprt=RUN.t+bt(8);o.hprv=Math.min(.25,.08+.015*g)};break;
 case'h_def':if(!fight)return false;L=N;f=o=>o.blsD=Math.max(o.blsD||0,bt(8));break;
 case'h_atk':if(M.length<2)return false;L=N;f=o=>o.blsA=Math.max(o.blsA||0,bt(8));break;
 case'h_bls':case'bless':if(M.length<3)return false;L=N;f=o=>{o.blsA=Math.max(o.blsA||0,bt(8));o.blsD=Math.max(o.blsD||0,bt(8))};break;
 case'h_hst':case'haste':if(M.length<3)return false;L=N;f=o=>o.asb=Math.max(o.asb||0,bt(8));break;
 case'h_mana':L=N.filter(o=>o!==u&&(o.mag?o.mp<60:o.st<60));f=o=>{if(o.mag)o.mp=Math.min(o.mpMx,o.mp+15+3*g);o.st=Math.min(o.stMx,o.st+15+3*g)};break;
 case'h_cl':case'cleanse':L=near(ct==='h_cl'?150:140).filter(o=>o.bld>0||o.poi>0||o.slw>1||o.para>0||o._ssSlowUntil>RUN.t||o._ssArmorUntil>RUN.t).slice(0,1);f=o=>{o.bld=o.poi=o.slw=o.para=0;o._ssArmorUntil=o._ssSlowUntil=0;if(ct==='h_cl')heal(o,amt(o,.05+.01*g))};break;
 case'h_wd':L=[low(150,.4)].filter(o=>o&&!(o.hwd>RUN.t));f=o=>o.hwd=RUN.t+bt(12);break;
 case'h_wdall':if(!fight||!N.some(o=>o.hp<o.mx*.45))return false;L=N;f=o=>o.hwd=Math.max(o.hwd||0,RUN.t+bt(6));break;
 case'h_rv':L=[low(170,.3)].filter(Boolean);f=o=>{heal(o,amt(o,.4));o.hwd=Math.max(o.hwd||0,RUN.t+bt(6))};break;
 default:return false;
 }
 if(!L.length)return false;if(apply){L.forEach(f);RUN.fx.push({ty:'ring',x:u.x,y:u.y-6,r:80,col:'#bfe8ff',life:.55,mx:.55})}return true;
}
const MW_SUPPORT=new Set(['mheal','hot','haste','bless','cleanse','h_sh','h_mh','h_hot','h_rg','h_bar','h_mbar','h_prt','h_def','h_atk','h_bls','h_hst','h_mana','h_cl','h_wd','h_wdall','h_rv']);
const MW_CTC={mheal:25,hot:15,cleanse:10,haste:20,bless:20,hex:15,ebolt:14,enova:26,taunt:6,cover:4,tguard:10,bash:5,cleave:8,berserk:6,aim:5,mark:5,trap:6,h_sh:14,h_mh:24,h_hot:15,h_rg:22,h_bar:16,h_mbar:24,h_prt:20,h_def:18,h_atk:18,h_bls:20,h_hst:20,h_mana:8,h_cl:10,h_wd:18,h_wdall:30,h_rv:35};

const MW_CLASS=new Set(['taunt','cover','tguard','berserk','aim','mark','hex','trap']);
function mwClass(u,s,target,alive,mobs){
 const n=RUN.t,near=r=>mobs.filter(o=>!o.dead&&dist(u,o)<r),bt=x=>x*(1+mwAx(u,'buffdur')),dt=x=>x*(1+mwAx(u,'debuffdur'));
 switch(s.ct){
 case'taunt':{const L=near(95);if(L.length<2||u.hp<u.mx*.3)return false;L.forEach(o=>{o._ssTaunt=u;o._ssTauntUntil=n+dt(4)});break}
 case'cover':{const o=alive.find(o=>o!==u&&o.hp<o.mx*.35&&dist(u,o)<70&&!(o.cov>n));if(!o||u.hp<u.mx*.3)return false;o.cov=n+bt(4);o.covBy=u;break}
 case'tguard':{if(near(120).length<3)return false;alive.filter(o=>dist(u,o)<90).forEach(o=>{o.gd=Math.max(o.gd||0,bt(4));o.gdv=Math.max(o.gdv||0,.35)});break}
 case'berserk':if(u.hp>u.mx*.3||u.bsk>n)return false;u.bsk=n+bt(10);break;
 case'aim':if(!target||target.dead||u.aimT>n)return false;u.aimT=n+bt(10);break;
 case'mark':{const o=[...near(u.rng+60)].sort((a,b)=>b.mx-a.mx)[0];if(!o||o.sd>0)return false;o.sd=dt(6);break}
 case'hex':{const o=[...near(160)].sort((a,b)=>b.mx-a.mx)[0];if(!o)return false;const k=['para','slw','wk','sd'][Math.floor(Math.random()*4)];o[k]=Math.max(o[k]||0,dt(k==='para'?1.5:k==='slw'?4:6));break}
 case'trap':{const q=RUN._ssTraps=(RUN._ssTraps||[]).filter(o=>o.until>n);if(!target||target.dead||q.length>=6||q.some(o=>o.u===u)||dist(u,target)<60)return false;const d=dist(u,target),r=Math.min(75,d*.45);q.push({u,x:u.x+(target.x-u.x)*r/d,y:u.y+(target.y-u.y)*r/d,until:n+60});break}
 default:return false;
 }
 RUN.fx.push({ty:'ring',x:u.x,y:u.y-6,r:65,col:'#ffdc90',life:.45,mx:.45});return true;
}

function castHeroSkill(u, target, bestD, stormAtk){
  if(u._ssPending||!u.sk||!u.sk.length||(u._ssSkillUntil||0)>RUN.t)return false;
  const aliveAllies=RUN.heroes.filter(a=>!a.down);
  const liveMobs=RUN.mobs.filter(m=>!m.dead);
  const mor=(u.bf>0?1+(u.bfv??.2):1)*(u.sba>RUN.t?1+(u.sbav||0):1)*(u.bsk>RUN.t?1.3:1)*(u.blsA>0?1.15:1)*(u.wineBuff>0?1.1:1)*stormAtk;

  for(const s of u.sk){
    if(s.cl>0)continue;
    const cost=mwCost(u,s.ct?(MW_CTC[s.ct]||6):u.mag?12:6,u.mag?"mpcost":"stacost");
    if(u.mag?u.mp<cost:u.st<cost)continue;

    const col=skillCol(s, u);
    const P=u.atk * u.atkMul * mor * (s.o?.ck?(s.d||130)/100:Math.max(1.15,(s.d||130)/100)) * 0.9;
    let ok=false;

    if(MW_SUPPORT.has(s.ct)){if(mwSupport(u,s,false)){
      const run=RUN,C=s.o?.ck&&G.SK170?.SKC?.[s.o.ck],dur=G.AX60?.SKILL?.cast(C)||0;
      if(dur){u._ssCast={skillId:s.o?.ck,name:s.n,element:u.elm||u.element||'',kind:s.ct,startedAt:RUN.t,endsAt:RUN.t+dur,duration:dur};u._ssPending=()=>{if(RUN===run&&!u.down&&u.hp>0)mwSupport(u,s,true)}}else mwSupport(u,s,true);
      ok=true;
    }}else if(MW_CLASS.has(s.ct)){ok=mwClass(u,s,target,aliveAllies,liveMobs)}
    else if(s.t==='sbuff'){
      const C=s.o?.ck&&G.SK170?.SKC?.[s.o.ck],k=C?.kind||'a',field={a:'sba',c:'sbc',d:'sbd',l:'sbl'}[k]||'sba';
      if(liveMobs.length&&!(u[field]>RUN.t)){const g=s.g|0,d=(3+(g>=5?1:0)+(g>=9?1:0))*2*(1+mwAx(u,'buffdur')),v=G.SKST?.SBV?.[k]?.(g)??.18;u[field]=RUN.t+d;u[field+'v']=v;if(k==='l'){u.sba=Math.max(u.sba||0,RUN.t+d);u.sbav=Math.max(u.sbav||0,.05)}ok=true}
    }else if(s.t==='heal'){
      const hurt=aliveAllies.filter(o=>o.hp<o.mx*0.78 && dist(u,o)<260);
      if(hurt.length){
        hurt.slice(0,5).forEach((o,i)=>{
          const v=u.atk*(1.8+(s.g||0)*0.22)*(1+mwAx(u,"healout"))*window.AX60.STYLE.heal(u.h?.cs);
          o.hp=mwGain(o,v);
          addFloat(o.x,o.y-30,`+${fmtK(v)}`,'#7dff9a');
          if(!pushTowerZfx(s,o,'heal',{x:o.x,y:o.y-14},i*0.06)){
            RUN.fx.push({ty:'ring',x:o.x,y:o.y-6,r:34,col:'#7dff9a',life:0.55,mx:0.55});
          }
        });
        ok=true;
      }
    }else if(s.t==='buff'){
      if(liveMobs.length>=2){
        aliveAllies.slice(0,5).forEach((o,i)=>{
          o.bf=Math.max(o.bf,6*(1+mwAx(u,"buffdur")));o.bfv=G.SKST?.tbv?.(s)??.2;
          if(!pushTowerZfx(s,o,'aura',{x:o.x,y:o.y-14},i*0.06)){
            RUN.fx.push({ty:'ring',x:o.x,y:o.y-8,r:28,col:'#ffd34a',life:0.5,mx:0.5});
          }
        });
        ok=true;
      }
    }else if(s.t==='guard'){
      if(u.hp<u.mx*0.75 || aliveAllies.some(o=>o.hp<o.mx*0.65)){
        aliveAllies.slice(0,5).forEach((o,i)=>{
          const duration=5*(1+mwAx(u,"buffdur")),power=mwAx(u,"shieldpower");if(o.gd<=0)o._axGuardBuffs=[];o.gd=Math.max(o.gd,duration);o.gdv=G.SKST?.gdv?.(s)??.35;if(power){const old=(o._axGuardBuffs||[]).filter(x=>x.until>RUN.t&&x.power!==power);const same=(o._axGuardBuffs||[]).filter(x=>x.until>RUN.t&&x.power===power);old.push({power,until:Math.max(RUN.t+duration,...same.map(x=>x.until))});o._axGuardBuffs=old;}
          if(!pushTowerZfx(s,o,'shield',{x:o.x,y:o.y-14},i*0.06)){
            RUN.fx.push({ty:'ring',x:o.x,y:o.y-10,r:30,col:'#8ac8ff',life:0.55,mx:0.55});
          }
        });
        ok=true;
      }
    }else if(target && bestD <= u.rng + target.r + 36){
      ok=true;
      const run=RUN,C=s.o?.ck&&G.SK170?.SKC?.[s.o.ck],dur=G.AX60?.SKILL?.cast(C)||0;
      const fire=()=>{if(RUN!==run||u.down||u.hp<=0||target.dead||dist(u,target)>u.rng+target.r+36)return;
      const dir=target.x>=u.x?1:-1;
      u.dir=dir;
      const ranged=u.rng>80||!!u.mag;
      const ct=s.ct||'', sn=s.n||'';
      const dk=/น้ำแข็ง|หิมะ|เยือก|เหมันต์|ผลึก|แช่/.test(sn)?'freeze':/ไฟ|เพลิง|เผา|หลอม|ลาวา|อัคคี|สุริยะ/.test(sn)?'burn':(s.t==='dot'||/พิษ|สาป|เน่า/.test(sn))?'poison':'cut';
      const seen=new Set(),C=s.o?.ck&&G.SK170?.SKC?.[s.o.ck],ef=C?.ef||{};
      const hit=(m,v,crit=false)=>{if(!m||m.dead)return;const c=Math.random()<Math.min(.85,((ef.c||0)+(u.sbc>RUN.t?u.sbcv||0:0)+(u.aimT>RUN.t?.15:0))*(1-mwAx(m,'anticrit'))),pre=m.hp;
       damageMob(m,v*(c?2:1)*(m.boss?1+(ef.b||0):1),c,dk,u,true);const actual=Math.max(0,Math.min(pre,pre-m.hp));if(actual>0&&ef.l)u.hp=mwGain(u,actual*ef.l);
       if(!(actual>0)||m.dead||seen.has(m)||!C)return;seen.add(m);
       const E=AX60.SKILL.effect(C,()=>Math.random(),{chance:mwAx(u,'statuschance'),stun:mwAx(m,'stun'),cold:mwAx(m,'cold'),rslow:mwAx(m,'rslow'),rbreak:mwAx(m,'rbreak'),poison:mwAx(m,'poi')}),D=n=>n*(1+mwAx(u,'debuffdur'))*(1-mwAx(m,'statusdur'));
       if(E.stun)m.para=Math.max(m.para||0,D(E.stun)*(m.boss?.5:1));if(E.armor)AX60.SKILL.status(m,RUN.t,'armor',E.armor,D(6));if(E.slow)AX60.SKILL.status(m,RUN.t,'slow',E.slow,D(3));
       if(E.poison){const dps=Math.min(m.mx*.018,u.atk*.2);if(dps>=(m.dps||0)||!(m.dot>0)){m.dot=D(E.poison);m.dps=dps;m._axDotSrc=u}}
      };
      if(ct==='bash'){hit(target,u.atk*(1+.15*(s.g|0))*1.2);target.para=Math.max(target.para||0,target.boss?.4:.8)}
      else if(ct==='cleave'){liveMobs.filter(o=>dist(u,o)<u.rng+22).sort((a,b)=>dist(u,a)-dist(u,b)).slice(0,3).forEach(o=>hit(o,u.atk*.6*(1+.15*(s.g|0))*2))}
      else if(s.t==='aoe'||ct==='enova'){
        const rad=u.mag?95:76;
        const hitMobs=[];
        for(const m of liveMobs){if(dist(m,target)<rad){hit(m,P*0.75);hitMobs.push(m)}}
        const pts=(hitMobs.length?hitMobs:[target]).slice(0,4).map(m=>[m.x,m.y]);
        if(!pushTowerZfx(s,u,'boom',{x:target.x,y:target.y-14,pts,R:55,ax:target.x,ay:target.y},0)){
          RUN.fx.push({ty:'burst',x:target.x,y:target.y-8,r:rad,col,life:0.5,mx:0.5});
        }
      }else if(s.t==='pierce'||s.t==='line'){
        const ang=Math.atan2(target.y-u.y, target.x-u.x);
        const ex=u.x+Math.cos(ang)*170, ey=u.y+Math.sin(ang)*170;
        for(const m of liveMobs){
          const proj=((m.x-u.x)*(ex-u.x)+(m.y-u.y)*(ey-u.y))/(170*170);
          if(proj>=0&&proj<=1.05){
            const px=u.x+(ex-u.x)*proj, py=u.y+(ey-u.y)*proj;
            if(Math.hypot(m.x-px,m.y-py)<36){hit(m,P*0.85)}
          }
        }
        if(!pushTowerZfx(s,u,'beam',{x:target.x,y:target.y-14,x2:target.x+dir*30,y2:target.y-14},0)){
          RUN.fx.push({ty:'beam',x:u.x,y:u.y-18,tx:ex,ty2:ey-10,col,life:0.32,mx:0.32});
        }
      }else if(s.t==='exec'){
        const execMul=target.hp<target.mx*0.4?1.65:1.15;
        hit(target,P*execMul);
        if(!pushTowerZfx(s,u,'xslash',{x:target.x,y:target.y-14},0)){
          RUN.fx.push({ty:'slash',x:target.x,y:target.y-10,dir,col,r:30,life:0.3,mx:0.3});
        }
      }else if(s.t==='dot'){
        hit(target,P*0.95);
        if(!target.dead){target.dot=Math.max(target.dot||0,4*(1+mwAx(u,"debuffdur")));const dd=P*.22;if(dd>=(target.dps||0)){target.dps=dd;target._axDotSrc=u}}
        if(!pushTowerZfx(s,u,'poison',{x:target.x,y:target.y-14},0)){
          RUN.fx.push({ty:'ring',x:target.x,y:target.y-10,r:28,col:'#88ff66',life:0.45,mx:0.45});
        }
      }else if(s.t==='multi'||s.t==='burst'){
        const hits=Math.max(1, Math.min(18, (s.h|0)||1));
        for(let k=0;k<hits;k++){
          const m=target.dead?(liveMobs.find(x=>!x.dead&&dist(x,u)<u.rng+60)||target):target;
          if(m&&!m.dead){hit(m,P/hits)}
          const zk=ranged?'proj':'slash';
          if(!pushTowerZfx(s,u,zk,{x:(m||target).x,y:(m||target).y-14,x2:(m||target).x,y2:(m||target).y-14},k*0.07)){
            RUN.fx.push({ty:'slash',x:(m||target).x,y:(m||target).y-10,dir,col,r:24,life:0.25,mx:0.25});
          }
        }
      }else{
        hit(target,P*1.12);
        const zk=ranged?'proj':'slash';
        if(!pushTowerZfx(s,u,zk,{x:target.x,y:target.y-14,x2:target.x,y2:target.y-14},0)){
          if(ranged)RUN.fx.push({ty:'proj',x:u.x,y:u.y-18,tx:target.x,ty2:target.y-10,col,arrow:u.wp==='bow'||u.wp==='gun',life:0.24,mx:0.24});
          else RUN.fx.push({ty:'slash',x:target.x,y:target.y-10,dir,col,r:28,life:0.28,mx:0.28});
        }
      }
      };
      if(dur){u._ssCast={skillId:s.o?.ck,name:s.n,element:u.elm||u.element||'',kind:C.ct||C.t,startedAt:RUN.t,endsAt:RUN.t+dur,duration:dur};u._ssPending=fire}else fire();
    }

    if(ok){
      try{if(window.DGSFX&&typeof DGSFX.cast==='function')DGSFX.cast(u,s)}catch(e){}
      const C=s.o?.ck&&G.SK170?.SKC?.[s.o.ck];s.cl=C&&G.AX60?.SKILL?AX60.SKILL.cd(C,s.o.lv,mwAx(u,"cdr"),mwAx(u,"buffdur")):Math.max(2.6,(s.cd||4.5)*0.85)*(1-mwAx(u,"cdr"));u._ssSkillUntil=RUN.t+(C&&G.AX60?.SKILL?AX60.SKILL.lock(C):1.5);
      if(u.mag)u.mp=Math.max(0, u.mp-cost);
      else u.st=Math.max(0, u.st-cost);
      u.at=u.ad=0.55;
      u.cd=Math.max(0.55, u.cd);
      RUN.skillsCast=(RUN.skillsCast|0)+1;
      RUN.totalSkills=(RUN.totalSkills|0)+1;
      addFloat(u.x, u.y-34, `✦ ${s.n}`, col, true);
      return true;
    }
  }
  return false;
}

function mwAdvanceCast(u){if(!u._ssPending)return false;if(u.down||u.hp<=0||u.para>0||u.resting||RUN.rally||RUN.ended||RUN.over){u._ssPending=null;u._ssCast=null}else if(RUN.t>=u._ssCast.endsAt-1e-9){const fire=u._ssPending;u._ssPending=null;u._ssCast=null;u.cd=Math.max(u.cd||0,.55);u._ssSkillUntil=Math.max(u._ssSkillUntil||0,RUN.t+.55);fire()}return true}
function stepDeadMobs(dt){
  if(!RUN||!RUN.mobs.length)return;
  for(let i=RUN.mobs.length-1;i>=0;i--){
    const m=RUN.mobs[i];
    if(!m.dead)continue;
    m.f=(m.f||0)+dt;
    const maxF=m._gL?m._gL+0.65:(m.dk==='freeze'?1.5:(m.dk==='poison'||m.dk==='burn')?1.8:2.5);
    if(m.f>maxF)RUN.mobs.splice(i,1);
  }
}

// AX60 actual Monster Wave actor modifiers; legacy/no-affix path unchanged.
const mwAx=(u,k)=>G.AX60?G.AX60.fraction(u&&u.ax60,k):0;
const mwMax=(a,k)=>G.AX60?G.AX60.max(100,a,k):100;
const mwCost=(u,n,k)=>n*(1-mwAx(u,k));
const mwGain=(u,n)=>Math.min(u.mx,u.hp+n*(1+mwAx(u,'hrec'))*(1-(u._axAntiUntil>RUN.t?u._axAnti:0)));
function mwDamageOut(u,m,n,skill=false,dot=false){if(!u||!G.AX60)return n;return n*window.AX60.STYLE.attack(u.h?.cs,dot?'dot':skill?'skill':'normal',RUN?.wx==='fog')*G.AX60.outgoing(u.ax60,{skill,dot,selfLow:u.hp<u.mx*.3,targetLow:m.hp<m.mx*.3})*((skill||dot)&&(m.boss||m.mini)?1+(u.bdmgSkill||0):1)}

function applyMobHit(m, target, rawDmg,ctx={}){
  if(!RUN||RUN.ended||!target||target.down)return;
  if(!ctx._covered&&target.cov>RUN.t&&target.covBy&&!target.covBy.down&&target.covBy!==target){const cover=target.covBy;applyMobHit(m,cover,rawDmg*.175,{...ctx,_covered:true});rawDmg*=.5}
  if(G.SSE62&&typeof G.SSE62.connect==='function')G.SSE62.connect(m,target,RUN.t);
  if(target._axGuardBuffs)target._axGuardBuffs=target._axGuardBuffs.filter(x=>x.until>RUN.t&&target.gd>0);const guardPower=Math.max(0,...(target._axGuardBuffs||[]).map(x=>x.power));const gdMul=target.gd>0?Math.max(.4,1/(1+(target.gdv??.47))-guardPower*.32):1;
  const mAtkRef=Math.max(1,(m&&m.atk?m.atk/0.144:rawDmg));
  const defMit=target.def>0?(mAtkRef/(mAtkRef+target.def)):1;
  let dmg=Math.max(1,rawDmg*defMit*target.defMul*gdMul);
  if(mwAx(target,"dodge")&&Math.random()<mwAx(target,"dodge")){addFloat(target.x,target.y-24,'หลบ!','#d8edff',false,{kind:'miss'});return}
  if(!m.rng&&mwAx(target,"parry")&&Math.random()<mwAx(target,"parry"))dmg*=.5;
  if(G.AX60){dmg*=AX60.incoming(target.ax60,{magic:ctx.magic,aoe:ctx.aoe,element:ctx.element});if(!ctx.dot&&!ctx.periodic&&!ctx.aura&&!ctx.reflect)dmg*=G.AX60.STYLE.incoming(target.h?.cs,'direct');}
  if(m.boss||m.mini)dmg*=1-mwAx(target,"boss");
  if(target._axShield>0){const ab=Math.min(target._axShield,dmg);target._axShield-=ab;dmg-=ab}
  if(target.blsD>0)dmg*=.85;if(target.bsk>RUN.t)dmg*=1.2;if(target.sbd>RUN.t)dmg/=1+(target.sbdv||0);if(target.hprt>RUN.t)dmg*=1-(target.hprv||0);
  if(target.hshd>0&&target.hshT>RUN.t){const sm=1+mwAx(m,'shielddmg'),ab=Math.min(target.hshd,dmg*sm);target.hshd-=ab;dmg-=ab/sm}
  if(target.hwd>RUN.t&&dmg>=target.hp){dmg=Math.max(0,target.hp-1);target.hwd=0}
  const axReal=Math.min(target.hp,Math.max(0,dmg));target.hp-=dmg;
  if(axReal>0&&mwAx(target,"reflect")&&m&&!m.dead)damageMob(m,axReal*mwAx(target,"reflect"),false,'cut');

  target.hit=0.22;
  try{if(window.DGSFX&&typeof DGSFX.hurt==='function')DGSFX.hurt(target,dmg,m)}catch(e){}
  if(m.poi&&Math.random()<0.28*(1-mwAx(target,"poi")))target.poi=Math.max(target.poi||0,5*(1-mwAx(target,"statusdur")));
  if(m.burn&&Math.random()<0.25*(1-mwAx(target,"fire")))target.bld=Math.max(target.bld||0,4*(1-mwAx(target,"statusdur")));
  addFloat(target.x,target.y-24,`-${fmtK(dmg)}`,'#ff7a84',false,{kind:'hdmg'});
  if(target.hp<=0&&target.htFx&&target.htFx.revive>0&&!target.htRevived){
    target.htRevived=true;
    target.hp=Math.max(1,Math.round(target.mx*Math.min(0.6,Math.max(0.25,target.htFx.revive))));
    addFloat(target.x,target.y-30,'✨ ฟื้นคืนชีพ!','#ffe066');
  }else if(target.hp<=0){
    target.hp=0;
    target.down=true;
    target.fell=true;
    try{if(window.DGSFX&&typeof DGSFX.ko==='function')DGSFX.ko(target)}catch(e){}
    showBanner(`${target.n} หมดสติ (ติดอ่อนล้า)`,'ไม่ตายถาวร — รักษาได้ที่โบสถ์หลังจบรอบ',2.4,'c');
    addLog(`⛪ ${target.n} ล้มลง (ติดอ่อนล้า — ไม่ตายถาวร)`);
  }
}

// v2.91.10 โปรไฟล์ถอยรักษาระยะ–หันยิงสวนตามนิสัยสำหรับ Monster Wave
function mwKiteProf(h){
  const tr=h&&h.tr;
  if(['berserk','bloodthirst','aggr','brave','fanatic','feral','chaotic','psycho','sadist'].includes(tr))
    return {tr:.32,id:.58,maxT:.45,ex:2.5,cdMin:.28,sp:.82};
  if(['coward','paranoid','pacifist','vain','gloomy'].includes(tr))
    return {tr:.66,id:.88,maxT:1.05,ex:1.1,cdMin:.14,sp:.95};
  if(['tactician','genius','cunning','calm','cold','manipulator','stoic'].includes(tr))
    return {tr:.54,id:.82,maxT:.68,ex:1.8,cdMin:.16,sp:.90};
  return {tr:.46,id:.76,maxT:.75,ex:1.5,cdMin:.18,sp:.88};
}
function mwIsFeared(u){
  if(!u||u.holy)return false;
  if(u.scared)return true;
  try{
    const st=getS();
    if(u.h&&Array.isArray(u.h.fx)&&st)return u.h.fx.some(x=>x.k==='fear'&&x.u>(st.time||0));
  }catch(e){}
  return false;
}
function mwStepAway(u,tg,stepDist,maxRange,margin){
  const dx=u.x-tg.x,dy=u.y-tg.y,dd=Math.hypot(dx,dy)||1,ux=dx/dd,uy=dy/dd,pad=margin||180;
  const ok=(nx,ny)=>{
    if(nx<pad||nx>WORLD_W-pad||ny<pad||ny>WORLD_H-pad)return false;
    if(maxRange&&Math.hypot(nx-tg.x,ny-tg.y)>maxRange)return false;
    return true;
  };
  const go=(nx,ny)=>{
    const ox=u.x,oy=u.y;
    u.x=nx;u.y=ny;
    pushOutProps(u,u.r?u.r*0.65:14);
    u.x=cl(u.x,pad,WORLD_W-pad);
    u.y=cl(u.y,pad,WORLD_H-pad);
    if(Math.hypot(u.x-ox,u.y-oy)>0.2){
      u.mv=u.r?1:true;
      u.dir=(u.x-ox)>=0?1:-1;
      return true;
    }
    return false;
  };
  if(ok(u.x+ux*stepDist,u.y+uy*stepDist)&&go(u.x+ux*stepDist,u.y+uy*stepDist))return true;
  const sd=u._ks||(u._ks=Math.random()<.5?1:-1);
  if(ok(u.x-uy*sd*stepDist,u.y+ux*sd*stepDist)&&go(u.x-uy*sd*stepDist,u.y+ux*sd*stepDist))return true;
  if(ok(u.x+uy*sd*stepDist,u.y-ux*sd*stepDist)&&go(u.x+uy*sd*stepDist,u.y-ux*sd*stepDist)){u._ks=-sd;return true}
  if(!maxRange){
    for(const ang of [0.6,-0.6,1.15,-1.15,2.0,-2.0]){
      const c=Math.cos(ang),s=Math.sin(ang),nx=u.x+(ux*c-uy*s)*stepDist,ny=u.y+(ux*s+uy*c)*stepDist;
      if(ok(nx,ny)&&go(nx,ny))return true;
    }
  }
  return false;
}
function stepSim(dt){
  if(!RUN||RUN.ended)return;
  RUN.t+=dt;
  if(RUN.capT>0){
    RUN.capT-=dt;
    if(RUN.capT<=0.42&&!RUN.capFading&&RUN.elCap){
      RUN.capFading=true;
      const nt=RUN.elCap.querySelector('.nt.mh');
      if(nt)nt.classList.add('o');
    }
    if(RUN.capT<=0&&RUN.elCap){
      RUN.elCap.innerHTML='';
    }
  }

  for(const g of RUN.gates){
    if(g.hold>0){
      g.hold=Math.max(0,g.hold-dt);
      g.open=Math.min(1, g.open + dt/0.42);
      g.state=g.open>=0.98?'open':'opening';
    }else{
      g.open=Math.max(0, g.open - dt/0.48);
      g.state=g.open<=0.02?'closed':'closing';
    }
    if(g.pulse>0)g.pulse=Math.max(0, g.pulse - dt*1.8);
  }

  if(RUN.cm==='f'&&RUN.heroes[RUN.fi]&&!RUN.heroes[RUN.fi].down){
    const fu=RUN.heroes[RUN.fi];
    RUN.cam.x+=(fu.x-RUN.cam.x)*Math.min(1,dt*6);
    RUN.cam.y+=(fu.y-RUN.cam.y)*Math.min(1,dt*6);
  }

  if(RUN.ph==='clear'){
    RUN.clearTimer-=dt;
    for(const u of RUN.heroes){
      u.mv=false;
      if(u.at>0)u.at=Math.max(0,u.at-dt);
    }
    stepDeadMobs(dt);
    if(RUN.clearTimer<=0){
      const nextW=RUN.wave+1;
      if(RUN.wave % 5 === 0)startBreak(RUN.pendingMilestone);
      else startCountdown(nextW, 3, true);
    }
    stepFx(dt);
    return;
  }

  if(RUN.ph==='countdown'){
    RUN.cdTimer-=dt;
    const sec=Math.max(1, Math.ceil(RUN.cdTimer));
    if(sec!==RUN.cdLastSec && RUN.cdTimer>0){
      RUN.cdLastSec=sec;
      renderCdCard(sec);
      mwNtDing('w');
    }else if(RUN.elCd){
      const bar=RUN.elCd.querySelector('.cd-bar i');
      if(bar)bar.style.width=`${cl((RUN.cdTimer/Math.max(1,RUN.cdMax||5))*100,0,100).toFixed(1)}%`;
    }
    for(const u of RUN.heroes){
      u.mv=false;
      if(u.down)continue;
      if(u.at>0)u.at=Math.max(0,u.at-dt);
      const d=dist(u,{x:u.hx,y:u.hy});
      if(d>20){
        const ang=Math.atan2(u.hy-u.y, u.hx-u.x);
        u.x+=Math.cos(ang)*u.spd*dt;
        u.y+=Math.sin(ang)*u.spd*dt;
        u.dir=Math.cos(ang)>=0?1:-1;
        u.mv=true;
      }
    }
    stepDeadMobs(dt);
    if(RUN.cdTimer<=0){
      if(RUN.elCd)RUN.elCd.classList.remove('show');
      startWave(RUN.wave);
    }
    stepFx(dt);
    return;
  }

  if(RUN.ph==='break'){
    RUN.breakTimer-=dt;
    for(const u of RUN.heroes){
      u.mv=false;
      if(u.down)continue;
      if(u.at>0)u.at=Math.max(0,u.at-dt);
      const d=dist(u,REST_ZONE);
      if(d>140){
        const ang=Math.atan2(u.hy-u.y, u.hx-u.x);
        u.x+=Math.cos(ang)*u.spd*1.2*dt;
        u.y+=Math.sin(ang)*u.spd*1.2*dt;
        u.dir=Math.cos(ang)>=0?1:-1;
        u.mv=true;
      }
      if(d<=REST_ZONE.r){
        u.resting=true;
        u.st=Math.min(u.stMx, u.st + 35*dt);
        u.hp=mwGain(u,u.mx*0.03*dt);
        u.mp=Math.min(u.mpMx, u.mp + 12*dt);
      }
    }
    stepDeadMobs(dt);
    if(RUN.breakTimer<=0)startCountdown(RUN.wave+1, 3, false);
    stepFx(dt);
    return;
  }

  RUN.waveTimer-=dt;
  if(RUN.waveTimer<=0){finishRun('timeout');return}

  RUN.gateWaveT+=dt;
  if(RUN.gateWaveT>=16){
    RUN.gateWaveT=0;
    RUN.activeGates=pickActiveGates(RUN.wave);
  }

  let liveCount=0;
  for(let i=0;i<RUN.mobs.length;i++)if(!RUN.mobs[i].dead)liveCount++;
  if(RUN.spawned < WAVE_MOBS && liveCount < MAX_LIVE_MOBS){
    RUN.spawnCd-=dt;
    if(RUN.spawnCd<=0){
      const batch=Math.min(3, WAVE_MOBS-RUN.spawned, MAX_LIVE_MOBS-liveCount);
      for(let b=0;b<batch;b++){
        const entry=(RUN.spawnPlan&&RUN.spawnPlan[RUN.spawned])||{k:'wolf',kind:'mob'};
        RUN.spawned++;
        const gi=RUN.activeGates[Math.floor(Math.random()*RUN.activeGates.length)];
        const gate=RUN.gates[gi];
        const m=makeMob(RUN.wave, gate, entry.k, entry.kind);
        RUN.mobs.push(m);
        liveCount++;
        triggerGateOpen(gate);
        if(entry.kind==='boss'||entry.kind==='miniboss'){
          try{if(window.DGSFX&&typeof DGSFX.spawn==='function')DGSFX.spawn(m,m.k,true)}catch(e){}
          if(entry.kind==='boss')mwPlayBgm('tower_boss',0.6);
          RUN.bossSpawned=true;
          RUN.activeBoss=m;
          const lbl=entry.kind==='boss'?`⚠ บอสใหญ่หอคอยชั้น ${RUN.wave}!`:`⚠ มินิบอสหอคอยชั้น ${RUN.wave}!`;
          showBanner(lbl, m.n, 3.0);
          addLog(`${lbl} ${m.n} ปรากฏตัว!`);
        }
      }
      RUN.spawnCd=rnd(0.45, 0.85);
    }
  }

  const stormSpd=RUN.wx==='storm'?0.85:1;
  const stormAtk=RUN.wx==='storm'?0.92:1;
  const stDrainMul=RUN.wx==='snow'?1.5:1;
  let aliveHeroes=0;

  for(const u of RUN.heroes){
    u.mv=false;
    if(u.down){u._ssPending=null;u._ssCast=null;continue}
    aliveHeroes++;
    if(u.hit>0)u.hit=Math.max(0,u.hit-dt);
    if(u.at>0)u.at=Math.max(0,u.at-dt);
    if(u.sw>0)u.sw=Math.max(0,u.sw-dt*5);
    if(u.cd>0)u.cd-=dt*(u.asb>0?1.2:1);
    for(const k of ['asb','blsA','blsD'])if(u[k]>0)u[k]=Math.max(0,u[k]-dt);if(u.hot>0){u.hp=mwGain(u,Math.min(dt,u.hot)*(u.hotv||0));u.hot=Math.max(0,u.hot-dt)}if(u.hshT<=RUN.t)u.hshd=0;
    if(u.bf>0)u.bf=Math.max(0,u.bf-dt);
    if(u.gd>0)u.gd=Math.max(0,u.gd-dt);
    if(u.sk)for(const s of u.sk)if(s.cl>0)s.cl=Math.max(0,s.cl-dt);
    if(u.poi>0){u.poi=Math.max(0,u.poi-dt);u.hp-=u.mx*0.012*dt*(1-mwAx(u,"dotdr"))}
    if(u.bld>0){u.bld=Math.max(0,u.bld-dt);u.hp-=u.mx*0.012*dt*(1-mwAx(u,"dotdr"))}
    if(mwAx(u,"regen")&&u.hp>0)u.hp=mwGain(u,u.mx*mwAx(u,"regen")*dt/10);u.mp=Math.min(u.mpMx,u.mp+u.mpMx*mwAx(u,"mpreg")*dt/10);u.st=Math.min(u.stMx,u.st+u.stMx*mwAx(u,"stareg")*dt/10);
    useBagIfNeeded(u);
    if(mwAdvanceCast(u))continue

    const dCenter=dist(u, REST_ZONE);
    const inRest=dCenter<=REST_ZONE.r;
    if(inRest){
      u.st=Math.min(u.stMx, u.st + 18*dt);
      if(u.resting)u.hp=mwGain(u,u.mx*0.015*dt);
      u.mp=Math.min(u.mpMx, u.mp + 5*dt);
    }else if(u.mag){
      u.mp=Math.min(u.mpMx, u.mp + 3.2*dt);
    }

    if(RUN.rally || u.st < 18 || (u.hp/u.mx < 0.25 && !inRest)){
      u.resting=true;
    }else if(u.resting && !RUN.rally && u.st >= 72 && u.hp/u.mx >= 0.45){
      u.resting=false;
    }

    if(u.resting && dCenter > 130){
      const ang=Math.atan2(u.hy-u.y, u.hx-u.x);
      u.x+=Math.cos(ang)*u.spd*stormSpd*dt;
      u.y+=Math.sin(ang)*u.spd*stormSpd*dt;
      u.dir=Math.cos(ang)>=0?1:-1;
      u.mv=true;
      pushOutProps(u, 14);
      continue;
    }

    let target=null, bestD=1e9;
    for(const m of RUN.mobs){
      if(m.dead)continue;
      const dm=dist(u,m);
      if(dm<bestD){bestD=dm;target=m}
    }

    const effRng=(u.rl==='scout'||u.rl==='mage') && RUN.wx==='fog' ? u.rng*0.75 : u.rng;
    if(target && mwIsFeared(u) && bestD < Math.max(effRng*1.15, 160)){
      u._kt=0;
      mwStepAway(u, target, u.spd*1.05*stormSpd*dt, 0, 180);
      continue;
    }

    // Try casting equipped Tower skill first (heal/buff/guard can fire even before target closes in!)
    if(u.cd<=0 && castHeroSkill(u, target, bestD, stormAtk)){
      u._kt=0;
      continue;
    }
    if(!target){u._kt=0;continue;}

    const isRanged=u.rng>80;
    const kp=mwKiteProf(u.h);
    const noKite=u.h&&['berserk','bloodthirst'].includes(u.h.tr)&&u.hp<u.mx*0.5;
    const estDmg=u.atk*u.atkMul*stormAtk*(u.blsA>0?1.15:1)*(u.bf>0?1+(u.bfv??.2):1)*(u.sba>RUN.t?1+(u.sbav||0):1)*(u.bsk>RUN.t?1.3:1)*(u.wineBuff>0?1.1:1);
    if(bestD > effRng + target.r){
      u._kt=0;
      if(!RUN.rally){
        const ang=Math.atan2(target.y-u.y, target.x-u.x);
        u.x=cl(u.x+Math.cos(ang)*u.spd*stormSpd*dt, 180, WORLD_W-180);
        u.y=cl(u.y+Math.sin(ang)*u.spd*stormSpd*dt, 180, WORLD_H-180);
        u.dir=Math.cos(ang)>=0?1:-1;
        u.mv=true;
        pushOutProps(u, 14);
        if(!inRest)u.st=Math.max(0, u.st - mwCost(u,3.2*stDrainMul*dt,"stacost"));
      }
    }else if(!RUN.rally && isRanged && !noKite && target.hp > estDmg*kp.ex && ((u.cd > kp.cdMin && bestD < effRng*kp.id) || (bestD < effRng*kp.tr && u.cd > 0 && (u._kt||0) < kp.maxT)) && mwStepAway(u, target, u.spd*kp.sp*stormSpd*dt, effRng*0.92 + target.r, 180)){
      u._kt=(u._kt||0)+dt;
      if(!inRest)u.st=Math.max(0, u.st - mwCost(u,1.6*stDrainMul*dt,"stacost"));
    }else if(u.cd<=0){
      u._kt=0;
      u.dir=target.x>=u.x?1:-1;
      u.at=u.ad=0.36; // Exact Tower 6-frame weapon swing!
      u.sw=1;
      u.cd=(u.rl==='scout'?0.62:u.rl==='melee'?0.68:u.rl==='mage'?0.9:0.78)/(1+mwAx(u,'aspd'));
      if(!inRest)u.st=Math.max(0, u.st - mwCost(u,3.8*stDrainMul,"stacost"));

      if((u.rl==='scout'||u.rl==='mage') && RUN.wx==='rain' && Math.random()<0.18*(1-mwAx(u,'accuracy'))){
        addFloat(target.x,target.y-18,'พลาด!','#a8c4e8',false,{kind:'miss'});
      }else{
        let dmg=u.atk*u.atkMul*stormAtk*(u.blsA>0?1.15:1)*(u.bf>0?1+(u.bfv??.2):1)*(u.sba>RUN.t?1+(u.sbav||0):1)*(u.bsk>RUN.t?1.3:1)*(u.wineBuff>0?1.1:1)*rnd(0.9,1.12);
        if(RUN.wx==='fog'&&u.race==='beast')dmg*=1.12;
        if(u.st<=5)dmg*=0.65;
        let cbAdd=0;
        if((target.boss||target.mini)&&u.bdmg>0)cbAdd+=u.bdmg/100;
        const critCh=Math.min(0.85, Math.max(0.05, (u.crC||0)/100)+(u.sbc>RUN.t?u.sbcv||0:0)+(u.aimT>RUN.t?.15:0));
        const crit=Math.random()<critCh;
        if(crit)cbAdd+=(u.crD||50)/100;
        if(cbAdd>0)dmg*=1+cbAdd;
        const atkCol=crit?'#ffe066':u.rl==='mage'?'#b894ff':u.rl==='healer'?'#98ffb8':u.wp==='gun'?'#ffdf78':u.wp==='bow'?'#f0e2b6':'#fff0d6';
        try{if(window.DGSFX&&typeof DGSFX.hit==='function')DGSFX.hit(u,target,dmg)}catch(e){}
        if(u.rng>80){
          try{if(window.DGSFX&&typeof DGSFX.shot==='function')DGSFX.shot(u)}catch(e){}
          RUN.fx.push({ty:'tbolt',x:u.x,y:u.y-16,t2:target,tx:target.x,ty2:target.y-14,col:atkCol,sz:u.rl==='mage'?7:u.wp==='gun'?5.5:4.5,life:0.24,mx:0.24});
        }else if(u.wp==='spear'){
          const an=Math.atan2((target.y-14)-(u.y-14),target.x-u.x);
          const L=Math.min(100,Math.hypot(target.x-u.x,target.y-u.y)+16);
          RUN.fx.push({ty:'tthrust',x:u.x,y:u.y-14,an,L,col:atkCol,sz:16,life:0.28,mx:0.28});
        }else{
          const sp=[];for(let k=0;k<6;k++)sp.push({a:rnd(-1.2,0.6),v:rnd(28,72)});
          RUN.fx.push({ty:'tslash',x:target.x,y:target.y-14,dir:u.dir,col:atkCol,sz:crit?26:21,X:crit,sp,life:0.30,mx:0.30});
        }
        RUN.fx.push({ty:'timpact',x:target.x,y:target.y-14,col:atkCol,sz:crit?20:14,rot:rnd(0,6.28),life:0.32,mx:0.32});
        const isBone=target.k==='skel'||target.k==='treant'||target.k==='wraith'||target.k==='gargo'||target.k==='garm';
        for(let k=0;k<(crit?5:3);k++){
          const an=Math.random()*6.28, spv=24+Math.random()*42;
          RUN.fx.push({ty:'spark',x:target.x,y:target.y-12,vx:Math.cos(an)*spv,vy:Math.sin(an)*spv-22,col:isBone?(target.k==='wraith'?'#bfe0ff':'#e8e0cc'):'#d93848',sz:crit?3.2:2.4,life:0.34,mx:0.34});
        }
        damageMob(target, dmg, crit, 'cut',u);
      }
    }
  }

  // Soft hero-to-hero separation so heroes don't stack on 1 pixel
  for(let i=0;i<RUN.heroes.length;i++){
    const a=RUN.heroes[i];if(a.down)continue;
    for(let j=i+1;j<RUN.heroes.length;j++){
      const b=RUN.heroes[j];if(b.down)continue;
      const dx=b.x-a.x, dy=b.y-a.y, minD=26;
      if(Math.abs(dx)>=minD||Math.abs(dy)>=minD)continue;
      const d=Math.hypot(dx,dy);
      if(d<minD){
        const nx=d>0.01?dx/d:1, ny=d>0.01?dy/d:0, push=(minD-d)*0.35;
        a.x-=nx*push; a.y-=ny*push; b.x+=nx*push; b.y+=ny*push;
      }
    }
  }

  if(aliveHeroes===0){finishRun('wipe');return}

  // Update living & dying mobs (real Tower lunge, walk, 5-dir heading, ranged projectiles & kiting, CC, boss skills, gore deaths)
  const liveMobs=[];
  for(let i=RUN.mobs.length-1;i>=0;i--){
    const m=RUN.mobs[i];
    m._rt=RUN.t;
    if(m.dead){
      m.f=(m.f||0)+dt;
      const maxF=m._gL?m._gL+0.65:(m.dk==='freeze'?1.5:(m.dk==='poison'||m.dk==='burn')?1.8:2.5);
      if(m.f>maxF)RUN.mobs.splice(i,1);
      continue;
    }
    if(m.hit>0)m.hit=Math.max(0,m.hit-dt);
    if(m.lunge>0)m.lunge=Math.max(0,m.lunge-dt);
    if(m.bcast>=0){m.bcast-=dt;if(m.bcast<0)m.bcast=-1}
    if(m.slw>0)m.slw=Math.max(0,m.slw-dt);
    if(m.wk>0)m.wk=Math.max(0,m.wk-dt);
    if(m.sd>0)m.sd=Math.max(0,m.sd-dt);
    if(m.cd>0)m.cd-=dt*AX60.SKILL.slow(m,RUN.t);
    if(m.scd>0)m.scd-=dt;
    if(m.dot>0){
      m.dot=Math.max(0,m.dot-dt);
      damageMob(m, (m.dps||5)*dt, false, 'poison',m._axDotSrc,true,true);
      if(m.dead)continue;
    }
    liveMobs.push(m);
    if(RUN._ssTraps)for(let j=RUN._ssTraps.length-1;j>=0;j--){const tr=RUN._ssTraps[j];if(tr.until<=RUN.t||tr.u.down){RUN._ssTraps.splice(j,1);continue}if(dist(m,tr)<15){m.para=Math.max(m.para||0,m.boss?.5:1);RUN._ssTraps.splice(j,1);addFloat(m.x,m.y-20,'ติดกับดัก!','#ffdc90');break}}
    if(m.para>0){
      m.para=Math.max(0,m.para-dt);
      m.mv=0;
      continue;
    }

    let target=null, bestScore=1e9;
    for(const u of RUN.heroes){
      if(u.down)continue;
      const roleMul=(u.rl==='guard'?0.78:1)*(m.asn&&(u.rl==='healer'||u.rng>80)?0.5:1)*(0.75+0.25*(u.hp/u.mx));
      const d=dist(m,u)*roleMul/Math.max(.4,1+mwAx(u,"aggro")-mwAx(u,"lowaggro"));
      if(d<bestScore){bestScore=d;target=u}
    }
    if(m._ssTauntUntil>RUN.t&&m._ssTaunt&&!m._ssTaunt.down)target=m._ssTaunt;
    if(!target){m.mv=0;continue}

    const dm=dist(m,target);
    const fz=(m.boss||m.mini)&&m.hp<m.mx*0.4;
    const atkRange=m.rng?m.rng:(m.r+22);

    // Boss / Miniboss signature AoE skill (telegraphed ring + burst + DGSFX.msk)
    if((m.boss||m.mini)&&m.scd<=0&&dm<Math.max(150,atkRange+30)){
      m.scd=m.boss?rnd(8.5,11):rnd(10,13);
      m.cd=Math.max(m.cd,1.2);
      m.lunge=0.35;
      m.bcast=0.35;
      m.mv=0;
      m.dir=target.x>=m.x?1:-1;
      const rad=m.boss?145:110;
      const scol=m.burn?'#ff7a3a':m.poi?'#8adf4a':m.boss?'#ff4a6a':'#ffb84a';
      try{if(window.DGSFX&&typeof DGSFX.msk==='function')DGSFX.msk(m)}catch(e){}
      RUN.fx.push({ty:'burst',x:m.x,y:m.y-8,r:rad,col:scol,life:0.55,mx:0.55});
      for(let k=0;k<8;k++){
        const an=k*0.785+rnd(-0.15,0.15), spv=50+rnd(0,45);
        RUN.fx.push({ty:'spark',x:m.x,y:m.y-10,vx:Math.cos(an)*spv,vy:Math.sin(an)*spv-20,col:scol,sz:3.5,life:0.45,mx:0.45});
      }
      addFloat(m.x,m.y-58,m.boss?'💥 คลื่นอสูร!':'⚡ กระแทก!',scol,true);
      const skMul=(fz?1.3:1)*(m.wk>0?0.7:1)*(m.boss?1.35:1.18);
      for(const u of RUN.heroes){
        if(!u.down&&dist(m,u)<=rad)applyMobHit(m,u,m.atk*skMul*rnd(0.9,1.1),{aoe:true,magic:true,element:m.burn?"fire":undefined});
      }
      continue;
    }

    // Ranged kiting (v2.91.10: step back within attack range during cooldown, strafe edges, counter-fire when ready or finish-off)
    const mCanFin=target.hp <= m.atk*1.25;
    if(m.rng && !mCanFin && dm < m.rng*0.78 && (m.cd > 0.22 || (dm < m.rng*0.45 && m.cd > 0)) && (m.kt2=(m.kt2||0)+dt) < 0.9 && mwStepAway(m, target, m.sp*0.85*AX60.SKILL.slow(m,RUN.t)*stormSpd*dt, m.rng*0.92, 140)){
      m.dir=target.x>=m.x?1:-1;
      m.mv=1;
    }else if(dm > atkRange){
      m.kt2=0;
      // Approach with slight personal flank offset so mobs encircle instead of single-file stacking
      const flankScale=cl((dm-atkRange)/90, 0, 1);
      const gx=target.x + m.ox*flankScale, gy=target.y + m.oy*flankScale;
      const ang=Math.atan2(gy-m.y, gx-m.x);
      const spNow=m.sp*(fz?1.25:1)*AX60.SKILL.slow(m,RUN.t)*stormSpd*dt;
      m.x=cl(m.x+Math.cos(ang)*spNow, 140, WORLD_W-140);
      m.y=cl(m.y+Math.sin(ang)*spNow, 140, WORLD_H-140);
      m.dir=Math.cos(ang)>=0?1:-1;
      m.mv=1;
    }else{
      m.mv=0;
      m.dir=target.x>=m.x?1:-1;
      if(m.cd<=0){
        m.cd=m.boss?1.3:m.big?1.5:m.rng?1.85:1.0;
        m.lunge=0.3;
        m.kt2=0;
        if(G.SSE62&&typeof G.SSE62.swing==='function')G.SSE62.swing(m,target,RUN.t,m.pc);
        const rawDmg=m.atk*(fz?1.3:1)*(m.wk>0?0.7:1)*rnd(0.85,1.15);
        if(m.rng){
          try{if(window.DGSFX&&typeof DGSFX.mshot==='function')DGSFX.mshot(m)}catch(e){}
          RUN.fx.push({
            ty:'mproj', m, t2:target, rawDmg,
            x:m.x, y:m.y-18, tx:target.x, ty2:target.y-14,
            col:m.pc||'#d8c890', arrow:!!m.arrow,
            life:0.32, mx:0.32
          });
        }else{
          applyMobHit(m, target, rawDmg,{magic:false});
        }
      }
    }
  }

  // Pairwise mob-to-mob soft separation + solid prop collision (eliminates blob stacking!)
  const mn=liveMobs.length;
  for(let i=0;i<mn;i++){
    const a=liveMobs[i];
    for(let j=i+1;j<mn;j++){
      const b=liveMobs[j];
      const minD=(a.r+b.r)*0.82;
      const dx=b.x-a.x, dy=b.y-a.y;
      if(Math.abs(dx)>=minD||Math.abs(dy)>=minD)continue;
      const d=Math.hypot(dx,dy);
      if(d<minD){
        const nx=d>0.01?dx/d:Math.cos((a.id+b.id)*1.7), ny=d>0.01?dy/d:Math.sin((a.id+b.id)*1.7);
        const ov=(minD-d)*0.42;
        const wa=a.boss?0.2:0.5, wb=b.boss?0.2:0.5, ws=wa+wb||1;
        a.x-=nx*ov*(wa/ws); a.y-=ny*ov*(wa/ws);
        b.x+=nx*ov*(wb/ws); b.y+=ny*ov*(wb/ws);
      }
    }
    pushOutProps(a, a.r*0.65);
    a.x=cl(a.x, 140, WORLD_W-140);
    a.y=cl(a.y, 140, WORLD_H-140);
  }

  // Recount live mobs after deaths this tick
  let aliveMobs=0;
  for(let i=0;i<RUN.mobs.length;i++)if(!RUN.mobs[i].dead)aliveMobs++;

  if(RUN.killed >= WAVE_MOBS && aliveMobs===0){
    const st=MW.ensureState();
    if(RUN.wave > (st.best|0)){
      st.best=RUN.wave;
      try{if(typeof save==='function')save()}catch(e){}
    }
    RUN.wavesCleared=RUN.wave;
    for(const u of RUN.heroes){if(u.wineBuff>0)u.wineBuff--;if(!u.down&&u.htFx&&u.htFx.waveHeal>0&&u.hp<u.mx){const hl=Math.round(u.mx*u.htFx.waveHeal);u.hp=Math.min(u.mx,u.hp+hl);addFloat(u.x,u.y-26,'💚 +'+fmtK(hl),'#8fe0a8');}}

    let milestone=null;
    if(RUN.wave % 5 === 0)milestone=grantMilestone(RUN.wave);

    const clearedW=RUN.wave;
    addLog(`✨ ผ่านเวฟ ${clearedW}/${MAX_WAVE} แล้ว!`);
    if(clearedW >= MAX_WAVE){
      showBanner(`🏆 พิชิต Monster Wave ครบ 200 เวฟ!`,'ชัยชนะสมบูรณ์แบบ!',3.2,'a');
      finishRun('victory');
      return;
    }
    RUN.ph='clear';
    RUN.clearTimer=2.2;
    RUN.pendingMilestone=milestone;
    if(RUN.elCd)RUN.elCd.classList.remove('show');
    const mtBan=(milestone&&milestone.mats&&milestone.mats.length)?' 🔷'+milestone.mats.map(m=>`${crysName(m.k)}×${m.n}`).join(','):'';
    const subTxt=clearedW%5===0
      ?(milestone?`🎁 รับรางวัล 🪙+${milestone.gold.toLocaleString('en-US')} 💎+${milestone.gems}${mtBan} · พักฟื้น 2 นาที`:'เข้าสู่ช่วงพักฟื้น 2 นาที')
      :`เตรียมนับถอยหลังเข้าสู่เวฟ ${clearedW+1}/${MAX_WAVE}`;
    showBanner(`✨ ผ่านเวฟ ${clearedW}/${MAX_WAVE} แล้ว!`,subTxt,2.2,'a');
  }

  stepFx(dt);
}

function damageMob(m, dmg, crit, dk,u,skill=false,dot=false){
  if(!m||m.dead)return;
  if(m.defMit&&m.defMit<1&&dk!=='poison')dmg*=1/(1+(1/m.defMit-1)*(1-AX60.SKILL.armor(m,RUN.t)));
  if(m.sd>0)dmg*=1.25;
  dmg=mwDamageOut(u,m,dmg,skill,dot);const real=Math.min(m.hp,Math.max(0,dmg));m.hp-=dmg;if(u&&!u.down&&real>0){const l=mwAx(u,'lifesteal')+(u.sbl>RUN.t?u.sblv||0:0);if(l)u.hp=mwGain(u,real*l)}
  m.hit=0.25;
  if(crit||m.boss||m.mini||Math.random()<0.35){
    addFloat(m.x+rnd(-8,8),m.y-m.r-12, (crit?'★ ':'')+fmtK(dmg), crit?'#ffe066':'#fff', false, {crit:!!crit, big:!!crit});
  }
  if(m.hp<=0&&!m.dead){
    m.hp=0;
    m.dead=1;
    m.f=0;
    m.lunge=0;
    m.bcast=-1;
    m.mv=0;
    m.dk=dk||'cut';
    try{if(window.DGSFX&&typeof DGSFX.mdie==='function')DGSFX.mdie(m,!!(m.boss||m.mini))}catch(e){}
    RUN.killed++;
    RUN.totalKills++;
    if(RUN.activeBoss===m){const _wasB=!!m.boss;RUN.activeBoss=null;if(_wasB)mwPlayBgm(mwBgmScene(),0.9)}
  }
}

function stepFx(dt){
  for(let i=RUN.fx.length-1;i>=0;i--){
    const f=RUN.fx[i];
    f.life-=dt;
    if(f.ty==='zfx')f.elapsed=(f.elapsed||0)+dt;
    if(f.life<=0){
      if(f.ty==='mproj'&&f.m&&!f.m.dead&&f.t2&&!f.t2.down){
        applyMobHit(f.m, f.t2, f.rawDmg,{magic:f.m.arrow?false:f.m.burn?true:undefined,element:!f.m.arrow&&f.m.burn?"fire":undefined});
      }
      RUN.fx.splice(i,1);continue;
    }
    if(f.ty==='txt')f.y+=f.vy*dt;
    else if(f.ty==='spark'){f.x+=f.vx*dt;f.y+=f.vy*dt;f.vx*=0.94;f.vy*=0.94}
  }
}

// ---------- Canvas Renderer (Exact Tower heroDraw + mobDraw, Zero ctx.filter / shadowBlur) ----------
function drawGate(c, g, now){
  const open=g.open;
  const rad=g.main?72:56;
  c.save();
  c.translate(g.x, g.y);

  c.strokeStyle=open>0.04?`rgba(255,112,86,${(0.28+open*0.65).toFixed(2)})`:'rgba(110,92,130,0.32)';
  c.lineWidth=open>0.04?3:2;
  c.beginPath();
  c.arc(0, 0, rad*0.88, 0, Math.PI*2);
  c.stroke();

  const rCol=open>0.04?`rgba(255,205,120,${(0.35+open*0.65).toFixed(2)})`:'rgba(96,82,116,0.38)';
  c.fillStyle=rCol;
  for(let i=0;i<8;i++){
    const a=(i/8)*Math.PI*2 + (open>0.04?(now/1400)*open:0);
    c.fillRect(Math.cos(a)*rad*0.88-2.5, Math.sin(a)*rad*0.88-2.5, 5, 5);
  }

  if(open > 0.02){
    const spr=getRiftSprite();
    const scale=(0.22 + open*0.78) * (1 + g.pulse*0.1);
    const drawSz=rad*2.05*scale;
    c.save();
    c.globalAlpha=Math.min(1, open*1.15);
    c.rotate((now/520) * (g.main?1:-1));
    c.imageSmoothingEnabled=false;
    c.drawImage(spr, -drawSz/2, -drawSz/2, drawSz, drawSz);
    c.restore();

    if(g.pulse>0.05){
      c.fillStyle=`rgba(255,235,180,${(g.pulse*0.55).toFixed(2)})`;
      c.beginPath();
      c.arc(0, 0, rad*0.28*open*(1+g.pulse*0.4), 0, Math.PI*2);
      c.fill();
    }
  }
  c.restore();
}

// ---------- Authentic Lobby-Style Prop Rendering (4-Frame LPROPS + Soft LPROPL Glow) ----------
const _MW_GLOW_C={};
function mwGlowSpr(rgb){
  if(_MW_GLOW_C[rgb])return _MW_GLOW_C[rgb];
  const sz=64, cv=document.createElement('canvas');
  cv.width=cv.height=sz;
  const g=cv.getContext('2d');
  if(g){
    const rg=g.createRadialGradient(32,32,0,32,32,32);
    rg.addColorStop(0,`rgba(${rgb},1)`);
    rg.addColorStop(0.45,`rgba(${rgb},0.35)`);
    rg.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=rg;
    g.fillRect(0,0,sz,sz);
  }
  return _MW_GLOW_C[rgb]=cv;
}
function drawMwGlow(c, x, y, r, rgb, alpha){
  const sp=mwGlowSpr(rgb);
  c.save();
  c.globalCompositeOperation='lighter';
  c.globalAlpha=alpha;
  c.drawImage(sp, x-r, y-r*0.75, r*2, r*1.5);
  c.restore();
}

function drawProp(c, p, now){
  const ty=p[0], rect=PROPS_DATA.rects[ty];
  if(!rect)return;
  const [sx,sy,sw,sh]=rect;
  const x=p[1], y=p[2], sc=p[3], flip=p[4];
  const dw=Math.round(sw*sc), dh=Math.round(sh*sc);
  const sd=x*0.13 + y*0.07;
  const fl=1 + 0.1*Math.sin(now/170 + sd*1.7) + 0.05*Math.sin(now/53 + sd);

  if(ty==='campfire'){
    drawMwGlow(c, x, y-dh*0.35, 110, '255,140,60', Math.min(0.42, 0.34*fl));
  }else if(ty==='brazier'){
    drawMwGlow(c, x, y-dh*0.72, 62, '255,140,60', Math.min(0.36, 0.28*fl));
  }else if(ty==='lamp'){
    drawMwGlow(c, x, y-dh*0.76, 58, '255,170,80', Math.min(0.32, 0.25*fl));
  }else if(ty==='crys_p'){
    drawMwGlow(c, x, y-dh*0.50, 56, '170,90,255', Math.min(0.34, 0.26*fl));
  }else if(ty==='obelisk'){
    drawMwGlow(c, x, y-dh*0.55, 48, '170,90,255', Math.min(0.28, 0.22*fl));
  }else if(ty==='shrine'){
    const rgb=(RUN&&RUN.ph==='break')?'110,235,165':'170,130,255';
    drawMwGlow(c, x, y-dh*0.50, 76, rgb, Math.min(0.36, 0.28*fl));
  }

  const anim=(MW_ANIM_CV&&MW_ANIM_MAP)?MW_ANIM_MAP[ty]:null;
  let img=null, ax=sx, ay=sy, aw=sw, ah=sh;
  if(anim){
    const f=((Math.floor(now/170 + sd)%anim.nf)+anim.nf)%anim.nf;
    img=MW_ANIM_CV;
    ax=anim.sx + f*(anim.w+1);
    ay=anim.sy;
    aw=anim.w;
    ah=anim.h;
  }else if(PROP_ATLAS_OK&&PROP_ATLAS_EL){
    img=PROP_ATLAS_EL;
  }else return;

  c.save();
  c.imageSmoothingEnabled=false;
  if(flip){
    c.translate(x, y);
    c.scale(-1, 1);
    c.drawImage(img, ax, ay, aw, ah, -dw/2, -dh, dw, dh);
  }else{
    c.drawImage(img, ax, ay, aw, ah, x-dw/2, y-dh, dw, dh);
  }
  c.restore();
}

function drawMob(c, m, now){
  const md=(G.DG&&typeof G.DG._md==='function')?G.DG._md:null;
  const rx=Math.round(m.x), ry=Math.round(m.y);
  // Keep Tower hero-to-monster proportions (Hero=1.65x; avoid double-scaling bosses whose SPX.sc is already large)
  const hWorld=G.DG?.visualHeight?.(m)||0;
  const sc=hWorld?1.65:(m.boss?(m.alreadyBoss?1.82:2.12):m.mini?(m.alreadyBoss?1.72:1.92):1.65);
  c.save();
  if(!m.dead&&(m.boss||m.mini)){
    c.strokeStyle=m.boss?'rgba(255,64,78,0.85)':'rgba(255,180,60,0.8)';
    c.lineWidth=m.boss?3:2;
    c.beginPath();
    c.ellipse(rx, ry+2, m.r*1.2, m.r*0.48, 0, 0, Math.PI*2);
    c.stroke();
  }
  if(md){
    c.save();
    c.translate(rx, ry);
    c.scale(sc, sc);
    c.translate(-rx, -ry);
    const useLegacy=!G.DG?.visualHeight,_hp=m.hp;
    if(useLegacy&&!m.dead)m.hp=m.mx; // suppress Tower's inner HP bar so only 1 clean bar is drawn
    try{
      md(c, m, now||performance.now());
    }catch(e){}finally{
      if(useLegacy)m.hp=_hp;
    }
    c.restore();
    try{if(!m.dead&&G.SSE62&&typeof G.SSE62.strike==='function')G.SSE62.strike(c, m, now||performance.now(), RUN.t);}catch(e){}
  }else if(!m.dead){
    c.fillStyle=m.hit>0?'#fff':m.col;
    c.beginPath();c.arc(rx, ry-m.r*0.7, m.r*0.85, 0, Math.PI*2);c.fill();
  }
  if(!m.dead&&(m.hp<m.mx||m.boss||m.mini)){
    const bw=m.boss?54:m.mini?42:28, bh=m.boss?5:3.5;
    const hEst=Math.round((m.spSc||0.42)*sc*56);
    const by=ry - (hWorld?Math.ceil(hWorld*sc+9):Math.max(m.boss?58:m.mini?48:36,Math.min(82,hEst+10)));
    c.fillStyle='rgba(16,8,20,0.9)';
    c.fillRect(rx-bw/2-1, by-1, bw+2, bh+2);
    c.fillStyle=m.boss?'#ff4a5a':m.mini?'#ffaa3a':m.dot>0?'#8adf4a':'#e84a5a';
    c.fillRect(rx-bw/2, by, bw*cl(m.hp/m.mx,0,1), bh);
    // Compact CC status indicators above HP bar
    const dots=[];
    if(m.para>0)dots.push('#ffe04a');
    if(m.slw>0||m._ssSlowUntil>RUN.t)dots.push('#7ad4ff');
    if(m.dot>0)dots.push('#8adf4a');
    if(m.sd>0)dots.push('#ff9a5a');
    if(dots.length){
      for(let i=0;i<dots.length;i++){
        const dx=rx-(dots.length-1)*4+i*8, dy=by-5;
        c.fillStyle='#000b';c.beginPath();c.arc(dx,dy,2.8,0,Math.PI*2);c.fill();
        c.fillStyle=dots[i];c.beginPath();c.arc(dx,dy,2,0,Math.PI*2);c.fill();
      }
    }
  }
  c.restore();
}

// Live Tower heroDraw() — exact walk cycle, 6-frame weapon swing, hurt recoil, equipped wp/ar, REAL V2H 8-dir!
function drawHero(c, u, now){
  const dg=getDG();
  const hd=dg&&typeof dg.heroDraw==='function'?dg.heroDraw:null;
  let ox=0;
  if(u.hit>0&&!u.down)ox-=u.dir*Math.sin(Math.min(1,u.hit/0.22)*Math.PI)*3.2;

  c.save();
  // Ground shadow
  c.fillStyle='rgba(0,0,0,0.42)';
  c.beginPath();
  c.ellipse(Math.round(u.x), Math.round(u.y+3), 15, 7, 0, 0, Math.PI*2);
  c.fill();

  if(u.resting&&!u.down){
    c.strokeStyle='rgba(245,200,90,0.65)';
    c.lineWidth=2;
    c.beginPath();
    c.ellipse(Math.round(u.x), Math.round(u.y+3), 19, 8.5, 0, 0, Math.PI*2);
    c.stroke();
  }
  if(u.gd>0&&!u.down){
    c.strokeStyle='rgba(138,200,255,0.75)';
    c.lineWidth=2;
    c.beginPath();
    c.arc(Math.round(u.x), Math.round(u.y-18), 22, 0, Math.PI*2);
    c.stroke();
  }

  if(hd){
    const step=(u.mv&&!u.down)?(now/90 + (u.id||0)):null;
    const opts={
      kneel:false,
      pose:u.down?'sleep':undefined,
      name:u.n,
      fs:5,
      ar:u.ar,
      glow:u.bf>0,
      step,
      dir:u.dir,
      sh:false
    };
    c.save();
    if(u.down)c.globalAlpha=0.6;
    c.translate(Math.round(u.x+ox), Math.round(u.y));
    c.scale(1.65, 1.65);
    // Pass REAL `u` so heroDraw sets __wx: u.x, __wy: u.y for native V2H 8-direction turning!
    try{hd(c, u, 0, 0, 1, opts, u.wp, u.down, u.hit>0.06&&!u.down, now)}catch(e){}
    if(!u.down&&window._drawStatusFX&&(u.poi>0||u.bld>0)){
      try{_drawStatusFX(c, 0, 0, 1, {poi:u.poi>0, bld:u.bld>0}, now, u.id||0)}catch(e){}
    }
    c.restore();
  }else if(typeof chibi==='function'){
    c.save();
    c.translate(Math.round(u.x+ox), Math.round(u.y));
    try{chibi(c, 0, 0, 1.65, u.h, {wp:u.wp, ar:u.ar, dir:u.dir, step:u.mv?now/90:null, __wx:u.x, __wy:u.y})}catch(e){}
    c.restore();
  }

  // Leader star & compact HP/ST bars above hero
  if(u.down){
    c.fillStyle='#ffb0b8';
    c.font='bold 10px sans-serif';
    c.textAlign='center';
    c.fillText('อ่อนล้า', u.x, u.y-26);
  }else{
    if(u.lead){
      c.fillStyle='#ffe48a';
      c.font='bold 12px sans-serif';
      c.textAlign='center';
      c.fillText('★', u.x, u.y-58);
    }
    const bw=34;
    c.fillStyle='#140e1c';
    c.fillRect(u.x-bw/2, u.y-54, bw, 4);
    c.fillStyle='#42d86a';
    c.fillRect(u.x-bw/2, u.y-54, bw*cl(u.hp/u.mx,0,1), 4);
    c.fillStyle='#140e1c';
    c.fillRect(u.x-bw/2, u.y-49, bw, 2.5);
    c.fillStyle='#e8c84a';
    c.fillRect(u.x-bw/2, u.y-49, bw*cl(u.st/u.stMx,0,1), 2.5);
  }
  c.restore();
}

function drawWeather(c, vx, vy, vw, vh, now){
  const w=RUN.wx;
  if(!w||w==='clear'){
    if(G.NOCTFIELD&&typeof G.NOCTFIELD.air==='function'){
      try{G.NOCTFIELD.air(c, Math.floor(vx/64)*64-64, Math.floor(vy/64)*64-64, vw+160, vh+160, now, Math.max(0,Math.ceil((RUN.wave||1)/10)-1))}catch(e){}
    }
    return;
  }
  if(typeof G.TWX==='function'){
    try{
      if(G.TWX(c, vx, vy, vw, vh, now, RUN, {map:1, fl:RUN.wave||1}))return;
    }catch(e){}
  }
  const T=now/1000;
  c.save();
  if(w==='rain'||w==='storm'){
    const n=w==='storm'?150:90;
    c.strokeStyle=w==='storm'?'rgba(170,190,230,0.42)':'rgba(170,190,230,0.32)';
    c.lineWidth=1;c.beginPath();
    for(let i=0;i<n;i++){
      const h1=hsh(i),h2=hsh(i+99);
      const x=vx+((h1*vw+T*(w==='storm'?90:40))%vw), y=vy+((h2*vh+T*420*(0.8+h1*0.4))%vh);
      c.moveTo(x,y);c.lineTo(x-(w==='storm'?6:3),y+10);
    }
    c.stroke();
    if(w==='storm'&&((T*0.37)%1)<0.018){c.fillStyle='rgba(230,235,255,0.35)';c.fillRect(vx,vy,vw,vh)}
    c.fillStyle='rgba(20,30,60,0.10)';c.fillRect(vx,vy,vw,vh);
  }else if(w==='snow'){
    c.fillStyle='rgba(240,245,255,0.85)';
    for(let i=0;i<80;i++){
      const h1=hsh(i),h2=hsh(i+50);
      const x=vx+((h1*vw+Math.sin(T*0.8+i)*12+vw)%vw), y=vy+((h2*vh+T*28*(0.6+h1*0.6))%vh);
      c.fillRect(x,y,h1>0.7?1.8:1.1,h1>0.7?1.8:1.1);
    }
    c.fillStyle='rgba(200,215,240,0.08)';c.fillRect(vx,vy,vw,vh);
  }else if(w==='fog'){
    c.fillStyle='rgba(185,190,202,0.16)';c.fillRect(vx,vy,vw,vh);
  }else if(w==='blood'){
    c.fillStyle='rgba(145,12,24,0.16)';c.fillRect(vx,vy,vw,vh);
  }
  c.restore();
}

function drawMinimap(c, vw){
  const sz=78, pad=8, x0=pad, y0=pad;
  const sc=sz/WORLD_W;
  c.save();
  c.fillStyle='rgba(14,10,20,0.78)';
  c.fillRect(x0,y0,sz,sz);
  c.strokeStyle='rgba(225,210,255,0.55)';
  c.lineWidth=1;
  c.strokeRect(x0,y0,sz,sz);

  c.strokeStyle='rgba(245,200,90,0.7)';
  c.beginPath();
  c.arc(x0+REST_ZONE.x*sc, y0+REST_ZONE.y*sc, REST_ZONE.r*sc, 0, Math.PI*2);
  c.stroke();

  for(const g of RUN.gates){
    c.fillStyle=g.open>0.15?'#ff6a3a':'#685c78';
    c.fillRect(x0+g.x*sc-2, y0+g.y*sc-2, 4, 4);
  }
  for(const m of RUN.mobs){
    if(m.dead)continue;
    c.fillStyle=m.boss?'#ffe04a':m.mini?'#ff983a':'#e83e4e';
    const r=m.boss?3:1.8;
    c.fillRect(x0+m.x*sc-r/2, y0+m.y*sc-r/2, r, r);
  }
  for(const u of RUN.heroes){
    c.fillStyle=u.down?'#666':'#52f088';
    c.fillRect(x0+u.x*sc-2, y0+u.y*sc-2, 4, 4);
  }
  c.restore();
}

function render(now){
  if(!RUN||!RUN.ctx)return;
  const cv=RUN.cv, c=RUN.ctx;
  const vw=cv.clientWidth||400, vh=cv.clientHeight||500;
  const dpr=Math.min(2, window.devicePixelRatio||1);
  if(cv.width!==Math.floor(vw*dpr)||cv.height!==Math.floor(vh*dpr)){
    cv.width=Math.floor(vw*dpr);
    cv.height=Math.floor(vh*dpr);
  }
  c.save();
  c.scale(dpr,dpr);
  c.fillStyle='#0c0812';
  c.fillRect(0,0,vw,vh);

  const z=RUN.cam.z;
  c.save();
  c.translate(vw/2, vh/2);
  c.scale(z, z);
  c.translate(-RUN.cam.x, -RUN.cam.y);

  if(MAP_IMG_OK&&MAP_IMG_EL){
    c.drawImage(MAP_IMG_EL, 0, 0, WORLD_W, WORLD_H);
  }else{
    c.fillStyle='#241c24';
    c.fillRect(0,0,WORLD_W,WORLD_H);
  }

  const pulse=0.55 + Math.sin(now/480)*0.18;
  c.strokeStyle=`rgba(245,204,102,${pulse.toFixed(2)})`;
  c.lineWidth=4;
  c.setLineDash([16,10]);
  c.beginPath();
  c.arc(REST_ZONE.x, REST_ZONE.y, REST_ZONE.r, 0, Math.PI*2);
  c.stroke();
  c.setLineDash([]);
  c.fillStyle='rgba(255,212,112,0.06)';
  c.beginPath();
  c.arc(REST_ZONE.x, REST_ZONE.y, REST_ZONE.r, 0, Math.PI*2);
  c.fill();

  for(const g of RUN.gates)drawGate(c, g, now);

  // True Y-Depth Sorted Entities (116 Props + Heroes + Monsters -> หน้าบังหลัง)
  const ents=[];
  const halfW=(vw/2)/z + 220, halfH=(vh/2)/z + 240;
  const minX=RUN.cam.x-halfW, maxX=RUN.cam.x+halfW, minY=RUN.cam.y-halfH, maxY=RUN.cam.y+halfH;
  if((PROP_ATLAS_OK||MW_ANIM_CV)&&PROPS_DATA&&PROPS_DATA.items){
    for(const p of PROPS_DATA.items){
      if(p[1]>=minX&&p[1]<=maxX&&p[2]>=minY&&p[2]<=maxY){
        ents.push({y:p[2],ty:'p',o:p});
      }
    }
  }
  for(const m of RUN.mobs)ents.push({y:m.dead?m.y-3:m.y,ty:'m',o:m});
  for(const u of RUN.heroes)ents.push({y:u.y,ty:'h',o:u});
  ents.sort((a,b)=>a.y-b.y);
  for(const e of ents){
    if(e.ty==='p')drawProp(c,e.o,now);
    else if(e.ty==='m')drawMob(c,e.o,now);
    else drawHero(c,e.o,now);
  }

  // Combat & Skill VFX (Authentic Tower/Arena G.SKX.drawZ + fallbacks)
  for(const f of RUN.fx){
    const p=cl(f.life/f.mx,0,1);
    if(f.ty==='zfx'){
      const q=(f.elapsed||0)-(f.del||0);
      if(q>=0&&G.SKX&&typeof G.SKX.drawZ==='function'){
        f.Z.t=Math.min(q,f.Z.life);
        if(f.caster&&!f.caster.down){f.Z.sx=f.caster.x;f.Z.sy=f.caster.y}
        c.save();
        try{G.SKX.drawZ(c,f.Z,0.95)}catch(e){}
        c.restore();
      }
    }else if(f.ty==='tslash'){
      const q=1-p, r=f.sz||22, a0=-2.3, sw=2.6*(1-Math.pow(1-Math.min(1,q*1.6),3)), fade=1-cl((q-0.45)/0.55,0,1);
      c.save();
      c.globalCompositeOperation='lighter';
      c.translate(f.x,f.y);c.scale(f.dir||1,1);
      for(let pass=0;pass<(f.X?2:1);pass++){
        c.save();if(pass)c.scale(-1,1);if(f.X)c.rotate(0.25);
        for(let i=0;i<5;i++){
          c.globalAlpha=fade*(0.18+i*0.16);
          c.strokeStyle=i>3?'#ffffff':f.col;
          c.lineWidth=(5-i)*r*0.07+0.6;
          c.beginPath();c.ellipse(0,0,r,r*0.55,0,a0+sw*(i*0.12),a0+sw);c.stroke();
        }
        const ta=a0+sw, tx=Math.cos(ta)*r, ty=Math.sin(ta)*r*0.55;
        c.globalAlpha=fade*0.75;c.fillStyle=f.col;c.beginPath();c.arc(tx,ty,r*0.24,0,Math.PI*2);c.fill();
        c.globalAlpha=fade*0.9;c.fillStyle='#fff';c.beginPath();c.arc(tx,ty,r*0.11,0,Math.PI*2);c.fill();
        c.restore();
      }
      if(q>0.25&&f.sp){
        c.globalAlpha=fade;c.fillStyle=f.col;
        for(const s of f.sp){const t=(q-0.25)*0.6,L=s.v*t;c.fillRect(Math.cos(s.a)*(r*0.7+L)-1,Math.sin(s.a)*(r*0.4+L*0.6)-1,2,2)}
      }
      c.restore();
    }else if(f.ty==='tthrust'){
      const q=1-p, fa=1-q, e=1-Math.pow(1-Math.min(1,q*2.2),3);
      c.save();
      c.globalCompositeOperation='lighter';
      c.translate(f.x,f.y);c.rotate(f.an||0);
      for(let i=0;i<3;i++){
        c.globalAlpha=fa*(0.3+i*0.3);
        c.strokeStyle=i>1?'#ffffff':f.col;
        c.lineWidth=(3-i)*(f.sz||16)*0.07+0.8;
        c.beginPath();c.moveTo(f.L*e*0.25,0);c.lineTo(f.L*e,0);c.stroke();
      }
      c.globalAlpha=fa*0.85;c.fillStyle=f.col;c.beginPath();c.arc(f.L*e,0,5,0,Math.PI*2);c.fill();
      c.restore();
    }else if(f.ty==='tbolt'){
      const q=1-p, tx=(f.t2&&!f.t2.dead)?f.t2.x:f.tx, ty=(f.t2&&!f.t2.dead)?f.t2.y-14:f.ty2;
      c.save();
      c.globalCompositeOperation='lighter';
      for(let i=6;i>=0;i--){
        const pp=Math.max(0,q-i*0.04);
        const xx=f.x+(tx-f.x)*pp, yy=f.y+(ty-f.y)*pp-Math.sin(pp*Math.PI)*9;
        const rad=(f.sz||5)*(1-i*0.12);
        c.globalAlpha=(1-i*0.14)*0.85;
        c.fillStyle=i===0?'#ffffff':f.col;
        c.beginPath();c.arc(xx,yy,Math.max(1.2,rad),0,Math.PI*2);c.fill();
      }
      c.restore();
    }else if(f.ty==='timpact'){
      const q=1-p, fa=1-q, r=(f.sz||14)*(0.5+(1-Math.pow(1-q,3))*0.85);
      c.save();
      c.globalCompositeOperation='lighter';
      c.globalAlpha=fa*0.45;c.fillStyle=f.col;c.beginPath();c.arc(f.x,f.y,r*0.75,0,Math.PI*2);c.fill();
      c.globalAlpha=fa*0.8;c.fillStyle='#fff';c.beginPath();c.arc(f.x,f.y,r*0.3,0,Math.PI*2);c.fill();
      c.strokeStyle=f.col;c.globalAlpha=fa;
      for(let i=0;i<8;i++){
        const a=(f.rot||0)+i*0.785, L0=r*0.35, L1=r*(i%2?0.8:1.15);
        c.lineWidth=i%2?1:1.8;
        c.beginPath();c.moveTo(f.x+Math.cos(a)*L0,f.y+Math.sin(a)*L0*0.7);c.lineTo(f.x+Math.cos(a)*L1,f.y+Math.sin(a)*L1*0.7);c.stroke();
      }
      c.restore();
    }else if(f.ty==='spark'){
      c.fillStyle=f.col;c.globalAlpha=p;
      c.fillRect(f.x-f.sz/2,f.y-f.sz/2,f.sz,f.sz);c.globalAlpha=1;
    }else if(f.ty==='mproj'){
      const q=1-p;
      const tx=(f.t2&&!f.t2.down)?f.t2.x:f.tx, ty=(f.t2&&!f.t2.down)?f.t2.y-14:f.ty2;
      const px=f.x+(tx-f.x)*q, py=f.y+(ty-f.y)*q - Math.sin(q*Math.PI)*10;
      const an=Math.atan2(ty-f.y, tx-f.x);
      c.save();
      if(f.arrow){
        c.translate(px,py);c.rotate(an);
        c.fillStyle='rgba(255,255,255,0.3)';c.fillRect(-16,-0.7,10,1.4);
        c.fillStyle='#7a5a3a';c.fillRect(-9,-1,12,2);
        c.fillStyle='#e2e8f0';c.beginPath();c.moveTo(3,-2.5);c.lineTo(7,0);c.lineTo(3,2.5);c.fill();
        c.fillStyle='#f0e6d2';c.beginPath();c.moveTo(-9,0);c.lineTo(-13,-3);c.lineTo(-7.5,0);c.lineTo(-13,3);c.fill();
      }else{
        c.globalCompositeOperation='lighter';
        for(let k=4;k>=0;k--){
          const pp=Math.max(0,q-k*0.055);
          const xx=f.x+(tx-f.x)*pp, yy=f.y+(ty-f.y)*pp - Math.sin(pp*Math.PI)*10;
          c.globalAlpha=(1-k*0.18)*0.85;
          c.fillStyle=k===0?'#fff':f.col;
          c.beginPath();c.arc(xx,yy,Math.max(1.6,5.2-k*0.8),0,Math.PI*2);c.fill();
        }
      }
      c.restore();
    }else if(f.ty==='proj'){
      const t=1-p;
      const px=f.x+(f.tx-f.x)*t, py=f.y+(f.ty2-f.y)*t;
      const dx=f.tx-f.x, dy=f.ty2-f.y;
      c.strokeStyle=f.col;c.lineWidth=f.arrow?2.5:3.5;
      c.beginPath();c.moveTo(px-dx*0.18,py-dy*0.18);c.lineTo(px,py);c.stroke();
      if(!f.arrow){
        c.fillStyle='#fff';c.beginPath();c.arc(px,py,3,0,Math.PI*2);c.fill();
      }
    }else if(f.ty==='beam'){
      c.strokeStyle=f.col;c.lineWidth=6*p;c.globalAlpha=p*0.85;
      c.beginPath();c.moveTo(f.x,f.y);c.lineTo(f.tx,f.ty2);c.stroke();
      c.strokeStyle='#fff';c.lineWidth=2*p;
      c.beginPath();c.moveTo(f.x,f.y);c.lineTo(f.tx,f.ty2);c.stroke();
      c.globalAlpha=1;
    }else if(f.ty==='slash'){
      const rad=f.r||22;
      c.strokeStyle=f.col;c.lineWidth=4*p;c.globalAlpha=p;
      c.beginPath();c.arc(f.x,f.y,rad,f.dir>0?-0.95:2.2,f.dir>0?0.95:4.1);c.stroke();
      c.globalAlpha=1;
    }else if(f.ty==='burst'){
      const rad=f.r*(1.15-p*0.45);
      c.fillStyle=f.col;c.globalAlpha=p*0.26;
      c.beginPath();c.arc(f.x,f.y,rad,0,Math.PI*2);c.fill();
      c.strokeStyle=f.col;c.lineWidth=3.5;c.globalAlpha=p*0.9;
      c.beginPath();c.arc(f.x,f.y,rad,0,Math.PI*2);c.stroke();
      c.globalAlpha=1;
    }else if(f.ty==='ring'){
      c.strokeStyle=f.col;c.lineWidth=2.8;c.globalAlpha=p;
      c.beginPath();c.arc(f.x,f.y,f.r*(1.2-p*0.4),0,Math.PI*2);c.stroke();
      c.globalAlpha=1;
    }else if(f.ty==='puff'){
      c.fillStyle=f.col;c.globalAlpha=p*0.5;
      c.beginPath();c.arc(f.x,f.y,f.r*(1.3-p*0.5),0,Math.PI*2);c.fill();
      c.globalAlpha=1;
    }else if(f.ty==='txt'){
      if(!(G.FCT&&G.FCT.on&&G.FCT.draw(c,{x:f.x,y:f.y,text:f.txt,col:f.col,p:1-p,size:f.sk?13.5:f.crit?17:14,rise:0,sk:!!f.sk,crit:!!f.crit,big:!!f.big,kind:f.kind}))){
        c.globalAlpha=Math.min(1,p*1.5);
        c.font=f.sk?'bold 14px sans-serif':'bold 13px sans-serif';
        c.textAlign='center';
        c.fillStyle='#000';c.fillText(f.txt,f.x+1.5,f.y+1.5);
        c.fillStyle=f.col;c.fillText(f.txt,f.x,f.y);
        c.globalAlpha=1;
      }
    }
  }

  const wvw=vw/z, wvh=vh/z, wvx=RUN.cam.x-wvw/2, wvy=RUN.cam.y-wvh/2;
  drawWeather(c, wvx, wvy, wvw, wvh, now);
  if(G.SSCastUI)G.SSCastUI.drawMany(c,[...RUN.heroes,...RUN.mobs].flatMap(a=>{const s=G.SSCastUI.pending(a,RUN.t);return s?[{a,state:s,up:65,priority:a.lead?1:0}]:[]}));
  c.restore();
  drawMinimap(c, vw);
  c.restore();
}

// ---------- Native Tower HUD & Bottom Bar Sync ----------
function buildHeroBar(){
  const bar=document.getElementById('mw-bar');
  if(!bar||!RUN)return;
  bar.innerHTML=RUN.heroes.map((u,i)=>`<div class="hc" id="mwhc${i}" onclick="MWAVE._focusCam(${i})"><img class="pt" src="${u.pt||''}" alt=""><div class="in"><div class="nm">${u.lead?'<span class="ld">★</span> ':''}${esc(u.n)}</div><div class="tg" id="mwt${i}">${esc(u.sub)}</div><div class="b"><i id="mwh${i}" style="width:100%;background:linear-gradient(90deg,#c8303e,#ff6a6a)"></i></div><div class="b" style="height:3px"><i id="mws${i}" style="width:100%;background:#e8c84a"></i></div>${u.mag?`<div class="b" style="height:3px"><i id="mwm${i}" style="width:100%;background:#6a8aff"></i></div>`:''}<div class="it" id="mwi${i}"></div></div></div>`).join('');
  RUN._hc=RUN.heroes.map((_,i)=>({
    card:document.getElementById('mwhc'+i),
    h:document.getElementById('mwh'+i),
    s:document.getElementById('mws'+i),
    m:document.getElementById('mwm'+i),
    t:document.getElementById('mwt'+i),
    it:document.getElementById('mwi'+i),
    wh:-1,ws:-1,wm:-1,tx:'',ih:''
  }));
}

function syncHud(){
  if(!RUN||RUN.ended)return;
  if(G.AU&&G.AU.ac&&G.AU.ac.state==='running'&&RUN.wx&&RUN.wx!=='clear'&&!RUN._wxAuOk){
    RUN._wxAuOk=1;mwSyncWxAudio(RUN.wx);
  }
  const ttB=document.getElementById('mw-tt-b');
  const ttS=document.getElementById('mw-tt-s');
  const btmEl=document.getElementById('mw-b-tm');
  const title=RUN.roster?RUN.roster.title:`ชั้น ${RUN.wave}`;
  if(ttB)ttB.textContent=`เวฟ ${RUN.wave}/${MAX_WAVE} · ${title}`;
  if(ttS){
    if(RUN.ph==='clear'){
      ttS.textContent=`✨ ผ่านเวฟ ${RUN.wave}/${MAX_WAVE} แล้ว! · เตรียมเวฟถัดไป`;
      ttS.className='';
    }else if(RUN.ph==='countdown'){
      ttS.textContent=`⏳ เริ่มเวฟ ${RUN.wave} ใน ${Math.max(1,Math.ceil(RUN.cdTimer))} วิ · ${WX[RUN.wx][1]} ${WX[RUN.wx][2]}`;
      ttS.className='warn';
    }else{
      const s=RUN.ph==='break'?RUN.breakTimer:RUN.waveTimer;
      ttS.textContent=`⏱ ${fmtTime(s)} · 👾 ${RUN.killed}/${WAVE_MOBS} · ${WX[RUN.wx][1]} ${WX[RUN.wx][2]}`;
      ttS.className=(RUN.ph==='wave'&&s<=30?'crit':RUN.ph==='wave'&&s<=60?'warn':'');
    }
  }
  if(btmEl&&RUN.ph==='break')btmEl.textContent=fmtTime(RUN.breakTimer);

  if(RUN.elBoss){
    const b=RUN.activeBoss;
    if(b&&!b.dead){
      RUN.elBoss.style.display='block';
      RUN.elBoss.querySelector('.bn').innerHTML=`<span>${b.boss?'👑 บอสใหญ่':'⚔ มินิบอส'}: ${esc(b.n)}</span><span>${fmtK(b.hp)} / ${fmtK(b.mx)}</span>`;
      RUN.elBoss.querySelector('.bt i').style.width=`${cl(b.hp/b.mx*100,0,100)}%`;
    }else{
      RUN.elBoss.style.display='none';
    }
  }

  const IK=MW._IK||[];
  const IMG=MW._IMG||(()=>'');
  if(RUN._hc){
    RUN.heroes.forEach((u,i)=>{
      const hc=RUN._hc[i];if(!hc||!hc.card)return;
      const cn='hc'+(RUN.cm==='f'&&RUN.fi===i?' sel':'')+(u.down?' dead':'');
      if(hc.card.className!==cn)hc.card.className=cn;
      const hp=Math.max(0,Math.min(100,Math.round(u.down?0:100*u.hp/u.mx)));
      const sp=Math.max(0,Math.min(100,Math.round(100*u.st/Math.max(1,u.stMx))));
      if(hc.h&&hc.wh!==hp){hc.h.style.width=hp+'%';hc.wh=hp}
      if(hc.s&&hc.ws!==sp){hc.s.style.width=sp+'%';hc.ws=sp}
      if(u.mag&&hc.m){
        const mp=Math.max(0,Math.min(100,Math.round(100*u.mp/Math.max(1,u.mpMx))));
        if(hc.wm!==mp){hc.m.style.width=mp+'%';hc.wm=mp}
      }
      if(hc.t){
        const st=u.down?'ล้ม (อ่อนล้า)':u.poi>0?'ติดพิษ':u.bld>0?'เผาไหม้':u.hp<u.mx*0.3?'บาดเจ็บหนัก':u.gd>0?'ตั้งการ์ด':u.bf>0?'ได้รับพลังเสริม':u.resting?'พักฟื้น':'';
        const tc='tg'+(st?' w':'');
        const tx=st||u.sub;
        if(hc.t.className!==tc)hc.t.className=tc;
        if(hc.tx!==tx){hc.t.textContent=tx;hc.tx=tx}
      }
      if(hc.it){
        const ih=IK.filter(k=>u.bag[k]>0).slice(0,5).map(k=>`<span>${IMG(k,10)}${u.bag[k]}</span>`).join('')||'<span style="opacity:.5">ไม่มีของ</span>';
        if(hc.ih!==ih){hc.it.innerHTML=ih;hc.ih=ih}
      }
    });
  }
}

// ---------- Finish Run & Cleanup ----------
function finishRun(reason){
  if(!RUN||RUN.ended)return;
  RUN.ended=true;
  if(RUN.raf)cancelAnimationFrame(RUN.raf);
  G.__MW_ACTIVE=0;
  mwSyncWxAudio(null);
  const _stEl=document.getElementById('mw-stage');
  if(_stEl)_stEl.remove();
  try{if(window.DGSFX&&typeof DGSFX.end==='function')DGSFX.end(reason==='victory')}catch(e){}
  try{mwPlayBgm((G.AU&&G.AU.sceneOf)?G.AU.sceneOf():'town_day',0.8)}catch(e){}

  const st=getS();
  const mw=MW.ensureState();
  if(RUN.wavesCleared > (mw.best|0))mw.best=RUN.wavesCleared;

  const fellNames=[];
  if(st){
    const nowT=st.time||0;
    for(const u of RUN.heroes){
      if(u.fell){
        fellNames.push(u.n);
        const h=u.h;
        h.fx=h.fx||[];
        const ex=h.fx.find(x=>x.k==='exhausted');
        if(ex)ex.u=Math.max(ex.u||0, nowT+1440);
        else h.fx.push({k:'exhausted',u:nowT+1440});
      }
    }
    st.pot=st.pot||{};
    let returnedTotal=0;
    const pin=RUN.pin||{};
    const remByK={};
    for(const u of RUN.heroes){
      for(const [k,cnt] of Object.entries(u.bag||{})){
        if(cnt>0)remByK[k]=(remByK[k]||0)+Math.max(0,cnt|0);
      }
    }
    for(const [k,rem] of Object.entries(remByK)){
      const cap=Math.min(rem,Math.max(0,pin[k]|0));
      if(cap>0){st.pot[k]=(st.pot[k]|0)+cap;returnedTotal+=cap}
    }
    RUN.returnedTotal=returnedTotal;
  }
  try{if(typeof save==='function')save()}catch(e){}
  try{if(typeof G.render==='function')G.render()}catch(e){}



  const rw=RUN.rw||{gold:0,gems:0,pot:{},mats:{},list:[]};
  const rwMats=Object.entries(rw.mats||{}).filter(([,v])=>v>0).map(([k,v])=>`🔷 ${esc(crysName(k))} ×${v}`);
  const rwItems=rwMats.concat(Object.entries(rw.pot||{}).filter(([,v])=>v>0).map(([k,v])=>`${(MW._IMG?MW._IMG(k,13):'')} ${esc(MW._ITEMS&&MW._ITEMS[k]?MW._ITEMS[k][0]:k)} ×${v}`));
  const titles={
    victory:'🏆 พิชิตครบ 200 เวฟ!',
    timeout:`⏱ หมดเวลาที่เวฟ ${RUN.wave}`,
    wipe:`💀 ทีมล้มทั้งหมดที่เวฟ ${RUN.wave}`,
    retreat:`🏃 ถอยทัพที่เวฟ ${RUN.wave}`
  };
  const head=typeof shead==='function'?shead('สรุปผล Monster Wave'):`<h3>สรุปผล Monster Wave</h3>`;
  const html=head+`<div style="padding:6px 2px;font-size:13px;line-height:1.55">
    <div style="font-size:16px;font-weight:800;color:#ffe0a8;margin-bottom:8px">${esc(titles[reason]||'จบรอบ Monster Wave')}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:10px">
      <div style="background:#1c1428;border:1px solid #3c2c52;border-radius:9px;padding:8px"><div style="font-size:11px;color:#b8a6d0">ผ่านทั้งหมด</div><b style="font-size:16px;color:#8ef0b2">${RUN.wavesCleared} / 200 เวฟ</b></div>
      <div style="background:#1c1428;border:1px solid #3c2c52;border-radius:9px;padding:8px"><div style="font-size:11px;color:#b8a6d0">กำจัดมอนสเตอร์</div><b style="font-size:16px;color:#ffd88a">${RUN.totalKills.toLocaleString('en-US')} ตัว</b></div>
      <div style="background:#1c1428;border:1px solid #3c2c52;border-radius:9px;padding:8px"><div style="font-size:11px;color:#b8a6d0">สถิติสูงสุด</div><b style="font-size:15px">เวฟ ${mw.best}/200</b></div>
      <div style="background:#1c1428;border:1px solid #3c2c52;border-radius:9px;padding:8px"><div style="font-size:11px;color:#b8a6d0">คืนของซัพพอร์ต</div><b style="font-size:15px">${RUN.returnedTotal||0} ชิ้น</b></div>
    </div>
    <div style="background:linear-gradient(135deg,#221632,#150f20);border:1px solid #5c4678;border-radius:10px;padding:9px 10px;margin-bottom:9px">
      <div style="font-size:11.5px;font-weight:700;color:#ffe48a;margin-bottom:4px">🎁 รางวัลหลักไมล์ที่ได้รับ (${rw.list.length} ช่วง)</div>
      ${rw.list.length
        ? `<div style="display:flex;flex-wrap:wrap;gap:10px;font-size:13px;font-weight:700"><span style="color:#ffd866">🪙 +${rw.gold.toLocaleString('en-US')}</span><span style="color:#9ad8ff">💎 +${rw.gems.toLocaleString('en-US')}</span></div>${rwItems.length?`<div style="margin-top:5px;font-size:11.5px;color:#dfd2f5;display:flex;flex-wrap:wrap;gap:8px">${rwItems.map(x=>`<span>${x}</span>`).join('')}</div>`:''}`
        : `<div style="font-size:11.5px;color:#b8a6d0">ยังไม่ถึงหลักไมล์เวฟ 5 (รางวัลแจกทุก 5 เวฟ · มอนสเตอร์ไม่ดรอปของ)</div>`}
    </div>
    ${fellNames.length?`<div style="background:#2b121a;border:1px solid #7a2a38;border-radius:9px;padding:8px;margin-bottom:8px;font-size:12px;color:#ffb4be">⛪ ฮีโร่ที่ล้มติดสถานะ <b>อ่อนล้า</b> (ไม่ตายถาวร): ${esc(fellNames.join(', '))} — พาไปรักษาที่โบสถ์ด้วยยา</div>`:`<div style="background:#13261b;border:1px solid #2e7d52;border-radius:9px;padding:8px;margin-bottom:8px;font-size:12px;color:#9ef5be">✓ ไม่มีฮีโร่บาดเจ็บหรือล้ม</div>`}
    <button type="button" class="btn" style="width:100%" onclick="MWAVE.open()">กลับหน้า Monster Wave</button>
  </div>`;
  if(typeof openSheet==='function')openSheet(html);
  RUN=null;
}

// ---------- Launch Combat Engine ----------
function startCombat(cfg){
  if(RUN&&!RUN.ended)return;
  const q=MW.quota();
  if(q.left<=0){try{if(typeof toast==='function')toast('ครบโควต้า 2 ครั้ง/สัปดาห์แล้ว')}catch(e){}return}

  const st=getS();
  const hs=getAct();
  const chosen=cfg.ids.map(id=>hs.find(h=>h.id===id)).filter(Boolean);
  if(!chosen.length)return;
  if(chosen.length!==cfg.ids.length||cfg.ids.some(id=>!MW._ready(id))){try{toast('ฮีโร่ไม่พร้อมลง Monster Wave · กรุณาเลือกใหม่');MW.open()}catch(e){}return}


  const mw=MW.ensureState();
  mw.used=(mw.used|0)+1;
  mw.totalRuns=(mw.totalRuns|0)+1;
  const pin={};
  if(st){
    st.pot=st.pot||{};
    const pool=Object.assign({},st.pot);
    for(const id of cfg.ids){
      const b=cfg.bag[id];if(!b)continue;
      for(const k of Object.keys(b)){
        const want=Math.max(0,b[k]|0),avail=Math.max(0,pool[k]|0),take=Math.min(want,avail);
        if(take>0){b[k]=take;pool[k]-=take;pin[k]=(pin[k]||0)+take}
        else delete b[k];
      }
    }
    for(const k in pin)st.pot[k]=Math.max(0,(st.pot[k]|0)-pin[k]);
  }
  try{if(typeof save==='function')save()}catch(e){}
  try{if(typeof closeSheet==='function')closeSheet()}catch(e){}

  ensureCombatCss();
  loadMapImg();
  loadPropAtlas();
  loadLobbyAnimProps();
  G.__MW_ACTIVE=1;

  const avgP=chosen.reduce((a,h)=>a+getCpw(h),0)/chosen.length;
  const gates=DEFAULT_GATES.map(g=>Object.assign({},g,{open:0,hold:0,state:'closed',pulse:0,spawnCount:0}));

  RUN={
    ended:false, t:0, wave:1, wavesCleared:0, ph:'wave',
    waveTimer:WAVE_TIME, breakTimer:0,
    spawned:0, killed:0, totalKills:0, totalSkills:0, spawnCd:0.3,
    wx:pickWx(null), avgP, rally:false, cm:'all', fi:0, zm:1, spd:1,
    gates, activeGates:[0,2,4], gateWaveT:0,
    heroes:[], mobs:[], fx:[], mid:0, logs:[],
    pin, rw:{gold:0,gems:0,pot:{},mats:{},list:[]},
    bossSpawned:false, activeBoss:null, capT:0,
    cam:{x:REST_ZONE.x, y:REST_ZONE.y, z:0.55},
    cv:null, ctx:null, elCap:null, elBoss:null, elBreak:null, raf:0, _hc:null
  };
  RUN.heroes=chosen.map((h,i)=>buildHeroUnit(h,i,h.id===cfg.lead,cfg.bag[h.id]));

  // Combat Stage DOM (independent zoom and simulation speed controls)
  const old=document.getElementById('mw-stage');if(old)old.remove();
  const el=document.createElement('div');
  el.id='mw-stage';
  el.innerHTML=`
    <div class="tb">
      <div class="tt">
        <b id="mw-tt-b">เวฟ 1/200 · Monster Wave</b>
        <small id="mw-tt-s" onclick="MWAVE._wxInfo()">⏱ 05:00 · 👾 0/200 · ☀️ แจ่มใส</small>
      </div>
      <button type="button" class="pb" id="mw-b-spd" onclick="MWAVE._spd()" title="สลับความเร็ว 1× / 2× / 3× / 4× / 5× / 6×">⏩ 1×</button>
      <button type="button" class="pb" id="mw-b-ral" onclick="MWAVE._rally()">รวมพล</button>
      <button type="button" class="pb on" id="mw-b-all" onclick="MWAVE._camAll()">ภาพรวม</button>
      <button type="button" class="pb r" onclick="MWAVE._retreat()">ถอยทัพ</button>
    </div>
    <div id="mw-bossbar"><div class="bn"></div><div class="bt"><i></i></div></div>
    <div id="mw-break">
      <div><div class="btl">🏕 พักฟื้นจุดกลางแมพ · เหลือ <span id="mw-b-tm">02:00</span></div><div class="bsub"></div></div>
      <button type="button" class="pb on" onclick="MWAVE._skipBreak()">พร้อมแล้ว · เริ่มเวฟถัดไป ›</button>
    </div>
    <div id="mw-wrap">
      <canvas id="mw-cv"></canvas>
      <div id="mw-zm">
        <button type="button" class="pb on" id="mw-z-1" onclick="MWAVE._zm(1)">1×</button>
        <button type="button" class="pb" id="mw-z-2" onclick="MWAVE._zm(2)">2×</button>
        <button type="button" class="pb" id="mw-z-4" onclick="MWAVE._zm(4)">4×</button>
      </div>
      <div id="mw-cap"></div>
      <div id="mw-cd"></div>
    </div>
    <div id="mw-bar"></div>
    <div id="mw-log"></div>
  `;
  document.body.appendChild(el);
  RUN.cv=document.getElementById('mw-cv');
  RUN.ctx=RUN.cv.getContext('2d');
  RUN.elCap=document.getElementById('mw-cap');
  RUN.elCd=document.getElementById('mw-cd');
  RUN.elBoss=document.getElementById('mw-bossbar');
  RUN.elBreak=document.getElementById('mw-break');
  buildHeroBar();

  let drag=null;
  RUN.cv.addEventListener('pointerdown',e=>{
    RUN.cm='all';
    const ba=document.getElementById('mw-b-all');if(ba)ba.classList.add('on');
    drag={x:e.clientX,y:e.clientY,cx:RUN.cam.x,cy:RUN.cam.y};
    RUN.cv.setPointerCapture(e.pointerId);
  });
  RUN.cv.addEventListener('pointermove',e=>{
    if(!drag||!RUN)return;
    RUN.cam.x=cl(drag.cx-(e.clientX-drag.x)/RUN.cam.z, 200, WORLD_W-200);
    RUN.cam.y=cl(drag.cy-(e.clientY-drag.y)/RUN.cam.z, 200, WORLD_H-200);
  });
  RUN.cv.addEventListener('pointerup',()=>{drag=null});
  RUN.cv.addEventListener('pointercancel',()=>{drag=null});

  startCountdown(1, 5, false);
  syncHud();

  let last=performance.now(), hudAcc=0;
  function loop(now){
    if(!RUN||RUN.ended)return;
    const dt=Math.min(0.05, Math.max(0.001, (now-last)/1000));
    last=now;
    const steps=Number.isInteger(RUN.spd)?cl(RUN.spd,1,6):1;
    for(let s=0;s<steps;s++){
      stepSim(dt);
      if(!RUN||RUN.ended)return;
    }
    render(now);
    // Cap HUD work at the existing 2× update cadence; only simulation accelerates further.
    hudAcc+=dt*Math.min(steps,2);
    if(hudAcc>=0.2){hudAcc=0;syncHud()}
    RUN.raf=requestAnimationFrame(loop);
  }
  RUN.raf=requestAnimationFrame(loop);
}

// ---------- Combat Controls & Wiring (Exact Tower Zoom 1x/2x/4x) ----------
const ZOOM_MAP={1:0.55, 2:0.95, 4:1.45};
MW._startCombat=startCombat;
MW._bgmScene=mwBgmScene;
MW.calcMilestone=calcMilestone;
MW._zm=lvl=>{
  if(!RUN)return;
  const k=ZOOM_MAP[lvl]?lvl:1;
  RUN.zm=k;
  RUN.cam.z=ZOOM_MAP[k];
  [1,2,4].forEach(n=>{
    const b=document.getElementById('mw-z-'+n);
    if(b)b.classList.toggle('on',k===n);
  });
};
MW._camAll=()=>{
  if(!RUN)return;
  RUN.cm='all';
  RUN.cam.x=REST_ZONE.x;RUN.cam.y=REST_ZONE.y;
  MW._zm(1);
  const ba=document.getElementById('mw-b-all');if(ba)ba.classList.add('on');
  syncHud();
};
MW._spd=()=>{
  if(!RUN||RUN.ended)return;
  RUN.spd=Number.isInteger(RUN.spd)&&RUN.spd>=1&&RUN.spd<6?RUN.spd+1:1;
  const b=document.getElementById('mw-b-spd');
  if(b){
    b.classList.toggle('on',RUN.spd>1);
    b.textContent=`⏩ ${RUN.spd}×`;
  }
};
MW._rally=()=>{
  if(!RUN)return;
  RUN.rally=!RUN.rally;
  const b=document.getElementById('mw-b-ral');
  if(b)b.classList.toggle('on',RUN.rally);
  if(RUN.rally){RUN.cm='all';RUN.cam.x=REST_ZONE.x;RUN.cam.y=REST_ZONE.y}
};
MW._focusCam=idx=>{
  if(!RUN||!RUN.heroes[idx])return;
  RUN.cm='f';RUN.fi=idx;
  const ba=document.getElementById('mw-b-all');if(ba)ba.classList.remove('on');
  RUN.cam.x=RUN.heroes[idx].x;
  RUN.cam.y=RUN.heroes[idx].y;
  if(RUN.zm===1)MW._zm(2);
  syncHud();
};
MW._wxInfo=()=>{
  if(!RUN)return;
  const w=WX[RUN.wx];
  try{if(typeof toast==='function')toast(`${w[1]} ${w[2]}: ${w[3]}`)}catch(e){}
};
MW._skipBreak=skipBreak;
MW._retreat=async()=>{
  if(!RUN||RUN.ended)return;
  const run=RUN;if(!(G.SSRET?await G.SSRET.ask('mwave',null):true)||RUN!==run||RUN.ended)return;
  finishRun('retreat');
};
MW._R=()=>{
  if(!RUN||RUN.ended)return null;
  if(!RUN._tbxR)RUN._tbxR={t:0,hs:[]};
  RUN._tbxR.t=RUN.t;
  RUN._tbxR.hs.length=RUN.heroes.length;
  for(let i=0;i<RUN.heroes.length;i++){
    const u=RUN.heroes[i];
    let e=RUN._tbxR.hs[i];
    if(!e)e=RUN._tbxR.hs[i]={x:0,y:0,dead:0,hide:0};
    e.x=u.x;e.y=u.y;e.dead=u.down?1:0;e.hide=0;
  }
  return RUN._tbxR;
};

MW._dbg={
  state:()=>RUN,
  floorRoster:getFloorRoster,
  calcMilestone,
  propInfo:()=>({atlasOk:PROP_ATLAS_OK, count:(PROPS_DATA&&PROPS_DATA.items)?PROPS_DATA.items.length:0}),
  step:(sec)=>{if(!RUN||RUN.ended)return;const n=Math.ceil(sec/0.04);for(let i=0;i<n&&RUN&&!RUN.ended;i++)stepSim(0.04);render(performance.now());syncHud()},
  focusGate:(i)=>{if(!RUN||!RUN.gates[i])return;RUN.cm='all';RUN.cam.x=RUN.gates[i].x;RUN.cam.y=RUN.gates[i].y;RUN.cam.z=1.15;render(performance.now())},
  triggerBreak:(w)=>{if(!RUN)return;const ww=w||5;RUN.wave=ww;RUN.wavesCleared=ww;RUN.killed=WAVE_MOBS;RUN.mobs=[];const ms=grantMilestone(ww);startBreak(ms);render(performance.now());syncHud()},
  forceBossWave:()=>{if(!RUN)return;RUN.mobs=[];startWave(10);RUN.spawned=119;RUN.spawnCd=0;stepSim(0.05);render(performance.now());syncHud()},
  setWx:(w)=>{if(!RUN||!WX[w])return;RUN.wx=w;mwSyncWxAudio(w);render(performance.now());syncHud()},
  forceHeroFall:()=>{if(!RUN||!RUN.heroes.length)return;const u=RUN.heroes[RUN.heroes.length-1];u.hp=0;u.down=true;u.fell=true;syncHud()}
};
})(window);