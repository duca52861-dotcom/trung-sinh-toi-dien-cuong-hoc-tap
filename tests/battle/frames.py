"""Inspect an exact beat in the isolated Mac app; no interaction with the live vault."""
from pathlib import Path
import sys,os,json
sys.path.insert(0,'tests/lumen')
from native import fixture
app=Path(sys.argv[1]).resolve()
dest=Path(sys.argv[2]).resolve()
for case in sys.argv[3:]:
 ix,tag,wh=case.split(':')
 script=Path('tests/jump/itinerary.js').read_text()
 if tag=='long':
  script=script.replace("p.solarSlot=index;", "t.title=('Gửi bản dựng cuối, đối chiếu hình ảnh và xác nhận phụ đề tiếng Việt với cả nhóm. ').repeat(6);p.solarSlot=index;")
 if tag.startswith('cut'):
  t=float(tag[3:]);assert 0<t<19.65
  snippet='''
  await until(()=>Mission.readout()?.exit>='''+str(t)+''','timed shot',26000);
  r.film=Mission.readout();r.ui=$('.battleTrack').textContent;
  check(r.film.loaded&&r.film.failed===0&&r.film.body===index,'live cinematic');
  check($('.flightSkip').getBoundingClientRect().right<=innerWidth&&$('.flightSkip').offsetWidth>0,'skip stays on screen');
  check($('.battleTrack').offsetHeight>0&&!$('.sortieInfo').offsetWidth,'unobstructed');
  r.ok=!window.__orbitErrors;return r;
  '''
  script=script.replace(' await actions.flightComplete();',' await actions.flightComplete();'+snippet)
 script='const index='+str(int(ix))+',kind='+json.dumps('skip' if tag=='long' else tag)+';\n'+Path('tests/fixture.js').read_text()+'\n'+script
 r=fixture(app,dest,case.replace(':','-'),script,wh)
 print('PASS',case,r.get('travel'),r.get('ui'),r.get('film',{}).get('exit'),flush=True)
