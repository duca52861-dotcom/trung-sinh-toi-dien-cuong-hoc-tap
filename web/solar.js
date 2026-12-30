'use strict';
// JPL Solar System Dynamics, approximate positions, Table 1 (1800–2050).
// Each row is [a,e,I,L,perihelion,node] at J2000 with rates per Julian century.
// https://ssd.jpl.nasa.gov/planets/approx_pos.html
const Solar=(()=>{
 const names=['Sao Thủy','Sao Kim','Trái Đất','Sao Hỏa','Sao Mộc','Sao Thổ','Sao Thiên Vương','Sao Hải Vương'];
 const colors=['#bab7b0','#e9ba7d','#6daffe','#e87f51','#f0bc90','#e6d0a7','#84d9df','#508dff'];
 const order=[2,3,5,7,4,0,1,6];
 // Slots are separate from array order: an empty planet never becomes a dummy project.
 // Legacy projects have a deterministic home. Reserve explicit choices before filling gaps.
 function layout(){
  const slots=new Map(), assigned=new Map(),pending=[];
  for(const p of D.projects){
   if(p.archived)continue;
   const s=p.solarSlot;
   if(Number.isSafeInteger(s)&&s>=0&&s<Math.max(8,D.projects.length*8)&&!slots.has(s)){
    slots.set(s,p);assigned.set(p.id,s)
   }else pending.push(p);
  }
  let cursor=0;
  const next=()=>Math.floor(cursor/8)*8+order[cursor%8];
  for(const p of pending){
   while(slots.has(next()))cursor++;
   const s=next();slots.set(s,p);assigned.set(p.id,s);cursor++;
  }
  while(slots.has(next()))cursor++;
  let pages=1;
  for(const s of slots.keys())pages=Math.max(pages,1+Math.floor(s/8));
  return {slots,assigned,pages,free:next()};
 }
 function slot(id){return layout().assigned.get(id)??2}
 const elements=[
  [0.38709927,0.20563593,7.00497902,252.25032350,77.45779628,48.33076593,0.00000037,0.00001906,-0.00594749,149472.67411175,0.16047689,-0.12534081],
  [0.72333566,0.00677672,3.39467605,181.97909950,131.60246718,76.67984255,0.00000390,-0.00004107,-0.00078890,58517.81538729,0.00268329,-0.27769418],
  [1.00000261,0.01671123,-0.00001531,100.46457166,102.93768193,0.0,0.00000562,-0.00004392,-0.01294668,35999.37244981,0.32327364,0.0],
  [1.52371034,0.09339410,1.84969142,-4.55343205,-23.94362959,49.55953891,0.00001847,0.00007882,-0.00813131,19140.30268499,0.44441088,-0.29257343],
  [5.20288700,0.04838624,1.30439695,34.39644051,14.72847983,100.47390909,-0.00011607,-0.00013253,-0.00183714,3034.74612775,0.21252668,0.20469106],
  [9.53667594,0.05386179,2.48599187,49.95424423,92.59887831,113.66242448,-0.00125060,-0.00050991,0.00193609,1222.49362201,-0.41897216,-0.28867794],
  [19.18916464,0.04725744,0.77263783,313.23810451,170.95427630,74.01692503,-0.00196176,-0.00004397,-0.00242939,428.48202785,0.40805281,0.04240589],
  [30.06992276,0.00859048,1.77004347,-55.12002969,44.96476227,131.78422574,0.00026291,0.00005105,0.00035372,218.45945325,-0.32241464,-0.00508664],
 ];
 const deg=Math.PI/180,tau=2*Math.PI;
 // UTC is sufficient here. The Earth–Moon barycenter stands in for Earth.
 function ephemeris(ms=Date.now()){
  const T=(ms/86400000-10957.5)/36525;
  return elements.map(row=>{
   const [a,e,I,L,peri,node]=row.slice(0,6).map((b,k)=>(b+row[k+6]*T)*(k<2?1:deg));
   const w=peri-node,c=Math.cos(w),s=Math.sin(w),C=Math.cos(node),S=Math.sin(node),F=Math.cos(I),G=Math.sin(I);
   return {a,e,M:(L-peri)%tau,rate:(row[9]-row[10])*deg/36525,
    P:[c*C-s*S*F,c*S+s*C*F,s*G],Q:[-s*C-c*S*F,-s*S+c*C*F,c*G]};
  })
 }
 function anomaly(body,days){
  const M=(body.M+days*body.rate)%tau;let E=M;
  for(let j=0;j<5;j++)E-=(E-body.e*Math.sin(E)-M)/(1-body.e*Math.cos(E));
  return E;
 }
 return {names,colors,layout,slot,ephemeris,anomaly}
})();
