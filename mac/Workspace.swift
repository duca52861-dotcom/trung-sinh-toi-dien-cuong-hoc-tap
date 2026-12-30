import AppKit
@preconcurrency import WebKit
import UserNotifications
import Foundation
import Darwin

private let fm=FileManager.default
private let graphite=NSColor(srgbRed:0.024,green:0.027,blue:0.035,alpha:1)
struct LocalConfig {
    let qa:Bool
    let visibleQA:Bool
    let launchProjects:Bool
    let dir:URL
    let storeID:UUID?
    let port:UInt16
    let lockFD:Int32
    var pending: URL {dir.appendingPathComponent("Import.pending.json")}
    var hasSeed:Bool {fm.fileExists(atPath:pending.path)}
    init() throws {
        let options=CommandLine.arguments.dropFirst()
        let visible=options.contains("--qa-visible")
        guard !(visible || options.contains("--qa-foreground")) || options.contains("--qa") else {throw CocoaError(.fileReadInvalidFileName)}
        visibleQA=visible
        launchProjects=options.contains("--projects")
        let args=options.filter { $0 != "--qa-foreground" && $0 != "--projects" && $0 != "--qa-visible" }
        let mainDir=try fm.url(for:.applicationSupportDirectory,in:.userDomainMask,appropriateFor:nil,create:false).appendingPathComponent("Orbit Local",isDirectory:true)
        if let index=args.firstIndex(of:"--qa") {
            guard args.count == index+2, args[index+1].hasPrefix("/") else {throw CocoaError(.fileReadInvalidFileName)}
            let candidate=URL(fileURLWithPath:args[index+1],isDirectory:true).standardizedFileURL.resolvingSymlinksInPath()
            let live=mainDir.resolvingSymlinksInPath().path
            guard candidate.path != live, !candidate.path.hasPrefix(live+"/"), candidate.path != "/" else {throw CocoaError(.fileReadNoPermission)}
            qa=true;dir=candidate
        } else {qa=false;dir=mainDir}
        try fm.createDirectory(at:dir,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
        let directory=try dir.resourceValues(forKeys:[.isSymbolicLinkKey,.isDirectoryKey])
        guard directory.isSymbolicLink != true && directory.isDirectory==true else { throw CocoaError(.fileReadNoPermission) }
        let fd=open(dir.appendingPathComponent("instance.lock").path,O_RDWR|O_CREAT|O_NOFOLLOW|O_CLOEXEC,0o600)
        guard fd>=0,flock(fd,LOCK_EX|LOCK_NB)==0 else {
            if fd>=0 {close(fd)}
            throw CocoaError(.fileLocking)
        }
        lockFD=fd
        if visible {
            // A visible rendering fixture must never display a persisted QA session or migration.
            guard !fm.fileExists(atPath:dir.appendingPathComponent("Import.pending.json").path) else {
                throw CocoaError(.fileReadNoPermission)
            }
            storeID=nil;port=0
        } else if qa {
            let idURL=dir.appendingPathComponent("qa-store.txt")
            if let id=try? String(contentsOf:idURL,encoding:.utf8), let value=UUID(uuidString:id){storeID=value}
            else {let value=UUID();try value.uuidString.write(to:idURL,atomically:true,encoding:.utf8);storeID=value}
            let p=UInt16((try? String(contentsOf:dir.appendingPathComponent("qa-port.txt"),encoding:.utf8)) ?? "") ?? 0
            guard p==0 || p>=1024 && p != 47871 else {throw CocoaError(.fileReadNoPermission)}
            port=p
        } else {storeID=nil;port=47871}
    }
    /// A seed is a private, single-use file. Use a non-following descriptor and check
    /// its identity again before archiving so a newer import is never consumed.
    func readSeed() throws -> (String,ino_t) {
        let fd=open(pending.path,O_RDONLY|O_CLOEXEC|O_NOFOLLOW)
        guard fd>=0 else {throw CocoaError(.fileReadNoPermission)}
        let source=FileHandle(fileDescriptor:fd,closeOnDealloc:true)
        var info=stat()
        guard fstat(fd,&info)==0, info.st_uid==getuid(),info.st_nlink==1,
              info.st_mode & S_IFMT == S_IFREG,info.st_mode & 0o077 == 0,
              let data=try source.readToEnd(),let text=String(data:data,encoding:.utf8)
        else {throw CocoaError(.fileReadNoPermission)}
        return (text,info.st_ino)
    }
    func archive(_ inode:ino_t)throws {
        var info=stat()
        guard lstat(pending.path,&info)==0,info.st_ino==inode else {throw CocoaError(.fileWriteUnknown)}
        let stamp=Int(Date().timeIntervalSince1970*1000)
        try fm.moveItem(at:pending,to:dir.appendingPathComponent("Import.completed-\(stamp).json"))
    }
}

/// The transparent AppKit toolbar draws its own titlebar controls above WebKit.
/// Retain the initiating native event only for a drag from a web titlebar surface.
private final class OrbitWindow: NSWindow {
    private var mouseDownInHeader: NSEvent?
    override func sendEvent(_ event: NSEvent) {
        if event.type == .leftMouseDown {
            let y=frame.height-event.locationInWindow.y
            mouseDownInHeader=(0...62).contains(y) ? event : nil
        } else if event.type == .leftMouseUp {
            mouseDownInHeader=nil
        }
        super.sendEvent(event)
    }
    func dragHeader() {
        guard !styleMask.contains(.fullScreen),
              let down=mouseDownInHeader, NSEvent.pressedMouseButtons & 1 == 1,
              ProcessInfo.processInfo.systemUptime-down.timestamp < 0.5 else {return}
        mouseDownInHeader=nil
        if down.clickCount==2 {performZoom(nil)}
        else {performDrag(with:down)}
    }
}

private final class OrbitQAWindow: NSPanel {
    override var canBecomeKey:Bool {false}
    override var canBecomeMain:Bool {false}
    override func constrainFrameRect(_ frameRect:NSRect,to screen:NSScreen?) -> NSRect {frameRect}
}

final class Workspace:NSObject,NSApplicationDelegate,NSWindowDelegate,WKNavigationDelegate,WKUIDelegate,WKDownloadDelegate,WKScriptMessageHandlerWithReply,UNUserNotificationCenterDelegate {
    let cfg:LocalConfig
    let site:StaticSite
    private var window:NSWindow!
    private var web:WKWebView!
    private var titlebarToolbar:NSToolbar!
    private var webTopConstraint:NSLayoutConstraint!
    private var loader:NSTextField!
    private var loaded=false
    private var flushing=false
    private var importing=false
    private var qaStopped=false
    private var externalHandoffs=0
    private var importState="none"
    private var readyAt=Date()
    private var transfers=[ObjectIdentifier:(URL,URL)]()
    private var keepDownloads=[ObjectIdentifier:WKDownload]()
    private lazy var dailyReminders=DailyReminderSync(simulate:cfg.qa)
    private let backupQueue=DispatchQueue(label:"vn.caduoi.orbit.daily-backup",qos:.utility)
    private var backupActive=false
    init(_ config:LocalConfig)throws {
        cfg=config
        guard let directory=Bundle.main.resourceURL?.appendingPathComponent("web",isDirectory:true) else {throw CocoaError(.fileNoSuchFile)}
        site=try StaticSite(root:directory,fixed:config.port)
        super.init()
    }
    func applicationDidFinishLaunching(_ notification:Notification) {
        setupMenu()
        if !cfg.qa {UNUserNotificationCenter.current().delegate=self}
        let viewport=NSSize(width:1380,height:910)
        var size=viewport
        if cfg.qa, let spec=try? String(contentsOf:cfg.dir.appendingPathComponent("qa-size.txt"),encoding:.utf8) {
            let dimensions=spec.trimmingCharacters(in:.whitespacesAndNewlines).split(separator:"x").compactMap {Int($0)}
            if dimensions.count==2, (780...2560).contains(dimensions[0]), (570...1600).contains(dimensions[1]) {
                size=NSSize(width:dimensions[0],height:dimensions[1])
            }
        }
        if !cfg.qa,let display=NSScreen.main?.visibleFrame {
            size.width=min(viewport.width,max(780,display.width-24));size.height=min(viewport.height,max(570,display.height-24))
        }
        let configuration=WKWebViewConfiguration()
        if cfg.visibleQA {
            configuration.websiteDataStore=WKWebsiteDataStore.nonPersistent()
            configuration.preferences.inactiveSchedulingPolicy = .none
        } else if let id=cfg.storeID {configuration.websiteDataStore=WKWebsiteDataStore(forIdentifier:id)}
        configuration.preferences.javaScriptCanOpenWindowsAutomatically=false
        configuration.defaultWebpagePreferences.allowsContentJavaScript=true
        configuration.userContentController.addScriptMessageHandler(self,contentWorld:.page,name:"orbitReminders")
        configuration.userContentController.addScriptMessageHandler(self,contentWorld:.page,name:"orbitDaily")
        let hostWorld=WKContentWorld.world(name:"vn.caduoi.orbit.controls")
        configuration.userContentController.addScriptMessageHandler(self,contentWorld:hostWorld,name:"orbitWindow")
        let chromeJS="""
        const newTab=(event)=>{
          const link=event.target.closest?.('a[target="_blank"][href]');
          if(!link || link.hasAttribute('download') || event.defaultPrevented) return;
          event.preventDefault();
          if (!event.isTrusted && !\(cfg.qa ? "true" : "false")) return;
          window.webkit.messageHandlers.orbitWindow.postMessage({external:link.href}).catch(()=>{});
        };
        addEventListener('click',newTab,true);
        addEventListener('auxclick',event=>{if (event.button===1) newTab(event)},true);
        addEventListener('mousedown', e => {
          if (!e.isTrusted || e.button!==0 || e.clientY>62 ||
              document.documentElement?.hasAttribute('data-orbit-fullscreen') ||
              e.target.closest('a, button, input, textarea, select, [contenteditable], [role="button"], [data-no-drag], [draggable="true"]')) return;
          if (e.clientX>94 && !e.target.closest('[data-orbit-drag]')) return;
          e.preventDefault();
          window.webkit.messageHandlers.orbitWindow.postMessage('drag').catch(()=>{});
        },true);
        """
        configuration.userContentController.addUserScript(WKUserScript(source:chromeJS,injectionTime:.atDocumentStart,forMainFrameOnly:true,in:hostWorld))
        let initJS="""
        window.orbitHost = true;
        window.orbitMac = true;
        window.orbitStartOnMap = \(cfg.qa ? "false" : "true");
        window.orbitHasPendingSeed = \(cfg.hasSeed ? "true" : "false");
        window.orbitDaily = async payload => {
          if (payload?.action === 'backups' && !\(cfg.qa ? "true" : "false") && navigator.userActivation?.isActive !== true)
            return {ok:false,reason:'user-gesture'};
          try {return await window.webkit.messageHandlers.orbitDaily.postMessage(payload);}
          catch {return {ok:false,reason:'bridge'};}
        };
        window.__orbitErrors = 0;
        window.addEventListener('error',e=>{ if (e.error) window.__orbitErrors++ });
        window.addEventListener('unhandledrejection',()=>{window.__orbitErrors++});
        (() => {
           const send = payload => window.webkit.messageHandlers.orbitReminders.postMessage(payload);
           class MacReminder {
             static permission = 'default';
             static async requestPermission() {
               return this.permission = await send({action:'request'}).catch(()=> 'denied');
             }
             constructor(title, opt={}) {
               if(MacReminder.permission==='granted')send({action:'notify',title:String(title),body:String(opt.body||''),tag:String(opt.tag||'')}).catch(()=>{});
             }
           }
           try {Object.defineProperty(window,'Notification',{configurable:true,value:MacReminder});}catch{}
           addEventListener('pageshow',()=>send({action:'status'}).then(v=>MacReminder.permission=v).catch(()=>{}));
        })();
        """
        configuration.userContentController.addUserScript(WKUserScript(source:initJS,injectionTime:.atDocumentStart,forMainFrameOnly:true))
        web=WKWebView(frame:NSRect(origin:.zero,size:size),configuration:configuration)
        web.navigationDelegate=self;web.uiDelegate=self
        web.underPageBackgroundColor=graphite
        web.translatesAutoresizingMaskIntoConstraints=false
        web.allowsBackForwardNavigationGestures=false
        web.allowsMagnification=false
        let windowStyle:NSWindow.StyleMask=[.titled,.closable,.miniaturizable,.resizable,.fullSizeContentView]
        if cfg.qa {
            let panel=OrbitQAWindow(contentRect:web.frame,styleMask:windowStyle.union(.nonactivatingPanel),backing:.buffered,defer:false)
            panel.hidesOnDeactivate=false;panel.level = .normal
            panel.alphaValue=0;panel.ignoresMouseEvents=true
            window=panel
        } else {
            window=OrbitWindow(contentRect:web.frame,styleMask:windowStyle,backing:.buffered,defer:false)
        }
        if cfg.visibleQA {
            // Keep only the transparent, non-key measurement panel attached
            // when the active Space changes. Never change the user's Space.
            window.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle, .stationary]
        } else {
            window.collectionBehavior.insert(.fullScreenPrimary)
        }
        window.appearance=NSAppearance(named:.darkAqua)
        titlebarToolbar=NSToolbar(identifier:"OrbitTitlebar")
        titlebarToolbar.allowsUserCustomization=false
        window.toolbar=titlebarToolbar;window.toolbarStyle = .unified
        window.delegate=self;window.title=AppIdentity.name;window.titleVisibility = .hidden
        window.titlebarAppearsTransparent=true;window.titlebarSeparatorStyle = .none
        window.backgroundColor=graphite;window.contentMinSize=NSSize(width:780,height:570)
        window.isReleasedWhenClosed=false;window.isMovableByWindowBackground=false
        let content=window.contentView!
        content.addSubview(web)
        webTopConstraint=web.topAnchor.constraint(equalTo:content.topAnchor)
        NSLayoutConstraint.activate([
            webTopConstraint,
            web.leadingAnchor.constraint(equalTo:content.leadingAnchor),
            web.trailingAnchor.constraint(equalTo:content.trailingAnchor),
            web.bottomAnchor.constraint(equalTo:content.bottomAnchor)
        ])
        loader=NSTextField(labelWithString:cfg.hasSeed ? "Đang chuyển dữ liệu…" : "Đang mở \(AppIdentity.name)…")
        loader.font = .systemFont(ofSize:15,weight:.medium);loader.textColor = .secondaryLabelColor
        loader.sizeToFit(); loader.translatesAutoresizingMaskIntoConstraints=false
        window.contentView!.addSubview(loader)
        NSLayoutConstraint.activate([loader.centerXAnchor.constraint(equalTo:window.contentView!.centerXAnchor),loader.centerYAnchor.constraint(equalTo:window.contentView!.centerYAnchor)])
        window.center()
        if !cfg.qa {window.setFrameAutosaveName("Orbit Local Main")}
        web.alphaValue=0
        if cfg.qa {
            window.setContentSize(size)
            if cfg.visibleQA { window.orderFrontRegardless() }
            else { window.orderBack(nil) }
        }
        else {window.makeKeyAndOrderFront(nil);NSApp.activate(ignoringOtherApps:true)}
        site.start { [weak self] port in
            guard let self else{return}
            guard let port else {return self.fail("Không mở được cổng cục bộ. Hãy đóng bản ứng dụng khác rồi thử lại.")}
            if self.cfg.qa && !self.cfg.visibleQA {try? String(port).write(to:self.cfg.dir.appendingPathComponent("qa-port.txt"),atomically:true,encoding:.utf8)}
            self.web.load(URLRequest(url:self.site.entry,cachePolicy:.reloadIgnoringLocalCacheData,timeoutInterval:15))
        }
        // An explicit duration file only affects an isolated QA process.
        // A normal launch keeps the existing watchdog and never reads this option.
        var startupLimit=cfg.qa ? 55 : 24
        if cfg.visibleQA, let raw=try? String(contentsOf:cfg.dir.appendingPathComponent("qa-duration.txt"),encoding:.utf8),
           let seconds=Int(raw.trimmingCharacters(in:.whitespacesAndNewlines)), (55...11100).contains(seconds) {
            startupLimit=seconds
        }
        DispatchQueue.main.asyncAfter(deadline:.now() + .seconds(startupLimit)){[weak self] in
            guard let self else{return}
            if self.cfg.qa && !self.qaStopped { self.fail("Kiểm tra WebKit quá thời gian.") }
            else if !self.loaded && !self.importing { self.fail("Chưa tải được ứng dụng trên máy.") }
        }
    }
    func applicationShouldHandleReopen(_ sender:NSApplication,hasVisibleWindows flag:Bool)->Bool{
        guard !cfg.qa else {return false}
        window?.makeKeyAndOrderFront(nil);return true
    }
    func windowShouldClose(_ sender:NSWindow)->Bool {NSApp.terminate(nil);return false}
    func windowWillEnterFullScreen(_ notification:Notification) {
        // The empty unified toolbar places the traffic lights in windowed mode.
        // Detach it before AppKit creates the fullscreen titlebar overlay.
        window.toolbar=nil
    }
    func windowDidEnterFullScreen(_ notification:Notification) {
        updateWebTopInset()
        syncWebFullscreen()
    }
    func windowDidExitFullScreen(_ notification:Notification) {restoreWindowedChrome()}
    func windowDidFailToEnterFullScreen(_ sender:NSWindow) {restoreWindowedChrome()}
    func windowDidResize(_ notification:Notification) {updateWebTopInset()}
    func windowDidChangeScreen(_ notification:Notification) {updateWebTopInset()}
    func windowDidChangeOcclusionState(_ notification:Notification) {syncVisibility()}
    func windowDidBecomeKey(_ notification:Notification) {syncVisibility()}
    func applicationDidBecomeActive(_ notification:Notification) {syncVisibility()}
    func windowDidMiniaturize(_ notification:Notification) {syncVisibility()}
    func windowDidDeminiaturize(_ notification:Notification) {syncVisibility()}
    private func syncVisibility(){
        guard !cfg.qa, loaded, site.isMain(web.url) else{return}
        let offscreen=window.isMiniaturized || !window.occlusionState.contains(.visible)
        web.evaluateJavaScript("window.orbitVisibility?.(\(offscreen ? "true" : "false"));void 0")
    }


