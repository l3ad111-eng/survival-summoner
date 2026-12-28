window.WarpMap=(()=>{
 const D=WarpLayout,N=D.W/16,M=D.H/16,dir=[-1,1,N,-N],cell=(x,y)=>Math.floor(y/16)*N+Math.floor(x/16),point=i=>[i%N*16+8,(i/N|0)*16+8]
 const root='assets/warp/',image=async id=>{const a=new Image();a.src=root+id+'.webp';await a.decode();return a}
 let map,controller,atlas,epoch=0
 function release(){epoch++;controller?.abort();map=null;atlas=null}
 async function load(id){
  release();let gen=epoch;controller=new AbortController()
  const json=k=>fetch(root+k+'.json',{signal:controller.signal}).then(r=>r.json())
  let [data,bg,props,sprites,fauna,arena]=await Promise.all([json(id),image(id),image(id+'-props'),image('fauna'),json('fauna'),image(id+'-arena')])
  if(gen!==epoch)return false
  let rows=new Map();fauna.rows.forEach(([n,sh,c],i)=>{rows.set(n+c,i);rows.set(n,i);if(!rows.has(sh))rows.set(sh,i)})
  atlas={sprites,rows}
  map={...data,id,bg,arena,propsAtlas:props,buckets:[]}
  for(let pr of data.props)(map.buckets[pr[2]>>7]??=[]).push(pr)
  return true
 }
 const safe=(x,y)=>!!map&&x>=0&&x<D.W&&y>=0&&y<D.H&&map.nav[cell(x,y)]>'0'
 function path(a,b){
  if(!map||!a||!b||!safe(...a)||!safe(...b))return null
  let s=cell(...a),t=cell(...b),prev=new Int32Array(N*M).fill(-1),q=[s],nav=map.nav
  prev[s]=s
  // Dial queue with a small integer cost for unpaved ground.
  let bins=[q],best=new Int32Array(N*M).fill(1e8);best[s]=0
  search:for(let k=0;k<bins.length;k++)for(const u of bins[k]||[]){
   if(u===t)break search
   if(k>best[u])continue
   for(let d of dir){let v=u+d;if(!+nav[v])continue
    let w=k+(nav[v]==='2'?1:4)
    if(best[v]>w){best[v]=w;prev[v]=u;(bins[w]??=[]).push(v)}
   }
  }
  if(prev[t]<0)return null
  let r=[b];for(let v=t;v!==s;v=prev[v])r.push(point(v));r.push(point(s),a);r.reverse()
  let out=[a],last=0
  while(last<r.length-1){let j=Math.min(last+9,r.length-1);for(;j>last+1;j--)if(line(r[last],r[j]))break;out.push(r[j]);last=j}
  return out
 }
 function line(a,b){let dx=b[0]-a[0],dy=b[1]-a[1],n=Math.ceil(Math.hypot(dx,dy));for(let k=1;k<n;k++)if(!safe(a[0]+dx*k/n,a[1]+dy*k/n))return false;return true}
 function world(c,x,y,w,h,now,E,vis,team){
  if(!map)return
  let sx=Math.max(0,Math.floor(x/2)),sy=Math.max(0,Math.floor(y/2)),sw=Math.min(map.bg.width-sx,Math.ceil(w/2)+2),sh=Math.min(map.bg.height-sy,Math.ceil(h/2)+2)
  c.drawImage(map.bg,sx,sy,sw,sh,2*sx,2*sy,2*sw,2*sh)
  c.fillStyle=['#9cffff','#ffbf6a','#fff7d0'][['inner','outer','prime'].indexOf(map.id)]
  for(let [u,v]of map.foam)if(vis(u,v)){c.globalAlpha=.35+.27*Math.sin(u+now/480);c.fillRect(u+Math.round(Math.sin(v+now/800)*4),v,8,1)}
  c.globalAlpha=1
  const props=map.propsAtlas
  for(let j=Math.max(0,(y-30)>>7);j<=((y+h+192)>>7);j++)for(let [i,u,v]of map.buckets[j]||[])if(vis(u,v,182)){
   E.push([v,()=>{if(team.some(t=>t.y<v&&t.y>v-140&&Math.abs(t.x-u)<46))c.globalAlpha=.46
    c.drawImage(props,i%8*80,(i>>3)*104,80,104,u-80,v-188,160,208);c.globalAlpha=1}])
  }
 }
 function air(c,now,vis){
  for(let [x,y] of map.lights)if(vis(x,y,72)){
   c.globalAlpha=.35+.22*Math.sin(now/390+x);c.fillStyle=map.id==='outer'?'#ffaa55':'#fff3b1'
   for(let i=0;i<5;i++)c.fillRect(x+Math.round(Math.sin(i*27+now/900)*14),y-((now/42+x+i*21)%52|0),2,2)
  }c.globalAlpha=1
 }
 function beast(c,m,t,b,sc=1){
  if(!atlas)return false
  let {rows,sprites}=atlas,k=m.sh||m.k,name=m.n?.replace(/^จ่าฝูง/,''),row=rows.get(name+m.col)??rows.get(name)??rows.get(k)
  if(row==null)return false
  let q=b?.cur?.a?.u===m?b.cur:null,phase=q?q.t/Math.max(.001,q.hit):0,fly=/bat|gargoyle|harpy|eye|elem|wraith|banshee/.test(k)
  let run=m.raid||q?.mode==='dash',move=run||m.mv||b?.ph==='walk'||b?.ph==='enter'||m.walk||Math.abs(m.vx||0)>1,fr=m.hit>0?9:q?(phase>=1?7:q.mode==='cast'?8:phase<.5?4:6):((run?4:move?2:0)+((t/(move?135:fly?210:510)+row)|0)%2)
  let u=m.x,v=m.y,scale=sc*(m.k?(k==='rab'?.36:.59):b?.cur||b?.hs?(m.kind==='boss'?1.09:.86):m.kind==='boss'?1.35:.69)
  let death=0
  if(m.dead){if(!m.d0)m.d0=performance.now();death=Math.min(1,(performance.now()-m.d0)/850);if(death===1)return true;fr=9}
  c.save();c.imageSmoothingEnabled=false;c.translate(u,v);c.fillStyle='#0b071878';c.beginPath();c.ellipse(0,0,13*scale,3*scale,0,0,7);c.fill()
  const facing=(m.dir>0||m.vx>0)?-1:1;c.scale(facing*scale,scale)
  let col=m.col||'#ffcb6c'
  if(m.el||m.kind==='mini'||m.kind==='boss'){
   c.strokeStyle=m.kind==='boss'?'#ffc364':col;c.lineWidth=1;c.beginPath();c.ellipse(0,-1,17,4,0,0,7);c.stroke()
   // Rank marks are materialized on the actor transform, outside the hit logic.
   const ruler=m.kind==='boss',leader=m.kind==='mini'
   c.save();c.globalAlpha*=1-death
   for(let side of [-1,1]){
    c.fillStyle=ruler?'#ffc56b':leader?'#99f8ff':'#fe5265'
    for(let j=0;j<4;j++){
     const x=side*(13+j*2),y=-7-j*2-Math.round(1.7*Math.sin(row+t/233+j*.4))
     c.fillRect(x-1,y,2,3)
     if(leader||ruler)c.fillRect(x-3,y-3-j,2,4)
     if(ruler)c.fillRect(x-2,y-8,2,1)
    }
   }
   const crest=ruler?['.....x.....','x...xxx...x','xx...x...xx','xxx.xxx.xxx','..xxxxxxx..','...xxxxx...']:leader?['...x...','..xxx..','xx.x.xx','.xxxxx.','...x...']:['x...x','xx.xx','.xxx.','..x..']
   crest.forEach((line,y)=>{for(let x=0;x<line.length;x++)if(line[x]==='x'){c.fillStyle=y===1?'#fffbdd':ruler?'#ffc56b':leader?'#99f8ff':'#ff6274';c.fillRect(x-(line.length>>1),y-44,1,1)}})
   c.restore()
  }
  if(m.dodge>0)c.translate(2,-Math.round(Math.sin(Math.min(1,m.dodge/.28)*Math.PI)*5));if(fly)c.translate(0,Math.round(-4+Math.sin(t/230)*2))
  if(death){c.globalAlpha=1-death;c.rotate(death*1.44);c.translate(0,death*9)}
  else if(m.hit>0){c.translate(2,0);c.rotate(.12)}
  if(q&&!death){let T=q.T||b.hs.find(a=>!a.ko)
   if(T&&phase<=1.4){
    let x=(T.x-u)*facing/scale,y=(T.y-v-19)/scale+(fly?Math.round(4-Math.sin(t/230)*2):0),p=Math.min(1,Math.max(0,(phase-.4)/.6))
    c.save();c.strokeStyle=col;c.fillStyle=col;c.globalAlpha=Math.min(1,Math.max(0,(1.4-phase)*3));c.lineWidth=1.6
    const a=-10+(x+10)*p,h=-15+(y+15)*p-Math.sin(p*Math.PI)*(row%4)*3
    if(q.mode==='cast'||/elem|naga|tentacle|eye|lich|imp|drake|shroom/.test(k)){
     for(let j=0;j<7;j++){c.globalAlpha*=.84;c.fillRect(a+2*j,h+Math.sin(j+row)*2,5-j/2,4-j/3)}
     c.fillStyle='#fffada';c.fillRect(a,h,3,3)
    }else if(phase>.64){for(let j=0;j<2+row%3;j++){c.beginPath();c.moveTo(a-7,h+j*3-5);c.lineTo(a+5,h+j*3+4);c.stroke()}}
    if(q.done&&T.hit>0)for(let i=0;i<8;i++){let d=4+16*(phase-1);c.fillRect(x+d*Math.sin(i*.8),y+d*Math.cos(i*.8),2,2)}
    c.restore()
   }}
  c.drawImage(sprites,fr*56,row*48,56,48,-28,-44,56,48);c.restore();return true
 }
 return {load,release,safe,path,world,air,beast,line,get map(){return map}}
})()
