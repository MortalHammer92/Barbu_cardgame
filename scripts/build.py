"""Builds the game for the system it runs on.

    python scripts/build.py

Windows: dist/Barbu-Setup-Windows.exe          (a single self-installing .exe)
macOS  : dist/Barbu-macOS-<AppleSilicon|Intel>.dmg
Linux  : dist/Barbu-Linux.tar.gz                (with an installer.sh)

No version number in the names: the README's "releases/latest/download/<file>" links stay
valid for every new version.
"""

from __future__ import annotations

import os
import platform
import shutil
import subprocess
import sys
import tarfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from barbu import APP_NAME  # noqa: E402

SEP = os.pathsep  # ";" on Windows, ":" elsewhere
DIST = ROOT / "dist"
BUILD = ROOT / "build"


def pyinstaller() -> None:
    """The game itself: dist/Barbu/ (Windows, Linux) or dist/Barbu.app (macOS)."""
    icon = ROOT / "assets" / ("logo.ico" if sys.platform == "win32" else "logo.png")
    command = [sys.executable, "-m", "PyInstaller", "--noconfirm", "--clean", "--windowed",
               "--name", APP_NAME, "--icon", str(icon),
               "--add-data", f"{ROOT / 'web'}{SEP}web",
               "--collect-submodules", "webview",
               "--paths", str(ROOT),
               "--distpath", str(DIST), "--workpath", str(BUILD), "--specpath", str(BUILD)]
    if sys.platform == "darwin":
        command += ["--osx-bundle-identifier", "io.github.mortalhammer92.barbu"]
    command.append(str(ROOT / "main.py"))
    print("PyInstaller…")
    subprocess.run(command, check=True, cwd=ROOT)


def windows() -> Path:
    """A single setup .exe: the game is zipped, then embedded in a small program that installs it."""
    archive = BUILD / "app.zip"
    archive.unlink(missing_ok=True)
    print("Zipping the game…")
    shutil.make_archive(str(archive.with_suffix("")), "zip", DIST / APP_NAME)
    name = f"{APP_NAME}-Setup-Windows"
    print("Installer…")
    subprocess.run([sys.executable, "-m", "PyInstaller", "--noconfirm", "--onefile", "--windowed",
                    "--name", name, "--icon", str(ROOT / "assets" / "logo.ico"),
                    "--add-data", f"{archive}{SEP}.",
                    "--add-data", f"{ROOT / 'installer' / 'page'}{SEP}page",
                    "--collect-submodules", "webview",
                    "--paths", str(ROOT),
                    "--distpath", str(DIST), "--workpath", str(BUILD / "installer"),
                    "--specpath", str(BUILD),
                    str(ROOT / "installer" / "windows_installer.py")], check=True, cwd=ROOT)
    return DIST / f"{name}.exe"


def macos() -> Path:
    """A disk image with the game and a shortcut to Applications: drag one onto the other."""
    arch = "AppleSilicon" if platform.machine() == "arm64" else "Intel"
    dmg = DIST / f"{APP_NAME}-macOS-{arch}.dmg"
    dmg.unlink(missing_ok=True)
    content = BUILD / "dmg"
    shutil.rmtree(content, ignore_errors=True)
    content.mkdir(parents=True)
    shutil.copytree(DIST / f"{APP_NAME}.app", content / f"{APP_NAME}.app", symlinks=True)
    (content / "Applications").symlink_to("/Applications")
    print("Disk image…")
    subprocess.run(["hdiutil", "create", "-volname", APP_NAME, "-srcfolder", str(content),
                    "-ov", "-format", "UDZO", str(dmg)], check=True)
    return dmg


def linux() -> Path:
    """An archive with the game and installer.sh (menu entry and desktop shortcut, no sudo)."""
    folder = DIST / APP_NAME
    shutil.copy2(ROOT / "assets" / "logo.png", folder / "logo.png")
    install = folder / "installer.sh"
    shutil.copy2(ROOT / "installer" / "linux" / "installer.sh", install)
    install.chmod(0o755)
    archive = DIST / f"{APP_NAME}-Linux.tar.gz"
    print("Archive…")
    with tarfile.open(archive, "w:gz") as tar:
        tar.add(folder, arcname=APP_NAME)
    return archive


def main() -> int:
    pyinstaller()
    if sys.platform == "win32":
        result = windows()
    elif sys.platform == "darwin":
        result = macos()
    else:
        result = linux()
    print(f"Ready: {result.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
