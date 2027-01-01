#!/bin/bash
# Builds Grammar Tree.
#   ./build.sh            Mac app → build/Grammar Tree.app
#   ./build.sh run        build the Mac app and open it
#   ./build.sh check      self-test (node) + export the four example trees as PNG/PDF/SVG through the real app
#   ./build.sh install    build and copy the Mac app to ~/Applications
#   ./build.sh render in.gtree out.png [--dpi 600]    export without opening a window (.png .svg .pdf)
#   ./build.sh package    Mac app for both kinds of Mac → build/GrammarTree-Mac.zip, to give to others
#   ./build.sh windows    Windows app → build/GrammarTree-Windows.zip   (needs the .NET 9 SDK; set DOTNET=…)
#   ./build.sh linux      Linux app → build/GrammarTree-Linux.tar.gz    (run ./install.sh inside it on the PC)
#                         these two also build on Windows (Git Bash) and Linux; they need Python 3
#   ./build.sh web        the editor in a browser at http://localhost:8766
set -euo pipefail
cd "$(dirname "$0")"
VERSION=1.4.1

# a Python that runs: on Windows "python3" can be a stand-in that only opens a shop page
PY=""
for p in python3 python; do if "$p" -c "" >/dev/null 2>&1; then PY="$p"; break; fi; done
need_python() { [ -n "$PY" ] || { echo "No Python 3 found. Install it first."; exit 1; }; }

