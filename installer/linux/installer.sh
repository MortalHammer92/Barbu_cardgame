#!/usr/bin/env bash
# Installs (or uninstalls with --uninstall) Barbu for the current user, without sudo:
#   ~/.local/share/Barbu/            the game
#   ~/.local/bin/barbu               the command
#   ~/.local/share/applications/     the applications menu entry (+ a shortcut on the desktop)
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
name="Barbu"
target="$HOME/.local/share/$name-app"
cli="$HOME/.local/bin/barbu"
launcher="$HOME/.local/share/applications/barbu.desktop"
desktop="$(xdg-user-dir DESKTOP 2>/dev/null || echo "$HOME/Desktop")"
on_desktop="$desktop/barbu.desktop"

if [ "${1:-}" = "--uninstall" ]; then
  rm -rf "$target" "$cli" "$launcher" "$on_desktop"
  echo "$name has been uninstalled. (Your saved game stays in ~/.local/share/$name.)"
  exit 0
fi

rm -rf "$target"
mkdir -p "$target" "$(dirname "$cli")" "$(dirname "$launcher")"
cp -a "$here/." "$target/"
ln -sf "$target/$name" "$cli"
cat > "$launcher" <<DESKTOP
[Desktop Entry]
Type=Application
Name=$name
Comment=The card game where the fewest points win
Comment[fr]=Le jeu de cartes où le moins de points gagne
Comment[es]=El juego de cartas donde gana quien menos puntos tiene
Comment[de]=Das Kartenspiel, bei dem die wenigsten Punkte gewinnen
Comment[it]=Il gioco di carte dove vince chi ha meno punti
Exec="$target/$name"
Icon=$target/logo.png
Terminal=false
Categories=Game;CardGame;
DESKTOP
# Shortcut on the desktop
if [ -d "$desktop" ]; then
  cp "$launcher" "$on_desktop"
  chmod +x "$on_desktop"
  command -v gio >/dev/null && gio set "$on_desktop" metadata::trusted true 2>/dev/null || true
fi
command -v update-desktop-database >/dev/null && update-desktop-database "$HOME/.local/share/applications" || true
echo "$name is installed: find it in the applications menu, on your desktop, or type barbu."
