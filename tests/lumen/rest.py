from shots import *
target=Path('tests/lumen/views')/sys.argv[1]
url=serve(os.getenv('SITE','web'))
with sync_playwright() as pw:
 b=launch(pw);p=setup(b,url,1291,910)
 E=p.evaluate;errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 E("go('system')")
 ready="document.querySelectorAll('.sphere canvas').length===8 && document.querySelector('.core.starReady')"
 p.wait_for_function('()=>!!('+ready+')')
 def check(name):
  data=E("""()=>[...document.querySelectorAll('.planet')].map(e=>{const el=e.querySelector('.sphere');const layer=getComputedStyle(el,'::before');return [layer.content,layer.display,layer.backgroundImage.includes('disk'+e.dataset.body+'.webp'),el.firstElementChild?.width||0,el.getBoundingClientRect().width,el.querySelector('canvas')?getComputedStyle(el.querySelector('canvas')).visibility:'none']})""")
  assert len(data)==8
  if name in ['covered','deep','inspector']:
   assert all(row[0]!='none' and row[1]=='block' and row[2] and row[4]>=15 and row[5]!='visible' for row in data),data
  else:assert all(row[0]=='none' and row[3]>=70 and row[5]=='visible' for row in data),data
  print('PASS',name,'all layers correct',flush=True)
 check('foreground')
 E('orbital.cruise();orbitVisibility(true)');p.wait_for_timeout(340)
 check('covered');capture(p,target,'covered',100,895)
 p.wait_for_function("()=>!document.querySelector('.solarStarCanvas')&&!document.querySelector('.sphere canvas')",timeout=17200)
 check('deep');capture(p,target,'deep',100,895)
 E('orbitVisibility(false)');p.wait_for_function('()=>!!('+ready+')');p.wait_for_timeout(195)
 check('restored');assert E("document.querySelector('.core').getAttribute('aria-pressed')==='true'")
 E('orbital.cruise();observatory.open("dsn")');p.wait_for_function("()=>document.querySelector('.globeStage canvas')?.dataset.clouds==='4096'")
 E('orbitVisibility(true)');p.wait_for_timeout(220)
 check('inspector')
 assert E("""getComputedStyle(document.querySelector('.globeStage'),'::before').backgroundImage.includes('disk2.webp')""")
 capture(p,target,'hidden-detail',100,825)
 E('orbitVisibility(false)');p.wait_for_function("()=>document.querySelector('.globeStage canvas')?.dataset.clouds==='4096'")
 E('closePanel(false)');p.wait_for_timeout(200);check('detail-closed')
 assert not errors,errors
 b.close()
