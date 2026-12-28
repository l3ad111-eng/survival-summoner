// W3-only V2H pose sampler. All positions are in world units except pk (native rig).
window.WarpMotion=(()=>{
const sat=x=>Math.max(0,Math.min(1,x)),ease=x=>sat(x)**2*(3-2*sat(x)),wave=(a,b,c,t)=>ease((t-a)/(b-a))-ease((t-b)/(c-b)),PI=Math.PI
function spots(n){
 const [x,y]=n.ld
 if(n.act==='boss')return [[x-27,y+62],[x,y+69],[x+27,y+62]]
 if(n.act==='hunt')return [[x-50,y+22],[x+59,y+12],[x+11,y+51]]
 return [[x-19,y+5],[x+19,y+5],[x+4,y+32]]
}
function direction(dx,dy){
 const ax=Math.abs(dx),ay=Math.abs(dy)
 if(ay<ax*.42)return 's'
 if(ax<ay*.42)return dy<0?'k':'f'
 return dy<0?'br':'fr'
}
function walk(t,X,Y,dt,s){
 let dx=X-t.x,dy=Y-t.y,d=Math.hypot(dx,dy);t.mv=d>.4
 if(!t.mv)return
 t.facing=direction(dx,dy);let v=Math.min(d,s*dt)/d;t.x+=dx*v;t.y+=dy*v;if(Math.abs(dx)>.1)t.dir=Math.sign(dx)
}
function work(S,n,dt,burst){
 let J=S.J,time=J.el,[x,y]=n.ld,act=n.act,home=spots(n),hunt=act==='hunt',p=time%5400/5400
 if(hunt){
  let prey=J.prey||{k:'deer',vx:-1};prey.x=x+30-40*ease(p/.48);prey.y=y+16+Math.sin(p*14)*3;if(p<.48)prey.d0=0;prey.dead=p>.48;prey.hide=p>.71;J.prey=prey
 }
 S.T.forEach((t,i)=>{
  t.carry=false;t.anim=null;t.mv=false
  if(i===2){
   let phase=hunt?(p+.34)%1:(time%6000)/6000
   const grab=phase<.12,loaded=phase<.55||hunt&&p>=.71&&p<.84
   const dest=hunt?(p<.48?[x+12,y+48]:p<.71?[x-10,y+20]:[x+55,y+64]):(phase<.12||phase>.57?[x+3,y+32]:[x+55,y+60])
   walk(t,...dest,dt,hunt?90:31)
   t.carry=hunt?p>.71&&p<.95:!grab&&loaded
   if(!t.mv)t.anim={act:'lift',u:hunt?((p+.42)%1)*7:phase<.12?phase/.12:phase>.51?(phase-.51)*8:0}
   return
  }
  if(hunt&&i===1){let a=p<.45?x+13:x+66;walk(t,a,y+8,dt,40);if(!t.mv)t.dir=-1;return}
  t.dir=i?-1:1
  let period=({mine:1660,chop:1900,dig:2450,spear:2320,forage:2160,hunt:5400})[act]+i*95
  let u=hunt?p:(time/period+i*.42)%1
  let impact=hunt?.48:.54,key=Math.floor(time/period+i*.42)
  const target=[x+(i?1:-1)*(act==='chop'?5:act==='mine'?10:act==='spear'?1:act==='forage'?12:7),y+({chop:-16,mine:-8,spear:-3,forage:-1,dig:0}[act]||0)]
  if(hunt)target.splice(0,2,J.prey.x,J.prey.y-6)
  t.anim={act,u,target}
  if(u>=impact&&u<impact+.13&&t.strike!==key){
   t.strike=key;burst(...target,({mine:'#ffe695',spear:'#8cdefe',dig:'#c09579',hunt:'#ffc778',chop:'#edc18a',forage:'#a0ff96'})[act],act==='spear'?11:6)
  }
 })
}
function pose(a){
 let {act,u}=a,w=wave(.04,.31,.54,u),hit=wave(.31,.54,.83,u),get=wave(.59,.77,.98,u),ang=42+w*82-hit*69,lean=3-14*w+24*hit,sq=5*hit,reach=12+hit*10,lift=55+21*w-11*hit
 if(act==='dig'){sq=15+hit*4;lean=12+23*hit-8*get;ang=17-84*hit+8*w;lift=46-hit*11+9*get}
 if(act==='spear'){ang=12+38*w-54*hit+12*get;reach=14+14*hit-6*w;lean=-6*w+29*hit;sq=9*hit;lift=54-17*hit}
 if(act==='forage'||act==='lift'){let q=act==='lift'?wave(0,.55,1,u):hit;sq=4+15*q;lean=4+30*q;lift=53-q*26+15*get;reach=13+12*q;ang=0}
 let P=[hit*3,-sq,0],A3=[reach+Math.cos(ang*PI/180)*10,lift+Math.sin(ang*PI/180)*10,1],B3=[reach,lift,-1]
 if(act==='hunt'){let q=wave(.02,.31,.39,u);P=[-q*2,-q*2,0];lean=-4*q;A3=[20+q*6,64,2];B3=[13-17*q,64,-1]}
 if(act==='forage'||act==='lift')B3=[9,45-sq,1]
 return {K:{P,lean,FA:[6,1],FB:[-6,-1],face:hit>.8?'st':'n'},A3,B3}
}
function line(c,a,b,col,w=1){c.beginPath();c.strokeStyle=col;c.lineWidth=w;c.moveTo(...a);c.lineTo(...b);c.stroke()}
function parcel(c,x,y,col){
 c.fillStyle='#291322';c.fillRect(x-5,y-5,10,7);c.fillStyle='#aa6033';c.fillRect(x-4,y-4,8,5);c.fillStyle=col;c.fillRect(x-3,y-6,6,2);c.fillStyle='#ffd98e';c.fillRect(x-2,y-4,1,5);c.fillRect(x+2,y-4,1,5)
}
function draw(c,t,time,S,L){
 const h=t.h,J=S.J,act=J?.ph==='work'?t.anim:null,o={dir:t.dir,step:t.mv?time/(J?.ph==='walk'?66:109)+Number(h.id||0):null,glow:h.r>=5,ar:arOf(h),wp:wpOf(h)||h.wp}
 if(t.mv)o.view=J?.ph==='done'?'f':t.facing||'s'
 if(J?.ph==='work')o.wp=null
 if(act){o.view='s';o.wp=null;o.pk=pose(act);o.pkKey='w3|'+act.act+'|'+Math.floor(act.u*80)}
 if(J?.ph==='appr'){o.view='k';o.kneel=!!t.kneel}
 if(J?.ph==='done'&&J.ok&&J.boss==='win'&&time-J.finished<2100){o.view='f';o.pk={K:{lean:-5},A3:[10,95,12],B3:[5,74,-14]};o.pkKey='w3|won'}
 chibi(c,t.x,t.y,1,h,o)
 const H=window.V2H_HW?.get(h)
 if(!H||!J||J.ph!=='work')return
 let col=L(J.id)?.col||'#8fffc8'
 if(t.carry)parcel(c,t.x-5*t.dir,t.y-12,col)
 if(!act)return
 let {A,B}=H,{act:k,u,target:T}=act,d=t.dir
 if(k==='forage'||k==='lift'){
  let basket=[t.x-6*d,t.y-2];parcel(c,...basket,col)
  if(T){t.contact=A;let pick=ease((u-.54)/.11),drop=ease((u-.72)/.18)
   let item=T.map((v,i)=>v+(A[i]-v)*pick+(basket[i]-A[i])*drop)
   c.fillStyle='#558756';c.fillRect(T[0]-1,T[1],2,5);c.fillStyle=col;c.fillRect(item[0]-1,item[1]-2,3,3);c.fillStyle='#ffef97';c.fillRect(...item,1,1)
  }return
 }
 if(k==='hunt'){
 t.contact=T;let top=[A[0]-2*d,A[1]-8],bot=[A[0]-2*d,A[1]+8]
 for(let a of [top,bot]){line(c,a,A,'#ffc272',1.4);line(c,a,B,'#fff6c8',.45)}
 if(u<.48){let q=sat((u-.36)/.12),end=[A[0]+4+(T[0]-A[0]-4)*q,A[1]+(T[1]-A[1])*q];line(c,[end[0]-8,end[1]],end,'#fff5bb');c.fillStyle='#ef8754';c.fillRect(end[0]-1,end[1]-1,2,2)}
 return}
 let q=wave(.29,.54,.82,u),a=Math.atan2(A[1]-B[1],d*(A[0]-B[0])),len=k==='spear'?16:11
 let end=[A[0]+d*len*Math.cos(a),A[1]+len*Math.sin(a)].map((x,i)=>x+(T[i]-x)*q)
 t.contact=end
 line(c,B,A,'#89523b',1.8);line(c,A,end,'#27162a',2);line(c,A,end,'#e3a463',1)
 c.save();c.translate(...end);c.rotate(Math.atan2(end[1]-A[1],end[0]-A[0]))
 if(k==='mine'){line(c,[-1,-4],[1,0],'#bcd0dd',1.8);line(c,[1,0],[-1,4],'#b2c4d9',1.4)}
 else{c.fillStyle=k==='spear'?'#8adaec':'#c0cfce';c.beginPath();c.moveTo(-2,-1);c.lineTo(k==='spear'?4:2,k==='chop'?-4:-2);c.lineTo(2,k==='chop'?4:2);c.lineTo(-2,1);c.fill()}
 c.restore()
 if(k==='spear'&&u>.51&&u<.8){c.save();c.strokeStyle='#c8fbff';c.globalAlpha=1-(u-.51)/.29;c.beginPath();c.ellipse(...T,1+(u-.51)*35,1+(u-.51)*14,0,0,7);c.stroke();c.restore()}
 if(u>.54&&u<.87){c.fillStyle=k==='spear'?'#77d4ee':col;c.fillRect(end[0]-2,end[1]-1,k==='spear'?5:2,2);if(k==='spear')c.fillRect(end[0]-3,end[1]-2,1,4)}
}
return {direction,spots,work,draw}
})()
