#!/usr/bin/env python3
"""Capture actual responsive views and report selected problems on a trusted local page."""
import argparse
import json
import sys
from pathlib import Path
from urllib.parse import urlsplit, unquote

HOSTS = {"localhost", "127.0.0.1", "::1"}
SIZES = {"360": 800, "390": 844, "768": 1024, "1440": 900}


def local_url(text):
    p = urlsplit(text)
    if p.scheme in {"http", "https"} and p.hostname in HOSTS:
        return text
    if p.scheme == "file" and p.netloc in {"", "localhost"}:
        path = Path(unquote(p.path))
    elif not p.scheme:
        path = Path(text).expanduser()
    else:
        raise ValueError("Use a local file or a loopback HTTP server.")
    if not path.is_file():
        raise ValueError("Local HTML file does not exist.")
    return path.resolve().as_uri()


def permitted(url):
    p = urlsplit(url)
    return p.scheme in {"about", "file", "data", "blob"} or (p.scheme in {"http", "https", "ws", "wss"} and p.hostname in HOSTS)


CHECK = r"""() => {
 const root=document.documentElement, w=root.clientWidth;
 const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);
   return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'};
 const ref=e=>e.localName+(e.id?'#'+e.id:'')+[...e.classList].slice(0,2).map(c=>'.'+c).join('');
 const nodes=[...document.body.querySelectorAll('*')].filter(e=>e instanceof HTMLElement&&visible(e));
 const controls=nodes.filter(e=>e.matches('button, a[href], input:not([type=hidden]), select, textarea, [role=button], [tabindex="0"]'));
 const smallControls=controls.flatMap(e=>{
  const r=e.getBoundingClientRect();
  return (r.width<32||r.height<32)?[ref(e)+' '+Math.round(r.width)+'x'+Math.round(r.height)]:[]
 });
 const unnamed=controls.filter(e=>!(e.innerText||e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')||e.getAttribute('title')||e.labels?.length||e.querySelector('img[alt]:not([alt=""])')||e.querySelector('svg title')||e.getAttribute('placeholder')||e.matches('input[type=submit],input[type=button]'))).map(ref);
 const over=nodes.filter(e=>{const r=e.getBoundingClientRect();return r.x < -2||r.right>w+2}).slice(0,10).map(ref);
 const srOnly=e=>{const s=getComputedStyle(e);return e.clientWidth<=2&&e.clientHeight<=2&&
   ['fixed','absolute'].includes(s.position)&&(s.clipPath!=='none'||s.clip!=='auto')};
 const clip=nodes.filter(e=>!srOnly(e)&&e.childElementCount===0 && e.textContent.trim().length>0 && e.clientWidth>0 && 
  ((e.scrollWidth>e.clientWidth+2&&['hidden','clip'].includes(getComputedStyle(e).overflowX))||
   (e.scrollHeight>e.clientHeight+3&&['hidden','clip'].includes(getComputedStyle(e).overflowY)))).slice(0,10).map(ref);
 const repeated=nodes.filter(e=>e.children.length>=3&&e.children.length<50&&['grid','flex'].includes(getComputedStyle(e).display))
  .filter(e=>[...e.children].filter(c=>{const s=getComputedStyle(c);return c.clientHeight>80&&parseFloat(s.borderRadius)>7}).length>=3).map(ref);
 return {title:document.title, height:root.scrollHeight, overflowX:Math.max(0,root.scrollWidth-w),
   visibleHeadings:document.querySelectorAll('h1').length ? [...document.querySelectorAll('h1')].filter(visible).length : 0,
   brokenImages:[...document.images].filter(e=>e.complete&&!e.naturalWidth&&(e.currentSrc||e.getAttribute('src'))&&getComputedStyle(e).display!=='none' ).map(ref),
   pendingImages:[...document.images].filter(e=>!e.complete&&visible(e)).map(ref),
   inspect:{outsideViewport:over, clippedText:clip, smallControls:smallControls.slice(0,12), possibleMissingNames:unnamed.slice(0,12), repeatedRoundedGroups:repeated.slice(0,8)}}
}"""



