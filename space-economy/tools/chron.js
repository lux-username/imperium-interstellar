// node tools/chron.js <scenario> <seed> <years> : one history as a chronicle, with a table of the empires every 25 years
const R = '../sim/', scn = process.argv[2], seed = +process.argv[3], years = +process.argv[4];
const {newGalaxy,step}=await import(R+'galaxy.js'); const g=newGalaxy(scn,seed); const f=x=>x>=1e9?(x/1e9).toFixed(1)+'bn':x>=1e6?(x/1e6).toFixed(1)+'M':x>=1e3?(x/1e3).toFixed(0)+'k':x.toFixed(0);
let seen=0; const skip=new Set(['blight','strike','boom','quake','plague','launch']);
for(let y=1;y<=years;y++){ for(let t=0;t<26;t++) step(g);
  for(;seen<g.events.length;seen++){const e=g.events[seen]; if(!skip.has(e.kind)) console.log('y'+(e.t/26).toFixed(1),e.text);}
  if(y%25===0){ console.log('--- year',y); for(const p of g.pols){ if(!p.alive) continue; const ws=g.open.map(a=>g.worlds[a]).filter(w=>w.pol===p.i); if(!ws.length) continue; const pop=ws.reduce((s,w)=>s+w.pop,0);
    console.log('   ',p.name.padEnd(22),'cap',g.worlds[p.cap].name.padEnd(12),'worlds',String(ws.length).padStart(2),'people',f(pop).padStart(7),'merchant ships',String(Math.floor(p.mer.H/1e5)).padStart(6),'idle',String(p.mer.idle||0).padStart(6),'capital ships',String(p.ships.length).padStart(3),'corvettes',String(p.corv.length).padStart(3),'chest',f(p.chest.cash).padStart(7),'trade t/y',f((p.mer.tons||0)*26).padStart(7), p.war?'AT WAR with '+g.pols[p.war.foe].name:['growing','threatened','hungry'][p.mood||0]); } } }
