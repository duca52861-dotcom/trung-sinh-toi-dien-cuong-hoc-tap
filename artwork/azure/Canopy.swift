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
func path(_ str: String) throws -> CGPath {
    let s = str.split { $0.isWhitespace || $0 == "," }.map(String.init)
    var k=0
    func n() throws -> CGFloat {
        guard k<s.count, let x=Double(s[k]), x.isFinite else { throw Failure("Path number missing at token \(k)") }
        k+=1; return CGFloat(x)
    }
    func pt() throws -> CGPoint { try CGPoint(x:n(), y:n()) }
    let p=CGMutablePath()
    while k<s.count {
        let op=s[k]; k+=1
        switch op {
        case "M": p.move(to:try pt())
        case "L": p.addLine(to:try pt())
        case "Q": let a=try pt(); p.addQuadCurve(to:try pt(),control:a)
        case "C": let a=try pt(), b=try pt(); p.addCurve(to:try pt(),control1:a,control2:b)
        case "Z": p.closeSubpath()
        default: throw Failure("Unknown path command \(op). Separate M L C Q Z and numbers with spaces.")
        }
    }
    return p
}
let args=CommandLine.arguments, file=URL(fileURLWithPath:args[1])
let source=try decode(args[2]), w=source.width,h=source.height
let recipe=try JSONSerialization.jsonObject(with: Data(contentsOf:file)) as! Dict
let shape=(recipe["masks"] as! [Dict])[0]["path"] as! String
let p=try path(shape)
let scale=Int(args[5])!
let matte=CGContext(data:nil,width:w*scale,height:h*scale,bitsPerComponent:8,bytesPerRow:w*scale*4,space:CGColorSpace(name:CGColorSpace.sRGB)!,bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
let rect=CGRect(x:0,y:0,width:w,height:h)
matte.interpolationQuality = .high
matte.scaleBy(x:CGFloat(scale),y:CGFloat(scale))
matte.translateBy(x:0,y:CGFloat(h));matte.scaleBy(x:1,y:-1)
matte.addPath(p)
matte.clip(using:.evenOdd)
matte.scaleBy(x:1,y:-1);matte.translateBy(x:0,y:-CGFloat(h))
matte.draw(source,in:rect)

let pilot=try decode(args[4])
// Optical insert only. The hull, struts, engine ports and outside contour
// remain sourced from the unmodified photograph. Coordinates are in the plate.
let visor=try path("M 839 363 C 850 345 895 306 927 279 Q 954 256 985 250 Q 1032 232 1077 233 C 1114 234 1145 258 1164 290 C 1111 331 1040 362 980 388 Q 966 394 948 392 Q 880 379 839 363 Z")
matte.saveGState()
matte.translateBy(x:0,y:CGFloat(h));matte.scaleBy(x:1,y:-1)
matte.addPath(visor);matte.clip()
matte.scaleBy(x:1,y:-1);matte.translateBy(x:0,y:-CGFloat(h))
matte.draw(pilot,in:CGRect(x:715.65,y:CGFloat(h)-498.7,width:608.6,height:406.8))
matte.restoreGState()
let dest=CGImageDestinationCreateWithURL(URL(fileURLWithPath:args[3]) as CFURL,"public.png" as CFString,1,nil)!
CGImageDestinationAddImage(dest,matte.makeImage()!,nil)
guard CGImageDestinationFinalize(dest) else { fatalError("matte") }
print("MATTE",w,h,p.boundingBoxOfPath)
