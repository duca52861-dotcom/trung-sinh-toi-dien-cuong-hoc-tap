 const src=D.projects[0];src.solarSlot=2;D.projects[1].solarSlot=3;D.projects[2].solarSlot=5;
 for(const i of [0,1,4,6,7])D.projects.push({...src,id:'test-world-'+i,name:Solar.names[i],solarSlot:i});
 S.planet=src.id;go('system');
 await until(()=>document.querySelectorAll('.planet canvas').length===8&&q('.starReady'),'full system');
 await measure('map',1580);q('.planet[data-slot="2"]').click();
 await measure('zoom',1190);await until(()=>q('.globeStage canvas')?.dataset.night==='4096','full detail');
 report.maps={...q('.globeStage canvas').dataset};
 q('.rescueRow[data-id="demo1"]').click();await measure('lock',1670);
 for(let j=0;j<8;j++){q('[data-a=nextBody]').click();await wait(355)}
 await until(()=>q('.globeStage canvas')?.dataset.clouds==='4096','return');await measure('end',1570);
 report.errors=window.__orbitErrors;report.ok=report.maps.compression==='astc'&&!report.errors;
}catch(e){report.failure=String(e)}
return report;
