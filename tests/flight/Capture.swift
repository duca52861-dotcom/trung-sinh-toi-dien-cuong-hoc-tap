import AppKit
import AVFoundation
import WebKit
// Compiled into an isolated recorder build only. Captures pixels from this
// process's synthetic WKWebView, never the display or any other window.
final class OrbitFilm {
    private weak var web: WKWebView?
    private let writer: AVAssetWriter
    private let channel: AVAssetWriterInput
    private let pixels: AVAssetWriterInputPixelBufferAdaptor
    private let config = WKSnapshotConfiguration()
    private let color = CGColorSpace(name:CGColorSpace.sRGB)!
    private let width: Int
    private let height: Int
    private let fps: Double
    private var pending=false, ending=false
    private var timer:Timer?
    private var start=0.0
    private var count=0
    private var misses=0
    private var maximum=0.0
    private var latest=0.0
    private var lastPTS:CMTime = .invalid
    private let folder:URL
    private var dropped=0
    init?(_ view:WKWebView, _ dir:URL) {
        let file=dir.appendingPathComponent("take.mp4")
        let descriptor=dir.appendingPathComponent("record-qa.txt")
        guard let text=try? String(contentsOf:descriptor,encoding:.utf8),!FileManager.default.fileExists(atPath:file.path) else {return nil}
        let values=text.split(whereSeparator:{$0.isWhitespace}).compactMap{Int($0)}
        guard values.count==3, (640...2560).contains(values[0]), (360...1536).contains(values[1]), (20...60).contains(values[2]) else{return nil}
        width=values[0];height=values[1];fps=Double(values[2])
        web=view;folder=dir
        guard let encoder=try? AVAssetWriter(url:file,fileType:.mp4) else {return nil}
        writer=encoder
        let opts:[String:Any]=[AVVideoCodecKey:AVVideoCodecType.h264,AVVideoWidthKey:width,AVVideoHeightKey:height,
         AVVideoCompressionPropertiesKey:[AVVideoAverageBitRateKey:24_000_000,AVVideoExpectedSourceFrameRateKey:Int(fps),AVVideoMaxKeyFrameIntervalKey:60,AVVideoAllowFrameReorderingKey:false,AVVideoProfileLevelKey:AVVideoProfileLevelH264HighAutoLevel]]
        channel=AVAssetWriterInput(mediaType:.video,outputSettings:opts)
        channel.expectsMediaDataInRealTime=true
        pixels=AVAssetWriterInputPixelBufferAdaptor(assetWriterInput:channel,sourcePixelBufferAttributes:[
            kCVPixelBufferPixelFormatTypeKey as String:kCVPixelFormatType_32BGRA,
            kCVPixelBufferWidthKey as String:width,kCVPixelBufferHeightKey as String:height,
            kCVPixelBufferCGImageCompatibilityKey as String:true,kCVPixelBufferCGBitmapContextCompatibilityKey as String:true,
            kCVPixelBufferIOSurfacePropertiesKey as String:[:] as [String:Any]])
        guard writer.canAdd(channel) else{return nil}
        writer.add(channel);writer.shouldOptimizeForNetworkUse=true
        guard writer.startWriting() else{return nil}
        writer.startSession(atSourceTime:.zero)
        config.rect=view.bounds;config.afterScreenUpdates=false
        config.snapshotWidth=NSNumber(value:Double(width)/(view.window?.backingScaleFactor ?? 2))
        start=ProcessInfo.processInfo.systemUptime
        let t=Timer(timeInterval:1.0/fps,repeats:true){[weak self] _ in self?.next()}
        timer=t;RunLoop.main.add(t,forMode:.common);next()
    }
    private func next(){
        guard !ending, let web else{return}
        guard !pending,channel.isReadyForMoreMediaData else{misses+=1;return}
        pending=true
        let moment=ProcessInfo.processInfo.systemUptime-start
        let pts=CMTime(seconds:moment,preferredTimescale:60000)
        web.takeSnapshot(with:config){[weak self] image,error in
            guard let self else{return}
            defer {self.pending=false}
            guard !self.ending else{return}
            autoreleasepool{
                guard let frame=image?.cgImage(forProposedRect:nil,context:nil,hints:nil), let pool=self.pixels.pixelBufferPool else{self.dropped+=1;return}
                var pixel:CVPixelBuffer?
                guard CVPixelBufferPoolCreatePixelBuffer(nil,pool,&pixel)==kCVReturnSuccess,let pixel else{self.dropped+=1;return}
                CVPixelBufferLockBaseAddress(pixel,[])
                let mode=CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue
                if let c=CGContext(data:CVPixelBufferGetBaseAddress(pixel),width:self.width,height:self.height,bitsPerComponent:8,bytesPerRow:CVPixelBufferGetBytesPerRow(pixel),space:self.color,bitmapInfo:mode){
                    c.interpolationQuality = .high
                    c.draw(frame,in:CGRect(x:0,y:0,width:self.width,height:self.height))
                }
                CVPixelBufferUnlockBaseAddress(pixel,[])
                if self.pixels.append(pixel,withPresentationTime:pts){
                    self.maximum=max(self.maximum,moment-self.latest);self.latest=moment
                    self.count+=1;self.lastPTS=pts
                }else{self.dropped+=1}
            }
        }
    }
    func end(_ done:@escaping ()->Void){
        guard !ending else{return}
        ending=true;timer?.invalidate();timer=nil
        let report:[String:Any]=["frames":count,"seconds":latest,"recordHz":fps,"maxGap":maximum,"busyTicks":misses,"drop":dropped]
        if let data=try? JSONSerialization.data(withJSONObject:report){try? data.write(to:folder.appendingPathComponent("film.json"))}
        channel.markAsFinished()
        writer.finishWriting{ DispatchQueue.main.async(execute:done) }
    }
}
