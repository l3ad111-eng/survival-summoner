/* Survival Summoner • presentation extension • 2.92.10 */
(() => {
 'use strict';
 if(window.SSUX10)return;
 const base=new URL('assets/',document.currentScript.src);
 const all=(el,q)=>Array.from(el.querySelectorAll(q));
 const icon=k=>'<img class="ux-icon" alt="" aria-hidden="true" src="'+new URL(k+'.svg',base).href+'">';
 const imgKey={skill:'rune',eq:'wpn',pot:'vial',mat:'vault',history:'book',equipment:'arm',skills:'rune',relations:'heart',overview:'hero'};
 const guildGroups=[['สมาคม','home','mem'],['แนวรบ','war','boss'],['พัฒนา','vault','skill'],['กิจกรรม','quest','shop']];
 const altarGroups=[['ผู้ร่วมทาง','hero','pet'],['ยุทโธปกรณ์','wpn','arm','acc'],['พลังลี้ลับ','rune','aura']];
 const bagGroups=[['สวมใส่','eq','rune','aura'],['เสบียง','pot','food'],['พัฒนา','book','mat']];
 function stamp(b,k){
   if(b.querySelector('.ux-icon'))return;
   b.insertAdjacentHTML('afterbegin',icon(imgKey[k]||k));
   const im=b.firstElementChild;
   im.addEventListener('error',()=>{im.hidden=true;b.classList.add('ux-missing')},{once:true});
 }
 // Keep button parentage and source order for tutorial anchors. Fail open on unknown menus.
 function group(el,groups,getKey,kind){
   if(!el||el.dataset.uxMenu)return;
   const buttons=all(el,':scope>button');
   const map=new Map(buttons.map(b=>[getKey(b),b]));
   if(kind!=='hall')groups=groups.map(([h,...keys])=>[h,...keys.filter(k=>map.has(k))]).filter(g=>g.length>1);
   if(groups.length!==(kind==='hall'?4:3))return;
   const required=groups.flatMap(g=>g.slice(1));
   if(required.length!==buttons.length||!required.every(k=>map.has(k)))return;
   el.dataset.uxMenu=kind;
   function cell(node,start,width,row){
     node.style.setProperty('--ux-col',start+' / span '+width);
     node.style.setProperty('--ux-row',row);
   }
   for(const [index,[name,...keys]] of groups.entries()){
     const hall=kind==='hall',wide=kind==='bag'?0:1;
     const first=hall?1+index%2*6:index===wide?1:index===2?7:1;
     const row=hall?1+2*Math.floor(index/2):kind==='altar'?(index===wide?3:1):index===wide?1:3;
     const size=hall||index!==wide?6:12;
     const width=size/keys.length;
     const section=document.createElement('div');
     section.className='ux-family';cell(section,first,size,row);
     section.innerHTML='<strong>'+name+'</strong>';
     for(const [idx,k] of keys.entries()){
       const b=map.get(k);
       b.dataset.uxKey=k;cell(b,first+idx*width,width,row+1);
       
       b.setAttribute('aria-description',name);
       b.setAttribute('aria-pressed',String(b.classList.contains('on')||(kind==='bag'&&!b.classList.contains('g'))));
       if(kind==='bag'){
         const label=({eq:'อุปกรณ์',rune:'รูน',aura:'ออร่า',book:'คัมภีร์',pot:'ของใช้',food:'อาหาร',mat:'วัสดุ'})[k];
         if(!b.children.length&&(window.I18N?.rawText?.(b)??b.textContent).trim()!==label&&(window.I18N?.rawText?.(b)??b.textContent).trim().endsWith(label))b.textContent=label;
       }
       if(!b.hasAttribute('aria-label'))b.setAttribute('aria-label',b.textContent.trim()||name);
       if(!b.querySelector('.pxi,canvas,svg,img:not([alt=""])'))stamp(b,k);

     }
     el.append(section);
   }
 }
 function guild(el,page){
   el.dataset.uxGuild=page;
   group(el.querySelector('.gld-tabs'),guildGroups,b=>/gldTab\('(\w+)'\)/.exec(b.getAttribute('onclick'))?.[1],'hall');
   const acts={'แชทกิลด์':'chat','ตั้งค่ากิลด์':'set','คู่มือกิลด์':'book','ปิด':'close'};
   const names={'GUILD HALL':'โถงกิลด์','GUILD TREASURY':'คลังส่วนกลาง','ARCANE SHRINE':'วิหารสกิล','COUNCIL CHAMBER':'สภากิลด์','BOUNTY BOARD':'กระดานภารกิจ','GUILD ARMORY':'ร้านกิลด์','ASTRAL RAID':'ศึกบอส'};
   for(const badge of all(el,'.gld-stage .gxu-badge')){
     for(const text of Array.from(badge.childNodes).filter(n=>n.nodeType===3)){
       for(const [key,value] of Object.entries(names))if(text.data.includes(key))text.data=text.data.replace(key,value).replace('3 MIN','3 นาที');
     }
   }
   for(const b of all(el,'.ghd-acts .ghd-act')){
     const title=(window.I18N?.rawAttr?.(b,'title')??b.title);if(!acts[title]||b.dataset.uxAct)continue;
     b.setAttribute('aria-label',title);b.dataset.uxAct=title;
     b.textContent=title.replace('กิลด์','');stamp(b,acts[title]);
   }
   for(const id of ['dg','dm','wg','wm','wn']){
     const field=el.querySelector('#gv-'+id);
     if(!field)continue;
     if(!field.hasAttribute('aria-label'))field.setAttribute('aria-label',({dg:'บริจาคทอง',dm:'บริจาคเพชร',wg:'ถอนทอง',wm:'ถอนเพชร',wn:'หมายเหตุ'})[id]);
     if(id.startsWith('d'))field.parentElement.classList.add('ux-deposit');
   }
   for(const b of all(el,'button.gemb-btn'))if(!b.hasAttribute('aria-label'))b.setAttribute('aria-label','ตรากิลด์ลำดับ '+(b.parentElement?Array.from(b.parentElement.children).indexOf(b)+1:''));
 }
 function wallet(key,S){
   const t=({hero:'ticket',wpn:'wticket',arm:'aticket',acc:'cticket',pet:'pticket',rune:'rticket',aura:'auticket'})[key];
   const num=v=>Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:12}):'—';
   return '<div class="ux-wallet"><span>'+icon('gem')+'เพชร <b>'+num(S?.gems)+'</b></span>'+(t?'<span>'+icon('ticket')+'ตั๋ว <b>'+num(S?.pot?.[t]??0)+'</b></span>':'')+'</div>';
 }
 const bagState=new Map();
 function searchable(el,seg){
   const tab=seg.querySelector('[aria-pressed=true]')?.dataset.uxKey||'pets';
   if(el.querySelector('.ux-find'))return;
   const grids=all(el,'.ic-grid:not(.ic-lockgrid),.mgrid');
   const rows=grids.flatMap(g=>all(g,':scope>.ic-card,:scope>.mcell[onclick]').map((node,i)=>{
     const val=q=>node.querySelector(q)?.textContent.trim();
     return {g,node,i,grade:val('.ic-gr,.mcell>i'),name:val('.ic-nm,.mcell>small')||node.textContent.trim(),query:node.textContent.toLowerCase(),owner:node.matches('.ic-eq,.eqd,.prd')||!!node.querySelector('.ic-pill.eq')};
   }));
   if(!rows.length)return;
   const bar=document.createElement('div');
   bar.className='ux-find';
   bar.innerHTML=`<label>${icon('search')}<input type="search" placeholder="ชื่อ ไอเทม หรือผู้สวมใส่" aria-label="ค้นหาในหมวดนี้"></label>
    <select aria-label="เกรด"><option value="">ทุกเกรด</option></select>
    <select aria-label="การใช้งาน"><option value="">ทั้งหมด</option><option value="1">สวมอยู่</option><option value="0">ว่าง</option></select>
    <select aria-label="เรียงในกลุ่ม"><option value="">ลำดับเดิม</option><option value="az">ชื่อ ก–ฮ</option><option value="za">ชื่อ ฮ–ก</option></select>
    <span aria-live="polite"></span><button type="button" aria-pressed="false">รายละเอียด</button><button type="button">ล้างค่า</button><small class="ux-filter-note">ตัวกรองมีผลเฉพาะการแสดงรายการ</small>`;
   const [search,grade,owner,sort]=all(bar,'input,select');
   const [expand,reset]=all(bar,'button');
   for(const v of new Set(rows.map(r=>r.grade).filter(Boolean)))grade.add(new Option(v,v));
   grade.hidden=grade.length===1;owner.hidden=!rows.some(r=>r.owner||r.node.querySelector('.ic-pill.idle'));if(owner.hidden)owner.value='';if(grade.hidden)grade.value='';
   const state=bagState.get(tab)||{};
   search.value=state.query||'';grade.value=grade.hidden?'':state.grade||'';if(grade.selectedIndex<0)grade.value='';owner.value=owner.hidden?'':state.owner||'';sort.value=state.sort||'';
   const groups=grids.map(g=>({g,items:rows.filter(r=>r.g===g),title:g.previousElementSibling?.matches('.ic-sec')?g.previousElementSibling:null})).filter(v=>v.items.length);
   const collator=new Intl.Collator(window.I18N?.get?.()==='en'?'en':'th',{numeric:true});
   function filter(){
     const q=search.value.trim().toLowerCase();let n=0;
     for(const {g,items,title} of groups){
       let hits=0;
       for(const r of items){
         const show=(!q||r.query.includes(q)||(window.I18N?.get?.()==='en'&&r.node.textContent.toLowerCase().includes(q)))&&(!grade.value||r.grade===grade.value)&&(!owner.value||Number(owner.value)===Number(r.owner));
         r.node.classList.toggle('ux-away',!show);if(show)hits++;
       }
       if(items.length===g.children.length&&(!title||!title.querySelector('button,[onclick]'))){
         g.classList.toggle('ux-away',!hits);title?.classList.toggle('ux-away',!hits);
       }
       n+=hits;
     }
     bar.querySelector('span').textContent=n?n+' / '+rows.length:'ไม่พบรายการ';
     Object.assign(state,{query:search.value,grade:grade.value,owner:owner.value,sort:sort.value});
     bagState.set(tab,state);
   }
   function order(){
     for(const {items} of groups){
       const sorted=sort.value?items.slice().sort((a,b)=>(sort.value==='az'?1:-1)*collator.compare(window.I18N?.get?.()==='en'?I18N.t(a.name):a.name,window.I18N?.get?.()==='en'?I18N.t(b.name):b.name)):items;
       sorted.forEach((r,i)=>{r.node.style.order=sort.value?String(i):''});
     }
   }
   function toggle(){el.classList.toggle('ux-all',!!state.more);expand.setAttribute('aria-pressed',String(!!state.more));}
   expand.onclick=()=>{state.more=!state.more;toggle()};
   reset.onclick=()=>{search.value=grade.value=owner.value=sort.value='';state.more=false;order();toggle();filter();search.focus()};
   bar.oninput=e=>{if(e.target===sort)order();filter()};
   bar.onchange=e=>{if(e.target!==search){if(e.target===sort)order();filter()}};
   seg.after(bar);toggle();order();filter();
 }
 function keyboard(el){
   for(const node of all(el,':is(.ic-card,.mcell,.gxa-cd,.gsh-slot,.gw-hero-pick)[onclick]:not([tabindex],button,[disabled],[aria-disabled=true])')){
     if(node.querySelector('button,select,a,input,textarea'))continue;
     node.setAttribute('role','button');node.tabIndex=0;
     node.addEventListener('keydown',e=>{
       if(e.target===node&&!e.repeat&&[' ','Enter'].includes(e.key)){e.preventDefault();node.click()}
     });
   }
 }
 function panel(el,page){
   if(!['inv','heroes'].includes(page)&&bagState.size)bagState.clear();
   if(el.dataset.uxPage!==page)el.classList.remove('ux-all');
   el.dataset.uxPage=page;
   const cab=el.querySelector('.gxu-wrap[data-ux-cab]');
   if(cab){
     const rates=all(cab,'.gxu-extra .card').filter(c=>/อัตรา|โอกาสออก/.test((window.I18N?.rawText?.(c.querySelector('b,h3'))??c.querySelector('b,h3')?.textContent)||''));
     rates.forEach(c=>c.classList.add('ux-rates'));
     const explanations=all(cab,'.gxu-body > .gxu-desc');
     if(explanations.length>1){
       const detail=document.createElement('details');detail.innerHTML='<summary>เงื่อนไขเพิ่มเติม</summary>';
       explanations[0].after(detail);detail.append(...explanations.slice(1));
     }
   }
   if(cab)group(cab.querySelector('.gxu-tabs'),altarGroups,b=>b.dataset.uxKey,'altar');
   const seg=el.querySelector('.seg>button[onclick*="isub="]')?.parentElement;
   if(seg){
     group(seg,bagGroups,b=>/isub='(\w+)'/.exec(b.getAttribute('onclick'))?.[1],'bag');
     for(const node of all(el,'.ic-sec-pill'))if(node.textContent.trim()==='LOCKED')node.textContent='ล็อก';
     searchable(el,seg);keyboard(el);
   }else if(el.querySelector('.ic-grid .ic-card[onclick^="PETI("]')){
     const pet=el.querySelector('.ic-fbar,.seg');
     if(pet)searchable(el,pet);
     keyboard(el);
   }
 }
 function hero(el){
   if(!el)return;
   if(!el.dataset.uxHero)el.dataset.uxHero='on';
   const tabs=all(el,'.h8bar button');
   if(tabs.length===5)tabs.forEach((b,i)=>{
     const label=['ภาพรวม','อุปกรณ์','สกิล','ความสัมพันธ์','ประวัติ'][i];
     if(!b.children.length&&(window.I18N?.rawText?.(b)??b.textContent).trim()!==label&&(window.I18N?.rawText?.(b)??b.textContent).trim().endsWith(label))b.textContent=label;
     if(!b.querySelector('.pxi,canvas,svg,img:not([alt=""])'))stamp(b,['hero','arm','rune','heart','book'][i]);
     if(b.getAttribute('aria-pressed')!==String(b.classList.contains('on')))b.setAttribute('aria-pressed',String(b.classList.contains('on')));
   });
 }
 const jobs=new WeakMap();
 const localFocus=new WeakMap();
 function remember(el){
   const a=document.activeElement;
   if(!el||!a||!el.contains(a))return;
   const path=a.id?'#'+CSS.escape(a.id):a.closest('.ux-find')?'.ux-find '+a.localName+'[aria-label="'+a.getAttribute('aria-label')+'"]':a.dataset.uxKey?'button[data-ux-key="'+a.dataset.uxKey+'"]':null;
   if(path)localFocus.set(el,{path,y:el.scrollTop,start:a.selectionStart,end:a.selectionEnd});
 }
 function queue(el,kind,page){
   if(!el)return;
   const token={};jobs.set(el,token);
   queueMicrotask(()=>{
     if(jobs.get(el)!==token||!el.isConnected)return;
     try{
       (kind==='guild'?guild:panel)(el,page);
       const saved=localFocus.get(el);localFocus.delete(el);
       if(saved&&document.activeElement===document.body){
         const next=el.querySelector(saved.path);
         if(next&&!next.disabled){next.focus({preventScroll:true});el.scrollTop=saved.y;if(saved.start!=null)next.setSelectionRange(saved.start,saved.end)}
       }
     }catch(err){console.warn('SSUX10',kind,err)}
   });
 }
 const stories={
   hero:['hero','เปิดประตูดวงดาว','เสียงเรียกขานข้ามมิติ'],
   w:['wpn','ปลุกไฟในเตาหลอม','คมเหล็กแหวกเปลวไฟ'],
   a:['arm','ประทับตราเกราะ','แผ่นเหล็กผสานเป็นหนึ่ง'],
   c:['acc','ปลดกลอนคลังลับ','อัญมณีรับแสงจันทร์'],
   pet:['pet','ตามรอยในพงไพร','คู่หูตอบรับเสียงเรียก'],
   rune:['rune','ถอดรหัสศิลา','อักขระลอยพ้นผนึก'],
   aura:['aura','รวบรวมละอองดาว','วงแสงสถิตรอบกาย']
 };
 const jobsFX=new WeakMap();
 function finishRitual(o){
   if(!o)return;
   jobsFX.get(o)?.();jobsFX.delete(o);
   if(o.classList.contains('done')){
     for(const b of all(o,'.gxa-cd[data-i]:not([tabindex])')){
       b.tabIndex=0;b.setAttribute('role','button');
       b.setAttribute('aria-label','ดูผลลำดับ '+(Number(b.dataset.i)+1)+' '+b.textContent.trim());
       b.onkeydown=e=>{if(!e.repeat&&['Enter',' '].includes(e.key)){e.preventDefault();b.click()}};
     }
   }
 }
 function ritual(o,J,skip){
   if(!o||!J?.list?.length)return;
   finishRitual(o);
   const [key,call,arrive]=stories[J.type]||['mark','เปิดผนึก','พลังตอบรับ'];
   const fx=document.createElement('div'),rm=matchMedia('(prefers-reduced-motion: reduce)');
   fx.className='ux-ritual';fx.dataset.story=key;
   fx.style.setProperty('--span',(J.Dc||1.5)+'s');
   fx.style.setProperty('--scene','url("'+new URL('scene-'+(key==='mark'?'guild':key)+'.svg',base).href+'")');
   if(J.best?.col&&CSS.supports('color',J.best.col))fx.style.setProperty('--light',J.best.col);
   fx.innerHTML=`<div class="ux-portal"><i></i><i></i>${icon(key)}</div><strong>${call}</strong><strong>${arrive}</strong>`;
   fx.setAttribute('aria-hidden','true');for(let i=0;i<8;i++){
     const star=document.createElement('span');star.className='ux-ember';
     star.style.cssText='--dx:'+((i%2?1:-1)*(45+17*i))+'px;--dy:'+(-36-i%3*28)+'px';
     fx.append(star);
   }
   o.append(fx);
   let live=true,settled=false;
   const end=()=>{if(live&&!settled&&J.ph!=='done'){settled=true;skip()}};
   const check=()=>{if(rm.matches||document.hidden)end()};
   document.addEventListener('visibilitychange',check);window.addEventListener('pagehide',end);rm.addEventListener?.('change',check);
   jobsFX.set(o,()=>{live=false;fx.remove();document.removeEventListener('visibilitychange',check);window.removeEventListener('pagehide',end);rm.removeEventListener?.('change',check)});
   queueMicrotask(check);
 }
 window.SSUX10=Object.freeze({remember,queue,hero,ritual,finishRitual,wallet,icon});
})();
