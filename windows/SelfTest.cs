// Grammar Tree --self-test <folder>: the real window, page and file code, with the dialogs answered from <folder>
// instead of by a person. tests/shell_test.py prepares the folder, starts the app and checks what it left there.
//   open-me.gtree   what the Open dialog "picks"        steps.js       run in the page once it has loaded
//   saved\          where the Save dialog "saves"       report.json    what steps.js found
//   asked.txt       every "save the changes?" question  warnings.txt   every message box
using System.Text.Json.Nodes;
using System.Windows.Forms;

namespace GrammarTree;

sealed class SelfTest
{
    readonly string folder;
    bool started;
    int asked;
    public int ExitCode { get; private set; } = 1;

    public SelfTest(string folder) => this.folder = Path.GetFullPath(folder);

    public void Run(Func<string, Task> js)
    {
        if (started) return;
        started = true;
        js(File.ReadAllText(Path.Combine(folder, "steps.js")));
    }
    public string Pick(bool save, string name) => save ? Path.Combine(folder, "saved", Path.GetFileName(name)) : Path.Combine(folder, "open-me.gtree");
    public void Warn(string text) => File.AppendAllText(Path.Combine(folder, "warnings.txt"), text + "\n");

    /// The first time "Cancel" (the window must stay, and closes again by itself), then "Save".
    public DialogResult AnswerUnsaved(Action closeAgain)
    {
        File.AppendAllText(Path.Combine(folder, "asked.txt"), (asked == 0 ? "cancel" : "save") + "\n");
        if (asked++ > 0) return DialogResult.Yes;
        var t = new System.Windows.Forms.Timer { Interval = 500 };
        t.Tick += (_, _) => { t.Dispose(); closeAgain(); };
        t.Start();
        return DialogResult.Cancel;
    }

    public void Done(JsonNode? report)
    {
        File.WriteAllText(Path.Combine(folder, "report.json"), report?.ToJsonString() ?? "{}");
        ExitCode = (bool?)report?["ok"] == true ? 0 : 1;
    }
}
