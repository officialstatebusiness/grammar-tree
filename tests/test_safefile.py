import os
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "linux"))
import safefile  # noqa: E402


class SafeFile(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.dir.cleanup)
        self.path = os.path.join(self.dir.name, "tree.gtree")

    def put(self, data):
        with open(self.path, "wb") as f:
            f.write(data)

    def get(self):
        with open(self.path, "rb") as f:
            return f.read()

    def test_new_and_replaced(self):
        safefile.write_bytes(self.path, b"one")
        self.assertEqual(self.get(), b"one")
        safefile.write_bytes(self.path, b"two")
        self.assertEqual(self.get(), b"two")
        self.assertEqual(os.listdir(self.dir.name), ["tree.gtree"])

    def test_failed_write_keeps_the_old_file(self):
        self.put(b"precious")
        with mock.patch("os.fsync", side_effect=OSError(28, "No space left on device")):
            with self.assertRaises(OSError):
                safefile.write_bytes(self.path, b"new")
        self.assertEqual(self.get(), b"precious")
        self.assertEqual(os.listdir(self.dir.name), ["tree.gtree"])

    def test_permissions_and_links_are_kept(self):
        self.put(b"a")
        os.chmod(self.path, 0o640)
        link = os.path.join(self.dir.name, "link.gtree")
        os.symlink(self.path, link)
        safefile.write_bytes(link, b"b")
        self.assertTrue(os.path.islink(link))
        self.assertEqual(self.get(), b"b")
        self.assertEqual(os.stat(self.path).st_mode & 0o777, 0o640)

    def test_reading(self):
        self.put(b"\xef\xbb\xbf[NP [N]]")
        self.assertEqual(safefile.read_text(self.path), "[NP [N]]")
        self.put(b"\xff\xfe\x00")
        with self.assertRaisesRegex(ValueError, "not a text file"):
            safefile.read_text(self.path)

    def test_only_picked_files_are_written_without_asking(self):
        chosen = os.path.join(self.dir.name, "data", "chosen-files.txt")
        self.assertFalse(safefile.may_write(chosen, self.path))
        safefile.remember(chosen, self.path)
        safefile.remember(chosen, "relative.gtree")
        self.assertTrue(safefile.may_write(chosen, self.path))
        self.assertTrue(safefile.may_write(chosen, os.path.join(self.dir.name, ".", "tree.gtree")))
        self.assertFalse(safefile.may_write(chosen, os.path.join(self.dir.name, "other.gtree")))
        self.assertFalse(safefile.may_write(chosen, "tree.gtree"))
        self.assertEqual(safefile.read_chosen(chosen), [self.path])

    def test_the_ending_is_added_once(self):
        self.assertEqual(safefile.with_ending("/a/tree", ".gtree"), "/a/tree.gtree")
        self.assertEqual(safefile.with_ending("/a/tree.GTREE", ".gtree"), "/a/tree.GTREE")
        self.assertEqual(safefile.with_ending("/a/v1.2", ".pdf"), "/a/v1.2.pdf")


if __name__ == "__main__":
    unittest.main()
