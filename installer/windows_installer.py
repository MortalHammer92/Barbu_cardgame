"""Barbu's Windows installer (built as a single .exe by scripts/build.py).

Same idea as Pocket Book and Mutatio, without Inno Setup: a small "Install" window,
then a copy into %LOCALAPPDATA%\\Programs\\Barbu, Desktop and Start menu shortcuts,
and an entry in Settings > Apps. No administrator rights needed.
"""

from __future__ import annotations

import subprocess
import sys
import threading
from pathlib import Path

import webview

from barbu import APP_NAME, VERSION, install
from barbu.i18n import LANGUAGES, system_language
from barbu.storage import remember_language

RESOURCES = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))


class InstallerApi:
    def __init__(self) -> None:
        self._window = None
        self._state = {"step": "welcome", "pct": 0, "error": None}
        self._language = system_language()

    def info(self) -> dict:
        return {"name": APP_NAME, "version": VERSION, "already": install.already_installed(),
                "language": self._language, "languages": LANGUAGES}

    def choose_language(self, code: str) -> str:
        self._language = code if code in LANGUAGES else self._language
        return self._language

    def install(self) -> bool:
        if self._state["step"] == "in_progress":
            return False
        self._state = {"step": "in_progress", "pct": 0, "error": None}
        threading.Thread(target=self._install, daemon=True).start()
        return True

    def _install(self) -> None:
        def advance(fraction: float) -> None:
            self._state["pct"] = round(fraction * 95)
        try:
            install.install(RESOURCES / "app.zip", advance)
            remember_language(self._language)  # the game opens in the language chosen here
            self._state = {"step": "finished", "pct": 100, "error": None}
        except PermissionError:
            self._state = {"step": "error", "pct": 0, "error": "app_open"}
        except Exception as error:  # noqa: BLE001 - any failure is shown to the user in the installer window
            self._state = {"step": "error", "pct": 0, "error": str(error)}

    def state(self) -> dict:
        return dict(self._state)

    def launch(self) -> None:
        exe = install.paths()["exe"]
        subprocess.Popen([str(exe)], cwd=str(exe.parent))
        self.close()

    def close(self) -> None:
        if self._window:
            self._window.destroy()


def main() -> None:
    api = InstallerApi()
    window = webview.create_window(f"{APP_NAME} {VERSION}", str(RESOURCES / "page" / "install.html"),
                                   js_api=api, width=600, height=470, resizable=False,
                                   background_color="#14171C")
    api._window = window
    webview.start()


if __name__ == "__main__":
    main()
