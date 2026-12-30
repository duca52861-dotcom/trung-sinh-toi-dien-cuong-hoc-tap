 // Test the short path that can briefly overlap two large surfaces on Retina.
 await wait(980);await measure('map',1520);
 go('focus');await wait(1000);
 const start=performance.now();q('.launch [data-a=start]').click();
 await until(()=>FreeFlight.readout()?.loaded,'timeline');
 window.orbitTrack=()=>FreeFlight.readout()?.frames;
 report.loadMS=performance.now()-start;
 await measure('launch',6700);await measure('cruise',2010);
 report.last=FreeFlight.readout();report.errors=window.__orbitErrors;
 report.ok=!!(report.last.objects===7&&report.last.exit===-1&&!report.errors&&report.last.frames>100);
}catch(e){report.failure=String(e)}
return report;
