"""Makes the app icons from the artwork assets/logo-source.png (the king of hearts, the "barbu").

    python scripts/make_logo.py

Writes assets/logo.png (512 px, README), assets/logo.ico (Windows icon, 16 to 256 px)
web/img/logo.png (128 px, browser tab) and web/img/logo-large.png (home screen). Needs Pillow (pip install Pillow).
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent


def square(image: Image.Image) -> Image.Image:
    """Crops the transparent margins, then centres the picture on a transparent square."""
    image = image.convert("RGBA")
    image = image.crop(image.getbbox())
    side = max(image.size)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(image, ((side - image.width) // 2, (side - image.height) // 2), image)
    return canvas


def main() -> None:
    logo = square(Image.open(ROOT / "assets" / "logo-source.png"))
    (ROOT / "web" / "img").mkdir(parents=True, exist_ok=True)
    logo.resize((512, 512), Image.LANCZOS).save(ROOT / "assets" / "logo.png", optimize=True)
    logo.resize((128, 128), Image.LANCZOS).save(ROOT / "web" / "img" / "logo.png", optimize=True)
    logo.resize((400, 400), Image.LANCZOS).save(ROOT / "web" / "img" / "logo-large.png", optimize=True)
    icon_sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
    logo.save(ROOT / "assets" / "logo.ico", sizes=icon_sizes)
    print("Icons written to assets/ and web/img/")


if __name__ == "__main__":
    main()
