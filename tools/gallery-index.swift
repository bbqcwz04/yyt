// Regenerate the static gallery with: swift tools/gallery-index.swift
import Foundation
import ImageIO

struct Photo: Encodable {
    let file: String
    let width, height: Int
}

let root = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
let originals = root.appendingPathComponent("Photography")
let thumbs = root.appendingPathComponent("assets/thumbs")
let full = root.appendingPathComponent("assets/full")
let files = try FileManager.default.contentsOfDirectory(at: originals, includingPropertiesForKeys: nil,
                                                       options: .skipsHiddenFiles)
    .filter { ["jpg", "jpeg"].contains($0.pathExtension.lowercased()) }
    .sorted { $0.lastPathComponent < $1.lastPathComponent }
try FileManager.default.createDirectory(at: thumbs, withIntermediateDirectories: true)
try FileManager.default.createDirectory(at: full, withIntermediateDirectories: true)

func index(_ url: URL) throws -> Photo {
    let options: [CFString: Any] = [
        kCGImageSourceCreateThumbnailFromImageAlways: true,
        kCGImageSourceCreateThumbnailWithTransform: true,
        kCGImageSourceThumbnailMaxPixelSize: 420
    ]
    let data = NSMutableData()
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
          let props = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
          let w = props[kCGImagePropertyPixelWidth] as? Int,
          let h = props[kCGImagePropertyPixelHeight] as? Int,
          let thumb = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary),
          let writer = CGImageDestinationCreateWithData(data, "public.jpeg" as CFString, 1, nil)
    else { fatalError("Cannot read \(url.lastPathComponent)") }
    // Encode the rendered pixels alone, without inheriting the camera metadata.
    CGImageDestinationAddImage(writer, thumb, [kCGImageDestinationLossyCompressionQuality: 0.82] as CFDictionary)
    guard CGImageDestinationFinalize(writer) else { fatalError("Cannot encode \(url.lastPathComponent)") }
    try (data as Data).write(to: thumbs.appendingPathComponent(url.lastPathComponent), options: .atomic)
    // Copy the original JPEG stream, including its colour profile, without location metadata.
    let copy = NSMutableData()
    let output = CGImageDestinationCreateWithData(copy, "public.jpeg" as CFString, 1, nil)!
    let strip: [CFString: Any] = [kCGImageMetadataShouldExcludeGPS: true,
                                  kCGImageMetadataShouldExcludeXMP: true]
    guard CGImageDestinationCopyImageSource(output, source, strip as CFDictionary, nil)
    else { fatalError("Cannot copy \(url.lastPathComponent)") }
    try (copy as Data).write(to: full.appendingPathComponent(url.lastPathComponent), options: .atomic)
    let rotated = (5...8).contains(props[kCGImagePropertyOrientation] as? Int ?? 1)
    return Photo(file: url.lastPathComponent, width: rotated ? h : w, height: rotated ? w : h)
}

let encoder = JSONEncoder()
encoder.outputFormatting = [.sortedKeys]
let rows = try files.map { url in
    try autoreleasepool { String(decoding: try encoder.encode(index(url)), as: UTF8.self) }
}
let script = "window.YYTPhotos = [\n  " + rows.joined(separator: ",\n  ") + "\n];\n"
try script.write(to: root.appendingPathComponent("photos.js"), atomically: true, encoding: .utf8)
print("\(rows.count) photos indexed")
