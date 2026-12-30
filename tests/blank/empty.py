from pathlib import Path
import sys
sys.path.insert(0,'tests')
from snaps import site,sync_playwright
from runner import launch
url=site()
with sync_playwright() as pw:
 b=launch(pw);ctx=b.new_context(viewport={'width':1291,'height':910},reduced_motion='reduce',service_workers='block')
 p=ctx.new_page();p.set_default_timeout(6000);errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 def local(r):
  if r.request.url.startswith((url,'data:','blob:')):r.continue_()
  else:errors.append('external');r.abort()
 ctx.route('**/*',local)
 p.add_init_script('window.orbitHost=true;window.orbitStartOnMap=true;')
 p.goto(url);p.evaluate('orbitReady')
 def expect(n):
  p.wait_for_function('()=>document.querySelectorAll(".planet canvas").length===8')
  assert p.locator('.planetLabel').count()==n and p.locator('.planet.unassigned').count()==8-n
  assert p.locator('.unassigned .planetLabel').count()==0
  assert p.evaluate('D.projects.length')==n and p.locator('.tracks circle').count()==8 and not errors,errors
 def planet(i):p.locator('[data-slot="'+str(i)+'"]').click()
 def close():p.keyboard.press('Escape');p.wait_for_selector('#panel',state='hidden')
 def save():p.locator('#panel button[type=submit]').click()
 expect(0);print('PASS fresh vault has eight unlabelled planets')
 for i in range(8):
  planet(i);assert p.locator('[name=name]').input_value()=='';close();expect(0)
 p.evaluate('orbitFlush()');p.reload();p.evaluate('orbitReady');expect(0);print('PASS cancel and reload all eight')
 planet(7);p.fill('[name=name]','   ');save();assert p.locator('#panel[open]').count() and not p.evaluate('D.projects.length')
 p.fill('[name=name]','Dự án của tôi');save();p.wait_for_selector('.rescueNew');close();expect(1)
 p.evaluate('orbitFlush()');p.reload();p.evaluate('orbitReady');expect(1)
 assert p.locator('[data-slot="7"] .planetLabel span').inner_text()=='Dự án của tôi'
 print('PASS first saved name only, same slot after restart')
 ctx.close();b.close()
