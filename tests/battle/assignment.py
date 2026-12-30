from pathlib import Path
import sys
sys.path.insert(0,'tests/lumen')
from native import fixture
app,folder=(Path(arg).resolve() for arg in sys.argv[1:3])
script='\n'.join(Path(name).read_text() for name in ['tests/fixture.js','tests/battle/assignment.js'])
r=fixture(app,folder,'assignment',script,'1380x910')
print('PASS',len(r['checks']),r['encounters'])
