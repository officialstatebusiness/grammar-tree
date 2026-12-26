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
