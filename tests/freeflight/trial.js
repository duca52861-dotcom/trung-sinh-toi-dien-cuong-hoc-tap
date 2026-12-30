 // The packaged Mac benchmark is a real continuous flight, not a clock jump.
 await wait(980);await measure('map',1520);
 const sessionCount=D.sessions.length;
 go('focus');await wait(1000);
 performance.clearResourceTimings();
 q('.launch [data-a=start]').click();
 await until(()=>FreeFlight.readout()?.loaded,'cruise');
 const fly=()=>FreeFlight.readout();
 window.orbitTrack=()=>fly()?.frames;
 await measure('launch',6810);await measure('cruise',12500);
 report.afterLaunch=fly();
 await measure('loop2',12200);await measure('loop3',12200);
 actions.freeWide();await measure('panorama',12600);actions.freeWide();
 await pause();await wait(200);const locked=fly().frames;
 await measure('pause',1830);if(fly().frames!==locked)throw Error('advanced while paused');
 await pause();await measure('resumed',24500);report.last=fly();report.seconds=FocusClock.spent(D.timer);
 report.assets=performance.getEntriesByType('resource').filter(e=>e.name.includes('/battle/')).map(e=>e.name.split('/').pop());
 const coast=FocusClock.endless(D.timer)&&report.last.frames>1300&&report.last.elapsed>60&&report.last.exit===-1&&report.last.objects===7&&report.last.failed===0;
 if(report.assets.some(s=>!['ark.webp','interceptor.webp'].includes(s)))throw Error('unexpected battle texture');
 await endTimer(true);report.logged=D.sessions.at(-1)?.seconds;await wait(810);go('notes');await wait(980);await measure('released',1800);
 report.errors=window.__orbitErrors;
 report.ok=coast&&!report.errors&&!D.timer&&!fly()&&D.sessions.length===sessionCount+1&&D.sessions.at(-1).seconds===report.seconds;
}catch(e){report.failure=String(e)}
return report;
