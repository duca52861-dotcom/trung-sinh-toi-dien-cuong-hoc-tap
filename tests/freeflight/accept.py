"""Private in-process WKWebView checks with a fresh vault for every case."""
from pathlib import Path
import os,sys,json
sys.path.insert(0,'tests/lumen')
from native import fixture
app,folder=(Path(arg).resolve() for arg in sys.argv[1:3])
for case in sys.argv[3:] or ['endless','erase','active','orbit','timed','legacy','startup']:
 prefix='const mode='+json.dumps(case)+';\n'
 script=prefix+'\n'.join(Path(src).read_text() for src in ('tests/fixture.js','tests/freeflight/accept.js'))
 report=fixture(app,folder,case,script,os.getenv('SIZE','1291x910'))
 print('PASS',case,len(report['checks']),report['checks'][-1],flush=True)
