"""Windows install and uninstall, without Inno Setup (same approach as Pocket Book and Mutatio).

- The installer (installer/windows_installer.py) unpacks the game into
  %LOCALAPPDATA%\\Programs\\Barbu, creates the shortcuts (Desktop and Start menu)
  and registers the game in Settings > Apps.
- The installed game uninstalls itself:  Barbu.exe --uninstall
No administrator rights are needed: everything happens in the user's profile.
"""

from __future__ import annotations

import contextlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile
from collections.abc import Callable
from datetime import datetime
from pathlib import Path

from . import APP_NAME, VERSION
from .i18n import system_language, text

PUBLISHER = "Louis Hautefort-Ferber"
UNINSTALL_KEY = rf"Software\Microsoft\Windows\CurrentVersion\Uninstall\{APP_NAME}"
NO_WINDOW = 0x08000000  # CREATE_NO_WINDOW


def special_folder(number: int, fallback: Path) -> Path:
    """Windows special folder: Desktop = 0x10, Start menu Programs = 0x02."""
    try:
        import ctypes
        from ctypes import wintypes
        buffer = ctypes.create_unicode_buffer(wintypes.MAX_PATH)
        if ctypes.windll.shell32.SHGetFolderPathW(None, number, None, 0, buffer) == 0:
            return Path(buffer.value)
    except (ImportError, AttributeError, OSError):
        pass  # not on Windows, or the folder is not set up: use the usual place
    return fallback


def paths() -> dict[str, Path]:
    base = Path(os.environ.get("LOCALAPPDATA") or (Path.home() / "AppData" / "Local"))
    folder = base / "Programs" / APP_NAME
    return {
        "folder": folder,
        "exe": folder / f"{APP_NAME}.exe",
        "desktop": special_folder(0x10, Path.home() / "Desktop") / f"{APP_NAME}.lnk",
        "menu": special_folder(0x02, Path.home()) / f"{APP_NAME}.lnk",
    }


def already_installed() -> bool:
    return paths()["exe"].exists()


# ------------------------------------------------------------------ copying files

def unpack(archive: Path, destination: Path, progress: Callable[[float], None] | None = None) -> None:
    """Unpacks the game into `destination`, replacing a previous version.

    It is unpacked next to it first (.new folder), then swapped: if anything fails,
    the old version stays intact. Raises PermissionError if the game is still open.
    """
    progress = progress or (lambda _p: None)
    new = destination.with_name(destination.name + ".new")
    old = destination.with_name(destination.name + ".old")
    shutil.rmtree(new, ignore_errors=True)
    shutil.rmtree(old, ignore_errors=True)
    new.mkdir(parents=True)
    with zipfile.ZipFile(archive) as z:
        members = z.infolist()
        root = new.resolve()
        for i, member in enumerate(members, 1):
            if not (new / member.filename).resolve().is_relative_to(root):
                raise ValueError(f"Invalid path in the archive: {member.filename}")
            z.extract(member, new)
            if i % 25 == 0 or i == len(members):
                progress(i / len(members))
    if destination.exists():
        destination.rename(old)  # PermissionError here if the game is open
    new.rename(destination)
    shutil.rmtree(old, ignore_errors=True)


def size_kb(folder: Path) -> int:
    return max(1, sum(f.stat().st_size for f in folder.rglob("*") if f.is_file()) // 1024)


# ------------------------------------------------------------------ shortcuts and registry

def create_shortcut(link: Path, target: Path) -> None:
    """A .lnk shortcut, created with the tool built into Windows (WScript.Shell).
    Paths go through environment variables: no quoting problems with accents or spaces."""
    link.parent.mkdir(parents=True, exist_ok=True)
    script = ("$r = (New-Object -ComObject WScript.Shell).CreateShortcut($env:BARBU_LINK);"
              "$r.TargetPath = $env:BARBU_TARGET;"
              "$r.WorkingDirectory = Split-Path $env:BARBU_TARGET;"
              "$r.IconLocation = $env:BARBU_TARGET + ',0';"
              f"$r.Description = '{APP_NAME}';"
              "$r.Save()")
    env = dict(os.environ, BARBU_LINK=str(link), BARBU_TARGET=str(target))
    subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass",
                    "-Command", script], env=env, check=True, timeout=30, creationflags=NO_WINDOW)


