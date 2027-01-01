# Building the desktop apps

The editor is the same web page everywhere; each platform wraps it in a small native shell. To use it with no
install, open `web/index.html` in a browser (see the [README](../README.md#try-it)).


## Mac
```bash
./build.sh            # → build/Grammar Tree.app
./build.sh run        # build and open
./build.sh check      # all tests + export the four example trees (PNG/PDF/SVG) to build/check
./build.sh install    # copy to ~/Applications
./build.sh render samples/example-2.gtree out.png --dpi 600   # export with no window
./build.sh package    # → build/GrammarTree-Mac.zip, for both kinds of Mac, to give to others
./build.sh web        # the editor in a browser at http://localhost:8766
```
Needs the Xcode command line tools (Swift 5.9 or newer) and macOS 13 or newer. `node tests/test.js` runs the
self-test alone (needs Node.js). The app is signed for the computer that built it, not by a registered developer, so
on another Mac the first start needs Open Anyway in System Settings (START HERE.txt in the download explains it).

## Windows (not yet tried by a person on a real PC)
1. **Cross-build on a Mac:** `./build.sh windows` → `build/GrammarTree-Windows.zip` (needs the .NET 9 SDK, or
   `DOTNET=/path/to/dotnet`, and Python 3). Linux, and Git Bash on Windows, can run the same command. On the PC: unzip
   anywhere and run `GrammarTree.exe`; START HERE.txt in the zip has the steps. Needs 64-bit Windows 10 or 11 with the
   WebView2 runtime (built into Windows 11 and current Windows 10); the app says so if it is missing.
2. **Build on the PC without Git Bash:** install the .NET 9 SDK and Python 3, make the icon with
   `python tools\make-icon.py windows\app.ico`, then in `windows\`:
   `dotnet publish GrammarTree.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o out`
   and copy the `web` folder next to `GrammarTree.exe` in `out`.

The app is not signed, so Windows warns the first time. Double-clicking `.gtree` files is optional: `Open .gtree files
with Grammar Tree.cmd` in the zip turns it on for the current user, `Stop opening .gtree files.cmd` turns it off.
`GrammarTree.exe --check` ends with exit code 0 when nothing is missing.

## Linux (not yet tried by a person on a real PC)
`./build.sh linux` → `build/GrammarTree-Linux.tar.gz`. On the PC:
```bash
tar -xzf GrammarTree-Linux.tar.gz && cd grammar-tree && ./install.sh
```
`install.sh` installs for the current user only: the app in `~/.local/share/grammar-tree/app`, a menu entry, the
`.gtree` file type and a `grammar-tree` command. `./install.sh --remove` takes them away and keeps My Trees.
It needs Python 3, PyGObject, GTK 3 and WebKitGTK (4.1 or 4.0), and says what is missing:
- Debian/Ubuntu: `sudo apt install python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1`
- Fedora: `sudo dnf install python3-gobject gtk3 webkit2gtk4.1`
- Arch: `sudo pacman -S python-gobject gtk3 webkit2gtk-4.1`

Or run it without installing: `python3 grammartree.py` (`--check` only says whether everything is there).

## Testing the Windows and Linux apps
`tests/shell_test.py` starts an unpacked download and uses it: open, edit, save, every export, copy, closing with
unsaved changes, a screenshot, and (`--file-types`) opening a `.gtree` file the way a double-click does. On Windows
that last part changes the current user's file types and takes them back. It needs a screen; on Linux also a window
manager, `xdotool`, `wmctrl` and ImageMagick.
```bash
python3 tests/shell_test.py path/to/unpacked/grammar-tree path/to/screenshots
```
CI runs it on GitHub's Windows and Ubuntu machines and keeps the screenshots and both downloads for 14 days. The app
answers its own Open, Save and "save the changes?" dialogs in the first part, so still try by hand on a real PC: those
dialogs, pasting a copied picture into a document, screen scaling, and the first-start warnings.

## Publishing a release
The [Release workflow](../.github/workflows/release.yml) runs only when a `v*` tag is pushed. It has not been used yet.
1. Set the same version in `build.sh` (`VERSION`), `windows/GrammarTree.csproj` (`<Version>`) and the README.
2. Merge to `main`, wait for CI to pass, and look at its two screenshots.
3. `git tag v1.4.1 && git push origin v1.4.1` (with the new version).

It runs all of CI again, builds the Mac download, and publishes the three downloads and their checksums. A failed check
or a tag that is not the app's version stops it before anything is published.

## Anywhere, no install
Open `web/index.html` in a browser, or the hosted copy (see [Try it](../README.md#try-it)). Save and export
then download files instead of using save dialogs. The hosted copy is `web/` as it is: the Web version workflow runs
the tests and publishes the folder to GitHub Pages on every push to `main`.

## Command line (Mac)

```bash
"build/Grammar Tree.app/Contents/MacOS/GrammarTree" --render tree.txt tree.png --dpi 300
echo '[TP [NP she] [T′ [T will] [VP [V leave]]]]' | "build/Grammar Tree.app/Contents/MacOS/GrammarTree" --render - out.pdf
```
The output type comes from the extension (.png, .svg, .pdf). Input is bracket text or a `.gtree` file.
