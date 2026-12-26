# Building the desktop apps

The editor is the same web page everywhere; each platform wraps it in a small native shell. To use it with no
install, open `web/index.html` in a browser (see the [README](../README.md#try-it)).


## Mac
```bash
./build.sh            # → build/Grammar Tree.app
./build.sh run        # build and open
./build.sh check      # self-test + export the four example trees (PNG/PDF/SVG) to build/check
./build.sh install    # copy to ~/Applications
./build.sh render samples/example-2.gtree out.png --dpi 600   # export with no window
./build.sh web        # the editor in a browser at http://localhost:8766
```
Needs the Xcode command line tools (Swift 5.9 or newer) and macOS 13 or newer. `node tests/test.js` runs the
self-test alone (needs Node.js).

## Windows (never tested on real hardware)
1. **Cross-build on a Mac:** `./build.sh windows` → `build/GrammarTree-Windows.zip` (needs the .NET 9 SDK, or
   `DOTNET=/path/to/dotnet`). On the PC: unzip anywhere and run `GrammarTree.exe`. Needs Windows 10 or 11 with the
   WebView2 runtime (built into Windows 11 and current Windows 10).
2. **Build on the PC:** install the .NET 9 SDK, then in `windows\`:
   `dotnet publish GrammarTree.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o out`
   and copy the `web` folder next to `GrammarTree.exe` in `out`.

The Windows build has been compiled but never run on a real Windows PC.

## Linux (never tested on real hardware)
`./build.sh linux` → `build/GrammarTree-Linux.tar.gz`. On the PC:
```bash
tar -xzf GrammarTree-Linux.tar.gz && cd grammar-tree && ./install.sh
```
`install.sh` installs for the current user only (`~/.local/share/grammar-tree`, a menu entry and a `grammar-tree`
command). It needs GTK 3 and WebKitGTK for Python:
- Debian/Ubuntu: `sudo apt install python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1`
- Fedora: `sudo dnf install python3-gobject gtk3 webkit2gtk4.1`
- Arch: `sudo pacman -S python-gobject gtk3 webkit2gtk-4.1`

Or run it without installing: `python3 grammartree.py`. The Linux shell has been syntax-checked but never run on
a real Linux PC.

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
