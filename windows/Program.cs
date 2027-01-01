// Grammar Tree — the Windows app: a window with the editor in web\ (WebView2), file dialogs and the clipboard.
// Speaks the same small message protocol as the Mac and Linux shells (see web/js/host.js).
// Built with `./build.sh windows`; CI starts the built app on a Windows machine and checks it (tests/shell_test.py).
//
//   GrammarTree.exe [tree.gtree]             open the app, with that file
//   GrammarTree.exe --file-types on|off      double-clicking a .gtree file opens Grammar Tree (this Windows user only)
//   GrammarTree.exe --check                  exit code 0 when everything the app needs is there, 1 when not
//   GrammarTree.exe --self-test <folder>     used by tests/shell_test.py (SelfTest.cs)
using System.Drawing;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace GrammarTree;

static class Program
{
    [STAThread]
    static int Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        var first = args.Length > 0 ? args[0] : null;
        var second = args.Length > 1 ? args[1] : null;
        if (first == "--check") return Missing() == null ? 0 : 1;
        if (first == "--file-types") return FileTypes.Set(second != "off");
        var test = first == "--self-test" && second != null ? new SelfTest(second) : null;
        var missing = Missing();
        if (missing != null)
        {
            if (test != null) test.Warn(missing);
            else MessageBox.Show(missing, "Grammar Tree", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return 1;
        }
        Application.Run(new MainForm(test == null && first != null ? Path.GetFullPath(first) : null, test));
        return test?.ExitCode ?? 0;
    }

    /// What the app needs and cannot find, in plain words; null when all is well.
    static string? Missing()
    {
        // started from inside the zip, Windows unpacks GrammarTree.exe alone
        if (!File.Exists(Path.Combine(AppContext.BaseDirectory, "web", "index.html")))
            return "The \"web\" folder is missing next to GrammarTree.exe.\n\nIf you opened Grammar Tree from inside the zip file: right-click the zip, choose Extract All, and start GrammarTree.exe from the new folder.";
        try { if (!string.IsNullOrEmpty(CoreWebView2Environment.GetAvailableBrowserVersionString())) return null; }
        catch (WebView2RuntimeNotFoundException) { }
        return "Grammar Tree needs the WebView2 Runtime, a free part of Windows that is missing on this PC.\n\nInstall the \"Evergreen Bootstrapper\" from https://developer.microsoft.com/microsoft-edge/webview2/ and start Grammar Tree again.";
    }
}

sealed class MainForm : Form
{
    readonly WebView2 web = new() { Dock = DockStyle.Fill };
    readonly string? startFile;
    readonly SelfTest? test;
    bool closingOK, asking, edited;

    public MainForm(string? file, SelfTest? test)
    {
        startFile = file;
        this.test = test;
        Text = "Grammar Tree";
        // sizes are for a 100 % display; never larger than the screen, or the title bar could be out of reach
        var room = Screen.PrimaryScreen?.WorkingArea.Size ?? new Size(1280, 820);
        Size Fit(int w, int h) => new(Math.Min(room.Width, w * DeviceDpi / 96), Math.Min(room.Height, h * DeviceDpi / 96));
        MinimumSize = Fit(760, 480);
        Size = Fit(1280, 820);
        StartPosition = FormStartPosition.CenterScreen;
        try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
        RestoreWindow(room);
        Controls.Add(web);
        Load += async (_, _) => await Start();
        FormClosing += OnClosing;
    }

