from pathlib import Path
import os,sys,subprocess,json,threading,http.server,functools
sys.path.insert(0,'tests')
from snaps import Quiet,sync_playwright,launch
def serve(folder):
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=folder))
 threading.Thread(target=server.serve_forever,daemon=True).start();return 'http://127.0.0.1:'+str(server.server_port)+'/'
def setup(b,url,w,h,init='',reduced=False,fixture=True):
 p=b.new_page(viewport={'width':w,'height':h},locale='vi-VN',reduced_motion='reduce' if reduced else 'no-preference')
 p.on('pageerror',lambda e:print('Error',e))
 p.add_init_script('window.orbitHost=window.orbitMac=true;'+init)
 p.goto(url);p.evaluate('window.orbitReady')
 if fixture:p.evaluate('('+Path('tests/fixture.js').read_text()+')()')
 return p
def capture(p,folder,name,delay=470,zoom=995):
 folder.mkdir(exist_ok=True,parents=True)
 p.wait_for_timeout(delay)
 data=p.evaluate('''()=>[innerWidth,innerHeight,document.documentElement.scrollWidth,document.documentElement.scrollHeight,...[...document.querySelectorAll('main button,.entry,.taskRow,#bar button')].filter(e=>e.offsetWidth&&e.scrollWidth>e.offsetWidth+3).map(e=>e.className).slice(0,12)]''')
 print(name,data,flush=True)
 path=folder/(name+'.png')
 p.screenshot(path=str(path),timeout=8000)
 subprocess.run(['sips','-Z',str(zoom),'-s','format','jpeg','-s','formatOptions','93',str(path),'--out',str(path.with_suffix('.jpg'))],capture_output=True,check=True)
if __name__=='__main__':
 base=Path('tests/lumen')
 tag=sys.argv[1];folder=base/'views'/tag
 w,h=map(int,(os.getenv('SIZE','1291x910')).split('x'))
 url=serve(os.getenv('SITE','web'))
 with sync_playwright() as pw:
  b=launch(pw)
  p=setup(b,url,w,h,os.getenv('INIT',''),os.getenv('RM')=='1',not os.getenv('BLANK'))
  for page in sys.argv[2:] or ['home','notes','plan','focus','system']:
   p.evaluate('name=>go(name)',page)
   if os.getenv('AFTER'):p.evaluate(os.environ['AFTER'])
   if page=='system':p.wait_for_timeout(780)
   capture(p,folder,page,delay=int(os.getenv('DELAY','680')),zoom=int(os.getenv('ZOOM','995')))
  b.close()
