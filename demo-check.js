// Runs every demo fight and checks it ends the way its caption says. Run: gjs demo-check.js
const rd=f=>new TextDecoder().decode(imports.gi.GLib.file_get_contents(f)[1]);
(0,eval)(rd('stats.js').replace('const STATS','var STATS')+rd('engine.js').replace(/class Game/,'var Game=class Game')+';'+rd('demo.js').replace('const DEMO','var DEMO'));
const k=(g,t)=>g.kills[t]||0, craft=g=>g.foes.filter(f=>f.type=='craft').length;
const want={
 "The goal/A landing":g=>g.ashore==3,"The goal/Stopping one":g=>g.ashore==0&&k(g,'craft')==1,"The goal/Planning":()=>true,
 "What the signs mean/On your side":(g,c)=>c.me.hp>0&&c.me.ammo>5&&c.me.hp<75,"What the signs mean/On their side":(g,c)=>c.me.interceptors<7&&g.foes.some(f=>f.hp<STATS.attackers[f.type].health),
 "Landing ship/Strength":g=>k(g,'craft')==0&&craft(g)+g.ashore>=4,"Landing ship/Weakness":g=>k(g,'transport')==1&&craft(g)==0,
 "Landing craft/Strength":g=>g.ashore>=3&&k(g,'craft')>=1,"Landing craft/Weakness":g=>g.ashore==0&&k(g,'craft')==8,
 "Escort warship/Strength":(g,c)=>c.me.hp==480&&g.units.length<=1,"Escort warship/Weakness":g=>k(g,'escort')==1,
 "Minesweeper/Strength":(g,c)=>c.m.ammo==0,"Minesweeper/Weakness":(g,c)=>k(g,'sweeper')==1&&c.m.ammo>=4,
 "Drone boats/Strength":g=>k(g,'transport')==1&&craft(g)==0,"Drone boats/Weakness":g=>g.units.length==0&&g.foes.length==1,
 "Minefield/Strength":g=>g.ashore<=1&&k(g,'craft')>=3,"Minefield/Weakness":(g,c)=>c.me.ammo==0&&g.ashore>=3,
 "Missile truck/Strength":g=>k(g,'transport')==1&&craft(g)+k(g,'craft')<=2,"Missile truck/Weakness":(g,c)=>c.me.ammo==0&&c.e.hp>0&&c.e.interceptors<7,
 "Rocket battery/Strength":g=>k(g,'craft')>=5,"Rocket battery/Weakness":g=>g.ashore>=2,
 "FPV drone team/Strength":g=>k(g,'craft')==3&&g.ashore==0,"FPV drone team/Weakness":(g,c)=>c.me.ammo==0&&g.ashore>=2,
 "Ammunition and resupply/Resupplied":g=>k(g,'craft')==5&&g.ashore==0,"Ammunition and resupply/Far offshore":(g,c)=>c.a.ammo==11&&c.b.ammo==5,
 "Hovercraft/Strength":(g,c)=>c.m.ammo==6&&g.ashore==3,"Hovercraft/Weakness":g=>g.ashore==0&&k(g,'hover')==3,
 "Coastal gun/Strength":g=>g.ashore==0&&k(g,'hover')==1&&k(g,'craft')==1,"Coastal gun/Weakness":g=>g.units.length==0&&g.foes[0].hp==480,
 "The dock/Captured":g=>g.dock.taken&&g.ashore==8,"The dock/Still in reach":g=>g.dock.taken&&k(g,'transport')==1&&g.ashore<8,
 "Helicopter/Strength":g=>g.ashore==2,"Helicopter/Weakness":g=>g.ashore==0&&k(g,'heli')==2,
 "Anti-air team/Strength":(g,c)=>k(g,'heli')==3&&c.me.ammo>0&&g.ashore==0,"Anti-air team/Weakness":(g,c)=>g.ashore==2&&c.me.ammo==8,
 "All together/A full wave":g=>g.ashore==0&&craft(g)==0&&!g.foes.some(f=>f.cargo>0)&&g.units.filter(u=>u.type=='boat').length==1};
let bad=0;
for(const s of DEMO.scenes)for(const b of s.beats){const id=s.title+'/'+b.name,{g,cast}=DEMO.stage(b,s.level),log=[];let t=0,acts=[...(b.acts||[])];
 while(t<b.len){t+=1/60;while(acts.length&&acts[0][0]<=t)acts.shift()[1](g,cast,{tool(){}});g.step(1/60);
  for(const e of g.events.splice(0))if(['sunk','ashore','lost','empty','resupplied','beached'].includes(e.type))log.push(t.toFixed(1)+' '+e.type+(e.kind?' '+e.kind:e.name?' '+e.name:''));}
 const ok=want[id]&&want[id](g,cast);if(!ok)bad++;print((ok?'ok   ':'FAIL ')+id+'  | '+log.join(', ')+' | ashore '+g.ashore);}
print(bad?bad+' FAILED':'all pass');
