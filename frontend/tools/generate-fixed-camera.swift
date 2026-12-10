import AVFoundation
import CoreGraphics
import Foundation

struct Setup: Decodable {
    struct Position: Decodable { let x: CGFloat; let y: CGFloat }
    struct Pitch: Decodable { let length: CGFloat; let width: CGFloat }
    struct Player: Decodable { let x: CGFloat; let y: CGFloat; let team: String; let role: String }
    let pitch: Pitch
    let players: [Player]
    let ball: Position
}

let width = 640
let height = 360
let url = URL(fileURLWithPath: CommandLine.arguments[1])
let fixture = URL(fileURLWithPath: CommandLine.arguments[2])
let setup = try JSONDecoder().decode(Setup.self, from: Data(contentsOf: fixture))
let writer = try AVAssetWriter(outputURL: url, fileType: .mp4)
let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
    AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: width, AVVideoHeightKey: height,
    AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 180_000],
])
let adapter = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
    kCVPixelBufferWidthKey as String: width, kCVPixelBufferHeightKey as String: height,
    kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32ARGB,
])
writer.add(input)
guard writer.startWriting() else { throw writer.error! }
writer.startSession(atSourceTime: .zero)

for frame in 0..<60 {
    while !input.isReadyForMoreMediaData { Thread.sleep(forTimeInterval: 0.004) }
    var image: CVPixelBuffer?
    CVPixelBufferPoolCreatePixelBuffer(nil, adapter.pixelBufferPool!, &image)
    let buffer = image!
    CVPixelBufferLockBaseAddress(buffer, [])
    let context = CGContext(
        data: CVPixelBufferGetBaseAddress(buffer), width: width, height: height,
        bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(buffer),
        space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue
    )!
    context.translateBy(x: 0, y: CGFloat(height))
    context.scaleBy(x: 1, y: -1)
    context.setFillColor(red: 0.05, green: 0.13, blue: 0.11, alpha: 1)
    context.fill(CGRect(x: 0, y: 0, width: width, height: height))
    for stripe in 0..<8 {
        let y = CGFloat(stripe) * 36 + 36
        context.setFillColor(red: 0.15, green: stripe % 2 == 0 ? 0.36 : 0.39, blue: 0.27, alpha: 1)
        context.fill(CGRect(x: 64, y: y, width: 512, height: 36))
    }
    context.setStrokeColor(red: 0.81, green: 0.9, blue: 0.85, alpha: 1)
    context.setLineWidth(2)
    context.stroke(CGRect(x: 64, y: 36, width: 512, height: 288))
    context.strokeEllipse(in: CGRect(x: 284, y: 144, width: 72, height: 72))
    context.stroke(CGRect(x: 64, y: 114, width: 67, height: 132))
    context.stroke(CGRect(x: 509, y: 114, width: 67, height: 132))
    context.move(to: CGPoint(x: 320, y: 36))
    context.addLine(to: CGPoint(x: 320, y: 324))
    context.strokePath()
    context.setFillColor(red: 0.93, green: 0.96, blue: 0.95, alpha: 1)
    context.fillEllipse(in: CGRect(x: 317, y: 177, width: 6, height: 6))

    let travel = CGFloat(frame) * 0.12
    for player in setup.players {
        let attacking = player.team == "A"
        let drift = player.role == "Keeper" ? 0 : (attacking ? travel : travel * 0.55)
        let x = 64 + (player.x + drift) / setup.pitch.length * 512
        let y = 36 + player.y / setup.pitch.width * 288
        context.setFillColor(red: 0.04, green: 0.1, blue: 0.13, alpha: 1)
        context.fillEllipse(in: CGRect(x: x - 7, y: y - 3, width: 14, height: 7))
        context.setFillColor(red: attacking ? 0.96 : 0.26, green: attacking ? 0.73 : 0.68, blue: attacking ? 0.32 : 0.95, alpha: 1)
        context.fillEllipse(in: CGRect(x: x - 5, y: y - 17, width: 10, height: 15))
        context.setFillColor(red: 0.92, green: 0.96, blue: 0.95, alpha: 1)
        context.fillEllipse(in: CGRect(x: x - 2, y: y - 2, width: 4, height: 4))
    }
    let ballX = 64 + (setup.ball.x + travel) / setup.pitch.length * 512
    let ballY = 36 + setup.ball.y / setup.pitch.width * 288
    context.fillEllipse(in: CGRect(x: ballX + 4, y: ballY - 1, width: 5, height: 5))
    CVPixelBufferUnlockBaseAddress(buffer, [])
    guard adapter.append(buffer, withPresentationTime: CMTime(value: Int64(frame), timescale: 10)) else {
        throw writer.error!
    }
}
input.markAsFinished()
let finished = DispatchSemaphore(value: 0)
writer.finishWriting { finished.signal() }
finished.wait()
guard writer.status == .completed else { throw writer.error! }
