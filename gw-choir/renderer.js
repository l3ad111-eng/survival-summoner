// Paint only. All coordinates and blockers belong to ChoirGeo.
globalThis.ChoirArt=(()=>{
 const workerContext=typeof document==='undefined';
 const {ChoirGeo,ChoirAtlas}=globalThis.GW_CORE;
 const geo=ChoirGeo,origin=new URL('.',workerContext?self.location.href:document.currentScript.src);
 let im=workerContext?null:new Image();
 let ready;
 if(workerContext){ready=fetch(new URL('assets/atlas.png',origin)).then(r=>{if(!r.ok)throw Error('atlas '+r.status);return r.blob()}).then(b=>createImageBitmap(b)).then(img=>{im=img});}
 else {im.src=new URL('assets/atlas.png',origin);ready=typeof im.decode==='function'?im.decode():new Promise((resolve,reject)=>{if(im.complete&&im.naturalWidth)resolve();else{im.addEventListener('load',resolve,{once:true});im.addEventListener('error',reject,{once:true});}});}
 ready.catch(()=>{});
 const reduced=workerContext?{matches:false}:matchMedia('(prefers-reduced-motion:reduce)');
 const cache=new Map(),stride=480,S=2,N=stride/S;
 let scene,grid,mini,rejectedMap=null,terrainWorker=null,watchdog=null,token=0,building=false,readyCount=0,total=70,lastError='';
 const propMeta=new WeakMap();
 function clean(){clearTimeout(watchdog);watchdog=null;if(terrainWorker){terrainWorker.terminate();terrainWorker=null;}token++;for(const b of cache.values()){if(typeof b.close==='function')b.close();else{b.width=1;b.height=1;}}cache.clear();building=false;readyCount=0;lastError='';mini=null;}
 // An old or partially cached map must never be layered into Choir Reach.
 // Only semantic prop identifiers present in the new atlas are accepted.
 function compatibleMap(m){return !!(m&&m.id==='choir-1'&&m.W===4800&&m.H===3200&&
   Array.isArray(m.props)&&Array.isArray(m.walls)&&Array.isArray(m.roads)&&Array.isArray(m.forests)&&
   Array.isArray(m.highGrounds)&&Array.isArray(m.objectives)&&Array.isArray(m.crossings)&&Array.isArray(m.weatherZones)&&
   m.bases&&m.props.every(p=>p&&Object.prototype.hasOwnProperty.call(ChoirAtlas,p.id))&&
   m.walls.every(w=>w&&Object.prototype.hasOwnProperty.call(ChoirAtlas,w.skin))&&
   m.crossings.every(b=>b&&Object.prototype.hasOwnProperty.call(ChoirAtlas,'bridge_'+b.kind)));
 }
 function release(){clean();scene=null;grid=null;rejectedMap=null;}
 function use(m){
 if(m===scene&&scene)return true;
 if(m===rejectedMap&&lastError)return false;
 if(!compatibleMap(m)){release();rejectedMap=m;lastError='incompatible Choir Reach map';return false;}
 clean();scene=m;rejectedMap=null;grid=new Map();
 for(const p of m.props){const key=(p.x>>8)+32*(p.y>>8);if(!grid.has(key))grid.set(key,[]);grid.get(key).push(p)}
 return true;
 }
 function visibleProps6(x,y,X,Y){
 let arr=[];for(let j=Math.max(0,y>>8);j<=Y>>8;j++)for(let i=Math.max(0,x>>8);i<=X>>8;i++)for(let p of grid.get(i+j*32)||[])if(p.x>=x&&p.x<=X&&p.y>=y&&p.y<=Y)arr.push(p);return arr
 }
 const cv=(w,h)=>workerContext?new OffscreenCanvas(w,h):Object.assign(document.createElement('canvas'),{width:w,height:h});
 function sprite(c,id,x,y,s,now=0){
 let a=ChoirAtlas[id],f=a.frames&&!reduced.matches?a.frames[(Math.floor(now/a.frameMs+x))%4]:null;
 if(im&&(im.naturalWidth||im.width))c.drawImage(im,f?f[0]:a.x,f?f[1]:a.y,a.w,a.h,Math.round(x-s*a.pivot[0]),Math.round(y-s*a.pivot[1]),Math.round(a.w*s),Math.round(a.h*s))
 }
 function shadow(c,x,y,w,h){c.fillStyle='rgba(15,9,25,.34)';c.beginPath();c.ellipse(x+w*.16,y,w,h,0,0,Math.PI*2);c.fill()}
 function propDraw5(c,p,now,own){
 const {id,x,y,sc:s}=p,a=ChoirAtlas[id];if(a.layer==='low')return;
 c.save();c.imageSmoothingEnabled=false;
 let footprint=propMeta.get(p);if(!footprint){footprint=geo.propsFootprints(p);propMeta.set(p,footprint);}for(let q of footprint)shadow(c,q.x,q.y,Math.max(12,q.rx*1.26),q.ry+5);
 if(own&&y>own.y&&y-own.y<a.h*s+50&&Math.abs(x-own.x)<a.w*s/2+14)c.globalAlpha=.46;
 sprite(c,id,x,y,s,now);
 if(a.light){let Y=y+(a.light[1]-a.pivot[1])*s,r=s*26;let g=c.createRadialGradient(x,Y,1,x,Y,r);g.addColorStop(0,'#ffda7199');g.addColorStop(.3,'#ff893649');g.addColorStop(1,'#f8741800');c.fillStyle=g;c.fillRect(x-r,Y-r,2*r,2*r)}
 c.restore()
 }
 function wall5(c,w){c.save();c.imageSmoothingEnabled=false;shadow(c,w.x+w.w/2,w.y+16,w.w*.56,16);sprite(c,w.skin,w.x+w.w/2,w.y+w.h/2,w.w/32);c.restore()}
 function hash(x,y){let a=Math.imul(x,15571)^Math.imul(y,31337);a=Math.imul(a^(a>>>15),1697167);return ((a^(a>>>14))>>>0)/4294967296}
 function noise(x,y){let i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b}
 function paths(c,m){c.beginPath();for(let r of m.roads){c.moveTo(...r[0]);for(let j=1;j<r.length;j++)c.lineTo(...r[j])}c.lineCap=c.lineJoin='round'}
 function ring(c,x,y,r,k,w=2){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.strokeStyle=k;c.lineWidth=w;c.stroke()}
 const palette=['202d31','273735','304239','3a4a39','465239','515a3d','676642','7c704a','908258','4d4338','635143','79604a','8c7054','a18461','153045','1b4052','215065','346979','68999a','a8c8b3','38424a','51575a','736758','988363','292537','403849','554957','665566','857064','b6966c'].map(s=>parseInt(s,16));
 function chunk(m,i,j){
 const key=i+16*j;if(cache.has(key)){const a=cache.get(key);cache.delete(key);cache.set(key,a);return a}
 const g=cv(N,N),c=g.getContext('2d',{willReadFrequently:true}),X=i*stride,Y=j*stride;
 c.save();c.scale(1/S,1/S);c.translate(-X,-Y);paths(c,m);
 for(let w=140;w>=12;w-=12){c.lineWidth=w;c.strokeStyle='rgb('+(245-w)+',0,0)';c.stroke()}c.restore();
 const pixels=c.getImageData(0,0,N,N),d=pixels.data;
 const trees=m.forests.filter(q=>q.x<X+540&&q.y<Y+540&&q.x+q.w>X-60&&q.y+q.h>Y-60);
 const hgs=m.highGrounds,discs=[...m.objectives,...Object.values(m.bases).map(b=>({x:b.cx,y:b.cy,r:215}))].filter(q=>q.x>X-280&&q.x<X+760&&q.y>Y-280&&q.y<Y+760);
 for(let v=0;v<N;v++){
 let y=Y+v*S,[cx,r]=geo.channel(X>=2400,y);
 for(let u=0;u<N;u++){
 let x=X+u*S,k=(v*N+u)*4,f=hash(x,y),t=noise(x/24,y/17),a=noise(x/126,y/98),z=(t-.5)*.43+(a-.5)*.67+(f-.5)*.16+noise(x/6,y/5)*.19;
 let b=Math.abs(x-cx)-r,q=d[k]+z*72,l=0;
 if(b<0){
 let wave=noise(x/26,y/4);l=b>-4?19:b>-13?18:b>-25?17:b>-49?16:wave>.6?15:14;if(wave>.77)l=Math.min(19,l+2);
 }else if(b<32+z*25){l=b<6?20:b<14?21:b<23?22:23}
 else if(q>117){l=Math.max(9,Math.min(13,Math.floor(9+(q-117)/36+z*2)));if(f<.03)l--;if(q>168&&q<192&&t>.43)l=Math.max(9,l-1)}
 else{
 let shaded=trees.some(g=>geo.forestContains6(g,x,y)),elev=hgs.some(g=>x>=g.x&&x<g.x+g.w&&y>=g.y&&y<g.y+g.h);
 l=Math.max(0,Math.min(8,Math.floor(4+z*7-(shaded?2:0)+(elev?1:0))));
 if(elev&&t>.63)l=21;if(f<.018)l=Math.max(0,l-2)
 }
 for(let o of discs){let dx=x-o.x,dy=y-o.y,rad=Math.sqrt(dx*dx+dy*dy);
 if(rad<o.r+16){let line=((x+(y%24<12?12:0))%24<2||y%12<2);l=line?24:25+Math.floor(hash(x>>4,y>>4)*2+z);if(Math.abs(rad-o.r)<4||Math.abs(rad-o.r+16)<3||Math.abs(rad-o.r*.53)<2)l=28;if(rad>o.r+7)l=24}
 }
 const color=palette[l];d[k]=color>>16;d[k+1]=color>>8&255;d[k+2]=color&255;d[k+3]=255
 }}
 c.putImageData(pixels,0,0);c.scale(1/S,1/S);c.translate(-X,-Y);c.imageSmoothingEnabled=false;
 // Skeletal tufts, paving fragments, and pebbles, clustered on exposed soil.
 for(let yy=0;yy<stride;yy+=12)for(let xx=0;xx<stride;xx+=14){
 const x=X+xx,y=Y+yy,t=hash(x,y);if(t<.66||geo.bank(x,y)<40)continue;
 const idx=(yy/2*N+xx/2)*4,red=d[idx],green=d[idx+1];
 if(red+5<green&&noise(x/75,y/64)>.42){
 c.fillStyle='#232b2988';c.fillRect(x,y+2,10,3);c.fillStyle=t>.9?'#bc9653':'#7d834b';
 c.fillRect(x+2,y-4,2,6);c.fillRect(x+6,y-2,2,4);c.fillRect(x,y-6,2,2);
 }else if(red-green>21&&t>.86){
 c.fillStyle='#402e3266';c.fillRect(x,y,8,4);c.fillStyle='#c3986e';c.fillRect(x,y,6,2)
 }}
 for(let o of discs){
 for(let i=0;i<8;i++){c.save();c.translate(o.x,o.y);c.rotate(i*Math.PI/4);c.fillStyle='#282232';c.beginPath();c.moveTo(0,-o.r-15);c.lineTo(12,-o.r);c.lineTo(0,-o.r+33);c.lineTo(-12,-o.r);c.fill();c.fillStyle='#edbd6d';c.fillRect(-3,-o.r-4,6,13);c.restore()}
 ring(c,o.x,o.y,30,'#ba935e',4);ring(c,o.x,o.y,38,'#271d34',4)
 }
 for(let b of m.crossings){if(b.cx<X-255||b.cx>X+735||b.cy<Y-160||b.cy>Y+640)continue;
 if(b.raised){c.fillStyle='#0e17267a';c.fillRect(b.cx-240,b.cy+82,480,35);for(let x=-200;x<230;x+=96){c.fillStyle='#1f1d2c';c.fillRect(b.cx+x,b.cy+85,31,36);c.fillStyle='#51445a';c.fillRect(b.cx+x,b.cy+85,11,31)}}
 if(!b.raised){c.save();c.beginPath();c.rect(b.x,b.y,b.w,b.width);c.clip();c.fillStyle='#aeceab36';c.fillRect(b.x,b.y,b.w,b.h)}
 for(let n=-192;n<=192;n+=96)sprite(c,'bridge_'+b.kind,b.cx+n,b.cy,3);
 if(!b.raised)c.restore()
 }
 for(let p of visibleProps6(X-60,Y-50,X+540,Y+540))if(ChoirAtlas[p.id].layer==='low')sprite(c,p.id,p.x,p.y,p.sc);
 cache.set(key,g);return g
 }
 function drawArt4(c,m,x,y,X,Y){
 if(!use(m))return;c.save();c.imageSmoothingEnabled=false;c.fillStyle='#131421';c.fillRect(x,y,X-x,Y-y);
 c.beginPath();c.rect(0,0,m.W,m.H);c.clip();for(let j=Math.max(0,Math.floor(y/stride));j<=Math.min(6,Y/stride);j++)for(let i=Math.max(0,Math.floor(x/stride));i<=Math.min(9,X/stride);i++){const tile=cache.get(i+16*j);if(tile)c.drawImage(tile,i*stride,j*stride,stride,stride);}
 c.restore()
 }
 function water5(c,m,now,x,y,X,Y){
 if(reduced.matches)return;
 c.save();c.fillStyle='#b5ebd344';
 for(let k=0;k<2;k++)for(let j=Math.max(0,Math.floor(y/27));j<Math.min(119,Y/27);j++){
 let v=j*27+now*.012%27,[mid,r]=geo.channel(k,v),u=mid+(hash(k,j)-.5)*r*1.43;
 if(u>x&&u<X&&!m.crossings.some(b=>geo.crossContains6(b,u,v,-35)))c.fillRect(Math.round(u/2)*2,Math.round(v/2)*2,10+Math.round(6*Math.sin(now/540+j)),2)}
 c.restore()
 }
 function boundaries(c,m){
 c.save();c.setLineDash([10,12]);c.lineWidth=2.5;
 for(let z of m.weatherZones.slice(1)){c.beginPath();z.poly.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.strokeStyle={blood:'#ff6478aa',rain:'#6fbcfaaa',fog:'#cee7dfaa',storm:'#be94ffaa',snow:'#efffffaa'}[z.wx];c.stroke()}
 c.restore()
 }
 function minimap(c,m,x,y,w,h){
 if(!use(m))return;if(!mini){mini=cv(360,240);let a=mini.getContext('2d');a.scale(.075,.075);a.fillStyle='#394338';a.fillRect(0,0,4800,3200);
 for(let q of m.forests){a.beginPath();a.ellipse(q.x+q.w/2,q.y+q.h/2,q.w/2,q.h/2,0,0,7);a.fillStyle='#1a3029';a.fill()}
 paths(a,m);a.lineWidth=46;a.strokeStyle='#927962';a.stroke();
 a.fillStyle='#194767';for(let y=0;y<3200;y+=8)for(let i=0;i<2;i++){let [x,r]=geo.channel(i,y);a.fillRect(x-r,y,2*r,9)}
 for(let b of m.crossings){a.fillStyle=b.raised?'#dbad79':'#779cac';a.fillRect(b.x,b.cy-42,b.w,84)}
 for(let b of m.walls){a.fillStyle='#130e18';a.fillRect(b.x,b.y-20,b.w,60)}
 }c.drawImage(mini,x,y,w,h)
 }
 // Bake the exact original 240 × 240 terrain tiles once per map, never during battle rendering.
 // OffscreenCanvas workers isolate expensive pixels/noise from input and hero animation.
 const jobs=()=>Array.from({length:70},(_,k)=>[k%10,Math.floor(k/10)]);
 function prepare(m){
   if(!use(m))return;
   if(workerContext||building||readyCount===total||lastError)return;
   building=true;const id=token;let fallingBack=false;
   function fallback(){
     if(id!==token||fallingBack)return;fallingBack=true;clearTimeout(watchdog);watchdog=null;
     if(terrainWorker){terrainWorker.terminate();terrainWorker=null;}
     const remaining=jobs().filter(([i,j])=>!cache.has(i+16*j));let k=0;
     function step(){
       if(id!==token)return;
       if(k>=remaining.length){building=false;return;}
       try{const [i,j]=remaining[k++];chunk(m,i,j);readyCount=cache.size;setTimeout(step,0);}
       catch(e){lastError=String(e?.message||e);building=false;}
     }
     setTimeout(step,0);
   }
   ready.then(()=>{
     if(id!==token)return;
     if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'||typeof createImageBitmap==='undefined'){fallback();return;}
     try{
       terrainWorker=new Worker(new URL('terrain-worker.js?v=29208',origin));
       const resetWatchdog=()=>{clearTimeout(watchdog);watchdog=setTimeout(fallback,20000)};resetWatchdog();
       terrainWorker.onmessage=({data:d})=>{
         if(id!==token){d.tile?.close?.();return;}
         if(d.error){fallback();return;}
         if(d.tile){
           resetWatchdog();if(cache.has(d.key))d.tile.close?.();else cache.set(d.key,d.tile);
           readyCount=cache.size;
           if(readyCount===total){clearTimeout(watchdog);watchdog=null;building=false;terrainWorker?.terminate();terrainWorker=null;}
         }
       };
       terrainWorker.onerror=()=>fallback();
       const snapshot={};for(const key of ['id','W','H','props','roads','forests','highGrounds','objectives','bases','crossings','walls','weatherZones'])snapshot[key]=m[key];
       terrainWorker.postMessage({map:snapshot});
     }catch(e){fallback();}
   }).catch(e=>{if(id===token){lastError=String(e?.message||e);building=false}});
 }
 function prepared(m){prepare(m);return readyCount===total;}
 function progress(){return {done:readyCount,total,error:lastError};}
 if(workerContext){
   self.onmessage=async({data})=>{try{
     await ready;const m=data.map;if(!use(m))throw Error(lastError);
     for(const [i,j] of jobs()){
       const tile=chunk(m,i,j).transferToImageBitmap();
       cache.delete(i+16*j);
       self.postMessage({key:i+16*j,tile},[tile]);
     }
   }catch(e){self.postMessage({error:String(e?.message||e)});}};
 }

 function torchlight(c,scene,w,h,z,cam,alpha){
 c.save();c.translate(w/2,h/2);c.scale(z,z);c.translate(-cam.x,-cam.y);c.globalAlpha=Math.min(.85,alpha*1.6);
 for(let {p} of scene){if(!p)continue;const a=ChoirAtlas[p.id];if(!a.light)continue;
 let x=p.x,y=p.y+(a.light[1]-a.pivot[1])*p.sc,r=40*p.sc;
 let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#fff7b9');g.addColorStop(.2,'#ff952f6a');g.addColorStop(1,'#ff612200');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)}
 c.restore()
 }
 return {sceneFormat:'choir-1',compatibleMap,torchlight,drawArt4,water5,propDraw5,wall5,visibleProps6,sprite,minimap,boundaries,ready,image:im,prepare,prepared,progress,release,cacheSize:()=>cache.size}
})();
