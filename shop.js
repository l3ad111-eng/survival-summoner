/* Survival Summoner — Showroom: apparel, supplies, tickets and materials. Presentation only.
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
   ['hero','ฮีโร่','Hero'],['weapon','อาวุธ','Weapon'],['armor','เกราะ','Armor'],['accessory','ประดับ','Accessory'],['pet','สัตว์เลี้ยง','Pet'],['rune','รูน','Rune'],['aura','ออร่า','Aura']]),
  category('supplies',['ของใช้','Supplies'],'potion',['เสบียง ยา และไอเท็มใช้สอย','Food, medicine and consumables.'],[
   ['potion','ยา','Potions'],['bufffood','อาหารบัฟ','Buff food'],['daily','เครื่องดื่มประจำวัน','Daily drinks'],['tavern','เครื่องดื่มโรงเตี๊ยม','Tavern drinks'],['general','ของใช้ฮีโร่','Hero items'],['boxes','หีบและกล่อง','Chests & boxes']]),
  category('materials',['วัสดุ','Materials'],'resource',['วัสดุและทรัพยากรสำหรับการพัฒนา','Materials and resources for progression.'],[
   ['ore','แร่และโลหะ','Ores'],['craft','วัสดุช่าง','Crafting'],['part','มอนสเตอร์','Monster parts'],['herb','ปรุงยา','Alchemy'],['ing','วัตถุดิบอาหาร','Ingredients'],['upgrade','ผลึกเสริมพลัง','Enhancement'],['farm','ฟาร์ม','Farm'],['fishing','ตกปลา','Fishing'],['other','ทรัพยากรอื่น','Other']]),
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
 const stockCategories=new Set(['summon','supplies','materials']);
 const stock=()=>Array.isArray(G.SSShopInventory?.items)?G.SSShopInventory.items:[];
 const itemGrades=['F','E','D','C','B','A','S','SS','SSS','SSS+','EX','Epic','Legendary'];
 const gradeDisplay=g=>g==='Epic'?t('มหากาพย์','Epic'):g==='Legendary'?t('ตำนาน','Legendary'):g;
 const itemGradeColor=Object.freeze({'F':'#9a9a9a','E':'#bd9060','D':'#65bd76','C':'#559cff','B':'#bb76ff','A':'#ffb447','S':'#ff6666','SS':'#ef62a8','SSS':'#46dacc','SSS+':'#ffcf5e','EX':'#ff8ae3','Epic':'#ff8a2a','Legendary':'#ffd24a'});
 const kindNames={
  hero:['ฮีโร่','Hero'],weapon:['อาวุธ','Weapon'],armor:['เกราะ','Armor'],accessory:['เครื่องประดับ','Accessory'],pet:['สัตว์เลี้ยง','Pet'],rune:['รูน','Rune'],aura:['ออร่า','Aura'],
  hp:['ฟื้น HP','HP restoration'],mp:['ฟื้นมานา','Mana restoration'],remedy:['รักษาสถานะ','Status remedies'],boost:['ยาเพิ่มพลัง','Boost potions'],revive:['คืนชีพ','Resurrection'],appearance:['เปลี่ยนรูปลักษณ์','Customization'],enhance:['ฝึกฝนฮีโร่','Hero training'],travel:['เสบียงหอคอย','Tower supplies'],bufffood:['อาหารบัฟ','Buff meals'],food:['อาหารประจำวัน','Daily food'],drink:['เครื่องดื่ม','Daily drinks'],alcohol:['เครื่องดื่มโรงเตี๊ยม','Tavern drinks'],snack:['ของว่าง','Snacks'],chest:['หีบสมบัติ','Treasure chests'],box:['กล่องสุ่ม','Random boxes'],
  ore:['แร่และโลหะ','Ore & metal'],craft:['วัสดุช่าง','Craft material'],part:['ชิ้นส่วนมอนสเตอร์','Monster part'],herb:['วัตถุดิบปรุงยา','Alchemy ingredient'],ing:['วัตถุดิบอาหาร','Food ingredient'],upgrade:['ผลึกเสริมพลัง','Enhancement crystal'],seed:['เมล็ดพันธุ์','Seeds'],feed:['อาหารสัตว์','Animal feed'],waterbag:['น้ำรดพืช','Watering supplies'],fertilizer:['ปุ๋ย','Fertilizer'],bait:['เหยื่อตกปลา','Fishing bait'],junk:['ขยะจากท้องปลา','Fishing debris'],resource:['ทรัพยากร','Resource']
 };
 const effectNames={hp:['HP','HP'],patk:['โจมตีกายภาพ','Physical ATK'],matk:['โจมตีเวท','Magic ATK'],pdef:['ป้องกันกายภาพ','Physical DEF'],mdef:['ป้องกันเวท','Magic DEF'],atk:['พลังต่อสู้','Combat power'],prod:['ผลผลิต','Production'],spd:['ความเร็วงาน','Work speed'],surv:['โอกาสรอด','Survival chance'],xp:['EXP ที่ได้','EXP gain'],loy:['ภักดี/รอบ','Loyalty / tick']};
 const kindText=k=>L(kindNames[k]||['ของใช้','Item']);
 const findStock=id=>stock().find(x=>x.id===id);
 const stockIn=cat=>stock().filter(x=>x.category===cat);
 const availableKinds=(cat,sub)=>[...new Set(stockIn(cat).filter(x=>sub==='all'||x.subcategory===sub).map(x=>x.kind))];
 const stockGrades=(cat,sub)=>itemGrades.filter(g=>stockIn(cat).some(x=>x.grade===g&&(sub==='all'||x.subcategory===sub)));
 const countSub=(cat,id)=>cat==='fashion'?(id==='sets'?allSets().length:id==='all'?allItems().length:allItems().filter(x=>x.slot===slotOfSub[id]).length):stockIn(cat).filter(x=>id==='all'||x.subcategory===id).length;

 const catalogue=()=>G.SSFashionCatalog||{};
 const allItems=()=>Array.isArray(catalogue().items)?catalogue().items:[];
 const allSets=()=>Array.isArray(catalogue().sets)?catalogue().sets:[];
 const findItem=id=>allItems().find(i=>i.id===id);
 const findSet=id=>allSets().find(s=>s.id===id);
 const find=(id)=>categories.find(c=>c.id===id)||categories[0];
 const allConfirmed=Object.freeze({id:'all',label:'ทั้งหมด',name:['ทั้งหมด','All']});
 const defaultSub=cat=>cat==='fashion'?'sets':'all';
 const sublist=cat=>cat.id==='fashion'?cat.subs:[allConfirmed,...cat.subs];
 const initState=category=>({category,sub:defaultSub(category),grade:'all',set:'all',family:'all',kind:'all',query:'',page:0,detail:null,parentSet:null});
 let state=initState('featured'),returnFocus=null,langWatch=null,history=[];
 const getRoot=()=>D.querySelector('#ss-shop');
 const shell=()=>D.getElementById('sheet');
 const assetRoot=new URL('.',D.currentScript.src);
 const ASSET_REV='29228';
 function assetURL(path){
  if(typeof path!=='string'||!/^assets\/(?:fashion|shop|items|hero-customization)\/[a-z0-9_./-]+\.(?:webp|png|svg)$/i.test(path)||path.includes('..'))return '';
  const u=new URL(path,assetRoot);u.searchParams.set('v',ASSET_REV);return u.href;
 }
 const banner=assetURL('assets/shop/fashion-banner.webp');
 const fallbackIcon='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" shape-rendering="crispEdges"><path fill="#201929" d="M3 3h58v58H3z"/><path fill="#a78255" d="M3 3h58v3H3zM3 58h58v3H3zM3 6h3v52H3zM58 6h3v52h-3z"/><path fill="#ddb573" d="M20 18h24v5h4v5H16v-5h4zM16 30h32v19H16z"/><path fill="#4d3b31" d="M26 25h12v6H26zM28 33h8v8h-8z"/></svg>');
 function imgError(e){const im=e.target;if(!(im instanceof HTMLImageElement)||!im.closest('#ss-shop'))return;if(im.dataset.shopFallback)return;im.dataset.shopFallback='1';im.src=fallbackIcon;}

 const itemName=i=>english()?(i.nameEn||i.name):i.name;
 const setName=s=>english()?(s.title||s.name):s.name;
 const closed=()=>t('ยังไม่เปิดจำหน่าย','Not for sale');
 const ticketLabel=()=>t('แลกด้วยตั๋ว','Ticket exchange');
 const ticketKind=(kind,grade)=>G.SSFW41?.ticketTypes.find(x=>x.kind===kind&&x.grade===grade);
 function ticketName(x){return english()?x?.en||'':x?.name||''}
 function ticketWallet(){const W=G.SSFW41,bal=W?.balances();if(!W)return '';const rows=['set','weapon'].map(kind=>'<div class="ss-ticket42-wallet-row"><h4>'+t(kind==='set'?'ตั๋วชุดแฟชั่น':'ตั๋วสกินอาวุธ',kind==='set'?'Set tickets':'Weapon-skin tickets')+'</h4><div class="ss-ticket42-balances">'+W.ticketTypes.filter(x=>x.kind===kind).map(x=>'<div class="ss-ticket42-balance '+gradeClass(x.grade)+'">'+W.ticketIcon(x.key)+'<small>'+esc(x.grade)+'</small><b>'+(bal?Number(bal[x.key]||0).toLocaleString('en-US'):'—')+'</b></div>').join('')+'</div></div>').join('');
  return '<details class="ss-ticket42-wallet"><summary>'+t('ตั๋วของฉัน','My exchange tickets')+' · '+(bal?W.ticketTotal(bal).toLocaleString('en-US')+' '+t('ใบ','tickets'):t('ยังไม่ตรวจยอด','Not synced'))+'</summary><p>'+t('รับตั๋วจากแอดมินเท่านั้น ไม่มีการซื้อตั๋วในร้านค้า','Tickets are issued only by administrators. Tickets are not sold in the shop.')+'</p>'+rows+'<button type="button" class="btn g s" data-shop-ticket-refresh>'+t('ตรวจยอดตั๋ว','Refresh balance')+'</button></details>'
 }
 // Confirm only the committed server receipt; keep it visible until dismissed.
 function exchangeReceipt(kind,item,r){
  if(!r||r.ok!==true||!Number.isSafeInteger(r.count)||r.count<1||!Array.isArray(r.received)||r.received.length!==r.count||r.spent!==1)return;
  const W=G.SSFW41,tk=W?.ticketTypes.find(x=>x.key===r.ticketType);if(!tk)return;
  const name=kind==='set'?setName(item):itemName(item),rows=r.received.map(id=>findItem(id)).filter(Boolean);if(rows.length!==r.count)return;
  D.getElementById('ss-shop-receipt43')?.remove();
  const restore=D.activeElement,box=D.createElement('div');box.id='ss-shop-receipt43';box.setAttribute('role','alertdialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','ss-shop-receipt-title43');box.setAttribute('data-no-i18n','1');
  box.innerHTML='<div class="ss-shop-receipt-card43"><div class="ss-shop-receipt-check43" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M5 16l7 7L27 8" fill="none" stroke="currentColor" stroke-width="4"/></svg></div><h2 id="ss-shop-receipt-title43">'+t('แลกเปลี่ยนสำเร็จ','Exchange successful')+'</h2><p>'+t('ได้รับ','Received')+' <strong>'+esc(name)+'</strong></p><div class="ss-shop-receipt-qty43">'+t('จำนวน','Quantity')+' <b>'+r.count+'</b> '+t('ชิ้น','pieces')+'</div><div class="ss-shop-receipt-items43">'+rows.map(i=>'<div>'+image(i.icon,itemName(i))+'<span>'+esc(itemName(i))+'</span><b>×1</b></div>').join('')+'</div><p class="ss-shop-receipt-cost43">'+W.ticketIcon(tk.key)+'<span>'+t('ใช้','Spent')+' '+esc(ticketName(tk))+' ×1<br>'+t('คงเหลือ','Remaining')+' '+Number(r.tickets?.[tk.key]||0)+' '+t('ใบ','tickets')+'</span></p><button type="button" class="btn">'+t('ตกลง','OK')+'</button></div>';
  const close=()=>{box.remove();if(restore?.isConnected)restore.focus()};box.querySelector('button').onclick=close;
  box.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close()}else if(e.key==='Tab'){e.preventDefault();box.querySelector('button').focus()}});
  D.body.append(box);box.querySelector('button').focus();
 }
 function exchangePanel(kind,item){const W=G.SSFW41,tk=ticketKind(kind,item.grade);if(!W||!tk)return '';const bal=W.balances(),ids=kind==='set'?allItems().filter(i=>i.setId===item.id&&i.slot!=='weapon').map(i=>i.id):[item.id],missing=ids.filter(x=>!W.owns(x)).length,count=bal?Number(bal[tk.key]||0):0,ok=!!bal&&count>=1&&missing>0;
 const explain=kind==='set'?t('ได้รับทุกชิ้นส่วนของชุด ('+ids.length+' ชิ้น) ไม่รวมสกินอาวุธ ซึ่งใช้ตั๋วอาวุธแยก','Includes all '+ids.length+' outfit pieces, excluding weapon skins. Weapon skins use a separate ticket.'):t('ได้รับสกินอาวุธที่เลือก 1 ชิ้น','Receive this single weapon skin.');
 const stateText=!bal?t('ตรวจยอดตั๋วก่อน','Sync your ticket balance'):missing===0?t('มีครบแล้ว ไม่หักตั๋ว','Already owned · no ticket charged'):count<1?t('ตั๋วไม่พอ','Not enough tickets'):t('แลกด้วยตั๋ว 1 ใบ','Exchange for 1 ticket');
 return '<div class="ss-ticket42-exchange '+gradeClass(item.grade)+'"><div class="ss-ticket42-price">'+W.ticketIcon(tk.key)+'<div><small>'+t('ราคาด้วยตั๋วเท่านั้น','Ticket-only price')+'</small><strong>'+esc(ticketName(tk))+' ×1</strong></div></div><p>'+esc(explain)+'</p><div class="ss-ticket42-meta"><span>'+t('คงเหลือ','Balance')+' <b>'+(bal?count.toLocaleString('en-US'):'—')+'</b></span><span>'+t('ยังไม่มี','Missing')+' <b>'+missing+'/'+ids.length+'</b></span></div><button type="button" class="btn ss-ticket42-pay" data-shop-exchange="'+kind+'" data-shop-target="'+esc(item.id)+'" '+(ok?'':'disabled')+'>'+esc(stateText)+'</button>'+(!bal?'<button type="button" class="btn g s" data-shop-ticket-refresh>'+t('ตรวจยอดตั๋ว','Refresh balance')+'</button>':'')+'</div>'
 }
 function onFashionHydrated(){const root=getRoot();if(state.category!=='fashion'||!root?.isConnected)return;const snap=scrollSnapshot(),open=root.querySelector('.ss-ticket42-wallet')?.open,active=D.activeElement,query=active?.matches?.('[data-shop-query]')&&root.contains(active)?[active.selectionStart,active.selectionEnd]:null;view();if(open){const w=root.querySelector('.ss-ticket42-wallet');if(w)w.open=true}restoreScroll(snap);if(query){const input=root.querySelector('[data-shop-query]');try{input?.focus({preventScroll:true});input?.setSelectionRange(...query)}catch(_){}}}
 function syncTickets(){const W=G.SSFW41;if(!W||state.category!=='fashion')return;W.sync(true)}

 function labelForSlot(i){return i.slot==='weapon'?(familyLabels[i.family]?L(familyLabels[i.family]):L(slots.weapon)):L(slots[i.slot]||['ชิ้นแฟชั่น','Fashion piece'])}
 function button(cat){
  const active=state.category===cat.id;
  return `<button type="button" class="ss-shop-tab" data-shop-cat="${cat.id}" aria-pressed="${active}" aria-label="${esc(L(cat.name))}">${ico(cat.icon)}<span>${esc(L(cat.name))}${stockCategories.has(cat.id)?`<small class="ss-shop-cat-count">${stockIn(cat.id).length}</small>`:''}</span></button>`
 }
 function subbuttons(cat){
  if(!cat.subs.length)return '';
  return `<div class="ss-shop-subtabs ${cat.id==='fashion'?'ss-fc-subtabs':stockCategories.has(cat.id)?'ss-stock-subtabs':''}" role="group" aria-label="${t('หมวดย่อย','Subcategories')}">${sublist(cat).map(s=>`<button type="button" data-shop-sub="${s.id}" aria-pressed="${state.sub===s.id}">${esc(L(s.name))}${(cat.id==='fashion'||stockCategories.has(cat.id))?`<small class="ss-stock-subcount">${countSub(cat.id,s.id)}</small>`:''}</button>`).join('')}</div>`;
 }
 function art(cat){
  if(cat.id==='featured'){
   return `<figure class="ss-shop-banner ss-shop-fashion"><img draggable="false" src="${esc(banner)}" width="1536" height="864" alt="${t('แฟชั่นในหอคอยเวทมนตร์','Fashion in the enchanted tower')}" decoding="async" loading="eager"><figcaption><div><span class="ss-shop-eyebrow">${t('หอเสื้อคลุมแห่งดวงดาว','Astral Wardrobe')}</span><b>${t('คอลเล็กชันแฟชั่น','Fashion collections')}</b><small>${allSets().length} ${t('เซ็ต · แลกด้วยตั๋ว','sets · Ticket exchange')}</small></div><button type="button" data-shop-cat="fashion" class="ss-shop-banner-btn">${t('ดูแฟชั่น','View fashion')} ${ico('arrow')}</button></figcaption></figure>`;
  }
  if(cat.id==='fashion'){
   return `<section class="ss-fc-intro"><div class="ss-fc-crest">${ico('fashion')}</div><div class="ss-fc-intro-copy"><span class="ss-shop-eyebrow">${t('หอเสื้อคลุมแห่งดวงดาว','Astral Wardrobe')}</span><h3>${t('หอแลกแฟชั่น','Fashion Exchange')}</h3><span>${allSets().length} ${t('เซ็ต','sets')} · ${allItems().length.toLocaleString('en-US')} ${t('ชิ้น','pieces')}</span></div><span class="ss-fc-lock-note">${ico('ticket')}${ticketLabel()}</span></section>`;
  }
  if(stockCategories.has(cat.id)){
   return `<section class="ss-fc-intro ss-stock-intro ss-stock-${cat.id}"><div class="ss-fc-crest">${ico(cat.icon)}</div><div class="ss-fc-intro-copy"><span class="ss-shop-eyebrow">${t('หอการค้า · คลังตัวอย่าง','Trade Hall · Showroom')}</span><h3>${esc(L(cat.name))}</h3><span>${stockIn(cat.id).length.toLocaleString('en-US')} ${t('รายการ · จัดแสดงเท่านั้น','items · Display only')}</span></div><span class="ss-fc-lock-note">${ico('lock')}${closed()}</span></section>`;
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
   return `<div class="ss-shop-stock"><div class="ss-shop-stockhead"><h3>${esc(title)}</h3><span>${allSets().length} ${t('เซ็ต','sets')}</span></div><div class="ss-fc-feature-grid">${grades.map(g=>`<button type="button" class="ss-fc-feature ${gradeClass(g)}" data-shop-feature="${esc(g)}">${ico('star')}<span><b>${esc(g)}</b><small>${counts[g]} ${t('เซ็ต','sets')}</small></span>${ico('arrow')}</button>`).join('')}</div><div class="ss-stock-feature-grid">${categories.filter(c=>stockCategories.has(c.id)).map(c=>`<button type="button" class="ss-stock-feature" data-shop-cat="${c.id}">${ico(c.icon)}<span><b>${esc(L(c.name))}</b><small>${stockIn(c.id).length} ${t('รายการ','items')}</small></span>${ico('arrow')}</button>`).join('')}</div><p class="ss-fc-notice">${ico('lock')}${t('แฟชั่นแลกด้วยตั๋วจากแอดมินเท่านั้น สินค้าอื่นยังจัดแสดง','Fashion is exchanged with administrator-issued tickets. Other items are display only.')}</p></div>`;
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
  const src=assetURL(path)||fallbackIcon;
  return `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}" width="64" height="64" draggable="false" decoding="async" loading="eager">`;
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
    <div class="ss-fc-card-bottom"><span>${t('ดูเซ็ต · 1 ตั๋ว','View set · 1 ticket')}</span>${ico('ticket')}</div></button>`;
  }
  return `<button type="button" class="ss-fc-card ss-fc-item-card ${grade}" data-shop-detail-item="${esc(item.id)}" aria-label="${esc(name)}">
   <div class="ss-fc-card-art ss-fc-piece-art">${image(item.icon,'','ss-fc-item-img')}${gradeBadge(item.grade)}</div>
   <div class="ss-fc-card-copy"><strong>${esc(name)}</strong><small>${esc(labelForSlot(item))}</small><span class="ss-fc-mini-stat">${Object.entries(item.bonus||{}).map(([k,v])=>`<span>${esc({hp:'HP',patk:'P.ATK',matk:'M.ATK',pdef:'P.DEF',mdef:'M.DEF'}[k]||k)} ${pct(v)}</span>`).join('')}</span></div>
   <div class="ss-fc-card-bottom"><span>${item.slot==='weapon'?t('1 ตั๋วสกิน','1 skin ticket'):t('ดูรายละเอียด','Details')}</span>${ico(item.slot==='weapon'?'ticket':'lock')}</div></button>`;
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
   <div class="ss-fc-detail-art">${setArt(s,true)}</div><div class="ss-fc-detail-title">${gradeBadge(s.grade)}<h3>${esc(setName(s))}</h3><span>${pieces.filter(i=>i.slot!=='weapon').length} ${t('ชิ้นชุด','outfit pieces')} · ${pieces.filter(i=>i.slot==='weapon').length} ${t('สกินอาวุธแยก','separate skins')}</span></div></div>${exchangePanel('set',s)}
   <div class="ss-fc-statbox"><h4>${t('โบนัสสวมครบเซ็ต','Complete-set bonus')} · ${s.setPieces} / ${s.setPieces}</h4>${statChips(s.setBonus)}<small>${t('เพิ่มจากโบนัสแต่ละชิ้น เมื่อสวมครบเซ็ตเดียวกัน','Added to individual bonuses when all slots of this set are equipped.')}</small></div>
   ${Object.keys(slots).filter(slot=>pieces.some(i=>i.slot===slot)).map(slot=>`<section class="ss-fc-slot-group"><h4>${esc(L(slots[slot]))} <span>${pieces.filter(i=>i.slot===slot).length}</span></h4><div class="ss-fc-grid">${pieces.filter(i=>i.slot===slot).map(i=>card(i,false)).join('')}</div></section>`).join('')}</section>`;
 }
 function pieceDetail(i){
  const s=findSet(i.setId),g=gradeClass(i.grade);
  return `<section class="ss-fc-detail ${g}"><button type="button" class="ss-fc-back" data-shop-detail-back>${ico('back')}${t('ย้อนกลับ','Back')}</button>
  <div class="ss-fc-detail-hero"><div class="ss-fc-detail-art ss-fc-piece-detail-art">${image(i.icon, itemName(i))}${i.alternateIcon?image(i.alternateIcon,t('รูปแบบเพิ่มเติม','Alternate appearance')):''}</div><div class="ss-fc-detail-title">${gradeBadge(i.grade)}<h3>${esc(itemName(i))}</h3><span>${esc(labelForSlot(i))}${i.femaleOnly?' · '+t('หญิงเท่านั้น','Female only'):''}</span></div></div>${i.slot==='weapon'?exchangePanel('weapon',i):''}
  <div class="ss-fc-statbox"><h4>${t('โบนัสรายชิ้น','Individual bonus')}</h4>${statChips(i.bonus)}<span class="ss-fc-rune">${t('ช่องใส่รูน','Rune slots')}: <b>${Number(i.runeSlots)||0}</b></span>${i.slot==='weapon'?`<small>${t('ต้องตรงกับประเภทอาวุธที่ฮีโร่สวมใส่','Requires the matching equipped weapon type.')}</small>`:''}</div>
  ${s?`<div class="ss-fc-statbox"><h4>${t('โบนัสครบเซ็ต','Complete-set bonus')} · ${s.setPieces} / ${s.setPieces}</h4>${statChips(s.setBonus)}<button type="button" data-shop-detail-set="${esc(s.id)}" class="ss-fc-related">${t('ดูเซ็ต','View set')}: ${esc(setName(s))} ${ico('arrow')}</button></div>`:''}
  ${i.slot==='weapon'?'':'<div class="ss-fc-detail-note">'+t('ชิ้นนี้รับพร้อมตั๋วแลกชุดแฟชั่น','Included with the set ticket')+'</div>'}</section>`;
 }
 function fashionBody(){
  if(state.detail?.type==='set'){
   const s=findSet(state.detail.id);if(s)return setDetail(s);
  }else if(state.detail?.type==='item'){
   const i=findItem(state.detail.id);if(i)return pieceDetail(i);
  }
  return `${ticketWallet()}${filters()}<div class="ss-shop-stock" id="ss-fc-results" role="region" aria-label="${t('แฟชั่นที่จัดแสดง','Fashion gallery')}">${results()}</div><p class="ss-fc-notice">${ico('lock')}${t('ชุดและสกินแลกด้วยตั๋วตรงเกรดเท่านั้น ไม่มีการซื้อด้วยเงินหรือเพชร','Sets and skins require matching tickets. No purchases with gold or gems.')}</p>`;
 }
 function stockFiltered(){
  const q=state.query.trim().toLowerCase();
  return stockIn(state.category).filter(i=>(state.sub==='all'||i.subcategory===state.sub)&&(state.grade==='all'||i.grade===state.grade)&&(state.kind==='all'||i.kind===state.kind)&&(!q||[i.name,i.nameEn,i.key,i.grade,kindText(i.kind),i.desc,i.descEn].some(v=>matches(v,q))));
 }
 function stockFilters(){
  const kinds=availableKinds(state.category,state.sub),g=stockGrades(state.category,state.sub);
  return `<div class="ss-fc-filters ss-stock-filters"><label class="ss-fc-field ss-fc-search"><span>${t('ค้นหาสินค้า','Search items')}</span><input type="search" data-shop-query value="${esc(state.query)}" maxlength="100" placeholder="${t('ชื่อไอเท็ม เกรด หรือประเภท','Item name, grade or type')}" autocomplete="off" enterkeyhint="search"></label>${(kinds.length>1||g.length)?`<div class="ss-fc-filterrow">${kinds.length>1?selectField('kind',t('ประเภท','Type'),[['all',t('ทุกประเภท','All types')],...kinds.map(k=>[k,kindText(k)])]):''}${g.length?selectField('grade',t('เกรด','Grade'),[['all',t('ทุกเกรด','All grades')],...g.map(v=>[v,gradeDisplay(v)])]):''}</div>`:''}<div class="ss-fc-filter-bottom"><span>${t('ข้อมูลจากไอเท็มในเกม','Native game item catalogue')}</span><button type="button" data-shop-clear>${t('ล้างตัวกรอง','Clear filters')}</button></div></div>`;
 }
 function stockGrade(i){return itemGradeColor[i.grade]||({summon:'#dcb276',supplies:'#8ec6a1',materials:'#9fb6d8'})[i.category]||'#a8a8a8'}
 function stockBadge(i){return `<span class="ss-fc-grade ss-stock-badge">${esc(i.grade?gradeDisplay(i.grade):kindText(i.kind))}</span>`}
 function stockCard(i){
  const summary=english()?(i.shortEn||i.descEn||''):(i.short||i.desc||'');
  return `<button type="button" class="ss-fc-card ss-stock-card" style="--fc-grade:${stockGrade(i)};--fc-shadow:#a98a4524" data-shop-detail-stock="${esc(i.id)}" aria-label="${esc(itemName(i))}"><div class="ss-fc-card-art ss-stock-card-art">${image(i.icon,'','ss-stock-item-img')}${stockBadge(i)}</div><div class="ss-fc-card-copy"><strong>${esc(itemName(i))}</strong><small>${esc(kindText(i.kind))}</small>${summary?`<span class="ss-stock-summary">${esc(summary)}</span>`:''}</div><div class="ss-fc-card-bottom"><span>${t('ดูรายละเอียด','Details')}</span>${ico('lock')}</div></button>`;
 }
 function stockResults(){
  const list=stockFiltered(),n=list.length,max=Math.max(0,Math.ceil(n/PAGE)-1);
  state.page=Math.max(0,Math.min(max,state.page));const start=state.page*PAGE;
  return `<div class="ss-shop-stockhead"><h3>${t('สินค้าที่จัดแสดง','Showroom items')}</h3><span aria-live="polite">${n.toLocaleString('en-US')} ${t('รายการ','items')}</span></div>${n?`${pager(n,start,max,true)}<div class="ss-fc-grid ss-stock-grid" data-shop-grid>${list.slice(start,start+PAGE).map(stockCard).join('')}</div>${pager(n,start,max)}`:empty(t('ไม่พบสินค้า','No items found'),t('ลองเปลี่ยนคำค้นหาหรือตัวกรอง','Try another search or filter.'))}`;
 }
 function fmt(v){return Number(v).toLocaleString('en-US',{maximumFractionDigits:2})}
 function effects(row){return Object.entries(row||{}).map(([k,v])=>`<span class="${v<0?'ss-stock-negative':'ss-stock-positive'}">${esc(L(effectNames[k]||[k,k]))} ${v>0?'+':''}${fmt(v)}${k==='loy'?'':'%'}</span>`).join('')}
 function qualityTable(i){
  if(!Array.isArray(i.qualities)||!i.qualities.length)return '';
  return `<div class="ss-fc-statbox ss-stock-quality"><h4>${t('คุณภาพและผลบัฟ','Quality & buff effects')}</h4><div class="ss-stock-quality-list">${i.qualities.map(q=>`<div class="ss-stock-quality-row"><div><b style="color:${/^#[0-9a-f]{6}$/i.test(q.color)?q.color:'#ddd'}">${esc(english()?q.nameEn:q.name)}</b><small>${fmt(q.duration)} ${t('วันในเกม','in-game days')}</small></div><div class="ss-stock-quality-effects">${effects(q.effects)||'—'}</div></div>`).join('')}</div><small>${t('ร้านค้านำเสนอเฉพาะมหากาพย์และตำนานตามค่าจริงในเกม','Only Epic and Legendary quality meals are shown, with native values.')}</small></div>`;
 }
 function recipe(i){
  if(!Array.isArray(i.recipe)||!i.recipe.length)return '';
  return `<div class="ss-fc-statbox"><h4>${t('วัตถุดิบตามสูตรเกม','Native recipe ingredients')}</h4><div class="ss-stock-recipe">${i.recipe.map(r=>{const m=findStock(r.id);return `<div class="ss-stock-ingredient">${m?image(m.icon,'','ss-stock-small-img'):ico('resource')}<span>${esc(m?itemName(m):(english()?r.nameEn:r.name))}</span><b>×${fmt(r.n)}</b></div>`}).join('')}</div></div>`;
 }
 function metadata(i){const lines=[];
  if(Number.isFinite(i.durationHours))lines.push([t(i.kind==='food'?'ระยะอิ่ม':'ระยะที่ดับกระหาย',i.kind==='food'?'Satiety duration':'Hydration duration'),fmt(i.durationHours)+' '+t('ชั่วโมง','hours')]);
  if(Number.isFinite(i.happiness))lines.push([t('ความสุข','Happiness'),(i.happiness>0?'+':'')+fmt(i.happiness)]);
  if(i.kind==='snack'&&Number.isFinite(i.snackBonus))lines.push([t('ความสุขเพิ่มเมื่อทานคู่เครื่องดื่ม','Additional happiness with a drink'),'+'+fmt(i.snackBonus)]);
  if(Number.isFinite(i.restorePct))lines.push([t('อัตราฟื้นฟู','Restoration'),fmt(i.restorePct)+'%']);
  if(Number.isFinite(i.threshold))lines.push([t('ฮีโร่ใช้เองเมื่อค่าต่ำกว่า','Automatic use below'),fmt(i.threshold)+'%']);
  if(Number.isFinite(i.infirmaryLevel))lines.push([t('ระดับโบสถ์สำหรับปรุง','Church level for brewing'),'Lv. '+fmt(i.infirmaryLevel)+'+']);
  if(i.cabinet)lines.push([t('ตู้สุ่มที่รองรับ','Compatible cabinet'),kindText(i.cabinet)]);
  if(Number.isFinite(i.draws))lines.push([t('จำนวนครั้งต่อตั๋ว','Draws per ticket'),fmt(i.draws)]);
  if(!lines.length)return '';
  return `<div class="ss-fc-statbox"><h4>${t('รายละเอียดการใช้งาน','Usage details')}</h4><dl class="ss-stock-meta">${lines.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>`;
 }
 function stockDetail(i){
  const desc=english()?i.descEn:i.desc,source=english()?i.sourceEn:i.source;
  return `<section class="ss-fc-detail ss-stock-detail" style="--fc-grade:${stockGrade(i)};--fc-shadow:#a98a4524"><button type="button" class="ss-fc-back" data-shop-detail-back>${ico('back')}${t('ย้อนกลับ','Back')}</button><div class="ss-fc-detail-hero"><div class="ss-fc-detail-art ss-stock-detail-art">${image(i.icon,itemName(i),'ss-stock-large-img')}</div><div class="ss-fc-detail-title">${stockBadge(i)}<h3>${esc(itemName(i))}</h3><span>${esc(kindText(i.kind))}</span></div></div><div class="ss-fc-statbox"><h4>${t('คำอธิบาย','Description')}</h4><p class="ss-stock-desc">${esc(desc||t('ข้อมูลตามรายการไอเท็มในเกม','Native game item.'))}</p></div>${metadata(i)}${qualityTable(i)}${recipe(i)}${source?`<div class="ss-fc-statbox"><h4>${t('แหล่งที่เกมระบุไว้','Source listed in game')}</h4><p class="ss-stock-desc">${esc(source)}</p></div>`:''}<div class="ss-fc-detail-note">${ico('lock')}${closed()} · ${t('จัดแสดงเท่านั้น','Display only')}</div></section>`;
 }
 function stockBody(){
  if(state.detail?.type==='stock'){const i=findStock(state.detail.id);if(i)return stockDetail(i);}
  return `${stockFilters()}<div class="ss-shop-stock" id="ss-fc-results" role="region" aria-label="${t('สินค้าที่จัดแสดง','Showroom items')}">${stockResults()}</div><p class="ss-fc-notice">${ico('lock')}${t('จัดแสดงเท่านั้น ยังไม่มีการขายหรือรับไอเท็มในร้านค้า','Display only. Nothing can be purchased or claimed here.')}</p>`;
 }
 function content(){
  const cat=find(state.category);
  return `<div class="ss-shop-header"><div class="ss-shop-header-label">${ico('shop')}<div><span class="ss-shop-eyebrow">Survival Summoner</span><h2 id="ss-shop-title">${t('ร้านค้า','Store')}</h2></div></div><button type="button" class="ss-shop-close" aria-label="${t('ปิดร้านค้า','Close store')}" data-shop-close>${ico('close')}</button></div>
   <div class="ss-shop-nav" role="group" aria-label="${t('หมวดหมู่ร้านค้า','Store categories')}">${categories.map(button).join('')}</div>
   ${art(cat)}
   <section class="ss-shop-selection" aria-label="${t('หมวดย่อยและรายการสินค้า','Subcategories and inventory')}">${subbuttons(cat)}${cat.id==='fashion'?fashionBody():stockCategories.has(cat.id)?stockBody():otherBody(cat)}</section>
   <div class="ss-shop-foot"><span></span><b>${t('หอการค้าแห่งล็อบบี้','Lobby Trade Hall')}</b><span></span></div>`;
 }
 function restoreFocus(){const f=returnFocus;returnFocus=null;if(f&&f.isConnected)try{f.focus({preventScroll:true})}catch(_){}}
 function close(){if(!getRoot())return false;try{langWatch?.disconnect();langWatch=null;G.closeSheet()}finally{restoreFocus()}return true}
 function view(){const root=getRoot();if(!root)return false;root.innerHTML=content();return true}
 function viewResults(){
  const el=getRoot()?.querySelector('#ss-fc-results');if(el)el.innerHTML=state.category==='fashion'?results():stockResults();
 }
 function focus(selector){try{getRoot()?.querySelector(selector)?.focus({preventScroll:true})}catch(_){}}
 function toResults(grid=false){const r=getRoot(),o=r?.parentElement;if(!r||!o)return;const x=r.querySelector(grid?'#ss-fc-results':'.ss-shop-selection');if(x)o.scrollTop=Math.max(0,x.offsetTop-58);}
 function change(catId,subId){
  const root=getRoot();if(!root||shell()?.hidden)return false;
  if(catId!==undefined){
   if(!categories.some(c=>c.id===catId))return false;
   history=[];state=initState(catId);
   view();root.parentElement.scrollTop=0;focus(`.ss-shop-tab[data-shop-cat="${catId}"]`);if(catId==='fashion')syncTickets();
  }else{
   const cat=find(state.category);if(!sublist(cat).some(s=>s.id===subId))return false;
   history=[];state={...state,sub:subId,detail:null,parentSet:null,page:0,family:'all',kind:'all',grade:state.category==='fashion'?state.grade:'all'};
   view();toResults();focus(`[data-shop-sub="${subId}"]`);
  }return true;
 }
 function scrollSnapshot(){
  const r=getRoot(),o=r?.parentElement;
  return {state:{...state},top:o?.scrollTop||0,left:o?.scrollLeft||0};
 }
 function detail(type,id,source){
  const valid=type==='stock'?stockCategories.has(state.category)&&findStock(id)?.category===state.category:state.category==='fashion'&&(type==='set'?findSet(id):findItem(id));
  if(!valid)return false;
  const snap=scrollSnapshot();
  snap.focus={type,id};
  history.push(snap);
  state={...state,detail:{type,id},parentSet:null};
  view();toResults();focus('[data-shop-detail-back]');return true;
 }
 function restoreScroll(snap){
  const r=getRoot(),o=r?.parentElement;
  if(!r||!o)return;
  const key={set:'shopDetailSet',item:'shopDetailItem',stock:'shopDetailStock'}[snap.focus?.type];
  if(key){const node=[...r.querySelectorAll('button')].find(b=>b.dataset[key]===snap.focus.id);try{node?.focus({preventScroll:true})}catch(_){}}
  o.scrollTop=snap.top;o.scrollLeft=snap.left;
  const restoredState=state;
  if(window.requestAnimationFrame)requestAnimationFrame(()=>{if(state===restoredState&&r.isConnected&&o===r.parentElement){o.scrollTop=snap.top;o.scrollLeft=snap.left;}});
 }
 function backDetail(){
  const snap=history.pop();
  if(!snap){state.detail=null;state.parentSet=null;view();return;}
  state=snap.state;view();restoreScroll(snap);
 }
 function open(id='featured'){
  if(typeof G.openSheet!=='function'||!shell())return false;
  history=[];state=initState(find(id).id);
  returnFocus=D.activeElement;langWatch?.disconnect();
  G.openSheet('<section id="ss-shop" data-no-i18n="1" role="dialog" aria-modal="true" aria-labelledby="ss-shop-title" tabindex="-1"></section>');
  const root=getRoot();if(!root)return false;
  root.addEventListener('error',imgError,true);
  root.addEventListener('click',async e=>{
   const btn=e.target.closest('button');if(!btn||!root.contains(btn)||btn.disabled)return;
   if(btn.hasAttribute('data-shop-ticket-refresh'))syncTickets();
   else if(btn.dataset.shopExchange){const W=G.SSFW41,kind=btn.dataset.shopExchange,target=btn.dataset.shopTarget,item=kind==='set'?findSet(target):findItem(target);if(!W||!item||!W.ctx())return;if(!confirm(t('ยืนยันแลก '+(kind==='set'?setName(item):itemName(item))+' ด้วยตั๋ว '+item.grade+' 1 ใบ?','Exchange '+(kind==='set'?setName(item):itemName(item))+' for one '+item.grade+' ticket?')))return;btn.disabled=true;const before=state,account=W.ctx();let receipt;try{receipt=await W.exchange(kind,target)}finally{if(state===before&&getRoot()===root){const y=root.parentElement.scrollTop;view();root.parentElement.scrollTop=y;const cur=W.ctx();if(receipt&&cur&&account&&cur.uid===account.uid&&cur.epoch===account.epoch&&cur.sessionId===account.sessionId)exchangeReceipt(kind,item,receipt)}}}
   else if(btn.hasAttribute('data-shop-close'))close();
   else if(btn.dataset.shopCat!==undefined)change(btn.dataset.shopCat);
   else if(btn.dataset.shopSub!==undefined)change(undefined,btn.dataset.shopSub);
   else if(btn.dataset.shopFeature!==undefined&&grades.includes(btn.dataset.shopFeature)){history=[];state=initState('fashion');state.grade=btn.dataset.shopFeature;view();root.parentElement.scrollTop=0;focus('[data-shop-filter="grade"]');syncTickets();}
   else if(btn.dataset.shopDetailSet!==undefined)detail('set',btn.dataset.shopDetailSet,btn);
   else if(btn.dataset.shopDetailItem!==undefined)detail('item',btn.dataset.shopDetailItem,btn);
   else if(btn.dataset.shopDetailStock!==undefined)detail('stock',btn.dataset.shopDetailStock,btn);
   else if(btn.hasAttribute('data-shop-detail-back'))backDetail();
   else if(btn.hasAttribute('data-shop-page')){state.page+=Number(btn.dataset.shopPage);viewResults();toResults(true);focus('[data-shop-grid] button');}
   else if(btn.hasAttribute('data-shop-clear')){state={...state,grade:'all',set:'all',family:'all',kind:'all',query:'',page:0};view();toResults();focus('[data-shop-query]');}
  });
  root.addEventListener('input',e=>{
   if(e.target.matches('[data-shop-query]')){state.query=e.target.value.slice(0,100);state.page=0;viewResults();}
  });
  root.addEventListener('change',e=>{
   const key=e.target.dataset.shopFilter;if(!['grade','set','family','kind'].includes(key))return;
   const val=e.target.value,allowed=key==='grade'?(state.category==='fashion'?grades:itemGrades):key==='kind'?availableKinds(state.category,state.sub):key==='family'?Object.keys(familyLabels):allSets().map(s=>s.id);
   if(val!=='all'&&!allowed.includes(val))return;
   state[key]=val;state.page=0;
   if(key==='grade'&&state.category==='fashion'){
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
  langWatch=new MutationObserver(()=>{if(!root.isConnected){langWatch?.disconnect();return;}const snap=scrollSnapshot();view();restoreScroll(snap);});
  langWatch.observe(D.documentElement,{attributes:true,attributeFilter:['lang']});
  view();if(state.category==='fashion')syncTickets();try{root.focus({preventScroll:true})}catch(_){}return true;
 }
 G.SSShop=Object.freeze({open,close,categories,onFashionHydrated,status:()=>Object.freeze({...state,products:allItems().length,sets:allSets().length,showroomItems:stock().length,historyDepth:history.length,filtered:state.category==='fashion'?filtered().length:stockCategories.has(state.category)?stockFiltered().length:0})});
})();
