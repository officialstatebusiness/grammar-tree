// The write rule's checks, on any system with Swift (CI runs them on the Mac job). Run from the repository root:
//   swiftc -o /tmp/gt-writegate mac/Sources/GrammarTree/WriteGate.swift mac/tests/writegate/main.swift && /tmp/gt-writegate
import Foundation

var passed = 0, failed = 0
func need(_ ok: Bool, _ what: String) { if ok { passed += 1 } else { failed += 1; print("FAIL " + what) } }

let fm = FileManager.default
let root = WriteGate.clean(fm.temporaryDirectory.appendingPathComponent("gt-writegate-\(UUID().uuidString)").path)
func P(_ parts: String...) -> String { ([root] + parts).joined(separator: "/") }
let own = [P("Library", "Application Support", "Grammar Tree")]
try? fm.createDirectory(atPath: own[0], withIntermediateDirectories: true)
try? fm.createDirectory(atPath: P("Work"), withIntermediateDirectories: true)
let chosen = Set(WriteGate.remember([], [P("Work", "Story.gtree"), "relative.gtree"]))

need(chosen.count == 1, "only full paths are remembered")
need(WriteGate.mayWrite(P("Work", "Story.gtree"), chosen: chosen, own: own), "a chosen file")
need(WriteGate.mayWrite(P("Work", ".", "Story.gtree"), chosen: chosen, own: own), "a chosen file, spelled another way")
need(WriteGate.mayWrite(P("Library", "Application Support", "Grammar Tree", "autosave.gtree"), chosen: chosen, own: own), "a file in the support folder")
need(!WriteGate.mayWrite(P("Work", "Other.gtree"), chosen: chosen, own: own), "another file beside a chosen one")
need(!WriteGate.mayWrite(P("Library", "Application Support", "Grammar Tree", "..", "Other App", "x"), chosen: chosen, own: own), "'..' out of the support folder")
need(!WriteGate.mayWrite(P("Library", "Application Support", "Grammar Tree 2", "x"), chosen: chosen, own: own), "a folder whose name only starts the same")
need(!WriteGate.mayWrite(own[0], chosen: chosen, own: own), "the support folder itself")
need(!WriteGate.mayWrite("Story.gtree", chosen: chosen, own: own), "a relative path")
need(!WriteGate.mayWrite(P(".zshrc"), chosen: chosen, own: own), "a file in the home folder")
// links inside the support folder that lead out of it do not count as inside: a folder link (to a new file and to
// an existing one), a file link, and ".." taken after a link, as the system takes it
let support = P("Library", "Application Support", "Grammar Tree")
try? fm.createSymbolicLink(atPath: support + "/out", withDestinationPath: P("Work"))
fm.createFile(atPath: P("Work", "Secret.txt"), contents: Data([1]))
try? fm.createSymbolicLink(atPath: support + "/notes.gtree", withDestinationPath: P("Work", "Secret.txt"))
need(!WriteGate.mayWrite(support + "/out/x.gtree", chosen: chosen, own: own), "a folder link out of the support folder, to a new file")
need(!WriteGate.mayWrite(support + "/out/Secret.txt", chosen: chosen, own: own), "a folder link out of the support folder, to a file that is there")
need(!WriteGate.mayWrite(support + "/notes.gtree", chosen: chosen, own: own), "a file link out of the support folder")
try? fm.createDirectory(atPath: P("Work", "deep", "er"), withIntermediateDirectories: true)
try? fm.createSymbolicLink(atPath: support + "/deep", withDestinationPath: P("Work", "deep", "er"))
need(!WriteGate.mayWrite(support + "/deep/../x.gtree", chosen: chosen, own: own), "'..' after a folder link (the system goes to Work/deep, not the support folder)")
need(WriteGate.clean(support + "/deep/../x.gtree") == WriteGate.clean(P("Work", "deep", "x.gtree")), "'..' is taken after the link, as the system does")
need(!WriteGate.mayWrite(support + "/new/../x.gtree", chosen: chosen, own: own), "'..' in the part that does not exist yet")
// a chosen file reached through a link is the same file
try? fm.createSymbolicLink(atPath: P("WorkLink"), withDestinationPath: P("Work"))
need(WriteGate.mayWrite(P("WorkLink", "Story.gtree"), chosen: chosen, own: own), "a chosen file reached through a link to its folder")
// remembering: newest last, each once, at most 2000
var many = WriteGate.remember([], (0..<2100).map { P("f\($0)") })
many = WriteGate.remember(many, [P("f500")])
need(many.count == 2000 && many.last == WriteGate.clean(P("f500")) && many.filter { $0 == WriteGate.clean(P("f500")) }.count == 1, "remembered list: newest last, each once, 2000 at most")

try? fm.removeItem(atPath: root)
print(failed == 0 ? "PASS: write gate, \(passed) checks" : "FAIL: write gate, \(passed) passed, \(failed) failed")
exit(failed == 0 ? 0 : 1)
