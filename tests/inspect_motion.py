#!/usr/bin/env python3
"""Compare one deliberate interaction on a local fixture with and without reduced motion."""
from pathlib import Path
import argparse, json, sys, math, time
from urllib.parse import urlsplit
sys.dont_write_bytecode = True
from inspect_web import SIZES, local_url, permitted

START = """([selector, ms]) => {
  const data = window.__artProbe = {t:performance.now(), frames:[], samples:[], maxRunning:0};
  let last = data.t, prev = -1e4;
  function step() {
    const now=performance.now(), time=now-data.t;
    if(now>last) data.frames.push(now-last);
    last=now;
    if (now-prev >= 40 || time >= ms) {
      prev=now;
      const el=selector ? document.querySelector(selector) : null;
      const r=el?.getBoundingClientRect(), style=el && getComputedStyle(el);
      const running=document.getAnimations().filter(a=>a.playState==='running').length;
      data.maxRunning=Math.max(data.maxRunning,running);
      const sample={ms:Math.round(time),scroll:Math.round(scrollY),running};
      if (selector) sample.target=el?{
        rect:[r.x,r.y,r.width,r.height].map(n=>Math.round(n*10)/10),
        opacity:Number(style.opacity),visibility:style.visibility,transform:style.transform
      }:null;
      data.samples.push(sample);
    }
    if(time<ms) requestAnimationFrame(step);
    else data.done=true;
  }
  requestAnimationFrame(step);
}"""

def options():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('target', help='Trusted local HTML file or loopback demo URL. No accounts or production data.')
    p.add_argument('--out',type=Path,required=True)
    p.add_argument('--widths',default='390,1440')
    g=p.add_mutually_exclusive_group(required=True)
    g.add_argument('--click', help='Unique CSS selector of a harmless control')
    g.add_argument('--hover', help='Unique CSS selector')
    g.add_argument('--scroll',type=int,help='Vertical distance to wheel in pixels')
    g.add_argument('--idle',action='store_true',help='Observe without interaction after the initial wait')
    p.add_argument('--track',help='CSS selector of one visual anchor. Can appear after interaction.')
    p.add_argument('--expect',help='CSS selector expected to be visible at the end in both modes')
    p.add_argument('--wait',type=int,default=450,help='Wait after fonts in ms')
    p.add_argument('--duration',type=int,default=900,help='Sampling window in ms')
    p.add_argument('--scheme',choices=['light','dark'],default='light')
    p.add_argument('--mode',choices=['normal','reduce','both'],default='both')
    a=p.parse_args()
    try:
        a.url=local_url(a.target)
        a.widths=list(dict.fromkeys(int(w) for w in a.widths.split(',')))
        if not all(260<=w<=3840 for w in a.widths): raise ValueError('Widths must be 260–3840.')
        if not (0<=a.wait<=30000 and 250<=a.duration<=10000): raise ValueError('Invalid wait or duration (250–10000 ms).')
        if a.scroll==0: raise ValueError('Use a nonzero scroll distance.')
        if any(x is not None and not x.strip() for x in (a.click,a.hover,a.track,a.expect)): raise ValueError('Selector cannot be empty.')
    except ValueError as exc: p.error(str(exc))
    return a

def fresh(browser,a,width,mode,issues):
    ctx=browser.new_context(viewport={'width':width,'height':SIZES.get(str(width),844 if width<768 else 900)},
                            color_scheme=a.scheme,reduced_motion='reduce' if mode=='reduce' else 'no-preference',
                            accept_downloads=False,service_workers='block')
    def route(r):
        req=r.request
        if permitted(req.url) and req.method in {'GET','HEAD'}:
            return r.continue_()
        issues.append('blocked '+req.method+' '+(urlsplit(req.url).hostname or 'non-local'))
        r.abort()
    ctx.route('**/*',route)
    if hasattr(ctx,'route_web_socket'):
        def reject(ws):
            issues.append('blocked socket');ws.close()
        ctx.route_web_socket('**/*',reject)
    else:
        ctx.add_init_script("window.WebSocket = class { constructor(){ throw new Error('Sockets disabled in local review') } }")
    p=ctx.new_page(); p.set_default_timeout(4200)
    p.on('pageerror',lambda e:issues.append('script error: '+str(e)[:128]))
    p.on('response',lambda r:issues.append('HTTP '+str(r.status)+' '+r.request.resource_type) if r.status>=400 else None)
    try:
        response=p.goto(a.url,wait_until='domcontentloaded',timeout=18000)
        if response and response.status>=400: raise RuntimeError('Local URL failed')
        p.evaluate("Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,2800))]).then(()=>true)")
        p.wait_for_timeout(a.wait)
        if a.click or a.hover:
            loc=p.locator(a.click or a.hover)
            loc.wait_for(state='visible')
            loc.scroll_into_view_if_needed()
            p.wait_for_timeout(100)
            loc.evaluate("""el=>{
                const d=window.__artEvents={clicks:0,over:0,down:0};
                for(const [type,key] of [['click','clicks'],['pointerover','over'],['pointerdown','down']]){
                    window.addEventListener(type,e=>{if(e.composedPath().includes(el))d[key]++},true);
                }
            }""")
        if a.track and p.locator(a.track).count()>1: raise ValueError('--track needs a unique selector')
        return ctx,p
    except Exception:
        ctx.close();raise

