import sys as _sys;from pathlib import Path as _Path;_sys.path.insert(0,str(_Path(__file__).resolve().parents[1]/"tests"));from runner import launch
from playwright.sync_api import sync_playwright
import sys,os,threading,http.server,functools
from pathlib import Path
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def site():
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory='web'))
 threading.Thread(target=server.serve_forever,daemon=True).start();return 'http://127.0.0.1:'+str(server.server_port)+'/'
if __name__=='__main__':
 url=site()
 with sync_playwright() as pw:
  b=launch(pw)
  for w,h in [(1440,940),(1280,800),(1080,760),(780,570)]:
   p=b.new_page(viewport={'width':w,'height':h},device_scale_factor=1)
   p.on('pageerror',lambda e:print('Error',e))
   if w>600:p.add_init_script("window.orbitHost=true")
   p.goto(url);p.evaluate('window.orbitReady')
   def snap(name):
    p.wait_for_timeout(350);p.screenshot(path=f'tests/{name}{w}.png')
    if p.evaluate('document.documentElement.scrollWidth>innerWidth'):print(name,w,'overflow')
   if 'empty' in sys.argv:snap('empty')
   p.evaluate('('+Path('tests/fixture.js').read_text()+')()')
   snap('look')
   if 'full' in sys.argv:
    for name in ['system','plan','notes','focus','home']:
     p.evaluate("name=>go(name)",name);snap(name)
    p.evaluate('taskForm()');snap('new')
    p.evaluate('closePanel();settings()');snap('settings')
    p.evaluate("closePanel();D.settings.theme='light';render()");snap('light')
   p.close()
  b.close()
