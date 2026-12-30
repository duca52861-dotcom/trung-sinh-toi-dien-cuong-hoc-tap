"""Run with python3 tests/store/check.py from Orbit. All browser data is synthetic."""
from pathlib import Path
import sys as _sys;from pathlib import Path as _Path;_sys.path.insert(0,str(_Path(__file__).resolve().parents[2]/"tests"));from runner import launch
from playwright.sync_api import sync_playwright
import json

SCRIPT = (Path(__file__).resolve().parents[2] / 'web' / 'store.js').read_text()
ORIGIN = 'https://orbit-fixture.invalid/'
HTML = '<!doctype html><meta charset="utf-8"><body><script src="/store.js"></script>'
UTIL = r"""
window.assertThat = (condition, message) => { if (!condition) throw Error(message); };
window.mustFail = async (action, message) => {
  try { await action(); } catch (error) { return error; }
  throw Error('Unexpected success: ' + message);
};
window.examplePNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
window.disk = () => new Promise((resolve, reject) => {
  const open = indexedDB.open('orbit-local-v1', 1);
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const db = open.result, t = db.transaction('vault', 'readonly');
    const meta = t.objectStore('vault').get('meta');
    const snapshot = t.objectStore('vault').get('snapshot');
    t.oncomplete = () => { db.close(); resolve({meta:meta.result, data:snapshot.result}); };
    t.onabort = () => reject(t.error);
  };
});
window.asFile = obj => new File([JSON.stringify(obj)], 'fixture.json', {type:'application/json'});
window.task = (id, title) => ({
  id, title, detail:'Ghi chú 🧪', project:'dsn', date:'2028-02-29', time:'00:04',
  priority:2, minutes:45, done:false, doneAt:null, created:123, updated:124, deleted:null,
  order:0, steps:[{id:'s1', text:'Chạy thử', done:true}], noteId:'n1'
});
window.seed = () => ({
  format:'workos-local-1', id:'5'.repeat(64), files:[],
  state:{
    settings:{aiAccessCode:'never-import-this', apiKey:'no'},
    workspaces:[{id:'a',name:'Mẫu',color:'#fedcba'},{id:'b',name:'Test',color:'#123123'}],
    projects:[{id:'child',name:'Con',area:'a',color:'violet'}],
    tasks:Array.from({length:25}, (_,i)=>({
      id:'t'+i,title:'Việc '+i,status:i<10?'Đã làm xong':'Mới nhận',note:'Ghi chú '+i,
      priority:['Gấp','Cao','Thấp','Bình thường'][i%4],area:i%2?'a':'b',projectId:i===2?'child':'',
      received:'01/03/2026',deadline:'2/4/2027',deadlineTime:'19:45',
      createdAt:'2026-03-01T00:00:00.000Z',completedAt:i<10?'2026-03-01T09:02:00.000Z':undefined,
      parentId:i===3?'t2':'', attachmentIds:['r1'], owner:'Mẫu thử', reminderMinutes:45,
      archivedAt:i===9?'2026-12-04T10:00:00Z':null, secret:'never-import-this'
    })),
    trashTasks:[{id:'trash',title:'Đã loại',area:'a',trashedAt:'2026-12-12T19:00:00.000Z'},
                {id:'trash2',title:'Đã loại 2',deletedAt:1234567}],
    resourceFolders:[{id:'v1',area:'a',name:'Tham khảo'}],
    resources:[{id:'r1',kind:'link',url:'https://example.org/a',area:'a',name:'Một',category:'ref',
                 folderId:'v1',description:'Mục 1',tags:['mẫu'],pinned:true},
               {id:'r2',kind:'link',url:'http://example.org/b',area:'b',name:'Hai'}]
  },
  notes:Array.from({length:19},(_,i)=>({
    id:'n'+i,title:'Nháp '+i,folder:'f1',updated:1234+i,deletedAt:i===11?99999:undefined,
    text:i===0?'':'Đoạn '+i, html:'<p>Dòng 1</p><script>window.leak=true;</script><p>Dòng 2<img src="https://bad.invalid/"></p>',
    images:i===2?[{name:'x.png',data:examplePNG}]:[],pinned:i===2
  })), folders:[{id:'f1',name:'Ý tưởng'}]
});
"""


