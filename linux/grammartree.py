#!/usr/bin/env python3
"""Grammar Tree — the Linux app: a desktop window with the editor in web/ (in the system web view), file dialogs and the clipboard.

Speaks the same message protocol as the Mac and Windows shells (see web/js/host.js): the page calls
window.webkit.messageHandlers.gt.postMessage(...) and this file answers with GT.hostReply(id, result).

Needs:  python3, PyGObject, GTK 3 and WebKitGTK (WebKit2 4.1 or 4.0)
  Debian/Ubuntu:  sudo apt install python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1
  Fedora:         sudo dnf install python3-gobject gtk3 webkit2gtk4.1
  Arch:           sudo pacman -S python-gobject gtk3 webkit2gtk-4.1
Written on a Mac; it has not yet been run on a real Linux PC.
"""
import base64
import json
import os
import sys

import gi

import safefile

gi.require_version("Gtk", "3.0")
gi.require_version("Gdk", "3.0")   # GTK 4 is often installed too; unpinned, Gdk would load 4.0 and the app could not start
for v in ("4.1", "4.0"):
    try:
        gi.require_version("WebKit2", v)
        break
    except ValueError:
        continue
from gi.repository import Gdk, GdkPixbuf, Gio, GLib, Gtk, WebKit2  # noqa: E402

HERE = os.path.dirname(os.path.realpath(__file__))
WEB = os.path.join(HERE, "web")


class App(Gtk.Window):
    def __init__(self, start_file=None):
        super().__init__(title="Grammar Tree")
        data = os.path.join(GLib.get_user_data_dir(), "grammar-tree")
        self.window_file = os.path.join(data, "window.json")
        self.chosen_file = os.path.join(data, "chosen-files.txt")
        self.restore_window()
        self.connect("configure-event", self.on_resize)
        self.connect("destroy", self.save_window)
        icon = os.path.join(HERE, "grammar-tree.png")
        if os.path.exists(icon):
            self.set_icon_from_file(icon)
        self.start_file = start_file
        self.closing_ok = False

        ctx = WebKit2.WebContext.new_with_website_data_manager(
            WebKit2.WebsiteDataManager(base_data_directory=data, base_cache_directory=os.path.join(GLib.get_user_cache_dir(), "grammar-tree")))
        ucm = WebKit2.UserContentManager()
        ucm.add_script(WebKit2.UserScript("window.GT_HOST = { platform: 'linux' };",
                                          WebKit2.UserContentInjectedFrames.TOP_FRAME,
                                          WebKit2.UserScriptInjectionTime.START, None, None))
        ucm.connect("script-message-received::gt", self.on_message)
        ucm.register_script_message_handler("gt")
        self.web = WebKit2.WebView(web_context=ctx, user_content_manager=ucm)
        s = self.web.get_settings()
        s.set_allow_file_access_from_file_urls(True)
        s.set_enable_developer_extras(True)
        self.web.connect("load-changed", self.on_load)
        self.add(self.web)
        self.connect("delete-event", self.on_close)
        self.connect("key-press-event", self.on_key)
        self.web.load_uri("file://" + os.path.join(WEB, "index.html"))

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
        self.set_default_size(width, height)
        if maximized:
            self.maximize()

    def on_resize(self, *a):
        if not self.is_maximized():               # keep the size to go back to
            self.size = tuple(self.get_size())
        return False

    def save_window(self, *a):
        try:
            os.makedirs(os.path.dirname(self.window_file), exist_ok=True)
            with open(self.window_file, "w", encoding="utf-8") as f:
                json.dump({"width": self.size[0], "height": self.size[1], "maximized": self.is_maximized()}, f)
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
        if event == WebKit2.LoadEvent.FINISHED and self.start_file:
            p, self.start_file = self.start_file, None
            self.chose(os.path.abspath(p))         # opened with Grammar Tree: the person picked this file
            self.open_path(p)

    def open_path(self, path):
        try:
            text = safefile.read_text(path)
        except (OSError, ValueError) as e:
            return self.warn(str(e))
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
                    self.closing_ok = True
                    self.close()
            elif cmd == "title":
                self.set_title(("• " if msg.get("edited") else "") + msg.get("name", "Untitled") + " — Grammar Tree")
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
                    path = self.choose(Gtk.FileChooserAction.SAVE, name, [("Grammar Tree", "*.gtree")])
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
        d = Gtk.MessageDialog(transient_for=self, modal=True, message_type=Gtk.MessageType.WARNING,
                              buttons=Gtk.ButtonsType.OK, text=text)
        d.run(); d.destroy()

    def choose(self, action, name, filters):
        d = Gtk.FileChooserNative.new("Save" if action == Gtk.FileChooserAction.SAVE else "Open", self, action, None, None)
        if action == Gtk.FileChooserAction.SAVE:
            d.set_do_overwrite_confirmation(True)
            d.set_current_name(name)
        for label, pat in filters:
            f = Gtk.FileFilter(); f.set_name(label); f.add_pattern(pat); d.add_filter(f)
        path = d.get_filename() if d.run() == Gtk.ResponseType.ACCEPT else None
        d.destroy()
        return path

    # ---- closing with unsaved changes
    def on_key(self, widget, event):
        ctrl = event.state & Gdk.ModifierType.CONTROL_MASK
        if ctrl and Gdk.keyval_to_lower(event.keyval) in (Gdk.KEY_w, Gdk.KEY_q):
            self.close()                          # asks about unsaved changes, like the window's close button
            return True
        return False

    def on_close(self, *a):
        if self.closing_ok:
            return False
        self.js("window.webkit.messageHandlers.gt.postMessage({cmd: 'closeCheck', dirty: GT.isDirty()})")
        return True

    def close_check(self, dirty):
        if not dirty:
            self.closing_ok = True
            return self.close()
        d = Gtk.MessageDialog(transient_for=self, modal=True, message_type=Gtk.MessageType.QUESTION,
                              buttons=Gtk.ButtonsType.NONE, text="Save the changes to this tree before closing?")
        d.add_buttons("Don’t Save", 1, "Cancel", Gtk.ResponseType.CANCEL, "Save", 2)
        r = d.run(); d.destroy()
        if r == 1:
            self.closing_ok = True
            self.close()
        elif r == 2:
            self.js("GT.saveThen().then(ok => window.webkit.messageHandlers.gt.postMessage({cmd: 'savedThenClose', ok}))")


def main():
    win = App(sys.argv[1] if len(sys.argv) > 1 and os.path.exists(sys.argv[1]) else None)
    win.connect("destroy", Gtk.main_quit)
    win.show_all()
    Gtk.main()


if __name__ == "__main__":
    main()
