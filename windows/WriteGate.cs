#nullable disable
// The desktop apps' rule (the owner's yes, 26 Dec): the page may have a file written only where the person chose it
// (a Save or Open dialog, or opening the file with Grammar Tree), or inside Grammar Tree's own folder. The same rule
// as EPIC PDF's WriteGate.cs. Plain C#, so tests/ checks it on any system.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;

namespace GrammarTree;

public static class WriteGate
{
    static StringComparison Cmp => OperatingSystem.IsWindows() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal;

    /// The real path a write would reach, so nothing slips around a folder: the full path ("." and ".." taken out by
    /// text, as Windows itself does), then every part that exists followed through its link (a symbolic link or a
    /// junction) to where it really leads. A link that leads nowhere gives "", which is never allowed.
    public static string Clean(string path) => Clean(path, 0);

    static string Clean(string path, int depth)
    {
        if (depth > 40 || string.IsNullOrEmpty(path) || !Path.IsPathFullyQualified(path)) return "";   // 40: links in a circle
        var full = Path.GetFullPath(path);
        var root = Path.GetPathRoot(full) ?? "";
        var cur = root;
        var parts = full.Substring(root.Length).Split(new[] { Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar }, StringSplitOptions.RemoveEmptyEntries);
        bool beyond = false;                       // past the last part that exists: nothing further can be a link
        for (int i = 0; i < parts.Length; i++)
        {
            var next = Path.Combine(cur, parts[i]);
            if (!beyond)
            {
                FileSystemInfo info = Directory.Exists(next) ? new DirectoryInfo(next) : new FileInfo(next);
                if (info.LinkTarget != null)
                {
                    FileSystemInfo target;
                    try { target = info.ResolveLinkTarget(returnFinalTarget: true); } catch (IOException) { return ""; }
                    if (target == null || !target.Exists) return "";
                    next = Clean(Path.GetFullPath(target.FullName), depth + 1);   // the destination may go through links too
                    if (next.Length == 0) return "";
                }
                else if (!info.Exists) beyond = true;
            }
            cur = next;
        }
        return cur.Length > root.Length ? cur.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar) : cur;
    }

    public static bool Same(string a, string b) => string.Equals(Clean(a), Clean(b), Cmp);

    public static bool Within(string path, string folder)
    {
        var p = Clean(path); var f = Clean(folder);
        if (p.Length == 0 || f.Length == 0 || Path.GetPathRoot(f) == f + Path.DirectorySeparatorChar || f == Path.GetPathRoot(f)) return false;   // never a whole drive
        return string.Equals(p, f, Cmp) || p.StartsWith(f + Path.DirectorySeparatorChar, Cmp);
    }

    /// A file: one the person chose (as it was chosen), or one inside an own folder (not the folder itself).
    public static bool MayWrite(string path, ICollection<string> chosen, IEnumerable<string> own)
    {
        if (string.IsNullOrEmpty(path) || !Path.IsPathFullyQualified(path)) return false;
        var p = Clean(path);
        if (p.Length == 0) return false;
        return chosen.Any(c => string.Equals(c, p, Cmp)) || own.Any(f => Within(p, f) && !Same(p, f));
    }

    /// A folder to put a new file in with no dialog: only an own folder or one inside it.
    public static bool MayFill(string folder, IEnumerable<string> own) =>
        !string.IsNullOrEmpty(folder) && Path.IsPathFullyQualified(folder) && own.Any(f => Within(folder, f));

    /// The chosen files, kept between runs in the app's own folder (newest last, at most 2000).
    public static List<string> Remember(List<string> chosen, IEnumerable<string> paths)
    {
        foreach (var raw in paths)
        {
            if (string.IsNullOrEmpty(raw) || !Path.IsPathFullyQualified(raw)) continue;
            var p = Clean(raw);
            if (p.Length == 0) continue;
            chosen.RemoveAll(c => string.Equals(c, p, Cmp));
            chosen.Add(p);
        }
        if (chosen.Count > 2000) chosen.RemoveRange(0, chosen.Count - 2000);
        return chosen;
    }
}
