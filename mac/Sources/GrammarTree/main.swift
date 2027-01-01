// Grammar Tree — the Mac app: a native window, menu bar and file panels around the editor in web/.
//
//   GrammarTree                               open the app
//   GrammarTree --render in.gtree out.png     export without a window (.png .svg .pdf; --dpi N for PNG)
//   GrammarTree --make-icon dir.iconset       draw the app icon
import AppKit
import WebKit
import UniformTypeIdentifiers

let webDir: URL = {
    let inBundle = Bundle.main.resourceURL!.appendingPathComponent("web")
    #if DOWNLOAD      // ./build.sh package: the folder below would name the computer that built it
    return inBundle
    #else
    if FileManager.default.fileExists(atPath: inBundle.path) { return inBundle }
    // running from the build folder during development
    return URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
        .deletingLastPathComponent().deletingLastPathComponent().appendingPathComponent("web")
    #endif
}()
let gtreeType = UTType(filenameExtension: "gtree") ?? .json

// The toolbar is part of the page, so the window is dragged by the toolbar's empty space: the page sends the
// rectangles of its buttons, and a click anywhere else in the top band moves the window.
final class DragWeb: WKWebView {
    var noDrag: [CGRect] = []
    var band: CGFloat = 58
    override func mouseDown(with event: NSEvent) {
        var p = convert(event.locationInWindow, from: nil)
        if !isFlipped { p.y = bounds.height - p.y }
        if p.y < band, !noDrag.contains(where: { $0.insetBy(dx: -2, dy: -2).contains(p) }), let w = window {
            if event.clickCount == 2 {
                let act = UserDefaults.standard.string(forKey: "AppleActionOnDoubleClick") ?? "Maximize"
                if act == "Minimize" { w.performMiniaturize(nil) } else if act != "None" { w.performZoom(nil) }
            } else { w.performDrag(with: event) }
            return
        }
        super.mouseDown(with: event)
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    var window: NSWindow!
    var web: DragWeb!
    var loaded = false
    var pending: [URL] = []
    var closingOK = false

    func applicationDidFinishLaunching(_ n: Notification) {
        buildMenu()
        let cfg = WKWebViewConfiguration()
        cfg.userContentController.add(self, name: "gt")
        cfg.userContentController.addUserScript(WKUserScript(source: "window.GT_HOST = { platform: 'mac' };", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        web = DragWeb(frame: NSRect(x: 0, y: 0, width: 1280, height: 820), configuration: cfg)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.setValue(false, forKey: "drawsBackground")
        if #available(macOS 13.3, *) { web.isInspectable = true }
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1280, height: 820),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
                          backing: .buffered, defer: false)
        window.titlebarAppearsTransparent = true
        window.titleVisibility = .hidden
        window.title = "Grammar Tree"
        window.minSize = NSSize(width: 760, height: 480)
        window.contentView = web
        window.delegate = self
        window.setFrameAutosaveName("GrammarTreeMain")
        if !window.setFrameUsingName("GrammarTreeMain") { window.center() }
        window.collectionBehavior = [.fullScreenPrimary]
        web.loadFileURL(webDir.appendingPathComponent("index.html"), allowingReadAccessTo: webDir)
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { true }

    // ---- files opened from Finder
    func application(_ app: NSApplication, open urls: [URL]) {
        if loaded { urls.forEach(openURL) } else { pending += urls }
    }
    func openURL(_ url: URL) {
        guard let text = try? String(contentsOf: url, encoding: .utf8) else { return }
        chose([url])                                     // opened from the Finder: the person chose this file
        NSDocumentController.shared.noteNewRecentDocumentURL(url)
        call("GT.openDocument", [url.lastPathComponent, url.path, text])
    }
    func webView(_ w: WKWebView, didFinish nav: WKNavigation!) {
        loaded = true
        pending.forEach(openURL); pending = []
    }

    // ---- page → shell
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let msg = m.body as? [String: Any], let cmd = msg["cmd"] as? String else { return }
        let id = msg["id"] as? Int ?? 0
        switch cmd {
        case "title":
            window.title = (msg["name"] as? String ?? "Untitled")
            window.isDocumentEdited = msg["edited"] as? Bool ?? false
        case "dragRects":
            web.noDrag = (msg["rects"] as? [[Double]] ?? []).map { CGRect(x: $0[0], y: $0[1], width: $0[2], height: $0[3]) }
            if let b = msg["band"] as? Double, b > 0 { web.band = CGFloat(b) }
        case "open":
            let p = NSOpenPanel()
            p.allowedContentTypes = [gtreeType, .plainText, .json]
            p.allowsMultipleSelection = false
            p.beginSheetModal(for: window) { r in
                guard r == .OK, let url = p.url, let text = try? String(contentsOf: url, encoding: .utf8) else { return self.reply(id, NSNull()) }
                self.chose([url])
                NSDocumentController.shared.noteNewRecentDocumentURL(url)
                self.reply(id, ["name": url.lastPathComponent, "path": url.path, "text": text])
            }
        case "save":
            let text = msg["text"] as? String ?? ""
            let path = msg["path"] as? String ?? ""
            // straight back to its own file only when the person chose that file (or it is in the support folder);
            // any other path: the Save panel, ready at that place and name, so the person decides
            if !path.isEmpty, WriteGate.mayWrite(path, chosen: chosen, own: ownFolders) {
                let url = URL(fileURLWithPath: path)
                do { try text.write(to: url, atomically: true, encoding: .utf8); reply(id, ["name": url.lastPathComponent, "path": url.path]) }
                catch { fail(error); reply(id, NSNull()) }
                return
            }
            let p = NSSavePanel()
            p.allowedContentTypes = [gtreeType]
            p.nameFieldStringValue = path.isEmpty ? (msg["name"] as? String ?? "Untitled.gtree") : (path as NSString).lastPathComponent
            if path.hasPrefix("/") { p.directoryURL = URL(fileURLWithPath: (path as NSString).deletingLastPathComponent, isDirectory: true) }
            p.beginSheetModal(for: window) { r in
                guard r == .OK, let url = p.url else { return self.reply(id, NSNull()) }
                self.chose([url])
                do {
                    try text.write(to: url, atomically: true, encoding: .utf8)
                    NSDocumentController.shared.noteNewRecentDocumentURL(url)
                    self.reply(id, ["name": url.lastPathComponent, "path": url.path])
                } catch { self.fail(error); self.reply(id, NSNull()) }
            }
        case "export":
            let ext = msg["ext"] as? String ?? "png"
            guard let data = Data(base64Encoded: msg["base64"] as? String ?? "") else { return reply(id, NSNull()) }
            let p = NSSavePanel()
            p.allowedContentTypes = [UTType(filenameExtension: ext) ?? .data]
            p.nameFieldStringValue = msg["name"] as? String ?? "tree.\(ext)"
            p.beginSheetModal(for: window) { r in
                guard r == .OK, let url = p.url else { return self.reply(id, NSNull()) }
                do { try data.write(to: url); self.reply(id, ["path": url.path]) } catch { self.fail(error); self.reply(id, NSNull()) }
            }
        case "copyImage":
            guard let data = Data(base64Encoded: msg["base64"] as? String ?? "") else { return reply(id, false) }
            let pb = NSPasteboard.general
            pb.clearContents()
            pb.setData(data, forType: .png)
            if let img = NSImage(data: data), let tiff = img.tiffRepresentation { pb.setData(tiff, forType: .tiff) }
            reply(id, true)
        default: break
        }
    }
    // ---- where the page may have files written (WriteGate.swift)
    /// Files the person chose (Save and Open panels, the Finder), kept between launches so a tree opened last week
    /// can still be saved back to its own file. Only these, and the support folder, are written to without a panel.
    static let chosenKey = "chosenFiles.v1"
    lazy var chosen = Set(UserDefaults.standard.stringArray(forKey: Self.chosenKey) ?? [])
    func chose(_ urls: [URL]) {
        let list = WriteGate.remember(UserDefaults.standard.stringArray(forKey: Self.chosenKey) ?? [], urls.filter(\.isFileURL).map(\.path))
        UserDefaults.standard.set(list, forKey: Self.chosenKey)
        chosen = Set(list)
    }
    var ownFolders: [String] {
        [FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("Grammar Tree").path]
    }

    func reply(_ id: Int, _ result: Any) {
        guard id != 0 else { return }
        let json = (try? JSONSerialization.data(withJSONObject: ["r": result])).flatMap { String(data: $0, encoding: .utf8) } ?? "{\"r\":null}"
        web.evaluateJavaScript("GT.hostReply(\(id), (\(json)).r)", completionHandler: nil)
    }
    func call(_ fn: String, _ args: [Any]) {
        guard let d = try? JSONSerialization.data(withJSONObject: args), let s = String(data: d, encoding: .utf8) else { return }
        web.evaluateJavaScript("\(fn).apply(null, \(s))", completionHandler: nil)
    }
    func fail(_ e: Error) {
        let a = NSAlert(error: e)
        a.beginSheetModal(for: window, completionHandler: nil)
    }
    // alert() and confirm() from the page as sheets
    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = NSAlert(); a.messageText = m; a.beginSheetModal(for: window) { _ in completionHandler() }
    }

