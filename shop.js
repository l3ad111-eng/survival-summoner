/* Survival Summoner — Store gallery (60 fashion sets). Presentation only.
   No inventory ownership, credits, checkout, purchases, APIs or rewards. */
(() => {
 'use strict';
 const G=window, D=document;
 if(G.SSShop)return;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const iconParts={
  shop:'<path d="M4 10h24v17H4zM2 10l4-6h20l4 6M5 10v6h22v-6M9 4l-1 6M16 4v6M23 4l1 6M8 23v-5h7v9M20 19h4v4h-4z"/>',
  star:'<path d="M16 2l3 9 9 5-9 3-3 11-3-11-9-3 9-5z"/><path d="M16 11v9M12 16h8"/>',
  fashion:'<path d="M10 5l-7 5 4 8 4-2v12h10V16l4 2 4-8-7-5-6 6zM11 5l5 6 5-6M11 25h10"/>',
  ticket:'<path d="M3 7h26v6c-5 0-5 6 0 6v6H3v-6c5 0 5-6 0-6zM20 9v3m0 4v2m0 4v2M11 12l2 4-2 4-2-4z"/>',
  potion:'<path d="M12 4h8v4h-2v6l6 6v6l-4 3h-8l-4-3v-6l6-6V8h-2zM10 22h12M13 25h2"/>',
  resource:'<path d="M16 3l9 7 4 12-13 7-13-7 4-12zM7 10l9 19 9-19M3 22l13-12 13 12"/>',
  package:'<path d="M3 11h26v6H3zm2 6v12h22V17M13 11h6v18M16 11c-2-5-11 0-11-5s9-5 11 5m0 0c2-5 11 0 11-5s-9-5-11 5"/>',
  chest:'<path d="M3 16V10l4-5h18l4 5v6zM4 16v12h24V16M7 12h18M14 14h4v7h-4zM9 18v8m14-8v8"/>',
  arrow:'<path d="M12 7l9 9-9 9"/>',
  close:'<path d="M8 8l16 16M24 8L8 24"/>',
  back:'<path d="M20 7l-9 9 9 9"/>',
  lock:'<path d="M7 14h18v15H7zm4-1V8a5 5 0 0 1 10 0v5M16 20v4"/>'
 };
 const ico=(k,cls='')=>`<svg class="ss-shop-icon ${cls}" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="miter" stroke-linecap="square" aria-hidden="true" focusable="false">${iconParts[k]||iconParts.star}</svg>`;
 // Read-only catalogue, independent of wardrobe state and balances.
 // Every displayed value is sourced from the same item/set definitions as held fashion.
 const english=()=>G.I18N?.get?.()==='en'||D.documentElement.lang==='en';
 const t=(th,en)=>english()?en:th;
 const L=(pair)=>t(pair[0],pair[1]);
 const category=(id,label,icon,description,subs=[])=>Object.freeze({id,label:label[0],name:label,icon,description:description[0],desc:description,subs:Object.freeze(subs.map(([id,...label])=>Object.freeze({id,label:label[0],name:label})))});
 const categories=Object.freeze([
  category('featured',['หน้าหลัก','Featured'],'star',['สำรวจหมวดต่าง ๆ และติดตามสินค้าเมื่อเปิดจำหน่าย','Explore the store collections and upcoming availability.']),
  category('fashion',['แฟชั่น','Fashion'],'fashion',['ชุดและเครื่องประดับสำหรับเปลี่ยนรูปลักษณ์ฮีโร่','Outfits and accessories for your heroes.'],[
   ['sets','เซ็ต','Sets'],['all','ทุกชิ้น','All pieces'],['outfit','ชุด','Outfits'],['head','ส่วนหัว','Headwear'],['back','ส่วนหลัง','Back'],['aura','เอฟเฟกต์','Effects'],['weapon','อาวุธ','Weapons']]),
  category('summon',['ตั๋วอัญเชิญ','Summoning'],'ticket',['ตั๋วสำหรับการอัญเชิญและตู้สุ่มประเภทต่าง ๆ','Tickets for summoning and different gacha pools.'],[
   ['hero','ฮีโร่','Heroes'],['gear','อุปกรณ์','Equipment'],['pet','สัตว์เลี้ยง','Pets'],['rune','รูน','Runes'],['other','อื่น ๆ','Other']]),
  category('supplies',['ของใช้','Supplies'],'potion',['เสบียง ยา และไอเท็มใช้สอย','Food, medicine and consumables.'],[
   ['potion','ยา','Potions'],['food','อาหาร','Food'],['general','ทั่วไป','General']]),
  category('materials',['วัสดุ','Materials'],'resource',['วัสดุและทรัพยากรสำหรับการพัฒนา','Materials and resources for progression.'],[
   ['craft','ผลิต','Crafting'],['upgrade','พัฒนา','Upgrades'],['other','อื่น ๆ','Other']]),
  category('packages',['แพ็กเกจ','Packages'],'package',['ชุดสินค้าและข้อเสนอในอนาคต','Bundles and special collections for the future.'],[
   ['set','แบบชุด','Bundles'],['special','พิเศษ','Special']])
 ]);
 const grades=['Normal','Rare','Super Rare','Limited'];
 const gradeColor={'Normal':'#a8a8a8','Rare':'#4a9aff','Super Rare':'#b06aff','Limited':'#ffc93a'};
 const gradeClass=g=>({Normal:'normal',Rare:'rare','Super Rare':'superrare',Limited:'limited'})[g]||'normal';
 const slots={head:['ส่วนหัว','Headwear'],body:['ชุดแฟชั่น','Outfit'],back:['ประดับหลัง','Back accessory'],effect:['เอฟเฟกต์ / ออร่า','Effect / Aura'],weapon:['สกินอาวุธ','Weapon skin']};
 const statLabel={hp:['HP','HP'],patk:['โจมตีกายภาพ','Physical ATK'],matk:['โจมตีเวท','Magic ATK'],pdef:['ป้องกันกายภาพ','Physical DEF'],mdef:['ป้องกันเวท','Magic DEF']};
 const familyLabels={sword:['ดาบ','Sword'],spear:['หอก','Spear'],bow:['ธนู','Bow'],crossbow:['หน้าไม้','Crossbow'],axe:['ขวาน','Axe'],scythe:['เคียว','Scythe'],staff:['ไม้เท้า','Staff'],dual_daggers:['มีดคู่','Dual daggers'],hammer:['ค้อน','Hammer'],fist:['หมัด','Fists'],pistol:['ปืนพก','Pistol'],smg:['ปืนกลเบา','SMG'],hmg:['ปืนกลหนัก','HMG'],sniper:['ปืนสไนเปอร์','Sniper rifle'],whip:['แส้','Whip'],grimoire:['ตำราเวท','Grimoire'],shield:['โล่','Shield'],scepter:['คทาศักดิ์สิทธิ์','Scepter']};
 const slotOfSub={outfit:'body',head:'head',back:'back',aura:'effect',weapon:'weapon'};
 const PAGE=18;
 const catalogue=()=>G.SSFashionCatalog||{};
 const allItems=()=>Array.isArray(catalogue().items)?catalogue().items:[];
 const allSets=()=>Array.isArray(catalogue().sets)?catalogue().sets:[];
 const findItem=id=>allItems().find(i=>i.id===id);
 const findSet=id=>allSets().find(s=>s.id===id);
 const find=(id)=>categories.find(c=>c.id===id)||categories[0];
 const allConfirmed=Object.freeze({id:'all',label:'ทั้งหมด',name:['ทั้งหมด','All']});
 const defaultSub=cat=>cat==='fashion'?'sets':'all';
 const sublist=cat=>cat.id==='fashion'?cat.subs:[allConfirmed,...cat.subs];
 const initState=category=>({category,sub:defaultSub(category),grade:'all',set:'all',family:'all',query:'',page:0,detail:null,parentSet:null});
 let state=initState('featured'),returnFocus=null,langWatch=null;
 const getRoot=()=>D.querySelector('#ss-shop');
 const shell=()=>D.getElementById('sheet');
 const base=new URL('assets/shop/',D.currentScript.src);
 const banner=new URL('fashion-banner.webp',base).href;
 const itemName=i=>english()?(i.nameEn||i.name):i.name;
 const setName=s=>english()?(s.title||s.name):s.name;
 const closed=()=>t('ยังไม่เปิดจำหน่าย','Not for sale');
 function labelForSlot(i){return i.slot==='weapon'?(familyLabels[i.family]?L(familyLabels[i.family]):L(slots.weapon)):L(slots[i.slot]||['ชิ้นแฟชั่น','Fashion piece'])}
 function button(cat){
  const active=state.category===cat.id;
  return `<button type="button" class="ss-shop-tab" data-shop-cat="${cat.id}" aria-pressed="${active}" aria-label="${esc(L(cat.name))}">${ico(cat.icon)}<span>${esc(L(cat.name))}</span></button>`
 }
 function subbuttons(cat){
  if(!cat.subs.length)return '';
  return `<div class="ss-shop-subtabs ${cat.id==='fashion'?'ss-fc-subtabs':''}" role="group" aria-label="${t('หมวดย่อย','Subcategories')}">${sublist(cat).map(s=>`<button type="button" data-shop-sub="${s.id}" aria-pressed="${state.sub===s.id}">${esc(L(s.name))}</button>`).join('')}</div>`;
 }
 function art(cat){
  if(cat.id==='featured'){
   return `<figure class="ss-shop-banner ss-shop-fashion"><img draggable="false" src="${esc(banner)}" width="1536" height="864" alt="${t('แฟชั่นในหอคอยเวทมนตร์','Fashion in the enchanted tower')}" decoding="async"><figcaption><div><span class="ss-shop-eyebrow">${t('หอเสื้อคลุมแห่งดวงดาว','Astral Wardrobe')}</span><b>${t('คอลเล็กชันแฟชั่น','Fashion collections')}</b><small>${allSets().length} ${t('เซ็ต · จัดแสดงเท่านั้น','sets · Display only')}</small></div><button type="button" data-shop-cat="fashion" class="ss-shop-banner-btn">${t('ดูแฟชั่น','View fashion')} ${ico('arrow')}</button></figcaption></figure>`;
  }
  if(cat.id==='fashion'){
   return `<section class="ss-fc-intro"><div class="ss-fc-crest">${ico('fashion')}</div><div class="ss-fc-intro-copy"><span class="ss-shop-eyebrow">${t('หอเสื้อคลุมแห่งดวงดาว','Astral Wardrobe')}</span><h3>${t('หอจัดแสดงแฟชั่น','Fashion Gallery')}</h3><span>${allSets().length} ${t('เซ็ต','sets')} · ${allItems().length.toLocaleString('en-US')} ${t('ชิ้น','pieces')}</span></div><span class="ss-fc-lock-note">${ico('lock')}${closed()}</span></section>`;
  }
  return `<div class="ss-shop-banner ss-shop-category-art"><div class="ss-shop-emblem" aria-hidden="true"><i></i>${ico(cat.icon)}</div><div><span class="ss-shop-eyebrow">${t('หอการค้า · สำรองพื้นที่','Trade Hall · Coming later')}</span><b>${esc(L(cat.name))}</b><p>${esc(L(cat.desc))}</p></div></div>`;
 }
 function empty(title,description){
  return `<div class="ss-shop-empty"><div class="ss-shop-seal">${ico('chest')}${ico('lock','ss-shop-seal-lock')}</div><div><strong>${esc(title)}</strong><p>${esc(description)}</p></div></div>`;
 }
 function otherBody(cat){
  const sub=sublist(cat).find(s=>s.id===state.sub)||allConfirmed;
  const title=cat.id==='featured'?t('สินค้าแนะนำ','Featured collections'):L(cat.name)+(sub.id!=='all'?' · '+L(sub.name):'');
  if(cat.id==='featured'){
   // Collection overview links are navigation only, not product acquisition.
   const counts=Object.fromEntries(grades.map(g=>[g,allSets().filter(s=>s.grade===g).length]));
   return `<div class="ss-shop-stock"><div class="ss-shop-stockhead"><h3>${esc(title)}</h3><span>${allSets().length} ${t('เซ็ต','sets')}</span></div><div class="ss-fc-feature-grid">${grades.map(g=>`<button type="button" class="ss-fc-feature ${gradeClass(g)}" data-shop-feature="${esc(g)}">${ico('star')}<span><b>${esc(g)}</b><small>${counts[g]} ${t('เซ็ต','sets')}</small></span>${ico('arrow')}</button>`).join('')}</div><p class="ss-fc-notice">${ico('lock')}${t('จัดแสดงเท่านั้น ไม่มีการซื้อหรือรับไอเท็มจากร้านค้า','Display only. No items can be purchased or claimed from this store.')}</p></div>`;
  }
  return `<div class="ss-shop-stock" role="region" aria-label="${t('รายการสินค้า','Store inventory')}"><div class="ss-shop-stockhead"><h3>${esc(title)}</h3><span>0 ${t('รายการ','items')}</span></div>${empty(t('ยังไม่มีสินค้าเปิดขาย','No items for sale'),t('ร้านค้าจะเปิดรายการสินค้าในภายหลัง ยังไม่มีการซื้อหรือรับสินค้าในหน้านี้','Products will be listed later. Nothing can be purchased or claimed here.'))}</div>`;
 }
 function option(value,label,selected){return `<option value="${esc(value)}"${value===selected?' selected':''}>${esc(label)}</option>`}
 function selectField(key,label,opts){
  return `<label class="ss-fc-field"><span>${esc(label)}</span><select data-shop-filter="${key}" aria-label="${esc(label)}">${opts.map(([v,l])=>option(v,l,state[key])).join('')}</select></label>`;
 }
 function filters(){
  const visibleSets=allSets().filter(s=>state.grade==='all'||s.grade===state.grade);
  return `<div class="ss-fc-filters"><label class="ss-fc-field ss-fc-search"><span>${t('ค้นหาแฟชั่น','Search fashion')}</span><input type="search" data-shop-query value="${esc(state.query)}" maxlength="100" placeholder="${t('พิมพ์ชื่อชุดหรือชิ้นส่วน','Set or piece name')}" autocomplete="off" enterkeyhint="search"></label><div class="ss-fc-filterrow">
   ${selectField('grade',t('เกรด','Grade'),[['all',t('ทุกเกรด','All grades')],...grades.map(g=>[g,g])])}
   ${selectField('set',t('เซ็ต','Set'),[['all',t('ทุกเซ็ต','All sets')],...visibleSets.map(s=>[s.id,setName(s)])])}
   ${['all','weapon'].includes(state.sub)?selectField('family',t('ประเภทอาวุธ','Weapon type'),[['all',t('ทุกประเภท','All types')],...Object.entries(familyLabels).map(([v,l])=>[v,L(l)])]):''}
   </div><div class="ss-fc-filter-bottom"><span>${t('โบนัสแสดงเมื่อสวมใส่แฟชั่นจริง','Bonuses apply when equipped.')}</span><button type="button" data-shop-clear>${t('ล้างตัวกรอง','Clear filters')}</button></div></div>`;
 }
 function matches(v,q){return String(v||'').toLowerCase().includes(q)}
 function filtered(){
  const q=state.query.trim().toLowerCase(),bySet=state.sub==='sets',baseList=bySet?allSets():allItems();
  return baseList.filter(i=>{
   if(state.grade!=='all'&&i.grade!==state.grade)return false;
   if(state.set!=='all'&&(bySet?i.id:i.setId)!==state.set)return false;
   if(!bySet){
    if(slotOfSub[state.sub]&&i.slot!==slotOfSub[state.sub])return false;
    if(state.family!=='all'&&i.family!==state.family)return false;
   }
   if(!q)return true;
   return [i.name,i.id,i.title,i.nameEn,i.setName,i.setTitle,i.family,i.slot,i.grade,!bySet?labelForSlot(i):''].some(v=>matches(v,q));
  }).sort((a,b)=>(a.collection==='limited')-(b.collection==='limited'));
 }
 function gradeBadge(g){return `<span class="ss-fc-grade">${esc(g||'')}</span>`;}
 function pct(v){return Number.isFinite(v)?`+${v.toFixed(1).replace(/\.0$/,'')}%`:''}
 function statChips(map){
  return `<div class="ss-fc-stats">${Object.entries(statLabel).filter(([k])=>Number.isFinite(map?.[k])&&map[k]>0).map(([k,l])=>`<span title="${esc(L(l))}"><b>${esc(L(l))}</b> ${pct(map[k])}</span>`).join('')}</div>`;
 }
 function image(path,alt='',cls=''){
  // Allow exact relative fashion art paths only, never user-provided URLs.
  if(typeof path!=='string'||!/^assets\/fashion\/[a-z0-9_./-]+\.(webp|png)$/i.test(path)||path.includes('..'))return ico('fashion');
  return `<img class="${cls}" src="${esc(path)}" alt="${esc(alt)}" width="64" height="64" draggable="false" decoding="async" loading="lazy">`;
 }
 function setArt(s,detail=false){
  return `<div class="ss-fc-set-art ${detail?'ss-fc-set-full':''}">${image(s.art,detail?setName(s):'','ss-fc-set-img')}</div>`;
 }
 function card(item,bySet){
  const grade=gradeClass(item.grade),name=bySet?setName(item):itemName(item);
  if(bySet){
   return `<button type="button" class="ss-fc-card ss-fc-set-card ${grade}" data-shop-detail-set="${esc(item.id)}" aria-label="${esc(name)}">
    <div class="ss-fc-card-art">${setArt(item)}${gradeBadge(item.grade)}</div>
    <div class="ss-fc-card-copy"><strong>${esc(name)}</strong><small>${item.setPieces} ${t('ช่องสวมใส่','equip slots')}</small></div>
    <div class="ss-fc-card-bottom"><span>${t('ดูเซ็ต','View set')}</span>${ico('lock')}</div></button>`;
  }
  return `<button type="button" class="ss-fc-card ss-fc-item-card ${grade}" data-shop-detail-item="${esc(item.id)}" aria-label="${esc(name)}">
   <div class="ss-fc-card-art ss-fc-piece-art">${image(item.icon,'','ss-fc-item-img')}${gradeBadge(item.grade)}</div>
   <div class="ss-fc-card-copy"><strong>${esc(name)}</strong><small>${esc(labelForSlot(item))}</small><span class="ss-fc-mini-stat">${Object.entries(item.bonus||{}).map(([k,v])=>`<span>${esc({hp:'HP',patk:'P.ATK',matk:'M.ATK',pdef:'P.DEF',mdef:'M.DEF'}[k]||k)} ${pct(v)}</span>`).join('')}</span></div>
   <div class="ss-fc-card-bottom"><span>${t('ดูรายละเอียด','Details')}</span>${ico('lock')}</div></button>`;
 }
 function pager(n,start,max,top=false){
  if(max===0)return '';
  return `<div class="ss-fc-pages ${top?'ss-fc-pages-top':''}" role="navigation" aria-label="${t('เปลี่ยนหน้า','Pagination')}"><button type="button" data-shop-page="-1" ${state.page===0?'disabled':''} aria-label="${t('หน้าก่อน','Previous page')}">${ico('back')}</button><span>${start+1}–${Math.min(n,start+PAGE)} / ${n.toLocaleString('en-US')}<small>${t('หน้า','Page')} ${state.page+1} / ${max+1}</small></span><button type="button" data-shop-page="1" ${state.page===max?'disabled':''} aria-label="${t('หน้าถัดไป','Next page')}">${ico('arrow')}</button></div>`;
 }
 function results(){
  const Ls=filtered(),bySet=state.sub==='sets',n=Ls.length,max=Math.max(0,Math.ceil(n/PAGE)-1);
  state.page=Math.max(0,Math.min(max,state.page));
  const start=state.page*PAGE;
  return `<div class="ss-shop-stockhead"><h3>${bySet?t('คอลเล็กชันทั้งหมด','Fashion collections'):t('รายการชิ้นส่วน','Fashion pieces')}</h3><span aria-live="polite">${n.toLocaleString('en-US')} ${bySet?t('เซ็ต','sets'):t('ชิ้น','pieces')}</span></div>
  ${n?`${pager(n,start,max,true)}<div class="ss-shop-product-grid ss-fc-grid" data-shop-grid>${Ls.slice(start,start+PAGE).map(x=>card(x,bySet)).join('')}</div>${pager(n,start,max)}`:empty(t('ไม่พบแฟชั่น','No fashion found'),t('ลองเปลี่ยนคำค้นหาหรือตัวกรอง','Try another search or filter.'))}`;
 }
 function setDetail(s){
  const pieces=allItems().filter(i=>i.setId===s.id),g=gradeClass(s.grade);
  return `<section class="ss-fc-detail ${g}"><button type="button" class="ss-fc-back" data-shop-detail-back>${ico('back')}${t('ย้อนกลับ','Back')}</button><div class="ss-fc-detail-hero">
   <div class="ss-fc-detail-art">${setArt(s,true)}</div><div class="ss-fc-detail-title">${gradeBadge(s.grade)}<h3>${esc(setName(s))}</h3><span>${s.setPieces} ${t('ช่องสวมใส่','equip slots')} · ${pieces.length} ${t('ชิ้นที่จัดแสดง','displayed pieces')}</span></div></div>
   <div class="ss-fc-statbox"><h4>${t('โบนัสสวมครบเซ็ต','Complete-set bonus')} · ${s.setPieces} / ${s.setPieces}</h4>${statChips(s.setBonus)}<small>${t('เพิ่มจากโบนัสแต่ละชิ้น เมื่อสวมครบเซ็ตเดียวกัน','Added to individual bonuses when all slots of this set are equipped.')}</small></div>
   <div class="ss-fc-detail-note">${ico('lock')}${closed()} · ${t('จัดแสดงเท่านั้น','Display only')}</div>${Object.keys(slots).filter(slot=>pieces.some(i=>i.slot===slot)).map(slot=>`<section class="ss-fc-slot-group"><h4>${esc(L(slots[slot]))} <span>${pieces.filter(i=>i.slot===slot).length}</span></h4><div class="ss-fc-grid">${pieces.filter(i=>i.slot===slot).map(i=>card(i,false)).join('')}</div></section>`).join('')}</section>`;
 }
 function pieceDetail(i){
  const s=findSet(i.setId),g=gradeClass(i.grade);
  return `<section class="ss-fc-detail ${g}"><button type="button" class="ss-fc-back" data-shop-detail-back>${ico('back')}${t('ย้อนกลับ','Back')}</button>
  <div class="ss-fc-detail-hero"><div class="ss-fc-detail-art ss-fc-piece-detail-art">${image(i.icon, itemName(i))}${i.alternateIcon?image(i.alternateIcon,t('รูปแบบเพิ่มเติม','Alternate appearance')):''}</div><div class="ss-fc-detail-title">${gradeBadge(i.grade)}<h3>${esc(itemName(i))}</h3><span>${esc(labelForSlot(i))}${i.femaleOnly?' · '+t('หญิงเท่านั้น','Female only'):''}</span></div></div>
  <div class="ss-fc-statbox"><h4>${t('โบนัสรายชิ้น','Individual bonus')}</h4>${statChips(i.bonus)}<span class="ss-fc-rune">${t('ช่องใส่รูน','Rune slots')}: <b>${Number(i.runeSlots)||0}</b></span>${i.slot==='weapon'?`<small>${t('ต้องตรงกับประเภทอาวุธที่ฮีโร่สวมใส่','Requires the matching equipped weapon type.')}</small>`:''}</div>
  ${s?`<div class="ss-fc-statbox"><h4>${t('โบนัสครบเซ็ต','Complete-set bonus')} · ${s.setPieces} / ${s.setPieces}</h4>${statChips(s.setBonus)}<button type="button" data-shop-detail-set="${esc(s.id)}" class="ss-fc-related">${t('ดูเซ็ต','View set')}: ${esc(setName(s))} ${ico('arrow')}</button></div>`:''}
  <div class="ss-fc-detail-note">${ico('lock')}${closed()} · ${t('จัดแสดงเท่านั้น','Display only')}</div></section>`;
 }
 function fashionBody(){
  if(state.detail?.type==='set'){
   const s=findSet(state.detail.id);if(s)return setDetail(s);
  }else if(state.detail?.type==='item'){
   const i=findItem(state.detail.id);if(i)return pieceDetail(i);
  }
  return `${filters()}<div class="ss-shop-stock" id="ss-fc-results" role="region" aria-label="${t('แฟชั่นที่จัดแสดง','Fashion gallery')}">${results()}</div><p class="ss-fc-notice">${ico('lock')}${t('จัดแสดงเท่านั้น ไม่มีปุ่มซื้อหรือรับรางวัล','Display only. No purchase or claim actions are available.')}</p>`;
 }
 function content(){
  const cat=find(state.category);
  return `<div class="ss-shop-header"><div class="ss-shop-header-label">${ico('shop')}<div><span class="ss-shop-eyebrow">Survival Summoner</span><h2 id="ss-shop-title">${t('ร้านค้า','Store')}</h2></div></div><button type="button" class="ss-shop-close" aria-label="${t('ปิดร้านค้า','Close store')}" data-shop-close>${ico('close')}</button></div>
   <div class="ss-shop-nav" role="group" aria-label="${t('หมวดหมู่ร้านค้า','Store categories')}">${categories.map(button).join('')}</div>
   ${art(cat)}
   <section class="ss-shop-selection" aria-label="${t('หมวดย่อยและรายการสินค้า','Subcategories and inventory')}">${subbuttons(cat)}${cat.id==='fashion'?fashionBody():otherBody(cat)}</section>
   <div class="ss-shop-foot"><span></span><b>${t('หอการค้าแห่งล็อบบี้','Lobby Trade Hall')}</b><span></span></div>`;
 }
 function restoreFocus(){const f=returnFocus;returnFocus=null;if(f&&f.isConnected)try{f.focus({preventScroll:true})}catch(_){}}
 function close(){if(!getRoot())return false;try{langWatch?.disconnect();langWatch=null;G.closeSheet()}finally{restoreFocus()}return true}
 function view(){const root=getRoot();if(!root)return false;root.innerHTML=content();return true}
 function viewResults(){
  const el=getRoot()?.querySelector('#ss-fc-results');if(el)el.innerHTML=results();
 }
 function focus(selector){try{getRoot()?.querySelector(selector)?.focus({preventScroll:true})}catch(_){}}
 function toResults(grid=false){const r=getRoot(),o=r?.parentElement;if(!r||!o)return;const x=r.querySelector(grid?'#ss-fc-results':'.ss-shop-selection');if(x)o.scrollTop=Math.max(0,x.offsetTop-58);}
 function change(catId,subId){
  const root=getRoot();if(!root||shell()?.hidden)return false;
  if(catId!==undefined){
   if(!categories.some(c=>c.id===catId))return false;
   state=initState(catId);
   view();root.parentElement.scrollTop=0;focus(`.ss-shop-tab[data-shop-cat="${catId}"]`);
  }else{
   const cat=find(state.category);if(!sublist(cat).some(s=>s.id===subId))return false;
   state={...state,sub:subId,detail:null,parentSet:null,page:0,family:'all'};
   view();toResults();focus(`[data-shop-sub="${subId}"]`);
  }return true;
 }
 function detail(type,id){
  if(state.category!=='fashion'||!(type==='set'?findSet(id):findItem(id)))return false;
  const parentSet=type==='item'&&state.detail?.type==='set'?state.detail.id:null;
  state={...state,detail:{type,id},parentSet};
  view();toResults();focus('[data-shop-detail-back]');return true;
 }
 function backDetail(){
  if(state.parentSet&&state.detail?.type==='item'){state.detail={type:'set',id:state.parentSet};state.parentSet=null;view();toResults();focus('[data-shop-detail-back]');return;}
  const old=state.detail;state.detail=null;state.parentSet=null;view();toResults();
  if(old){const node=[...getRoot().querySelectorAll(old.type==='set'?'[data-shop-detail-set]':'[data-shop-detail-item]')].find(b=>b.dataset[old.type==='set'?'shopDetailSet':'shopDetailItem']===old.id);if(node)try{node.focus({preventScroll:true})}catch(_){}}
 }
 function open(id='featured'){
  if(typeof G.openSheet!=='function'||!shell())return false;
  state=initState(find(id).id);
  returnFocus=D.activeElement;langWatch?.disconnect();
  G.openSheet('<section id="ss-shop" data-no-i18n="1" role="dialog" aria-modal="true" aria-labelledby="ss-shop-title" tabindex="-1"></section>');
  const root=getRoot();if(!root)return false;
  root.addEventListener('click',e=>{
   const btn=e.target.closest('button');if(!btn||!root.contains(btn)||btn.disabled)return;
   if(btn.hasAttribute('data-shop-close'))close();
   else if(btn.dataset.shopCat!==undefined)change(btn.dataset.shopCat);
   else if(btn.dataset.shopSub!==undefined)change(undefined,btn.dataset.shopSub);
   else if(btn.dataset.shopFeature!==undefined&&grades.includes(btn.dataset.shopFeature)){state=initState('fashion');state.grade=btn.dataset.shopFeature;view();root.parentElement.scrollTop=0;focus('[data-shop-filter="grade"]');}
   else if(btn.dataset.shopDetailSet!==undefined)detail('set',btn.dataset.shopDetailSet);
   else if(btn.dataset.shopDetailItem!==undefined)detail('item',btn.dataset.shopDetailItem);
   else if(btn.hasAttribute('data-shop-detail-back'))backDetail();
   else if(btn.hasAttribute('data-shop-page')){state.page+=Number(btn.dataset.shopPage);viewResults();toResults(true);focus('[data-shop-grid] button');}
   else if(btn.hasAttribute('data-shop-clear')){state={...state,grade:'all',set:'all',family:'all',query:'',page:0};view();toResults();focus('[data-shop-query]');}
  });
  root.addEventListener('input',e=>{
   if(e.target.matches('[data-shop-query]')){state.query=e.target.value.slice(0,100);state.page=0;viewResults();}
  });
  root.addEventListener('change',e=>{
   const key=e.target.dataset.shopFilter;if(!['grade','set','family'].includes(key))return;
   const val=e.target.value,allowed=key==='grade'?grades:key==='family'?Object.keys(familyLabels):allSets().map(s=>s.id);
   if(val!=='all'&&!allowed.includes(val))return;
   state[key]=val;state.page=0;
   if(key==='grade'){
    if(state.set!=='all'&&val!=='all'&&findSet(state.set)?.grade!==val)state.set='all';
    const before=root.parentElement.scrollTop;view();root.parentElement.scrollTop=before;focus('[data-shop-filter="grade"]');
   }else viewResults();
  });
  root.addEventListener('keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return}
   if(e.key!=='Tab')return;
   const nodes=[...root.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled)')];if(!nodes.length)return;
   const first=nodes[0],last=nodes[nodes.length-1];
   if(e.shiftKey&&(D.activeElement===first||D.activeElement===root)){e.preventDefault();last.focus()}
   else if(!e.shiftKey&&D.activeElement===last){e.preventDefault();first.focus()}
  });
  // Native language selector changes document.lang; do not rewrite catalogue strings with global translator.
  langWatch=new MutationObserver(()=>{if(!root.isConnected){langWatch?.disconnect();return;}view();});
  langWatch.observe(D.documentElement,{attributes:true,attributeFilter:['lang']});
  view();try{root.focus({preventScroll:true})}catch(_){}return true;
 }
 G.SSShop=Object.freeze({open,close,categories,status:()=>Object.freeze({...state,products:allItems().length,sets:allSets().length,filtered:state.category==='fashion'?filtered().length:0})});
})();
