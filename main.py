"""Barbu — desktop app: opens the game (web/index.html) in a window.

    python main.py            start the game
    python main.py --debug    same, with the browser developer tools

The game itself is written in HTML/CSS/JavaScript (folder web/). This file creates the window
and gives the game a place to save (see barbu/storage.py). On Windows, the installed game
also handles "Barbu.exe --uninstall" (Settings > Apps > Uninstall).
"""

from __future__ import annotations

import sys
from pathlib import Path

import webview

from barbu import APP_NAME
from barbu.install import uninstall_if_requested
from barbu.storage import Storage


def web_folder() -> Path:
    """Folder with index.html: next to this file, or inside the built app."""
    base = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
    return base / "web"


def main() -> None:
    if uninstall_if_requested():
        return
    webview.create_window(
        APP_NAME,
        str(web_folder() / "index.html"),  # a plain path: pywebview opens it as a local file
        js_api=Storage(),
        width=1366,
        height=860,
        min_size=(1100, 720),
        background_color="#14171C",
    )
    # Linux: Qt WebEngine is shipped with the app, so there is nothing else to install
    gui = "qt" if sys.platform.startswith("linux") else None
    webview.start(gui=gui, debug="--debug" in sys.argv)


if __name__ == "__main__":
    main()
