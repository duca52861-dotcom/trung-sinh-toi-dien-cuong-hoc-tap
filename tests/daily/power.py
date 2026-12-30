from pathlib import Path
import sys,time
sys.path.insert(0,'tests')
from runner import launch
from snaps import site,sync_playwright
with sync_playwright() as pw:
 b=launch(pw);p=b.new_page(viewport={'width':1291,'height':910},reduced_motion='reduce')
 p.set_default_timeout(10000)
 errors=[];p.on('pageerror',lambda err:errors.append(str(err)))
 p.add_init_script('window.orbitHost=window.orbitMac=window.orbitStartOnMap=true;window.draws=0;const draw=WebGL2RenderingContext.prototype.drawArrays;WebGL2RenderingContext.prototype.drawArrays=function(...a){draws++;return draw.apply(this,a)}')
 p.goto(site());E=p.evaluate
 E('orbitReady');E('('+Path('tests/fixture.js').read_text()+')()')
 def ready():p.wait_for_function('()=>document.querySelectorAll(".planet canvas").length===8&&document.querySelector(".starReady")')
 ready();E('orbital.toggle()');p.wait_for_timeout(200)
 E('window.retired=[...document.querySelectorAll(".planet canvas")].map(c=>c.getContext("webgl2"));orbitVisibility(true)')
 p.wait_for_timeout(300);a=E('draws')
 p.wait_for_timeout(360)
 assert E('draws')==a and E('retired.every(g=>g.drawingBufferWidth===1)')
 print('PASS covered window stops drawing and shrinks all 8 buffers')
 p.wait_for_function('()=>retired.every(g=>g.isContextLost()) && !document.querySelector(".solarStarCanvas")',timeout=16500)
 print('PASS hidden idle map releases contexts, canvas and star')
 E('orbitVisibility(false)');ready();p.wait_for_timeout(240)
 assert E('draws')>a and E('document.querySelectorAll(".planetLabel").length===3&&document.querySelectorAll(".tracks circle").length===8')
 print('PASS return reconstructs eight interactive planets, 3 real names, 8 tracks')
 E("orbital.toggle();document.querySelectorAll('.planet')[2].click()")
 p.wait_for_function("()=>document.querySelector('.globeStage canvas')?.dataset.detail==='4096'")
 E('orbitVisibility(true)');p.wait_for_timeout(160)
 assert E("document.querySelector('.globeStage canvas').width===1&&document.querySelector('.globeStage canvas').dataset.detail==='1024'")
 E('orbitVisibility(false)');p.wait_for_function("()=>document.querySelector('.globeStage canvas')?.dataset.detail==='4096'")
 assert not errors,errors
 print('PASS inspector restores 4K on return, no lost task selection or JS errors')
 b.close()
