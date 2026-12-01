"""Prepares the Android project made by Capacitor (npx cap add android) before it is built.

Run by GitHub Actions (.github/workflows/release.yml), after "npx cap add android":
- the game is played sideways: the screen stays in landscape (both ways);
- the app's version comes from barbu/__init__.py, like the desktop versions;
- the APK is signed with the project's key when it is given (GitHub secrets), so a new version
  installs over the old one and keeps the saved games. Without the key, Gradle signs it with a
  temporary debug key: it still installs, but an update then needs the old version removed first.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ANDROID = ROOT / "android"
sys.path.insert(0, str(ROOT))
from barbu import VERSION  # noqa: E402 - the project root is only importable after the line above

SIGNING = """
// Added by scripts/android_setup.py: sign with the project's key when it is provided
android {
    signingConfigs {
        release {
            if (System.getenv("BARBU_KEYSTORE")) {
                storeFile file(System.getenv("BARBU_KEYSTORE"))
                storePassword System.getenv("BARBU_KEYSTORE_PASSWORD")
                keyAlias "barbu"
                keyPassword System.getenv("BARBU_KEYSTORE_PASSWORD")
            }
        }
    }
    buildTypes {
        release {
            signingConfig System.getenv("BARBU_KEYSTORE") ? signingConfigs.release : signingConfigs.debug
        }
    }
}
"""


def version_code(version: str) -> int:
    """1.2.3 -> 10203: always growing, as Android requires for updates."""
    major, minor, patch = (int(part) for part in version.split("."))
    return major * 10000 + minor * 100 + patch


def main() -> None:
    manifest = ANDROID / "app" / "src" / "main" / "AndroidManifest.xml"
    text = manifest.read_text(encoding="utf-8")
    if "screenOrientation" not in text:
        text = text.replace("<activity", '<activity android:screenOrientation="sensorLandscape"', 1)
    manifest.write_text(text, encoding="utf-8")

    gradle = ANDROID / "app" / "build.gradle"
    text = gradle.read_text(encoding="utf-8")
    text = re.sub(r"versionCode \d+", f"versionCode {version_code(VERSION)}", text)
    text = re.sub(r'versionName "[^"]*"', f'versionName "{VERSION}"', text)
    if "android_setup.py" not in text:
        text += SIGNING
    gradle.write_text(text, encoding="utf-8")
    print(f"Android project ready: version {VERSION} ({version_code(VERSION)}), landscape")


if __name__ == "__main__":
    main()
