// Enlarges an image with Apple's on-device super-resolution model (VideoToolbox's VTSuperResolutionScaler, macOS 26+)
// instead of plain interpolation, which only blurs: the model redraws fine detail (fur, outlines, eyes). Used by
// evy-poses.py on the colour of each pose (the alpha is enlarged separately and kept smooth), because Evy's sheet gives
// a small pose only ~125 px and the app draws it up to ~280 pt (owner, 2026-11-22: "still pixelated").
//
// usage: swift upscale.swift <in.png> <out.png> <scale 2|4>     (the model downloads once, by the system)
import AppKit
import CoreImage
import VideoToolbox

let args = CommandLine.arguments
guard args.count >= 4, let scale = Int(args[3]) else { fputs("usage: upscale.swift <in> <out> <2|4>\n", stderr); exit(2) }
guard let input = CIImage(contentsOf: URL(fileURLWithPath: args[1])) else { fputs("cannot read \(args[1])\n", stderr); exit(1) }
let width = Int(input.extent.width), height = Int(input.extent.height)

guard VTSuperResolutionScalerConfiguration.isSupported else { fputs("super resolution is not supported on this Mac\n", stderr); exit(3) }
guard let config = VTSuperResolutionScalerConfiguration(frameWidth: width, frameHeight: height, scaleFactor: scale, inputType: .image, usePrecomputedFlow: false, qualityPrioritization: .normal, revision: .revision1) else {
  fputs("this size or scale isn't supported: \(width)x\(height) x\(scale)\n", stderr); exit(4)
}

func run() async throws {
  if config.configurationModelStatus != .ready {
    fputs("downloading the super-resolution model (once)…\n", stderr)
    try await config.downloadConfigurationModel()
  }
  func buffer(_ w: Int, _ h: Int, _ attributes: [String: Any]) -> CVPixelBuffer {
    var pb: CVPixelBuffer?
    CVPixelBufferCreate(kCFAllocatorDefault, w, h, kCVPixelFormatType_32BGRA, attributes as CFDictionary, &pb)
    return pb!
  }
  let source = buffer(width, height, config.sourcePixelBufferAttributes)
  let destination = buffer(width * scale, height * scale, config.destinationPixelBufferAttributes)
  let context = CIContext()
  context.render(input, to: source, bounds: input.extent, colorSpace: CGColorSpace(name: CGColorSpace.sRGB))

  let processor = VTFrameProcessor()
  try processor.startSession(configuration: config)
  let sourceFrame = VTFrameProcessorFrame(buffer: source, presentationTimeStamp: .zero)!
  let destinationFrame = VTFrameProcessorFrame(buffer: destination, presentationTimeStamp: .zero)!
  let parameters = VTSuperResolutionScalerParameters(sourceFrame: sourceFrame, previousFrame: nil, previousOutputFrame: nil, opticalFlow: nil, submissionMode: .random, destinationFrame: destinationFrame)!
  try await processor.process(parameters: parameters)
  processor.endSession()

  let output = CIImage(cvPixelBuffer: destination)
  guard let cg = context.createCGImage(output, from: output.extent, format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)) else { throw NSError(domain: "upscale", code: 1) }
  let rep = NSBitmapImageRep(cgImage: cg)
  try rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: args[2]))
  print("upscaled \(width)x\(height) -> \(width * scale)x\(height * scale)")
}

let done = DispatchSemaphore(value: 0)
Task {
  do { try await run() } catch { fputs("failed: \(error)\n", stderr); exit(1) }
  done.signal()
}
done.wait()
