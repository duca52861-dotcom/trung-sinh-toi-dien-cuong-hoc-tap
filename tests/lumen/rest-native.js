const info={ok:false},wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<155;i++){if(fn())return;await wait(55)}throw Error('Not ready')}
try{
 if(!orbitMotionQA||location.port==='47871'||window.orbitHasPendingSeed)throw Error('isolation');
 await orbitReady;await sample();go('system');
 await until(()=>document.querySelectorAll('.planet canvas').length===8&&document.querySelector('.starReady'));
 await wait(440);const contexts=[...document.querySelectorAll('.planet canvas')].map(c=>c.getContext('webgl2'));
 orbitVisibility(true);await wait(12950);
 info.retired=contexts.every(g=>g.isContextLost());
 info.posters=[...document.querySelectorAll('.planet .sphere')].filter(e=>getComputedStyle(e,'::before').backgroundImage.includes('lumen/disk')).length;
 info.tracks=document.querySelectorAll('.tracks circle').length;
 info.ok=info.retired&&info.posters===8&&info.tracks===8&&document.querySelectorAll('canvas').length===1;
}catch(e){info.failure=String(e)}
return info;
