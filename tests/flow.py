from snaps import *
from runner import launch
import json
url=site()
with sync_playwright() as pw:
 b=launch(pw);ctx=b.new_context(viewport={'width':1380,'height':910},locale='vi-VN',accept_downloads=True,reduced_motion='reduce');p=ctx.new_page();p.set_default_timeout(10000)
 errors=[];external=[];p.on('pageerror',lambda e:errors.append(str(e)))
 def route(r):
  if r.request.url.startswith(url) or r.request.url.startswith(("data:","blob:")):r.continue_()
  else:external.append(r.request.resource_type);r.abort()
 ctx.route('**/*',route)
 def act(a,id=None,where=''):
  p.locator(where+' [data-a="'+a+'"]'+('[data-id="'+id+'"]' if id!=None else '')).first.click()
 def visit_planet(id):
  act('planet',id,'.spaceField')
  p.locator('#panel .rescuePanel').wait_for(state='visible')
  assert p.evaluate('S.planet')==id
  p.keyboard.press('Escape')
  p.locator('#panel').wait_for(state='hidden')
  assert p.locator('.systemPlot .planet.current').get_attribute('data-id')==id
 def setf(name,value):p.locator('#panel [name='+name+']').fill(value)
 def go(page):act('go',page,'nav')
 def accept():p.locator('#panel button[type=submit]').click();p.locator('#panel').wait_for(state='hidden')
 def ok(js):p.wait_for_function('()=>!!('+js+')',timeout=6500)
 def test(name):print('✓',name,flush=True);assert not errors,errors;assert not external,external
 p.goto(url);p.evaluate('window.orbitReady');p.evaluate('('+Path('tests/fixture.js').read_text()+')()')
 p.keyboard.press('Meta+n');setf('title','Tập viết “trăng” <b> thế nào?');setf('time','09:32');setf('minutes','35');act('addStep');p.locator('.step [type=text]').fill('test step');p.locator('.step [type=checkbox]').check();accept()
 ok('D.tasks.at(-1).steps[0].done && D.tasks.at(-1).minutes===35 && !document.querySelector(".taskName b")')
 tid=p.evaluate('D.tasks.at(-1).id');act('check',tid);act('undo');ok('!task("'+tid+'").done')
 act('edit',tid);act('deleteTask');p.locator('.taskRemoval .confirmRemoval').click();p.wait_for_function('!document.querySelector(".taskRemoval")');ok('!!D.tasks.at(-1).deleted');act('settings');act('trash');act('recover',tid);act('close');ok('!D.tasks.at(-1).deleted')
 test('Tasks, steps, check, undo, trash, recovery and safe rendering')
 act('schedule',tid);act('quickday',p.evaluate('addDay(dayKey(),1)'));accept();ok('D.tasks.at(-1).date===addDay(dayKey(),1)')
 go('plan');act('day',p.evaluate('addDay(dayKey(),1)'),'.calendar');ok('document.querySelectorAll(".agenda .task").length===2')
 act('place','demo8');accept();ok('task("demo8").date===S.date');act('month','1');act('month','-1');test('Calendar, next month, plan and assign')
 go('system');visit_planet('learning');act('planet','learning','.spaceField');p.wait_for_selector('.rescueNew');act('rescueNew');setf('title','Chuyển động');p.locator('#panel button[type=submit]').click();ok("D.tasks.at(-1).project==='learning'");p.wait_for_selector('.rescueNew');p.keyboard.press('Escape')
 act('emptyPlanet');setf('name','Vành đai Sao Thổ');p.locator('#panel button[type=submit]').click();ok('D.projects.at(-1).name==="Vành đai Sao Thổ"');p.wait_for_selector('.rescueNew');p.keyboard.press('Escape')
 visit_planet('dsn');go('home');act('projects');act('chooseProject','dsn');ok('S.project==="dsn"');test('Project orbits, creation, switch, list filter')
 p.keyboard.press('Meta+k');p.fill('#query','tap viet trang');p.keyboard.press('Enter');ok('document.querySelector("[name=title]").value.includes("trăng")')
 act('close');act('newNote',where='.recent');p.fill('#noteTitle','Đèn trên quỹ đạo');p.fill('#noteBody','Trăng vạn ngàn\nBước tiếp theo');act('pin');act('fromNote');setf('title','Một việc từ ghi chú');accept()
 ok('D.tasks.at(-1).noteId===S.noteId')
 act('newFolder');setf('name','Quan sát');accept();act('newNote');p.fill('#noteTitle','Sổ nhật thực');p.fill('#noteBody','Ghi lại lịch');p.evaluate('orbitFlush()');p.reload();p.evaluate('window.orbitReady');ok('D.notes[0].text==="Ghi lại lịch" && D.notes[0].folder===D.folders[0].id')
 test('Accent-insensitive command palette and note-to-task, folder, autosave, reload')
 go('notes');act('shelf','links');act('newLink');setf('title','Orbit docs');setf('url','https://example.com/docs');accept();ok('D.links.length===1')
 act('editLink');act('deleteLink');act('undo');ok('D.links.length===1');test('Bookmark CRUD without external requests')
 go('home');act('taskFocus','demo0');act('duration');act('preset','15');act('start');act('zen');p.keyboard.press('Escape');act('pause');p.evaluate('window.orbitFlush()');p.reload();p.evaluate('window.orbitReady')
 ok("D.timer.taskId==='demo0' && !D.timer.until");act('go','focus','nav');act('pause');p.evaluate('D.timer.until -= 60000');act('stop');p.locator('[name=complete]').check();accept();ok('D.timer===null && task("demo0").done && D.sessions.length===8')
 act('duration');act('preset','15');act('start');ok('D.timer.total===900');p.evaluate('D.timer.until = Date.now()-1');p.evaluate('tick()');ok('D.sessions.length===9 && D.timer===null');test('Focus, Zen, pause, relaunch, linked finish and expiry')
 act('world','sol','.landscape');act('worlds');act('world','luna','#panel');ok('D.settings.world==="luna"')
 act('progress');setf('goal','35');accept();ok('D.settings.goal===35');act('settings');act('theme','light');ok('document.body.classList.contains("light")')
 with p.expect_download() as download:act('backup')
 path=download.value.path();parsed=json.loads(path.read_text());assert parsed['settings']['world']=='luna'
 p.set_input_files('#backupInput',{'name':'wrong.json','mimeType':'application/json','buffer':b'{}'});p.locator('button[type=submit]').click()
 p.locator('.validation').wait_for(state='visible');act('close')
 p.evaluate('D.settings.goal=89');p.set_input_files('#backupInput',{'name':'backup.json','mimeType':'application/json','buffer':path.read_bytes()});accept();ok('D.settings.goal===35')
 test('Environments, light mode, goals, valid and invalid restore')
 p.evaluate("""()=>{D.projects.push({id:'v',name:'Sản xuất nội dung',color:'#FAA357'},{id:'r',name:'Quản lý thương hiệu',color:'#A075FF'});D.tasks.forEach(t=>{t.title='Một công việc rất dài cần chia lại cho nhiều người thực hiện '.repeat(5);t.project='r'});S.planet='r';D.settings.theme='dark';go('system')}""")
 for w,h in [(1440,920),(1080,700),(900,720),(780,570),(1280,800),(1600,1000)]:
  p.set_viewport_size({'width':w,'height':h})
  for page in ['system','home','plan','notes','focus']:
   go(page);p.wait_for_timeout(50);overflow=p.evaluate('document.documentElement.scrollWidth-innerWidth')
   if overflow>1:print('Overflow',w,page,overflow,flush=True)
   if page=='system' or page=='home' and w in (780,1440):p.screenshot(path='tests/stress'+page+str(w)+'.png')
   if w>735:ok("(()=>{const [a,b,c]=[...document.querySelectorAll('#bar>*')].map(x=>x.getBoundingClientRect());return a.right<=b.left && b.right<=c.left})()")
 test('Long content and navigation in six sizes');print('JS errors',errors,'outbound',external)
 ctx.close();b.close()
