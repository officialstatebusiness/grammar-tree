"""grammartree.py --self-test <folder>: the real window, page and file code, with the dialogs answered from <folder>
instead of by a person. tests/shell_test.py prepares the folder, starts the app and checks what it left there.

  open-me.gtree   what the Open dialog "picks"        steps.js       run in the page once it has loaded
  saved/          where the Save dialog "saves"       report.json    what steps.js found
  asked.txt       every "save the changes?" question  warnings.txt   every message box
"""
import json
import os


class SelfTest:
    def __init__(self, folder, glib):
        self.folder, self.glib = os.path.abspath(folder), glib
        self.exit_code, self.started, self.asked = 1, False, 0

    def _add(self, name, text):
        with open(os.path.join(self.folder, name), "a", encoding="utf-8") as f:
            f.write(text + "\n")

    def run(self, shell):
        if not self.started:
            self.started = True
            with open(os.path.join(self.folder, "steps.js"), encoding="utf-8") as f:
                shell.js(f.read())

    def pick(self, saving, name):
        return os.path.join(self.folder, "saved", os.path.basename(name)) if saving else os.path.join(self.folder, "open-me.gtree")

    def warn(self, text):
        self._add("warnings.txt", text)

    def close_later(self, shell):
        self.glib.timeout_add(500, lambda: shell.window.close() and False)

    def answer_unsaved(self, shell):
        """The first time "Cancel" (the window must stay, and closes again by itself), then "Save"."""
        self.asked += 1
        self._add("asked.txt", "cancel" if self.asked == 1 else "save")
        if self.asked > 1:
            return 2
        self.close_later(shell)
        return 0

    def done(self, shell, report):
        with open(os.path.join(self.folder, "report.json"), "w", encoding="utf-8") as f:
            json.dump(report, f)
        self.exit_code = 0 if report and report.get("ok") else 1
        self.close_later(shell)
