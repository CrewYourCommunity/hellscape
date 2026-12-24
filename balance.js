// Plays whole beaches with simulated players. Run one: gjs balance.js <beach 1-3> <normal|hard> <newcomer|sensible|all but one type, e.g. no-gun|only one type, e.g. only-fpv> [games] [bonus]
// newcomer: random defenses in random legal spots. sensible: aims at the pink arrows, at workable distances, and resupplies during waves. miner: sensible, but lays every minefield allowed first (across the harbor mouth on beach 2).
const rd=f=>new TextDecoder().decode(imports.gi.GLib.file_get_contents(f)[1]);
(0,eval)(rd('stats.js').replace('const STATS','var STATS')+rd('engine.js').replace(/class Game/,'var Game=class Game')+';var cX=shoreX,LANE=toLane;');
const L=ARGV[0]-1,hard=ARGV[1]=='hard',who=ARGV[2],N=+(ARGV[3]||40),bonus=+(ARGV[4]||0),level=STATS.levels[L];
const D={boat:[480,900],mines:[90,230],missile:[-360,-215],rocket:[-190,-112],fpv:[-150,-100],gun:[-90,-25],aa:[-160,-60]},WT={boat:2,mines:2,missile:1.5,rocket:2.5,fpv:2,gun:2.5,aa:2};
let types=level.defenders; if(who.startsWith('no-'))types=types.filter(t=>t!=who.slice(3)); if(who.startsWith('only-'))types=[who.slice(5)];
const smart=who!='newcomer',miner=who=='miner'; let wins=0,ash=0,carry=0,time=0; const lost=level.waves.map(()=>0),per=level.waves.map(()=>0);
for(let s=1;s<=N;s++){const g=new Game(s*991,L,hard,bonus),r=()=>g.rand();
 while(g.phase!='won'&&g.phase!='lost'){
  for(const u of [...g.units])g.resupply(u.id);
  const gr=level.waves[g.wave].groups.filter(q=>q.type!='sweeper'&&q.type!='escort'),reserve=smart&&g.wave?g.budget*0.15:0;
  if(miner)for(let k=0;k<60;k++){const y=L==1?400+110*r():200+500*r(),x=L==1?850+190*r():cX(y)-90-140*r();g.place('mines',x,y);}
  for(let k=0;k<400&&g.budget-reserve>=80;k++){
   if(!smart){g.place(types[Math.floor(r()*types.length)],60+r()*1500,120+r()*660);continue;}
   let w=types.map(t=>t=='aa'&&!gr.some(q=>q.type=='heli')?0.2:t=='gun'&&!gr.some(q=>q.type=='hover'||q.carries)?1:WT[t]),x=r()*w.reduce((a,b)=>a+b),i=0;while((x-=w[i])>0)i++;
   const t=types[i],q=gr[Math.floor(r()*gr.length)],y=LANE(q.lane[0]+(q.lane[1]-q.lane[0])*r()),d=D[t][0]+(D[t][1]-D[t][0])*r();
   g.place(t,cX(y)-d,y);}
  const a=g.ashore,w=g.wave;g.startWave();let i=0;
  while(g.phase=='wave'||g.phase=='clearing'){g.step(1/30);if(smart&&++i%30==0)for(const u of g.units)if(u.ammo<=STATS.defenders[u.type].ammo*0.3)g.resupply(u.id);if(g.time>600)throw 'stuck '+JSON.stringify(g.foes.slice(0,2));}
  time+=g.time;per[w]+=g.ashore-a;if(g.phase=='lost')lost[w]++;}
 if(g.phase=='won'){wins++;carry+=g.carryOver();}ash+=g.ashore;}
print('beach '+(L+1),hard?'hard  ':'normal',who.padEnd(10),'wins',(wins+'/'+N).padEnd(6),'| lost in wave',lost.join(' '),'| ashore per wave',per.map(x=>(x/N).toFixed(1)).join(' '),'| carry',Math.round(carry/(wins||1)),'| min of waves',(time/N/60).toFixed(1));
