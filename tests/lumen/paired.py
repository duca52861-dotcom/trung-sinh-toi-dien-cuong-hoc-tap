import os,sys,json,statistics,time,subprocess
from pathlib import Path
base=Path('tests/lumen')
def once(tag,bundle,steady):
 log=base/'measures'/(tag+'.log')
 env=os.environ.copy()
 if steady:env['ORBIT_STEADY']='1'
 cp=subprocess.run([sys.executable,'-Bu',str(base/'bench.py'),tag,str(bundle)],stdout=log.open('w'),stderr=subprocess.STDOUT,env=env)
 result=log.with_suffix('')/'result.json'
 if not result.is_file():
  print('FAILED',tag,'no-result',log.read_text()[-160:],flush=True);return False
 rep=json.loads(result.read_text())
 success=cp.returncode==0 and rep['ok'] and not rep.get('visibilityChanges',0)
 if success:
  summary=json.loads((result.parent/'summary.json').read_text())
  print('PASS',tag,[x['median'] for x in summary['stats']], 'Peak',round(summary['max']), 'FPS', [x['fps'] for x in summary['stats']],flush=True)
 else:print('REPEAT',tag,rep.get('failure'), 'visibility changes',rep.get('visibilityChanges'),flush=True)
 return success
if __name__=='__main__':
 pairtag=sys.argv[1];orig=Path(sys.argv[2]).resolve();test=Path(sys.argv[3]).resolve();times=int(sys.argv[4]);steady='--steady' in sys.argv
 for i in range(times):
  order=[('prev',orig),('next',test)]
  if i%2:order.reverse()
  for group,app in order:
   for retry in range(4):
    label=pairtag+'-'+group+'-'+str(i+1)+('-r'+str(retry) if retry else '')
    if once(label,app,steady):break
   else:print('COULD NOT BENCHMARK',label,flush=True)
