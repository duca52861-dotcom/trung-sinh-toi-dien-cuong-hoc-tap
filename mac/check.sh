#!/bin/bash
# Local native regression, always uses a separate fixture directory and WK data store.
set -euo pipefail
cd "$(dirname "$0")"
umask 077
path="$PWD/work"
mkdir -p "$path"
caseDir=$(mktemp -d "$path/test-orbit.XXXXXXXX")
echo "$caseDir"
trap 'rm -rf "$caseDir/Orbit.app"' EXIT
fixture="$caseDir/web"
mkdir -p "$fixture/assets" "$caseDir/check"
# Synthetic placeholder only in this isolated test root. No live resources needed.
python3 - "$fixture/assets/orbit.png" <<'ICON'
import sys,zlib,struct,math
def chunk(name,value):
    return struct.pack('>I',len(value))+name+value+struct.pack('>I',zlib.crc32(name+value)&0xffffffff)
size=512
px=lambda x,y:b'\xff\xac\x21' if abs(math.hypot(x-256,y-256)-155)<12 else b'\x08\x0b\x10'
data=b''.join(b'\0'+b''.join(px(x,y) for x in range(size)) for y in range(size))
open(sys.argv[1],'wb').write(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',size,size,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(data))+chunk(b'IEND',b''))
ICON
cp ../web/store.js "$fixture/store.js"
cat > "$fixture/index.html" <<'HTML'
<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Test</title></head><body>
<main><h1>Orbit</h1><img src="assets/orbit.png" width="40" height="40" alt="Logo" /><p>Đã mở</p></main>
<script src="store.js"></script><script src="fixture.js"></script></body></html>
HTML
cat > "$fixture/fixture.js" <<'JS'
window.keys=[];
window.addEventListener('keydown',e=>{if(e.metaKey){window.keys.push(e.key);e.preventDefault()}});
window.orbitReady=Vault.ready.then(()=>new Promise(resolve=>setTimeout(()=>{window.bootCompleted=true;resolve()},180)));
window.orbitFlush=async()=>window.bootCompleted===true && await Vault.flush();
window.addEventListener('orbit-seed-ready',()=>{window.seedEvent=true});
function openStore(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('isolated-qa',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('data');
    req.onsuccess=()=>resolve(req.result);req.onerror=reject;
  });
}
async function readStore(){
 const db=await openStore();
 return await new Promise((resolve,reject)=>{
   const req=db.transaction('data','readonly').objectStore('data').get('k');
   req.onsuccess=()=>resolve(req.result);req.onerror=reject;
 });
}
window.orbitImportSeed=async payload=>{
  if(!window.bootCompleted || !window.orbitHost || !window.orbitHasPendingSeed || payload.guard==='deny')return false;
  if(await readStore())return false;
  const db=await openStore();
  return await new Promise((resolve,reject)=>{
    const tx=db.transaction('data','readwrite');
    tx.objectStore('data').put(payload,'k');
    tx.oncomplete=()=>{localStorage.setItem('ok','true'); resolve(true)};
    tx.onerror=reject;
  });
};
JS
cat > "$caseDir/check/Import.pending.json" <<'JSON'
{"id":"123","note":"Ghi lại ý tưởng, ngày mai. \"Việt\"","tasks":[1,2,3]}
JSON
echo '["k","n",","]' > "$caseDir/check/qa-menu.json"
cat > "$caseDir/check/qa.js" <<'JS'
const result=await readStore();
const phase=localStorage.getItem('phase')||'first';
const ok=result?.tasks?.length===3 && result?.note?.includes('Việt') && !window.orbitHasPendingSeed && localStorage.getItem('ok')==='true';
const response=await fetch('/');
const [index,missing,post]=await Promise.all([fetch('./index.html'),fetch('Import.pending.json'),fetch('./index.html',{method:'POST'})]);
const csp=index.headers.get('Content-Security-Policy');
const limits=response.status===404 && missing.status===404 && post.status===404 &&
  index.status===200 && csp.includes("connect-src 'self' blob: data:;") && !csp.includes("https:") &&
  !index.headers.has('Access-Control-Allow-Origin') && /^\/[a-f0-9-]{36}\/$/.test(location.pathname);
