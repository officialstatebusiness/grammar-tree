// The desktop apps' rule (the owner's yes, 26 Dec): the page may have a file written only where the person chose it,
// in a Save or Open panel or by opening the file from the Finder, or inside Grammar Tree's own support folder.
// Foundation only, so tests/writegate (run in CI on Linux) checks the same code the app uses.
import Foundation
#if canImport(Darwin)
import Darwin
#elseif canImport(Glibc)
import Glibc
#endif

enum WriteGate {
    /// The real path the system would write to, so nothing slips around a folder: the deepest part that exists is
    /// resolved by the system itself (every link followed, "." and ".." as the system takes them, after the links),
    /// and the part that does not exist yet is added as it is. A "." or ".." in that part, or a path that cannot be
    /// resolved, gives "", which is never a chosen file and never inside a folder.
    static func clean(_ path: String) -> String {
        guard path.hasPrefix("/") else { return "" }
        var head = path, tail: [String] = []
        while true {
            if let r = realpath(head, nil) {
                defer { free(r) }
                let base = String(cString: r)
                if tail.contains(where: { $0 == "." || $0 == ".." }) { return "" }
                let rest = tail.reversed().filter { !$0.isEmpty }
                return rest.isEmpty ? base : (base == "/" ? "" : base) + "/" + rest.joined(separator: "/")
            }
            if head == "/" || head.isEmpty { return "" }
            tail.append((head as NSString).lastPathComponent)
            head = (head as NSString).deletingLastPathComponent
        }
    }

    static func within(_ path: String, _ folder: String) -> Bool {
        let p = clean(path), f = clean(folder)
        return !p.isEmpty && !f.isEmpty && f != "/" && (p == f || p.hasPrefix(f + "/"))
    }

    /// A file: one the person chose (as it was chosen), or one inside an own folder (not the folder itself).
    static func mayWrite(_ path: String, chosen: Set<String>, own: [String]) -> Bool {
        guard path.hasPrefix("/") else { return false }
        let p = clean(path)
        guard !p.isEmpty else { return false }
        return chosen.contains(p) || own.contains { within(p, $0) && p != clean($0) }
    }

    /// The chosen files, newest last, each once, at most `keep`.
    static func remember(_ list: [String], _ paths: [String], keep: Int = 2000) -> [String] {
        var out = list
        for raw in paths where raw.hasPrefix("/") {
            let p = clean(raw)
            if p.isEmpty { continue }
            out.removeAll { $0 == p }
            out.append(p)
        }
        return Array(out.suffix(keep))
    }
}
