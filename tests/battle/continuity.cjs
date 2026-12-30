// Cross-check every visible score change against the continuous 60 Hz flight.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'../..');
const web=process.argv[2]?path.resolve(process.argv[2]):path.join(root,'web');
const read=(file)=>fs.readFileSync(file,'utf8');
const C=vm.runInNewContext(read(path.join(web,'flight-camera.js'))+';FlightCamera',{Math});
const photos=path.join(web,'assets/battle'),fallback=path.join(web,'assets/flight');
const brief=JSON.parse(read(path.join(root,'artwork/battle/briefs.json')));
const assetNames=Object.keys(brief).sort();
assert.equal(assetNames.length,15);
assert.deepEqual(fs.readdirSync(photos).filter(name=>name.endsWith('.webp')).sort(),assetNames.map(n=>n+'.webp').sort());
function hash(file) { return createHash('sha256').update(fs.readFileSync(file)).digest('hex') }
for(const id of assetNames){
 assert.ok(brief[id].prompt.length>120);
 assert.ok(fs.statSync(path.join(root,'artwork/battle',id+'.png')).size>10000);
 assert.ok(fs.statSync(path.join(photos,id+'.webp')).size>10000);
}
assert.equal(new Set(C.districts).size,8);
assert.deepEqual([C.launch,C.period,C.landing],[6.6,12,19.8]);
const banners=['artwork/jump/WorldLabels.swift','artwork/battle/Report.swift','artwork/battle/journey.sh'];
for(const file of banners){
 const source=read(path.join(root,file));let offset=-1;
 for(const city of C.districts){
  const next=source.indexOf(city,offset+1);
  assert.ok(next>offset,file+' '+city);offset=next;
 }
}
const uniqueCities=new Set(),uniqueFallbacks=new Set();
let total=0;
for(let i=0;i<8;i++){
 uniqueCities.add(hash(path.join(photos,'city-'+i+'.webp')));
 uniqueFallbacks.add(hash(path.join(fallback,'arrival-'+i+'.webp')));
 let last=-1;
 const transitions=[];
 for(let frame=0;frame<=C.landing*60;frame++){
  const t=frame/60,shot=C.battle(t,i);
  assert.equal(shot.city,C.districts[i]);
  assert.ok(shot.chapter===last||shot.chapter===last+1);
  last=shot.chapter;
  assert.equal(shot.text,C.chapters[shot.chapter][0]===9.82?shot.target:C.chapters[shot.chapter][1]);
  const pose=C.cue({phase:t,exit:t,planet:i,fix:{lat:0,lon:0}});
  assert.ok(pose.every(Number.isFinite)&&pose[3]===i&&pose[9]===t&&pose[18]===0&&pose[19]===0);
  assert.ok(!Object.hasOwn(shot,'ships'));
  const pair=shot.monsters;
  if(transitions.at(-1)?.[1]!==pair)transitions.push([frame,pair]);
  total++;
 }
 assert.equal(last,C.chapters.length-1);
 assert.deepEqual(transitions,[[0,0],[1044,1]]);
 assert.equal(C.opponent(i,'demo1'),i%2);
 assert.notEqual(C.opponent(i,'demo0'),C.opponent(i,'demo1'));
 for(const kind of [0,1]){
  assert.equal(C.cue({exit:14.7,planet:i,kind})[20],kind);
  assert.equal(C.battle(14.7,i,kind).monsters,0);
  assert.equal(C.battle(18.5,i,kind).monsters,1);
  assert.equal(C.battle(10,i,kind).target,C.battle(19.8,i,kind).target);
 }
}
assert.equal(uniqueCities.size,8);assert.equal(uniqueFallbacks.size,8);
console.log(JSON.stringify({worlds:8,poses:total,chapters:C.chapters.length,uniqueCities:8,uniquePosters:8,scoreChanges:1,monstersPerMission:1,art:assetNames.length}));
