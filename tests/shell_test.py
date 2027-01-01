"""Starts the built Windows or Linux app for real and checks it. CI runs this; it needs a screen
(Linux: xvfb-run, a window manager, xdotool, wmctrl and ImageMagick).

  python3 tests/shell_test.py <unpacked app folder> <folder for screenshots> [--file-types]

  1. self-test: open, edit, save, save as, every export, copy, and closing with unsaved changes, through the real
     window, page and file code. Only the dialogs themselves are answered by the app instead of a person.
  2. normal start with a file: the title seen from outside, a screenshot that is not blank, and closing.
  3. --file-types: installs the .gtree file type, opens a file the way a double-click does, and takes it away again.
     On Linux this runs install.sh in a throwaway home. On Windows it writes to this user's registry: for CI only.
"""
import json
import os
import pathlib
import shutil
import signal
import struct
import subprocess
import sys
import tempfile
import time

WINDOWS = os.name == "nt"
ROOT = pathlib.Path(__file__).resolve().parent.parent
WAIT = 90


def ok(condition, what):
    print(("ok    " if condition else "FAIL  ") + what, flush=True)
    if not condition:
        raise AssertionError(what)


def until(what, test, seconds=WAIT):
    end = time.time() + seconds
    while time.time() < end:
        if test():
            return ok(True, what)
        time.sleep(0.3)
    ok(False, "%s (waited %d s)" % (what, seconds))


# ---- windows on the screen, seen from outside the app
def out(*cmd):
    return subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=30).stdout.decode("utf-8", "replace")


def titles():
    """{window: title} of the Grammar Tree windows on the screen."""
    found = {}
    if WINDOWS:
        import ctypes
        from ctypes import wintypes
        user = ctypes.windll.user32

        @ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
        def each(hwnd, _):
            if user.IsWindowVisible(wintypes.HWND(hwnd)):
                text = ctypes.create_unicode_buffer(500)
                user.GetWindowTextW(wintypes.HWND(hwnd), text, 500)
                found[hwnd] = text.value
            return True
        user.EnumWindows(each, 0)
    else:
        for w in out("xdotool", "search", "--onlyvisible", "--name", "Grammar Tree").split():
            found[w] = out("xdotool", "getwindowname", w).strip()
    return {w: t for w, t in found.items() if t.endswith("Grammar Tree")}


def window(name):
    return next((w for w, t in titles().items() if t == name + " \u2014 Grammar Tree"), None)


def close(w):
    if WINDOWS:
        import ctypes
        from ctypes import wintypes
        ctypes.windll.user32.PostMessageW(wintypes.HWND(w), 0x10, 0, 0)      # WM_CLOSE, as the close button does
    else:
        out("wmctrl", "-i", "-c", w if w.startswith("0x") else hex(int(w)))    # what a window manager's close button does


SHOT = r"""
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
$i = New-Object System.Drawing.Bitmap $b.Width, $b.Height
[System.Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
$i.Save($env:SHOT_PNG, [System.Drawing.Imaging.ImageFormat]::Png)
$i.Save($env:SHOT_BMP, [System.Drawing.Imaging.ImageFormat]::Bmp)
"""


def screenshot(png, w=None):
    """Keep a picture of the screen; returns how many colours are in the middle of window w (the whole screen without w)."""
    with tempfile.TemporaryDirectory() as tmp:
        bmp = os.path.join(tmp, "shot.bmp")
        box = None
        if WINDOWS:
            env = dict(os.environ, SHOT_PNG=str(png), SHOT_BMP=bmp)
            subprocess.run(["powershell", "-NoProfile", "-Command", SHOT], env=env, check=True, timeout=60)
            if w:
                import ctypes
                from ctypes import wintypes
                r = wintypes.RECT()
                ctypes.windll.user32.GetWindowRect(wintypes.HWND(w), ctypes.byref(r))
                box = r.left, r.top, r.right, r.bottom
        else:
            subprocess.run(["import", "-window", "root", str(png)], check=True, timeout=60)
            subprocess.run(["convert", str(png), "-type", "TrueColor", "BMP3:" + bmp], check=True, timeout=60)
            if w:
                g = dict(line.split("=") for line in out("xdotool", "getwindowgeometry", "--shell", w).split())
                x, y = int(g["X"]), int(g["Y"])
                box = x, y, x + int(g["WIDTH"]), y + int(g["HEIGHT"])
        with open(bmp, "rb") as f:
            return colours(f.read(), box)