def act(p,a):
    if a.click: p.locator(a.click).click()
    elif a.hover: p.locator(a.hover).hover()
    elif a.scroll is not None: p.mouse.wheel(0,a.scroll)

def check(p,a,issues):
    status=p.evaluate("""([selector, expected])=>{
        const keys=s=>s?[...document.querySelectorAll(s)]:[];
        const el=keys(expected)[0], r=el?.getBoundingClientRect(), cs=el&&getComputedStyle(el);
        const shown=!!r && r.width>0 && r.height>0 && cs.visibility!=='hidden' && cs.opacity!=='0'
          && (!el.checkVisibility||el.checkVisibility({opacityProperty:true,visibilityProperty:true}));
        const overflow=Math.max(0,document.documentElement.scrollWidth-innerWidth);
        return {scroll:Math.round(scrollY),overflow,matched:selector?keys(selector).length:null,
          visible:expected?shown:null,expectedCount:expected?keys(expected).length:null}
    }""",[a.track,a.expect])
    if a.click or a.hover:
        events=p.evaluate('window.__artEvents')
        status['inputEvents']=events
        if a.click and not (events and events['clicks']): issues.append('click did not reach intended control')
        if a.hover and not (events and events['over']): issues.append('pointer did not reach hover target')
    if status['overflow']>1: issues.append('horizontal overflow')
    if a.expect and (status['expectedCount']!=1 or not status['visible']): issues.append('expected one visible final state')
    if a.track and status['matched']!=1: issues.append('tracking target missing or ambiguous at end')
    return status

def trial(browser,a,width,mode):
    issues=[]; stem=f'{width}-{mode}'
    result=dict(width=width,mode=mode,issues=issues,shots=[])
    ctx,p=fresh(browser,a,width,mode,issues)
    try:
        y0=p.evaluate('scrollY')
        # No screenshot / encoding during this measurement pass.
        p.evaluate(START,[a.track,a.duration])
        act(p,a)
        # wait_for_function compiles a string inside the document and may be blocked by CSP.
        # Poll a fixed expression via the browser, without changing the page's policy.
        deadline=time.monotonic()+a.duration/1000+4.3
        p.wait_for_timeout(max(1,a.duration-65))
        while not p.evaluate('Boolean(window.__artProbe?.done)'):
            if time.monotonic()>=deadline:
                raise RuntimeError('Frame sampling did not finish. Check navigation or hidden tabs.')
            p.wait_for_timeout(28)
        data=p.evaluate('window.__artProbe')
        result['end']=check(p,a,issues)
        if a.scroll is not None and (result['end']['scroll']-y0)*a.scroll<=0: issues.append('document did not scroll in requested direction')
        gaps=sorted(data['frames'])
        if not gaps: raise RuntimeError('No frame samples')
        result.update(rafSamples=len(gaps),medianGapMs=round(gaps[len(gaps)//2],2),
                      p95GapMs=round(gaps[math.ceil(len(gaps)*.95)-1],2),maxGapMs=round(max(gaps),2),
                      gapsOver50Ms=sum(g>50 for g in gaps),peakBrowserAnimations=data['maxRunning'],samples=data['samples'])
    finally: ctx.close()
    ctx,p=fresh(browser,a,width,mode,issues)
    try:
        name=stem+'-before.jpg';p.screenshot(path=str(a.out/name),quality=86)
        result['shots'].append(dict(file=name,phase='before'))
        start=p.evaluate('performance.now()')
        act(p,a)
        for tag,target in [('early',min(90,a.duration*.2)),('middle',a.duration*.44),('end',a.duration)]:
            elapsed=p.evaluate('performance.now()')-start
            if target>elapsed:p.wait_for_timeout(target-elapsed)
            t0=p.evaluate('performance.now()')-start
            name=f'{stem}-{tag}.jpg';p.screenshot(path=str(a.out/name),quality=86)
            t1=p.evaluate('performance.now()')-start
            result['shots'].append(dict(file=name,phase=tag,windowMs=[round(t0),round(t1)]))
        result['replayEnd']=check(p,a,issues)
    finally:ctx.close()
    result['issues']=sorted(set(issues))[:16]
    return result

def main():
    a=options();a.out.mkdir(parents=True,exist_ok=True)
    rows=[]; rc=0
    try:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as q:
            from runner import launch
            b=launch(q)
            try:
                for width in a.widths:
                    for mode in (['normal','reduce'] if a.mode=='both' else [a.mode]):
                        row=trial(b,a,width,mode)
                        rows.append(row)
                        print(width,mode,'p95 rAF gap (ms)',row['p95GapMs'],'issues',row['issues'][:3],flush=True)
                        if row['issues']:rc=1
            finally:b.close()
    except Exception as exc:
        print('Motion review could not finish: '+str(exc)[:280],file=sys.stderr);rc=2
    finally:
        report=dict(complete=rc!=2,action='click' if a.click else 'hover' if a.hover else 'scroll' if a.scroll else 'idle',
            durationMs=a.duration,note='rAF gaps are local scheduling observations. Inspect replay images and real hardware separately.',views=rows)
        (a.out/'motion.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
    return rc

if __name__=='__main__': sys.exit(main())
