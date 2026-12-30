import Foundation
import CoreGraphics
import ImageIO
import Metal
import Accelerate

struct Failure: Error, CustomStringConvertible {
    let description: String
    init(_ reason: String) { description = reason }
}
typealias Dict = [String: Any]
typealias V = SIMD4<Float>
func decode(_ path: String) throws -> CGImage {
    let url = URL(fileURLWithPath:path)
    guard let src = CGImageSourceCreateWithURL(url as CFURL, nil),
          let im = CGImageSourceCreateImageAtIndex(src, 0, nil) else { throw Failure("Unreadable image \(path)") }
    if let props = CGImageSourceCopyPropertiesAtIndex(src, 0, nil) as? Dict,
       let orientation = props[kCGImagePropertyOrientation as String] as? Int, orientation != 1 {
        let opt: [String:Any] = [kCGImageSourceCreateThumbnailFromImageAlways as String:true,
                                kCGImageSourceCreateThumbnailWithTransform as String:true,
                                kCGImageSourceThumbnailMaxPixelSize as String:max(im.width,im.height)]
        guard let corrected = CGImageSourceCreateThumbnailAtIndex(src, 0, opt as CFDictionary) else { throw Failure("Orientation") }
        return corrected
    }
    return im
}
// Metal host for the Orbit film. GPU shaders and cue values are shared with Orbit.
// Uses the 3-frame fenced readback technique of tao-anh-dong.
func run() throws {
 let a=CommandLine.arguments
 guard a.count==8,let d=MTLCreateSystemDefaultDevice(),let queue=d.makeCommandQueue() else {throw Failure("GPU or arguments")}
 let web=URL(fileURLWithPath:a[1]),shader=try String(contentsOfFile:a[2],encoding:.utf8)
 let lib=try d.makeLibrary(source:shader,options:nil)
 let pipe=try d.makeComputePipelineState(function:lib.makeFunction(name:"animate")!)
 let cues=try JSONDecoder().decode([[Float]].self,from:Data(contentsOf:URL(fileURLWithPath:a[3])))
 let w=Int(a[4])!,h=Int(a[5])!, n=cues.count
 let ids=a[6]=="all" ? Array(0..<(n-1)):a[6].split(separator:",").map{Int($0)!}
 func allocate(_ x:Int,_ y:Int) throws -> MTLTexture{
  let b=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:x,height:y,mipmapped:false)
  b.storageMode = .shared; b.usage=[.shaderRead,.shaderWrite]
  guard let t=d.makeTexture(descriptor:b) else{throw Failure("texture")};return t
 }
 func load(_ name:String,cloud:Bool=false) throws -> MTLTexture {
  let im=try decode(web.appendingPathComponent("assets/"+name).path), ww=im.width,hh=im.height
  let t=try allocate(ww,hh)
  let c=CGContext(data:nil,width:ww,height:hh,bitsPerComponent:8,bytesPerRow:ww*4,space:CGColorSpace(name:CGColorSpace.sRGB)!,bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
  let r=CGRect(x:0,y:0,width:ww,height:hh);c.draw(im,in:r)
  if cloud {let clouds=try decode(web.appendingPathComponent("assets/solarmaps/2k_earth_clouds.jpg").path);c.setBlendMode(.screen);c.setAlpha(0.79);c.draw(clouds,in:r)}
  t.replace(region:MTLRegionMake2D(0,0,ww,hh),mipmapLevel:0,withBytes:c.data!,bytesPerRow:ww*4)
  return t
 }
 let names=["mercury","venus_atmosphere","earth_daymap","mars","jupiter","saturn","uranus","neptune"]
 guard let i=names.firstIndex(of:a[7]) else{throw Failure("Unknown destination")}
 guard let opening=ids.first,opening>=0,opening<cues.count,cues[opening].count==24 else{throw Failure("Shot timeline")}
 let opponent=cues[opening][20] > 0.5 ? "manta" : "titan"
 let maps=try [load("battle/interceptor.webp"),load("battle/ark.webp"),load("veil.webp"),load("flight/filaments.webp"),
               load("solarmaps/2k_"+a[7]+".jpg",cloud:i==2),load("flight/night.webp"),
               load("battle/rear.webp"),load("battle/altitude.webp"),load("battle/city-\(i).webp"),
               load("battle/"+opponent+".webp"),load("battle/eruption.webp")]
 let active=min(ids.count,3)
 let frames=try (0..<active).map{ _ in try allocate(w,h)}
 var cmds=[MTLCommandBuffer?](repeating:nil,count:active),raw=Data(count:w*h*4)
 let out=FileHandle.standardOutput
 for step in 0..<(ids.count+active){
  try autoreleasepool {
   let slot=step%active,dst=frames[slot]
   if let done=cmds[slot] {
    done.waitUntilCompleted();if let e=done.error{throw e}
    raw.withUnsafeMutableBytes{dst.getBytes($0.baseAddress!,bytesPerRow:w*4,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)}
    try out.write(contentsOf:raw);cmds[slot]=nil
   }
   if step>=ids.count{return}
   var data=cues[ids[step]];data[0]=Float(w);data[1]=Float(h)
   let cmd=queue.makeCommandBuffer()!,enc=cmd.makeComputeCommandEncoder()!
   enc.setComputePipelineState(pipe)
   data.withUnsafeBytes{enc.setBytes($0.baseAddress!,length:$0.count,index:0)}
   for (i,tex) in maps.enumerated(){enc.setTexture(tex,index:i)}
   enc.setTexture(dst,index:maps.count)
   enc.dispatchThreads(MTLSize(width:w,height:h,depth:1),threadsPerThreadgroup:MTLSize(width:16,height:16,depth:1))
   enc.endEncoding();cmds[slot]=cmd;cmd.commit()
  }
 }
}
do {try run()}catch{fputs("Render failed \(error)\n",stderr);exit(1)}
