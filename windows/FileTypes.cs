// Double-clicking a .gtree file opens Grammar Tree: only after the person asks for it (the two .cmd files in the
// download), only for this Windows user, and it can be taken back. Nothing outside HKEY_CURRENT_USER is touched.
using System.Runtime.InteropServices;
using Microsoft.Win32;
using System.Windows.Forms;

namespace GrammarTree;

static class FileTypes
{
    const string Kind = "GrammarTree.Document", Classes = @"Software\Classes\";

    [DllImport("shell32.dll")]
    static extern void SHChangeNotify(int what, uint flags, IntPtr a, IntPtr b);

    public static int Set(bool on)
    {
        try
        {
            if (on)
            {
                using (var k = Registry.CurrentUser.CreateSubKey(Classes + Kind)) k.SetValue("", "Grammar Tree");
                using (var k = Registry.CurrentUser.CreateSubKey(Classes + Kind + @"\DefaultIcon")) k.SetValue("", $"\"{Application.ExecutablePath}\",0");
                using (var k = Registry.CurrentUser.CreateSubKey(Classes + Kind + @"\shell\open\command")) k.SetValue("", $"\"{Application.ExecutablePath}\" \"%1\"");
                using (var k = Registry.CurrentUser.CreateSubKey(Classes + ".gtree")) k.SetValue("", Kind);
            }
            else
            {
                Registry.CurrentUser.DeleteSubKeyTree(Classes + Kind, false);
                using var k = Registry.CurrentUser.OpenSubKey(Classes + ".gtree", true);
                if (k?.GetValue("") as string == Kind) k.DeleteValue("");
            }
            SHChangeNotify(0x08000000, 0, IntPtr.Zero, IntPtr.Zero);   // SHCNE_ASSOCCHANGED: Explorer looks again
            return 0;
        }
        catch (Exception ex) when (ex is UnauthorizedAccessException or System.Security.SecurityException or IOException) { return 1; }
    }
}
