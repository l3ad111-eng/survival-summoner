/* Survival Summoner 2.92.13 — Store directory. Presentation only.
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
 const category=(id,label,icon,description,subs=[])=>Object.freeze({id,label,icon,description,subs:Object.freeze(subs.map(([id,label])=>Object.freeze({id,label})))});
 const categories=Object.freeze([
   category('featured','หน้าหลัก','star','สำรวจหมวดต่าง ๆ และติดตามสินค้าเมื่อเปิดจำหน่าย'),
   category('fashion','แฟชั่น','fashion','ชุดและเครื่องประดับสำหรับเปลี่ยนรูปลักษณ์ฮีโร่',[
    ['outfit','ชุด'],['head','ส่วนหัว'],['back','ส่วนหลัง'],['aura','เอฟเฟกต์'],['weapon','อาวุธ']]),
   category('summon','ตั๋วอัญเชิญ','ticket','ตั๋วสำหรับการอัญเชิญและตู้สุ่มประเภทต่าง ๆ',[
    ['hero','ฮีโร่'],['gear','อุปกรณ์'],['pet','สัตว์เลี้ยง'],['rune','รูน'],['other','อื่น ๆ']]),
   category('supplies','ของใช้','potion','เสบียง ยา และไอเท็มใช้สอย',[
    ['potion','ยา'],['food','อาหาร'],['general','ทั่วไป']]),
   category('materials','วัสดุ','resource','วัสดุและทรัพยากรสำหรับการพัฒนา',[
    ['craft','ผลิต'],['upgrade','พัฒนา'],['other','อื่น ๆ']]),
   category('packages','แพ็กเกจ','package','ชุดสินค้าและข้อเสนอในอนาคต',[
    ['set','แบบชุด'],['special','พิเศษ']])
 ]);
 // Intentionally no product data, pricing, availability or transactions in this release.
 // Future integration needs an authoritative service, not a browser grant or local balance mutation.
 // Future read-only product records: {id, category, subcategory, title, description}.
 // The empty array is intentional. Transaction semantics belong to a future server-backed release.
 const products=Object.freeze([]);
 const find=(id)=>categories.find(c=>c.id===id)||categories[0];
 const allConfirmed=Object.freeze({id:'all',label:'ทั้งหมด'});
 let state={category:'featured',sub:'all'},returnFocus=null;
 const getRoot=()=>D.querySelector('#ss-shop');
 const shell=()=>D.getElementById('sheet');
 const base=new URL('assets/shop/',D.currentScript.src);
 const banner=new URL('fashion-banner.webp',base).href;
 function button(cat){
  const active=state.category===cat.id;
  return `<button type="button" class="ss-shop-tab" data-shop-cat="${cat.id}" aria-pressed="${active}" aria-label="${esc(cat.label)}">${ico(cat.icon)}<span>${esc(cat.label)}</span></button>`
 }
 function subbuttons(cat){
  if(!cat.subs.length)return '';
  return `<div class="ss-shop-subtabs" role="group" aria-label="หมวดย่อย">${[allConfirmed,...cat.subs].map(s=>`<button type="button" data-shop-sub="${s.id}" aria-pressed="${state.sub===s.id}">${esc(s.label)}</button>`).join('')}</div>`;
 }
 function art(cat){
  if(cat.id==='featured'||cat.id==='fashion'){
   return `<figure class="ss-shop-banner ss-shop-fashion"><img draggable="false" src="${esc(banner)}" width="1536" height="864" alt="แฟชั่นธีมดาราและปีกผีเสื้อในหอคอยเวทมนตร์" decoding="async"><figcaption><div><span class="ss-shop-eyebrow">หอเสื้อคลุมแห่งดวงดาว</span><b>คอลเล็กชันแฟชั่น</b><small>ยังไม่เปิดจำหน่าย</small></div>${cat.id==='featured'?`<button type="button" data-shop-cat="fashion" class="ss-shop-banner-btn">ดูหมวดแฟชั่น ${ico('arrow')}</button>`:''}</figcaption></figure>`;
  }
  return `<div class="ss-shop-banner ss-shop-category-art"><div class="ss-shop-emblem" aria-hidden="true"><i></i>${ico(cat.icon)}</div><div><span class="ss-shop-eyebrow">หอการค้า · สำรองพื้นที่</span><b>${esc(cat.label)}</b><p>${esc(cat.description)}</p></div></div>`;
 }
 function body(cat){
  const sub=[allConfirmed,...cat.subs].find(s=>s.id===state.sub)||allConfirmed;
  const list=products.filter(p=> (cat.id==='featured'||p.category===cat.id)&&(sub.id==='all'||p.subcategory===sub.id));
  const title=cat.id==='featured'?'สินค้าแนะนำ':cat.label+(sub.id!=='all'?' · '+sub.label:'');
  return `<div class="ss-shop-stock" role="region" aria-label="รายการสินค้า"><div class="ss-shop-stockhead"><h3>${esc(title)}</h3><span aria-live="polite">${list.length} รายการ</span></div>
   ${list.length?`<div class="ss-shop-product-grid">${list.map(p=>`<article><div>${ico(cat.icon)}</div><strong>${esc(p.title)}</strong><p>${esc(p.description)}</p><small>ยังไม่เปิดขาย</small></article>`).join('')}</div>`:`<div class="ss-shop-empty"><div class="ss-shop-seal">${ico('chest')}${ico('lock','ss-shop-seal-lock')}</div><div><strong>ยังไม่มีสินค้าเปิดขาย</strong><p>ร้านค้าจะเปิดรายการสินค้าในภายหลัง ยังไม่มีการซื้อหรือรับสินค้าในหน้านี้</p></div></div>`}</div>`;
 }
 function content(){
  const cat=find(state.category);
  return `<div class="ss-shop-header"><div class="ss-shop-header-label">${ico('shop')}<div><span class="ss-shop-eyebrow">Survival Summoner</span><h2 id="ss-shop-title">ร้านค้า</h2></div></div><button type="button" class="ss-shop-close" aria-label="ปิดร้านค้า" data-shop-close>${ico('close')}</button></div>
   <div class="ss-shop-nav" role="group" aria-label="หมวดหมู่ร้านค้า">${categories.map(button).join('')}</div>
   ${art(cat)}
   <section class="ss-shop-selection" aria-label="หมวดย่อยและรายการสินค้า">${subbuttons(cat)}${body(cat)}</section>
   <div class="ss-shop-foot"><span></span><b>หอการค้าแห่งล็อบบี้</b><span></span></div>`;
 }
 function restoreFocus(){const f=returnFocus;returnFocus=null;if(f&&f.isConnected)try{f.focus({preventScroll:true})}catch(_){}}
 function close(){if(!getRoot())return false;try{G.closeSheet()}finally{restoreFocus()}return true}
 function view(){
  const root=getRoot();if(!root)return false;
  root.innerHTML=content();return true;
 }
 function change(catId,subId,source){
  if(!getRoot()||shell()?.hidden)return false;
  if(catId!==undefined){
   if(!categories.some(c=>c.id===catId))return false;
   state={category:catId,sub:'all'};
  }else{
   const cat=find(state.category);if(![allConfirmed,...cat.subs].some(s=>s.id===subId))return false;
   state={category:state.category,sub:subId};
  }
  const r=getRoot(),outer=r.parentElement,y=outer.scrollTop;
  view();outer.scrollTop=catId===undefined?y:0;
  const selector=catId!==undefined?`.ss-shop-tab[data-shop-cat="${catId}"]`:`[data-shop-sub="${subId}"]`;
  try{r.querySelector(selector)?.focus({preventScroll:true})}catch(_){}
  return true;
 }
 function open(id='featured'){
  if(typeof G.openSheet!=='function'||!shell())return false;
  state={category:find(id).id,sub:'all'};
  returnFocus=D.activeElement;
  G.openSheet('<section id="ss-shop" role="dialog" aria-modal="true" aria-labelledby="ss-shop-title" tabindex="-1"></section>');
  const root=getRoot();if(!root)return false;
  root.addEventListener('click',e=>{
    const btn=e.target.closest('button');if(!btn||!root.contains(btn))return;
    if(btn.hasAttribute('data-shop-close'))close();
    else if(btn.dataset.shopCat!==undefined)change(btn.dataset.shopCat,undefined,btn);
    else if(btn.dataset.shopSub!==undefined)change(undefined,btn.dataset.shopSub,btn);
  });
  root.addEventListener('keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return}
   if(e.key!=='Tab')return;
   const buttons=[...root.querySelectorAll('button:not(:disabled)')];
   if(!buttons.length)return;
   const first=buttons[0],last=buttons[buttons.length-1];
   if(e.shiftKey&&(D.activeElement===first||D.activeElement===root)){e.preventDefault();last.focus()}
   else if(!e.shiftKey&&D.activeElement===last){e.preventDefault();first.focus()}
  });
  view();try{root.focus({preventScroll:true})}catch(_){}
  return true;
 }
 G.SSShop=Object.freeze({open,close,categories,status:()=>Object.freeze({...state,products:products.length})});
})();
