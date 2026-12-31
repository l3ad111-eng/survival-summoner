window.WarpUI=api=>{
 const {S:s,L,nodes,by,team,fit,anoms,quota,left,minutes,floor,el,rec,match,mt,ico,rate,foes,remain,clock}=api
 const get=id=>document.getElementById(id),tr=k=>(window.I18N?.get()==='en'?Warp_en:Warp_th)[k]||k
 const html=t=>String(window.I18N?.t(String(t))??t).replace(/[&<>"']/g,a=>'&#'+a.charCodeAt(0)+';').replace(/[\p{Extended_Pictographic}\uFE0F]/gu,'')
 const paths={team:'M4 2h4v5H4zM1 9h10v5H1zM10 3h4v4h-4zM12 9h3v5h-3z',mine:'M3 1h6v2h3v2h2v5h-2V7H9v2H7v2H5v2H3v2H1v-3h2v-2h2V8h2V6h2V4H3z',boss:'M1 3h2v2h2v2h2V4h2v3h2V5h2V3h2v10H1z',sites:'M1 2h4v12H1zm5 2h4v11H6zm5-2h4v11h-4z',home:'M1 7h2V5h2V3h2V1h2v2h2v2h2v2h2v2h-3v6H9v-5H7v5H4V9H1z',back:'M1 7h2V5h2V3h2V1h2v4H7v2h8v3H7v2h2v3H7v-2H5v-2H3V9H1z',forage:'M2 2h5v3h2V3h5v5h-4v2h4v4H2v-4h5V8H2z',hunt:'M1 1h3v2h2v2h2v2h2v2h2V7h2v3h-2v2h2v2h-3v-2H9v2H7v-2h2v-2H7V8H5V6H3V4H1z',min:'M1 11h14v3H1z',fish:'M1 5h2v2h2V5h3V3h5v2h2v6h-2v2H8v-2H5V9H3v2H1z'}
 function icon(k){return '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="'+paths[({spear:'fish',dig:'mine',chop:'hunt'})[k]||k||'sites']+'"/></svg>'}
 const btn=(fn,t,k='',attr='')=>'<button type="button" onclick="W3.'+fn+'" '+attr+'>'+(k?icon(k):'')+t+'</button>'
 const keys=['inner','outer','prime'],list=z=>nodes.filter(n=>n.band===z),zones=()=>keys.map(z=>{
 let a=list(z),f=a.map(floor),b=a.filter(n=>n.act==='boss').length
 return `<button class="realm" style="--scene:url(assets/warp/${z}-card-native.webp)" onclick="W3.go2('${z}')"><strong>${tr(z)}</strong><span>${tr(z+'Lore')}</span><small>${tr('floor')} ${Math.min(...f)}–${Math.max(...f)}　${icon('sites')} ${a.length}　${icon('boss')} ${b}${z==='inner'?'　'+icon('fish'):''}</small></button>`
 }).join('')
 let prev='',old=0
 function shell(){
 return `<canvas id="w3c"></canvas><div id="wrTop"></div><div id="wrTools"></div><div id="w3p"></div><section id="wrGate"></section>`
 }
 function hud(){
 let root=get('w3');if(!root)return
 let gate=get('wrGate'),tm=team(),id=s.zone
 root.dataset.zone=id||'';gate.hidden=!!id&&!s.loading
 let exit=btn('close()','×','','id="w3x" aria-label="'+tr('exit')+'"')
 let party=btn('team()',tr('team'),'team')
 if(!gate.hidden){
 if(s.loading&&window.SSLOAD?.on&&gate.querySelector('.ssGate')?.dataset.destination===(s.loadingZone||'warp'))return;
 gate.innerHTML=`<div><header><b>${tr('title')}</b>${party}${exit}</header>${s.loading?'<h2 role="status">'+tr('load')+'</h2>':'<h2>'+tr('choose')+'</h2>'+zones()+'<p>'+tr('help')+'</p>'}</div>`
 if(s.loading&&window.SSLOAD?.on){const box=gate.querySelector('h2[role=status]');if(box){const card=document.createElement('div');card.className='ssGate';card.setAttribute('role','status');box.replaceWith(card);SSLOAD.panel(card,s.loadingZone||'warp',tr('load'))}}
 gate.scrollTop=old;get('wrTop').innerHTML=get('wrTools').innerHTML=get('w3p').innerHTML='';return}
 gate.innerHTML=''
 get('wrTop').innerHTML=`<header>${btn('back()','','back','aria-label="'+tr('back')+'"')}<b>${tr(id)}</b>${party}${btn('minimize()','','min','id="w3minb" aria-label="'+tr('min')+'"')}${exit}</header><div id="w3s">${tm.map(h=>'<span>'+html(h.n)+' <small>Lv.'+h.lv+'</small></span>').join('')||tr('team')}</div>`
 get('wrTools').innerHTML='<canvas id="wrMap" width="224" height="166" tabindex="0" role="button" aria-label="'+tr('minimap')+'"></canvas><aside>'+btn('zoom(1)','+','','aria-label="'+tr('zoom')+' +"')+btn('zoom(-1)','−','','aria-label="'+tr('zoom')+' −"')+btn('home()','','home','aria-label="'+tr('home')+'"')+'</aside>'
 const m=get('wrMap');m.onclick=e=>s.panTo(e.offsetX/m.clientWidth,e.offsetY/m.clientHeight);m.onkeydown=e=>{if(e.key==='Enter')s.panTo(.5,.5)}
 }
 function mini(w,h){
 const m=get('wrMap');if(!m)return
 const c=m.getContext('2d'),W=s.WD.W,H=s.WD.H,u=m.width/W,v=m.height/H
 c.drawImage(WarpMap.map.mini||WarpMap.map.bg,0,0,m.width,m.height)
 for(let n of list(s.zone).concat(s.zone==='inner'?[{id:'fish',p:s.WD.nodes.fish}]:[])){c.fillStyle=n.id===s.sel?'white':n.act==='boss'?'#ff765a':'#f9d37a';c.fillRect(u*n.p[0]-4,v*n.p[1]-4,8,8)}
 for(let t of s.T){c.fillStyle='#84ffee';c.fillRect(t.x*u-4,t.y*v-4,8,8)}
 c.lineWidth=2;c.strokeStyle='#fff';c.strokeRect((s.cx-w/2)*u,(s.cy-h/2)*v,w*u,h*v)
 }
 const all=()=>list(s.zone).map(n=>btn("focus('"+n.id+"')",html(L(n.id).n)+(anoms()[n.id]?' ✦':''),n.act)).join('')+(s.zone==='inner'?btn("focus('fish')",tr('fish'),'fish'):'')
 const anomaly=n=>anoms()[n.id]?'<p class="anomaly">'+tr(anoms()[n.id].k)+'</p>':''
 function detail(n,active){
 if(!n)return '<h3>'+tr('fish')+'</h3><p>'+tr('pond')+'</p><button class="go" onclick="fishPick()">'+icon('fish')+tr('fish')+'</button>'
 let l=L(n.id),tm=team(),F=fit(n,tm),r=warpRisk(tm),boss=n.act==='boss',rest=tm.map(h=>[h,window.SSHeroReady?.cooling(h,'warp')]).filter(x=>x[1]),off=active||!tm.length||rest.length>0||boss&&left(n.id)<=0
 let rq=s.repeatLeft(n.id);let req=(key,a,b)=>'<div>'+key+' <b class="'+(a<b?'low':'')+'">'+Math.round(a)+' / '+b+'</b></div>'
 return `<div class="title"><strong>${html(l.n)}</strong><small>${tr('threat')} ${l.rk}/5</small></div>
 <p>${icon(n.act)} ${tr(n.act)} · ${tr('floor')} ${floor(n)} · ${boss?tr('quota')+' '+left(n.id)+'/'+quota(n.id):clock(minutes(n)*60000)}</p>
 <div class="stats">${req('ATK',F.a,F.r.atk)}${req('DEF',F.d,F.r.def)}</div>
 ${anomaly(n)}${rest.length?'<p class="low">'+rest.map(([h,why])=>html(h.n)+' · '+html(why)).join('<br>')+'</p>':''}${r.ex.length?'<p class="low">'+r.ex.map(h=>html(h.n)).join(', ')+' '+tr('warn')+'</p>':r.over.length?'<p>'+r.over.map(h=>html(h.n)).join(', ')+' '+tr('over')+'</p>':''}
 ${F.rr<1?'<p class="low">'+tr('risk')+'</p>':''}
 ${btn("go('"+n.id+"')",s.arm===n.id?tr('confirm'):tr(boss?'boss':'go'),n.act,'class="go" '+(off?'disabled':''))}
 <div class="repeat-row"><small>${tr('repeatQuota')} <b>${rq}</b></small>${btn("repeatStart('"+n.id+"')",tr('repeatOn'),'sites','class="repeat" '+(off||rq<=0?'disabled':''))}</div>
 <details><summary>${tr('info')}</summary><p>${html(l.d)}</p>
 <p>${tr('foes')} · ${html(el(n))} / ${tr('good')} · ${html(rec(n))} (${match(n,tm)}/${tm.length})<br>${tr('bonus')}</p>
 <p>${foes(n).map(t=>html(t[0])).join(' · ')}${boss?' · '+html(l.boss?.[0]||'เจ้าแห่ง'+l.n):''}</p>
 <div class="loot">${l.dr.map(([k,a,b,ch])=>'<button onclick="m51_mInfo(\''+k+'\')">'+ico(k)+html(mt(k))+' '+a+'–'+b+' <small>'+rate(n,ch)+'</small></button>').join('')}</div></details>`
 }
 function panel(){
 const o=get('w3p');if(!o||!s.zone||s.loading)return
 const J=s.J,busy=J&&J.ph!=='done',key=[s.zone,s.sel,J?.ph,s.pm,s.ax].join('|'),same=prev===key
 let y=same?o.scrollTop:0,open=Array.from(o.querySelectorAll('details'),d=>d.open),focus=[...o.querySelectorAll('button,summary')].indexOf(document.activeElement)
 prev=key
 let live=J?html(L(J.id).n)+' · '+tr(J.ph)+' '+(/work|appr/.test(J.ph)?clock(Math.max(0,J.dur-J.el)):''):''
 let body=J?`<article aria-live="polite"><strong>${live}</strong>
 ${/work|appr/.test(J.ph)?'<progress max="'+J.dur+'" value="'+J.el+'"></progress>':''}
 ${!busy?'<p>'+html(J.end)+'</p>':''}
 <div class="loot">${Object.entries(J.got).map(([k,v])=>'<span>'+ico(k)+' '+html(mt(k))+' ×'+v+'</span>').join('')||tr('empty')}</div>
 ${J.log.length?'<details><summary>'+tr('log')+'</summary>'+J.log.map(html).join('<br>')+'</details>':''}
 <div class="actions">${busy?btn('minimize()',tr('min'),'min',/battle|alert/.test(J.ph)?'disabled':'')+btn('stop()',tr('stop'),'',/battle|alert/.test(J.ph)?'disabled':''):btn('again()',tr('again'),'',s.repeatLeft(J.id)<=0?'disabled':'')}</div><div class="repeat-row"><small>${tr('repeatQuota')} <b>${s.repeatLeft(J.id)}</b></small>${btn("repeatStart('"+J.id+"')",tr(s.repeat?.id===J.id?'repeatOff':'repeatOn'),'sites','class="repeat" '+(!s.repeat&&s.repeatLeft(J.id)<=0?'disabled':''))}</div></article>`:''
 if(s.sel&&(!busy||J.id!==s.sel))body+='<article>'+detail(by[s.sel],busy)+'</article>'
 const bar=btn('botT()','NPC '+tr(s.bot?'on':'off'),'','aria-pressed="'+!!s.bot+'"')+btn('sites()',tr('sites'),'sites')+btn('pmin(1)',tr('hide'))
 if((!busy&&!s.sel)||s.ax)body+='<article><p>'+tr('guide')+'</p><div class="places">'+all()+'</div><h4>'+tr('weekly')+' · '+remain()+'</h4>'+list(s.zone).map(n=>anoms()[n.id]?html(L(n.id).n)+anomaly(n):'').join('')+'</article>'
 if(J?.ph==='wait_bt')body+='<article>'+btn('retryFight()',tr('fightNow'),'boss','class="go"')+'</article>';
 const out=s.pm?'<header><b>'+(live||html(L(s.sel)?.n||tr(s.sel||'sites')))+'</b>'+btn('pmin(0)',tr('more'))+'</header>':'<header>'+bar+'</header>'+body
 if(o._last!==out){o.innerHTML=out;o._last=out;if(same){o.querySelectorAll('details').forEach((d,i)=>d.open=!!open[i]);o.querySelectorAll('button,summary')[focus]?.focus({preventScroll:true})}o.scrollTop=y}
 }
 return {tr,html,hud,panel,mini,shell,record(){old=get('wrGate')?.scrollTop||0},clear(){prev='';if(get('w3p'))get('w3p')._last=null}}
}
