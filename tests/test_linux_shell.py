"""The Linux shell's own decisions (where to write, what to ask, when to close) and install.sh, with stand-ins for
GTK and WebKitGTK, so it runs anywhere. tests/shell_test.py starts the real thing on a Linux machine."""
import base64
import contextlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

LINUX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "linux")
sys.dont_write_bytecode = True
sys.path.insert(0, LINUX)
import grammartree  # noqa: E402


class Message:
    def __init__(self, **msg):
        self.msg = msg

    def to_json(self, _):
        return json.dumps(self.msg)


class WithShell(unittest.TestCase):
    def setUp(self):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        self.dir = d.name
        gi, repo = mock.MagicMock(), mock.MagicMock()
        gi.repository = repo
        repo.Gtk.ResponseType.ACCEPT, repo.Gtk.ResponseType.CANCEL = -3, -6
        for p in (mock.patch.dict(sys.modules, {"gi": gi, "gi.repository": repo}),
                  mock.patch.dict(os.environ, {"GRAMMARTREE_DATA": os.path.join(self.dir, "data")})):
            p.start()
            self.addCleanup(p.stop)
        self.assertIsNone(grammartree.load_system())
        self.gtk = repo.Gtk
        self.shell = grammartree.Shell(None)
        self.sent = []
        self.shell.js = self.sent.append
        self.shell.loaded = True
        self.warned = []
        self.shell.warn = self.warned.append

    def file(self, name, data=None):
        path = os.path.join(self.dir, name)
        if data is not None:
            with open(path, "wb") as f:
                f.write(data)
        return path

    def read(self, path):
        with open(path, "rb") as f:
            return f.read()

    def say(self, **msg):
        """One message from the page; returns the shell's answer to it."""
        del self.sent[:]
        self.shell.on_message(None, Message(id=7, **msg))
        if not self.sent:
            return None
        start, end = "GT.hostReply(7, (", ").r)"
        self.assertTrue(self.sent[-1].startswith(start) and self.sent[-1].endswith(end), self.sent[-1])
        return json.loads(self.sent[-1][len(start):-len(end)])["r"]

    def dialog(self, *answers):
        """What the person picks in the Open and Save dialogs, one after the other (None: Cancel)."""
        d = self.gtk.FileChooserNative.new.return_value
        d.run.side_effect = [-3 if a else -6 for a in answers]
        d.get_filename.side_effect = [a for a in answers if a]
        return d

    def test_open_then_save_without_asking(self):
        path = self.file("a.gtree", "[C′ Ø]".encode())
        self.dialog(path)
        self.assertEqual(self.say(cmd="open"), {"name": "a.gtree", "path": path, "text": "[C′ Ø]"})
        self.dialog()                            # a dialog now would fail the test
        self.assertEqual(self.say(cmd="save", path=path, name="a.gtree", text="new"), {"name": "a.gtree", "path": path})
        self.assertEqual(self.read(path), b"new")
        self.assertEqual(self.warned, [])

    def test_a_path_nobody_picked_is_asked_about(self):
        path = self.file("b.gtree", b"old")
        d = self.dialog(None)
        self.assertIsNone(self.say(cmd="save", path=path, name="b.gtree", text="new"))
        d.set_current_name.assert_called_with("b.gtree")
        d.set_current_folder.assert_called_with(self.dir)
        self.assertEqual(self.read(path), b"old")

    def test_the_ending_is_added_and_asks_before_replacing(self):
        typed, full = self.file("c"), self.file("c.gtree", b"old")
        with mock.patch.object(self.shell, "may_replace", return_value=False) as ask:
            self.dialog(typed, None)             # not replaced: the dialog comes back, and is cancelled
            self.assertIsNone(self.say(cmd="save", path="", name="c.gtree", text="new"))
            ask.assert_called_once_with(full)
        self.assertEqual(self.read(full), b"old")
        with mock.patch.object(self.shell, "may_replace", return_value=True):
            self.dialog(typed)
            self.assertEqual(self.say(cmd="save", path="", name="c.gtree", text="new")["path"], full)
        self.assertEqual(self.read(full), b"new")
        self.assertFalse(os.path.exists(typed))

    def test_export(self):
        self.dialog(self.file("tree"))
        self.assertEqual(self.say(cmd="export", name="tree.pdf", ext="pdf", base64=base64.b64encode(b"%PDF").decode()), {"path": self.file("tree.pdf")})
        self.assertEqual(self.read(self.file("tree.pdf")), b"%PDF")

    def test_a_failed_save_is_reported(self):
        self.dialog(os.path.join(self.dir, "no such folder", "d.gtree"))
        self.assertIsNone(self.say(cmd="save", path="", name="d.gtree", text="x"))
        self.assertEqual(len(self.warned), 1)

    def test_files_given_at_the_start_wait_for_the_page(self):
        good, bad = self.file("e.gtree", b"[NP]"), self.file("bad.gtree", b"\xff\xfe\x00")
        self.shell.loaded = False
        self.shell.open_files([good, bad])
        self.assertEqual(self.sent, [])
        self.shell.on_load(None, self.shell_finished())
        self.assertEqual(len(self.sent), 1)
        self.assertIn(json.dumps(good), self.sent[0])
        self.assertEqual(len(self.warned), 1)
        chosen = self.shell.chosen_file
        self.assertTrue(grammartree.safefile.may_write(chosen, good))
        self.assertFalse(grammartree.safefile.may_write(chosen, bad))

    def shell_finished(self):
        return grammartree.WebKit2.LoadEvent.FINISHED

    def test_closing(self):
        window = self.shell.window
        self.assertTrue(self.shell.on_close(), "the window waits for the page's answer")
        self.assertIn("closeCheck", self.sent[-1])
        box = self.gtk.MessageDialog.return_value
        box.run.return_value = -6                # Cancel
        self.say_plain(cmd="closeCheck", dirty=True)
        window.close.assert_not_called()
        box.run.return_value = 2                 # Save, but the Save dialog was cancelled
        self.say_plain(cmd="closeCheck", dirty=True)
        self.assertIn("saveThen", self.sent[-1])
        self.say_plain(cmd="savedThenClose", ok=False)
        window.close.assert_not_called()
        self.say_plain(cmd="savedThenClose", ok=True)
        window.close.assert_called_once_with()
        self.assertFalse(self.shell.on_close(), "now it may close")

    def say_plain(self, **msg):
        self.shell.on_message(None, Message(**msg))

    def test_a_page_that_stopped_does_not_keep_the_window_open(self):
        self.shell.on_page_lost()
        self.assertFalse(self.shell.on_close())


