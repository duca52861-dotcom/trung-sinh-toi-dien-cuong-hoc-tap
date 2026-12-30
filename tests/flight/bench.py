"""Use the same native coalition sampler for any two packaged Orbit builds."""
import sys,os
from pathlib import Path
src=Path('tests/lumen/bench.py')
snippet=src.read_text()
start=snippet.index("if os.getenv('ORBIT_FLIGHT')")
end=snippet.index("if os.getenv('ORBIT_STEADY')",start)
snippet=snippet[:start]+"""if os.getenv('RUN_TRIAL'):
 trial=trial.split(" await wait(1250);")[0].replace("const place=q('.planet[data-slot=\\\"0\\\"]')?.style.transform;",'''const place=window.orbitTrack?.()||q('.planet[data-slot="0"]')?.style.transform;''')+Path(os.environ['RUN_TRIAL']).read_text()
"""+snippet[end:]
snippet=snippet.replace('while time.time()-start<65',"""while time.time()-start<int(os.getenv('DURATION','65'))""").replace("time.sleep(.18)","time.sleep(float(os.getenv('PERIOD','.18')))").replace("before=processes()", """before=processes()
(out/'qa-duration.txt').write_text(str(max(55,int(os.getenv('DURATION','65'))-6)))
if os.getenv('EXTRA_QA'):
 sp.run(['ditto',os.environ['EXTRA_QA'],out],check=True)""")
snippet=snippet.replace('len(details)==7',"len(details)==int(os.getenv('SEGMENTS','7'))")
snippet=snippet.replace("if s:samples.append(s)","""if s:
  samples.append(s)
  if len(samples)%60==0:
   print('sample',len(samples),round((s[0]/1000-start),1),s[1],s[3],flush=True)
   (out/'metrics-partial.json').write_text(json.dumps(samples))""")
exec(compile(snippet,str(src),'exec'))
