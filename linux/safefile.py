"""Writing and reading the user's files without losing them (kept apart from GTK so it can be tested anywhere)."""
import os
import tempfile


def write_bytes(path, data):
    """Replace the file in one step: a failed write (disk full, unplugged drive) leaves the old file as it was."""
    path = os.path.realpath(path)          # write through a link, don't replace the link itself
    try:
        mode = os.stat(path).st_mode & 0o7777
    except FileNotFoundError:
        mask = os.umask(0)
        os.umask(mask)
        mode = 0o666 & ~mask
    fd, tmp = tempfile.mkstemp(prefix=".grammar-tree-", suffix=".tmp", dir=os.path.dirname(path))
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        os.chmod(tmp, mode)
        os.replace(tmp, path)
    except BaseException:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def read_text(path):
    """The file as text. A byte-order mark (added by some editors) is dropped."""
    try:
        with open(path, encoding="utf-8-sig") as f:
            return f.read()
    except UnicodeDecodeError:
        raise ValueError("%s is not a text file Grammar Tree can read." % os.path.basename(path)) from None


def read_chosen(list_file):
    """The files the person picked before (Save, Open, or opening a file with the app), one per line."""
    try:
        with open(list_file, encoding="utf-8") as f:
            return [line for line in f.read().split("\n") if line]
    except (OSError, UnicodeDecodeError):
        return []


def remember(list_file, path):
    """Note a file the person picked, so it can be saved again later without asking. Keeps the newest 500."""
    if not os.path.isabs(path) or "\n" in path:
        return
    path = os.path.normpath(path)
    kept = [p for p in read_chosen(list_file) if p != path] + [path]
    os.makedirs(os.path.dirname(list_file), exist_ok=True)
    write_bytes(list_file, ("\n".join(kept[-500:]) + "\n").encode("utf-8"))


def may_write(list_file, path):
    """Whether the page may have this file written without a dialog: only one the person picked."""
    return os.path.isabs(path) and os.path.normpath(path) in read_chosen(list_file)


def with_ending(path, ending):
    """The path with its ending (".gtree") added when the person typed a name without it."""
    return path if path.lower().endswith(ending.lower()) else path + ending