def register_in_windows(exe: Path) -> None:
    """Shows the game in Settings > Apps, with an Uninstall button."""
    import winreg
    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, UNINSTALL_KEY) as key:
        for name, value in {
            "DisplayName": APP_NAME,
            "DisplayVersion": VERSION,
            "Publisher": PUBLISHER,
            "DisplayIcon": f"{exe},0",
            "InstallLocation": str(exe.parent),
            "UninstallString": f'"{exe}" --uninstall',
            "InstallDate": datetime.now().strftime("%Y%m%d"),
        }.items():
            winreg.SetValueEx(key, name, 0, winreg.REG_SZ, value)
        for name, value in (("NoModify", 1), ("NoRepair", 1), ("EstimatedSize", size_kb(exe.parent))):
            winreg.SetValueEx(key, name, 0, winreg.REG_DWORD, value)


def install(archive: Path, progress: Callable[[float], None] | None = None) -> Path:
    """Full install. Returns the path of the installed game."""
    c = paths()
    unpack(archive, c["folder"], progress)
    # A missing shortcut or registration does not stop the game from working
    for link in (c["menu"], c["desktop"]):
        with contextlib.suppress(OSError, subprocess.SubprocessError):
            create_shortcut(link, c["exe"])
    with contextlib.suppress(OSError, ImportError):
        register_in_windows(c["exe"])
    return c["exe"]


# ------------------------------------------------------------------ uninstall

def uninstall() -> None:
    """Removes the shortcuts, the registration and the program."""
    c = paths()
    for link in (c["desktop"], c["menu"]):
        with contextlib.suppress(OSError):
            link.unlink(missing_ok=True)
    with contextlib.suppress(OSError, ImportError):
        import winreg
        winreg.DeleteKey(winreg.HKEY_CURRENT_USER, UNINSTALL_KEY)
    delete_after_exit(c["folder"])


def delete_after_exit(folder: Path) -> None:
    """The program is running from `folder`, so Windows will not let it delete itself.
    A small batch file waits a few seconds (until the game has closed), deletes the folder,
    then deletes itself. Refuses any folder that is not our own install folder."""
    if folder.name != APP_NAME or folder.parent.name != "Programs":
        raise ValueError(f"Refusing to delete an unexpected folder: {folder}")
    script = Path(tempfile.gettempdir()) / f"{APP_NAME}-uninstall.cmd"
    script.write_text(
        "@echo off\r\n"
        "ping 127.0.0.1 -n 4 > nul\r\n"
        f'rmdir /s /q "{folder}"\r\n'
        'del "%~f0"\r\n',
        encoding="utf-8",
    )
    subprocess.Popen(["cmd", "/c", str(script)], creationflags=NO_WINDOW, cwd=str(Path.home()))


def message_box(message: str, question: bool = False, careful: bool = False) -> bool:
    """Native Windows message box (no dependency). Returns True for Yes/OK.
    careful: a question with a warning icon and "No" selected by default."""
    import ctypes
    if careful:
        style = 0x04 | 0x30 | 0x100  # MB_YESNO | MB_ICONWARNING | MB_DEFBUTTON2
    else:
        style = (0x04 | 0x20) if question else 0x40  # MB_YESNO | MB_ICONQUESTION, else MB_ICONINFORMATION
    return ctypes.windll.user32.MessageBoxW(None, message, APP_NAME, style | 0x10000) in (1, 6)


def game_language(data_file: Path) -> str:
    """The language chosen in the game, for the uninstall messages."""
    try:
        settings = json.loads(json.loads(data_file.read_text(encoding="utf-8"))["barbu.settings"])
        return settings.get("language") or system_language()
    except (OSError, ValueError, KeyError, TypeError):
        return system_language()


def uninstall_if_requested() -> bool:
    """Called at start-up. Returns True if the game must stop (it was asked to uninstall)."""
    if "--uninstall" not in sys.argv or sys.platform != "win32":
        return False
    from .storage import data_file, data_folder
    language = game_language(data_file())
    if not message_box(text("uninstall?", language, name=APP_NAME), question=True):
        return True
    if message_box(text("delete data?", language), careful=True):
        shutil.rmtree(data_folder(), ignore_errors=True)
    uninstall()
    message_box(text("uninstalled", language, name=APP_NAME))
    return True