    private func restoreWindowedChrome() {
        webTopConstraint.constant=0
        window.toolbar=titlebarToolbar
        syncWebFullscreen()
    }
    private func updateWebTopInset() {
        guard let constraint=webTopConstraint else {return}
        var inset:CGFloat=0
        if window.styleMask.contains(.fullScreen), let screen=window.screen, let content=window.contentView {
            // The content view can already begin below the notch in a fullscreen Space.
            let contentTop=window.convertToScreen(content.convert(content.bounds,to:nil)).maxY
            let safeTop=screen.frame.maxY-screen.safeAreaInsets.top
            inset=max(0,contentTop-safeTop)
        }
        if constraint.constant != -inset {constraint.constant = -inset}
    }
    private func syncWebFullscreen() {
        guard site.isMain(web.url) else {return}
        let fullscreen=window.styleMask.contains(.fullScreen)
        web.evaluateJavaScript("document.documentElement.toggleAttribute('data-orbit-fullscreen', \(fullscreen)); void 0")
    }
    func applicationShouldTerminate(_ sender:NSApplication)->NSApplication.TerminateReply {
        if cfg.qa || !loaded {return .terminateNow}
        guard !flushing else{return .terminateLater}
        flushing=true
        let body="""
        return typeof window.orbitFlush === 'function' && (await window.orbitFlush()) === true;
        """
        web.callAsyncJavaScript(body,arguments:[:],in:nil,in:.page) { [weak self] result in
            guard let self,self.flushing else{return}
            if case .success(let value)=result, value as? Bool==true {self.flushReply(true)}
            else {self.flushReply(false)}
        }
        DispatchQueue.main.asyncAfter(deadline:.now()+9){ [weak self] in
            guard let self,self.flushing else{return};self.flushReply(false)
        }
        return .terminateLater
    }
    private func flushReply(_ done:Bool){
        flushing=false
        if done { NSApp.reply(toApplicationShouldTerminate:true);return }
        let a=NSAlert();a.messageText="Chưa xác nhận được dữ liệu đã lưu"
        a.informativeText="Ở lại để kiểm tra và sao lưu trước khi thoát."
        a.addButton(withTitle:"Ở lại");a.addButton(withTitle:"Vẫn thoát")
        let result=a.runModal()
        NSApp.reply(toApplicationShouldTerminate:result == .alertSecondButtonReturn)
    }
    func applicationWillTerminate(_ notification:Notification){site.stop()}
    func webView(_ view:WKWebView,didFinish navigation:WKNavigation!){
        guard site.isMain(view.url) else{return}
        syncWebFullscreen()
        guard !loaded,!importing else{return}
        readyAt=Date()
        awaitReady()
    }
    private func awaitReady(){
        guard !loaded && !importing else{return}
        let condition="document.readyState==='complete' && typeof window.orbitReady?.then==='function' && typeof window.orbitFlush==='function'" + (cfg.hasSeed ? " && typeof window.orbitImportSeed==='function'" : "")
        web.evaluateJavaScript(condition){ [weak self] result,error in
            guard let self else{return}
            if error != nil {return self.fail("Không kiểm tra được giao diện ứng dụng.")}
            if result as? Bool==true {
                self.web.callAsyncJavaScript("await window.orbitReady; return true;",arguments:[:],in:nil,in:.page){ result in
                    guard case .success(let ok)=result, ok as? Bool==true else{return self.fail("Ứng dụng chưa mở được dữ liệu trên Mac.")}
                    self.consumeSeed()
                }
                return
            }
            if Date().timeIntervalSince(self.readyAt)>18 {return self.fail("Chưa sẵn sàng chuyển dữ liệu. Tệp gốc được giữ nguyên.")}
            DispatchQueue.main.asyncAfter(deadline:.now()+0.12){ self.awaitReady() }
        }
    }
    private func consumeSeed(){
        guard !cfg.visibleQA && cfg.hasSeed else{return finishLoading()}
        guard site.isMain(web.url) else{return fail("Không xác nhận được trang cục bộ.")}
        importing=true
        do {
            let (json,inode)=try cfg.readSeed()
            let expression = "const ok = await window.orbitImportSeed(JSON.parse(payload)); return ok === true;"
            web.callAsyncJavaScript(expression,arguments:["payload":json],in:nil,in:.page){ [weak self] result in
                guard let self else{return}
                guard case .success(let value)=result,value as? Bool==true else{
                    self.importState="unconfirmed"
                    return self.fail("Chưa xác nhận được việc chuyển dữ liệu. Tệp gốc được giữ nguyên.")
                }
                do {
                    try self.cfg.archive(inode);self.importState="imported"
                    self.web.evaluateJavaScript("window.orbitHasPendingSeed=false;window.dispatchEvent(new Event('orbit-seed-ready'));void 0"){ _,_ in self.finishLoading() }
                } catch {self.fail("Đã nhập dữ liệu nhưng chưa cất được bản gốc. Hãy giữ lại tệp chờ nhập.")}
            }
        } catch {fail("Không mở được dữ liệu cần chuyển. Hãy kiểm tra quyền đọc của tệp gốc.")}
    }
    private func finishLoading(){
        guard !loaded else{return}
        loaded=true;importing=false
        guard cfg.launchProjects else {return revealWorkspace()}
        // Consume the launch request once, after both startup and any pending import.
        // Wait for navigation before revealing the WebView to avoid flashing Home.
        let script="""
        await go('system');
        return document.querySelector('#bar nav [aria-current="page"]')?.dataset.id==='system';
        """
        web.callAsyncJavaScript(script,arguments:[:],in:nil,in:.page){ [weak self] result in
            guard let self else {return}
            if case .success(let selected)=result,selected as? Bool==true {self.revealWorkspace()}
            else if self.cfg.qa {self.fail("Không mở được trang Dự án.")}
            else {self.revealWorkspace()}
        }
    }
    private func revealWorkspace(){
        loader.isHidden=true;web.alphaValue=1
        if cfg.qa {
            if let data=try? Data(contentsOf:cfg.dir.appendingPathComponent("qa-menu.json")),
               let keys=try? JSONDecoder().decode([String].self,from:data),let bar=NSApp.mainMenu {
                let commands=bar.items.compactMap { $0.submenu }.flatMap { $0.items }.filter { $0.action == #selector(runCommand(_:)) }
                for key in keys.prefix(12) {
                    if let item=commands.first(where:{$0.keyEquivalent==key}), let menu=item.menu {
                        menu.performActionForItem(at:menu.index(of:item))
                    }
                }
            }
            DispatchQueue.main.asyncAfter(deadline:.now()+0.9){self.checkQA()}
        }
        else {window.makeFirstResponder(web);syncVisibility()}
    }
    func webView(_ webView:WKWebView,didFail navigation:WKNavigation!,withError error:Error){if !loaded {fail("Không mở được bản cục bộ.")}}
    func webView(_ webView:WKWebView,didFailProvisionalNavigation navigation:WKNavigation!,withError error:Error){if !loaded {fail("Không thể kết nối với ứng dụng trên Mac.")}}
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView){
        loaded=false;importing=false;fail("WebKit đã ngừng chạy. Hãy mở lại để đọc dữ liệu đã lưu.")
    }
    private func fail(_ message:String){
        if cfg.qa {recordQA(["ok":false,"reason":message]);return}
        let alert=NSAlert();alert.messageText=AppIdentity.name;alert.informativeText=message
        alert.addButton(withTitle:"Đóng");alert.runModal();loaded=false;NSApp.terminate(nil)
    }
    private func checkQA(){
        let scriptURL=cfg.dir.appendingPathComponent("qa.js")
        let defaultTest="""
        const dbs=typeof indexedDB.databases==='function'?await indexedDB.databases():[];
        const ready=window.orbitHost && !window.orbitHasPendingSeed && !!document.body.children.length && await window.orbitFlush()===true;
        return {ok:document.readyState==='complete' && ready && window.__orbitErrors===0 && isSecureContext,
          errors:window.__orbitErrors, dbs:dbs.length,
          secure:isSecureContext, viewport:[innerWidth,innerHeight], local:location.hostname==='127.0.0.1'};
        """
        let script=(try? String(contentsOf:scriptURL,encoding:.utf8)) ?? defaultTest
        let options:[String:Any]=cfg.visibleQA ? ["orbitMotionQA":true,"orbitLaunchProjects":cfg.launchProjects] : [:]
        web.callAsyncJavaScript(script,arguments:options,in:nil,in:.page) { [weak self] result in
            guard let self else{return}
            guard case .success(let value)=result,let report=value as? [String:Any] else{
                return self.recordQA(["ok":false,"reason":"QA callback failed"])
            }
            self.web.takeSnapshot(with:nil){ image,error in
                var data=report
                if let tiff=image?.tiffRepresentation,let png=NSBitmapImageRep(data:tiff)?.representation(using:.png,properties:[:]){
                    try? png.write(to:self.cfg.dir.appendingPathComponent("snapshot.png"),options:.atomic)
                    data["snapshot"]=true
                } else {data["snapshot"]=false}
                self.recordQA(data)
            }
        }
    }
    private func recordQA(_ report:[String:Any]){
        guard !qaStopped else{return}
        qaStopped=true
        var out=report;out["import"]=importState;out["port"]=Int(site.port)
        let controls:[NSWindow.ButtonType]=[.closeButton,.miniaturizeButton,.zoomButton]
        out["trafficLights"]=controls.compactMap { kind -> [Int]? in
            guard let button=window.standardWindowButton(kind),!button.isHidden else {return nil}
            let rect=button.convert(button.bounds,to:web)
            return [Int(rect.midX.rounded()),Int((web.isFlipped ? rect.midY : web.bounds.height-rect.midY).rounded())]
        }
        out["webViewport"]=[Int(web.bounds.width),Int(web.bounds.height)]
        out["externalHandoffs"]=externalHandoffs
        if cfg.visibleQA {
            out["windowVisible"]=window.alphaValue>0 && window.occlusionState.contains(.visible)
            out["windowKey"]=window.isKeyWindow
        }
        if let root=window.contentView?.superview {
            out["headerInteractive"]=[130.0,web.bounds.width/2,web.bounds.width-34].allSatisfy { x in
                let point=web.convert(NSPoint(x:x,y:web.isFlipped ? 31 : web.bounds.height-31),to:root)
                guard let hit=root.hitTest(point) else {return false}
                return hit===web || hit.isDescendant(of:web)
            }
        }
        if let data=try? JSONSerialization.data(withJSONObject:out,options:[.sortedKeys]){
            try? data.write(to:cfg.dir.appendingPathComponent("result.json"),options:.atomic)
            FileHandle.standardOutput.write(data);print("")
        }
        site.stop()
        fflush(stdout);exit(report["ok"] as? Bool==true ? 0:1)
    }
    private func setupMenu(){
        let bar=NSMenu()
        func group(_ title:String)->NSMenu {
            let trailer=NSMenuItem(title:title,action:nil,keyEquivalent:"");bar.addItem(trailer)
            let menu=NSMenu(title:title);trailer.submenu=menu;return menu
        }
        @discardableResult
        func item(_ m:NSMenu,_ title:String,_ action:Selector,_ key:String,_ target:AnyObject?=nil)->NSMenuItem{
            let row=NSMenuItem(title:title,action:action,keyEquivalent:key);row.target=target;m.addItem(row);return row
        }
        let app=group(AppIdentity.name)
        item(app,"Giới thiệu \(AppIdentity.name)",#selector(NSApplication.orderFrontStandardAboutPanel(_:)),"")
        app.addItem(.separator());item(app,"Cài đặt…",#selector(runCommand(_:)),",",self)
        app.addItem(.separator());item(app,"Ẩn \(AppIdentity.name)",#selector(NSApplication.hide(_:)),"h")
        item(app,"Ẩn ứng dụng khác",#selector(NSApplication.hideOtherApplications(_:)),"h").keyEquivalentModifierMask=[.command,.option]
        item(app,"Hiện tất cả",#selector(NSApplication.unhideAllApplications(_:)),"")
        app.addItem(.separator());item(app,"Thoát \(AppIdentity.name)",#selector(NSApplication.terminate(_:)),"q")
        let file=group("Tệp")
        item(file,"Tạo mới…",#selector(runCommand(_:)),"n",self)
        item(file,"Ghi chú mới",#selector(runCommand(_:)),"N",self).keyEquivalentModifierMask=[.command,.shift]
        item(file,"Việc hôm nay",#selector(runCommand(_:)),"t",self)
        let edit=group("Sửa")
        item(edit,"Hoàn tác",Selector(("undo:")),"z")
        item(edit,"Làm lại",Selector(("redo:")),"Z")
        edit.addItem(.separator())
        item(edit,"Cắt",#selector(NSText.cut(_:)),"x")
        item(edit,"Sao chép",#selector(NSText.copy(_:)),"c")
        item(edit,"Dán",#selector(NSText.paste(_:)),"v")
        item(edit,"Dán và khớp kiểu",#selector(NSTextView.pasteAsPlainText(_:)),"V").keyEquivalentModifierMask=[.command,.option,.shift]
        item(edit,"Chọn tất cả",#selector(NSText.selectAll(_:)),"a")
        edit.addItem(.separator())
        item(edit,"Tìm kiếm…",#selector(runCommand(_:)),"k",self)
        let display=group("Xem")
        for (index,name) in ["Tổng quan","Lịch","Dự án","Sổ tay","Tập trung"].enumerated() {
            item(display,name,#selector(runCommand(_:)),String(index+1),self)
        }
        display.addItem(.separator())
        item(display,"Phím tắt…",#selector(runCommand(_:)),"/",self)
        display.addItem(.separator())
        item(display,"Phóng to",#selector(zoomIn),"=",self)
        item(display,"Thu nhỏ",#selector(zoomOut),"-",self)
        item(display,"Kích thước thực",#selector(resetZoom),"0",self)
        display.addItem(.separator())
        item(display,"Toàn màn hình",#selector(NSWindow.toggleFullScreen(_:)),"f").keyEquivalentModifierMask=[.command,.control]
        let windows=group("Cửa sổ")
        item(windows,"Thu nhỏ cửa sổ",#selector(NSWindow.performMiniaturize(_:)),"m")
        item(windows,"Phóng cửa sổ",#selector(NSWindow.performZoom(_:)),"")
        item(windows,"Đóng cửa sổ",#selector(NSWindow.performClose(_:)),"w")
        NSApp.windowsMenu=windows;NSApp.mainMenu=bar
    }
    @objc private func runCommand(_ sender:NSMenuItem) {
        guard loaded, site.isMain(web.url), ["k","n","N",",","t","1","2","3","4","5","/"].contains(sender.keyEquivalent) else{return}
        let script="""
        const event=new KeyboardEvent('keydown',{key,code:key===','?'Comma':'Key'+key.toUpperCase(),
            shiftKey:key==='N',metaKey:true,bubbles:true,composed:true,cancelable:true});
        (document.activeElement || document).dispatchEvent(event);
        return event.defaultPrevented;
        """
        web.callAsyncJavaScript(script,arguments:["key":sender.keyEquivalent],in:nil,in:.page,completionHandler:nil)
    }
    @objc private func zoomIn(){ web.pageZoom=min(1.5,web.pageZoom+0.1) }
    @objc private func zoomOut(){ web.pageZoom=max(0.75,web.pageZoom-0.1) }
    @objc private func resetZoom(){ web.pageZoom=1 }
    private func allowed(_ frame:WKFrameInfo)->Bool{
        let o=frame.securityOrigin
        return frame.isMainFrame && o.protocol=="http" && o.host=="127.0.0.1" && o.port==Int(site.port) && site.isMain(web.url)
    }
    /// Only explicit new-tab HTTP(S) links reach the user's default browser.
    /// The WebKit renderer never navigates outside this launch's origin or opens popups.
    private func handOff(_ url:URL) -> Bool {
        guard ["https","http"].contains(url.scheme?.lowercased() ?? ""),
              let host=url.host,!host.isEmpty,url.user==nil,url.password==nil,
              !(host=="127.0.0.1" && url.port==Int(site.port)) else {return false}
        if cfg.qa {externalHandoffs+=1;return true}
        return NSWorkspace.shared.open(url)
    }
    func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void){
        guard let url=action.request.url else {decisionHandler(.cancel);return}
        if action.shouldPerformDownload && allowed(action.sourceFrame) && (url.absoluteString.hasPrefix("blob:"+site.origin+"/") || url.scheme=="data"){
            decisionHandler(.download);return
        }
        if action.targetFrame==nil {decisionHandler(.cancel);return}
        if site.isMain(url), action.targetFrame?.isMainFrame==true {decisionHandler(.allow);return}
        if action.targetFrame?.isMainFrame==false && (url.absoluteString.hasPrefix("blob:"+site.origin+"/") || url.absoluteString=="about:blank") {decisionHandler(.allow);return}
        decisionHandler(.cancel)
    }
    func webView(_ webView:WKWebView,createWebViewWith configuration:WKWebViewConfiguration,for action:WKNavigationAction,windowFeatures:WKWindowFeatures)->WKWebView?{
        return nil
    }
    func webView(_ webView:WKWebView,runOpenPanelWith parameters:WKOpenPanelParameters,initiatedByFrame frame:WKFrameInfo,completionHandler:@escaping([URL]?)->Void){
        guard !cfg.qa,allowed(frame),window.attachedSheet==nil else {completionHandler(nil);return}
        let panel=NSOpenPanel();panel.canChooseDirectories=false;panel.canChooseFiles=true;panel.allowsMultipleSelection=parameters.allowsMultipleSelection
        panel.beginSheetModal(for:window){ response in completionHandler(response == .OK ? panel.urls:nil) }
    }
    func webView(_ webView:WKWebView,runJavaScriptAlertPanelWithMessage message:String,initiatedByFrame frame:WKFrameInfo,completionHandler:@escaping()->Void){
        guard !cfg.qa,allowed(frame) else {completionHandler();return}
        let alert=NSAlert();alert.messageText=AppIdentity.name;alert.informativeText=message;alert.addButton(withTitle:"Đóng")
        alert.beginSheetModal(for:window){_ in completionHandler()}
    }
    func webView(_ webView:WKWebView,runJavaScriptConfirmPanelWithMessage message:String,initiatedByFrame frame:WKFrameInfo,completionHandler:@escaping(Bool)->Void){
        guard !cfg.qa,allowed(frame) else {completionHandler(false);return}
        let alert=NSAlert();alert.messageText="Xác nhận";alert.informativeText=message;alert.addButton(withTitle:"Đồng ý");alert.addButton(withTitle:"Hủy").keyEquivalent="\u{1b}"
        alert.beginSheetModal(for:window){result in completionHandler(result == .alertFirstButtonReturn)}
    }
    func webView(_ webView:WKWebView,runJavaScriptTextInputPanelWithPrompt prompt:String,defaultText:String?,initiatedByFrame frame:WKFrameInfo,completionHandler:@escaping(String?)->Void){
        guard !cfg.qa,allowed(frame) else {completionHandler(nil);return}
        let alert=NSAlert();alert.messageText=prompt;alert.addButton(withTitle:"Lưu");alert.addButton(withTitle:"Hủy").keyEquivalent="\u{1b}"
        let text=NSTextField(frame:NSRect(x:0,y:0,width:320,height:25));text.stringValue=defaultText ?? ""
        alert.accessoryView=text;alert.window.initialFirstResponder=text
        alert.beginSheetModal(for:window){result in completionHandler(result == .alertFirstButtonReturn ? text.stringValue:nil)}
    }
    func webView(_ webView:WKWebView,navigationAction:WKNavigationAction,didBecome download:WKDownload){track(download)}
    func webView(_ webView:WKWebView,navigationResponse:WKNavigationResponse,didBecome download:WKDownload){track(download)}
    private func track(_ download:WKDownload){keepDownloads[ObjectIdentifier(download)]=download;download.delegate=self}
    func download(_ download:WKDownload,decideDestinationUsing response:URLResponse,suggestedFilename:String,completionHandler:@escaping(URL?)->Void){
        let name=URL(fileURLWithPath:suggestedFilename).lastPathComponent
        let safe=(!name.isEmpty && name != "/" && !name.hasPrefix(".")) ? name:AppIdentity.name
        let key=ObjectIdentifier(download)
        if cfg.qa {
            let out=cfg.dir.appendingPathComponent("downloads",isDirectory:true)
            try? fm.createDirectory(at:out,withIntermediateDirectories:true)
            let dest=out.appendingPathComponent(safe)
            completionHandler(fm.fileExists(atPath:dest.path) ? nil:dest);return
        }
        let panel=NSSavePanel();panel.nameFieldStringValue=safe;panel.canCreateDirectories=true
        panel.directoryURL=fm.urls(for:.downloadsDirectory,in:.userDomainMask).first
        panel.beginSheetModal(for:window){ [weak self] result in
            guard let self else {completionHandler(nil);return}
            guard result == .OK,let destination=panel.url else {self.keepDownloads.removeValue(forKey:key);completionHandler(nil);return}
            let tmp=destination.deletingLastPathComponent().appendingPathComponent(".orbit-"+UUID().uuidString+".download")
            self.transfers[key]=(tmp,destination)
            completionHandler(tmp)
        }
    }
    func downloadDidFinish(_ download:WKDownload){
        let key=ObjectIdentifier(download);keepDownloads.removeValue(forKey:key)
        guard let (tmp,target)=transfers.removeValue(forKey:key) else{return}
        do {
            if fm.fileExists(atPath:target.path) {_ = try fm.replaceItemAt(target,withItemAt:tmp)}
            else {try fm.moveItem(at:tmp,to:target)}
            web.evaluateJavaScript("window.dispatchEvent(new Event('orbit-file-saved'));void 0")
        } catch {try? fm.removeItem(at:tmp);downloadFailed()}
    }
    func download(_ download:WKDownload,didFailWithError error:Error,resumeData:Data?){
        let key=ObjectIdentifier(download)
        keepDownloads.removeValue(forKey:key)
        if let (tmp,_)=transfers.removeValue(forKey:key){try? fm.removeItem(at:tmp)}
        if (error as NSError).code != NSURLErrorCancelled {downloadFailed()}
    }
    private func downloadFailed(){
        guard !cfg.qa else{return}
        let alert=NSAlert();alert.messageText="Không lưu được tệp";alert.informativeText="Hãy chọn thư mục khác rồi thử lại."
        alert.beginSheetModal(for:window)
    }
    private func handleDaily(_ message:WKScriptMessage,reply:@escaping(Any?,String?)->Void){
        func respond(_ result:[String:Any]) {reply(result,nil)}
        func fail(_ reason:String) {respond(["ok":false,"reason":reason])}
        guard message.webView === web,allowed(message.frameInfo),site.isMain(message.frameInfo.request.url),
              let payload=message.body as? [String:Any],let action=payload["action"] as? String else {fail("invalid-request");return}
        switch action {
        case "sync":
            guard payload.count==2,let rows=payload["items"] as? [Any],
                  let items=DailyReminder.select(rows,now:Date()) else {fail("invalid-reminders");return}
            dailyReminders.enqueue(items,reply:respond)
        case "backup":
            guard payload.count==2,let json=payload["json"] as? String else {fail("invalid-backup");return}
            guard !backupActive else {fail("backup-busy");return}
            backupActive=true
            let backup=DailyBackup(root:cfg.dir)
            backupQueue.async {
                let result:[String:Any]
                do {result=try backup.save(json)}
                catch let error as DailyBackup.Failure {result=["ok":false,"reason":error.rawValue]}
                catch {result=["ok":false,"reason":"backup-write"]}
                DispatchQueue.main.async {self.backupActive=false;respond(result)}
            }
        case "backups":
            guard payload.count==1 else {fail("invalid-request");return}
            let backup=DailyBackup(root:cfg.dir)
            backupQueue.async {
                let folder=try? backup.prepareFolder()
                DispatchQueue.main.async {
                    guard let folder else {fail("backup-folder");return}
                    if self.cfg.qa {respond(["ok":true,"simulated":true]);return}
                    if NSWorkspace.shared.open(folder) {respond(["ok":true])}
                    else {fail("backup-folder")}
                }
            }
        default:fail("unsupported-action")
        }
    }
    func userContentController(_ userContentController:WKUserContentController,didReceive message:WKScriptMessage,replyHandler:@escaping(Any?,String?)->Void){
        if message.name=="orbitWindow" {
            guard allowed(message.frameInfo) else {replyHandler(false,nil);return}
            if let body=message.body as? [String:String],let value=body["external"],let url=URL(string:value) {
                replyHandler(handOff(url),nil);return
            }
            guard !cfg.qa,message.body as? String=="drag" else {replyHandler(false,nil);return}
            replyHandler(true,nil);(window as? OrbitWindow)?.dragHeader();return
        }
        if message.name=="orbitDaily" {handleDaily(message,reply:replyHandler);return}
        guard message.name=="orbitReminders",!cfg.qa,allowed(message.frameInfo),let body=message.body as? [String:String],let action=body["action"] else {replyHandler("denied",nil);return}
        let center=UNUserNotificationCenter.current()
        let respond:(String)->Void={value in DispatchQueue.main.async {replyHandler(value,nil)}}
        switch action {
        case "status":
            center.getNotificationSettings { s in
                switch s.authorizationStatus {case .authorized,.provisional: respond("granted")
                case .notDetermined:respond("default")
                default:respond("denied")}
            }
        case "request":
            center.requestAuthorization(options:[.alert,.sound]){yes,_ in respond(yes ? "granted":"denied")}
        case "notify":
            let content=UNMutableNotificationContent()
            content.title=String((body["title"] ?? AppIdentity.name).prefix(160));content.body=String((body["body"] ?? "").prefix(400));content.sound = .default
            let id=String((body["tag"] ?? "").prefix(100))
            let identifier=id.isEmpty || id.hasPrefix(DailyReminder.prefix) ? UUID().uuidString:id
            center.add(UNNotificationRequest(identifier:identifier,content:content,trigger:nil)){error in respond(error==nil ? "sent":"denied")}
        default:replyHandler(nil,"Unsupported")
        }
    }
    func userNotificationCenter(_ center:UNUserNotificationCenter,willPresent notification:UNNotification,withCompletionHandler completionHandler:@escaping(UNNotificationPresentationOptions)->Void){
        completionHandler([.banner,.sound])
    }
}
