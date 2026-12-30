from pathlib import Path as P
import sys,subprocess
sys.path.insert(0,'tests')
from snaps import site
url=site()
for test,args in [('inspect_web',['--offline','--reduce-motion','--wait','600','--widths','780,1291,1512']),('inspect_motion',['--click','nav [data-id=system]','--track','.systemPlot','--expect','.dayOpen','--duration','850','--wait','440','--mode','both','--widths','1291'])]:
 d=P('tests/daily')/test;log=d.with_suffix('.log')
 with log.open('w') as f:r=subprocess.run([sys.executable,'tests/'+test+'.py',url,'--scheme','dark','--out',str(d),*args],stdout=f,stderr=subprocess.STDOUT)
 print(test,r.returncode,log.read_text()[-430:]);r.check_returncode()
