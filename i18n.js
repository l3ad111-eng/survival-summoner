/* Survival Summoner localization renderer. Locale data is in separate files.
 * Strings are presentation only; never mutate game state, network data, or input values.
 */
(function(){'use strict';
const G=window,KEY='ss_lang';
const SUPPORTED={th:{label:'ภาษาไทย',short:'ไทย'},en:{label:'English',short:'EN',file:'en.json'}};
const INITIAL_SRC=document.currentScript?.src||location.href;
const VERSION=new URL(INITIAL_SRC,location.href).searchParams.get('v')||'29225';
let LANG='th',REQUESTED='th',pack=null,selection=0,pendingLang='';
try{const s=localStorage.getItem(KEY);if(Object.prototype.hasOwnProperty.call(SUPPORTED,s))REQUESTED=s}catch(e){}
const packs=new Map(),loads=new Map(),CACHE=new Map(),ORIG_T=new WeakMap(),ORIG_A=new WeakMap();
const THAI=/[\u0E00-\u0E7F]/,ESC=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const ATTRS=['placeholder','title','aria-label','aria-description','alt'];
const SKIP=new Set(['SCRIPT','STYLE','NOSCRIPT','TEXTAREA']);
const PROTECTED='[data-i18n-note],.wcm,.chat-msg,.fbm,.fbk,.tw-pnm,.cm .ch2 b,.cm-rp-n,.cm-rp-x,.ch69-tx,.ch69-hl>b,.ghd .gtt b,.gmr .nm b,[data-no-i18n],#i18nBar,[contenteditable=true]';
function plainObject(o){return o&&typeof o==='object'&&!Array.isArray(o)}
function validate(raw,lang){
 if(!plainObject(raw)||![1,2,3].includes(raw.schema)||raw.language!==lang||!plainObject(raw.exact)||!plainObject(raw.phrases)||!Array.isArray(raw.rules))throw Error('Invalid locale data');
 const exact=Object.create(null),phrases=Object.create(null),names=Object.create(null),keys=Object.keys(raw.exact);const inlineTemplates=[];let flaggedP=0,flaggedT=0;
 for(const [k,v] of Object.entries(raw.names||{})){if(typeof v!=='string'||!k||!v)throw Error('Invalid generated name');names[k]=v}
 for(const [k,entry] of Object.entries(raw.exact)){
  let v=entry;if(raw.schema===3&&Array.isArray(entry)){const flag=entry[1],optional=entry[2];if((entry.length!==2&&entry.length!==3)||!Number.isSafeInteger(flag)||flag<1||flag>3||optional!==undefined&&(!Array.isArray(optional)||!optional.every(x=>typeof x==='string')||!(flag&2)))throw Error('Invalid locale entry flags');v=entry[0];if(flag&1){flaggedP++;if(k.length>=3)phrases[k]=v}if(flag&2){flaggedT++;inlineTemplates.push(optional?[k,v,optional]:[k,v])}}
  if(typeof v!=='string'||!k||!v)throw Error('Invalid locale entry');exact[k]=v
 }
 if(raw.schema===3&&(!plainObject(raw.counts)||raw.counts.phrases!==flaggedP||raw.counts.templates!==flaggedT||raw.phraseKeys!==undefined||raw.templates!==undefined))throw Error('Invalid locale counts');
 if(raw.phraseKeys!==undefined){if(!Array.isArray(raw.phraseKeys))throw Error('Invalid phrase keys');for(const ref of raw.phraseKeys){if(raw.schema===2&&(!Number.isSafeInteger(ref)||ref<0||ref>=keys.length))throw Error('Invalid phrase index');const k=raw.schema===2?keys[ref]:ref;if(typeof k!=='string'||!own(exact,k))throw Error('Invalid phrase reference');if(k.length>=3)phrases[k]=exact[k]}}
 for(const [k,v] of Object.entries(raw.phrases)){if(typeof v!=='string'||!k||!v)throw Error('Invalid phrase');if(k.length>=3)phrases[k]=v}
 // Only curated fragments in fallback, never the full source corpus.
 const groups=new Map(),compiled=new Map();
 for(const k of Object.keys(phrases)){const a=groups.get(k[0])||[];a.push(k);groups.set(k[0],a)}
 for(const a of groups.values())a.sort((x,y)=>y.length-x.length);
 if(Object.keys(phrases).length>30000)throw Error('Phrase index too large');
 const rules=raw.rules.map(r=>{if(!Array.isArray(r)||r.length!==3||!r.every(x=>typeof x==='string'))throw Error('Invalid locale rule');return[new RegExp(r[0],r[1]),r[2]]});
 const templates=[];
 for(const entry of (raw.schema===3?inlineTemplates:raw.templates||[])){
  let t=entry;if(raw.schema===2){if(!Array.isArray(entry)||(entry.length!==1&&entry.length!==2)||!Number.isSafeInteger(entry[0])||entry[0]<0||entry[0]>=keys.length||entry[1]!==undefined&&!Array.isArray(entry[1]))throw Error('Invalid template index');const k=keys[entry[0]];t=entry.length===2?[k,exact[k],entry[1]]:[k,exact[k]]}
  if(!Array.isArray(t)||(t.length!==2&&t.length!==3)||typeof t[0]!=='string'||typeof t[1]!=='string'||(t[2]!==undefined&&!Array.isArray(t[2])))throw Error('Invalid translation template');
  const [src,en,optional=[]]=t,token=/\{[A-Za-z][A-Za-z0-9_]*\}/g,vars=[],parts=[],literals=[];let last=0;
  for(const m of src.matchAll(token)){
   const literal=src.slice(last,m.index);literals.push(literal);parts.push(ESC(literal));let i=vars.indexOf(m[0]);
   if(i<0){vars.push(m[0]);parts.push(/^\{N\d+\}$/.test(m[0])?'([0-9]+(?:[.,][0-9]+)*)':/^\{G\d+\}$/.test(m[0])?'(SSS\\+|SSS|SS|EX|S|A|B|C|D|E|F)':optional.includes(m[0])?'(.*?)':'(.+?)')}else parts.push('\\'+(i+1));
   last=m.index+m[0].length
  }
  if(!vars.length)continue;literals.push(src.slice(last));parts.push(ESC(src.slice(last)));
  if(vars.length===1&&/^\{V\d+\}$/.test(vars[0])&&literals.join('').replace(/[^\u0e00-\u0e7f]/g,'').length<3)continue;
  if(!vars.every(v=>en.includes(v)))continue;
  const anchor=(literals.filter(x=>THAI.test(x)).sort((a,b)=>b.length-a.length)[0]||literals.slice().sort((a,b)=>b.length-a.length)[0]||'');if(!anchor)continue;templates.push({rx:new RegExp('^'+parts.join('')+'$','s'),vars,en,anchor,source:src,score:literals.join('').length,typed:vars.filter(v=>/^\{[NGTHL]\d+\}$/.test(v)).length})
 }
 templates.sort((a,b)=>b.score-a.score||b.typed-a.typed||(a.source<b.source?-1:a.source>b.source?1:0));
 const templateIndex=new Map();
 for(let i=0;i<templates.length;i++){const t=templates[i],k=t.anchor.slice(0,Math.min(3,t.anchor.length));const a=templateIndex.get(k)||[];a.push(i);templateIndex.set(k,a)}
 return {exact,names,phrases,groups,compiled,rules,templates,templateIndex}
}
async function load(lang){
 if(packs.has(lang))return packs.get(lang);
 if(loads.has(lang))return loads.get(lang);
 const file=SUPPORTED[lang]?.file;if(!file)throw Error('Unsupported language');
 const url=new URL('locale/'+file,INITIAL_SRC);url.searchParams.set('v',VERSION);
 const work=(async()=>{const r=await fetch(url,{credentials:'same-origin',cache:'default'});if(!r.ok)throw Error('Language file: '+r.status);const data=validate(await r.json(),lang);packs.set(lang,data);return data})();
 loads.set(lang,work);try{return await work}finally{loads.delete(lang)}
}
function replacePhrases(raw){
 let out='';
 for(let i=0;i<raw.length;){
  const first=raw[i],group=pack.groups.get(first);
  if(!group){out+=first;i++;continue}
  let rx=pack.compiled.get(first);
  if(!rx){rx=new RegExp('^(?:'+group.map(ESC).join('|')+')');pack.compiled.set(first,rx)}
  const m=rx.exec(raw.slice(i));
  if(!m){out+=first;i++;continue}
  const key=m[0],v=pack.phrases[key],before=raw[i-1]||'',after=raw[i+key.length]||'';
  const left=/[A-Za-z0-9\u0E00-\u0E7F]/.test(before)&&/^[A-Za-z0-9]/.test(v)?' ':'';
  const right=/[A-Za-z0-9\u0E00-\u0E7F]/.test(after)&&/[A-Za-z0-9]$/.test(v)?' ':'';
  out+=left+v+right;i+=key.length;
 }
 return out.replace(/ {2,}/g,' ')
}
function trStr(s,depth=0){
 if(LANG==='th'||!pack||typeof s!=='string'||!THAI.test(s))return s;
 if(depth===0&&CACHE.has(s))return CACHE.get(s);
 const trimmed=s.trim(),find=k=>own(pack.exact,k)?pack.exact[k]:null;
 // A Thai-formatted Bangkok calendar date is presentation text only. Preserve day/time and use Gregorian year in English.
 const date=/^(?:·\s*)?(\d{1,2})\s+(ม\.ค\.|ก\.พ\.|มี\.ค\.|เม\.ย\.|พ\.ค\.|มิ\.ย\.|ก\.ค\.|ส\.ค\.|ก\.ย\.|ต\.ค\.|พ\.ย\.|ธ\.ค\.)\s+(\d{4})(?:\s+(\d{1,2}:\d{2})\s+น\.)?$/.exec(trimmed);
 if(date){const m=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'].indexOf(date[2]);const y=+date[3];if(y>2400&&y<2800&&m>=0)return s.replace(trimmed,()=> (trimmed.startsWith('·')?'· ':'')+date[1]+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][m]+' '+(y-543)+(date[4]?' '+date[4]:''));}

 let x=find(trimmed),out;
 if(x===null&&own(pack.names,trimmed))x=pack.names[trimmed];
 // A punctuation prefix is not part of the game-system label.
 if(x===null){const lead=/^([^\u0E00-\u0E7FA-Za-z0-9(\["«「]+)(.*)$/s.exec(trimmed);const q=lead?find(lead[2].trim()):null;if(q!==null)x=lead[1]+q}
 const label=v=>{
  const y=find(v.trim());if(y!==null)return y;
  const g=/^(.*?)(\s+(?:Common|Uncommon|SSR\+|SSR|UR\+|UR|LR\+|LR|SR|R|SSS\+|SSS|SS|EX|S|A|B|C|D|E|F))$/.exec(v);
  if(g&&find(g[1].trim())!==null)return find(g[1].trim())+g[2];
  return depth<2?trStr(v,depth+1):v
 };
 if(s!==trimmed&&find(s)!==null){out=find(s);if(CACHE.size>=6000)CACHE.clear();CACHE.set(s,out);return out}
 if(x===null){
  const possible=new Set();
  for(let i=0;i<trimmed.length;i++)for(let n=1;n<=3&&i+n<=trimmed.length;n++){const a=pack.templateIndex.get(trimmed.slice(i,i+n));if(a)for(const j of a)possible.add(j)}
  for(const j of [...possible].sort((a,b)=>a-b)){const t=pack.templates[j];if(!trimmed.includes(t.anchor))continue;const m=t.rx.exec(trimmed);if(m){let invalidTyped=false;const candidate=t.en.replace(/\{[A-Za-z][A-Za-z0-9_]*\}/g,k=>{const v=m[t.vars.indexOf(k)+1]??k;if(/^\{T\d+\}$/.test(k)){const a=label(v);if(THAI.test(a))invalidTyped=true;return a}
     const heroName=n=>own(pack.names,n.trim())?n.replace(n.trim(),()=>pack.names[n.trim()]):n;
     if(/^\{H\d+\}$/.test(k))return heroName(v);
     if(/^\{L\d+\}$/.test(k))return v.split(',').map(heroName).join(',');
     return v});if(!invalidTyped){x=candidate;break}}}
 }
 if(x!==null&&THAI.test(x)&&depth<2&&(/ · | › /.test(trimmed))){
  const a=trimmed.split(/( · | › )/),t=a.map(v=>trStr(v,depth+1));if(t.every(v=>!THAI.test(v)))x=t.join('')
 }
 if(x!==null)out=s.replace(trimmed,()=>x);
 else{
  if(depth<2&&(/ · | › /.test(trimmed))){const a=trimmed.split(/( · | › )/),t=a.map(v=>trStr(v,depth+1));if(t.every(v=>!THAI.test(v))){out=s.replace(trimmed,()=>t.join(''));if(depth===0){if(CACHE.size>=6000)CACHE.clear();CACHE.set(s,out)}return out}}
  const lead=/^([^\u0E00-\u0E7FA-Za-z0-9(\["«「]+)(.*)$/s.exec(trimmed);
  x=lead?find(lead[2].trim()):null;
  if(x!==null)out=s.replace(trimmed,()=>lead[1]+x);
  else{
   out=s;
   for(const [r,t] of pack.rules)out=out.replace(r,t);
   out=replacePhrases(out);
   // Never show a broken half-translated sentence. Preserve the original when no complete pattern matches.
   if(THAI.test(out))out=s;
  }
 }
 if(depth===0){if(CACHE.size>=6000)CACHE.clear();CACHE.set(s,out)}return out
}
// Translate complete dialogue before splitting it into canvas lines. Never modify source speech.
const segmenters=new Map();
function wrapText(c,raw,mw,limit=Infinity){
 const text=String(trStr(String(raw??'')));if(!text)return [''];
 const lang=THAI.test(text)?'th':'en';let parts;
 try{if(!segmenters.has(lang))segmenters.set(lang,new Intl.Segmenter(lang,{granularity:'word'}));parts=[...segmenters.get(lang).segment(text)].map(x=>x.segment)}catch(e){parts=text.split(/(\s+)/)}
 const lines=[];let cur='';
 const push=()=>{if(cur.trim())lines.push(cur.trim());cur=''};
 for(const p of parts){
  if(cur&&c.measureText(cur+p).width>mw){push();cur=p.trimStart()}else cur+=p;
  if(c.measureText(cur).width>mw){const q=cur;cur='';for(const ch of Array.from(q)){if(cur&&c.measureText(cur+ch).width>mw)push();cur+=ch}}
 }
 push();if(lines.length>limit){lines.length=limit;let last=lines[limit-1];while(last&&c.measureText(last+'…').width>mw)last=last.slice(0,-1);lines[limit-1]=last+'…'}
 return lines.length?lines:[''];
}
function protectedNode(n){const p=n.nodeType===1?n:n.parentElement;return !!p?.closest(PROTECTED)}
function sourceText(n,visible=false){
 if(!n)return '';
 if(n.nodeType===3){const a=ORIG_T.get(n);return a&&n.nodeValue===a.rendered?a.raw:n.nodeValue||''}
 let result='';const w=document.createTreeWalker(n,NodeFilter.SHOW_TEXT);let q;while(q=w.nextNode())if(!visible||q.parentElement?.getClientRects().length)result+=sourceText(q);return result
}
// High-frequency presentation containers compare their original renderer input, not localized HTML.
const HTML_SOURCE=new WeakMap();
function writeHTML(el,html){
 if(!el)return;
 if(LANG==='th'){if(el.innerHTML!==html)el.innerHTML=html;HTML_SOURCE.delete(el);return}
 const a=HTML_SOURCE.get(el);
 if(a&&a.html===html&&a.first===el.firstChild&&a.last===el.lastChild&&a.count===el.childNodes.length)return;
 if(el.innerHTML!==html)el.innerHTML=html;
 HTML_SOURCE.set(el,{html,first:el.firstChild,last:el.lastChild,count:el.childNodes.length});
}
function rawAttr(n,a){const r=ORIG_A.get(n)?.[a],v=n.getAttribute(a);return r&&r.rendered===v?r.raw:v}
function textNode(n,restoring=false){
 const p=n.parentElement;if(!p||(!restoring&&(SKIP.has(p.tagName)||p.isContentEditable||protectedNode(n))))return;
 const cur=n.nodeValue,old=ORIG_T.get(n);
 if(restoring||LANG==='th'){
  if(old&&cur===old.rendered)n.nodeValue=old.raw;
  ORIG_T.delete(n);return
 }
 if(!cur||!cur.trim()||old&&cur===old.rendered)return;
 ORIG_T.delete(n);if(!THAI.test(cur))return;
 // An implicit option value is its text; don't translate it and change form/game identity.
 if(p.tagName==='OPTION'&&!p.hasAttribute('value'))return;
 const nx=trStr(cur);if(nx!==cur){ORIG_T.set(n,{raw:cur,rendered:nx});n.nodeValue=nx}
}
function attrNode(n,restoring=false){
 if(!restoring&&(SKIP.has(n.tagName)&&n.tagName!=='TEXTAREA'||protectedNode(n)))return;
 let am=ORIG_A.get(n);const list=ATTRS;
 for(const a of list){const v=n.getAttribute(a),old=am?.[a];
  if(restoring||LANG==='th'){if(old&&v===old.rendered)n.setAttribute(a,old.raw);if(am)delete am[a];continue}
  if(old&&v===old.rendered)continue;if(am)delete am[a];
  if(!v||!THAI.test(v))continue;
  const nv=trStr(v);if(nv!==v){if(!am){am=Object.create(null);ORIG_A.set(n,am)}am[a]={raw:v,rendered:nv};n.setAttribute(a,nv)}
 }
}
// Dev Log / What's New are separately loaded by locale. Never modify CHANGES or its controls.
const NOTE_ORIG=new WeakMap(),NOTE_PACK=new Map(),NOTE_LOAD=new Map();
let noteRetry=0;
async function loadNotes(lang){
 if(NOTE_PACK.has(lang))return NOTE_PACK.get(lang);
 if(NOTE_LOAD.has(lang))return NOTE_LOAD.get(lang);
 const u=new URL('locale/changelog-'+lang+'.json',INITIAL_SRC);u.searchParams.set('v',VERSION);
 const job=(async()=>{const r=await fetch(u,{credentials:'same-origin',cache:'default'});if(!r.ok)throw Error('Changelog language: '+r.status);
 const x=await r.json();if(x.schema!==1||x.language!==lang||!plainObject(x.notes)||!Object.values(x.notes).every(v=>typeof v==='string'))throw Error('Invalid changelog locale');
 NOTE_PACK.set(lang,x.notes);return x.notes})();
 NOTE_LOAD.set(lang,job);try{return await job}finally{NOTE_LOAD.delete(lang)}
}
function noteNode(n,restoring=false){
 if(!n.hasAttribute('data-i18n-note'))return false;
 const before=NOTE_ORIG.get(n);
 if(restoring||LANG==='th'){if(before){n.replaceChildren(...before);NOTE_ORIG.delete(n)}return true}
 let notes=NOTE_PACK.get(LANG);
 if(!notes){
  if(!NOTE_LOAD.has(LANG)&&Date.now()>=noteRetry){const l=LANG;loadNotes(l).then(()=>{if(LANG===l)document.querySelectorAll('[data-i18n-note]').forEach(n=>noteNode(n))}).catch(()=>{noteRetry=Date.now()+10000})}
  return true
 }
 const t=notes[n.getAttribute('data-i18n-note')];
 if(typeof t==='string'&&!before){NOTE_ORIG.set(n,[...n.childNodes]);n.textContent=t.replace(/<\/?b>/gi,'')}
 return true
}
function applyNode(n,restoring=false){if(n.nodeType===3)textNode(n,restoring);else if(n.nodeType===1&&!noteNode(n,restoring))attrNode(n,restoring)}
function applyTree(root,restoring=false){
 if(!root)return;applyNode(root,restoring);if(root.nodeType===3)return;
 const w=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);let cur;while(cur=w.nextNode())applyNode(cur,restoring)
}
let pend=new Set(),attrs=new Set(),rafId=0;
function flush(){
 rafId=0;if(LANG==='th'){pend.clear();attrs.clear();return}
 const roots=[...pend];pend.clear();const ar=[...attrs];attrs.clear();
 for(const n of roots)if(n.isConnected)applyTree(n);
 for(const n of ar)if(n.isConnected)attrNode(n)
}
const mo=new MutationObserver(muts=>{
 if(LANG==='th')return;
 for(const m of muts){if(m.type==='characterData')pend.add(m.target);else if(m.type==='attributes')attrs.add(m.target);else for(const n of m.addedNodes)pend.add(n)}
 if((pend.size||attrs.size)&&!rafId){rafId=1;queueMicrotask(flush)}
});
mo.observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTRS});
try{
 const P=G.CanvasRenderingContext2D?.prototype;
 if(P&&!P._i18n){P._i18n=1;
  for(const method of ['fillText','strokeText','measureText']){const native=P[method];if(native)P[method]=function(t,...args){return native.call(this,trStr(t),...args)}}
 }
}catch(e){}
try{for(const method of ['alert','confirm','prompt']){const native=G[method];if(native)G[method]=function(m,...args){return native.call(G,trStr(m),...args)}}}catch(e){}
function ensureTitleBtn(){
 const art=document.getElementById('tart');if(!art)return;
 let b=document.getElementById('tulang');
 if(!b){b=document.createElement('button');b.id='tulang';b.type='button';b.setAttribute('data-no-i18n','1');
  b.style.cssText='position:absolute;z-index:5;top:calc(42px + env(safe-area-inset-top,0px));left:calc(max(14px,env(safe-area-inset-left,0px)) + 46px);height:38px;padding:0 11px;display:inline-flex;align-items:center;gap:5px;border-radius:19px;border:1px solid rgba(216,180,106,.55);background:rgba(16,11,15,.78);color:#f2e2c4;font:700 12px var(--fb,Kanit),sans-serif;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.45)';
  b.onclick=()=>I18N.set(LANG==='th'?'en':'th');art.appendChild(b)}
 b.textContent=pendingLang?'…':'🌐 '+SUPPORTED[LANG].short;b.disabled=!!pendingLang
}
function pickerHTML(){
 return '<div id="i18nBar" data-no-i18n="1" aria-busy="'+!!pendingLang+'" class="card" style="margin:6px 0 10px;padding:10px 12px"><div style="font-weight:700;margin-bottom:8px">🌐 '+(LANG==='th'?'ภาษา / Language':'Language / ภาษา')+'</div><div class="row" style="gap:8px">'+Object.entries(SUPPORTED).map(([k,d])=>'<button type="button" data-locale-choice="'+k+'" class="btn '+(LANG===k?'':'g')+' s" style="flex:1" onclick="I18N.set(\''+k+'\')" '+(pendingLang===k?'disabled':'')+'>'+(pendingLang===k?'Loading English…':d.label+(LANG===k?' ✓':''))+'</button>').join('')+'</div></div>'
}
function syncPicker(){
 const bar=document.getElementById('i18nBar');if(!bar)return;
 bar.setAttribute('aria-busy',String(!!pendingLang));
 for(const b of bar.querySelectorAll('[data-locale-choice]')){const k=b.getAttribute('data-locale-choice'),d=SUPPORTED[k];if(!d)continue;b.disabled=pendingLang===k;b.classList.toggle('g',LANG!==k);b.textContent=pendingLang===k?'Loading English…':d.label+(LANG===k?' ✓':'')}
}
function ensureLocaleCSS(){if(document.getElementById('ss-locale-en-css'))return;const el=document.createElement('link');el.id='ss-locale-en-css';el.rel='stylesheet';const u=new URL('locale/en.css',INITIAL_SRC);u.searchParams.set('v',VERSION);el.href=u.href;document.head.appendChild(el)}
async function set(l,{silent=false}={}){
 if(!own(SUPPORTED,l))return false;const ticket=++selection;
 pendingLang=l==='th'?'':l;ensureTitleBtn();syncPicker();let next=null;
 if(l!=='th'){
  try{next=await load(l)}catch(e){if(ticket!==selection)return false;pendingLang='';ensureTitleBtn();syncPicker();if(!silent)try{G.alert('โหลดภาษาไม่สำเร็จ / Could not load language. Please retry.')}catch(e){}return false}
 }
 if(ticket!==selection)return false;
 if(LANG!=='th'){applyTree(document.body,true);applyTree(document.querySelector('title'),true)}
 LANG=l;pack=next;pendingLang='';CACHE.clear();pend.clear();attrs.clear();
 try{localStorage.setItem(KEY,l)}catch(e){}
 document.documentElement.lang=l;ensureTitleBtn();syncPicker();if(l==='en')ensureLocaleCSS();
 if(l!=='th'){applyTree(document.body);applyTree(document.querySelector('title'))}
 try{if(typeof refresh==='function'&&typeof scr!=='undefined'&&scr==='game')refresh()}catch(e){}
 try{const sh=document.getElementById('sheet');if(sh&&!sh.hidden&&document.getElementById('i18nBar')&&typeof openMenu==='function')openMenu()}catch(e){}
 if(!silent)try{if(typeof toast==='function')toast(l==='en'?'Switched to English':'เปลี่ยนเป็นภาษาไทยแล้ว')}catch(e){}
 return true
}
const I18N={get:()=>LANG,set,t:trStr,rawText:sourceText,rawAttr,writeHTML,wrapText,pickerHTML,apply:()=>applyTree(document.body)};
G.I18N=I18N;document.documentElement.lang='th';ensureTitleBtn();setTimeout(ensureTitleBtn,800);
I18N.ready=REQUESTED!=='th'?set(REQUESTED,{silent:true}):Promise.resolve(true);
})();
