#!/usr/bin/env python3
"""Grammar Tree — the Linux app: a desktop window with the editor in web/ (in the system web view), file dialogs and the clipboard.

Speaks the same message protocol as the Mac and Windows shells (see web/js/host.js): the page calls
window.webkit.messageHandlers.gt.postMessage(...) and this file answers with GT.hostReply(id, result).

Needs:  python3, PyGObject, GTK 3 and WebKitGTK (WebKit2 4.1 or 4.0)
  Debian/Ubuntu:  sudo apt install python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1
  Fedora:         sudo dnf install python3-gobject gtk3 webkit2gtk4.1
  Arch:           sudo pacman -S python-gobject gtk3 webkit2gtk-4.1

  grammartree.py [tree.gtree]           open the app, with that file (in the window that is already open, if there is one)
  grammartree.py --check                say what is missing on this computer; exit code 0 when nothing is
  grammartree.py --self-test <folder>   used by tests/shell_test.py, which CI runs on a Linux machine (selftest.py)
"""
import base64
import json
import os
import pathlib
import shutil
import subprocess
import sys

import safefile

NEEDS = """Grammar Tree needs GTK 3 and WebKitGTK for Python 3, and they are missing here:
  %s

Install them, then start Grammar Tree again:
  Debian/Ubuntu:  sudo apt install python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1
  Fedora:         sudo dnf install python3-gobject gtk3 webkit2gtk4.1
  Arch:           sudo pacman -S python-gobject gtk3 webkit2gtk-4.1
"""


def load_system():
    """Load GTK and WebKitGTK. Returns what is missing in plain words, or None."""
    global Gdk, GdkPixbuf, Gio, GLib, Gtk, WebKit2
    try:
        import gi
    except ImportError:
        return "the Python module gi (PyGObject) for %s" % sys.executable
    try:
        gi.require_version("Gtk", "3.0")
        gi.require_version("Gdk", "3.0")   # GTK 4 is often installed too; unpinned, Gdk would load 4.0 and the app could not start
    except ValueError:
        return "GTK 3"
    for v in ("4.1", "4.0"):
        try:
            gi.require_version("WebKit2", v)
            break
        except ValueError:
            continue
    else:
        return "WebKitGTK (WebKit2 4.1 or 4.0)"
    try:
        from gi.repository import GLib
        GLib.set_prgname("grammar-tree")   # before GTK starts: ties the window to its menu entry and icon
        from gi.repository import Gdk, GdkPixbuf, Gio, Gtk, WebKit2
    except ImportError as e:
        return str(e)
    return None


def say_missing(missing):
    """In the terminal, and in a window when there is a program to show one (the app may be started from the menu)."""
    text = NEEDS % missing
    sys.stderr.write(text)
    if sys.stderr.isatty() or not (os.environ.get("DISPLAY") or os.environ.get("WAYLAND_DISPLAY")):
        return
    for cmd in (["zenity", "--error", "--no-markup", "--title=Grammar Tree", "--text=" + text],
                ["kdialog", "--title", "Grammar Tree", "--error", text], ["xmessage", text]):
        if shutil.which(cmd[0]):
            subprocess.call(cmd)
            return


HERE = os.path.dirname(os.path.realpath(__file__))
WEB = os.path.join(HERE, "web")


