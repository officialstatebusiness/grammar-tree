// dotnet run (from windows/tests): the page may have a file written only where the person chose it, or
// inside Grammar Tree's own folder. Paths are built for the system the checks run on.
using GrammarTree;

var root = Path.Combine(Path.GetTempPath(), "gt-gate-" + Guid.NewGuid().ToString("N"));
string P(params string[] parts) => Path.Combine(new[] { root }.Concat(parts).ToArray());
var own = new[] { P("AppData", "GrammarTree") };
var chosen = WriteGate.Remember(new List<string>(), new[] { P("Work", "Story.gtree"), "relative.gtree", "" });
int failed = 0, passed = 0;
void Need(bool ok, string what) { if (ok) passed++; else { failed++; Console.WriteLine("FAIL " + what); } }

Need(chosen.Count == 1, "only full paths are remembered");
Need(WriteGate.MayWrite(P("Work", "Story.gtree"), chosen, own), "a chosen file");
Need(WriteGate.MayWrite(P("Work", ".", "Story.gtree"), chosen, own), "a chosen file, spelled another way");
Need(WriteGate.MayWrite(P("AppData", "GrammarTree", "New.gtree"), chosen, own), "a file in the own folder");
Need(WriteGate.MayWrite(P("AppData", "GrammarTree", "copies", "a.json"), chosen, own), "a file deeper in the own folder");
Need(WriteGate.MayFill(P("AppData", "GrammarTree"), own), "saving into the own folder with no dialog");
Need(!WriteGate.MayWrite(P("Work", "Other.gtree"), chosen, own), "another file beside a chosen one");
Need(!WriteGate.MayWrite(P("AppData", "GrammarTree", "..", "Secrets.txt"), chosen, own), "'..' out of the own folder");
Need(!WriteGate.MayWrite(P("AppData", "GrammarTree 2", "a.gtree"), chosen, own), "a folder whose name only starts the same");
Need(!WriteGate.MayWrite(P("AppData", "GrammarTree"), chosen, own), "the own folder itself");
Need(!WriteGate.MayWrite("Story.gtree", chosen, own), "a relative path");
Need(!WriteGate.MayWrite(P(".profile"), chosen, own), "a file in the home folder");
Need(!WriteGate.MayWrite(null, chosen, own), "no path");
Need(!WriteGate.MayFill(P("Desktop"), own), "the Desktop with no dialog");
Need(!WriteGate.MayFill(P("Documents"), own), "Documents with no dialog");
Need(!WriteGate.MayFill(Path.GetPathRoot(root), new[] { Path.GetPathRoot(root) }), "a whole drive is never an own folder");
// links inside an own folder that lead out of it do not count as inside (a folder link to a new file and to an
// existing one, a file link, a link that leads nowhere); a chosen file reached through a link to its folder is the same
Directory.CreateDirectory(own[0]); Directory.CreateDirectory(P("Work"));
File.WriteAllText(P("Work", "Secret.txt"), "x");
Directory.CreateSymbolicLink(P("AppData", "GrammarTree", "out"), P("Work"));
File.CreateSymbolicLink(P("AppData", "GrammarTree", "notes.gtree"), P("Work", "Secret.txt"));
File.CreateSymbolicLink(P("AppData", "GrammarTree", "gone.gtree"), P("nowhere", "x"));
Directory.CreateSymbolicLink(P("WorkLink"), P("Work"));
Need(!WriteGate.MayWrite(P("AppData", "GrammarTree", "out", "x.gtree"), chosen, own), "a folder link out of the own folder, to a new file");
Need(!WriteGate.MayWrite(P("AppData", "GrammarTree", "out", "Secret.txt"), chosen, own), "a folder link out of the own folder, to a file that is there");
Need(!WriteGate.MayWrite(P("AppData", "GrammarTree", "notes.gtree"), chosen, own), "a file link out of the own folder");
Need(!WriteGate.MayWrite(P("AppData", "GrammarTree", "gone.gtree"), chosen, own), "a link that leads nowhere");
Need(!WriteGate.MayFill(P("AppData", "GrammarTree", "out"), own), "saving with no dialog into a folder link that leads out");
Need(WriteGate.MayWrite(P("WorkLink", "Story.gtree"), chosen, own), "a chosen file reached through a link to its folder");
Need(WriteGate.Clean(P("AppData", "GrammarTree", "out", "x.gtree")) == WriteGate.Clean(P("Work", "x.gtree")), "a link is followed to where it really leads");
// a link whose destination goes through more links: every one of them is followed
Directory.CreateDirectory(P("Work", "mid", "deep"));
Directory.CreateSymbolicLink(P("AppData", "GrammarTree", "c"), P("Work"));
Directory.CreateSymbolicLink(P("AppData", "GrammarTree", "b"), P("AppData", "GrammarTree", "c", "mid"));
Directory.CreateSymbolicLink(P("AppData", "GrammarTree", "a"), P("AppData", "GrammarTree", "b", "deep"));
Need(!WriteGate.MayWrite(P("AppData", "GrammarTree", "a", "x.gtree"), chosen, own), "links leading on through more links out of the own folder");
try { Directory.Delete(root, true); } catch { }

// remembering: newest last, no doubles, at most 2000
var many = WriteGate.Remember(new List<string>(), Enumerable.Range(0, 2100).Select(i => P("f" + i)));
WriteGate.Remember(many, new[] { P("f500") });
Need(many.Count == 2000 && many[^1] == WriteGate.Clean(P("f500")) && many.Count(x => x == WriteGate.Clean(P("f500"))) == 1, "remembered list: newest last, no doubles, 2000 at most");

Console.WriteLine(failed == 0 ? $"PASS: write gate, {passed} checks" : $"FAIL: write gate, {passed} passed, {failed} failed");
return failed == 0 ? 0 : 1;
