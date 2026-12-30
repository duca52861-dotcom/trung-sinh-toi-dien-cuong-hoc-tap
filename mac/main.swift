import AppKit
import Foundation
import Darwin
umask(0o077)
do {
    let config=try LocalConfig()
    let app=NSApplication.shared
    app.setActivationPolicy(config.qa ? .accessory:.regular)
    let controller=try Workspace(config)
    app.delegate=controller
    withExtendedLifetime(controller){app.run()}
} catch {
    if CommandLine.arguments.contains(where:{["--qa","--qa-visible","--qa-foreground"].contains($0)}) {
        fputs("Orbit isolated start failed.\n",stderr)
        exit(1)
    }
    if (error as NSError).code==CocoaError.fileLocking.rawValue,
       let id=Bundle.main.bundleIdentifier,
       let previous=NSRunningApplication.runningApplications(withBundleIdentifier:id).first(where:{$0.processIdentifier != getpid()}){
        previous.activate();exit(0)
    }
    let alert=NSAlert();alert.messageText="Không thể mở \(AppIdentity.name)"
    alert.informativeText="Hãy kiểm tra tệp ứng dụng và quyền ghi thư mục dữ liệu trên Mac."
    alert.runModal();exit(1)
}