class Shell:
    """The window and everything behind it. GTK is only loaded in main(), so the window is made, not inherited."""

    def __init__(self, app, start_files=(), test=None):
        self.test = test
        self.window = Gtk.Window(application=app, title="Grammar Tree")
        # GRAMMARTREE_DATA puts the app's own folder somewhere else (the tests use a throwaway one)
        data = os.environ.get("GRAMMARTREE_DATA") or os.path.join(GLib.get_user_data_dir(), "grammar-tree")
        self.window_file = os.path.join(data, "window.json")
        self.chosen_file = os.path.join(data, "chosen-files.txt")
        self.restore_window()
        self.window.connect("configure-event", self.on_resize)
        self.window.connect("destroy", self.save_window)
        icon = os.path.join(HERE, "grammar-tree.png")
        if os.path.exists(icon):
            self.window.set_icon_from_file(icon)
        self.start_files = list(start_files)
        self.loaded = False                       # the page is there and can answer
        self.closing_ok = False

        cache = os.path.join(data, "cache") if os.environ.get("GRAMMARTREE_DATA") else os.path.join(GLib.get_user_cache_dir(), "grammar-tree")
        ctx = WebKit2.WebContext.new_with_website_data_manager(
            WebKit2.WebsiteDataManager(base_data_directory=data, base_cache_directory=cache))
        ucm = WebKit2.UserContentManager()
        ucm.add_script(WebKit2.UserScript.new("window.GT_HOST = { platform: 'linux' };",
                                              WebKit2.UserContentInjectedFrames.TOP_FRAME,
                                              WebKit2.UserScriptInjectionTime.START, None, None))
        ucm.connect("script-message-received::gt", self.on_message)
        ucm.register_script_message_handler("gt")
        self.web = WebKit2.WebView(web_context=ctx, user_content_manager=ucm)
        s = self.web.get_settings()
        s.set_allow_file_access_from_file_urls(True)
        s.set_enable_developer_extras(True)
        s.set_javascript_can_access_clipboard(True)   # Copy as LaTeX, Paste a tree
        self.web.connect("load-changed", self.on_load)
        self.web.connect("decide-policy", self.on_policy)
        self.web.connect("web-process-terminated", self.on_page_lost)
        self.window.add(self.web)
        self.window.connect("delete-event", self.on_close)
        self.window.connect("key-press-event", self.on_key)
        self.home = pathlib.Path(WEB, "index.html").as_uri()
        self.web.load_uri(self.home)
        self.window.show_all()

    # ---- the window's size, kept between launches
    def restore_window(self):
        width, height, maximized = 1280, 820, False
        try:
            with open(self.window_file, encoding="utf-8") as f:
                saved = json.load(f)
            width, height = max(760, int(saved["width"])), max(480, int(saved["height"]))
            maximized = bool(saved.get("maximized"))
        except (OSError, ValueError, KeyError, TypeError):
            pass                                  # first launch, or a damaged file
        self.size = (width, height)
        self.window.set_default_size(width, height)
        if maximized:
            self.window.maximize()

    def on_resize(self, *a):
        if not self.window.is_maximized():               # keep the size to go back to
            self.size = tuple(self.window.get_size())
        return False

    def save_window(self, *a):
        try:
            os.makedirs(os.path.dirname(self.window_file), exist_ok=True)
            with open(self.window_file, "w", encoding="utf-8") as f:
                json.dump({"width": self.size[0], "height": self.size[1], "maximized": self.window.is_maximized()}, f)
        except OSError:
            pass                                  # not worth stopping the app from closing

    # ---- page → shell
    def js(self, code):
        if hasattr(self.web, "evaluate_javascript"):
            self.web.evaluate_javascript(code, -1, None, None, None, None, None)
        else:
            self.web.run_javascript(code, None, None, None)

    def reply(self, mid, result):
        if mid:
            self.js("GT.hostReply(%d, (%s).r)" % (mid, json.dumps({"r": result})))

    def on_load(self, web, event):
        if event != WebKit2.LoadEvent.FINISHED:
            return
        self.loaded = True
        files, self.start_files = self.start_files, []
        for p in files:
            self.open_path(p)
        if self.test:
            self.test.run(self)

    def on_policy(self, web, decision, kind):
        """The window shows the editor and nothing else."""
        if kind not in (WebKit2.PolicyDecisionType.NAVIGATION_ACTION, WebKit2.PolicyDecisionType.NEW_WINDOW_ACTION):
            return False
        if decision.get_navigation_action().get_request().get_uri().split("#")[0] == self.home:
            return False
        decision.ignore()
        return True

    def on_page_lost(self, *a):
        was, self.loaded = self.loaded, False
        if was:                                   # start it again (once): the page brings back the last tree
            self.web.load_uri(self.home)

    def open_files(self, paths):
        """Opened with Grammar Tree: the person picked these files."""
        if self.loaded:
            for p in paths:
                self.open_path(p)
        else:
            self.start_files += paths
        self.window.present()

    def open_path(self, path):
        path = os.path.abspath(path)
        try:
            text = safefile.read_text(path)
        except (OSError, ValueError) as e:
            return self.warn(str(e))
        self.chose(path)
        self.js("GT.openDocument.apply(null, %s)" % json.dumps([os.path.basename(path), path, text]))

    def chose(self, path):
        try:
            safefile.remember(self.chosen_file, path)
        except OSError:
            pass                                  # the next Save asks again

    def on_message(self, ucm, result):
        val = result.get_js_value() if hasattr(result, "get_js_value") else result
        try:
            msg = json.loads(val.to_json(0))
        except Exception:
            return
        cmd, mid = msg.get("cmd"), msg.get("id", 0)
        try:
            if cmd == "closeCheck":
                self.close_check(bool(msg.get("dirty")))
            elif cmd == "savedThenClose":
                if msg.get("ok"):
                    self.finish()
            elif cmd == "testDone":
                if self.test:
                    self.test.done(self, msg.get("report"))
            elif cmd == "title":
                self.window.set_title(("• " if msg.get("edited") else "") + msg.get("name", "Untitled") + " — Grammar Tree")
            elif cmd == "open":
                path = self.choose(Gtk.FileChooserAction.OPEN, None, [("Grammar Tree", "*.gtree"), ("Bracket text", "*.txt"), ("All files", "*")])
                if not path:
                    return self.reply(mid, None)
                text = safefile.read_text(path)
                self.chose(path)
                self.reply(mid, {"name": os.path.basename(path), "path": path, "text": text})
            elif cmd == "save":
                path = msg.get("path") or ""
                # straight back to a file only when the person picked it before; otherwise they are asked
                if not (path and safefile.may_write(self.chosen_file, path)):
                    name = os.path.basename(path) or msg.get("name", "Untitled.gtree")
                    path = self.choose(Gtk.FileChooserAction.SAVE, name, [("Grammar Tree", "*.gtree")], os.path.dirname(path))
                if not path:
                    return self.reply(mid, None)
                safefile.write_bytes(path, msg.get("text", "").encode("utf-8"))
                self.chose(path)
                self.reply(mid, {"name": os.path.basename(path), "path": path})
            elif cmd == "export":
                ext = msg.get("ext", "png")
                path = self.choose(Gtk.FileChooserAction.SAVE, msg.get("name", "tree." + ext), [(ext.upper(), "*." + ext)])
                if not path:
                    return self.reply(mid, None)
                safefile.write_bytes(path, base64.b64decode(msg.get("base64", "")))
                self.reply(mid, {"path": path})
            elif cmd == "copyImage":
                loader = GdkPixbuf.PixbufLoader.new_with_type("png")
                loader.write(base64.b64decode(msg.get("base64", "")))
                loader.close()
                Gtk.Clipboard.get(Gdk.SELECTION_CLIPBOARD).set_image(loader.get_pixbuf())
                self.reply(mid, True)
        except Exception as e:  # show the problem instead of failing silently
            self.warn(str(e))
            self.reply(mid, None)

    def warn(self, text):
        if self.test:
            return self.test.warn(text)
        d = Gtk.MessageDialog(transient_for=self.window, modal=True, message_type=Gtk.MessageType.WARNING,
                              buttons=Gtk.ButtonsType.OK, text=text)
        d.run(); d.destroy()

    def choose(self, action, name, filters, folder=""):
        """Ask where to open or save. The name gets its ending (.gtree, .pdf …) when the person leaves it out."""
        saving = action == Gtk.FileChooserAction.SAVE
        if self.test:
            return self.test.pick(saving, name)
        while True:
            d = Gtk.FileChooserNative.new("Save" if saving else "Open", self.window, action, None, None)
            if saving:
                d.set_do_overwrite_confirmation(True)
                d.set_current_name(name)
            if os.path.isdir(folder):
                d.set_current_folder(folder)
            for label, pat in filters:
                f = Gtk.FileFilter(); f.set_name(label); f.add_pattern(pat); d.add_filter(f)
            path = d.get_filename() if d.run() == Gtk.ResponseType.ACCEPT else None
            d.destroy()
            if not (saving and path):
                return path
            full = safefile.with_ending(path, filters[0][1][1:])
            # the dialog asked about replacing the name as typed; with its ending it may be another file
            if full == path or not os.path.exists(full) or self.may_replace(full):
                return full
            folder, name = os.path.split(full)

    def may_replace(self, path):
        d = Gtk.MessageDialog(transient_for=self.window, modal=True, message_type=Gtk.MessageType.QUESTION,
                              buttons=Gtk.ButtonsType.NONE, text="“%s” is already there. Replace it?" % os.path.basename(path))
        d.add_buttons("Cancel", Gtk.ResponseType.CANCEL, "Replace", 1)
        r = d.run(); d.destroy()
        return r == 1

    # ---- closing with unsaved changes
    def on_key(self, widget, event):
        ctrl = event.state & Gdk.ModifierType.CONTROL_MASK
        if ctrl and Gdk.keyval_to_lower(event.keyval) in (Gdk.KEY_w, Gdk.KEY_q):
            self.window.close()                   # asks about unsaved changes, like the window's close button
            return True
        return False

    def on_close(self, *a):
        if self.closing_ok or not self.loaded:    # no page to ask: nothing typed in it can be lost
            return False
        self.js("{ let dirty = false; try { dirty = GT.isDirty(); } catch (e) { /* the page did not start */ } "
                "window.webkit.messageHandlers.gt.postMessage({cmd: 'closeCheck', dirty}); }")
        return True

    def finish(self):
        self.closing_ok = True
        self.window.close()

    def close_check(self, dirty):
        if not dirty:
            return self.finish()
        if self.test:
            r = self.test.answer_unsaved(self)
        else:
            d = Gtk.MessageDialog(transient_for=self.window, modal=True, message_type=Gtk.MessageType.QUESTION,
                                  buttons=Gtk.ButtonsType.NONE, text="Save the changes to this tree before closing?")
            d.add_buttons("Don’t Save", 1, "Cancel", Gtk.ResponseType.CANCEL, "Save", 2)
            r = d.run(); d.destroy()
        if r == 1:
            self.finish()
        elif r == 2:
            self.js("GT.saveThen().then(ok => window.webkit.messageHandlers.gt.postMessage({cmd: 'savedThenClose', ok}))")


