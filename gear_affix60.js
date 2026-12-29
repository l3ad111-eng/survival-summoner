/* Survival Summoner: affix v1 registry and deterministic calculation helpers.
 * New item only. A stored null is a finalized no-affix roll. Never reroll old inventory.
 * No DOM, storage, timers, network; shared by browser and authoritative server. */
(function(root,factory){const A=factory();if(typeof module==='object'&&module.exports)module.exports=A;if(root)root.AX60=A})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const grades=['F','E','D','C','B','A','S','SS','SSS','SSS+','EX'],slotKeys=['w','a','hd','pt','bt','n','r','e','b','bl'];
const D={}; const def=(k,n,lo,hi,cap,kind='percent',arr=null)=>{D[k]=Object.freeze({k,n,lo,hi,cap,kind,arr:arr&&Object.freeze(arr)})};
def('poi','ต้านพิษ',8,50,75,'percent',[8,10,12,15,18,22,26,30,35,40,50]);
def('fire','ต้านเผาไหม้',8,50,75,'percent',[8,10,12,15,18,22,26,30,35,40,50]);
def('cold','ต้านแช่แข็ง',8,50,75,'percent',[8,10,12,15,18,22,26,30,35,40,50]);
def('stun','ต้านสตั้น',5,35,60,'percent',[5,6,8,10,12,15,18,21,25,30,35]);
def('bld','ต้านเลือดไหล',8,50,75,'percent',[8,10,12,15,18,22,26,30,35,40,50]);
def('fear','ต้านความกลัว',10,60,90,'percent',[10,13,16,20,25,30,35,40,45,50,60]);
def('dodge','หลบหลีก',1,10,40,'percent',[1,1.5,2,2.5,3,4,5,6,7,8,10]);
def('regen','ฟื้น HP ทุก 10 วิ',.3,3,6,'per10',[.3,.4,.5,.6,.8,1,1.2,1.5,1.8,2.2,3]);
def('boss','ลดดาเมจจากบอส',3,22,40,'percent',[3,4,5,6,8,10,12,14,16,18,22]);
def('crit','โอกาสคริ',1,10,50,'percent',[1,1.5,2,2.5,3,4,5,6,7,8,10]);
def('cdmg','คริดาเมจ',5,45,200,'percent',[5,7,9,12,15,18,22,26,30,36,45]);
def('bdmg','ดาเมจใส่บอส',3,25,80,'percent',[3,4,5,6,8,10,12,14,17,20,25]);
def('cdr','ลดคูลดาวน์สกิล',2,10,40,'percent',[2,2.5,3,3.5,4,5,6,7,8,9,10]);
def('aspd','ความเร็วโจมตี',2,12,50,'percent',[2,2.5,3,4,5,6,7,8,9,10,12]);
def('hrec','ฟื้นฟูที่ได้รับ',4,30,100,'percent',[4,5,6,8,10,12,15,18,21,25,30]);
def('parry','ปัดป้อง',2,20,50,'percent',[2,3,4,5,6,8,10,12,14,16,20]);
def('mpreg','ฟื้น MP ทุก 10 วิ',.5,4,12,'per10');
def('maxhp','Max HP',2,15,40);def('maxmp','Max MP',3,20,60);def('maxsta','Max STA',3,15,45);def('stareg','ฟื้น STA ทุก 10 วิ',.5,3,10,'per10');
def('mpcost','ลดใช้ MP',1,10,30);def('stacost','ลดใช้ STA',1,10,30);def('skilldmg','ดาเมจสกิล',2,15,35);def('healout','ประสิทธิภาพฮีลที่มอบให้',3,20,50);
def('dr','ลดดาเมจที่ได้รับ',1,8,25);def('accuracy','ความแม่นยำ',1,8,25);def('movespd','ความเร็วเคลื่อนที่',1,10,25);
def('normaldmg','ดาเมจโจมตีปกติ',2,15,35);def('dotdmg','ดาเมจต่อเนื่อง',2,15,35);def('lifesteal','ดูดเลือด',.5,5,15);def('execdmg','ดาเมจเมื่อเป้าหมาย HP ต่ำ',2,18,40);
def('lowhpdmg','ดาเมจเมื่อ HP ตัวเองต่ำ',2,18,40);def('statuschance','โอกาสสร้างสถานะ',1,8,20);
def('drphy','ลดดาเมจกายภาพ',1,10,30);def('drmag','ลดดาเมจเวท',1,10,30);def('reflect','สะท้อนดาเมจ',.5,5,12);def('startshield','โล่เริ่มต่อสู้',2,12,25);
def('anticrit','ต้านคริติคอล',1,10,25);def('shieldpower','ประสิทธิภาพโล่',2,15,40);
for(const [k,n] of [['fire','ไฟ'],['water','น้ำ'],['wind','ลม'],['earth','ดิน'],['light','แสง'],['dark','มืด']])def('er_'+k,'ต้านดาเมจธาตุ'+n,2,15,40);
def('statusdur','ลดระยะเวลาติดสถานะ',2,12,35);def('rslow','ต้านสโลว์',5,30,65);def('rknock','ต้านกระเด็น',5,30,65);def('rmanaburn','ต้านเผามานา',5,35,65);
def('rcurse','ต้านคำสาป',5,35,65);def('rbreak','ต้านทำลายเกราะ',5,35,65);
def('aggro','สร้างความสนใจศัตรู',3,20,60);def('lowaggro','ลดความสนใจศัตรู',3,15,45);def('buffdur','เพิ่มระยะเวลาบัฟที่มอบให้',2,12,35);def('debuffdur','เพิ่มระยะเวลาดีบัฟที่สร้าง',2,10,30);
def('shielddmg','ดาเมจต่อโล่พลัง',3,20,40);def('aoedr','ลดดาเมจวงกว้างที่ได้รับ',2,12,35);def('dotdr','ลดดาเมจต่อเนื่องที่ได้รับ',2,12,35);def('antiheal','ลดการฟื้นฟูของศัตรู',2,15,35);
const weaponOld={crit:[2,3,4,5,6,8,10,12,14,16,20],cdmg:[10,13,16,20,25,30,36,44,52,62,75],bdmg:[5,7,9,11,14,17,21,25,30,36,45],cdr:[3,4,5,6,7,8,10,12,14,16,20],aspd:[3,4,5,6,8,10,12,14,16,18,22],hrec:[5,7,9,12,15,18,22,26,30,36,45]};
const ELEMENTS=['er_fire','er_water','er_wind','er_earth','er_light','er_dark'];
const RES=['poi','fire','cold','stun','bld','fear'];
const pools={
w:['crit','cdmg','bdmg','cdr','aspd','skilldmg','accuracy','normaldmg','dotdmg','lifesteal','execdmg','lowhpdmg','statuschance','debuffdur','shielddmg','antiheal'],
a:['maxhp','dr','drphy','drmag','boss','regen','dodge','reflect','startshield','anticrit','shieldpower','aoedr','dotdr','rbreak','aggro',...RES,...ELEMENTS],
hd:['maxmp','mpreg','cdr','stun','fear','statusdur','rmanaburn','rcurse','lowaggro','buffdur','anticrit','er_light','er_dark'],
pt:['maxhp','maxsta','stareg','stacost','dodge','dr','drphy','rknock','rslow','rbreak','aoedr','dotdr','aggro'],
bt:['movespd','dodge','maxsta','stacost','stareg','cold','stun','rslow','rknock','lowaggro','aoedr','er_earth','er_wind'],
n:['maxhp','maxmp','regen','mpreg','hrec','fear','healout','startshield','shieldpower','buffdur','rcurse','rmanaburn',...ELEMENTS],
r:['crit','cdmg','bdmg','skilldmg','accuracy','cdr','normaldmg','dotdmg','lifesteal','execdmg','lowhpdmg','statuschance','shielddmg','antiheal','debuffdur'],
e:['maxmp','mpreg','mpcost','healout','hrec','cdr','statusdur','rmanaburn','rcurse','rbreak','buffdur','debuffdur',...RES,...ELEMENTS],
b:['parry','dodge','aspd','accuracy','healout','reflect','shieldpower','aggro','lowaggro','rknock','statuschance','antiheal','shielddmg'],
bl:['maxhp','maxmp','maxsta','regen','mpreg','stareg','mpcost','stacost','hrec','dr','boss','statusdur','dotdr','rmanaburn','rcurse','rslow']
};
for(const k of Object.keys(pools))Object.freeze(pools[k]);
const MAGIC=new Set(['staff','tome','scepter']),MELEE=new Set(['sword','spear','axe','dagger','hammer','fist','scythe','shield','whip']);
const clamp=(n,a,b)=>Math.min(b,Math.max(a,Number.isFinite(+n)?+n:a));const r1=n=>Math.round(n*10)/10;
function slot(it){if(!it)return null;if(it.k==='w')return 'w';if(it.k==='a')return ({hat:'hd',pants:'pt',boots:'bt'})[it.at]||'a';if(it.k==='c')return ({neck:'n',ring:'r',ear:'e',brace:'b',belt:'bl'})[it.ct]||null;return null}
function eligible(it){const s=slot(it);if(!s)return[];let L=pools[s].slice();if(s==='w'){if(MAGIC.has(it.wt))L.push('mpcost','healout','buffdur','lowaggro');else L.push('stacost');if(MELEE.has(it.wt))L.push('parry');if(it.wt==='shield')L.push('aggro','startshield','shieldpower','dr');}return [...new Set(L)]}
function value(it,k){const q=D[k];if(!q)return 0;const g=clamp(it.g|0,0,10),arr=slot(it)==='w'&&weaponOld[k]||q.arr;return arr?arr[g]:r1(q.lo+(q.hi-q.lo)*Math.pow(g/10,1.22))}
function normalize(it){if(!it||!Object.hasOwn(it,'ax60'))return undefined;if(it.ax60===null)return null;const a=it.ax60;if(!a||!D[a.k]||!eligible(it).includes(a.k))return null;return {k:a.k,v:value(it,a.k)}}
function rollNew(it,rng=Math.random){if(!it||!slot(it)||Object.hasOwn(it,'ax60'))return it;const L=eligible(it);if(!L.length)throw Error('no eligible affix');const a=rng();const k=a<.5?null:L[Math.min(L.length-1,Math.floor(clamp(rng(),0,1)*L.length))];it.ax60=k?{k,v:value(it,k)}:null;
 // Called ONLY by explicitly new item factories, never by save normalization.
 // Null legacy rolls so background legacy scanners cannot give it a second affix.
 const oldNames=[it.cr?.k,it.rp?.k,it.ad?.k].map(k=>D[k]?.n).filter(Boolean);
 if(it.rp?.k==='regen')oldNames.push('ฟื้นเลือดทุก 10 วิ');if(it.rp?.k==='fire')oldNames.push('ต้านไฟ');if(it.rp?.k==='cold')oldNames.push('ต้านความเย็น/แช่แข็ง');if(it.rp?.k==='stun')oldNames.push('ต้านอัมพาต/สตั้น');if(it.rp?.k==='boss')oldNames.push('ลดดาเมจจากบอส/ศัตรูยักษ์');if(it.rp?.k==='parry')oldNames.push('ปัดป้อง (ตีใกล้ + สวนกลับ)');
 it.cr=null;it.rp=null;it.ad=null;if(typeof it.n==='string')it.n=it.n.replace(/ 〔([^〕]*)〕/g,(m,label)=>oldNames.some(n=>label.startsWith(n+' '))?'':m);return it}