PROBE = r"""([subject,primary])=>{
 const W=document.documentElement.clientWidth,H=innerHeight;
 function box(selector,isControl){
   if(!selector)return null;
   const list=document.querySelectorAll(selector);
   if(list.length!==1)return {count:list.length,warning:'Use one unique CSS selector'};
   const e=list[0],r=e.getBoundingClientRect();
   let left=Math.max(0,r.left),top=Math.max(0,r.top),right=Math.min(W,r.right),bottom=Math.min(H,r.bottom);
   let visible=true;
   for(let node=e;node;node=node.parentElement){
     const css=getComputedStyle(node);
     if(css.display==='none'||css.visibility==='hidden'||Number(css.opacity)===0)visible=false;
     if(node===e)continue;
     const b=node.getBoundingClientRect();
     if(css.overflowX!=='visible'){left=Math.max(left,b.left);right=Math.min(right,b.right)}
     if(css.overflowY!=='visible'){top=Math.max(top,b.top);bottom=Math.min(bottom,b.bottom)}
   }
   const area=visible?Math.max(0,right-left)*Math.max(0,bottom-top):0;
   const result={count:1,box:[r.left,r.top,r.width,r.height].map(v=>Math.round(v)),
      viewportPercent:+(area*100/(W*H)).toFixed(2),
      inViewPercent:+(100*area/Math.max(1,r.width*r.height)).toFixed(1)};
   if(isControl){
     result.disabled=e.matches(':disabled, [aria-disabled=true]')||!!e.closest('[inert]');
     result.hitsOfFive=0;
     if(area) for(const [x,y] of [[.5,.5],[.25,.5],[.75,.5],[.5,.25],[.5,.75]]){
       const target=document.elementFromPoint(left+(right-left)*x,top+(bottom-top)*y);
       if(target && (target===e||e.contains(target)||target.closest('label')?.control===e))result.hitsOfFive++;
     }
   }
   return result;
 }
 return {subject:box(subject,false),primary:box(primary,true)};
}"""

def actual_fonts(ctx, page, selectors):
    """Use Chromium's glyph runs, not just the CSS font-family declaration."""
    records = []
    session = ctx.new_cdp_session(page)
    try:
        session.send("DOM.enable")
        session.send("CSS.enable")
        root = session.send("DOM.getDocument", {"depth": 0})["root"]["nodeId"]
        for selector in selectors:
            matches = session.send("DOM.querySelectorAll", {"nodeId": root, "selector": selector})["nodeIds"]
            row = {"selector": selector, "count": len(matches)}
            records.append(row)
            if len(matches) != 1:
                row["warning"] = "Select a single element with rendered text."
                continue
            fonts = session.send("CSS.getPlatformFontsForNode", {"nodeId": matches[0]})["fonts"]
            row["glyphRuns"] = [{k: f.get(k) for k in ("familyName", "postScriptName", "isCustomFont", "glyphCount")} for f in fonts]
            if not fonts:
                row["warning"] = "No rendered glyphs. Check the selector and visibility."
    finally:
        session.detach()
    return records