def prepare(browser):
    ctx = browser.new_context(accept_downloads=True, service_workers='block', timezone_id='Asia/Ho_Chi_Minh')
    def respond(route):
        if route.request.url == ORIGIN:
            route.fulfill(content_type='text/html; charset=utf-8', body=HTML)
        elif route.request.url == ORIGIN + 'store.js':
            route.fulfill(content_type='application/javascript; charset=utf-8', body=SCRIPT)
        else:
            route.abort()
            raise AssertionError('Unexpected request from synthetic page')
    ctx.route('**/*', respond)
    ctx.add_init_script(script=UTIL)
    ctx.set_offline(True)
    return ctx


def open_page(ctx):
    p = ctx.new_page()
    p.goto(ORIGIN)
    p.evaluate('async()=>{await Vault.ready;}')
    return p


def reload(p):
    p.reload()
    p.evaluate('async()=>{await Vault.ready;}')


def crud(ctx):
    p = open_page(ctx)
    p.evaluate("""async()=>{
      const d = Vault.data;
      assertThat(d.projects.length===0, 'no default project names');
      d.projects.push({id:'dsn',name:'Kiểm tra',color:'#72AAFF'});
      assertThat(d.tasks.length+d.notes.length+d.sessions.length+d.links.length===0, 'empty install');
      assertThat((new Set(Array.from({length:200},()=>Vault.newID()))).size===200, 'ID uniqueness');
      d.tasks.push(task('t1', 'Bản 1'));
      d.notes.push({id:'n1', title:'', text:'Phác thảo', folder:'f1', pinned:true, created:1, updated:2,
                    deleted:null,images:[{id:'i1',name:'x.png',data:examplePNG}]});
      d.folders.push({id:'f1',name:'Mục 1'});
      d.links.push({id:'l1',title:'Mẫu',url:'https://example.org/a?q=2',detail:'URL',project:'dsn',created:456});
      d.sessions.push({id:'s1',taskId:'t1',title:'Thử',started:45,ended:10045,seconds:10});
      d.timer={remaining:80,running:false};
      d.settings={display:'week',preferences:{enabled:true}};
      const save1 = Vault.save();
      d.tasks[0].title = 'Chỉnh nháp';
      await save1;
      assertThat((await disk()).data.tasks[0].title==='Bản 1', 'snapshot captured immediately');
      const writes=[];
      for(let i=0;i<20;i++){d.tasks[0].title='Lượt '+i; writes.push(Vault.save());}
      await Vault.flush();
      await Promise.all(writes);
      assertThat((await disk()).meta.revision===21,'all serial commits');
    }""")
    reload(p)
    p.evaluate("""async()=>{
      const d=Vault.data;
      assertThat(d.tasks[0].title==='Lượt 19' && d.tasks[0].steps[0].done, 'restored after restart');
      assertThat(d.notes[0].images[0].data===examplePNG && d.notes[0].folder===d.folders[0].id, 'images/folders');
      assertThat(d.tasks[0].date==='2028-02-29' && d.tasks[0].time==='00:04', 'local day unchanged');
      assertThat(d.sessions[0].seconds===10 && d.timer.remaining===80 && d.settings.preferences.enabled, 'timer and preferences');
      const image = new Image(); image.src=d.notes[0].images[0].data; await image.decode();
      assertThat(image.naturalWidth===1, 'attachment decodes');
    }""")
    with p.expect_download() as started:
        p.evaluate('Vault.backup()')
    download = started.value
    backup = json.loads(download.path().read_text())
    assert download.suggested_filename.startswith('Trung-sinh-toi-dien-cuong-hoc-tap-') and backup['tasks'][0]['title'] == 'Lượt 19'
    p.evaluate("""async()=>{
      const t=Vault.data.tasks[0];
      t.done=true; t.doneAt=999; t.deleted=1111; await Vault.save();
    }""")
    reload(p)
    p.evaluate("""async()=>{
      const d=Vault.data;
      assertThat(d.tasks[0].deleted===1111 && d.tasks[0].doneAt===999, 'trash persistence');
      d.tasks.splice(0); d.notes=[]; await Vault.save();
    }""")
    reload(p)
    p.evaluate("""async backup=>{
      const root=Vault.data;
      assertThat(!root.tasks.length && !root.notes.length, 'purge');
      let events=0; addEventListener('orbit-restored',()=>events++);
      await Vault.restore(asFile(backup)); await Vault.flush();
      assertThat(events===1 && root===Vault.data && root.notes[0].images[0].data===examplePNG, 'atomic restore');
      assertThat(JSON.stringify(root)===JSON.stringify(backup), 'exact portable backup round trip');
    }""", backup)
    reload(p)
    assert p.evaluate('Vault.data') == backup