function text(it){const a=normalize(it);return a===undefined?'':a?D[a.k].n+' +'+a.v+'%'+(D[a.k].kind==='per10'?' ของค่าสูงสุด':''):'ไม่มีคุณสมบัติพิเศษ'}
function aggregate(h,lookup){const o={},seen=new Set();for(const sk of slotKeys){const id=h?.eqp?.[sk];if(id===null||id===undefined||seen.has(id))continue;seen.add(id);const it=lookup(id);if(!it||slot(it)!==sk)continue;const a=normalize(it);if(a)o[a.k]=Math.min(D[a.k].cap,(o[a.k]||0)+a.v)}return o}
function fraction(stats,k){return clamp(stats?.[k],0,D[k]?.cap||0)/100}
function outgoing(st,info={}){let m=1+fraction(st,info.skill?'skilldmg':'normaldmg');if(info.dot)m+=fraction(st,'dotdmg');if(info.targetLow)m+=fraction(st,'execdmg');if(info.selfLow)m+=fraction(st,'lowhpdmg');return Math.min(2,m)}
function incoming(st,info={}){let m=1-fraction(st,'dr');if(info.magic===true)m*=1-fraction(st,'drmag');else if(info.magic===false)m*=1-fraction(st,'drphy');if(info.aoe)m*=1-fraction(st,'aoedr');if(info.dot)m*=1-fraction(st,'dotdr');if(ELEMENTS.includes('er_'+info.element))m*=1-fraction(st,'er_'+info.element);return Math.max(.45,m)}
function max(base,st,k){return Math.max(1,Math.round(base*(1+fraction(st,k))))}
function cost(base,st,k){return Math.max(0,base*(1-fraction(st,k)))}
function duration(base,st,k,reduce=false){return Math.max(0,base*(1+(reduce?-1:1)*fraction(st,k)))}
function chance(base,st,k,increase=false){return clamp(base*(1+(increase?1:-1)*fraction(st,k)),0,1)}
function regen(maximum,st,k,dt){return Math.max(0,maximum*fraction(st,k)*dt/10)}
// Independent style identity, not a gear affix. No RNG or hidden mutation.
const STYLE_ROLE=Object.freeze({rush:Object.freeze([0,-5,-5,-5]),guard:Object.freeze([-8,20,22,12]),assassin:Object.freeze([0,-8,-5,-5]),ranged:Object.freeze([0,0,5,5]),magic:Object.freeze([0,-8,-8,16]),support:Object.freeze([-6,5,8,12])});
function styleKey(cs){return typeof cs==='string'&&Object.prototype.hasOwnProperty.call(STYLE_ROLE,cs)?cs:null}
function styleAttack(cs,kind,nightFog=false){
 cs=styleKey(cs);if(kind!=='normal'&&kind!=='skill')return 1;
 return cs==='rush'&&kind==='normal'?1.10:cs==='magic'&&kind==='skill'?1.12:cs==='assassin'?(nightFog===true?1.15:1.05):1;
}
function styleSkillKind(s){const t=s?.t,ct=String(s?.ct||'');return ['heal','guard','buff','sbuff','dot'].includes(t)||ct.startsWith('h_')||['mheal','hot','cleanse','haste','bless','hex','taunt','cover','tguard','berserk','aim','mark','trap'].includes(ct)?'none':'skill'}
function styleHeal(cs){return styleKey(cs)==='support'?1.10:1}
function styleIncoming(cs,kind){return styleKey(cs)==='ranged'&&kind==='direct'?.95:1}
const STYLE=Object.freeze({role:cs=>STYLE_ROLE[styleKey(cs)]||null,key:styleKey,attack:styleAttack,heal:styleHeal,skillKind:styleSkillKind,incoming:styleIncoming});
// Pure, shared skill mathematics. Caller chooses real-time seconds or turn units.
// Keep grade mean damage; identity comes from the original attack coefficient normalized
// against the attack catalog of the SAME grade. No changes to grade rolls/hero stats.
const SK_GRADE=Object.freeze([110,130,153,180,211,247,288,335,390,452,525]);
function skillGradeMeans(catalog){
 const sum=Array(11).fill(0),cnt=Array(11).fill(0);
 for(const c of Object.values(catalog||{}))if(c?.role==='atk'&&Number.isFinite(c.k)&&c.k>0&&Number.isInteger(c.g)&&c.g>=0&&c.g<=10){sum[c.g]+=c.k;cnt[c.g]++}
 return Object.freeze(sum.map((x,i)=>cnt[i]?x/cnt[i]:1));
}
function skillFactor(c,means){return c?.role==='atk'&&Number.isFinite(c.k)&&c.k>0?c.k/(means?.[c.g]||1):1}
function skillRawD(c,lv,aw,means){
 const g=clamp(c?.g|0,0,10),l=clamp(lv|0||1,1,10);
 return SK_GRADE[g]*skillFactor(c,means)*(1+(aw?.25:0)+.03*(l-1));
}
const CLASS_CD=Object.freeze({mheal:9,hot:9,cleanse:7,haste:11,bless:11,hex:8,ebolt:5,enova:8,taunt:8,cover:9,tguard:9,bash:6,cleave:7,berserk:14,aim:13,mark:9,trap:12,h_sh:7,h_mh:9,h_hot:11,h_rg:11,h_bar:14,h_mbar:15,h_prt:11,h_atk:11,h_def:11,h_bls:12,h_hst:12,h_mana:10,h_cl:7,h_wd:16,h_wdall:18,h_rv:20});
const CLASS_DURATION=Object.freeze({hot:6,haste:8,bless:8,taunt:4,cover:4,tguard:4,berserk:10,aim:10,h_hot:8,h_rg:8,h_bar:10,h_mbar:10,h_prt:8,h_atk:6,h_def:8,h_bls:8,h_hst:8,h_wd:12,h_wdall:6});
function skillCdFloor(c,buffDur=0){
 if(!c)return 0;
 const g=clamp(c.g|0,0,10),n=clamp(c.h|0||1,1,18),ef=c.ef||{},B=clamp(Number(buffDur)||0,0,1);let floor=2.5,active=0;
 if(c.ct){floor=CLASS_CD[c.ct]||5;active=CLASS_DURATION[c.ct]||0}
 else if(c.role==='self'||c.t==='sbuff'){active=2*(3+(g>=5?1:0)+(g>=9?1:0));floor=active+2.5}
 else if(c.t==='heal'){floor=7;}
 else if(c.t==='buff'){active=6;floor=8.5}
 else if(c.t==='guard'){active=5;floor=7.5}
 else if(c.t==='multi'||c.t==='burst')floor=3.5+Math.max(0,n-2)*.18;
 else if(c.t==='aoe')floor=5.5;
 else if(c.t==='dot')floor=6;
 else if(c.t==='line')floor=5;
 else if(c.t==='pierce')floor=4.5;
 else if(c.t==='exec')floor=6.5;
 if(ef.s)floor=Math.max(floor,ef.s>=.25?6.5:4.5);
 if(ef.r)floor=Math.max(floor,ef.r>=20?6:4.5);
 if(ef.w)floor=Math.max(floor,ef.w>=25?6:4.5);
 if(ef.p)floor=Math.max(floor,6);
 if(ef.l)floor=Math.max(floor,ef.l>=.10?5.5:4.5);
 // Even if high-level cooldown reduction and duration bonuses are combined, the
 // SAME buff/ward has a downtime window. Party coordination may bridge it.
 if(active)floor=Math.max(floor,active*(1+B)+2.5);
 return floor;
}
function skillCd(c,lv=1,cdr=0,buffDur=0){
 const old=Math.max(3,(Number(c?.cd)||3)*2.5),l=clamp(lv|0||1,1,10),reduce=clamp(Number(cdr)||0,0,.45),f=skillCdFloor(c,buffDur);
 return Math.max(f,old*(l>=10?.8:l>=5?.9:1)*(1-reduce));
}
function skillLock(c){const n=clamp(c?.h|0||1,1,18);return 1.5+(c?.t==='aoe'||c?.ct==='enova'?.2:0)+Math.min(.5,(n-1)*.035)}
function skillCast(c){if(!c||!['staff','tome','scepter'].includes(c.wt))return 0;
 const g=clamp(c.g|0,0,10),t=c.t,ct=c.ct||'';
 if(ct==='ebolt')return .8;if(ct==='enova')return 1.6;
 const support={mheal:1,h_mh:1,h_rg:1,h_mbar:1.2,h_prt:.8,h_bls:1,h_hst:.8,bless:1,haste:.8,h_wd:.8,h_wdall:1.4,h_rv:1.6};if(support[ct])return support[ct];
 if(ct||!['single','pierce','aoe','multi','burst','dot','exec','line'].includes(t))return 0;
 if(t==='aoe')return .8+.08*g;if(t==='dot')return .65+.05*g;
 if(t==='burst'||t==='multi')return g>=3?.55+.05*g:0;
 return g>=7?.7+.06*g:0;
}
// Canonical catalog effects, once per target per executed cast. All probabilities
// remain [0,1], and armor/slow retain their real percentages, not a generic debuff.
function skillEffect(c,rng,mods={}){
 const e=c?.ef||{},q=Math.max(0,1+Math.max(0,Number(mods.chance)||0)),res=k=>clamp(Number(mods[k])||0,0,1),roll=p=>p>0&&rng()<clamp(p,0,1);
 return {stun:roll((e.s||0)*q*(1-res('stun')))?1.25:0,armor:roll(e.r?(1-res('rbreak')):0)?clamp(e.r/100,0,.6):0,slow:roll(e.w?(1-res('cold'))*(1-res('rslow')):0)?clamp(e.w/100,0,.6):0,poison:roll((e.p||0)*q*(1-res('poison')))?4:0};
}
function skillSlow(a,now){return Math.min(a?.slw>0?.6:1,a?._ssSlowUntil>now?1-clamp(a._ssSlowV||0,0,.6):1)}
function skillArmor(a,now){return a?._ssArmorUntil>now?clamp(a._ssArmorV||0,0,.6):0}
function skillStatus(a,now,kind,value,dur){if(!a||!(value>0&&dur>0))return;const k=kind==='slow'?'_ssSlow':'_ssArmor',old=a[k+'Until']>now?a[k+'V']||0:0;if(value>=old){a[k+'V']=value;a[k+'Until']=Math.max(now+dur,old===value?a[k+'Until']||0:0)}}

const SKILL=Object.freeze({effect:skillEffect,slow:skillSlow,armor:skillArmor,status:skillStatus,cast:skillCast,grade:SK_GRADE,means:skillGradeMeans,factor:skillFactor,rawD:skillRawD,floor:skillCdFloor,cd:skillCd,lock:skillLock,turns:(seconds)=>Math.max(1,Math.ceil(seconds/2.5))});

for(const x of Object.values(D))Object.freeze(x);
if(Object.keys(D).length!==60)throw Error('AX60 registry is not 60');
return Object.freeze({grades:Object.freeze(grades),slotKeys:Object.freeze(slotKeys),D:Object.freeze(D),pools:Object.freeze(pools),slot,eligible,value,normalize,rollNew,text,aggregate,fraction,outgoing,incoming,max,cost,duration,chance,regen,STYLE,SKILL});
});
