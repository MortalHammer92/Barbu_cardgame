"""The saved game and the settings, kept in one JSON file of the user's folder.

The game (web/js/app.js) reads and writes them through window.pywebview.api, so they survive
closing the app:  %LOCALAPPDATA%\\Barbu\\data.json on Windows,
~/Library/Application Support/Barbu on macOS, ~/.local/share/Barbu on Linux.
"""

from __future__ import annotations

import contextlib
import json
import os
import re
import sys
import tempfile
import threading
from pathlib import Path

from . import APP_NAME


def data_folder() -> Path:
    if sys.platform == "win32":
        root = Path(os.environ.get("LOCALAPPDATA") or Path.home() / "AppData" / "Local")
    elif sys.platform == "darwin":
        root = Path.home() / "Library" / "Application Support"
    else:
        root = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local" / "share")
    folder = root / APP_NAME
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def data_file() -> Path:
    return data_folder() / "data.json"


class Storage:
    """Called from JavaScript (window.pywebview.api): a small key → text store in one JSON file."""

    def __init__(self, path: Path | None = None) -> None:
        self._path = path or data_file()
        self._lock = threading.Lock()
        self._data = self._read()

    def _read(self) -> dict:
        try:
            data = json.loads(self._path.read_text(encoding="utf-8"))
            return data if isinstance(data, dict) else {}
        except (OSError, ValueError):
            return {}  # first launch, or a damaged file: start fresh

    def load(self) -> dict:
        with self._lock:
            return dict(self._data)

    def save(self, key: str, value: str | None) -> bool:
        with self._lock:
            if value is None:
                self._data.pop(key, None)
            else:
                self._data[key] = value
            # Write to a temporary file first, then replace: the file is never left half-written
            handle, temporary = tempfile.mkstemp(dir=self._path.parent, suffix=".tmp")
            with os.fdopen(handle, "w", encoding="utf-8") as file:
                json.dump(self._data, file, ensure_ascii=False)
            os.replace(temporary, self._path)
        return True

    # The game journal (web/js/journal.js), only on a computer where it was switched on

    def journal_enabled(self) -> bool:
        return journal_folder() is not None

    def append_journal(self, name: str, text: str) -> bool:
        folder = journal_folder()
        if folder is None or not re.fullmatch(r"[\w-]+\.txt", name):
            return False
        with (folder / name).open("a", encoding="utf-8") as file:
            file.write(text)
        return True


def journal_folder() -> Path | None:
    """Where the game journal is written, if it was switched on with journal_on.bat."""
    try:
        folder = Path((data_folder() / "journal-folder.txt").read_text(encoding="utf-8").strip())
    except OSError:
        return None
    return folder if folder.is_dir() else None


def remember_language(language: str, path: Path | None = None) -> None:
    """The installer writes the language chosen there, so the game opens in it."""
    storage = Storage(path)
    settings = {}
    with contextlib.suppress(ValueError):
        settings = json.loads(storage.load().get("barbu.settings") or "{}")
    settings["language"] = language
    storage.save("barbu.settings", json.dumps(settings))
