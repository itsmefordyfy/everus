// Lifts the subject out of one image with Apple Vision (the same model as "Lift subject" in Photos), on this Mac,
// and writes a PNG with transparency. Used by evy-poses.py to cut Evy's poses out of the owner's mascot sheet,
// whose cream fur sits on a cream background, too close in colour for a colour-based cut.
//
// usage: swift lift.swift <in.png> <out.png> [all|largest]
//   all      keep every instance Vision finds (a pose plus its marks: "!", "zzz", a candle flame)
//   largest  keep only the biggest instance (the hero picture, without the loose hearts beside it)
import AppKit
import CoreImage
import Vision

let args = CommandLine.arguments
guard args.count >= 3 else { fputs("usage: lift.swift <in> <out> [all|largest]\n", stderr); exit(2) }
let mode = args.count > 3 ? args[3] : "all"
guard let image = CIImage(contentsOf: URL(fileURLWithPath: args[1])) else { fputs("cannot read \(args[1])\n", stderr); exit(1) }

let request = VNGenerateForegroundInstanceMaskRequest()
let handler = VNImageRequestHandler(ciImage: image)
do { try handler.perform([request]) } catch { fputs("vision failed: \(error)\n", stderr); exit(1) }
guard let result = request.results?.first, !result.allInstances.isEmpty else { fputs("no subject in \(args[1])\n", stderr); exit(1) }

var instances = result.allInstances
if mode == "largest" {
  var best = 0, bestCount = -1
  for index in instances {
    let mask = try! result.generateScaledMaskForImage(forInstances: [index], from: handler)
    let ci = CIImage(cvPixelBuffer: mask)
    let area = CIFilter(name: "CIAreaAverage", parameters: [kCIInputImageKey: ci, kCIInputExtentKey: CIVector(cgRect: ci.extent)])!.outputImage!
    var px = [Float](repeating: 0, count: 4)
    CIContext().render(area, toBitmap: &px, rowBytes: 16, bounds: CGRect(x: 0, y: 0, width: 1, height: 1), format: .RGBAf, colorSpace: nil)
    let count = Int(px[0] * 1_000_000)
    if count > bestCount { bestCount = count; best = index }
  }
  instances = IndexSet(integer: best)
}

let lifted = try! result.generateMaskedImage(ofInstances: instances, from: handler, croppedToInstancesExtent: false)
let ci = CIImage(cvPixelBuffer: lifted)
let ctx = CIContext()
guard let cg = ctx.createCGImage(ci, from: ci.extent) else { exit(1) }
let rep = NSBitmapImageRep(cgImage: cg)
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: args[2]))
print("lifted \(args[1]) -> \(args[2]) (\(instances.count) instance(s))")