const ready=await window.orbitFlush() && (phase==='first' ? window.seedEvent===true : !window.seedEvent);
const link=document.createElement('a');
link.href='https://example.invalid/isolated-link';link.target='_blank';link.rel='noopener noreferrer';
document.body.append(link);link.click();link.href="file:///unavailable";link.click();link.remove();
const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['TEST '+phase],{type:'application/zip'}));a.download=phase+'.zip';
document.body.append(a);a.click();a.remove();
await new Promise(res=>setTimeout(res,300));
if (phase==='first') { Vault.data.settings.test='Kiểm tra Orbit'; await Vault.save(); }
if (Vault.data.settings.test!=='Kiểm tra Orbit') throw Error('Vault restart state missing');
await Vault.backup();
await new Promise(res=>setTimeout(res,950));
localStorage.setItem('phase','second');
return {ok:ok&&ready&&limits&&isSecureContext&&window.__orbitErrors===0,phase,limits,secure:isSecureContext,images:document.images[0].naturalWidth,errors:window.__orbitErrors,keys:window.keys,viewport:[innerWidth,innerHeight],launchPath:location.pathname};
JS
./build.sh "$fixture" "$caseDir/Orbit.app" >"$caseDir/build.log" 2>&1
app="$caseDir/Orbit.app/Contents/MacOS/Orbit"
for n in first second;do
 if [ "$n" = second ]; then echo 780x570 >"$caseDir/check/qa-size.txt";fi
 "$app" --qa "$caseDir/check" >"$caseDir/$n.json"
 cat "$caseDir/$n.json"
done
echo '{"guard":"deny"}' > "$caseDir/check/Import.pending.json"
if "$app" --qa "$caseDir/check" >"$caseDir/deny.json";then echo 'Expected import rejection' >&2;exit 1;fi
cat "$caseDir/deny.json"
chmod 644 "$caseDir/check/Import.pending.json"
if "$app" --qa "$caseDir/check" >"$caseDir/permissions.json";then echo 'Expected private mode rejection' >&2;exit 1;fi
chmod 600 "$caseDir/check/Import.pending.json"
cat "$caseDir/permissions.json"
python3 - "$caseDir" <<'PY'
from pathlib import Path
import json,sys
root=Path(sys.argv[1]);store=root/'check'
one,two,denied=[json.loads((root/(name+'.json')).read_text()) for name in ('first','second','deny')]
assert one['ok'] and two['ok'] and one['port']==two['port']!=47871
assert one['phase']=='first' and two['phase']=='second'
assert one['import']=='imported' and two['import']=='none'
assert one['launchPath']!=two['launchPath']
for phase in (one,two):
 assert phase['externalHandoffs']==1
 assert phase['keys']==['k','n',',']
assert one['viewport']==one['webViewport']==[1380,910]
assert two['viewport']==two['webViewport']==[780,570]
assert one['headerInteractive'] and two['headerInteractive']
assert len(one['trafficLights'])==3 and all(0<x<94 and 0<y<62 for x,y in one['trafficLights'])
assert json.loads((root/'permissions.json').read_text())['ok']==False
assert one['images']==512 and two['images']==512 and one['snapshot'] and two['snapshot']
for name in ('first','second'):
 data=(store/'downloads'/(name+'.zip')).read_text()
 assert data=='TEST '+name
backups=list((store/'downloads').glob('Trung-sinh-toi-dien-cuong-hoc-tap-*.json'))
assert len(backups)==2,(len(backups),list((store/'downloads').iterdir()))
for f in backups:
 state=json.loads(f.read_text())
 assert state['settings']['test']=='Kiểm tra Orbit' and state['tasks']==[] and state['version']==1
assert not denied['ok'] and denied['import']=='unconfirmed'
assert (store/'Import.pending.json').read_text().strip()=='{"guard":"deny"}'
assert len(list(store.glob('Import.completed-*.json')))==1
print('PASS local-only path, stable origin, IndexedDB + localStorage, import/reject/archive, two launches, blobs, Vault backups, new-tab handoff, shortcuts, snapshots')
PY
