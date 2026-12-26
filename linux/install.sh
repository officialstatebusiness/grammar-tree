#!/bin/sh
# Installs Grammar Tree for this user only (no root needed): ~/.local/share/grammar-tree + a menu entry.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
DEST="$HOME/.local/share/grammar-tree"
python3 -c "import gi; gi.require_version('Gtk','3.0'); from gi.repository import Gtk" 2>/dev/null || {
  echo "Missing GTK for Python. Install it first, for example:"
  echo "  Debian/Ubuntu: sudo apt install python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1"
  echo "  Fedora:        sudo dnf install python3-gobject gtk3 webkit2gtk4.1"
  echo "  Arch:          sudo pacman -S python-gobject gtk3 webkit2gtk-4.1"
  exit 1; }
rm -rf "$DEST"; mkdir -p "$DEST" "$HOME/.local/bin" "$HOME/.local/share/applications" "$HOME/.local/share/icons/hicolor/256x256/apps"
cp -R "$HERE/web" "$HERE/grammartree.py" "$HERE/safefile.py" "$DEST/"
[ -f "$HERE/grammar-tree.png" ] && cp "$HERE/grammar-tree.png" "$DEST/" && cp "$HERE/grammar-tree.png" "$HOME/.local/share/icons/hicolor/256x256/apps/"
ln -sf "$DEST/grammartree.py" "$HOME/.local/bin/grammar-tree"
chmod +x "$DEST/grammartree.py"
cp "$HERE/grammar-tree.desktop" "$HOME/.local/share/applications/"
command -v update-desktop-database >/dev/null && update-desktop-database "$HOME/.local/share/applications" || true
echo "Installed. Open Grammar Tree from the app menu, or run: grammar-tree"
