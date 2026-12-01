import PDFKit
import AppKit
let a = CommandLine.arguments
let doc = PDFDocument(url: URL(fileURLWithPath: a[1]))!
if a[2] == "busca" {
  for i in 0..<doc.pageCount { if let t = doc.page(at: i)?.string, t.uppercased().contains(a[3]) { print(i + 1) } }
} else {
  let p = doc.page(at: Int(a[2])! - 1)!
  let r = p.bounds(for: .mediaBox); let s: CGFloat = 2
  let img = NSImage(size: NSSize(width: r.width * s, height: r.height * s))
  img.lockFocus(); NSColor.white.set(); NSRect(x: 0, y: 0, width: r.width * s, height: r.height * s).fill()
  let ctx = NSGraphicsContext.current!.cgContext; ctx.scaleBy(x: s, y: s); p.draw(with: .mediaBox, to: ctx); img.unlockFocus()
  let rep = NSBitmapImageRep(data: img.tiffRepresentation!)!
  try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: a[3]))
}
