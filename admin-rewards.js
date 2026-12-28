/* Admin reward catalog UI. Existing ADMX grant pipeline and permissions are unchanged. */
(function(G){'use strict';
const X=G.ADMX;if(!X||G.SSAdminRewards)return;
const $$=id=>document.getElementById(id);
const valid=p=>p==='dc'||p==='md';
const allowed=()=>{try{return !!(NET.owner&&NET.db)}catch(_){return false}};
const txt=(v)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fold=s=>String(s??'').toLocaleLowerCase().normalize('NFKC').trim();
const all=()=>{const c=G.SSFashionCatalog;return {sets:Array.isArray(c?.sets)?c.sets:[],items:Array.isArray(c?.items)?c.items:[]}};
const names={head:'ส่วนหัว',body:'ชุด / เสื้อผ้า',back:'ประดับหลัง',effect:'เอฟเฟกต์',weapon:'สกินอาวุธ'};
const scope=p=>$$('ss-ar-'+p);
const el=(tag,at={},t='')=>{const e=document.createElement(tag);for(const[k,v]of Object.entries(at))e.setAttribute(k,v);if(t)e.textContent=t;return e};
function guide(p){return '<details class="sar-guide" open><summary>วิธีจัดของรางวัล</summary><ol><li>เลือกประเภท เกรด และรายละเอียดจากรายการจริงของเกม</li><li>กรอกจำนวนเต็มตามเพดานที่แสดง แล้วกดเพิ่มเข้ารายการแนบ (รวมสูงสุด 40 รายการ)</li><li>ตรวจชื่อและจำนวนในรายการแนบ ลบรายการที่ไม่ต้องการก่อนบันทึก</li><li>'+ (p==='dc'?'ระบุโค้ดไม่ซ้ำเดิม ตั้งวันหมดอายุ (0 = ไม่หมดอายุ) แล้วกดสร้างโค้ด ผู้เล่นใช้ได้ 1 ครั้งต่อบัญชีผ่านเมนูกรอกโค้ด':'ระบุหัวเรื่อง ข้อความ ผู้รับรายบุคคลหรือทุกคน และวันหมดอายุ (0 = ไม่หมดอายุ) แล้วกดส่ง ผู้เล่นรับผ่านกล่องจดหมาย')+'</li><li>ของใช้ ตั๋วและหีบอยู่ในคลัง; รูนและออร่าอยู่หมวดของตนเอง; คัมภีร์ อุปกรณ์และฮีโร่เข้าคลังหรือบัญชีตามระบบเดิม</li></ol><p>ตัวเลือกสุ่มใช้ระบบสุ่มเดิมของเกม ไม่แก้อัตรา การันตี ค่าพลัง หรือราคาของไอเท็ม</p></details>'}
function fashionHTML(p){const {sets,items}=all();return '<details class="sar-fashion" id="'+p+'_fashion"><summary>แฟชั่นทั้งหมด '+sets.length+' ชุด / '+items.length+' ชิ้น</summary><p class="sar-warn">รอเปิดระบบส่งแฟชั่นจากเซิร์ฟเวอร์ — ยังแนบ/ส่ง/สร้างโค้ดแฟชั่นไม่ได้ การดูรายการนี้ไม่เพิ่มของหรือใช้สิทธิ DEV ทดสอบ</p><label>ค้นหาชุด<input type="search" placeholder="ชื่อไทย / อังกฤษ / ID" data-sar-fashion-search="'+p+'"></label><label>คอลเลกชัน<select data-sar-fashion-group="'+p+'"><option value="">ทั้งหมด</option><option value="regular">ชุดปกติ</option><option value="limited">Limited</option></select></label><label>เลือกชุด<select data-sar-fashion-set="'+p+'"></select></label><div data-sar-fashion-info="'+p+'"></div><label>เลือกชิ้นส่วน<select data-sar-fashion-item="'+p+'"></select></label><div data-sar-fashion-detail="'+p+'"></div><button type="button" class="btn g" disabled>รอเปิดระบบส่งแฟชั่น</button></details>'}
function attr(p,k){return document.querySelector('[data-sar-fashion-'+k+'="'+p+'"]')}
function options(s,rows){s.replaceChildren();for(const[v,n]of rows)s.append(el('option',{value:v},n));s.disabled=!rows.length}
function fashionSets(p){const s=attr(p,'set'),q=fold(attr(p,'search')?.value),g=attr(p,'group')?.value;if(!s)return;const previous=s.value;const sets=all().sets.filter(x=>(!g||x.collection===g)&&(!q||fold([x.id,x.title,x.name,x.grade].join(' ')).includes(q)));options(s,sets.map(x=>[x.id,x.name+' · '+x.grade]));if(sets.some(x=>x.id===previous))s.value=previous;fashionPieces(p)}
function fashionPieces(p){const s=attr(p,'set'),i=attr(p,'item'),root=attr(p,'info');if(!s||!i||!root)return;const c=all(),set=c.sets.find(x=>x.id===s.value);const arr=c.items.filter(x=>x.setId===s.value);options(i,arr.map(x=>[x.id,(x.name||x.title||x.id)+' · '+(names[x.slot]||x.slot)]));root.replaceChildren();if(set){if(set.art){const pic=el('img',{src:set.art,alt:set.name,loading:'lazy'});root.append(pic)}root.append(el('p',{},set.title+' · '+set.grade+' · '+arr.length+' ชิ้น'));}else root.append(el('p',{},'ไม่พบชุดที่ตรงกับคำค้น'));fashionDetail(p)}
function fashionDetail(p){const r=attr(p,'detail'),i=attr(p,'item');if(!r||!i)return;r.replaceChildren();const x=all().items.find(z=>z.id===i.value);if(!x)return;if(x.icon)r.append(el('img',{src:x.icon,alt:''}));r.append(el('p',{},(x.name||x.title||x.id)+' · '+x.id+' · '+(x.runeSlots?'มีช่องรูน':'ไม่มีช่องรูน')))}
function mount(p){const root=scope(p);if(!root||!allowed())return;if(root.dataset.mounted)return;root.dataset.mounted='1';
 const k=$$(p+'_k');if(k){k.setAttribute('aria-label','ประเภทรางวัล');const lab=el('label',{class:'sar-label',for:p+'_k'},'1 · ประเภทรางวัล');k.before(lab)}
 const field=$$(p+'_f');if(field)field.before(el('p',{class:'sar-label'},'2 · เลือกรายละเอียดและจำนวน'));
 const add=root.querySelector('button[onclick^="ADMX.add("]');if(add){add.classList.add('sar-add');add.textContent='เพิ่มเข้ารายการแนบ'}
 const lists=$$(p+'_l');if(lists)lists.before(el('p',{class:'sar-label'},'3 · ตรวจสอบรายการแนบ'));
 updateSearch(p);fashionSets(p);limits(p);
}
function limits(p){const form=scope(p)?.closest('form');if(!form)return;
 const max=p==='dc'?1000000:10000000;
 for(const k of ['gems','gold']){const x=$$((p==='dc'?'dc_':'ma_')+k);if(x){x.max=max;x.step='1'}}
 if(p==='dc'){const x=$$('dcQ');if(x){x.max=50;x.step='1'}}
}
function updateSearch(p){const root=scope(p),f=$$(p+'_f');if(!root||!f)return;
 for(const s of Array.from(f.querySelectorAll('select'))){if(s.options.length<12||s.dataset.sarSearch)continue;s.dataset.sarSearch='1';const d=el('div',{class:'sar-find'});const q=el('input',{type:'search','aria-label':'ค้นหา '+s.closest('label')?.firstChild?.textContent,placeholder:'ค้นหาชื่อ / ID',autocomplete:'off'});const hits=el('div',{class:'sar-hits',role:'group'});d.append(q,hits);s.after(d);
 q.addEventListener('input',()=>{const v=fold(q.value);hits.replaceChildren();if(!v)return;const opts=Array.from(s.options).filter(o=>o.value&&fold(o.textContent+' '+o.value).includes(v));for(const o of opts.slice(0,20)){const b=el('button',{type:'button',class:'btn g sar-hit'},o.textContent);b.addEventListener('click',()=>{s.value=o.value;s.dispatchEvent(new Event('change',{bubbles:true}));q.value='';hits.replaceChildren();describe(p)});hits.append(b)}if(!opts.length)hits.append(el('p',{},'ไม่พบรายการ'));else if(opts.length>20)hits.append(el('p',{},'พบ '+opts.length+' รายการ โปรดระบุให้ละเอียดขึ้น'))});
 }
 describe(p)
}
function describe(p){const target=$$(p+'_sarDesc'),kind=$$(p+'_k')?.value;if(!target)return;let label='';
 if(kind==='pot'){try{const row=POT[$$(p+'_a')?.value];if(row)label=row[2]||''}catch(_){}}
 if(kind==='tweq'){const n=$$(p+'_n'),full=$$(p+'_twi')?.value==='set10';if(n)n.max=full?'5':'20';label=full?'ครบเซ็ต 10 ชิ้น: แนบได้สูงสุด 5 เซ็ตต่อรายการ':'อุปกรณ์หอคอยรายชิ้น: แนบได้สูงสุด 20 ชิ้นต่อรายการ'}
 if(kind==='au')label='ออร่าชนิดเดิมจะใช้เกรดและเลเวลที่สูงกว่า ไม่ได้สะสมเป็นสำเนาซ้ำ';
 if(kind==='rune')label='หินรูนเดิมมี 9 เกรด F–SSS; ใช้หมวดรูนค่าสถานะสำหรับรูนใหม่ F–EX';
 target.textContent=label;
}
const _ui=X.ui,_f=X.f,_sk=X.sk4,_add=X.add;
X.ui=function(p){const h=_ui.apply(this,arguments);if(!valid(p)||!allowed())return h;
 setTimeout(()=>mount(p),0);setTimeout(()=>{mount(p);updateSearch(p)},180);
 return '<section id="ss-ar-'+p+'" class="sar-panel">'+guide(p)+h+'<p id="'+p+'_sarDesc" class="sar-desc" aria-live="polite"></p>'+fashionHTML(p)+'</section>'
};
X.f=function(p){const ret=_f.apply(this,arguments);if(valid(p)&&allowed()){updateSearch(p);setTimeout(()=>updateSearch(p),0)}return ret};
if(typeof _sk==='function')X.sk4=function(p){const ret=_sk.apply(this,arguments);if(valid(p)&&allowed())updateSearch(p);return ret};
X.add=function(p){if(valid(p)){if(!allowed())return;describe(p);const count=$$(p+'_n');if(count&&(!Number.isSafeInteger(Number(count.value))||Number(count.value)<Number(count.min||1)||Number(count.value)>Number(count.max||Number.MAX_SAFE_INTEGER))){toast('จำนวนต้องเป็นจำนวนเต็มตามขอบเขตที่ระบุ');return}const f=$$(p+'_f');if(f&&Array.from(f.querySelectorAll('select')).some(s=>!s.options.length||s.options[s.selectedIndex]?.disabled)){toast('เลือกรายการที่ถูกต้องก่อน');return}}const ret=_add.apply(this,arguments);if(valid(p))describe(p);return ret};
document.addEventListener('input',e=>{const p=e.target.dataset.sarFashionSearch;if(valid(p)&&allowed())fashionSets(p)});
document.addEventListener('change',e=>{const d=e.target.dataset,p=d.sarFashionGroup||d.sarFashionSet||d.sarFashionItem;if(valid(p)&&allowed()){if(d.sarFashionGroup)fashionSets(p);else if(d.sarFashionSet)fashionPieces(p);else fashionDetail(p);return}const f=e.target.closest('.sar-panel');if(f&&allowed())describe(f.id.slice(-2))});
G.SSAdminRewards=Object.freeze({counts:()=>{const c=all();return{sets:c.sets.length,items:c.items.length}},status:'fashion-preview-only'});
})(window);
