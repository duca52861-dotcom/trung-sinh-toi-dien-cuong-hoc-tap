"""Check the release name and both window headers with throwaway sample data."""
from pathlib import Path
import sys, plistlib, unicodedata
from runner import launch
from snaps import sync_playwright, site

def normalize(s):
    return ' '.join(unicodedata.normalize('NFC', s).casefold().split())

meta=plistlib.loads(Path('mac/Info.plist').read_bytes())
name=meta['CFBundleDisplayName']
assert name==meta['CFBundleName']=='Trùng sinh tôi điên cuồng học tập'
assert meta['CFBundleIdentifier']=='vn.caduoi.orbit'
assert meta['CFBundleExecutable']=='Orbit'
origin=site()
assert ':47871/' not in origin
errors=[]
with sync_playwright() as pw:
    b=launch(pw)
    page=b.new_page(locale='vi-VN',service_workers='block',reduced_motion='reduce')
    page.on('pageerror',lambda x:errors.append(str(x)))
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin) else r.abort())
    page.goto(origin)
    page.evaluate('async()=>{await orbitReady;if(D.tasks.length || D.timer)throw Error("Expected empty profile");document.body.classList.add("host")}')
    assert page.title()==name
    assert page.evaluate('productVersion')==meta['CFBundleShortVersionString']
    page.evaluate('async()=>{'+Path('tests/fixture.js').read_text()+'''
        await sample();go('home');
    }''')
    for screen in ['home','mission']:
        if screen=='mission':
            page.evaluate("""async()=>{
                const t=task('demo1');project(t.project).solarSlot=2;
                project(t.project).name='Chương trình nghiên cứu hành tinh và thiết kế công trình ngoài Trái Đất';
                await Mission.accept(t.id,25);
            }""")
        mark=page.locator('#bar .wordmark')
        assert normalize(mark.text_content())==normalize(name)
        for width in [780,859,860,900,949,950,1000,1001,1080,1081,1100,1170,1171,1199,1200,1291,1440,1512]:
            page.set_viewport_size({'width':width,'height':760 if width>1000 else 580})
            page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))')
            rects=page.evaluate('''()=>Array.from(document.querySelectorAll(
                '#bar .brand,#bar nav,#bar .tools,.flightTop .flightIdentity,.flightTop .flightBack,.flightTop .flightTools'))
                .filter(e=>e.offsetWidth).map(e=>{const {x,right}=e.getBoundingClientRect();
                return [e.className||e.tagName,Math.round(x),Math.round(right)]}).sort((a,b)=>a[1]-b[1])''')
            if not rects or rects[-1][2]>width+1 or any(l[2]>r[1] for l,r in zip(rects,rects[1:])):
                errors.append([screen,width,rects])
        if screen=='home':
            page.evaluate("actions.credits()")
            assert page.locator('.aboutOrbit strong').text_content()==name
            assert meta['CFBundleShortVersionString'] in page.locator('.aboutOrbit small').text_content()
            page.keyboard.press('Escape')
    b.close()
assert not errors,errors
print('PASS metadata, About, 36 sampled header layouts with a long project name')
