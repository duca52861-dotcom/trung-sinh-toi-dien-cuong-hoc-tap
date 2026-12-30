// Transparent captions for the two 2-by-2 movie panels. This is not shipped
// in the app. It uses the Mac system typeface and the same names as Solar.
import AppKit
import CoreGraphics
import ImageIO

let names = ["Sao Thủy","Sao Kim","Trái Đất","Sao Hỏa","Sao Mộc","Sao Thổ","Sao Thiên Vương","Sao Hải Vương"]
let districts = ["Căn cứ Hừng Đông","Vân Đô","Cảng Lam Hải","Thung lũng Ares","Thành lũy Bão Đỏ","Kinh thành Vành Đai","Thành phố Lăng Kính","Cảng Vực Xanh"]
let colors = [[186,183,176],[233,186,125],[109,175,254],[232,127,81],[240,188,144],[230,208,167],[132,217,223],[80,141,255]]
let colorSpace = CGColorSpace(name:CGColorSpace.sRGB)!
let base=URL(fileURLWithPath:CommandLine.arguments[1])
for sheet in 0...1 {
    let c=CGContext(data:nil,width:1920,height:1080,bitsPerComponent:8,bytesPerRow:0,space:colorSpace,bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current=NSGraphicsContext(cgContext:c,flipped:false)
    for q in 0..<4 {
        let k=sheet*4+q
        let x=CGFloat((q%2)*960),y=CGFloat((1-q/2)*540)
        c.saveGState()
        c.translateBy(x:x,y:y)
        c.clip(to:CGRect(x:0,y:0,width:960,height:540))
        let dim=CGGradient(colorsSpace:colorSpace,colors:[CGColor(srgbRed:0.009,green:0.023,blue:0.062,alpha:0.78),CGColor(srgbRed:0.009,green:0.023,blue:0.062,alpha:0)] as CFArray,locations:[0,1])!
        c.drawLinearGradient(dim,start:CGPoint(x:0,y:0),end:CGPoint(x:330,y:200),options:[])
        let accent=NSColor(srgbRed:CGFloat(colors[k][0])/255,green:CGFloat(colors[k][1])/255,blue:CGFloat(colors[k][2])/255,alpha:1)
        c.setLineWidth(2)
        c.setStrokeColor(accent.cgColor)
        c.saveGState();c.translateBy(x:55,y:53);c.rotate(by:.pi*0.19)
        c.strokeEllipse(in:CGRect(x:-11,y:-11,width:22,height:22));c.strokeEllipse(in:CGRect(x:-18,y:-5,width:36,height:10))
        c.setFillColor(accent.cgColor);c.fillEllipse(in:CGRect(x:13,y:-4,width:6,height:6));c.restoreGState()
        let f=NSFont.systemFont(ofSize:28,weight:.semibold)
        let caption=NSAttributedString(string:names[k],attributes:[.font:f,.foregroundColor:NSColor.white,.kern:-0.72])
        c.setShadow(offset:CGSize(width:0,height:-1),blur:7,color:CGColor(gray:0,alpha:0.81))
        caption.draw(at:CGPoint(x:85,y:48))
        let area=NSAttributedString(string:districts[k],attributes:[.font:NSFont.systemFont(ofSize:20,weight:.medium),.foregroundColor:accent,.kern:-0.32])
        area.draw(at:CGPoint(x:86,y:24))
        c.restoreGState()
    }
    c.setFillColor(CGColor(srgbRed:0.012,green:0.024,blue:0.05,alpha:1))
    c.fill(CGRect(x:0,y:538.5,width:1920,height:3))
    c.fill(CGRect(x:958.5,y:0,width:3,height:1080))
    NSGraphicsContext.restoreGraphicsState()
    let dst=CGImageDestinationCreateWithURL(base.appendingPathComponent("labels-\(sheet).png") as CFURL,"public.png" as CFString,1,nil)!
    CGImageDestinationAddImage(dst,c.makeImage()!,nil)
    guard CGImageDestinationFinalize(dst) else {fatalError("Unable to write labels")}
}
