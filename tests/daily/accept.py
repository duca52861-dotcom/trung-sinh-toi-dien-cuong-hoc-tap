"""Headless only, loopback packaged site, temporary Chromium Headless Shell profile, no user data."""
import sys,os,threading,functools,http.server
from pathlib import Path
sys.path.insert(0,'tests')
from snaps import sync_playwright,Quiet
from runner import launch
base=Path('tests/daily/evidence')
base.mkdir(exist_ok=True,parents=True)
site=Path(sys.argv[1] if len(sys.argv)>1 else 'web').resolve()
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(site)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/'
with sync_playwright() as pw:
 b=launch(pw)
 c=b.new_context(viewport={'width':1291,'height':910},locale='vi-VN',timezone_id='Asia/Ho_Chi_Minh',service_workers='block',reduced_motion='reduce')
 p=c.new_page();p.set_default_timeout(6500)
 errors=[];out=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 def net(r):
  if r.request.url.startswith((url,'data:','blob:')):r.continue_()
  else:out.append(r.request.resource_type);r.abort()
 c.route('**/*',net)
 p.add_init_script("""window.orbitMac=window.orbitHost=window.orbitStartOnMap=true;
 window.prompts=0;window.allCalls=[];window.grant=false;
 Object.defineProperty(window,'Notification',{value:class { static async requestPermission(){prompts++;return grant?'granted':'denied'} }});
 window.orbitDaily=async m=>{allCalls.push(m);return {ok:true,permission:grant?'granted':'denied',scheduled:m.items?.length,status:'created',simulated:true}};
 window.latest=()=>allCalls.filter(x=>x.action==='sync').at(-1).items;
 """)
 p.goto(url);E=p.evaluate
 def wait(q):p.wait_for_function('()=>!!('+q+')')
 def shot(name):
  p.wait_for_timeout(240);p.screenshot(path=str(base/(name+'.png')),scale='css')
 def act(s,id=None):
  x='[data-a="'+s+'"]'+('' if id is None else '[data-id="'+id+'"]')
  if p.locator('#panel[open] '+x).count():x='#panel[open] '+x
  p.locator(x).first.click()
 def close():p.keyboard.press('Escape');p.wait_for_timeout(90)
 def save():p.locator('#panel button[type=submit]').click()
 def check(ok,msg):
  assert ok and not errors and not out,(msg,errors,out);print('PASS',msg,flush=True)
 def load():
  E('orbitReady');wait("document.querySelectorAll('.planet canvas').length===8&&document.querySelector('.starReady')")
 load()
 check(E("!prompts&&!D.projects.length&&!allCalls.some(x=>x.action==='backup')"),'clean no-prompt startup')
 shot('empty')
 p.locator('[data-slot="2"]').click();p.fill('[name=name]','Nghiên cứu AI');save();p.wait_for_selector('.rescueNew')
 act('rescueNew');p.fill('[name=title]','Đọc một bài báo mới');p.select_option('[name=repeat]','weekdays');p.fill('[name=date]','');save();p.wait_for_selector('.validation:not([hidden])')
 p.fill('[name=date]',E('dayKey()'));p.fill('[name=time]','18:00');p.fill('[name=minutes]','35')
 act('addStep');p.fill('.step [type=text]','Viết 3 ý chính');shot('form');save();p.wait_for_selector('.rescueRow')
 pid=E('D.projects[0].id');tid=E('D.tasks[0].id')
 check(E("D.tasks.length===1&&D.tasks[0].repeat==='weekdays'&&D.tasks[0].repeatAnchor===dayKey()&&allCalls.filter(x=>x.action==='backup').length===1"),'date validation, repeat fields and first nonempty automatic backup')
 act('rescueStep');wait('D.tasks[0].steps[0].done');act('rescueDone');wait('D.tasks.length===2');p.wait_for_selector('[data-a=rescueUndo]')
 check(E("D.tasks[1].date>dayKey()&&!D.tasks[1].steps[0].done&&D.tasks[1].steps[0].id!==D.tasks[0].steps[0].id&&document.querySelectorAll('.hotspot').length===1"),'planet completion creates exactly one dated occurrence and new pin')
 act('rescueUndo');wait('D.tasks.length===1&&!D.tasks[0].done')
 check(E("D.tasks[0].steps[0].done&&document.querySelectorAll('.hotspot').length===1"),'planet undo removes untouched successor only')
 close()
 E("""async()=>{const t=D.tasks[0],P=D.projects[0];
 D.projects.push({id:'build',solarSlot:3,name:'Lập trình',color:'#e87f51'},{id:'shelf',solarSlot:5,name:'Đọc sách',color:'#e6d0a7'});
 for(const [id,title,date,time,project] of [['past','Tổng hợp ghi chú tuần trước',-1,'17:00','build'],['later','Chạy thử bản dựng mới',0,'21:30','build'],['future','Đọc chương cuối',1,'10:30','shelf'],['free','Dọn mục tải về',null,'','']]){
 D.tasks.push({...t,id,title,steps:[],date:date===null?'':addDay(dayKey(),date),time,project,repeat:'',repeatAnchor:'',minutes:20})}
 D.notes.push({id:'paper',title:'Nhật ký đọc báo',text:'Ghi chú trong ngày',created:Date.now(),updated:Date.now(),folder:'',pinned:false,images:[],deleted:null});
 await persist();render()}""");wait("document.querySelectorAll('.planet canvas').length===8")
 check(E("document.querySelectorAll('.planetLabel').length===3&&document.querySelector('.dayTotal').textContent==='3'&&document.querySelector('[data-slot=\"3\"]').dataset.deadline==='2'"),'real counts, anonymous empty slots and deadline badges')
 shot('map');act('dayDesk');shot('today')
 p.set_viewport_size({'width':780,'height':570});shot('today-small')
 check(E("document.querySelector('#panel').scrollWidth<=document.querySelector('#panel').clientWidth+1&&document.querySelectorAll('.dayRow').length===3"),'at 780×570 no panel overflow')
 p.set_viewport_size({'width':1291,'height':910})
 act('dayTab','week');check(p.locator('.dayRow').count()==1,'seven-day lookahead')
 act('dayTab','free');act('daySchedule','free');act('quickday',E('dayKey()'));save();p.wait_for_selector('.dayDesk[open]')
 act('dayTab','today');wait("document.querySelectorAll('.dayRow').length===4")
 act('dayLater','past');wait("task('past').date===addDay(dayKey(),1)");act('dayUndo');wait("task('past').date===addDay(dayKey(),-1)")
 wait("document.querySelectorAll('.dayRow').length===4&&!document.querySelector('.dayMessage')");check(E("document.querySelectorAll('.dayRow').length===4"),'unscheduled, postpone and undo from Today')
 act('dayDone',tid);wait('D.tasks.length===6');act('dayUndo');wait("D.tasks.length===5&&!document.querySelector('.dayMessage')");act('dayTask',tid);p.wait_for_selector('.rescueNew')
 check(E("S.planet===D.projects[0].id&&document.querySelector('.picked [data-a=locate]').dataset.id===D.tasks[0].id"),'agenda opens the right planet at the selected task')
 act('rescueEdit');p.select_option('[name=noteId]','paper');save();p.wait_for_selector('.planetNote');act('openNote','paper');p.wait_for_selector('#noteTitle')
 check(p.input_value('#noteTitle')=='Nhật ký đọc báo','linked note reachable from planet')
 p.keyboard.press('Meta+k');p.fill('#query','nghien cuu ai');p.keyboard.press('Enter');p.wait_for_selector('.rescueNew')
 check(E("S.planet===D.projects[0].id"),'accent-insensitive project jump')
 act('projectFiles');act('addResource')
 check(p.input_value('[name=project]')==pid,'selected project prefilled for resource')
 p.fill('[name=title]','Kho bài đọc');p.fill('[name=url]','https://example.org/research');save()
 p.wait_for_selector('.resourceRow a')
 check(p.get_attribute('.resourceRow a','href')=='https://example.org/research' and p.locator('.resources [data-a=openNote]').count()==1,'planet contains assigned link and task notes')
 close();p.wait_for_selector('.rescueNew');shot('planet')
 close();act('dayDesk');act('dayRun',tid);p.wait_for_selector('.focusPlanetCanvas')
 check(E("D.timer.taskId===D.tasks[0].id&&D.timer.total===2100&&D.timer.projectId===D.projects[0].id"),'one click timed session linked to project')
 shot('focus');act('zen');shot('zen');close()
 E("D.timer.until-=65000");act('stop');p.check('[name=complete]');save();wait("!D.timer&&D.tasks.length===6")
 act('progress');p.wait_for_selector('.monthReport')
 check('Nghiên cứu AI' in p.inner_text('.monthReport') and E("D.sessions.length===1&&D.tasks[5].noteId==='paper'"),'timer completion, linked monthly report and repeated note')
 close();act('go','home');act('filter','done');act('check',tid);wait("D.tasks.length===5");act('undo');wait("D.tasks.length===6")
 check(E("D.tasks[0].done&&D.tasks[5].date>dayKey()"),'home undo does not duplicate')
 act('settings');act('duePreferences');p.select_option('[name=lead]','30');save();p.wait_for_selector('.validation:not([hidden])')
 check(E("prompts===1&&!D.settings.dueEnabled"),'user permission denial respected')
 E('grant=true');save();p.wait_for_selector('.settings[open]');E("orbitFlush()")
 check(E("prompts===2&&D.settings.dueLead===30&&latest().find(i=>i.id==='future').at===Date.parse(task('future').date+'T10:00')&&!latest().find(i=>i.id==='past')"),'only future local time reminders, opt-in')
 shot('settings');act('dailyBackups');wait("allCalls.some(c=>c.action==='backups')")
 act('projects');act('archive','shelf');p.wait_for_selector('.validation:not([hidden])')
 check(E("!project('shelf').archived"),'cannot shelve unfinished project')
 close();act('go','system');act('dayDesk');act('dayTab','week');act('dayDone','future');wait("task('future').done");E('orbitFlush()')
 check(E("!latest().find(i=>i.id==='future')"),'completion cancels scheduled reminder')
 close();act('settings');act('projects');act('archive','shelf');wait("project('shelf').archived&&document.querySelector('[data-a=unarchive]')");close();wait("document.querySelector('[data-slot=\"5\"]').classList.contains('unassigned')")
 p.locator('[data-slot="5"]').click();p.fill('[name=name]','Cá nhân');save();p.wait_for_selector('.rescueNew');close()
 act('settings');act('projects');act('unarchive','shelf');wait("!project('shelf').archived&&!document.querySelector('[data-a=unarchive]')");close()
 check(E("Solar.slot('shelf')!==5&&Solar.slot(D.projects.at(-1).id)===5&&Solar.slot('build')===3&&task('future').done"),'archival frees planet and restores without displacing other projects')
 act('settings');act('duePreferences');p.select_option('[name=lead]','off');save();p.wait_for_selector('.settings[open]');E('orbitFlush()')
 check(E("!latest().length&&prompts===2"),'disable cancels all with no additional permission')
 close();E('orbitFlush()');p.reload();load()
 check(E("D.tasks.length===6&&D.projects.length===4&&D.sessions.length===1&&D.tasks[0].repeatNextId===D.tasks[5].id&&D.tasks[5].noteId==='paper'&&prompts===0"),'relaunched local data intact and no unsolicited permission')
 check(not errors and not out,'zero JS errors or outbound requests')
 c.close();b.close()
