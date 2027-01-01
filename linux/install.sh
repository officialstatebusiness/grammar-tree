#!/bin/sh
# Installs Grammar Tree for this user only (no root needed): the app, a menu entry, the .gtree file type and a
# grammar-tree command.   ./install.sh --remove   takes all of that away again.
# My trees and the settings are in the same folder, next to app/; neither command touches them.
set -eu
HERE="$(cd "$(dirname "$0")" && pwd)"
SHARE="${XDG_DATA_HOME:-$HOME/.local/share}"
DATA="$SHARE/grammar-tree"
APP="$DATA/app"
BIN="$HOME/.local/bin"
ENTRY="$SHARE/applications/grammar-tree.desktop"
ICON="$SHARE/icons/hicolor/256x256/apps/grammar-tree.png"
TYPE="$SHARE/mime/packages/grammar-tree.xml"

tell_desktop() {     # the menu and the file manager look again; a desktop without these tools does so by itself
  if command -v update-mime-database >/dev/null; then update-mime-database "$SHARE/mime" || true; fi
  if command -v update-desktop-database >/dev/null; then update-desktop-database "$SHARE/applications" || true; fi
}
remove_app() {       # the second line: where versions before app/ existed put their files
  rm -rf "$APP"
  rm -rf "$DATA/web" "$DATA/__pycache__" "$DATA/grammartree.py" "$DATA/safefile.py" "$DATA/grammar-tree.png"
}

if [ "${1:-}" = "--remove" ]; then
  remove_app
  rm -f "$BIN/grammar-tree" "$ENTRY" "$ICON" "$TYPE"
  if [ -d "$SHARE/mime" ]; then tell_desktop; fi
  echo "Removed. My trees and your settings are still in $DATA"
  exit 0
fi

# the first Python that has GTK and WebKitGTK: a Python installed by hand often has neither, the system's own may
PY=""
for p in "$(command -v python3 || true)" /usr/bin/python3; do
  if [ -x "$p" ] && "$p" -B "$HERE/grammartree.py" --check 2>/dev/null; then PY="$p"; break; fi
done
if [ -z "$PY" ]; then
  echo "Not installed: something is missing on this computer." >&2
  if [ -x /usr/bin/python3 ]; then /usr/bin/python3 -B "$HERE/grammartree.py" --check || true
  elif command -v python3 >/dev/null; then python3 -B "$HERE/grammartree.py" --check || true
  else echo "Grammar Tree needs Python 3. Install python3 with your system's software installer, then run this again." >&2; fi
  exit 1
fi

remove_app
mkdir -p "$APP" "$BIN" "$(dirname "$ENTRY")" "$(dirname "$ICON")" "$(dirname "$TYPE")"
cp -R "$HERE/web" "$HERE/grammartree.py" "$HERE/safefile.py" "$HERE/selftest.py" "$HERE/LICENSE" "$APP/"
if [ -f "$HERE/grammar-tree.png" ]; then cp "$HERE/grammar-tree.png" "$APP/"; cp "$HERE/grammar-tree.png" "$ICON"; fi
printf '#!/bin/sh\nexec "%s" "$(dirname "$(readlink -f "$0")")/grammartree.py" "$@"\n' "$PY" > "$APP/grammar-tree"
chmod +x "$APP/grammar-tree" "$APP/grammartree.py"
ln -sf "$APP/grammar-tree" "$BIN/grammar-tree"
# the menu does not always know ~/.local/bin, so its entry names the whole path
grep -v '^Exec=' "$HERE/grammar-tree.desktop" > "$ENTRY"
printf 'Exec="%s/grammar-tree" %%f\n' "$APP" >> "$ENTRY"
cp "$HERE/grammar-tree.xml" "$TYPE"
tell_desktop
if command -v xdg-mime >/dev/null; then xdg-mime default grammar-tree.desktop application/x-grammar-tree || true; fi

echo "Installed. Open Grammar Tree from the app menu, or double-click a .gtree file."
case ":$PATH:" in
  *":$BIN:"*) echo "In a terminal: grammar-tree" ;;
  *) echo "In a terminal: $BIN/grammar-tree" ;;
esac