def capture(browser, url, out, width, height, args):
    options = dict(viewport={"width": width, "height": height}, color_scheme=args.scheme,
                   reduced_motion="reduce" if args.reduce_motion else "no-preference",
                   service_workers="block" if args.offline else "allow")
    ctx = browser.new_context(**options)
    blocked, errors, failed = set(), [], []
    if args.offline:
        def check_route(route):
            if permitted(route.request.url):
                return route.continue_()
            blocked.add(urlsplit(route.request.url).hostname or "external")
            return route.abort()
        ctx.route("**/*", check_route)
        if hasattr(ctx, "route_web_socket"):
            def check_socket(ws):
                if permitted(ws.url):
                    ws.connect_to_server()
                else:
                    blocked.add(urlsplit(ws.url).hostname or "external")
                    ws.close()
            ctx.route_web_socket("**/*", check_socket)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:160]))
    page.on("response", lambda r: failed.append([r.status, r.request.resource_type]) if r.status >= 400 else None)
    page.set_default_timeout(12000)
    try:
        res = page.goto(url, wait_until="domcontentloaded", timeout=24000)
        if res and res.status >= 400:
            raise RuntimeError("HTTP %d" % res.status)
        page.evaluate("() => Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,3600))]).then(()=>true)")
        page.wait_for_timeout(args.wait)
        glyphs = actual_fonts(ctx, page, args.font) if args.font else None
        first = page.evaluate(PROBE,[args.subject,args.primary]) if args.subject or args.primary else None
        stem = str(width)
        page.screenshot(path=str(out / (stem+"-first.jpg")), quality=88)
        page.evaluate("""async () => {
          const delay=ms=>new Promise(r=>setTimeout(r,ms));
          const h=document.documentElement.scrollHeight;
          for(let y=0;y<Math.min(h, 24000);y+=innerHeight*.85){
            window.scrollTo({top:y,behavior:'instant'}); await delay(85)
          }
          window.scrollTo({top:0,behavior:'instant'});
          await Promise.race([Promise.all([...document.images].filter(i=>i.currentSrc).map(i=>i.decode().catch(()=>{}))), delay(2200)]);
        }""")
        page.wait_for_timeout(380)
        result = page.evaluate(CHECK)
        if first is not None: result["firstView"] = first
        if glyphs is not None: result["fonts"] = glyphs
        result.update(width=width, viewportHeight=height, errors=errors[:8], httpErrors=failed[:8], blockedHosts=sorted(blocked)[:10])
        if result["height"]<=24000:
            page.screenshot(path=str(out / (stem+"-full.jpg")), full_page=True, quality=82)
        else:
            result["note"]="Full capture skipped above 24000px. Inspect individual sections."
        return result
    finally:
        ctx.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("target", help="Path to local HTML or loopback URL")
    parser.add_argument("--out", type=Path, required=True, help="Use a separate scratch directory per run")
    parser.add_argument("--widths", default=",".join(SIZES))
    parser.add_argument("--wait", type=int, default=950, help="Wait after fonts load, in milliseconds")
    parser.add_argument("--scheme", choices=("light", "dark"), default="light")
    parser.add_argument("--offline", action="store_true", help="Block nonlocal requests via Playwright routing")
    parser.add_argument("--reduce-motion", action="store_true")
    parser.add_argument("--subject", help="Unique CSS selector to measure a subject's initial bounding box")
    parser.add_argument("--primary", help="Unique CSS selector for an initial control and five hit-test points")
    parser.add_argument("--font", action="append", default=[], help="Unique CSS selector for rendered fonts. Repeat for additional text nodes.")
    args = parser.parse_args()
    try:
        url=local_url(args.target)
        widths=list(dict.fromkeys(int(n) for n in args.widths.split(',')))
        if not widths or any(not 260<=w<=3840 for w in widths) or not 0<=args.wait<=30000:
            raise ValueError("Widths must be 260–3840 and wait must be 0–30000.")
    except ValueError as exc:
        parser.error(str(exc))
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        parser.error("Python Playwright is unavailable. Use an existing browser to review the page.")
    args.out.mkdir(parents=True,exist_ok=True)
    results=[]
    try:
        with sync_playwright() as pw:
            from runner import launch
            browser=launch(pw)
            try:
                for w in widths:
                    h=SIZES.get(str(w),850 if w<768 else 900)
                    item=capture(browser,url,args.out,w,h,args)
                    results.append(item)
                    if "firstView" in item:
                        print(str(w)+"px   initial boxes "+json.dumps(item["firstView"],ensure_ascii=False),flush=True)
                    print("%dpx   overflow %dpx   missing images %d   runtime errors %d   blocked hosts %d" %
                          (w,item["overflowX"],len(item["brokenImages"]),len(item["errors"]),len(item["blockedHosts"])), flush=True)
            finally:
                browser.close()
    except Exception as exc:
        print("Capture failed: "+str(exc)[:310], file=sys.stderr)
        return 2
    finally:
        (args.out/"report.json").write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
    return int(any(i["overflowX"]>1 or i["brokenImages"] or i["errors"] or i["blockedHosts"] for i in results))


if __name__=="__main__":
    sys.exit(main())
