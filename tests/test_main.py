"""Tests of the desktop side (barbu/ and main.py). Run with: python -m pytest -q"""

import json
import sys
import types
import zipfile
from pathlib import Path

import pytest

# The tests do not need a window: replace pywebview if it is not installed
sys.modules.setdefault("webview", types.ModuleType("webview"))
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import main  # noqa: E402
from barbu import i18n, install  # noqa: E402
from barbu import storage as storage_module  # noqa: E402
from barbu.storage import Storage, remember_language  # noqa: E402


def test_storage_keeps_values_between_launches(tmp_path):
    path = tmp_path / "data.json"
    storage = Storage(path)
    storage.save("barbu.settings", '{"language": "fr"}')
    storage.save("barbu.game", '{"phase": "playing"}')
    storage.save("barbu.game", None)  # a finished game is removed

    again = Storage(path)
    assert again.load() == {"barbu.settings": '{"language": "fr"}'}
    assert json.loads(path.read_text(encoding="utf-8")) == {"barbu.settings": '{"language": "fr"}'}


def test_a_damaged_save_file_does_not_stop_the_game(tmp_path):
    path = tmp_path / "data.json"
    path.write_text("{ not json", encoding="utf-8")
    assert Storage(path).load() == {}


def test_the_language_chosen_in_the_installer_is_kept(tmp_path):
    path = tmp_path / "data.json"
    Storage(path).save("barbu.settings", json.dumps({"table": "deco"}))
    remember_language("de", path)
    settings = json.loads(Storage(path).load()["barbu.settings"])
    assert settings == {"table": "deco", "language": "de"}
    assert install.game_language(path) == "de"


def test_the_journal_is_off_unless_switched_on(tmp_path, monkeypatch):
    monkeypatch.setattr(storage_module, "data_folder", lambda: tmp_path)
    storage = Storage(tmp_path / "data.json")
    assert not storage.journal_enabled()
    assert not storage.append_journal("game.txt", "nothing")

    folder = tmp_path / "journal"
    folder.mkdir()
    (tmp_path / "journal-folder.txt").write_text(str(folder), encoding="utf-8")
    assert storage.journal_enabled()
    assert storage.append_journal("2026-12-02_09h12.txt", "Hand 1\n")
    assert storage.append_journal("2026-12-02_09h12.txt", "Hand 2\n")
    assert (folder / "2026-12-02_09h12.txt").read_text(encoding="utf-8") == "Hand 1\nHand 2\n"
    assert not storage.append_journal("../outside.txt", "no")  # only plain file names


def test_the_game_files_are_found():
    assert (main.web_folder() / "index.html").is_file()
    scripts = ("cards", "rules", "game", "ai", "i18n", "themes", "decks", "tutorial", "names", "ui", "dialogs",
               "dealing", "new-game", "hand-input", "photo", "settings", "tutorial-screen", "seats", "net", "lobby",
               "online", "sound", "storage", "app")
    for script in scripts:
        assert (main.web_folder() / "js" / f"{script}.js").is_file()


def test_installer_files_are_there():
    page = ROOT / "installer" / "page"
    for name in ("install.html", "translations.js", "logo.png"):
        assert (page / name).is_file()
    assert (ROOT / "installer" / "linux" / "installer.sh").is_file()


def test_unpack_replaces_the_previous_version(tmp_path):
    archive = tmp_path / "app.zip"
    with zipfile.ZipFile(archive, "w") as z:
        z.writestr("Barbu.exe", "new")
    destination = tmp_path / "Programs" / "Barbu"
    destination.mkdir(parents=True)
    (destination / "old.txt").write_text("old")
    install.unpack(archive, destination)
    assert (destination / "Barbu.exe").read_text() == "new"
    assert not (destination / "old.txt").exists()


def test_uninstall_messages_exist_in_every_language():
    for key in i18n.TEXTS:
        for language in i18n.LANGUAGES:
            assert i18n.text(key, language, name="Barbu")


def test_nothing_happens_without_the_uninstall_option():
    assert install.uninstall_if_requested() is False


def test_uninstall_only_ever_deletes_its_own_folder(tmp_path):
    with pytest.raises(ValueError):
        install.delete_after_exit(tmp_path)  # not ...\Programs\Barbu
    with pytest.raises(ValueError):
        install.delete_after_exit(tmp_path / "Programs" / "Something")
