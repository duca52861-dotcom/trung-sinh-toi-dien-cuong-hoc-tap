from pathlib import Path
import sys
sys.path.insert(0,'tests/lumen')
from native import fixture
app=Path(sys.argv[1]).resolve()
out=Path(sys.argv[2]).resolve()
js='\n'.join(Path(f).read_text() for f in ('tests/fixture.js','tests/jump/extra.js'))
rep=fixture(app,out,'extra',js,'1380x910')
print('PASS',len(rep['checks']),rep['checks'][-3:])
