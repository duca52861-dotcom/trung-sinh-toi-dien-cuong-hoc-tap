from pathlib import Path
import os,sys,json,subprocess as sp
src=Path('tests/flight')
app=Path(sys.argv[1]).resolve();dst=(src/'samples'/sys.argv[2]).resolve()
dst.mkdir(parents=True,exist_ok=False,mode=0o700)
(dst/'qa-duration.txt').write_text('200')
(dst/'record-qa.txt').write_text(os.getenv('RECORD_SIZE','1600 1000 30'))
(dst/'qa-size.txt').write_text(os.getenv('WINDOW','1440x900'))
code='const reel='+json.dumps(sys.argv[3])+';\n'+'\n'.join(Path(f).read_text() for f in ['tests/fixture.js','tests/lumen/preview.js','tests/flight/record.js'])
(dst/'qa.js').write_text(code)
with (dst/'native.log').open('w') as file:
 proc=sp.run([app/'Contents/MacOS/Orbit','--qa-visible','--qa',dst],stdout=file,stderr=sp.STDOUT,timeout=210)
if not (dst/'result.json').is_file():print((dst/'native.log').read_text()[-380:]);raise SystemExit(2)
d=json.loads((dst/'result.json').read_text())
print('Scene log',d.get('events',[]))
print('App:',{k:d.get(k) for k in ['ok','failure','frames','errors','windowVisible','windowKey','externalHandoffs']})
assert proc.returncode==0 and d['ok'] and not d['windowVisible'] and not d['windowKey'] and d['externalHandoffs']==0
f=json.loads((dst/'film.json').read_text());print('Movie',f)
assert f['frames']>0 and not f['drop']
sp.run(['ffprobe','-v','error','-show_entries','stream=codec_name,width,height,avg_frame_rate,nb_frames:format=duration,size','-of','compact',dst/'take.mp4'],check=True)