def main(argv):
    missing = load_system()
    if argv[1:] == ["--check"]:
        if missing:
            sys.stderr.write(NEEDS % missing)
        return 1 if missing else 0
    if missing:
        say_missing(missing)
        return 1
    test = None
    if argv[1:2] == ["--self-test"] and len(argv) == 3:
        import selftest
        test, argv = selftest.SelfTest(argv[2], GLib), argv[:1]
    if not Gtk.init_check(None)[0]:
        sys.stderr.write("Grammar Tree needs a desktop: there is no screen to open a window on.\n")
        return 1

    # One window for all files, as on the Mac: starting the app again hands the file to the window that is open.
    # Two copies running side by side would each write their own idea of "My trees" over the other's.
    flags = Gio.ApplicationFlags.HANDLES_OPEN
    if test:
        flags |= Gio.ApplicationFlags.NON_UNIQUE
    app = Gtk.Application(application_id="local.grammartree.app", flags=flags)
    shell = []

    def show(files):
        if shell:
            shell[0].open_files(files)
        else:
            shell.append(Shell(app, files, test))

    app.connect("activate", lambda *_: show([]))
    app.connect("open", lambda _app, files, *_: show([f.get_path() or f.get_uri() for f in files]))
    status = app.run(argv)
    return test.exit_code if test else status


if __name__ == "__main__":
    sys.exit(main(sys.argv))
