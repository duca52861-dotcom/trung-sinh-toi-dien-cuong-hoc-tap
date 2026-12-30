"""Exercise the default stopwatch and reversible deletion with real IndexedDB reloads.
Only the project's ephemeral Chromium Headless Shell launcher is permitted.
"""
from pathlib import Path
import os,sys,threading,http.server,functools,json
sys.path.insert(0,'tests')
from runner import launch
from snaps import Quiet,sync_playwright
site=Path(sys.argv[1] if len(sys.argv)>1 else 'web').resolve()
out=Path(sys.argv[2]).resolve();out.mkdir(mode=0o700,parents=True,exist_ok=False)
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(site)))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin='http://127.0.0.1:'+str(server.server_port)+'/'
assert server.server_port!=47871
with sync_playwright() as pw:
 b=launch(pw,['--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1000,'height':690},locale='vi-VN',reduced_motion='reduce',service_workers='block')
 page.add_init_script('window.orbitHost=window.orbitMac=window.orbitStartOnMap=true')
 errors=[];checks=[]
 page.on('pageerror',lambda error:errors.append(str(error)))
 def route(r):
  if r.request.url.startswith((origin,'data:','blob:')):r.continue_()
  else:errors.append('outbound');r.abort()
 page.route('**/*',route)
 page.set_default_timeout(17000)
 E=page.evaluate;L=page.locator
 def click(s):L(s).first.click()
 def check(expression,why):
  assert E(expression),why
  checks.append(why);print('PASS',why,flush=True)
 def wait(expression):page.wait_for_function('()=>'+expression)
 def reload():
  E('window.orbitFlush()');page.reload();E('orbitReady')
 try:
  page.goto(origin);E('orbitReady')
  E('('+Path('tests/fixture.js').read_text()+')()')
  click('nav [data-id=focus]');click('.launch [data-a=start]');wait('!!document.querySelector(".freeFlight")')
  check('D.timer.mode==="endless"&&!D.timer.until&&!FreeFlight.readout().loaded','still mode uses static fighter, no countdown')
  E('''async()=>{const t=D.timer;t.started-=12631000;t.runningSince=t.started;await persist();await tick()}''')
  reload()
  check("S.page==='focus'&&D.timer.mode==='endless'&&FocusClock.spent(D.timer)>=12631&&$('#clock').textContent.startsWith('3:30:')",'running restart resumes at the right time')
  click('.freeFlight [data-a=pause]');wait('D.timer.runningSince===null')
  paused=E('D.timer.elapsedMs');reload()
  check(f"D.timer.elapsedMs==={paused}&&!FocusClock.running(D.timer)&&!!$('.freeFlight.paused')",'paused restart stays paused')
  click('nav [data-id=home]');check("$('#clock').textContent===clock()&&$('[data-a=pause]').textContent.includes('Tiếp tục')",'home stopwatch and state')
  click('nav [data-id=plan]');check("$('nav [data-id=focus] span').textContent===clock()",'navigation shows elapsed time')
  click('nav [data-id=focus]');click('.freeFlight [data-a=pause]');wait('!!D.timer.runningSince')
  click('.freeFlight [data-a=stop]');click('#panel button[type=submit]');wait('!D.timer&&!panel.open')
  reload();check("D.sessions.length===8&&D.sessions.at(-1).seconds>=12631&&!D.timer",'save and reopen exactly one stopwatch entry')
  click('nav [data-id=home]');click('.taskMain[data-id=demo1]');L('[name=title]').fill('Bản đang sửa, chưa lưu')
  click('[data-a=deleteTask]');page.keyboard.press('Escape');wait('!TaskTrash.opening()')
  check("panel.open&&!task('demo1').deleted&&$('[name=title]',panel).value.includes('chưa lưu')",'escape preserves the editor draft')
  click('[data-a=deleteTask]');click('.confirmRemoval');wait('!TaskTrash.opening()&&!panel.open')
  reload();check("task('demo1').deleted&&!task('demo1').done&&D.sessions.length===8",'soft deletion survives restart')
  click('[data-a=settings]');click('[data-a=trash]');click('[data-a=recover][data-id=demo1]');wait("!task('demo1').deleted")
  click('#panel [data-a=close]');reload()
  check("!task('demo1').deleted&&task('demo1').steps.length===3&&task('demo1').title==='Hoàn thiện bộ nhận diện Orbit'",'recover original task with all steps')
  E("()=>{S.planet='dsn';observatory.open('dsn','demo1')}")
  click('.rescueActions [data-a=rescueDelete]');click('.keepTask')
  check("!task('demo1').deleted&&panel.open&&!TaskTrash.opening()",'cancel on map')
  click('.rescueActions [data-a=rescueDelete]');click('.confirmRemoval');wait("!!$('.removalNotice')")
  click('.removalNotice button');wait("!$('.removalNotice')")
  check("!task('demo1').deleted&&$('.rescueRow[aria-pressed=true]').dataset.id==='demo1'",'map undo returns selection')
  page.keyboard.press('Escape');wait('!panel.open')
  E("async()=>{await Mission.accept('demo1',25);D.timer.until-=31000;D.timer.started-=31000;await persist()}")
  click('.flightDelete')
  E("()=>{window.realPersist=persist;persist=async()=>{throw Error('simulated write failure')}}")
  click('.confirmRemoval');wait("!$('.taskRemoval .validation').hidden")
  check("!!D.timer&&!task('demo1').deleted&&D.sessions.length===8&&TaskTrash.opening()",'write failure rolls back both clock and task')
  E("persist=window.realPersist;delete window.realPersist");click('.confirmRemoval')
  wait("!D.timer&&!TaskTrash.opening()&&S.page==='system'")
  reload();check("D.sessions.length===9&&D.sessions.at(-1).taskId==='demo1'&&D.sessions.at(-1).seconds>=31&&!!task('demo1').deleted&&!D.timer",'retry stores elapsed time and deletion in one commit')
  E("async()=>{await start();D.timer.started-=345600000;D.timer.runningSince=D.timer.started;await persist();await tick()}")
  check("$('#clock').textContent.startsWith('96:')&&!document.body.textContent.includes('NaN')",'four days and no rollover')
  click('.freeFlight [data-a=stop]');click('[data-a=cancelTimer]');wait('!D.timer')
  reload();check('D.sessions.length===9&&!D.timer','discard stays discarded on reboot')
  assert not errors,errors
  (out/'passed.json').write_text(json.dumps(checks,ensure_ascii=False,indent=1))
  print('TOTAL',len(checks),errors)
 except Exception:
  page.screenshot(path=out/'failure.jpg',quality=90)
  print('Page errors',errors[:4],flush=True);raise
 finally:
  b.close();server.shutdown()
