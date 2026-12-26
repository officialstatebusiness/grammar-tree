#!/bin/bash
# Builds Grammar Tree.
#   ./build.sh            Mac app → build/Grammar Tree.app
#   ./build.sh run        build the Mac app and open it
#   ./build.sh check      self-test (node) + export the four example trees as PNG/PDF/SVG through the real app
#   ./build.sh install    build and copy the Mac app to ~/Applications
#   ./build.sh render in.gtree out.png [--dpi 600]    export without opening a window (.png .svg .pdf)
#   ./build.sh windows    Windows app → build/GrammarTree-Windows.zip   (needs the .NET 9 SDK; set DOTNET=…)
#   ./build.sh linux      Linux app → build/GrammarTree-Linux.tar.gz    (run ./install.sh inside it on the PC)
#   ./build.sh web        the editor in a browser at http://localhost:8766
set -euo pipefail
cd "$(dirname "$0")"
VERSION=1.4.1

case "${1:-}" in
web) exec python3 -m http.server 8766 --directory web ;;
windows)
    DOTNET="${DOTNET:-$(command -v dotnet || true)}"
    [ -n "$DOTNET" ] || { echo "No .NET SDK found. Install the .NET 9 SDK or set DOTNET=/path/to/dotnet"; exit 1; }
    export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1
    if [ -f build/AppIcon.iconset/icon_256x256.png ]; then
        python3 - <<'PY'
import struct
sizes = [("build/AppIcon.iconset/icon_16x16.png", 16), ("build/AppIcon.iconset/icon_32x32.png", 32), ("build/AppIcon.iconset/icon_128x128.png", 128), ("build/AppIcon.iconset/icon_256x256.png", 256)]
blobs = [open(p, "rb").read() for p, _ in sizes]
out = struct.pack("<HHH", 0, 1, len(blobs)); off = 6 + 16 * len(blobs)
for (p, s), b in zip(sizes, blobs):
    out += struct.pack("<BBBBHHII", s % 256, s % 256, 0, 0, 1, 32, len(b), off); off += len(b)
open("windows/app.ico", "wb").write(out + b"".join(blobs))
PY
    fi
    rm -rf build/windows
    "$DOTNET" publish windows/GrammarTree.csproj -c Release -r win-x64 --self-contained true -p:DebugType=none \
        -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:EnableWindowsTargeting=true -o build/windows | tail -3
    rm -f build/windows/*.pdb
    cp -R web build/windows/web
    rm -f build/GrammarTree-Windows.zip
    (cd build/windows && zip -qr ../GrammarTree-Windows.zip .)
    rm -rf windows/bin windows/obj
    echo "Windows app: build/GrammarTree-Windows.zip (unzip on a PC and run GrammarTree.exe)"
    exit 0 ;;
linux)
    rm -rf build/linux build/GrammarTree-Linux.tar.gz
    mkdir -p build/linux/grammar-tree
    cp -R web build/linux/grammar-tree/web
    cp linux/grammartree.py linux/safefile.py linux/grammar-tree.desktop linux/install.sh build/linux/grammar-tree/
    [ -f build/AppIcon.iconset/icon_256x256.png ] && cp build/AppIcon.iconset/icon_256x256.png build/linux/grammar-tree/grammar-tree.png
    chmod +x build/linux/grammar-tree/grammartree.py build/linux/grammar-tree/install.sh
    tar -czf build/GrammarTree-Linux.tar.gz -C build/linux grammar-tree
    echo "Linux app: build/GrammarTree-Linux.tar.gz (unpack on the PC, then run ./install.sh)"
    exit 0 ;;
esac

# ---------------------------------------------------------------- Mac
if ! xcodebuild -license check >/dev/null 2>&1 && [ -d /Library/Developer/CommandLineTools ]; then
    export DEVELOPER_DIR=/Library/Developer/CommandLineTools
fi
(cd mac && nice -n 10 swift build -c release --scratch-path .build 2>&1 | grep -E "error|warning|Build complete" | tail -15)
BIN="$(cd mac && swift build -c release --scratch-path .build --show-bin-path)/GrammarTree"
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
    mkdir -p build/check
    for n in 1 2 3 4; do
        node -e "
const fs=require('fs'),vm=require('vm');const c={};c.globalThis=c;vm.createContext(c);vm.runInContext(fs.readFileSync('web/js/samples.js','utf8'),c);
const s=c.GT.SAMPLES[$n-1];fs.writeFileSync('build/check/example-$n.gtree',JSON.stringify({format:'grammar-tree',version:1,text:s.text,style:{}},null,2));"
        for ext in png pdf svg; do "$APP/Contents/MacOS/GrammarTree" --render "build/check/example-$n.gtree" "build/check/example-$n.$ext"; done
    done
    echo "Check files: build/check" ;;
esac
