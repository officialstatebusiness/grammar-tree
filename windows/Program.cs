// Grammar Tree — the Windows app: a window with the editor in web\ (WebView2), file dialogs and the clipboard.
// Speaks the same small message protocol as the Mac and Linux shells (see web/js/host.js).
// Built on a Mac with `./build.sh windows`; it has not yet been run on a real Windows PC.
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
    static void Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        Application.Run(new MainForm(args.Length > 0 ? args[0] : null));
    }
}

sealed class MainForm : Form
{
    readonly WebView2 web = new() { Dock = DockStyle.Fill };
    readonly string? startFile;
    bool closingOK;

    public MainForm(string? file)
    {
        startFile = file;
        Text = "Grammar Tree";
        Size = new Size(1280, 820);
        MinimumSize = new Size(760, 480);
        StartPosition = FormStartPosition.CenterScreen;
        try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
        RestoreWindow();
        Controls.Add(web);
        Load += async (_, _) => await Start();
        FormClosing += OnClosing;
    }

    // Files the person chose (Save and Open dialogs, a file opened with Grammar Tree), kept between runs so a tree
    // opened last week can still be saved back to its own file. Only these, and Grammar Tree's own folder, are written
    // to without a dialog (WriteGate.cs).
    static string AppFolder => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "GrammarTree");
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
        WriteGate.Remember(Chosen(), paths);
        try { Directory.CreateDirectory(AppFolder); File.WriteAllLines(ChosenList, Chosen()); } catch (Exception) { }
    }
    static string[] OwnFolders => new[] { AppFolder };

    // The window's size is kept between launches.
    static string WindowFile => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "GrammarTree", "window.json");

    void RestoreWindow()
    {
        try
        {
            var j = JsonNode.Parse(File.ReadAllText(WindowFile))!;
            Size = new Size(Math.Max(MinimumSize.Width, (int)j["width"]!), Math.Max(MinimumSize.Height, (int)j["height"]!));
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

    async Task Start()
    {
        var data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "GrammarTree");
        var env = await CoreWebView2Environment.CreateAsync(null, data);
        await web.EnsureCoreWebView2Async(env);
        var core = web.CoreWebView2;
        var webDir = Path.Combine(AppContext.BaseDirectory, "web");
        core.SetVirtualHostNameToFolderMapping("grammartree.local", webDir, CoreWebView2HostResourceAccessKind.Allow);
        await core.AddScriptToExecuteOnDocumentCreatedAsync("window.GT_HOST = { platform: 'windows' };");
        core.Settings.AreDefaultContextMenusEnabled = true;
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.AreBrowserAcceleratorKeysEnabled = false;   // Ctrl+R, Ctrl+P… belong to the app, not the browser
        core.WebMessageReceived += OnMessage;
        core.WindowCloseRequested += (_, _) => Close();   // Ctrl+W / Ctrl+Q in the page; asks about unsaved changes
        var toOpen = startFile;
        // opened with Grammar Tree: the person chose this file
        core.NavigationCompleted += (_, _) => { if (toOpen != null && File.Exists(toOpen)) { Chose(new[] { toOpen }); OpenPath(toOpen); } toOpen = null; };
        core.Navigate("https://grammartree.local/index.html");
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
            var args = new JsonArray(Path.GetFileName(path), path, File.ReadAllText(path));
            web.CoreWebView2.ExecuteScriptAsync($"GT.openDocument.apply(null, {args.ToJsonString()})");
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            MessageBox.Show(this, ex.Message, "Grammar Tree", MessageBoxButtons.OK, MessageBoxIcon.Warning);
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
        if (msg == null) return;
        var cmd = (string?)msg["cmd"] ?? "";
        var id = (int?)msg["id"] ?? 0;
        try
        {
            switch (cmd)
            {
                case "title":
                    Text = ((bool?)msg["edited"] == true ? "• " : "") + ((string?)msg["name"] ?? "Untitled") + " — Grammar Tree";
                    break;
                case "open":
                {
                    using var d = new OpenFileDialog { Filter = "Grammar Tree (*.gtree)|*.gtree|Bracket text (*.txt)|*.txt|All files|*.*" };
                    if (d.ShowDialog(this) != DialogResult.OK) { Reply(id, null); break; }
                    Chose(new[] { d.FileName });
                    Reply(id, new JsonObject { ["name"] = Path.GetFileName(d.FileName), ["path"] = d.FileName, ["text"] = File.ReadAllText(d.FileName) });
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
                        using var d = new SaveFileDialog { Filter = "Grammar Tree (*.gtree)|*.gtree", FileName = path.Length > 0 ? Path.GetFileName(path) : (string?)msg["name"] ?? "Untitled.gtree" };
                        var there = Path.IsPathFullyQualified(path) ? Path.GetDirectoryName(path) : null;
                        if (there != null && Directory.Exists(there)) d.InitialDirectory = there;
                        if (d.ShowDialog(this) != DialogResult.OK) { Reply(id, null); break; }
                        path = d.FileName;
                        Chose(new[] { path });
                    }
                    WriteSafely(path, System.Text.Encoding.UTF8.GetBytes(text));
                    Reply(id, new JsonObject { ["name"] = Path.GetFileName(path), ["path"] = path });
                    break;
                }
                case "export":
                {
                    var ext = (string?)msg["ext"] ?? "png";
                    using var d = new SaveFileDialog { Filter = $"{ext.ToUpperInvariant()} file (*.{ext})|*.{ext}", FileName = (string?)msg["name"] ?? "tree." + ext };
                    if (d.ShowDialog(this) != DialogResult.OK) { Reply(id, null); break; }
                    WriteSafely(d.FileName, Convert.FromBase64String((string?)msg["base64"] ?? ""));
                    Reply(id, new JsonObject { ["path"] = d.FileName });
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
            }
        }
        catch (Exception ex)
        {
            MessageBox.Show(this, ex.Message, "Grammar Tree", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            Reply(id, null);
        }
    }

    async void OnClosing(object? sender, FormClosingEventArgs e)
    {
        if (closingOK || web.CoreWebView2 == null) return;
        e.Cancel = true;
        var dirty = await web.CoreWebView2.ExecuteScriptAsync("GT.isDirty()");
        if (dirty != "true") { closingOK = true; Close(); return; }
        var r = MessageBox.Show(this, "Save the changes to this tree before closing?", "Grammar Tree", MessageBoxButtons.YesNoCancel, MessageBoxIcon.Question);
        if (r == DialogResult.Cancel) return;
        if (r == DialogResult.Yes)
        {
            // GT.saveThen() returns a promise; poll for its answer through a global
            await web.CoreWebView2.ExecuteScriptAsync("window.__gtSaved = undefined; GT.saveThen().then(v => window.__gtSaved = v)");
            string v = "null";
            while (v == "null" && !IsDisposed) { await Task.Delay(100); v = await web.CoreWebView2.ExecuteScriptAsync("window.__gtSaved === undefined ? null : window.__gtSaved"); }
            if (v != "true") return;
        }
        closingOK = true;
        Close();
    }
}
