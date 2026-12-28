// Bridge the rebuilt W3 map into the CURRENT tower/field combat renderer.
// Local crop only; no old-map colour detection, no server calls or combat rules.
(function(G){
'use strict';
const W=800,H=640,NC=8,N=W/NC,M=H/NC,cell=(x,y)=>Math.floor(y/NC)*N+Math.floor(x/NC),point=i=>[i%N*NC+4,Math.floor(i/N)*NC+4];
function build(cfg){
 const w=G.W3,map=G.WarpMap?.map,layout=G.WarpLayout;if(!w||!map||map.id!==w.zone||!layout||!map.bg?.complete||!map.propsAtlas?.complete)throw Error('Warp map not ready');
 const T=(w.T||[]).filter(t=>t&&Number.isFinite(t.x)&&Number.isFinite(t.y));if(!T.length)throw Error('Warp party unavailable');
 const cx=T.reduce((a,t)=>a+t.x,0)/T.length,cy=T.reduce((a,t)=>a+t.y,0)/T.length;
 const ox=Math.max(0,Math.min(layout.W-W,Math.round((cx-W/2)/NC)*NC)),oy=Math.max(0,Math.min(layout.H-H,Math.round((cy-H/2)/NC)*NC));
 const raw=new Uint8Array(N*M);for(let j=0;j<M;j++)for(let i=0;i<N;i++)raw[j*N+i]=G.WarpMap.safe(ox+i*NC+4,oy+j*NC+4)?1:0;
 let start=-1,bd=Infinity;for(let i=0;i<raw.length;i++)if(raw[i]){const [x,y]=point(i),d=(x+ox-cx)**2+(y+oy-cy)**2;if(d<bd){bd=d;start=i}}
 if(start<0)throw Error('No walkable warp field');
 const prev=new Int32Array(N*M).fill(-1),q=[start];prev[start]=start;
 for(let k=0;k<q.length;k++){const v=q[k],x=v%N,y=Math.floor(v/N);for(const z of [x>0?v-1:-1,x<N-1?v+1:-1,y>0?v-N:-1,y<M-1?v+N:-1])if(z>=0&&raw[z]&&prev[z]<0){prev[z]=v;q.push(z)}}
 const [kx,ky]=point(start),inside=(x,y)=>x>=0&&x<W&&y>=0&&y<H&&prev[cell(x,y)]>=0,nav=[];
 for(let j=0;j<M;j++){let row='';for(let i=0;i<N;i++)row+=prev[j*N+i]>=0?'0':'1';nav.push(row)}
 // Use the approaching enemies' real positions where possible. Remaining spawn lanes are selected from connected navigation.
 const p0=[];for(const m of w.M||[])if(m.raid&&inside(m.x-ox,m.y-oy)&&Math.hypot(m.x-ox-kx,m.y-oy-ky)>=24){let [x,y]=point(cell(m.x-ox,m.y-oy));p0.push({x,y,a:Math.atan2(y-ky,x-kx)})}
 const candidates=q.map(v=>{const [x,y]=point(v),d=Math.hypot(x-kx,y-ky);return{x,y,d,a:Math.atan2(y-ky,x-kx)}}).filter(p=>p.d>=130&&p.d<=260).sort((a,b)=>b.d-a.d);
 for(const p of candidates){if(p0.length>=3)break;if(p0.every(o=>Math.abs(Math.atan2(Math.sin(o.a-p.a),Math.cos(o.a-p.a)))>1.05))p0.push(p)}
 if(!p0.length){const far=q.reduce((a,v)=>{const p=point(v),r=point(a);return Math.hypot(p[0]-kx,p[1]-ky)>Math.hypot(r[0]-kx,r[1]-ky)?v:a},start);const [x,y]=point(far);p0.push({x,y})}
 const roads=p0.map(p=>{const r=[];for(let v=cell(p.x,p.y);;v=prev[v]){r.push(point(v));if(v===start)break}return r});
 // Background uses the source pixel resolution (2 world units per texel). Reuse the shared prop atlas directly.
 const cv=document.createElement('canvas');cv.width=W/2;cv.height=H/2;const c=cv.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(map.bg,ox/2,oy/2,W/2,H/2,0,0,W/2,H/2);
 const list=[];for(const pr of map.props||[]){const [i,u,v]=pr,x=u-80-ox,y=v-188-oy,x0=Math.max(0,Math.ceil(x/2)*2),y0=Math.max(0,Math.ceil(y/2)*2),x1=Math.min(W,Math.floor((x+160)/2)*2),y1=Math.min(H,Math.floor((y+208)/2)*2);if(x1<=x0||y1<=y0)continue;list.push({i,x,y,x0,y0,bw:(x1-x0)/2,bh:(y1-y0)/2,foot:v-oy})}
 list.sort((a,b)=>a.foot-b.foot);const occ=[];
 for(const p of list){const sx=(p.i%8)*80+Math.round((p.x0-p.x)/2),sy=(p.i>>3)*104+Math.round((p.y0-p.y)/2);
  c.drawImage(map.propsAtlas,sx,sy,p.bw,p.bh,p.x0/2,p.y0/2,p.bw,p.bh);
  // Only retain props that can actually conceal a reachable actor. The native renderer sorts by foot Y.
  let near=false;for(let j=Math.max(0,Math.floor((p.y0-64)/NC));j<Math.min(M,Math.ceil((p.foot+4)/NC))&&!near;j++)for(let i=Math.max(0,Math.floor((p.x0-42)/NC));i<Math.min(N,Math.ceil((p.x0+p.bw*2+42)/NC));i++)if(prev[j*N+i]>=0){near=true;break}
  if(near)occ.push([sx,sy,p.bw,p.bh,p.x0,p.y0,p.foot])
 }
 const hp=cfg.team.map(h=>{const t=T.find(t=>t.h===h||t.h?.id===h.id);return t?{x:t.x-ox,y:t.y-oy}:{x:kx,y:ky}});
 cfg._w={ox,oy,cx:kx,cy:ky,sp:p0.map(p=>({x:p.x,y:p.y})),hp,roads,inline:true,cam:{x:w.cx-ox,y:w.cy-oy},zoom:Math.max(90,Math.min(380,380/(w.z||1)))};
 return{d:{W,H,ms:2,navc:NC,nav,occ,zones:{},fires:[],torches:[],glow:(map.lights||[]).map(([x,y])=>[x-ox,y-oy]).filter(([x,y])=>x>=0&&x<W&&y>=0&&y<H).slice(0,24),lobby:1},img:cv,occ:map.propsAtlas,occShared:true};
}
G.WarpField={build};
})(window);
