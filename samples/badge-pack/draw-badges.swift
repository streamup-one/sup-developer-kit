// Draws the sample pack's art: white word-marks in an outline on a clear
// ground, 320 × 128 pixels (32 points tall at 4×). sUP tints art like this
// to suit each badge's group, so one set of files works on every look.
//
//   swift draw-badges.swift
//
// macOS only (CoreGraphics + CoreText). Any tool that writes PNG will do.

import CoreGraphics
import CoreText
import Foundation
import ImageIO
import UniformTypeIdentifiers

let labels: [(id: String, label: String)] = [
    ("4k", "4K"), ("1080p", "1080p"), ("720p", "720p"), ("hdr", "HDR"), ("hevc", "HEVC"),
    ("av1", "AV1"), ("5-1", "5.1"), ("remux", "REMUX"), ("web", "WEB"),
]
let width = 320, height = 128
let folder = URL(fileURLWithPath: CommandLine.arguments.dropFirst().first ?? "art", isDirectory: true)
try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)

for (id, label) in labels {
    let context = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
                            space: CGColorSpace(name: CGColorSpace.sRGB)!,
                            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    let white = CGColor(srgbRed: 1, green: 1, blue: 1, alpha: 1)
    let line: CGFloat = 7
    let frame = CGRect(x: 0, y: 0, width: width, height: height).insetBy(dx: line / 2 + 2, dy: line / 2 + 2)
    context.addPath(CGPath(roundedRect: frame, cornerWidth: 26, cornerHeight: 26, transform: nil))
    context.setStrokeColor(white)
    context.setLineWidth(line)
    context.strokePath()

    // The largest heavy rounded type that fits inside the outline.
    var size: CGFloat = 76
    var text: CTLine
    var bounds: CGRect
    repeat {
        let font = CTFontCreateWithName("AvenirNext-Heavy" as CFString, size, nil)
        let attributed = NSAttributedString(string: label, attributes: [
            NSAttributedString.Key(kCTFontAttributeName as String): font,
            NSAttributedString.Key(kCTForegroundColorAttributeName as String): white,
            NSAttributedString.Key(kCTKernAttributeName as String): size * 0.02,
        ])
        text = CTLineCreateWithAttributedString(attributed)
        bounds = CTLineGetImageBounds(text, context)
        size -= 2
    } while bounds.width > CGFloat(width) - 64 || bounds.height > CGFloat(height) - 56
    context.textPosition = CGPoint(x: (CGFloat(width) - bounds.width) / 2 - bounds.minX,
                                   y: (CGFloat(height) - bounds.height) / 2 - bounds.minY)
    CTLineDraw(text, context)

    let file = folder.appendingPathComponent("\(id).png")
    let destination = CGImageDestinationCreateWithURL(file as CFURL, UTType.png.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(destination, context.makeImage()!, nil)
    CGImageDestinationFinalize(destination)
    print("wrote \(file.lastPathComponent)")
}
