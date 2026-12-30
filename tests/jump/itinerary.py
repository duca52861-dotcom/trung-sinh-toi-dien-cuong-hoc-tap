from pathlib import Path
import sys,os,json
sys.path.insert(0,'tests/lumen')
from native import fixture
app=Path(sys.argv[1]).resolve()
dest=Path(sys.argv[2]).resolve()
cases=sys.argv[3:] or [str(i)+'-arrive' for i in range(8)]
arrivals={}
for case in cases:
 ix,kind=case.split('-',1)
 script='const kind='+json.dumps(kind)+',index='+str(int(ix))+';\n'+'\n'.join(Path(f).read_text() for f in ('tests/fixture.js','tests/jump/itinerary.js'))
 r=fixture(app,dest,case,script,os.getenv('SIZE','1291x910'))
 if kind=='arrive':arrivals[ix]=r['hash']
 print('PASS',case,len(r['checks']),r.get('travel'),r.get('picture'),r.get('hash'),r.get('ui'),flush=True)
assert len(set(arrivals.values()))==len(arrivals)
