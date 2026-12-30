"""Headless Chromium only, temporary profile, no navigation outside a loopback origin."""
from pathlib import Path
import os,sys,json,threading,functools,http.server
sys.path.insert(0,'tests')
from runner import launch
from snaps import sync_playwright,Quiet
out=Path(sys.argv[1]).resolve();out.mkdir(exist_ok=False,parents=True,mode=0o700)
source=Path(sys.argv[2] if len(sys.argv)>2 else 'web').resolve()
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(source)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/'
with sync_playwright() as pw:
 b=launch(pw,['--enable-unsafe-swiftshader'])
 for case in sys.argv[3:] or ['1380x910-2-still','780x570-5-long','1512x982-7-still']:
  size,index,mode=case.split('-');w,h=[int(v) for v in size.split('x')];ix=int(index)
  p=b.new_page(viewport={'width':w,'height':h},reduced_motion='reduce' if mode in ['still','long'] else 'no-preference',locale='vi-VN',service_workers='block')
  err=[];p.on('pageerror',lambda e:err.append(str(e)))
  p.on('console',lambda m:err.append(m.text[:280]) if m.type=='error' or ('Orbit ·' in m.text and m.type=='warning') else None)
  p.on('request',lambda r:err.append('outbound') if not r.url.startswith((url,'data:','blob:')) else None)
  p.set_default_timeout(30000)
  p.add_init_script('window.orbitHost=window.orbitMac=window.orbitStartOnMap=true;')
  p.goto(url);p.evaluate('orbitReady')
  p.evaluate('('+Path('tests/fixture.js').read_text()+')()')
  p.evaluate("""([i,mode])=>{const t=task('demo1');project(t.project).solarSlot=i;
    if(mode==='long')t.title='Gửi bản dựng và rà soát. '.repeat(14);
    t.steps.forEach(s=>s.done=true);go('system')}""",[ix,mode])
  p.wait_for_function("()=>document.querySelectorAll('.planet canvas').length===8")
  p.locator('.planet[data-slot="'+str(ix)+'"]').evaluate('e=>e.click()')
  p.locator('.rescueRow[data-id=demo1]').click()
  p.locator('.missionAccept').click();p.locator('#flightTime').wait_for()
  if mode in ['still','long']:
   assert p.evaluate('Mission.readout().frames===0')
  else:
   p.wait_for_function('()=>Mission.readout()?.frames>1||Mission.readout()?.failed')
   print('ready',case,p.evaluate('Mission.readout()'),err[:2],flush=True)
   assert not p.evaluate('Mission.readout().failed'),err
   p.evaluate('actions.flightSkip()')
  p.evaluate('actions.flightComplete()')
  if mode=='skip':
   p.wait_for_function('()=>Mission.readout()?.exit>=.2')
   p.locator('.flightSkip').click()
  p.locator('.victory').wait_for(timeout=75000)
  p.wait_for_timeout(1130)
  status=p.evaluate("""()=>({text:document.querySelector('.arrivalTarget').textContent,score:[...document.querySelectorAll('.battleTally b')].map(x=>x.textContent),route:document.querySelector('.landingArt').dataset.world,
   buttons:[...document.querySelectorAll('.flightActions button')].map(x=>{let b=x.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]}),overflow:document.documentElement.scrollWidth-innerWidth,done:task('demo1').done,idle:!D.timer&&!Mission.readout()})""")
  p.screenshot(path=out/(case+'.jpg'),quality=93)
  print(case,status,err,flush=True)
  assert not err and status['score']==['1'] and status['route']==index and status['done'] and status['idle'] and status['overflow']<2
  assert all(x>=0 and y>=0 and right<=w+1 and bottom<=h+1 for x,y,right,bottom in status['buttons'])
  p.locator('[data-a=flightUndo]').click()
  p.wait_for_function('()=>!task("demo1").done')
  p.close()
 b.close()
