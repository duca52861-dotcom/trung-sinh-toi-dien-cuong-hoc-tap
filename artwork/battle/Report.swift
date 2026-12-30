import Foundation
import AppKit
import ImageIO

// Typographic end plate, composited over the moving last pass of each film.
let names=["Sao Thủy","Sao Kim","Trái Đất","Sao Hỏa","Sao Mộc","Sao Thổ","Sao Thiên Vương","Sao Hải Vương"]
let districts=["Căn cứ Hừng Đông","Vân Đô","Cảng Lam Hải","Thung lũng Ares","Thành lũy Bão Đỏ","Kinh thành Vành Đai","Thành phố Lăng Kính","Cảng Vực Xanh"]
let folder=URL(fileURLWithPath:CommandLine.arguments[1])
let colors=CGColorSpace(name: CGColorSpace.sRGB)!
let bright=NSColor(srgbRed:0.97,green:0.985,blue:1,alpha:1)
let sky=NSColor(srgbRed:0.78,green:0.866,blue:0.934,alpha:1)
let mint=NSColor(srgbRed:0.49,green:0.954,blue:0.879,alpha:1)
func fill(_ c:CGContext,_ x:CGFloat,_ y:CGFloat,_ width:CGFloat,_ height:CGFloat,_ color:NSColor){
 c.setFillColor(color.cgColor)
 c.fill(CGRect(x:x,y:y,width:width,height:height))
}
func text(_ string:String,_ x:CGFloat,_ baseline:CGFloat,_ size:CGFloat,_ weight:NSFont.Weight,_ color:NSColor,_ kern:CGFloat=0){
 let font=NSFont.systemFont(ofSize:size,weight:weight)
 let label=NSAttributedString(string:string,attributes:[.font:font,.foregroundColor:color,.kern:kern])
 label.draw(at:CGPoint(x:x,y:baseline+font.descender))
}
func idMark(_ c:CGContext,_ x:CGFloat,_ y:CGFloat,_ color:NSColor){
 c.saveGState();c.setLineWidth(2.6);c.setStrokeColor(color.cgColor);c.translateBy(x:x,y:y);c.rotate(by:.pi*0.173)
 c.strokeEllipse(in:CGRect(x:-15,y:-15,width:30,height:30));c.strokeEllipse(in:CGRect(x:-25,y:-7,width:50,height:14))
 c.setFillColor(color.cgColor);c.fillEllipse(in:CGRect(x:17,y:-5,width:7,height:7))
 c.restoreGState()
}
func icon(_ c:CGContext,_ x:CGFloat,_ y:CGFloat,_ kind:Int){
 c.saveGState();c.translateBy(x:x,y:y);c.setLineCap(.round);c.setLineJoin(.round);c.setLineWidth(2.8);c.setStrokeColor(mint.cgColor)
 if kind==0 {
  c.move(to:CGPoint(x:-22,y:0));c.addLine(to:CGPoint(x:-10,y:12));c.addLine(to:CGPoint(x:11,y:12));c.addLine(to:CGPoint(x:23,y:0));c.addLine(to:CGPoint(x:13,y:-6));c.addLine(to:CGPoint(x:6,y:-6));c.addLine(to:CGPoint(x:0,y:-14));c.addLine(to:CGPoint(x:-6,y:-6));c.addLine(to:CGPoint(x:-14,y:-6));c.closePath();c.strokePath()
  c.move(to:CGPoint(x:-12,y:3));c.addLine(to:CGPoint(x:12,y:3));c.strokePath()
 }else{
  c.strokeEllipse(in:CGRect(x:-16,y:-16,width:32,height:32))
  c.strokeEllipse(in:CGRect(x:-6,y:-6,width:12,height:12))
  for _ in 0..<4 {c.move(to:CGPoint(x:0,y:12));c.addLine(to:CGPoint(x:0,y:22));c.strokePath();c.rotate(by:.pi/2)}
 }
 c.restoreGState()
}
func save(_ c:CGContext,_ name:String){
 let dst=CGImageDestinationCreateWithURL(folder.appendingPathComponent(name).appendingPathExtension("png") as CFURL,"public.png" as CFString,1,nil)!
 CGImageDestinationAddImage(dst,c.makeImage()!,nil)
 guard CGImageDestinationFinalize(dst) else{fatalError("Unable to write plate")}
}
for i in 0..<8 {
 let c=CGContext(data:nil,width:1920,height:1080,bitsPerComponent:8,bytesPerRow:0,space:colors,bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
 NSGraphicsContext.saveGraphicsState();NSGraphicsContext.current=NSGraphicsContext(cgContext:c,flipped:false)
 let col:[CGColor]=[0.92,0.83,0.46,0.0].map{CGColor(srgbRed:.init(0.007),green:.init(0.031),blue:.init(0.066),alpha:$0)}
 let mist=CGGradient(colorsSpace:colors,colors:col as CFArray,locations:[0,0.3,0.65,1])!
 c.drawLinearGradient(mist,start:CGPoint(x:0,y:589),end:CGPoint(x:1390,y:594),options:[.drawsBeforeStartLocation])
 idMark(c,161,758,mint)
 text("ORBIT",207,747,25,.bold,bright,6.5)
 fill(c,370,745,1.6,25,sky.withAlphaComponent(0.59))
 text("KẾT QUẢ TRẬN CHIẾN",397,747,22,.semibold,mint,2.77)
 text("Chiến thắng",130,556,121,.semibold,bright,-5.55)
 text(districts[i]+" đã an toàn",139,482,40,.medium,bright,-1.11)
 text(names[i],141,425,29,.medium,sky,-0.39)
 fill(c,140,372,647,1.6,sky.withAlphaComponent(0.38))
 icon(c,166,298,1);text("01",209,276,55,.medium,bright,-2.21)
 text(i % 2 == 0 ? "Quái vật bọc giáp bị hạ" : "Quái vật có cánh bị hạ",141,226,29,.medium,sky,-0.41)
 NSGraphicsContext.restoreGraphicsState()
 save(c,"report-\(i)")
}
