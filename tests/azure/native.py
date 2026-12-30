from pathlib import Path
import sys,subprocess,json
app=Path(sys.argv[1]).resolve()
out=Path(sys.argv[2]).resolve()
out.mkdir(mode=0o700,parents=True,exist_ok=False)
case='landing' if len(sys.argv)>3 and sys.argv[3]=='landing' else 'accept'
(out/'qa.js').write_text(Path('tests/fixture.js').read_text()+'\n'+Path('tests/azure',case+'.js').read_text())
(out/'qa-size.txt').write_text('1291x910')
with (out/'native.log').open('w') as log:
 x=subprocess.run([app/'Contents/MacOS/Orbit','--qa-visible','--qa',out],stdout=log,stderr=subprocess.STDOUT,timeout=65)
r=json.loads((out/'result.json').read_text())
print('native',case,r.get('marks',[]),x.returncode,r.get('ok'),r.get('failure'),r.get('stages'),len(r.get('checks',[])),r.get('checks',[])[-2:])
assert x.returncode==0 and r['ok'] and not r['windowKey'] and not r['windowVisible'] and not r['externalHandoffs'] and not r.get('errors'),r