class Missing(unittest.TestCase):
    def test_says_what_is_missing(self):
        err = io.StringIO()
        with mock.patch.dict(sys.modules, {"gi": None}), contextlib.redirect_stderr(err):
            self.assertEqual(grammartree.main(["grammartree.py", "--check"]), 1)
        self.assertIn("PyGObject", err.getvalue())
        self.assertIn("sudo apt install python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1", err.getvalue())


@unittest.skipIf(os.name == "nt", "install.sh is for Linux")
class Install(unittest.TestCase):
    def setUp(self):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        self.home = os.path.join(d.name, "home folder")
        self.package = os.path.join(d.name, "grammar-tree")
        os.makedirs(self.home)
        shutil.copytree(LINUX, self.package, ignore=shutil.ignore_patterns("__pycache__"))
        os.makedirs(os.path.join(self.package, "web"))
        for name in ("web/index.html", "LICENSE", "grammar-tree.png"):
            open(os.path.join(self.package, name), "w").close()
        fake = os.path.join(d.name, "fake", "gi")
        os.makedirs(fake)
        with open(os.path.join(fake, "__init__.py"), "w") as f:
            f.write("def require_version(*a): pass\n")
        with open(os.path.join(fake, "repository.py"), "w") as f:
            f.write("class GLib:\n    set_prgname = staticmethod(print)\nGdk = GdkPixbuf = Gio = Gtk = WebKit2 = None\n")
        self.fake = os.path.dirname(fake)
        self.data = os.path.join(self.home, ".local/share/grammar-tree")

    def install(self, *args, **env):
        e = {k: v for k, v in os.environ.items() if not k.startswith(("XDG_", "PYTHON"))}
        e.update({"HOME": self.home, "PYTHONPATH": self.fake}, **env)
        p = subprocess.run(["sh", os.path.join(self.package, "install.sh")] + list(args), env=e, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        return p.returncode, p.stdout.decode()

    def test_install_again_and_remove_keep_my_trees(self):
        # as an older version left it: the app's files and the person's data side by side
        os.makedirs(os.path.join(self.data, "web"))
        os.makedirs(os.path.join(self.data, "localstorage"))
        mine = os.path.join(self.data, "localstorage", "my-trees")
        open(mine, "w").close()
        for _ in range(2):
            code, text = self.install()
            self.assertEqual(code, 0, text)
            self.assertTrue(os.path.exists(mine))
            self.assertFalse(os.path.exists(os.path.join(self.data, "web")))
        share = os.path.join(self.home, ".local/share")
        with open(os.path.join(share, "applications/grammar-tree.desktop")) as f:
            entry = f.read()
        launcher = os.path.join(self.data, "app", "grammar-tree")
        self.assertIn('\nExec="%s" %%f\n' % launcher, entry)
        self.assertEqual(entry.count("Exec="), 1)
        self.assertTrue(os.path.exists(os.path.join(share, "mime/packages/grammar-tree.xml")))
        link = os.path.join(self.home, ".local/bin/grammar-tree")
        env = dict(os.environ, PYTHONPATH=self.fake)
        self.assertEqual(subprocess.run([link, "--check"], env=env, stdout=subprocess.DEVNULL).returncode, 0, "the command finds the app")
        code, text = self.install("--remove")
        self.assertEqual(code, 0, text)
        self.assertEqual(os.listdir(self.data), ["localstorage"])
        self.assertTrue(os.path.exists(mine))
        self.assertFalse(os.path.lexists(link))

    def test_says_what_is_missing_and_changes_nothing(self):
        with open(os.path.join(self.fake, "gi", "__init__.py"), "w") as f:
            f.write("def require_version(name, v):\n    if name == 'WebKit2': raise ValueError\n")
        code, text = self.install()
        self.assertEqual(code, 1)
        self.assertIn("WebKitGTK", text)
        self.assertIn("gir1.2-webkit2-4.1", text)
        self.assertEqual(os.listdir(self.home), [])


if __name__ == "__main__":
    unittest.main()
