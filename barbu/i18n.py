"""The few texts of the desktop side (uninstall messages, installer language), in 5 languages."""

from __future__ import annotations

import locale
import sys

LANGUAGES = {"fr": "Français", "en": "English", "es": "Español", "de": "Deutsch", "it": "Italiano"}

TEXTS = {
    "uninstall?": {
        "en": "Uninstall {name}?",
        "fr": "Désinstaller {name} ?",
        "es": "¿Desinstalar {name}?",
        "de": "{name} deinstallieren?",
        "it": "Disinstallare {name}?",
    },
    "delete data?": {
        "en": "Also delete your saved game and your settings (photo, table, cards…)?",
        "fr": "Supprimer aussi votre partie en cours et vos réglages (photo, tapis, cartes…) ?",
        "es": "¿Borrar también tu partida guardada y tus ajustes (foto, tapete, cartas…)?",
        "de": "Auch dein gespeichertes Spiel und deine Einstellungen (Foto, Tisch, Karten…) löschen?",
        "it": "Eliminare anche la partita salvata e le impostazioni (foto, tappeto, carte…)?",
    },
    "uninstalled": {
        "en": "{name} has been uninstalled.",
        "fr": "{name} a été désinstallé.",
        "es": "{name} se ha desinstalado.",
        "de": "{name} wurde deinstalliert.",
        "it": "{name} è stato disinstallato.",
    },
}


def system_language() -> str:
    """The language of the computer if the game knows it, French otherwise."""
    code = ""
    try:
        if sys.platform == "win32":
            import ctypes
            code = locale.windows_locale.get(ctypes.windll.kernel32.GetUserDefaultUILanguage(), "")
        else:
            code = locale.getlocale()[0] or ""
    except (AttributeError, OSError, ValueError):
        pass  # unknown system language: French
    code = code[:2].lower()
    return code if code in LANGUAGES else "fr"


def text(key: str, language: str, **values) -> str:
    entry = TEXTS[key]
    return entry.get(language, entry["en"]).format(**values)
