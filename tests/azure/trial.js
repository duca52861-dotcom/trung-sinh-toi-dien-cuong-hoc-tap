 await wait(1110);await measure('system',2440);
 q('.planet[data-slot="2"]').click();
 await until(()=>q('.globeStage canvas')?.dataset.detail==='4096','4K');
 await wait(1040);q('.rescueRow[data-id="demo1"]').click();
 await wait(1050);await measure('beacon',2370);
 const modern=typeof Mission!=='undefined'&&!!Mission.readout;
 if(modern){
  q('.missionAccept').click();
  await until(()=>Mission.readout()?.loaded,'azure');
  window.orbitTrack=()=>Mission.readout()?.frames;
 }else{
  q('.focusRescue').click();await until(()=>q('.focusPlanetActive'),'sphere');
  q('[data-a=start]').click();await until(()=>D.timer,'clock');
  window.orbitTrack=()=>q('.focusMoon')?.style.transform;
 }
 const t=D.timer;
 await measure('launch',3960);
 await wait(1050);await measure('cruise',5260);
 if(modern)report.early=Mission.readout();
 D.timer.until=Date.now()+100000;await tick();await measure('sprint',4290);
 if(modern)report.late=Mission.readout();
 if(modern)await actions.flightPause();else await actions.pause();
 await wait(540);await measure('paused',2540);
 await endTimer(false);
 go('notes');await wait(2650);await measure('released',2800);
 report.errors=window.__orbitErrors;
 report.ok=!report.errors&&report.phases[0].moves>5&&report.phases[3].moves>30&&report.phases[5].moves<=2&&(!modern||(report.early.film==='azure'&&report.early.objects===7)&&!report.early.failed&&!Mission.readout());
}catch(e){report.failure=String(e)}
return report;
