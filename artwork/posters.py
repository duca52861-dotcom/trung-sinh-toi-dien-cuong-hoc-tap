"""Render the same spherical meshes once for launch and Mission Control.
Use the exact WebGL pixels, including Saturn's ring; no third-party imagery.
"""
from pathlib import Path
import sys,base64,tempfile,subprocess
sys.path.insert(0,'tests')
from snaps import sync_playwright,site
from runner import launch
out=Path('web/assets/lumen')
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
 b=launch(pw)
 p=b.new_page(viewport={'width':1291,'height':910},reduced_motion='reduce',locale='vi-VN')
 p.add_init_script("window.orbitHost=window.orbitMac=true;window.orbitStartOnMap=true;")
 p.goto(site());p.evaluate('orbitReady')
 p.wait_for_function('''()=>document.querySelectorAll(".sphere.textured canvas").length===8''')
 p.evaluate('''()=>{if(orbital.playing)orbital.toggle()}''')
 for i,n in enumerate([106,137,212,142,316,519,182,188]):
  payload=p.evaluate('''async([i,n])=>{
    const surface=document.querySelectorAll('.planet .sphere')[i],item=Celestial.mount(surface,i,Solar.colors[i],()=>{},i);
    const canvas=surface.querySelector('canvas');
    const g=canvas.getContext('webgl2');
    if(!g)throw Error('WebGL unavailable');
    item.resize(n/1.67,false);
    const time=[1.7,3.8,2.1,4.4,7.2,1.8,.3,2.3][i];
    item.draw(time,i===5?[-.53,-.6,.59]:[-.68,-.38,.59]);
    if(g.getError()!==g.NO_ERROR)throw Error('render');
    return canvas.toDataURL('image/png').split(',')[1];
  }''',[i,n])
  raw=Path(tmp)/(str(i)+'.png');raw.write_bytes(base64.b64decode(payload))
  target=out/('disk'+str(i)+'.webp')
  subprocess.run(['cwebp','-quiet','-q','94','-alpha_q','100','-m','6',str(raw),'-o',str(target)],check=True)
  print(i,target.stat().st_size,flush=True)
 b.close()
