/* DEV sandbox only: exact authoritative battle core off the UI thread. */
importScripts('../gear_affix60.js?v=29201','../gw_combat_core.js?v=29206');
let sim=null,side='west',timer=null,previous=0,accum=0,closed=false;
function state(vfx=[],initial=false){
 // DEV mirror is presentation-only; path plans, skill catalogs and combat internals stay in the worker.
 const units=sim.units.map(u=>{
   const {path,sks,hitQueue7,intraRels,dayNight,mods,elRes,fx,...view}=u;
   if(!initial)for(const k of ['eqv8','look','weaponVisual','arm','hlm'])delete view[k];
   return view;
 });
 const o={time:sim.time,phase:sim.phase,rules:sim.rules,prepLeft:sim.prepLeft,battleLeft:sim.battleLeft,score:sim.score,
 units,fow:sim.fow,npcs:sim._npcWire(side),traps7:sim.traps7,npcNotice:sim.npcNotice,events:sim.events.filter(e=>['ko','capture','command','milestone','respawn'].includes(e.type)).slice(-12),
 objectives:sim.map.objectives.map(o=>({id:o.id,owner:o.owner,cap:o.cap})),vfx};
 if(initial)o.map=sim.map;
 postMessage({type:initial?'ready':'state',state:o});
}
function stop(){if(timer!==null){clearInterval(timer);timer=null}}
function tick(){if(closed||!sim)return;try{
 const now=performance.now();accum=Math.min(.25,accum+Math.min(.2,(now-previous)/1000));previous=now;
 const vfx=[];let changed=false;
 while(accum>=.05&&sim.phase!=='finished'){sim.step(.05);vfx.push(...sim.vfxQueue);accum-=.05;changed=true}
 if(changed)state(vfx);
 if(sim.phase==='finished')stop();
}catch(e){stop();postMessage({type:'error',error:String(e?.message||e)})}}
self.onmessage=({data:d})=>{try{
 if(d.type==='init'){if(sim)return;side=d.side;sim=new GW_CORE.GrandBattlefieldSim({...d.opts,onFinish:r=>postMessage({type:'finished',report:r})});state([],true);}
 else if(d.type==='start'&&sim&&!timer){previous=performance.now();accum=0;timer=setInterval(tick,25);}
 else if(d.type==='command'&&sim){const result=sim.issueCommand(...d.args);state();postMessage({type:'reply',id:d.id,result});}
 else if(d.type==='deploy'&&sim){const result=sim.setPrepDeploy(...d.args);state();postMessage({type:'reply',id:d.id,result});}
 else if(d.type==='stop'){closed=true;stop();close();}
}catch(e){if(d.id)postMessage({type:'reply',id:d.id,result:{ok:false,error:'sandbox_worker'}});else postMessage({type:'error',error:String(e?.message||e)})}};