    // Files the person chose (Save and Open dialogs, a file opened with Grammar Tree), kept between runs so a tree
    // opened last week can still be saved back to its own file. Only these, and Grammar Tree's own folder, are written
    // to without a dialog (WriteGate.cs).
    // GRAMMARTREE_DATA puts that folder somewhere else (the tests use a throwaway one).
    static string AppFolder => Environment.GetEnvironmentVariable("GRAMMARTREE_DATA") is { Length: > 0 } d && Path.IsPathFullyQualified(d)
        ? d : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "GrammarTree");
    static string ChosenList => Path.Combine(AppFolder, "chosen-files.txt");
    static List<string>? chosen;
    static List<string> Chosen()
    {
        if (chosen != null) return chosen;
        try { chosen = File.ReadAllLines(ChosenList).Where(l => l.Length > 0).ToList(); } catch (Exception) { chosen = new List<string>(); }
        return chosen;
    }
    static void Chose(IEnumerable<string> paths)
    {
        chosen = null;                              // another open window may have added to the list
        WriteGate.Remember(Chosen(), paths);
        try { Directory.CreateDirectory(AppFolder); File.WriteAllLines(ChosenList, Chosen()); } catch (Exception) { }
    }
    static string[] OwnFolders => new[] { AppFolder };

    // The window's size is kept between launches.
    static string WindowFile => Path.Combine(AppFolder, "window.json");

    void RestoreWindow(Size room)
    {
        try
        {
            var j = JsonNode.Parse(File.ReadAllText(WindowFile))!;
            Size = new Size(Math.Clamp((int)j["width"]!, MinimumSize.Width, room.Width), Math.Clamp((int)j["height"]!, MinimumSize.Height, room.Height));
            if ((bool?)j["maximized"] == true) WindowState = FormWindowState.Maximized;
        }
        catch (Exception) { }   // first launch, or a damaged file
    }

    protected override void OnFormClosed(FormClosedEventArgs e)
    {
        try
        {
            var size = WindowState == FormWindowState.Normal ? Size : RestoreBounds.Size;
            Directory.CreateDirectory(Path.GetDirectoryName(WindowFile)!);
            File.WriteAllText(WindowFile, new JsonObject { ["width"] = size.Width, ["height"] = size.Height, ["maximized"] = WindowState == FormWindowState.Maximized }.ToJsonString());
        }
        catch (Exception) { }   // not worth stopping the app from closing
        base.OnFormClosed(e);
    }

    const string Home = "https://grammartree.example/";   // not a real site: .example names never leave the PC

    async Task Start()
    {
        try
        {
            var env = await CoreWebView2Environment.CreateAsync(null, AppFolder);
            await web.EnsureCoreWebView2Async(env);
        }
        catch (Exception ex)
        {
            Warn("Grammar Tree could not start its window.\n\n" + ex.Message);
            closingOK = true;
            Close();
            return;
        }
        var core = web.CoreWebView2;
        core.SetVirtualHostNameToFolderMapping("grammartree.example", Path.Combine(AppContext.BaseDirectory, "web"), CoreWebView2HostResourceAccessKind.Allow);
        // Ctrl+W / Ctrl+Q in the page call window.close(), which a browser may refuse: ask the window itself instead
        await core.AddScriptToExecuteOnDocumentCreatedAsync("window.GT_HOST = { platform: 'windows' }; window.close = () => window.chrome.webview.postMessage({ cmd: 'close' });");
        core.Settings.AreDefaultContextMenusEnabled = true;
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.AreBrowserAcceleratorKeysEnabled = false;   // Ctrl+R, Ctrl+P… belong to the app, not the browser
        core.WebMessageReceived += OnMessage;
        // the window shows the editor and nothing else
        core.NavigationStarting += (_, e) => { if (!e.Uri.StartsWith(Home, StringComparison.OrdinalIgnoreCase)) e.Cancel = true; };
        core.NewWindowRequested += (_, e) => e.Handled = true;
        // Paste a Tree reads the clipboard when the person asks for it; nothing else is allowed or asked about
        core.PermissionRequested += (_, e) => e.State = e.PermissionKind == CoreWebView2PermissionKind.ClipboardRead ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny;
        core.ProcessFailed += (_, e) => { if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) core.Reload(); };   // the page brings back the last tree
        var toOpen = startFile;
        // opened with Grammar Tree: the person chose this file
        core.NavigationCompleted += (_, _) =>
        {
            if (toOpen != null) OpenPath(toOpen);
            toOpen = null;
            test?.Run(js => core.ExecuteScriptAsync(js));
        };
        core.Navigate(Home + "index.html");
    }

    void Warn(string text)
    {
        if (test != null) test.Warn(text);
        else MessageBox.Show(this, text, "Grammar Tree", MessageBoxButtons.OK, MessageBoxIcon.Warning);
    }

    // The file as text. Anything that is not text is refused: opened with replaced letters, it would be damaged on Save.
    static string ReadText(string path)
    {
        try
        {
            using var r = new StreamReader(path, new System.Text.UTF8Encoding(false, true), detectEncodingFromByteOrderMarks: true);
            return r.ReadToEnd();
        }
        catch (System.Text.DecoderFallbackException) { throw new IOException(Path.GetFileName(path) + " is not a text file Grammar Tree can read."); }
    }

    void Reply(int id, JsonNode? result)
    {
        if (id == 0) return;
        var msg = new JsonObject { ["reply"] = id, ["result"] = result };
        web.CoreWebView2.PostWebMessageAsJson(msg.ToJsonString());
    }

    void OpenPath(string path)
    {
        try
        {
            var args = new JsonArray(Path.GetFileName(path), path, ReadText(path));
            Chose(new[] { path });
            web.CoreWebView2.ExecuteScriptAsync($"GT.openDocument.apply(null, {args.ToJsonString()})");
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            Warn(ex.Message);
        }
    }

    // Replace the file in one step: a failed write (disk full, unplugged drive) leaves the old file as it was.
    static void WriteSafely(string path, byte[] data)
    {
        var full = Path.GetFullPath(path);
        var tmp = Path.Combine(Path.GetDirectoryName(full)!, ".grammar-tree-" + Path.GetRandomFileName() + ".tmp");
        try
        {
            using (var f = new FileStream(tmp, FileMode.CreateNew))
            {
                f.Write(data);
                f.Flush(true);
            }
            if (File.Exists(full)) File.Replace(tmp, full, null);
            else File.Move(tmp, full);
        }
        finally
        {
            if (File.Exists(tmp)) File.Delete(tmp);
        }
    }

    void OnMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        JsonNode? msg;
        try { msg = JsonNode.Parse(e.WebMessageAsJson); } catch { return; }
        // dialogs must not open inside this event: the page stands still until it returns
        if (msg != null) BeginInvoke(() => Answer(msg));
    }

    /// Where to open or save, asked in a dialog; null when cancelled.
    string? Ask(FileDialog d)
    {
        using (d)
            return test != null ? test.Pick(d is SaveFileDialog, d.FileName) : d.ShowDialog(this) == DialogResult.OK ? d.FileName : null;
    }

    void Answer(JsonNode msg)
    {
        var cmd = (string?)msg["cmd"] ?? "";
        var id = (int?)msg["id"] ?? 0;
        try
        {
            switch (cmd)
            {
                case "title":
                    edited = (bool?)msg["edited"] == true;
                    Text = (edited ? "• " : "") + ((string?)msg["name"] ?? "Untitled") + " — Grammar Tree";
                    break;
                case "open":
                {
                    var path = Ask(new OpenFileDialog { Filter = "Grammar Tree (*.gtree)|*.gtree|Bracket text (*.txt)|*.txt|All files|*.*" });
                    if (path == null) { Reply(id, null); break; }
                    var text = ReadText(path);
                    Chose(new[] { path });
                    Reply(id, new JsonObject { ["name"] = Path.GetFileName(path), ["path"] = path, ["text"] = text });
                    break;
                }
                case "save":
                {
                    var text = (string?)msg["text"] ?? "";
                    var path = (string?)msg["path"] ?? "";
                    // straight back to its own file only when the person chose that file (or it is in Grammar Tree's own
                    // folder); any other path: the Save dialog, ready at that place and name, so the person decides
                    if (path.Length == 0 || !WriteGate.MayWrite(path, Chosen(), OwnFolders))
                    {
                        var d = new SaveFileDialog { Filter = "Grammar Tree (*.gtree)|*.gtree", DefaultExt = "gtree", FileName = path.Length > 0 ? Path.GetFileName(path) : (string?)msg["name"] ?? "Untitled.gtree" };
                        var there = Path.IsPathFullyQualified(path) ? Path.GetDirectoryName(path) : null;
                        if (there != null && Directory.Exists(there)) d.InitialDirectory = there;
                        var picked = Ask(d);
                        if (picked == null) { Reply(id, null); break; }
                        path = picked;
                        Chose(new[] { path });
                    }
                    WriteSafely(path, System.Text.Encoding.UTF8.GetBytes(text));
                    Reply(id, new JsonObject { ["name"] = Path.GetFileName(path), ["path"] = path });
                    break;
                }
                case "export":
                {
                    var ext = (string?)msg["ext"] ?? "png";
                    var path = Ask(new SaveFileDialog { Filter = $"{ext.ToUpperInvariant()} file (*.{ext})|*.{ext}", DefaultExt = ext, FileName = (string?)msg["name"] ?? "tree." + ext });
                    if (path == null) { Reply(id, null); break; }
                    WriteSafely(path, Convert.FromBase64String((string?)msg["base64"] ?? ""));
                    Reply(id, new JsonObject { ["path"] = path });
                    break;
                }
                case "copyImage":
                {
                    using var ms = new MemoryStream(Convert.FromBase64String((string?)msg["base64"] ?? ""));
                    using var img = Image.FromStream(ms);
                    var obj = new DataObject();
                    obj.SetImage(new Bitmap(img));
                    ms.Position = 0;
                    obj.SetData("PNG", false, new MemoryStream(ms.ToArray()));
                    Clipboard.SetDataObject(obj, true);
                    Reply(id, true);
                    break;
                }
                case "close":
                    Close();
                    break;
                case "testDone":
                    test?.Done(msg["report"]);
                    break;
            }
        }
        catch (Exception ex)
        {
            Warn(ex.Message);
            Reply(id, null);
        }
    }

    async void OnClosing(object? sender, FormClosingEventArgs e)
    {
        if (closingOK || web.CoreWebView2 == null) return;
        // Windows is shutting down: holding it up is only right when there is something to lose
        if (e.CloseReason == CloseReason.WindowsShutDown && !edited) return;
        e.Cancel = true;
        if (asking) return;
        asking = true;
        try { if (!await MayClose()) return; }
        catch (Exception) { }                       // the page is gone, so there is nothing to ask it
        finally { asking = false; }
        closingOK = true;
        Close();
    }

    /// True when there is nothing to lose, or the person saved or chose not to.
    async Task<bool> MayClose()
    {
        var core = web.CoreWebView2;
        if (await core.ExecuteScriptAsync("GT.isDirty()") != "true") return true;
        var r = test?.AnswerUnsaved(() => BeginInvoke(Close)) ?? MessageBox.Show(this, "Save the changes to this tree before closing?", "Grammar Tree", MessageBoxButtons.YesNoCancel, MessageBoxIcon.Question);
        if (r != DialogResult.Yes) return r == DialogResult.No;
        // GT.saveThen() returns a promise; poll for its answer through a global
        await core.ExecuteScriptAsync("window.__gtSaved = undefined; GT.saveThen().then(v => window.__gtSaved = !!v, () => window.__gtSaved = false)");
        while (true)
        {
            await Task.Delay(100);
            var v = await core.ExecuteScriptAsync("window.__gtSaved === undefined ? null : window.__gtSaved");
            if (v != "null") return v == "true";
        }
    }
}
