 // Typical switches plus a deliberately quick pass through every inspector,
 // followed by a real minute of flight. The fixture contains no personal data.
 const src=D.projects[0];src.solarSlot=2;D.projects[1].solarSlot=3;D.projects[2].solarSlot=5;
 for(const i of [0,1,4,6,7])D.projects.push({...src,id:'test-world-'+i,name:Solar.names[i],solarSlot:i});
 S.planet=src.id;go('system');
 await until(()=>document.querySelectorAll('.planet canvas').length===8&&q('.starReady'),'map');
 await measure('map',1600);q('.planet[data-slot="2"]').click();
 await until(()=>q('.globeStage canvas')?.dataset.night==='4096','Earth');await measure('earth',1730);
 let switches=0;
 for(let j=0;j<8;j++){
  q('[data-a=nextBody]').click();await wait(525);switches++;
 }
 report.changed=switches;
 await until(()=>q('.globeStage canvas')?.dataset.clouds==='4096','Earth again');
 await measure('back-at-earth',2000);
 q('.rescueRow[data-id="demo1"]').click();await wait(1160);q('.missionAccept').click();
 await until(()=>Mission.readout()?.loaded,'space');window.orbitTrack=()=>Mission.readout()?.frames;
 await measure('launch',6900);
 for(let j=0;j<4;j++){
  if(j===1||j===3)actions.flightWide();
  if(j===2)await actions.flightStep('s1');
  await measure('flight'+j,14400);
 }
 report.film=Mission.readout();await actions.flightStep('s2');
 await actions.flightComplete();
 await until(()=>Mission.readout()?.exit>=0,'approach');await measure('approach',19100);
 await until(()=>q('.flightResult'),'arrival');
 report.to=q('.landingArt')?.dataset.world;
 await measure('complete',1950);
 go('notes');await wait(2000);await measure('released',1600);
 report.errors=window.__orbitErrors;
 report.ok=!report.errors&&report.film.loaded&&!report.film.failed&&report.film.frames>1250&&report.film.objects===7&&report.to==='2'&&!Mission.readout()&&task('demo1').done;
}catch(e){report.failure=String(e)}
return report;
