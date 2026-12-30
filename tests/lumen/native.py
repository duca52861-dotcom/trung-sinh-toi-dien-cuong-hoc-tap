import os,sys,subprocess,time,json
from pathlib import Path
root=Path(__file__).resolve().parents[2]
base=root/'tests/lumen'
def fixture(app,sub,tag,js,wh='1291x910',menu=None,projects=False):
 case=sub/tag;case.mkdir(mode=0o700,parents=True,exist_ok=False)
 (case/'qa-size.txt').write_text(wh)
 if menu:(case/'qa-menu.json').write_text(json.dumps(menu))
 (case/'qa.js').write_text(js)
 cmd=[app/'Contents/MacOS/Orbit','--qa-visible']+(['--projects'] if projects else [])+['--qa',case.resolve()]
 with (case/'native.log').open('w') as log:
  ret=subprocess.run(cmd,stdout=log,stderr=subprocess.STDOUT,timeout=70)
 if not (case/'result.json').exists():print((case/'native.log').read_text()[-360:]);raise RuntimeError(tag)
 result=json.loads((case/'result.json').read_text())
 if (case/'snapshot.png').is_file():
  subprocess.run(['sips','-Z','1110','-s','format','jpeg','-s','formatOptions','93',str(case/'snapshot.png'),'--out',str(case/'screen.jpg')],capture_output=True,check=True)
 assert result.get('ok') and not result.get('windowKey') and not result.get('windowVisible') and result.get('headerInteractive') and result.get('externalHandoffs')==0 and ret.returncode==0,(tag,result)
 return result
if __name__=='__main__':
 app=Path(sys.argv[1]).resolve();out=base/'native'/sys.argv[2]
 wh=os.getenv('SIZE','1291x910')
 for tag in sys.argv[3:] or ['system','home','plan','notes','focus','earth','planet','atlas']:
  commands={'menu-sections':['1','2','3','4'],'menu-new':['N'],'menu-today':['t'],'menu-keys':['/']}.get(tag)
  source='\n'.join(["const target="+json.dumps(tag)+";",(root/'tests/fixture.js').read_text(),(base/'preview.js').read_text(),(base/'liveview.js').read_text()])
  report=fixture(app,out,tag,source,wh,menu=commands)
  print('PASS',tag,report.get('screen'),report.get('menu',''),report.get('dialog',''),report.get('layer',''),flush=True)