    // ---- closing with unsaved changes
    func windowShouldClose(_ s: NSWindow) -> Bool {
        if closingOK { return true }
        askToSave { ok in if ok { self.closingOK = true; self.window.close() } }
        return false
    }
    func applicationShouldTerminate(_ s: NSApplication) -> NSApplication.TerminateReply {
        if closingOK || !loaded { return .terminateNow }
        askToSave { ok in self.closingOK = ok; NSApp.reply(toApplicationShouldTerminate: ok) }
        return .terminateLater
    }
    func askToSave(_ done: @escaping (Bool) -> Void) {
        web.evaluateJavaScript("GT.isDirty()") { r, _ in
            guard (r as? Bool) == true else { return done(true) }
            let a = NSAlert()
            a.messageText = "Do you want to save the changes made to “\(self.window.title)”?"
            a.informativeText = "Your changes will be lost if you don’t save them."
            a.addButton(withTitle: "Save")
            a.addButton(withTitle: "Cancel")
            a.addButton(withTitle: "Don’t Save")
            a.beginSheetModal(for: self.window) { resp in
                switch resp {
                case .alertFirstButtonReturn:
                    self.web.callAsyncJavaScript("return await GT.saveThen()", arguments: [:], in: nil, in: .page) { res in
                        if case .success(let v) = res, (v as? Bool) == true { done(true) } else { done(false) }
                    }
                case .alertThirdButtonReturn: done(true)
                default: done(false)
                }
            }
        }
    }
    func windowDidEnterFullScreen(_ n: Notification) { web.evaluateJavaScript("GT.command('fullscreen', true)", completionHandler: nil) }
    func windowDidExitFullScreen(_ n: Notification) { web.evaluateJavaScript("GT.command('fullscreen', false)", completionHandler: nil) }