def colours(bmp, box=None):
    """Different colours in the middle three quarters of the box (left, top, right, bottom) of a BMP picture."""
    start, = struct.unpack_from("<I", bmp, 10)
    width, height, _, bits = struct.unpack_from("<iiHH", bmp, 18)
    step, row = bits // 8, (width * bits + 31) // 32 * 4
    left, top, right, bottom = box or (0, 0, width, abs(height))
    dx, dy = (right - left) // 8, (bottom - top) // 8
    found = set()
    for y in range(max(0, top + dy), min(abs(height), bottom - dy)):
        at = start + (height - 1 - y if height > 0 else y) * row
        found.update(bmp[at + x * step:at + x * step + 3] for x in range(max(0, left + dx), min(width, right - dx)))
    return len(found)


# ---- the checks
class Test:
    def __init__(self, app, shots, tmp):
        self.app, self.shots, self.tmp = pathlib.Path(app).resolve(), pathlib.Path(shots).resolve(), pathlib.Path(tmp)
        self.running = []
        self.env = dict(os.environ, GRAMMARTREE_DATA=str(self.tmp / "app data"))
        self.command = [str(self.app / "GrammarTree.exe")] if WINDOWS else ["/usr/bin/python3", str(self.app / "grammartree.py")]

    def start(self, *args):
        # a group of its own on Linux, so that a failed run can be ended together with its web processes
        p = subprocess.Popen(self.command + [str(a) for a in args], env=self.env, cwd=str(self.tmp), start_new_session=not WINDOWS)
        self.running.append(p)
        return p

    def ends_with(self, p, code, what):
        try:
            got = p.wait(WAIT)
        except subprocess.TimeoutExpired:
            got = "still running after %d s" % WAIT
        ok(got == code, "%s (exit code %s)" % (what, got))

    def stop_all(self):
        for p in self.running:
            if p.poll() is None:
                if WINDOWS:
                    subprocess.run(["taskkill", "/F", "/T", "/PID", str(p.pid)], stdout=subprocess.DEVNULL)
                else:
                    os.killpg(p.pid, signal.SIGKILL)

    def complete(self):
        self.ends_with(self.start("--check"), 0, "--check finds everything the app needs")
        if WINDOWS:
            alone = self.tmp / "alone"
            alone.mkdir()
            shutil.copy(str(self.app / "GrammarTree.exe"), str(alone))
            p = subprocess.Popen([str(alone / "GrammarTree.exe"), "--check"], env=self.env)
            self.running.append(p)
            self.ends_with(p, 1, "--check notices a missing web folder")

    def self_test(self):
        d = self.tmp / "self test #1"
        (d / "saved").mkdir(parents=True)
        shutil.copy(str(ROOT / "samples" / "example-1.gtree"), str(d / "open-me.gtree"))
        shutil.copy(str(ROOT / "tests" / "shell_steps.js"), str(d / "steps.js"))
        p = self.start("--self-test", d)
        try:
            p.wait(WAIT)
        except subprocess.TimeoutExpired:
            pass
        text = lambda name: (d / name).read_text(encoding="utf-8") if (d / name).exists() else ""
        report = json.loads(text("report.json") or "{}")
        for what, good in report.get("checks", {}).items():
            print(("ok      " if good else "FAIL    ") + what)
        if report.get("error") or text("warnings.txt"):
            print(report.get("error"), text("warnings.txt"))
        ok(report.get("ok") is True, "the page loaded and every step in it worked")
        ok(text("warnings.txt") == "", "no message box was shown")
        self.ends_with(p, 0, "the self-test ended by itself")
        ok(text("asked.txt").split() == ["cancel", "save"], "closing asked about unsaved changes; Cancel kept the window, Save closed it")
        tree = lambda name: json.loads(text(name))["text"]
        ok("mouse" in tree("open-me.gtree") and "C\u2032" in tree("open-me.gtree"), "Save wrote the opened file, with its special letters")
        ok("frog" in tree("saved/open-me.gtree"), "Save while closing wrote the newest changes")
        ok(text("saved/not-chosen.gtree") == "x" and not (d / "not-chosen.gtree").exists(), "nothing was written where nobody chose")
        ok((d / "saved/open-me.png").read_bytes()[:8] == b"\x89PNG\r\n\x1a\n" and (d / "saved/open-me.png").stat().st_size > 5000, "PNG export")
        ok((d / "saved/open-me.pdf").read_bytes()[:5] == b"%PDF-", "PDF export")
        ok("<svg" in text("saved/open-me.svg") and "mouse" in text("saved/open-me.svg"), "SVG export")
        ok("forest" in text("saved/open-me.tex"), "LaTeX export")
        ok(sorted(f.name for f in (d / "saved").iterdir()) == ["not-chosen.gtree", "open-me.gtree", "open-me.pdf", "open-me.png", "open-me.svg", "open-me.tex"],
           "no half-written files were left behind")
        ok((self.tmp / "app data" / "window.json").exists(), "the app kept its settings in the throwaway folder")

    def sample(self, n, name):
        f = self.tmp / (name + ".gtree")
        shutil.copy(str(ROOT / "samples" / ("example-%d.gtree" % n)), str(f))
        return f

    def normal_start(self):
        first, second = self.sample(1, "my tree #1"), self.sample(2, "second tree")
        p = self.start(first.name)              # a name without its folder, as typed in a terminal
        until("a normal start shows the file's name in the title", lambda: window("my tree #1"))
        time.sleep(2)
        seen = screenshot(self.shots / ("windows.png" if WINDOWS else "linux.png"), window("my tree #1"))
        ok(seen >= 20, "the window is not blank (%d colours)" % seen)
        if not WINDOWS:
            self.ends_with(self.start(second), 0, "starting the app again hands over to the open window")
            until("which now shows the second file", lambda: window("second tree"))
            ok(len(titles()) == 1, "there is one window")
            first = second
        close(window(first.stem))
        self.ends_with(p, 0, "closing a tree without changes ends the app")

    def file_types(self):
        f = self.sample(3, "double click")
        if WINDOWS:
            self.ends_with(self.start("--file-types", "on"), 0, "--file-types on")
            try:
                os.environ["GRAMMARTREE_DATA"] = self.env["GRAMMARTREE_DATA"]
                os.startfile(str(f))
                until("opening a .gtree file starts Grammar Tree with it", lambda: window("double click"))
                close(window("double click"))
                until("and it closes", lambda: not titles())
            finally:
                self.ends_with(self.start("--file-types", "off"), 0, "--file-types off")
            import winreg
            try:
                winreg.CloseKey(winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Classes\GrammarTree.Document"))
                left = True
            except FileNotFoundError:
                left = False
            ok(not left, "nothing is left in the registry")
            return
        home = self.tmp / "home folder"
        home.mkdir()
        env = {k: v for k, v in os.environ.items() if not k.startswith("XDG_") or k == "XDG_RUNTIME_DIR"}
        env["HOME"] = str(home)
        run = lambda *c: subprocess.run([str(x) for x in c], env=env, timeout=WAIT).returncode
        ok(run("sh", self.app / "install.sh") == 0, "install.sh")
        ok(run("gio", "open", f) == 0, "opening a .gtree file, as the file manager does")
        until("starts Grammar Tree with it", lambda: window("double click"))
        close(window("double click"))
        until("and it closes", lambda: not titles())
        data = home / ".local/share/grammar-tree"
        ok(run("sh", self.app / "install.sh") == 0 and (data / "window.json").exists(), "installing again keeps the app's data")
        ok(run("sh", self.app / "install.sh", "--remove") == 0, "install.sh --remove")
        ok((data / "window.json").exists() and not (data / "app").exists() and not (home / ".local/bin/grammar-tree").is_symlink(),
           "removes the app and keeps the data")


def main(app, shots, *options):
    os.makedirs(shots, exist_ok=True)
    tmp = tempfile.mkdtemp(prefix="grammar-tree-test-")
    t = Test(app, shots, tmp)
    try:
        t.complete()
        t.self_test()
        t.normal_start()
        if "--file-types" in options:
            t.file_types()
        print("all passed")
        return 0
    except Exception as e:
        print("FAILED: %s: %s" % (type(e).__name__, e), flush=True)
        try:
            print("windows on the screen:", titles())
            screenshot(pathlib.Path(shots).resolve() / "failure.png")
        except Exception as e2:
            print("no screenshot:", e2)
        return 1
    finally:
        t.stop_all()
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    sys.exit(main(*sys.argv[1:]))