def rejection(ctx):
    p = open_page(ctx)
    p.evaluate("""async()=>{
      const d=Vault.data;
      d.tasks.push(task('t1','An toàn')); await Vault.save();
      const before=JSON.stringify(d);
      await mustFail(()=>Vault.restore(new File(['not JSON'],'bad.json')), 'broken JSON');
      for(const change of [
        x=>x.version=2, x=>x.tasks[0].date='2026-02-29', x=>x.tasks[0].time='24:01',
        x=>x.tasks[0].priority=3, x=>x.tasks.push(x.tasks[0]), x=>x.tasks[0].order=null,
        x=>x.projects.push({id:'bad',name:'Test',color:'red'}), x=>x.settings.apiKey='not-imported', x=>x.tasks[0].steps=[] && null,
        x=>x.links.push({id:'l1',title:'Bad',url:'javascript:alert(1)',detail:'',project:'',created:0}),
        x=>x.notes.push({id:'n',title:'',text:'',folder:'',pinned:false,created:1,updated:1,deleted:null,
                         images:[{id:'im',name:'HTML',data:'data:text/html;base64,SS0t'}]}),
        x=>x.settings=JSON.parse('{"__proto__":{"polluted":true}}')
      ]) {
        const fake=JSON.parse(before); change(fake);
        await mustFail(()=>Vault.restore(asFile(fake)), 'invalid backup');
      }
      await mustFail(()=>Vault.importSeed(seed()), 'occupied workspace');
      assertThat(!({}).polluted && JSON.stringify(d)===before, 'memory untouched by failed restore');
      assertThat((await disk()).meta.revision===1, 'disk untouched by failed restore');
      await Vault.flush();
      const put=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(x,key) {
        if(key==='meta') throw new DOMException('Synthetic failure','QuotaExceededError');
        return put.call(this,x,key);
      };
      d.tasks[0].title='Không vào đĩa';
      const error = await mustFail(()=>Vault.save(),'aborted transaction');
      assertThat(error.name==='QuotaExceededError', 'caller gets storage cause');
      await mustFail(()=>Vault.flush(),'flush reports failed edit');
      const status=await disk();
      assertThat(status.meta.revision===1 && status.data.tasks[0].title==='An toàn','rolled back both puts');
      const staged=JSON.parse(before); staged.tasks[0].title='Không phục hồi';
      await mustFail(()=>Vault.restore(asFile(staged)), 'transaction failure in restore');
      assertThat(d.tasks[0].title==='Không vào đĩa', 'failed restore leaves previous memory intact');
      IDBObjectStore.prototype.put=put;
      d.tasks[0].title='Đã thử lại'; await Vault.save(); await Vault.flush();
    }""")
    reload(p)
    assert p.evaluate('Vault.data.tasks[0].title') == 'Đã thử lại'
    p2 = open_page(ctx)
    p.evaluate("async()=>{Vault.data.tasks[0].title='Mới hơn'; await Vault.save()}")
    p2.evaluate("""async()=>{
      Vault.data.tasks[0].title='Cũ hơn';
      await mustFail(()=>Vault.save(), 'stale window');
      await mustFail(()=>Vault.flush(), 'stale flush');
      assertThat((await disk()).data.tasks[0].title==='Mới hơn','stale window cannot clobber');
    }""")


