import Foundation
import Network

/// Only immutable, bundled assets are accessible over loopback.
/// There is no file API, write endpoint, local data, or directory listing.
final class StaticSite {
    private let queue = DispatchQueue(label:"vn.caduoi.orbit.loopback", qos:.userInitiated)
    private let listener: NWListener
    private let files: [String:URL]
    private let launchPath = "/" + UUID().uuidString.lowercased() + "/"
    private var pending = [ObjectIdentifier:NWConnection]()
    private var startReply: ((UInt16?) -> Void)?
    private(set) var port: UInt16 = 0
    private static let mime = ["html":"text/html; charset=utf-8","js":"application/javascript; charset=utf-8",
       "mjs":"application/javascript; charset=utf-8","css":"text/css; charset=utf-8","json":"application/json; charset=utf-8",
       "webmanifest":"application/manifest+json","svg":"image/svg+xml","ico":"image/x-icon","png":"image/png","webp":"image/webp","glb":"model/gltf-binary","ktx":"image/ktx",
       "jpg":"image/jpeg","jpeg":"image/jpeg","avif":"image/avif","woff2":"font/woff2","woff":"font/woff","ttf":"font/ttf",
       "otf":"font/otf","mp3":"audio/mpeg","wav":"audio/wav","m4a":"audio/mp4","mp4":"video/mp4","webm":"video/webm","gif":"image/gif","wasm":"application/wasm"]
    init(root: URL, fixed: UInt16) throws {
        let clean=root.resolvingSymlinksInPath()
        guard let seq=FileManager.default.enumerator(at:clean,includingPropertiesForKeys:[.isRegularFileKey,.isSymbolicLinkKey],options:[.skipsHiddenFiles])
            else {throw CocoaError(.fileNoSuchFile)}
        var index=[String:URL]()
        for case let url as URL in seq {
            let values=try url.resourceValues(forKeys:[.isRegularFileKey,.isSymbolicLinkKey])
            if values.isSymbolicLink==true { throw CocoaError(.fileReadNoPermission) }
            guard values.isRegularFile==true, Self.mime[url.pathExtension.lowercased()] != nil else {continue}
            // Foundation can enumerate /var as /private/var. Compare both paths
            // in the same form, after rejecting symbolic links in the bundle.
            let path=url.resolvingSymlinksInPath().path
            guard path.hasPrefix(clean.path+"/") else {continue}
            let relative=String(path.dropFirst(clean.path.count+1))
            if relative.contains("/") && !["assets/","fonts/","icons/","css/","js/","vendor/"].contains(where:{relative.hasPrefix($0)}) {continue}
            index[relative]=url
        }
        guard index["index.html"] != nil else {throw CocoaError(.fileNoSuchFile)}
        self.files=index
        let config=NWParameters.tcp
        config.requiredLocalEndpoint = .hostPort(host:.ipv4(.loopback),port:NWEndpoint.Port(rawValue:fixed) ?? .any)
        config.allowLocalEndpointReuse = true
        listener=try NWListener(using:config)
        listener.newConnectionLimit = Int.max
    }
    var origin:String {"http://127.0.0.1:\(port)"}
    var entry:URL {URL(string:origin + launchPath)!}
    func isMain(_ url:URL?) -> Bool {
        guard let url else {return false}
        return url.scheme=="http" && url.host=="127.0.0.1" && url.port==Int(port) && url.user==nil && url.password==nil &&
          [launchPath,launchPath+"index.html"].contains(url.path(percentEncoded:false))
    }
    func start(_ callback:@escaping(UInt16?)->Void) {
        startReply=callback
        listener.stateUpdateHandler = { [weak self] state in
            guard let self else{return}
            switch state {
            case .ready: self.ready(self.listener.port?.rawValue)
            case .failed: self.ready(nil)
            default: break
            }
        }
        listener.newConnectionHandler = { [weak self] connection in
            guard let self, self.pending.count<80 else {connection.cancel();return}
            let key=ObjectIdentifier(connection)
            self.pending[key]=connection
            connection.stateUpdateHandler={ [weak self] state in
                switch state {case .failed, .cancelled:self?.pending.removeValue(forKey:key);default:break}
            }
            connection.start(queue:self.queue)
            self.queue.asyncAfter(deadline:.now()+10) { [weak connection] in connection?.cancel() }
            self.read(connection,Data())
        }
        listener.start(queue:queue)
    }
    private func ready(_ number:UInt16?) {
        guard let cb=startReply else {return}
        startReply=nil
        if let number {port=number}
        DispatchQueue.main.async { cb(number) }
    }
    private func read(_ c:NWConnection,_ data:Data) {
        c.receive(minimumIncompleteLength:1,maximumLength:16384) { [weak self] part,_,done,err in
            guard let self, err==nil, let part=part, data.count + part.count < 32768 else {c.cancel();return}
            var message=data;message.append(part)
            guard let end=message.range(of:Data([13,10,13,10])) else {
                if done {c.cancel()} else {self.read(c,message)}
                return
            }
            let lines=String(decoding:message[..<end.lowerBound],as:UTF8.self).components(separatedBy:"\r\n")
            let request=lines[0].split(separator:" ")
            let host=lines.dropFirst().filter{$0.lowercased().hasPrefix("host:")}.map{String($0.dropFirst(5)).trimmingCharacters(in:.whitespaces)}
            guard request.count==3, request[0]=="GET" || request[0]=="HEAD",
                  host==["127.0.0.1:\(self.port)"],let path=request[1].split(separator:"?",maxSplits:1).first,
                  path.hasPrefix(self.launchPath),let item=String(path.dropFirst(self.launchPath.count)).removingPercentEncoding,
                  let file=self.files[item.isEmpty ? "index.html":item],
                  let mime=Self.mime[file.pathExtension.lowercased()],
                  let contents=try? Data(contentsOf:file,options:.mappedIfSafe)
            else {self.send(c,"404 Not Found","text/plain",Data(),false);return}
            self.send(c,"200 OK",mime,contents,request[0]=="HEAD")
        }
    }
    private func send(_ c:NWConnection,_ status:String,_ type:String,_ contents:Data,_ head:Bool) {
        let policy="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data:; media-src 'self' blob: data:; connect-src 'self' blob: data:; worker-src 'self' blob:; frame-src blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
        let fields=["HTTP/1.1 "+status,"Content-Type: "+type,"Content-Length: \(contents.count)","Connection: close","X-Content-Type-Options: nosniff","Cache-Control: no-store","Cross-Origin-Resource-Policy: same-origin","Referrer-Policy: no-referrer","Content-Security-Policy: "+policy,"",""]
        // Keep large maps file-backed. Concatenating into an owned Data copy
        // here keeps a second 4K payload alive for the life of the connection.
        let header = Data(fields.joined(separator:"\r\n").utf8)
        c.send(content:header, isComplete:head || contents.isEmpty, completion:.contentProcessed { error in
            guard error == nil, !head, !contents.isEmpty else { c.cancel(); return }
            c.send(content:contents,completion:.contentProcessed { _ in c.cancel() })
        })
    }
    func stop(){
        listener.cancel()
        queue.async { [weak self] in self?.pending.values.forEach{$0.cancel()} }
    }
}
