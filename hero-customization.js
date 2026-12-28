/* Isolated editor for two owned consumables. No acquisition, sale, or reward routes.
 * All preview edits are made on detached copies until a locally durable commit.
 */
(function(G){'use strict';
const T=G.SSHeroCustomizationText,HN=G.SSHeroCustomizationHair;
if(!T||!HN||typeof POT==='undefined'||typeof usePot!=='function'||G.SSHeroCustomization)return;
const KEYS=['appearance','racechange'],TOK={appearance:'\uE7C1',racechange:'\uE7C2'};
const ASSET='assets/hero-customization/';
const language=()=>G.I18N?.get?.()==='en'?1:0;
const tx=(k,n)=>String(T[k]?.[language()]??k).replace('{n}',n??'');
const hn=k=>HN[k]?.[language()]||k;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=o=>JSON.parse(JSON.stringify(o));
const icon=k=>ASSET+k+'.svg';
for(const k of KEYS)POT[k]=[TOK[k],T[k][0],T[k+'Desc'][0]];
// Match native inventory stacks' existing icon pipeline without changing other items.
try{const prev=G.PXI?.url;if(typeof prev==='function')G.PXI.url=function(k){for(const id of KEYS)if(k===TOK[id])return icon(id);return prev.apply(this,arguments)};
 for(const k of KEYS){if(G.PX24)G.PX24[TOK[k]]=icon(k);if(typeof ICO!=='undefined')ICO[TOK[k]]='<img src="'+icon(k)+'" alt="" class="px24">';}}
catch(e){console.warn('Hero customization icons',e)}
const oldUse=usePot;usePot=function(k,id){if(KEYS.includes(k))return open(k,id);return oldUse.apply(this,arguments)};
const faceShapes=['round','oval','heart','square'],builds=['slim','normal','broad'],beards=['none','stubble','mustache','beard','goatee'],marks=['none','scar','rune','tear','stitch','paint'];
// Preserve explicitly chosen native face shape when sanitizing other players' visual snapshots.
try{const old=lookSan;lookSan=function(L){const out=old.apply(this,arguments);if(faceShapes.includes(L?.faceShape))out.faceShape=L.faceShape;return out;};}catch(e){console.warn('Hero face snapshot',e)}
const raceList=['human','beast','demon'];
const raceOf=h=>raceList.includes(h?.race)?h.race:raceList.includes(h?.look?.race)?h.look.race:'human';
const raceFx=(h,r)=>{const q=G.RACE?.RB?.[r];if(typeof q!=='function')return '';return tx(r+'Fx',Math.round(q(h.r)*1000)/10)};
const sexOf=h=>G.heroSex?.(h)||G.V2H_HAIR?.(h)?.[0]||'m';
const isColor=v=>typeof v==='string'&&/^#[a-f\d]{6}$/i.test(v);
const unique=a=>[...new Set(a)];
const validCount=n=>Number.isSafeInteger(n)&&n>0&&n<=2147483647;
function session(){try{return heroLvSession()&&!G.ACC?.bindBlocked&&!G.ACC?.resetReadFail&&!G.ACC?.blocked}catch(e){return false}}
function heroValid(h,s){return !!h&&!!s&&Array.isArray(s.h)&&s.h.includes(h)&&s.h.filter(x=>x?.id===h.id).length===1&&!h.dead&&!h._npc&&!h._trial&&!h._bot95&&!h.kid&&!h.child&&!h.isChild&&!h.look?.dgn&&!h.look?.kid&&!h.look?.child&&!h.look?.isChild&&h.look&&typeof h.look==='object'&&(h.age==null&&h.look.age==null||Number(h.age??h.look.age)>=18)}
function busy(h){try{return !!(h.lk||h.trn||h.hub||heroLvBusy(h)||G.MWAVE?._R?.()||G.__MW_ACTIVE||document.getElementById('gw-stage')||G.GBF?.on||typeof RD!=='undefined'&&RD?.open||typeof ev!=='undefined'&&ev?.hs?.includes(h))}catch(e){return true}}
function notify(k){try{toast(tx(k))}catch(e){}return false}
const sig=h=>JSON.stringify([h.look,raceOf(h),h.r,sexOf(h)]);
let C=null,root=null,timer=0,focusReturn=null,serial=0;
const count=()=>C?.s?.pot?.[C.key];
function current(){return !!C&&session()&&S===C.s&&C.s.sid===C.sid&&(G.ACC?.uid??null)===C.uid&&(G.ACC?.ses??null)===C.ses&&heroValid(C.h,S)&&sig(C.h)===C.sig}
function ready(){return current()&&!busy(C.h)&&validCount(count())}
function spec(h){try{return G.V2H?.specOf?.(h)||{}}catch(e){return {}}}
function displayed(h){const L=h.look,p=spec(h);return{
 hair:G.V2H_HAIR?.(h)?.[1]||L.hv||L.hs,
 hairColor:isColor(L.hc)?L.hc:'#2a2230',skin:isColor(L.sk)?L.sk:'#e7c09c',eye:isColor(L.ec)?L.ec:'#5fb3ff',eye2:isColor(L.ec2)?L.ec2:(isColor(L.ec)?L.ec:'#5fb3ff'),
 face:faceShapes.includes(p.hd)?p.hd:'round',body:builds.includes(p.bd)?p.bd:'normal',
 eyes:L.ey||'norm',mouth:L.mo||'none',beard:beards.includes(p.fh)?p.fh:'none',marks:marks.includes(L.mk)?L.mk:'none'
};}
function choices(key){
 const h=C.h,F=G.HAIR25,base=C.origDisplay;
 if(key==='hair')return unique([base.hair,...(F?.pool?.(h.r,C.sex)||[])]).filter(Boolean);
 if(key==='face')return faceShapes;
 if(key==='body')return builds;
 if(key==='beard')return beards;
 if(key==='marks')return marks;
 if(key==='eyes')return unique([base.eyes,...EYT]).filter(x=>typeof x==='string');
 if(key==='mouth')return unique([base.mouth,...MOU]).filter(x=>typeof x==='string');
 if(key==='hairColor')return unique([base.hairColor,...HAIRC]).filter(isColor);
 if(key==='skin')return unique([base.skin,...SKIN]).filter(isColor);
 if(key==='eye'||key==='eye2')return unique([base[key],...EYEC]).filter(isColor);
 return [];
}
function typeList(r,grade){
 if(r==='beast')return (grade>=8?['fox9','lion','wolf','fox']:grade>=6?['fox9','wolf','fox','lion','cat']:grade>=3?['wolf','fox','cat','lion','rabbit','bear']:['cat','rabbit','bear','wolf','fox']).map(v=>'b_'+v);
 if(r==='demon')return (grade>=6?['hcurve','hram','honi']:['hcurve','hram','hstraight','honi']).map(v=>'d_'+v);
 return [];
}
function buildRace(r,type,wing){
 const L=clone(C.original);if(r===C.origRace)return L;
 L.race=r;
 for(const k of ['rk','rc1','rc2','rcs'])delete L[k];
 if(typeof L.rot==='string'&&/^[bd]_/.test(L.rot))delete L.rot;
 if(r!=='human'){
  const list=typeList(r,C.h.r);L.rk=list.includes(type)?type:list[0];
  if(r==='demon'){if(wing&&C.h.r>=4)L.rk+='_w';L.rc1='#2a2230';L.rc2='#3a1a2a'}
 }
 return L;
}
function buildAppearance(){
 const L=clone(C.original),q=C.edit;
 const fields={hairColor:'hc',skin:'sk',eye:'ec',eye2:'ec2',face:'faceShape',body:'bd',eyes:'ey',mouth:'mo',beard:'fh',marks:'mk'};
 for(const [k,v] of Object.entries(q)){
  if(v===C.origDisplay[k]||!choices(k).includes(v))continue;
  if(k==='hair'){
   // Preserve actual gameplay sex. Asset-specific fantasy hair is grade gated.
   if(!G.HAIR25?.pool?.(C.h.r,C.sex).includes(v))continue;
   L.hv=v;L.sx=C.sex;L.hs=G.HAIR25.LEG[v]||L.hs;delete L.rhx;if(C.sex==='f')L.fh='none';
  }else if(fields[k]&&!(k==='beard'&&C.sex!=='m'))L[fields[k]]=v;
 }
 return L;
}
function candidate(){return C.key==='racechange'?buildRace(C.race,C.type,C.wing):buildAppearance()}
function changed(){if(!C)return false;return C.key==='racechange'?C.race!==C.origRace:JSON.stringify(candidate())!==JSON.stringify(C.original)}
function itemCount(){return validCount(count())?count():0}
function previewHero(after,gear){
 const h=C.h,o={...h,eqp:{...h.eqp},look:after?candidate():clone(C.original),race:after&&C.key==='racechange'?C.race:C.origRace};
 if(gear){
  const f=G.SSFashionRender?.exportVisual?.(h);
  if(f){o._fashionHubVisual8=true;o._fashionVisual8=f;}
 }else{o.eqp={};o.look.ac='none';o.wp=null;o.wgl=-1;o._fashionHubVisual8=false;delete o._fashionVisual8}
 return o;
}
// Detached native renders support the same eight directional sprites, including
// equipped fashion when enabled. Crop alpha bounds and line up the ground.
const angles=[['f',1],['fr',-1],['s',-1],['br',-1],['b',1],['br',1],['s',1],['fr',1]];
function stopPaint(){clearTimeout(timer);timer=0;serial++}
function paint(){
 if(!C||!root)return;stopPaint();const ticket=serial,cs=[root.querySelector('#hc-before'),root.querySelector('#hc-after')];if(!cs.every(Boolean))return;
 const heros=[previewHero(false,C.gear),previewHero(true,C.gear)],a=angles[C.angle],slots=[root.querySelector('#hc-before-state'),root.querySelector('#hc-after-state')];let tries=0;
 const pass=()=>{
  if(ticket!==serial||!C||!root?.isConnected)return;
  if(!current()){close(false);notify('stale');return}
  let good=true;
  for(let i=0;i<2;i++){
   const cv=cs[i],ct=cv.getContext('2d'),h=heros[i];let frame=null;
   try{const p=G.PXGAME?.PXM,old=p?.side;if(p)p.side=0;
    try{frame=G.V2H?.figure?.(h,{wp:C.gear?h.wp:null,view:a[0],dir:a[1],__x:104,__y:177,__k:1,__cv:cv},performance.now())}
    finally{if(p)p.side=old}
   }catch(e){}
   if(!frame?.cv||(!G.V2H?.charOf?.(h))||(C.gear&&!G.SSFashionRender?.portraitReady?.(h)&&h._fashionVisual8)){good=false;continue}
   try{
    const f=frame.cv,d=f.getContext('2d').getImageData(0,0,f.width,f.height).data;let x0=f.width,y0=f.height,x1=-1,y1=-1;
    for(let y=0;y<f.height;y++)for(let x=0;x<f.width;x++)if(d[(y*f.width+x)*4+3]>10){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)}
    if(x1<x0||y1<y0){good=false;continue}
    if(C.portrait){const cx=f.width/2;x0=Math.max(x0,Math.floor(cx-36));x1=Math.min(x1,Math.ceil(cx+36));y1=Math.min(y1,y0+50)}
    ct.imageSmoothingEnabled=false;ct.clearRect(0,0,cv.width,cv.height);const w=x1-x0+1,hh=y1-y0+1,k=Math.min((cv.width-10)/w,(cv.height-14)/hh,C.portrait?3.0:1.3);
    ct.drawImage(f,x0,y0,w,hh,Math.round((cv.width-w*k)/2),Math.round(cv.height-7-hh*k),Math.round(w*k),Math.round(hh*k));slots[i].hidden=true;
   }catch(e){good=false}
  }
  if(!good&&++tries<45){timer=setTimeout(pass,120)}else if(!good){for(const s of slots)if(!s.hidden)s.textContent=tx('failedPreview');root?.classList.add('hc-render-retry')}
 };
 root.classList.remove('hc-render-retry');for(const s of slots){s.hidden=false;s.textContent=tx('loading')}
 pass();
}
function choiceLabel(k,v){return k==='hair'?hn(v):k==='eyes'&&v==='demon'?tx('eyeDemon'):tx(v)}
function chooser(k){
 const curr=C.edit[k]??C.origDisplay[k],values=choices(k);
 if(k==='hairColor'&&String(C.edit.hair??C.origDisplay.hair).startsWith('fz_'))return '';
 if(k==='eye2'&&(C.edit.eyes??C.origDisplay.eyes)!=='hetero')return '';
 if(k==='beard'&&C.sex!=='m')return '';
 if(['hairColor','skin','eye','eye2'].includes(k)){
  return '<fieldset class="hc-field"><legend>'+esc(tx(k))+'</legend><div class="hc-swatches">'+values.map((v,i)=>'<button type="button" class="hc-swatch '+(v===curr?'hc-on':'')+'" style="--hc-sw:'+esc(v)+'" data-edit="'+k+'" data-value="'+esc(v)+'" aria-label="'+esc(tx(k)+' '+(i+1))+'" aria-pressed="'+(v===curr)+'" title="'+esc(v)+'"><i></i></button>').join('')+'</div></fieldset>';
 }
 return '<label class="hc-field hc-select"><span>'+esc(tx(k==='beard'?'facialHair':k))+'</span><select data-select="'+k+'">'+values.map(v=>'<option value="'+esc(v)+'"'+(v===curr?' selected':'')+'>'+esc(choiceLabel(k,v))+'</option>').join('')+'</select></label>';
}
function appearanceHTML(){
 return '<div class="hc-controls"><section class="hc-group"><h3>'+esc(tx('sectionHair'))+'</h3>'+['hair','hairColor','skin','eye','eye2'].map(chooser).join('')+'</section><section class="hc-group"><h3>'+esc(tx('sectionFace'))+'</h3>'+['face','eyes','mouth','beard','marks'].map(chooser).join('')+'</section><section class="hc-group"><h3>'+esc(tx('sectionBody'))+'</h3>'+chooser('body')+'</section><p class="hc-note">'+esc(tx('preserved'))+'<br>'+esc(tx('untouched'))+'</p></div>';
}
function raceHTML(){
 const list=typeList(C.race,C.h.r),q=C.race===C.origRace;
 return '<div class="hc-controls"><section class="hc-group"><h3>'+esc(tx('selectRace'))+'</h3><div class="hc-races">'+raceList.map(r=>'<button type="button" class="hc-race hc-race-'+r+(C.race===r?' hc-on':'')+'" data-race="'+r+'" aria-pressed="'+(C.race===r)+'"><i></i><span><b>'+esc(tx(r))+'</b>'+(r===C.origRace?'<em>'+esc(tx('current'))+'</em>':'')+'<small>'+esc(raceFx(C.h,r))+'</small></span></button>').join('')+'</div>'+
 (!q&&list.length?'<label class="hc-field hc-select"><span>'+esc(tx('raceTrait'))+'</span><select data-rc-type>'+list.map(v=>'<option value="'+v+'"'+(v===C.type?' selected':'')+'>'+esc(tx(v))+'</option>').join('')+'</select></label>':'')+
 (!q&&C.race==='demon'&&C.h.r>=4?'<div class="hc-field hc-check"><label><input type="checkbox" data-wing'+(C.wing?' checked':'')+'>'+esc(tx('wings'))+'</label></div>':'')+
 '</section><p class="hc-note">'+esc(tx('raceOnly'))+'</p></div>';
}
function summary(){
 let dif;
 if(C.key==='racechange')dif=[[tx('raceTrait'),tx(C.origRace),tx(C.race)],[tx('changed'),raceFx(C.h,C.origRace),raceFx(C.h,C.race)]];
 else dif=Object.entries(C.edit).filter(([k,v])=>C.origDisplay[k]!==v&&choices(k).includes(v)).map(([k,v])=>[tx(k==='beard'?'facialHair':k),choiceLabel(k,C.origDisplay[k]),choiceLabel(k,v)]);
 return '<div class="hc-review"><h3>'+esc(tx('changed'))+'</h3>'+dif.map(([k,a,b])=>'<div class="hc-diff"><b>'+esc(k)+'</b><span>'+esc(a)+'</span><i>→</i><strong>'+esc(b)+'</strong></div>').join('')+'<p class="hc-warning">'+esc(tx('commitWarning'))+'</p></div>';
}
function render(){
 if(!C)return;
 const modal=root.querySelector('.hc-modal'),body=root.querySelector('.hc-scroll'),pos=body?.scrollTop||0;
 const h=C.h,cls=C.key==='racechange'?'hc-mode-race':'hc-mode-appearance';
 modal.className='hc-modal '+cls;
 const dir=tx('views').split('|')[C.angle];
 root.querySelector('.hc-head').innerHTML='<img src="'+icon(C.key)+'" alt=""><div><small>'+esc(tx(C.key))+'</small><h2 id="hc-title">'+esc(tx(C.key==='racechange'?'ritual':'studio'))+'</h2></div><button type="button" class="hc-plain hc-x" data-action="close" aria-label="'+esc(tx('close'))+'">×</button>';
 body.innerHTML='<div class="hc-profile"><span class="hc-grade">'+esc(typeof R!=='undefined'?R[h.r]:h.r)+'</span><div><b>'+esc(h.n)+'</b><small>Lv. '+esc(h.lv||1)+' · '+esc(tx(raceOf(h)))+' · '+esc(tx(h.bx?'reserve':'active'))+'</small></div><div><small>'+esc(tx('owned'))+'</small><b>'+itemCount()+'</b></div></div>'+
 '<section class="hc-preview"><div class="hc-arena"><div><span>'+esc(tx('old'))+'</span><canvas id="hc-before" width="156" height="152" aria-label="'+esc(tx('old'))+'"></canvas><span id="hc-before-state" class="hc-state" role="status"></span></div><div><span>'+esc(tx('next'))+'</span><canvas id="hc-after" width="156" height="152" aria-label="'+esc(tx('next'))+'"></canvas><span id="hc-after-state" class="hc-state" role="status"></span></div></div><div class="hc-preview-controls"><button class="hc-plain" data-action="left" aria-label="'+esc(tx('rotateLeft'))+'">‹</button><strong>'+esc(dir)+' · '+(C.angle+1)+'/8</strong><button class="hc-plain" data-action="right" aria-label="'+esc(tx('rotateRight'))+'">›</button></div><label class="hc-gear"><input type="checkbox" data-gear'+(C.gear?' checked':'')+'>'+esc(tx('clothes'))+'</label><button class="hc-plain hc-facezoom" data-action="portrait" aria-pressed="'+C.portrait+'">'+esc(tx(C.portrait?'fullBody':'zoomFace'))+'</button><small class="hc-gear-hint">'+esc(tx('gearHint'))+'</small><button class="hc-plain hc-retry" data-action="retry">'+esc(tx('retry'))+'</button></section>'+
 (C.confirm?summary():C.key==='racechange'?raceHTML():appearanceHTML());
 root.querySelector('.hc-foot').innerHTML='<div class="hc-cost"><small>'+esc(tx('amount'))+'</small><img src="'+icon(C.key)+'" alt=""><b>×1</b><span>'+esc(tx('remain'))+' '+Math.max(0,itemCount()-1)+'</span></div><div class="hc-actions"><button class="hc-plain" data-action="'+(C.confirm?'back':'reset')+'">'+esc(tx(C.confirm?'back':'reset'))+'</button><button class="hc-primary" data-action="'+(C.confirm?'commit':'review')+'" '+(!changed()||!ready()?'disabled':'')+'>'+esc(tx(C.confirm?'confirm':'review'))+'</button></div>';
 body.scrollTop=C.confirm?body.scrollHeight:pos;paint();
}
function close(returnFocus=true){stopPaint();root?.remove();root=null;C=null;if(returnFocus&&focusReturn?.isConnected)focusReturn.focus({preventScroll:true});focusReturn=null}
function open(k,id){
 if(!KEYS.includes(k)||!session())return notify('stale');if(!validCount(S.pot?.[k]))return notify('notOwned');
 const h=S.h.find(x=>x?.id===id);if(!heroValid(h,S))return notify('invalid');if(busy(h))return notify('blocked');
 if(!G.V2H?.figure||!G.HAIR25)return notify('failedPreview');
 close(false);focusReturn=document.activeElement;
 C={key:k,h,s:S,sid:S.sid,uid:G.ACC?.uid??null,ses:G.ACC?.ses??null,sig:sig(h),sex:sexOf(h),original:clone(h.look),origDisplay:displayed(h),origRace:raceOf(h),race:raceOf(h),type:null,wing:false,edit:{},angle:0,gear:false,portrait:false,confirm:false,committing:false};
 root=document.createElement('div');root.id='hc-overlay';root.className='hc-overlay';root.setAttribute('data-no-i18n','');
 root.innerHTML='<section class="hc-modal" role="dialog" aria-modal="true" aria-labelledby="hc-title"><header class="hc-head"></header><div class="hc-scroll"></div><footer class="hc-foot"></footer></section>';
 root.addEventListener('click',click);root.addEventListener('change',change);root.addEventListener('keydown',keydown);
 document.body.append(root);render();root.querySelector('.hc-x')?.focus({preventScroll:true});return true;
}
function updateEdit(k,v){if(!current()||C.confirm)return;const valid=choices(k);if(!valid.includes(v))return;
 if(k==='hair'&&!G.HAIR25?.pool?.(C.h.r,C.sex).includes(v)&&v!==C.origDisplay.hair)return;
 if(v===C.origDisplay[k])delete C.edit[k];else C.edit[k]=v;
 if(k==='hair'&&v.startsWith('fz_'))delete C.edit.hairColor;
 if(k==='eyes'&&v!=='hetero')delete C.edit.eye2;
 render()
}
function change(e){const t=e.target;if(!C||!current())return;const k=t.dataset.select;
 if(k){updateEdit(k,t.value);return}
 if(t.hasAttribute('data-gear')){C.gear=t.checked;paint();return}
 if(C.confirm)return;
 if(t.hasAttribute('data-rc-type')&&typeList(C.race,C.h.r).includes(t.value)){C.type=t.value;render()}
 else if(t.hasAttribute('data-wing')&&C.race==='demon'&&C.h.r>=4){C.wing=t.checked;render()}
}
function click(e){const b=e.target.closest('button');if(!b||b.disabled||!C)return;const a=b.dataset.action;
 if(a==='close'){close();return}if(!current()){close(false);notify('stale');return}
 if(a==='left'||a==='right'){C.angle=(C.angle+(a==='left'?7:1))%8;render();return}
 if(a==='retry'){paint();return}
 if(a==='portrait'){C.portrait=!C.portrait;render();return}
 if(a==='commit'){commit();return}
 if(a==='review'&&ready()&&changed()){C.confirm=true;render();return}
 if(a==='back'){C.confirm=false;render();return}
 if(a==='reset'){C.edit={};C.race=C.origRace;C.type=null;C.wing=false;render();return}
 if(C.confirm)return;
 if(b.dataset.edit)updateEdit(b.dataset.edit,b.dataset.value);
 else if(raceList.includes(b.dataset.race)){C.race=b.dataset.race;C.type=typeList(C.race,C.h.r)[0]||null;C.wing=false;render()}
}
function keydown(e){
 if(!root)return;if(e.key==='Escape'){e.stopPropagation();e.preventDefault();close();return}
 if(e.key!=='Tab')return;const all=[...root.querySelectorAll('button:not([disabled]),select,input:not([disabled])')].filter(x=>x.offsetParent!==null);
 if(!all.length)return;const first=all[0],last=all[all.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
}
function commit(){
 if(!C||C.committing||!C.confirm)return false;
 if(!current()){close(false);return notify('stale')}if(busy(C.h))return notify('blocked');if(!validCount(count()))return notify('notOwned');if(!changed())return notify('noChange');
 const c=C,h=c.h,s=c.s,oldLook=h.look,hadRace=Object.prototype.hasOwnProperty.call(h,'race'),oldRace=h.race,oldCount=s.pot[c.key],newLook=candidate();
 if(c.key==='appearance'&&sexOf({...h,look:newLook})!==c.sex)return notify('stale');
 c.committing=true;
 // Publish the two field changes in the same save snapshot. A storage failure
 // cannot consume a bottle or leave an uncommitted changed hero behind.
 h.look=newLook;if(c.key==='racechange')h.race=c.race;s.pot[c.key]=oldCount-1;
 let ok=false;
 try{ok=_rawWrLS(KEY,s)===true}catch(e){}
 if(!ok){h.look=oldLook;if(hadRace)h.race=oldRace;else delete h.race;s.pot[c.key]=oldCount;c.committing=false;return notify('saveFailed')}
 close(false);try{save(true);if(G.SS64OPT?.on)G.SS64OPT.flush()}catch(e){console.warn('Hero customization save',e)}
 try{refresh()}catch(e){console.warn('Hero customization refresh',e)}
 // No custom cloud write or stat formula; use the existing authoritative save.
 notify('success');return true;
}
G.SSHeroCustomization=Object.freeze({open,icon,cancel:()=>{if(C)close();return true}});
// Native detail button for an owned item (in the existing item-use section).
// Existing inventory select remains the primary native use path; no new grant.
try{const old=dmUI;dmUI=function(){
 const r=old.apply(this,arguments);try{
 const d=document.getElementById('dm'),h=S?.h?.find(x=>x.id===dId);
 if(!d||d.hidden||!h||d.querySelector('.hc-native-use'))return r;
 const existing=[...d.querySelectorAll('button[onclick*="usePot("]')].find(b=>b.closest('.hd-potions'))||d.querySelector('button[onclick*="usePot("]');
 if(!existing)return r;
 const list=KEYS.filter(k=>validCount(S.pot?.[k]));if(!list.length)return r;
 const el=document.createElement('div');el.className='hc-native-use';el.setAttribute('data-no-i18n','');
 for(const k of list){const b=document.createElement('button');b.type='button';b.className='btn g s';b.disabled=!heroValid(h,S)||busy(h);b.innerHTML='<img src="'+icon(k)+'" alt=""><span>'+esc(tx(k))+' ×'+S.pot[k]+'</span>';b.addEventListener('click',()=>open(k,h.id));el.append(b)}
 existing.parentElement.insertAdjacentElement('afterend',el);
 }catch(e){}return r;
}}catch(e){}
})(window);
