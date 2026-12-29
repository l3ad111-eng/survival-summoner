/* Highmere — modular interior architecture, v2.92.39
 * Pure visual layer. D geometry and all navigation/actors belong to native gameplay.
 * No complete-room image, no furniture baked in materials; one pure-material WebP.
 * One cached, full world-resolution architecture canvas; no repeated construction per frame.
 */
window.SSRoom39=(()=>{
'use strict';
const P={
  oak:{floor:[79,53,36],wall:[128,105,83],beam:[71,44,32],trim:[157,106,57],joint:[39,28,26],glass:[78,94,121],floorType:'wood',wallType:'timber',window:'shutter'},
  tavern:{floor:[72,67,68],wall:[130,106,83],beam:[76,43,32],trim:[174,112,53],joint:[36,28,29],glass:[151,102,58],floorType:'flag',wallType:'timber',window:'shutter'},
  suite:{floor:[94,59,39],wall:[141,110,84],beam:[78,39,34],trim:[194,132,66],joint:[42,24,26],glass:[82,105,131],floorType:'wood',wallType:'panel',window:'shutter'},
  kitchen:{floor:[87,73,57],wall:[117,104,86],beam:[81,55,41],trim:[160,113,67],joint:[43,38,36],glass:[94,111,118],floorType:'quarry',wallType:'brick',window:'vent'},
  service:{floor:[88,78,66],wall:[111,102,85],beam:[77,57,42],trim:[145,111,73],joint:[41,33,24],glass:[79,91,101],floorType:'flag',wallType:'stone',window:'vent'},
  warehouse:{floor:[67,55,45],wall:[99,87,76],beam:[78,51,34],trim:[146,108,63],joint:[37,29,26],glass:[89,96,102],floorType:'wood',wallType:'stonebeam',window:'vent'},
  vault:{floor:[65,67,69],wall:[91,87,89],beam:[56,51,48],trim:[143,122,82],joint:[32,31,35],glass:[76,90,103],floorType:'flag',wallType:'stone',window:null},
  forge:{floor:[62,64,69],wall:[83,83,84],beam:[52,46,44],trim:[132,100,60],joint:[27,29,33],glass:[109,91,68],floorType:'basalt',wallType:'stonebeam',window:'vent'},
  drill:{floor:[89,75,61],wall:[126,104,80],beam:[106,43,39],trim:[184,143,72],joint:[47,33,32],glass:[152,102,68],floorType:'flag',wallType:'martial',window:'lattice'},
  ward:{floor:[98,111,115],wall:[135,147,144],beam:[84,83,82],trim:[148,134,91],joint:[49,57,62],glass:[96,133,151],floorType:'clinic',wallType:'limestone',window:'arch'},
  apothecary:{floor:[81,78,74],wall:[130,144,137],beam:[76,66,47],trim:[160,134,85],joint:[46,41,38],glass:[105,141,140],floorType:'flag',wallType:'limestone',window:'arch'},
  chapel:{floor:[80,72,94],wall:[109,99,130],beam:[67,53,83],trim:[166,133,86],joint:[37,29,49],glass:[88,101,157],floorType:'marble',wallType:'gothic',window:'gothic'},
  crypt:{floor:[59,58,68],wall:[82,78,98],beam:[49,44,62],trim:[128,112,77],joint:[29,27,39],glass:[68,80,124],floorType:'basalt',wallType:'gothic',window:null},
  civic:{floor:[90,76,61],wall:[126,110,90],beam:[75,48,36],trim:[174,123,67],joint:[42,32,27],glass:[90,105,123],floorType:'flag',wallType:'timber',window:'arch'}
};
const clamp=(v,a=0,b=255)=>Math.max(a,Math.min(b,v));
const shade=(a,n=0,dr=0,dg=0,db=0)=>'rgb('+[clamp(Math.round(a[0]+n+dr)),clamp(Math.round(a[1]+n+dg)),clamp(Math.round(a[2]+n+db))].join(',')+')';
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
function rand(seed,x,y,n=0){let h=(seed^Math.imul((x|0)+143,374761393)^Math.imul((y|0)-91,668265263)^Math.imul(n+11,2246822519))>>>0; h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296}
const pick=(a,s,x,y,n=0)=>a[(rand(s,x,y,n)*a.length)|0];
const R=Math.round;
function rect(c,col,x,y,w,h){if(w<=0||h<=0)return;c.fillStyle=col;c.fillRect(R(x),R(y),R(w),R(h))}
function clip(c,x,y,w,h){c.save();c.beginPath();c.rect(x,y,w,h);c.clip()}
function line(c,col,x1,y1,x2,y2,w=1){
 // integer-width native strokes, no half-scale decorative layer
 c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(R(x1)+.5,R(y1)+.5);c.lineTo(R(x2)+.5,R(y2)+.5);c.stroke()
}
function level(k,D){
 let l;try{l=typeof S!=='undefined'&&S?.b?Number(S.b[k]):null}catch(e){}
 if(!Number.isFinite(l)||l<=0)l=Number(D?.level||D?.lv||1);
 return l>=31?6:l>=21?5:l>=16?4:l>=11?3:l>=5?2:1
}
function theme(k,z){
 const n=String(z?.k||'').toLowerCase(),p=String(z?.grp||'').toLowerCase(),v=n+' '+p;
 if(k==='inn'){
  if(/suite|priv|delux|royal/.test(v))return 'suite';
  if(/bath|wash|latrine/.test(v))return 'ward';
  if(/kit|cook|pantry/.test(v))return 'kitchen';
  if(/tap|bar|main|recept|common|dining|hall/.test(v))return 'tavern';
  if(/gal|hallway|corridor/.test(v))return 'service';
  return 'oak';
 }
 if(k==='restaurant'){
  if(/kit|pan|cook|prep|wash|dish|stock/.test(v))return 'kitchen';
  if(/rec|entrance|entry/.test(v))return 'civic';
  return 'tavern';
 }
 if(k==='store'){
  if(/vault|secure|treas/.test(v))return 'vault';
  if(/office|record|admin/.test(v))return 'oak';
  if(/dock|load|service/.test(v))return 'service';
  return 'warehouse';
 }
 if(k==='smith'){
  if(/show|display|sales/.test(v))return 'warehouse';
  return 'forge';
 }
 if(k==='train'){
  if(/armory|equip|stock/.test(v))return 'warehouse';
  if(/rest|ward|recover/.test(v))return 'oak';
  return 'drill';
 }
 if(k==='infirmary'){
  if(/apot|lab|herb|medicine/.test(v))return 'apothecary';
  if(/relic|rite|shrine/.test(v))return 'chapel';
  return 'ward';
 }
 if(k==='altar'){
  if(/crypt|burial|store|vault/.test(v))return 'crypt';
  return 'chapel';
 }
 return 'civic'
}
function material(k,z,t){
 const kind=theme(k,z),p=P[kind],n=String(z?.k||'').toLowerCase();
 // Match facade material progression: timber cottages evolve into masonry
 // manors/palaces, not just tinting the same room image.
 let o={...p};
 if(k==='restaurant'&&(kind==='tavern'||kind==='civic')){
  o.beam=[48,73,65];o.trim=[174,135,67];o.glass=[112,149,137];o.floorType='wood';
  if(t>=3){o.wallType=t>=5?'gothic':'stonebeam';o.wall=[124+t*3,107+t*2,83+t*2];o.window=t>=5?'gothic':'arch'}
  if(t>=5){o.floorType='marble';o.floor=[95,101,87];o.joint=[45,54,45]}
 }else if(k==='inn'&&(kind==='tavern'||kind==='civic'||kind==='suite')){
  if(kind==='tavern')o.floorType='wood';
  if(t>=3){o.wallType=kind==='suite'?'panel':'stonebeam';o.wall=[120+t*3,103+t*2,87+t*2];o.window='arch'}
  if(t>=5&&kind!=='suite'){o.wallType='gothic';o.wall=[135,120,105];o.window='gothic';o.floorType='marble';o.floor=[89,73,76]}
  if(t>=5&&kind==='suite'){o.floor=[105,69,45];o.wall=[148,113,87];o.trim=[213,151,71]}
 }else if(k==='store'){
  if(kind==='warehouse'||kind==='service'){
   if(t<=2){o.wallType='timber';o.wall=[112,90,71]}
   else{o.wallType='stonebeam';o.wall=[119+t*3,98+t*2,75+t*2]}
   if(t>=5&&/hall|main|loading/.test(n)){o.wallType='gothic';o.window='arch';o.floorType='flag';o.floor=[104,91,71];o.trim=[198,151,74]}
  }
 }else if(k==='smith'){
  if(t<=2&&kind==='forge'){o.wallType='stonebeam';o.wall=[76,69,65]}
  if(t>=4&&kind==='forge'){o.wallType='stonebeam';o.wall=[92,91,96];o.trim=[140+t*8,105+t*6,59];o.floor=[67,66,74]}
  if(t>=5&&/show|display/.test(n)){o.wallType='gothic';o.wall=[97,91,87];o.window='arch';o.floorType='flag';o.floor=[84,75,64]}
 }else if(k==='train'&&kind==='drill'){
  o.wallType='martial';o.window='lattice';o.floorType=t<3?'wood':'flag';
  if(t>=4){o.wall=[137,116,84];o.beam=[123,47,40];o.trim=[196,150,70]}
  if(t>=5){o.floor=[105,91,68];o.wall=[142,125,96]}
 }else if(k==='infirmary'&&(kind==='ward'||kind==='apothecary')){
  o.glass=[80,123,167];
  if(t>=3){o.window='gothic';o.wallType='limestone';o.wall=[133+t*3,141+t*2,143+t*2];o.trim=[165,153,113]}
  if(t>=5){o.wallType='gothic';o.floorType='marble';o.floor=[115,125,131];o.beam=[83,107,128];o.trim=[187,164,101]}
 }else if(k==='altar'&&kind==='chapel'){
  if(t>=3){o.wall=[115+t*2,99+t*2,133+t*2];o.trim=[165+t*5,132+t*4,87]}
 }
 return o
}
let materialImage=null,materialTiles=[];
function setMaterialImage(im){
 materialImage=im;materialTiles=[];clear()
}
if(typeof Image!=='undefined'){
 const im=new Image();im.decoding='async';
 im.onload=()=>setMaterialImage(im);
 const src=document.currentScript&&document.currentScript.src;
 im.src=new URL(src?'room-material39.webp':'assets/vale/room-material39.webp',src||document.baseURI).href;
}
function getTile(i){
 if(!materialImage)return null;
 if(materialTiles[i])return materialTiles[i];
 const cv=document.createElement('canvas');
 cv.width=cv.height=i===0?194:62;
 const c=cv.getContext('2d');c.imageSmoothingEnabled=false;
 if(i===0)c.drawImage(materialImage,0,0,388,388,0,0,194,194);
 else c.drawImage(materialImage,(i-1)*64,389,62,62,0,0,62,62);
 materialTiles[i]=cv;return cv
}
function relief(c,x,y,w,h,s,alpha){
 const tile=getTile(1+s%6);if(!tile||w<1||h<1)return;
 c.save();const pat=c.createPattern(tile,'repeat');if(!pat){c.restore();return}
 c.globalCompositeOperation='soft-light';c.globalAlpha=alpha;c.fillStyle=pat;c.fillRect(x,y,w,h);c.restore()
}
function authenticWood(c,x,y,w,h,p,s,t){
 const tile=getTile(0);if(!tile)return false;
 c.save();c.imageSmoothingEnabled=false;const pat=c.createPattern(tile,'repeat');if(!pat){c.restore();return false}
 c.fillStyle=pat;c.fillRect(x,y,w,h);
 // Keep original plank grain, vary hue gently according to building/grade.
 c.globalCompositeOperation='multiply';c.globalAlpha=.26;c.fillStyle=shade(p.floor,74,15,8,4);c.fillRect(x,y,w,h);
 c.restore();return true
}
function boardFloor(c,x,y,w,h,p,s,t){
 const b=p.floorType==='wood'?(t>=4?10:9):8;
 rect(c,shade(p.joint,4),x,y,w,h);
 clip(c,x,y,w,h);
 for(let j=Math.floor(y/b)-1;j*b<y+h;j++){
  let yy=j*b;let xx=x-110+Math.floor(rand(s,j,0)*75),i=0;
  while(xx<x+w){
   let len=30+Math.floor(rand(s,j,i,2)*(t>=5?73:58)),d=(rand(s,j,i,3)*22-11)|0;
   let light=shade(p.floor,d+11,5,1,0),dark=shade(p.floor,d-13),mid=shade(p.floor,d,Math.floor(rand(s,j,i,53)*6),0,-3);
   rect(c,mid,xx+1,yy+1,len-1,b-1);
   rect(c,light,xx+2,yy+1,len-3,1);
   rect(c,dark,xx+2,yy+b-1,len-2,1);
   rect(c,dark,xx+len-1,yy+1,1,b-1);
   // Natural, low-contrast grain; knots and fasteners belong to individual boards.
   for(let l=0;l<3;l++){
    let q=xx+3+Math.floor(rand(s,j,i,l+14)*(len-8)),v=yy+3+Math.floor(rand(s,j,i,l+20)*Math.max(1,b-5));
    let d2=Math.min(len-(q-xx)-2,6+Math.floor(rand(s,j,i,l+26)*20));
    rect(c,shade(p.floor,d+(l===1?8:-7),3,0,-1),q,v,d2,1)
   }
   if(rand(s,j,i,31)<.30&&len>45){const q=xx+11+Math.floor(rand(s,j,i,33)*(len-21)),v=yy+Math.floor(b/2);
    rect(c,shade(p.floor,d-14),q-3,v,6,1);rect(c,shade(p.floor,d+9),q-2,v-1,4,1);rect(c,shade(p.floor,d-21),q,v,2,1)
   }
   if(b>=9){rect(c,shade(p.joint,9),xx+3,yy+3,1,1);rect(c,shade(p.floor,12),xx+4,yy+3,1,1);rect(c,shade(p.joint,9),xx+3,yy+b-3,1,1)}
   xx+=len;i++
  }
 }
 c.restore()
}
function slabFloor(c,x,y,w,h,p,s,t){
 const f=p.floorType,tw=f==='quarry'?13:f==='clinic'?18:f==='marble'?22:25,th=f==='quarry'?9:f==='clinic'?13:f==='marble'?14:14;
 rect(c,shade(p.joint,9),x,y,w,h);clip(c,x,y,w,h);
 const j0=Math.floor(y/th)-1, j1=Math.ceil((y+h)/th)+1;
 for(let j=j0;j<j1;j++){
  let yy=j*th,sh=(f==='quarry'||f==='flag'||f==='basalt')?(j&1)*Math.floor(tw/2):0;
  let i0=Math.floor((x-sh)/tw)-1,i1=Math.ceil((x+w-sh)/tw)+1;
  for(let i=i0;i<i1;i++){
   let xx=i*tw+sh,n=Math.floor(rand(s,i,j)*26)-13;
   const warm=(rand(s,i,j,52)-.5)*9;
   if((f==='clinic'||f==='marble')&&((i+j)&1))n-=14;
   rect(c,shade(p.floor,n,warm,warm*.36,-warm*.36),xx+1,yy+1,tw-1,th-1);
   const hi=shade(p.floor,n+9,warm,warm*.33,0),lo=shade(p.floor,n-9,warm,0,-warm*.3);
   rect(c,hi,xx+2,yy+2,tw-5,2);rect(c,lo,xx+3,yy+th-3,tw-5,2);
   for(let q=0;q<4;q++){const px=xx+2+Math.floor(rand(s,i,j,q+89)*(tw-5)),py=yy+3+Math.floor(rand(s,i,j,q+97)*(th-6));rect(c,q&1?hi:lo,px,py,2+Math.floor(rand(s,i,j,q+108)*4),1)}
   rect(c,shade(p.floor,n+10,1,0,0),xx+2,yy+1,tw-3,1);
   rect(c,shade(p.floor,n-12),xx+1,yy+th-1,tw-2,1);
   rect(c,shade(p.floor,n-8),xx+tw-1,yy+2,1,th-3);
   for(let k=0;k<(f==='basalt'?5:3);k++){
    let q=xx+3+Math.floor(rand(s,i,j,k+4)*(tw-5)),v=yy+2+Math.floor(rand(s,i,j,k+11)*(th-4));
    rect(c,shade(p.floor,n+(k===0?8:-9)),q,v,k===1&&f!=='clinic'?2:1,1)
   }
   if(f==='marble'&&rand(s,i,j,28)<.38){let q=xx+5+(i&1)*2;line(c,shade(p.floor,n+10),q,yy+2,q+8,yy+th-4)}
   if(f==='basalt'&&rand(s,i,j,37)<.17){let q=xx+7;line(c,shade(p.floor,n-13),q,yy+2,q+5,yy+th-4);line(c,shade(p.floor,n-12),q+5,yy+th-4,q+10,yy+th-3)}
  }
 }
 c.restore()
}
function floorMaterial(c,x,y,w,h,p,s,t){
 if(w<1||h<1)return;
 if(p.floorType==='wood'){if(!authenticWood(c,x,y,w,h,p,s,t))boardFloor(c,x,y,w,h,p,s,t)}
 else {slabFloor(c,x,y,w,h,p,s,t);relief(c,x,y,w,h,s,.23)}
}
function edgeTrim(c,x,y,w,h,p,t){
 let b= t>=4 ? 4 : 3;const pcol=shade(p.floor,-15),gold=shade(p.trim,-38);
 if(w<36||h<30)return;
 rect(c,pcol,x+2,y+2,w-4,b);rect(c,pcol,x+2,y+h-b-2,w-4,b);
 rect(c,pcol,x+2,y+2,b,h-4);rect(c,pcol,x+w-b-2,y+2,b,h-4);
 if(t>=3){rect(c,gold,x+5,y+5,w-10,1);rect(c,gold,x+5,y+h-6,w-10,1);rect(c,gold,x+5,y+5,1,h-10);rect(c,gold,x+w-6,y+5,1,h-10)}
 if(t>=5){for(let u of [x+8,x+w-9])for(let v of [y+8,y+h-9]){rect(c,shade(p.trim,-3),u-2,v,5,1);rect(c,shade(p.trim,-3),u,v-2,1,5)}}
}
function inlay(c,z,p,t,kind){
 const x=z.x,y=z.y+z.wall,w=z.w,h=z.h-z.wall;
 if(t<3||w<125||h<100)return;
 if(kind==='chapel'&&w>170){
  // Mason's floor inlay, never an object or an effect: no collision/interaction.
  let cx=R(x+w*.5),cy=R(z.k==='hall'&&h>350?z.y+310:y+h*.5),rx=R(Math.min(w*.25,70)),ry=R(Math.min(h*.16,35));
  const cols=[shade(p.floor,-19),shade(p.trim,-29),shade(p.floor,20),shade(p.trim,-18)];
  for(let a=0;a<4;a++){
   c.beginPath();c.moveTo(cx,cy-ry+a*3);c.lineTo(cx+rx-a*5,cy);c.lineTo(cx,cy+ry-a*3);c.lineTo(cx-rx+a*5,cy);c.closePath();c.strokeStyle=cols[a];c.lineWidth=1;c.stroke()
  }
  rect(c,shade(p.trim,-10),cx-1,cy-ry+7,2,ry*2-14);rect(c,shade(p.trim,-10),cx-rx+10,cy-1,rx*2-20,2);
  for(let d of [-1,1])rect(c,shade(p.floor,18),cx+d*7-2,cy-2,4,4);
 }else if(kind==='drill'&&/ring|arena|center|main/.test(z.k)){
  // Permanently inlaid practice area perimeter (architectural marking only).
  let mx=R(w*.18),my=R(h*.20);
  c.strokeStyle=shade(p.trim,-38);c.lineWidth=1;c.strokeRect(x+mx+.5,y+my+.5,w-2*mx-1,h-2*my-1)
 }
}
function masonryWall(c,x,y,w,h,p,s,t,mode){
 const brick=mode==='brick',stone=mode==='gothic'||mode==='stone'||mode==='stonebeam',chalk=mode==='limestone';
 const tw=brick?17:chalk?25:28,th=brick?7:chalk?11:12;
 rect(c,shade(p.joint,17),x,y,w,h);clip(c,x,y,w,h);
 for(let j=0;j<=Math.ceil(h/th);j++){
  let yy=y+j*th,off=(j&1)*Math.floor(tw/2),i=0;
  for(let xx=x-off;xx<x+w;xx+=tw,i++){
   const v=Math.floor(rand(s,i,j,2)*24)-12,warm=(rand(s,i,j,49)-.5)*12;
   rect(c,shade(p.wall,v,warm,warm*.4,-warm*.5),xx+1,yy+1,tw-1,th-1);
   const hi=shade(p.wall,v+9,warm,1,0),lo=shade(p.wall,v-8,warm,-1,0);
   rect(c,hi,xx+2,yy+2,Math.max(2,tw-5),2);rect(c,lo,xx+2,yy+th-3,tw-4,1);
   for(let q=0;q<5;q++){const px=xx+2+Math.floor(rand(s,i,j,q+65)*(tw-5)),py=yy+2+Math.floor(rand(s,i,j,q+72)*(th-4));rect(c,q&1?hi:lo,px,py,2+Math.floor(rand(s,i,j,q+85)*4),1)}
   rect(c,shade(p.wall,v+11,1,1,0),xx+2,yy+1,tw-3,1);
   rect(c,shade(p.wall,v-13),xx+2,yy+th-1,tw-3,1);
   rect(c,shade(p.wall,v-8),xx+tw-1,yy+2,1,th-3);
   for(let k=0;k<(brick?2:4);k++){
    let px=xx+3+Math.floor(rand(s,i,j,k+11)*(tw-5)),py=yy+2+Math.floor(rand(s,i,j,k+21)*(th-3));
    rect(c,shade(p.wall,v+(k===0?7:-9)),px,py,k===1&&stone?2:1,1)
   }
   if(!chalk&&!brick&&rand(s,i,j,39)<.13){let a=xx+6+Math.floor(rand(s,i,j,40)*(tw-10));rect(c,shade(p.wall,v-11),a,yy+2,1,3);rect(c,shade(p.wall,v-10),a+1,yy+4,3,1)}
  }
 }
 c.restore();relief(c,x,y,w,h,s,.27)
}
function plaster(c,x,y,w,h,p,s){
 rect(c,shade(p.wall,-3),x,y,w,h);clip(c,x,y,w,h);
 for(let j=0;j<h;j+=3)for(let i=0;i<w;i+=4){
  let r=rand(s,i,j,117);if(r<.45)rect(c,shade(p.wall,-10+Math.floor(r*14)),x+i+Math.floor(r*4),y+j+(r>.2?1:0),1,1);
  else if(r>.90)rect(c,shade(p.wall,6),x+i,y+j,2,1)
 }
 for(let j=0;j<3;j++){
  let yy=y+Math.floor(h*(j+1)/5),xx=x+Math.floor(rand(s,j,9)*w*.7);
  rect(c,shade(p.wall,-13),xx,yy,3+Math.floor(rand(s,j,3)*5),1)
 }
 c.restore()
}
function timber(c,x,y,w,h,p,t,vert){
 rect(c,shade(p.beam,-14),x,y,w,h);
 rect(c,shade(p.beam,9,2,1,0),x+1,y+1,Math.max(1,w-2),vert?Math.max(1,h-2):1);
 if(vert&&w>4)rect(c,shade(p.beam,-3),x+w-2,y+1,1,h-2);
 else if(h>3)rect(c,shade(p.beam,-4),x+1,y+h-2,w-2,1);
 if(t>=4){let thick=vert?1:0;rect(c,shade(p.trim,-24),x+1,y+1,vert?1:w-2,vert?h-2:1)}
}
function wainscot(c,x,y,w,h,p,s,t){
 if(h<7)return;
 rect(c,shade(p.beam,-5),x,y,w,h);
 let n=Math.max(1,R(w/(t>=5?44:53))),ww=w/n;
 for(let i=0;i<n;i++){
  let a=R(x+i*ww)+2,b=R(x+(i+1)*ww)-a-2;
  rect(c,shade(p.beam,-12),a,y+2,b,h-4);
  rect(c,shade(p.beam,11),a+1,y+3,b-2,1);rect(c,shade(p.beam,6),a+1,y+3,1,h-6);
  rect(c,shade(p.beam,rand(s,i,9)*7-3),a+2,y+4,b-4,h-7);
  if(t>=5&&h>=18){rect(c,shade(p.trim,-35),a+3,y+5,b-6,1);rect(c,shade(p.trim,-35),a+3,y+h-6,b-6,1)}
 }
 rect(c,shade(p.beam,14),x,y,w,2);rect(c,shade(p.beam,-15),x,y+h-2,w,2)
}
function carvedBand(c,x,y,w,p,t){
 if(w<20)return;
 rect(c,shade(p.beam,-17),x,y,w,7);
 rect(c,shade(p.trim,-9),x+1,y+1,w-2,1);
 rect(c,shade(p.beam,8),x+1,y+2,w-2,3);
 rect(c,shade(p.trim,-25),x+1,y+5,w-2,1);
 if(t>=3){for(let i=7;i<w-5;i+=13){
  let u=x+i;rect(c,shade(p.trim,5),u,y+3,3,1);rect(c,shade(p.trim,-7),u+1,y+2,1,3)
 }}
}
function archRelief(c,x,y,w,h,p,kind){
 if(kind!=='arch'&&kind!=='gothic')return;
 let ah=Math.min(h*.38,w*.54),cx=x+w/2;
 // Stone voussoirs: short tactile keystone and wedge joints outside the arch.
 const hi=shade(p.wall,23,3,1,-1),lo=shade(p.wall,-27);
 for(let q=0;q<9;q++){
  let a=Math.PI-(Math.PI*q/8),u=R(cx+Math.cos(a)*(w*.5+4)),v=R(y+ah-Math.sin(a)*(ah+3));
  line(c,lo,u,v,u+Math.sign(u-cx)*2,v-2,1);rect(c,hi,u+1,v-1,2,1)
 }
 rect(c,shade(p.wall,-25),cx-3,y-5,7,4);rect(c,hi,cx-2,y-5,5,2);
}
function windowShape(c,x,y,w,h,kind,fill){
 // Authentic pixel geometry, clipped to a masonry/plaster opening, never stretched.
 if(kind==='shutter'||kind==='vent'||kind==='lattice'){rect(c,fill,x,y,w,h);return}
 if(kind==='gothic'){
  let ah=Math.min(h*.43,w*.9);
  for(let j=0;j<Math.ceil(ah);j++){let q=j/ah,ww=Math.max(2,R(w*(1-Math.pow(1-q,1.28))));rect(c,fill,x+(w-ww)/2,y+j,ww,1)}
  rect(c,fill,x,y+Math.floor(ah),w,h-Math.floor(ah));return
 }
 let ah=Math.min(h*.4,w/2);
 for(let j=0;j<Math.ceil(ah);j++){let q=(j-ah)/ah,ww=Math.max(2,R(w*Math.sqrt(Math.max(0,1-q*q))));rect(c,fill,x+(w-ww)/2,y+j,ww,1)}
 rect(c,fill,x,y+Math.floor(ah),w,h-Math.floor(ah))
}
function windowFrame(c,x,y,w,h,p,kind,t,s){
 if(h<10||w<8)return;
 const stone=kind!=='shutter',recess=shade(p.joint,-17),rim=stone?shade(p.wall,-15):shade(p.beam,-10);
 windowShape(c,x-5,y-4,w+10,h+8,kind,shade(stone?p.wall:p.beam,-25));
 windowShape(c,x-4,y-3,w+8,h+7,kind,shade(stone?p.wall:p.trim,stone?7:-28));
 windowShape(c,x-3,y-2,w+6,h+5,kind,rim);
 windowShape(c,x-1,y,w+2,h+2,kind,shade(stone?p.wall:p.trim,stone?17:-27));
 windowShape(c,x+1,y+2,w-2,h-1,kind,recess);
 let gw=w-6,gh=h-6,gx=x+3,gy=y+4;
 windowShape(c,gx,gy,gw,gh,kind,shade(p.glass,-15));
 // The recess remains dark at the top; glazing has leadwork and frame mullions.
 let ah=kind==='gothic'?Math.min(gh*.43,gw*.9):kind==='arch'?Math.min(gh*.4,gw/2):0;
 if(kind==='vent'){
  rect(c,recess,gx,gy,gw,gh);
  for(let j=2;j<gh-1;j+=4){rect(c,shade(p.beam,14),gx+1,gy+j,gw-2,2);rect(c,shade(p.trim,-28),gx+1,gy+j,gw-2,1)}
 }else{
  const cx=R(gx+gw/2),top=gy+Math.floor(ah);
  rect(c,shade(p.glass,11),gx+1,top+1,Math.max(1,gw/2-2),Math.max(1,gh-ah-2));
  rect(c,shade(p.glass,-4),cx+1,top+1,Math.max(1,gw/2-2),Math.max(1,gh-ah-2));
  if(kind==='gothic'&&t>=4){
   const cols=[[104,65,101],[74,109,143],[152,121,67],[71,92,132]];
   for(let j=top+1;j<gy+gh-2;j+=5)for(let i=gx+1;i<gx+gw-2;i+=5){
    let col=pick(cols,s,i,j);rect(c,shade(col,rand(s,i,j)*10-5),i,j,4,4)
   }
  }else for(let j=top+3;j<gy+gh-2;j+=7)rect(c,shade(p.glass,4+rand(s,x,j)*9),gx+2,j,Math.max(1,gw-4),1);
  if(kind==='lattice'){
   const f=shade(p.beam,-13),m=shade(p.trim,-22); for(let q=gx+3;q<gx+gw-1;q+=5){rect(c,f,q,gy+1,1,gh-2);rect(c,m,q+1,gy+1,1,gh-2)}for(let j=gy+5;j<gy+gh-2;j+=7)rect(c,f,gx+1,j,gw-2,1);
  }else if(kind==='shutter'){
   let f=shade(p.beam,-12);
   rect(c,f,cx-1,gy,2,gh);rect(c,f,gx,gy+Math.floor(gh*.48),gw,2)
  }else{
   rect(c,shade(p.joint,-1),cx-1,gy+1,2,gh-1);
   for(let j=top+4;j<gy+gh-2;j+=8)rect(c,shade(p.joint,1),gx,j,gw,1)
  }
 }
 rect(c,shade(stone?p.wall:p.trim,stone?18:-10),x-4,y+h+1,w+8,2);
 rect(c,shade(p.joint,2),x-3,y+h+3,w+6,1);archRelief(c,x,y,w,h,p,kind)
}
function wallArchitecture(c,z,p,s,t,kind,openings){
 const x=z.x,y=z.y,w=z.w,b=Math.max(0,Math.min(z.wall||0,z.h-4));if(b<1)return;
 clip(c,x,y,w,b);const mode=p.wallType, timbered=mode==='timber'||mode==='panel';
 if(mode==='martial'){
   plaster(c,x,y,w,b,p,s);let pl=Math.min(13,Math.floor(b*.25)),beam=Math.min(9,Math.floor(b*.17));
   masonryWall(c,x,y+b-pl,w,pl,p,s,t,'stone');
   let n=Math.max(1,Math.round(w/74));for(let j=0;j<=n;j++){let u=R(x+w*j/n)-(j===n?5:2);timber(c,u,y+beam,6,b-pl-beam,p,t,true);rect(c,shade(p.trim,-23),u-1,y+beam+2,8,4);rect(c,shade(p.trim,-13),u-1,y+b-pl-3,8,3)}
   timber(c,x,y+beam,w,4,p,t,false);rect(c,shade(p.beam,-11),x,y,w,beam);rect(c,shade(p.trim,7),x,y+2,w,1);
   if(t>=4){rect(c,shade(p.trim,-14),x,y+beam+5,w,1);for(let j=12;j<w-4;j+=19){rect(c,shade(p.trim,-8),x+j-2,y+beam+2,5,2);rect(c,shade(p.beam,-14),x+j,y+beam+4,1,3)}}
 }else if(timbered){
   plaster(c,x,y,w,b,p,s);
   let pan=Math.min(22+(t>=4?3:0),Math.floor(b*.32)),top=6;
   wainscot(c,x,y+b-pan,w,pan,p,s,t);
   // Structural bays. Spacing is tied to wall span, not duplicated full scenes.
   let bays=Math.max(1,Math.round(w/(t>=4?69:78))),bw=w/bays,dh=b-pan-8;
   for(let j=0;j<=bays;j++){
    let u=R(x+j*bw),a=j>0&&j<bays?u-2:u+(j? -5:0);
    timber(c,a,y+5,5,b-pan-5,p,t,true)
   }
   if(dh>24){
    for(let j=0;j<bays;j++){
     if(mode==='panel'&&t>=4)continue;
     const u=R(x+j*bw),v=R(x+(j+1)*bw),left=((j+(s&1))&1)===0;
     // Offset joist brace at the outer part of alternate bays, not across windows.
     if((j%3===1||j===0&&bays===1)){
      const xa=left?u+6:v-6,xb=left?u+Math.min(19,bw*.32):v-Math.min(19,bw*.32);
      line(c,shade(p.beam,-13),xa,y+8,xb,y+dh*.56,4);
      line(c,shade(p.beam,4),xa+1,y+8,xb+1,y+dh*.56,1)
     }
    }
   }
   timber(c,x,y+b-pan-3,w,3,p,t,false);
 }else{
   masonryWall(c,x,y,w,b,p,s,t,mode);
   const plinth=Math.min(12,Math.floor(b*.24));
   // Base band is heavier stone; lintel and arch supports are integrated geometry.
   masonryWall(c,x,y+b-plinth,w,plinth,{...p,wall:p.wall.map(v=>v-18)},s+2907,t,'stone');
   rect(c,shade(p.wall,16),x,y+b-plinth,w,2);
   rect(c,shade(p.wall,-32),x,y+b-plinth+2,w,1);
   if((kind==='tavern'||kind==='civic'||kind==='suite'||kind==='warehouse')&&b>=57){
    const pan=Math.min(18,Math.floor(b*.24));wainscot(c,x,y+b-pan-3,w,pan,p,s+131,t);carvedBand(c,x,y+b-pan-7,w,p,t);
   }
   if(mode==='stonebeam'||mode==='gothic'||mode==='limestone'){
    const n=Math.max(1,Math.round(w/(mode==='gothic'?104:102)));
    for(let j=1;j<n;j++){
     let u=R(x+w*j/n);
     // Do not clutter corridor walls with oversized structural elements.
     if(offDoor(u,7,openings))continue;
     if(mode==='stonebeam'){timber(c,u-5,y+5,11,b-plinth-5,p,t,true);rect(c,shade(p.beam,-22),u-6,y+5,13,3);rect(c,shade(p.beam,14),u-5,y+8,11,2);rect(c,shade(p.trim,-28),u-5,y+b-plinth-7,11,2);
     rect(c,shade(p.trim,-10),u-1,y+16,3,Math.max(1,b-plinth-30));rect(c,shade(p.beam,-16),u-6,y+b-plinth-5,13,5)}
     else{
      const ww=mode==='gothic'?11:8;
      rect(c,shade(p.wall,-13),u-ww/2,y+5,ww,b-plinth-4);
      rect(c,shade(p.wall,17),u-ww/2,y+5,2,b-plinth-4);
      rect(c,shade(p.wall,-20),u+ww/2-1,y+5,2,b-plinth-4);
      rect(c,shade(p.wall,8),u-ww/2-2,y+b-plinth-7,ww+4,3);rect(c,shade(p.wall,-18),u-ww/2-3,y+b-plinth-4,ww+6,4);rect(c,shade(p.wall,18),u-ww/2-2,y+b-plinth-4,ww+4,1);
      rect(c,shade(p.wall,12),u-ww/2-2,y+6,ww+4,3);rect(c,shade(p.wall,-13),u-ww/2-1,y+9,ww+2,2)
     }
    }
   }
 }
 // Windows have purposeful positions and distinct proportions by building, not
 // the same furnished room graphic repeated. Vertical links reserve their x-range.
 let win=p.window,n=String(z.k||'').toLowerCase(),roomy=(w>=70&&b>=31);
 if(/crypt|vault|pantry|pan$|gal|corridor|passage|store$|armory/.test(n))win=null;
 if(win&&roomy){
  let count=w<145?1:w<315?2:w<470?3:4;
  if(/suite|bath|vest|relic|apoth|rite|office/.test(n))count=Math.min(count,1);
  if(win==='vent')count=Math.min(count,2);
  let hh=win==='gothic'?Math.floor(b*.65):win==='vent'?Math.min(19,Math.floor(b*.37)):Math.min(47,Math.floor(b*.58));
  let ww=win==='gothic'?Math.min(31,Math.floor(hh*.66)):win==='vent'?Math.min(21,Math.floor(w*.20)):Math.min(37,Math.floor(hh*.8));
  let vy=y+(win==='vent'?10:Math.max(7,Math.floor(b*.13)));
  for(let j=0;j<count;j++){
   let bay=mode==='gothic'||mode==='stonebeam'||mode==='limestone'?Math.max(1,Math.round(w/102)):mode==='timber'||mode==='panel'?Math.max(1,Math.round(w/(t>=4?69:78))):0;
   let bi=bay&&Math.floor((j+.5)*bay/count),u=bay>=count?R(x+w*(bi+.5)/bay):R(x+w*(j+1)/(count+1)),a=u-ww/2;
   if(offDoor(u,ww*.62+5,openings))continue;
   windowFrame(c,a,vy,ww,hh,p,win,t,s+j*131);
   if(win!=='vent'&&b>=55&&(kind==='tavern'||kind==='civic'||kind==='suite')){
    // Wall-mounted warm reflected architectural light under window recess.
    // Clipped to wall surface: cannot illuminate/overlay sprites or obstruct doors.
    const glow=c.createRadialGradient(u,vy+hh,4,u,vy+hh,Math.min(32,b*.46));glow.addColorStop(0,'rgba(241,178,93,.15)');glow.addColorStop(1,'rgba(241,178,93,0)');c.fillStyle=glow;c.fillRect(u-36,vy+hh-8,72,Math.min(37,b-vy+y-hh+8));
   }
  }
 }
 // Wall cap & floor/wall join. This continuous band prevents wallpaper seams.
 if(timbered){timber(c,x,y,w,6,p,t,false);if(t>=3)carvedBand(c,x,y,w,p,t)}
 else if(mode!=='martial'){
  rect(c,shade(p.wall,-23),x,y,w,6);
  rect(c,shade(p.wall,20),x,y+1,w,2);
  rect(c,shade(p.wall,0),x,y+3,w,1);
  rect(c,shade(p.wall,-30),x,y+5,w,1);
  if((kind==='tavern'||kind==='civic'||kind==='warehouse')&&t>=3)carvedBand(c,x,y,w,p,t);
  if(kind==='chapel'&&t>=4){rect(c,shade(p.trim,-28),x,y+8,w,1);for(let j=12;j<w-4;j+=16)rect(c,shade(p.trim,-12),x+j,y+6,3,3)}
 }
 rect(c,shade(p.joint,-2),x,y+b-3,w,3);
 rect(c,shade(timbered?p.beam:p.wall,13),x,y+b-3,w,1);
 rect(c,shade(timbered?p.beam:p.wall,-12),x,y+b-1,w,1);
 c.restore();
 // Physically motivated wall-base shadow; subtle and attached, never overlays props.
 const grad=c.createLinearGradient(0,y+b,0,y+b+12);grad.addColorStop(0,'rgba(12,9,13,.36)');grad.addColorStop(1,'rgba(12,9,13,0)');
 c.fillStyle=grad;c.fillRect(x+2,y+b,w-4,Math.min(12,z.h-b));
 const wallShade=c.createLinearGradient(0,y,0,y+b);wallShade.addColorStop(0,'rgba(11,8,14,.10)');wallShade.addColorStop(.45,'rgba(11,8,14,0)');wallShade.addColorStop(1,'rgba(11,8,14,.19)');c.fillStyle=wallShade;c.fillRect(x,y,w,b);
}
function offDoor(x,r,list){return list.some(q=>Math.abs(q.x-x)<q.w/2+r)}
function zonesOf(D){return Array.isArray(D.zones)&&D.zones.length?D.zones:[{k:'main',x:0,y:0,w:D.W,h:D.H,wall:Math.min(76,D.H*.25)}]}
function linksOf(D,zones){
 const m=new Map(zones.map(z=>[z.k,z]));let out=[];
 for(let L of D.links||[]){
  let a=m.get(L.a),b=m.get(L.b);if(!a||!b||!Array.isArray(L.pa)||!Array.isArray(L.pb))continue;
  let horizontal=Math.abs(L.pa[0]-L.pb[0])>Math.abs(L.pa[1]-L.pb[1]);let w=Math.max(8,Number(L.w)||20);
  if(horizontal){let left=a.x<=b.x?a:b,right=left===a?b:a;
   out.push({horizontal,left,right,x:(left.x+left.w+right.x)/2,y:(L.pa[1]+L.pb[1])/2,w,L});
  }else{let upper=a.y<=b.y?a:b,lower=upper===a?b:a;
   out.push({horizontal,upper,lower,x:(L.pa[0]+L.pb[0])/2,y:lower.y,w,L})
  }
 }return out
}
function sideCut(c,z,p,t,links,D){
 let x=z.x,y=z.y,w=z.w,h=z.h,b=z.wall||0,cw=4;
 const edge=shade(p.joint,-5),rim=shade(p.wall,10),face=shade(p.beam,-14);
 // Cutaway side thickness stays entirely in the architectural perimeter; no
 // walkable collision is invented. Door gaps are opened in pass 3 below.
 for(let bx of [x,x+w-cw]){
  rect(c,edge,bx,y+b,cw,h-b);
  rect(c,face,bx+1,y+b,2,h-b);
  rect(c,rim,bx+(bx===x?1:2),y+b,1,h-b);
 }
 rect(c,edge,x,y+h-4,w,4);rect(c,face,x+1,y+h-3,w-2,2);rect(c,rim,x+2,y+h-4,w-4,1);
 // Corner joints connect the back structural wall to its cutaway sides.
 for(let bx of [x,x+w-cw]){
  rect(c,shade(p.joint,-3),bx,y,4,b+3);rect(c,shade(p.wall,8),bx+1,y+2,1,b+1);
  rect(c,shade(p.wall,-4),bx,y+b-3,4,3)
 }
}
function sideDoor(c,q,k,s,t){
 const {left,right,x,y,w}=q,p=material(k,right,t),gap=Math.max(0,right.x-(left.x+left.w));
 const xa=left.x+left.w-5,xb=right.x+5,yy=R(y-w*.5),hh=R(w);
 // Fill only the actual link aperture across the thin adjacent cutaway walls.
 floorMaterial(c,xa,yy,Math.max(10,xb-xa),hh,p,s,t);
 let col=shade(p.beam,-7),rim=shade(p.trim,-3);
 for(let dy of [0,hh]){rect(c,shade(p.joint,-8),xa-1,yy+dy-2,xb-xa+2,4);rect(c,col,xa,yy+dy-1,xb-xa,2);rect(c,rim,xa,yy+dy-1,xb-xa,1)}
 // Door jambs are part of the side walls, never cover the open walk line.
 for(let bx of [left.x+left.w-3,right.x+1])for(let dy of [-1,hh-1]){
  rect(c,shade(p.beam,-14),bx-1,yy+dy-3,4,7);rect(c,shade(p.trim,-4),bx,yy+dy-2,1,5)
 }
}
function rearDoor(c,q,k,s,t){
 const {upper,lower,x,y,w,L}=q,p=material(k,lower,t),b=Math.max(0,lower.wall||0);
 const upperEnd=upper.y+upper.h,top=Math.min(upperEnd-4,y),bottom=Math.max(y+b+5,top+10);
 const xx=R(x-w/2),ww=R(w),hh=R(bottom-top);
 // Replace the back-wall pixels in the door opening, so the walk corridor
 // reads as a physical connection instead of a wallpaper seam.
 floorMaterial(c,xx,top,ww,hh,p,s,t);
 if(L.st){
  // Native stairs already traverse this link; give their treads real geometry.
  let count=Math.max(3,Math.min(10,Math.floor(hh/6))),dy=hh/count;
  for(let i=0;i<count;i++){let sy=top+i*dy;rect(c,shade(p.floor,-7+i%2*3),xx,sy,ww,dy);rect(c,shade(p.floor,10),xx+1,sy,ww-2,1);rect(c,shade(p.joint,3),xx,sy+dy-1,ww,1)}
 }else{
  rect(c,shade(p.floor,9),xx+1,top,ww-2,1);rect(c,shade(p.floor,-9),xx+1,bottom-1,ww-2,1);
 }
 const frame=t>=4?shade(p.trim,-12):shade(p.beam,4),ret=shade(p.joint,-9);
 for(let u of [xx-3,xx+ww]){
  rect(c,ret,u,top,3,hh);rect(c,frame,u+1,top+1,1,hh-2)
 }
 rect(c,shade(p.beam,-13),xx-1,y,ww+2,3);rect(c,shade(p.trim,-9),xx-1,y+1,ww+2,1);
 const g=c.createLinearGradient(0,y,0,y+8);g.addColorStop(0,'rgba(12,7,12,.27)');g.addColorStop(1,'rgba(12,7,12,0)');c.fillStyle=g;c.fillRect(xx,y+3,ww,8)
}
function exitDoor(c,D,zones,k,s,t){
 if(!Array.isArray(D.door)||!zones.length)return;
 const [x,y]=D.door,z=zones.find(a=>x>=a.x&&x<=a.x+a.w&&y>=a.y&&y<=a.y+a.h)||zones[zones.length-1];
 if(!Number.isFinite(x)||!Number.isFinite(y))return;
 const p=material(k,z,t),ww=26,y0=Math.min(y-5,z.y+z.h-8),xx=R(x-ww/2);
 floorMaterial(c,xx,y0,ww,Math.max(7,D.H-y0),p,s,t);
 rect(c,shade(p.beam,-9),xx-4,y0,3,Math.min(11,D.H-y0));
 rect(c,shade(p.beam,-9),xx+ww+1,y0,3,Math.min(11,D.H-y0));
 rect(c,shade(p.trim,6),xx-3,y0+1,1,Math.min(8,D.H-y0-1));rect(c,shade(p.trim,6),xx+ww+2,y0+1,1,Math.min(8,D.H-y0-1));
 rect(c,shade(p.floor,12),xx,y0,ww,1);
}
function contactShadows(c,D){
 for(const it of D.items||[]){
  const s=it.s||{},k=String(s.valeKey||'');
  if(!k||!(s.w>=8)||!(s.h>=10)||!Number.isFinite(it.x)||!Number.isFinite(it.y))continue;
  if(/^(rag|blk|quilt|rug|ropeRing|target|tubF|leak|wax|candle|coat|notice|boots|rat|mop|bottles|curtain|daggers|robes|bale)/.test(k))continue;
  const rx=Math.max(4,s.w*.44),ry=Math.max(1.7,Math.min(5,s.h*.12));
  c.save();c.translate(it.x,it.y-1);c.scale(1,ry/rx);
  const gr=c.createRadialGradient(0,0,rx*.19,0,0,rx);gr.addColorStop(0,'rgba(9,6,11,.32)');gr.addColorStop(1,'rgba(9,6,11,0)');c.fillStyle=gr;
  c.fillRect(-rx,-rx,rx*2,rx*2);c.restore()
 }
}
let cache=null,built=0;
function clear(){if(cache?.canvas){cache.canvas.width=1;cache.canvas.height=1}cache=null}
function create(k,D,t){
 let canvas=document.createElement('canvas');canvas.width=D.W;canvas.height=D.H;
 const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;
 rect(c,'#100e17',0,0,D.W,D.H);
 const zones=zonesOf(D),links=linksOf(D,zones);
 // Pass 1: continuous architectural materials at world scale.
 for(let z of zones){
  const h=Math.max(0,z.h-z.wall),kind=theme(k,z),p=material(k,z,t),s=hash(k+'|'+z.k+'|room39');
  if(h){floorMaterial(c,z.x,z.y+z.wall,z.w,h,p,s,t);edgeTrim(c,z.x,z.y+z.wall,z.w,h,p,t);inlay(c,z,p,t,kind)}
 }
 // Pass 2: walls, columns, cutaway sides. Openings reserved before detail drawing.
 for(let z of zones){
  const kind=theme(k,z),p=material(k,z,t),s=hash(k+'|'+z.k+'|wall39');
  wallArchitecture(c,z,p,s,t,kind,links.filter(q=>!q.horizontal&&q.lower===z));
  sideCut(c,z,p,t,links,D)
 }
 // Pass 3: only native access links and exterior threshold.
 for(let q of links){let s=hash(k+'|'+q.L.a+'|'+q.L.b);if(q.horizontal)sideDoor(c,q,k,s,t);else rearDoor(c,q,k,s,t)}
 exitDoor(c,D,zones,k,hash(k+'|exit'),t);contactShadows(c,D);
 built++;
 return canvas
}
function draw(c,k,D,_t){
 if(!c||!D||!Number.isFinite(D.W)||!Number.isFinite(D.H)||D.W<1||D.H<1)return false;
 const t=level(k,D);
 if(!cache||cache.D!==D||cache.k!==k||cache.t!==t||cache.w!==D.W||cache.h!==D.H){
  clear();cache={D,k,t,w:D.W,h:D.H,canvas:create(k,D,t)}
 }
 c.save();c.imageSmoothingEnabled=false;c.drawImage(cache.canvas,0,0);c.restore();return true
}
function status(){return{built,cached:!!cache,w:cache?.w||0,h:cache?.h||0,k:cache?.k||'',tier:cache?.t||0}}
return {draw,clear,theme,material,status,setMaterialImage,ready:()=>!!materialImage,version:'39.4'};
})();