case "${1:-}" in
web) need_python; exec "$PY" -m http.server 8766 --directory web ;;
windows)
    DOTNET="${DOTNET:-$(command -v dotnet || true)}"
    [ -n "$DOTNET" ] || { echo "No .NET SDK found. Install the .NET 9 SDK or set DOTNET=/path/to/dotnet"; exit 1; }
    export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1
    need_python
    "$PY" tools/make-icon.py windows/app.ico
    rm -rf build/windows build/GrammarTree-Windows.zip
    OUT="build/windows/Grammar Tree"
    "$DOTNET" publish windows/GrammarTree.csproj -c Release -r win-x64 --self-contained true -p:DebugType=none \
        -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:EnableWindowsTargeting=true -o "$OUT" | tail -3
    rm -f "$OUT"/*.pdb "$OUT"/*.xml
    cp -R web "$OUT/web"
    cp windows/*.txt windows/*.cmd "$OUT/"
    cp LICENSE "$OUT/LICENSE.txt"
    "$PY" - <<'PY'
import pathlib, zipfile
top = pathlib.Path("build/windows/Grammar Tree")
for f in [*top.glob("*.txt"), *top.glob("*.cmd")]:      # Windows line ends
    f.write_bytes(f.read_bytes().replace(b"\r\n", b"\n").replace(b"\n", b"\r\n"))
with zipfile.ZipFile("build/GrammarTree-Windows.zip", "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted(top.rglob("*")):
        if f.is_file() and f.name != ".DS_Store":
            z.write(f, f.relative_to(top.parent))
PY
    rm -rf windows/bin windows/obj
    echo "Windows app: build/GrammarTree-Windows.zip (unzip on a PC and read START HERE.txt)"
    exit 0 ;;
linux)
    need_python
    rm -rf build/linux build/GrammarTree-Linux.tar.gz
    mkdir -p build/linux/grammar-tree
    cp -R web build/linux/grammar-tree/web
    cp linux/*.py linux/*.txt linux/*.xml linux/grammar-tree.desktop linux/install.sh LICENSE build/linux/grammar-tree/
    "$PY" tools/make-icon.py build/linux/grammar-tree/grammar-tree.png
    chmod +x build/linux/grammar-tree/grammartree.py build/linux/grammar-tree/install.sh
    # the same owner for every file, whoever builds it, and no Mac extras
    "$PY" - <<'PY'
import tarfile
def plain(t):
    if t.name.endswith((".DS_Store", ".pyc", "__pycache__")):
        return None
    t.uid = t.gid = 0
    t.uname = t.gname = ""
    return t
with tarfile.open("build/GrammarTree-Linux.tar.gz", "w:gz", format=tarfile.GNU_FORMAT) as t:
    t.add("build/linux/grammar-tree", "grammar-tree", filter=plain)
PY
    echo "Linux app: build/GrammarTree-Linux.tar.gz (unpack on the PC and read START HERE.txt)"
    exit 0 ;;
esac

# ---------------------------------------------------------------- Mac
if ! xcodebuild -license check >/dev/null 2>&1 && [ -d /Library/Developer/CommandLineTools ]; then
    export DEVELOPER_DIR=/Library/Developer/CommandLineTools
fi
mac_build() {        # extra arguments go to swift; prints where the program is
    (cd mac && nice -n 10 swift build -c release --scratch-path .build "$@" 2>&1 | grep -E "error|warning|Build complete" | tail -15) >&2
    echo "$(cd mac && swift build -c release --scratch-path .build "$@" --show-bin-path)/GrammarTree"
}
if [ "${1:-}" = package ]; then
    mkdir -p build
    BIN=build/GrammarTree-universal
    # some Swift versions put both kinds in the same place: set each one aside as it is made
    for arch in arm64 x86_64; do cp "$(mac_build --triple $arch-apple-macosx13.0 -Xswiftc -DDOWNLOAD)" "$BIN-$arch"; done
    lipo -create "$BIN-arm64" "$BIN-x86_64" -output "$BIN"
    rm -f "$BIN-arm64" "$BIN-x86_64"
    strip -S "$BIN"       # the debug notes name the folders of the computer that built it
else
    BIN="$(mac_build)"
fi
[ -x "$BIN" ] || { echo "Mac build failed"; exit 1; }

APP="build/Grammar Tree.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp "$BIN" "$APP/Contents/MacOS/GrammarTree"
cp -R web "$APP/Contents/Resources/web"
rm -rf build/AppIcon.iconset
"$BIN" --make-icon build/AppIcon.iconset
iconutil -c icns build/AppIcon.iconset -o "$APP/Contents/Resources/AppIcon.icns"
cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Grammar Tree</string>
<key>CFBundleDisplayName</key><string>Grammar Tree</string>
<key>CFBundleIdentifier</key><string>local.grammartree.app</string>
<key>CFBundleExecutable</key><string>GrammarTree</string>
<key>CFBundleIconFile</key><string>AppIcon</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>$VERSION</string>
<key>CFBundleVersion</key><string>1</string>
<key>NSHumanReadableCopyright</key><string>Grammar Tree</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>NSHighResolutionCapable</key><true/>
<key>LSApplicationCategoryType</key><string>public.app-category.education</string>
<key>CFBundleDocumentTypes</key><array>
<dict><key>CFBundleTypeName</key><string>Grammar Tree</string><key>CFBundleTypeRole</key><string>Editor</string>
<key>LSHandlerRank</key><string>Owner</string><key>LSItemContentTypes</key><array><string>local.grammartree.tree</string></array></dict>
</array>
<key>UTExportedTypeDeclarations</key><array><dict>
<key>UTTypeIdentifier</key><string>local.grammartree.tree</string>
<key>UTTypeDescription</key><string>Grammar Tree</string>
<key>UTTypeConformsTo</key><array><string>public.json</string><string>public.data</string></array>
<key>UTTypeTagSpecification</key><dict><key>public.filename-extension</key><array><string>gtree</string></array></dict>
</dict></array>
</dict></plist>
PLIST
codesign --force -s - "$APP" 2>/dev/null && echo "Signed (ad-hoc): $APP"
echo "Built: $APP"

case "${1:-}" in
run) open "$APP" ;;
package)
    rm -rf build/mac build/GrammarTree-Mac.zip "$BIN"
    mkdir -p "build/mac/Grammar Tree"
    ditto "$APP" "build/mac/Grammar Tree/Grammar Tree.app"
    cp "mac/START HERE.txt" "build/mac/Grammar Tree/"
    cp LICENSE "build/mac/Grammar Tree/LICENSE.txt"
    ditto -c -k --norsrc --noextattr --keepParent "build/mac/Grammar Tree" build/GrammarTree-Mac.zip
    echo "Mac download: build/GrammarTree-Mac.zip ($(lipo -archs "$APP/Contents/MacOS/GrammarTree"))" ;;
render) shift; "$APP/Contents/MacOS/GrammarTree" --render "$@" ;;
install)
    mkdir -p "$HOME/Applications"
    osascript -e 'tell application id "local.grammartree.app" to quit' >/dev/null 2>&1 || true
    rm -rf "$HOME/Applications/Grammar Tree.app"
    cp -R "$APP" "$HOME/Applications/"
    echo "Installed: ~/Applications/Grammar Tree.app" ;;
check)
    node tests/test.js build/check
    for f in tests/*.test.js tests/*_test.js; do node "$f"; done
    python3 tests/test_safefile.py
    python3 tests/test_linux_shell.py
    mkdir -p build/check
    for n in 1 2 3 4; do
        node -e "
const fs=require('fs'),vm=require('vm');const c={};c.globalThis=c;vm.createContext(c);vm.runInContext(fs.readFileSync('web/js/samples.js','utf8'),c);
const s=c.GT.SAMPLES[$n-1];fs.writeFileSync('build/check/example-$n.gtree',JSON.stringify({format:'grammar-tree',version:1,text:s.text,style:{}},null,2));"
        for ext in png pdf svg; do "$APP/Contents/MacOS/GrammarTree" --render "build/check/example-$n.gtree" "build/check/example-$n.$ext"; done
    done
    echo "Check files: build/check" ;;
esac