def migration(ctx):
    p = open_page(ctx)
    p.evaluate("""async()=>{
      const root=Vault.data, bad=seed();
      bad.files.push({id:'z'});
      await mustFail(()=>Vault.importSeed(bad),'unsupported file transfer retained');
      assertThat(!(await disk()).meta && !root.tasks.length, 'preflight did not commit');
      let events=0, unblock;
      window.orbitReady=new Promise(r=>unblock=r);
      addEventListener('orbit-restored',()=>events++);
      const transfer=orbitImportSeed(seed());
      await new Promise(r=>setTimeout(r,20)); assertThat(!root.tasks.length,'wait for UI');
      unblock();
      assertThat(await transfer, 'bridge success');
      assertThat(root===Vault.data && events===1, 'root + event');
      assertThat(root.tasks.length===27 && root.tasks.filter(t=>t.done).length===10,'25 live + 2 trash');
      assertThat(root.tasks.filter(t=>t.deleted!==null).length===3,'archived and trash');
      assertThat(root.tasks[0].date==='2027-04-02' && root.tasks[0].time==='19:45', 'legacy date and time');
      assertThat(root.tasks[0].doneAt===Date.parse('2026-03-01T09:02:00Z'), 'legacy completion time');
      assertThat(root.tasks.slice(0,4).map(t=>t.priority).join(',')==='2,2,0,1', 'legacy priority');
      assertThat(root.tasks[2].project==='child' && root.tasks[3].parentId==='t2','project and parent');
      assertThat(root.tasks[2].original.attachmentIds[0]==='r1' && root.tasks[2].detail==='Ghi chú 2', 'metadata');
      assertThat(root.notes.length===19 && root.notes[11].deleted===99999 && root.notes[2].pinned, 'deleted + pinned notes');
      assertThat(!window.leak && root.notes[0].text==='Dòng 1\\nDòng 2', 'inert HTML import');
      assertThat(root.notes[2].images[0].data===examplePNG && root.folders[0].id==='f1', 'images + folders');
      assertThat(root.links.length===2 && root.links[0].tags[0]==='mẫu' && root.links[1].project==='b', 'links');
      assertThat(!JSON.stringify(root).includes('never-import-this'), 'legacy secrets excluded');
      root.tasks[0].title='Sửa sau khi chuyển'; await Vault.save();
      await orbitImportSeed(seed());
      assertThat(events===2 && root.tasks[0].title==='Sửa sau khi chuyển', 'idempotent replay');
      await mustFail(()=>Vault.importSeed({...seed(),id:'different'}), 'second seed');
    }""")
    reload(p)
    p.evaluate("""async()=>{
      let events=0; addEventListener('orbit-restored',()=>events++);
      await orbitImportSeed(seed());
      assertThat(events===1 && Vault.data.tasks[0].title==='Sửa sau khi chuyển','replay after restart');
      assertThat((await disk()).meta.revision===2 && Vault.data.tasks.length===27,'no replay writes');
    }""")


def unavailable(ctx):
    ctx.add_init_script("indexedDB.open=()=>{throw new DOMException('synthetic','SecurityError')}")
    p = ctx.new_page()
    p.goto(ORIGIN)
    p.evaluate("""async()=>{
      await mustFail(()=>Vault.ready, 'disabled storage');
      await mustFail(()=>Vault.save(), 'no volatile fallback');
      await mustFail(()=>Vault.flush(), 'no false durability');
    }""")


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = launch(pw)
        try:
            for case in (crud, rejection, migration, unavailable):
                ctx = prepare(browser)
                try:
                    case(ctx)
                    print('PASS', case.__name__, flush=True)
                finally:
                    ctx.close()
        finally:
            browser.close()
