import ExpoModulesCore
import PDFKit
import UniformTypeIdentifiers
import UIKit

public final class LocalItineraryModule: Module {
  private let picker = TripPicker()

  public func definition() -> ModuleDefinition {
    Name("LocalItinerary")
    AsyncFunction("pick") { (promise: Promise) in
      guard let presenter = self.appContext?.utilities?.currentViewController(),
            self.picker.pending == nil else {
        promise.reject("E_BUSY", "Close the other dialog and try again.")
        return
      }
      self.picker.pending = promise
      let controller = UIDocumentPickerViewController(forOpeningContentTypes: [.pdf, .plainText], asCopy: false)
      controller.delegate = self.picker
      presenter.present(controller, animated: true)
    }.runOnQueue(.main)
  }
}

private final class TripPicker: NSObject, UIDocumentPickerDelegate {
  var pending: Promise?

  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
    pending?.resolve(nil)
    pending = nil
  }

  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    guard let promise = pending else { return }
    pending = nil
    guard let url = urls.first else { promise.resolve(nil); return }
    DispatchQueue.global(qos: .userInitiated).async {
      let scoped = url.startAccessingSecurityScopedResource()
      defer { if scoped { url.stopAccessingSecurityScopedResource() } }
      do {
        let file = try FileHandle(forReadingFrom: url)
        defer { try? file.close() }
        let limit = 10 * 1024 * 1024
        guard let data = try file.read(upToCount: limit + 1), data.count <= limit else {
          promise.reject("E_SIZE", "Choose a nonempty file up to 10 MB.")
          return
        }
        var text = ""
        if url.pathExtension.lowercased() == "pdf" {
          guard let pdf = PDFDocument(data: data), !pdf.isLocked, pdf.pageCount <= 50 else {
            promise.reject("E_PDF", "Use an unlocked PDF with up to 50 pages.")
            return
          }
          for index in 0..<pdf.pageCount {
            text += (pdf.page(at: index)?.string ?? "") + "\n"
            if text.utf8.count > 200000 { break }
          }
        } else {
          text = String(data: data, encoding: .utf8) ?? ""
        }
        guard text.utf8.count <= 200000 else {
          promise.reject("E_LENGTH", "Choose a shorter itinerary or paste the main activities.")
          return
        }
        guard !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
          promise.reject("E_TEXT", "No readable text. Try a PDF with selectable text or paste your plans.")
          return
        }
        promise.resolve(text)
      } catch {
        promise.reject("E_READ", "Download the file to Files first or paste your plans.")
      }
    }
  }
}
