import subprocess as sp,os,time,ctypes,re,sys,json,statistics,shutil
from pathlib import Path
class Usage(ctypes.Structure):
 _fields_=[('uuid',ctypes.c_ubyte*16)]+[(k,ctypes.c_uint64) for k in ['user','system','idle','interrupt','page','wired','resident','footprint','start','end']]
lib=ctypes.CDLL('/usr/lib/libproc.dylib');call=lib.proc_pid_rusage;call.argtypes=[ctypes.c_int,ctypes.c_int,ctypes.c_void_p];call.restype=ctypes.c_int
def usage(p):
 r=Usage()
 if call(p,0,ctypes.byref(r))!=0:return None
 return (round(r.footprint/1048576,2),(r.user+r.system)*125/3/1e9)
def processes():
 a=sp.check_output(['ps','-axo','pid=,comm='],text=True)
 return {int(m[1]):m[2].split('/')[-1].split('.')[-1] for m in re.finditer(r'^\s*(\d+)\s+(.+)$',a,re.M) if m[2].endswith(('/com.apple.WebKit.Networking','/com.apple.WebKit.WebContent','/com.apple.WebKit.GPU','.app/Contents/MacOS/Orbit'))}
def coalition(pid):
 s=sp.run(['launchctl','print','pid/'+str(pid)],text=True,capture_output=True).stdout
 m=re.search(r'application\.vn\.caduoi\.orbit[^\s"]*',s)
 return m.group(0) if m else None
def total(group):
 vals=[usage(p) for p in group]
 if not all(vals):return None
 return [time.time()*1000,round(sum(v[0] for v in vals),2),sum(v[1] for v in vals),[round(v[0]) for v in vals]]
root=Path.cwd()
out=root/'tests/lumen/measures'/sys.argv[1];out.mkdir(mode=0o700,parents=True)
b=Path(sys.argv[2] if len(sys.argv)>2 else Path.home()/'Applications/Trùng sinh tôi điên cuồng học tập.app').resolve()
import plistlib
assert b.suffix=='.app' and (b/'Contents/MacOS/Orbit').is_file()
assert plistlib.loads((b/'Contents/Info.plist').read_bytes())['CFBundleIdentifier']=='vn.caduoi.orbit'
size=sys.argv[3] if len(sys.argv)>3 else '1291x910'
(out/'qa-size.txt').write_text(size)
trial=Path('tests/lumen/trial.js').read_text()
if os.getenv('ORBIT_FLIGHT')=='1':
 trial=trial.split(" await wait(1250);")[0].replace("q('.planet[data-slot=\"0\"]')?.style.transform","q('.airframe')?.style.transform||q('.planet[data-slot=\"0\"]')?.style.transform")+Path('tests/lumen/flight-bench.js').read_text()
if os.getenv('ORBIT_STEADY')=='1':
 # Same dwell time on each route for both binaries. The total high-water mark
 # still includes loading, texture changes, navigation and the first paint.
 for ms in (1250,780,1590,1270,950,1060,1360):
  trial=trial.replace('await wait('+str(ms)+');','await wait(3040);')
(out/'qa.js').write_text(Path('tests/fixture.js').read_text()+chr(10)+trial)
before=processes()
# Isolated nonactivating benchmark built into the app. No user vault or real task is used.
sp.run(['open','-g','-n',str(b),'--args','--qa-visible','--qa',str(out)],check=True)
start=time.time()
while time.time()-start<8:
 time.sleep(.15)
 new={p:n for p,n in processes().items() if p not in before}
 host=next((p for p,n in new.items() if n=='Orbit'),None)
 if host and len(new)>=4:break
if not host:raise RuntimeError('No isolated Orbit instance')
tag=coalition(host)
group={p:n for p,n in new.items() if tag and coalition(p)==tag}
print('Isolated group',list(group.values()),flush=True)
assert sorted(group.values())==['GPU','Networking','Orbit','WebContent'],('Missing measurable group',list(group.values()))
samples=[]
while time.time()-start<65 and not (out/'result.json').exists():
 s=total(group)
 if s:samples.append(s)
 time.sleep(.18)
(out/'metrics.json').write_text(json.dumps(samples))
rep=json.loads((out/'result.json').read_text())
print({k:rep.get(k) for k in ('ok','failure','size','counts','errors','windowKey','windowVisible','externalHandoffs')})
details=[]
for a in rep.get('phases',[]):
 v=[s for s in samples if a['from']+80<s[0]<a['to']-40]
 if len(v)<4:continue
 cpu=(v[-1][2]-v[0][2])*1e5/(v[-1][0]-v[0][0])
 row={'phase':a['name'],'median':round(statistics.median(s[1] for s in v),1),'peak':round(max(s[1] for s in v),1),'cpu':round(cpu,1),'fps':a['fps'],'p95':a['p95'],'hidden':a['hidden'],'footprints':v[-1][3]}
 details.append(row);print(row)
print('Max',max(s[1] for s in samples))
(out/'summary.json').write_text(json.dumps({'group':list(group.values()),'stats':details,'max':max(s[1] for s in samples)},indent=1))
assert rep['ok'] and not rep['windowKey'] and not rep['windowVisible'] and len(details)==7 and all(not a['hidden'] for a in details)