    // ---- menu bar
    @objc func gtCommand(_ sender: NSMenuItem) {
        guard let c = sender.representedObject as? String else { return }
        call("GT.command", [c])
    }
    @objc func showHelp(_ s: Any?) { web.evaluateJavaScript("GT.command('help')", completionHandler: nil) }
    func buildMenu() {
        let main = NSMenu()
        func menu(_ title: String, _ items: [NSMenuItem]) {
            let top = NSMenuItem(title: title, action: nil, keyEquivalent: "")
            let m = NSMenu(title: title)
            items.forEach(m.addItem)
            top.submenu = m
            main.addItem(top)
        }
        func cmd(_ title: String, _ c: String, _ key: String = "", _ mods: NSEvent.ModifierFlags = [.command]) -> NSMenuItem {
            let it = NSMenuItem(title: title, action: #selector(gtCommand(_:)), keyEquivalent: key)
            it.keyEquivalentModifierMask = mods
            it.representedObject = c
            it.target = self
            return it
        }
        func std(_ title: String, _ sel: Selector, _ key: String, _ mods: NSEvent.ModifierFlags = [.command]) -> NSMenuItem {
            let it = NSMenuItem(title: title, action: sel, keyEquivalent: key); it.keyEquivalentModifierMask = mods; return it
        }
        let sep = { NSMenuItem.separator() }
        menu("Grammar Tree", [
            std("About Grammar Tree", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), ""), sep(),
            std("Hide Grammar Tree", #selector(NSApplication.hide(_:)), "h"),
            std("Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option]),
            std("Show All", #selector(NSApplication.unhideAllApplications(_:)), ""), sep(),
            std("Quit Grammar Tree", #selector(NSApplication.terminate(_:)), "q"),
        ])
        let export = NSMenuItem(title: "Save as PDF or Picture", action: nil, keyEquivalent: "")
        let em = NSMenu(title: "Save as PDF or Picture")
        [cmd("PDF (for a teacher)…", "exportPDF", "e", [.command, .shift]), cmd("Picture (PNG) for documents…", "exportPNG", "e"),
         cmd("Picture (PNG), extra sharp…", "exportPNG600"), cmd("Picture (PNG), clear background…", "exportPNGClear"),
         cmd("Drawing (SVG) for drawing programs…", "exportSVG"), cmd("LaTeX file (.tex)…", "exportTeX")].forEach(em.addItem)
        export.submenu = em
        let examples = NSMenuItem(title: "Open Example", action: nil, keyEquivalent: "")
        let exm = NSMenu(title: "Open Example")
        ["Tree 1 – was + -ing, and (progressive)", "Tree 2 – -ing words between commas (adjunct)", "Tree 3 – -ing words at the front (fronted clause)",
         "Tree 4 – Advanced: reduced relative", "Simple sentence", "will, can… (modal)", "Question with what, who… (wh-movement)",
         "want to … (control, PRO)", "Triangle over words (shorthand)"].enumerated().forEach { i, t in
            exm.addItem(cmd(t, "sample:\(i + 1)", i < 4 ? "\(i + 1)" : "", [.command, .option]))
        }
        examples.submenu = exm
        menu("File", [cmd("New Tree from Sentence…", "newFromSentence", "n"), cmd("New Empty Tree (Skeleton)", "newBlank", "n", [.command, .shift]), cmd("Draw by Hand", "drawPad", "d"),
                      cmd("Open…", "open", "o"), examples, sep(),
                      std("Close", #selector(NSWindow.performClose(_:)), "w"),
                      cmd("Save the Tree…", "save", "s"), cmd("Save As…", "saveAs", "s", [.command, .shift]), sep(),
                      export, cmd("Copy as Picture", "copyImage", "c", [.command, .option]), cmd("Copy as LaTeX Code", "copyLaTeX"),
                      cmd("Paste a Tree from Another Tool…", "pasteTree")])
        menu("Edit", [cmd("Undo", "undo", "z"), cmd("Redo", "redo", "z", [.command, .shift]), sep(),
                      std("Cut", #selector(NSText.cut(_:)), "x"), std("Copy", #selector(NSText.copy(_:)), "c"),
                      std("Paste", #selector(NSText.paste(_:)), "v"), std("Select All", #selector(NSText.selectAll(_:)), "a"), sep(),
                      cmd("Type Ø (empty)", "insert:Ø", "0", [.command, .option]), cmd("Type PRO", "insert:PRO", "p", [.command, .option]),
                      cmd("Type Bar Prime ′", "insert:′", "'", [.command, .option])])
        menu("Tree", [cmd("Change Label…", "rename", "r"), cmd("Make Phrase from Selection…", "group", "g"),
                      cmd("Select Several (On/Off)", "selectSeveral", "g", [.command, .shift]),
                      cmd("Select the Next Word Too (⇧→ on the tree)", "extendRight"),
                      cmd("Select the Word Before Too (⇧← on the tree)", "extendLeft"), sep(),
                      cmd("Add Node Under…", "addChild", "]"), cmd("Add Sister…", "addSibling", "]", [.command, .shift]),
                      cmd("Make Phrase Above…", "wrap", "[", [.command, .shift]), sep(),
                      cmd("Move Left", "moveLeft", "[", [.command, .option]), cmd("Move Right", "moveRight", "]", [.command, .option]), sep(),
                      cmd("Delete Node", "delete", "\u{8}", [.command, .shift]), cmd("Remove Label, Keep What Is Under It", "lift"), cmd("Delete Arrow", "deleteArrow"), sep(),
                      cmd("Select Top Node", "selectAll", "a", [.command, .option]), cmd("Deselect", "deselect", "d", [.command, .shift]), sep(),
                      cmd("Draw an Arrow", "arrowTool", "a", [.command, .shift]), cmd("Tidy the Bracket Text (Advanced)", "tidyText", "t", [.command, .option])])
        menu("Learn", [cmd("Check My Tree", "checkTree", "k"), cmd("Compare with the App’s Tree", "compareTree", "k", [.command, .shift]), sep(),
                       cmd("Practice…", "practice")])
        menu("View", [cmd("Show/Hide Sidebar", "toggleSidebar", "s", [.command, .control]),
                      cmd("Show/Hide Side Panel (Inspector)", "toggleInspector", "i", [.command, .option]),
                      cmd("Show/Hide Advanced (Bracket Text)", "toggleAdvanced", "b", [.command, .option]), sep(),
                      cmd("Zoom In", "zoomIn", "+"), cmd("Zoom Out", "zoomOut", "-"), cmd("Zoom to Fit", "zoomFit", "0"),
                      cmd("Actual Size", "zoomActual", "1"), sep(),
                      std("Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control])])
        let win = NSMenu(title: "Window")
        win.addItem(std("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"))
        win.addItem(std("Zoom", #selector(NSWindow.performZoom(_:)), ""))
        let wi = NSMenuItem(title: "Window", action: nil, keyEquivalent: ""); wi.submenu = win; main.addItem(wi)
        NSApp.windowsMenu = win
        let help = NSMenuItem(title: "Help: What the Labels Mean", action: #selector(showHelp(_:)), keyEquivalent: "?"); help.target = self
        menu("Help", [help, cmd("Show Quick Tips", "showTips")])
        NSApp.mainMenu = main
    }
}

// ---------------------------------------------------------------- export with no window
final class Renderer: NSObject, WKNavigationDelegate {
    let web: WKWebView
    let input: URL, output: URL, dpi: Int
    init(input: URL, output: URL, dpi: Int) {
        self.input = input; self.output = output; self.dpi = dpi
        let cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .nonPersistent()
        cfg.userContentController.addUserScript(WKUserScript(source: "window.GT_HOST = { platform: 'mac', headless: true };", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1200, height: 800), configuration: cfg)
        super.init()
        web.navigationDelegate = self
        web.loadFileURL(webDir.appendingPathComponent("index.html"), allowingReadAccessTo: webDir)
    }
    func webView(_ w: WKWebView, didFinish nav: WKNavigation!) {
        let text: String
        if input.path == "/dev/stdin" || input.lastPathComponent == "-" {
            text = String(data: FileHandle.standardInput.readDataToEndOfFile(), encoding: .utf8) ?? ""
        } else {
            guard let t = try? String(contentsOf: input, encoding: .utf8) else { die("cannot read \(input.path)") }
            text = t
        }
        let ext = output.pathExtension.lowercased()
        web.callAsyncJavaScript("return GT.renderFile(text, ext, dpi)", arguments: ["text": text, "ext": ext, "dpi": dpi], in: nil, in: .page) { r in
            switch r {
            case .success(let v):
                guard let s = v as? String, let d = Data(base64Encoded: s) else { die("no output") }
                do { try d.write(to: self.output) } catch { die(error.localizedDescription) }
                print("wrote \(self.output.path) (\(d.count) bytes)")
                exit(0)
            case .failure(let e): die("render failed: \(e)")
            }
        }
    }
}
func die(_ s: String) -> Never { FileHandle.standardError.write((s + "\n").data(using: .utf8)!); exit(1) }

// ---------------------------------------------------------------- app icon (drawn here, no image files)
func makeIcon(_ dir: String) {
    try? FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true)
    for (name, px) in [("16x16", 16), ("16x16@2x", 32), ("32x32", 32), ("32x32@2x", 64), ("128x128", 128), ("128x128@2x", 256),
                       ("256x256", 256), ("256x256@2x", 512), ("512x512", 512), ("512x512@2x", 1024)] {
        let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: px, pixelsHigh: px, bitsPerSample: 8, samplesPerPixel: 4,
                                   hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
        let s = CGFloat(px) / 1024
        let tile = NSBezierPath(roundedRect: NSRect(x: 100 * s, y: 100 * s, width: 824 * s, height: 824 * s), xRadius: 185 * s, yRadius: 185 * s)
        NSGradient(starting: NSColor(calibratedRed: 0.20, green: 0.56, blue: 1.0, alpha: 1), ending: NSColor(calibratedRed: 0.30, green: 0.27, blue: 0.86, alpha: 1))!
            .draw(in: tile, angle: -90)
        // a small tree: one root, two branches, one branch splits again
        let pts: [(CGFloat, CGFloat)] = [(512, 760), (340, 540), (684, 540), (580, 320), (788, 320)]
        let edges = [(0, 1), (0, 2), (2, 3), (2, 4)]
        NSColor.white.setStroke()
        for (a, b) in edges {
            let p = NSBezierPath(); p.lineWidth = 34 * s; p.lineCapStyle = .round
            p.move(to: NSPoint(x: pts[a].0 * s, y: pts[a].1 * s)); p.line(to: NSPoint(x: pts[b].0 * s, y: pts[b].1 * s)); p.stroke()
        }
        // the dashed lowering arrow
        let arr = NSBezierPath(); arr.lineWidth = 22 * s; arr.lineCapStyle = .round
        arr.setLineDash([40 * s, 34 * s], count: 2, phase: 0)
        arr.move(to: NSPoint(x: 340 * s, y: 470 * s)); arr.curve(to: NSPoint(x: 540 * s, y: 270 * s), controlPoint1: NSPoint(x: 330 * s, y: 330 * s), controlPoint2: NSPoint(x: 420 * s, y: 260 * s))
        NSColor(calibratedWhite: 1, alpha: 0.85).setStroke(); arr.stroke()
        NSColor.white.setFill()
        for (i, p) in pts.enumerated() {
            let r: CGFloat = (i == 0 ? 74 : 60) * s
            NSBezierPath(ovalIn: NSRect(x: p.0 * s - r, y: p.1 * s - r, width: 2 * r, height: 2 * r)).fill()
        }
        NSGraphicsContext.restoreGraphicsState()
        try? rep.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: "\(dir)/icon_\(name).png"))
    }
}

// ---------------------------------------------------------------- start
let args = CommandLine.arguments
let app = NSApplication.shared
if let i = args.firstIndex(of: "--make-icon"), i + 1 < args.count { makeIcon(args[i + 1]); exit(0) }
var renderer: Renderer?
if let i = args.firstIndex(of: "--render"), i + 2 < args.count {
    let dpi = args.firstIndex(of: "--dpi").flatMap { $0 + 1 < args.count ? Int(args[$0 + 1]) : nil } ?? 300
    app.setActivationPolicy(.prohibited)
    renderer = Renderer(input: URL(fileURLWithPath: args[i + 1]), output: URL(fileURLWithPath: args[i + 2]), dpi: dpi)
    DispatchQueue.main.asyncAfter(deadline: .now() + 30) { die("timed out") }
    app.run()
}
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
