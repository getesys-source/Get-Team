#!/usr/bin/env python3
"""Generate the visual assets used by the Bproo Team user manual."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs" / "images"
DOCS.mkdir(parents=True, exist_ok=True)

FONT_BOLD = "C:/Windows/Fonts/segoeuib.ttf"
FONT_REG = "C:/Windows/Fonts/segoeui.ttf"


def font(size, bold=True):
    path = FONT_BOLD if bold else FONT_REG
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        return ImageFont.load_default()


def cover_hero():
    width, height = 1800, 720
    image = Image.new("RGB", (width, height), "#070B16")
    draw = ImageDraw.Draw(image)

    # Vertical gradient
    for y in range(height):
        t = y / height
        r = int(7 + (16 - 7) * t)
        g = int(11 + (23 - 11) * t)
        b = int(22 + (42 - 22) * t)
        draw.line([(0, y), (width, y)], fill=(r, g, b))

    # Soft violet glows
    glow = Image.new("RGB", (width, height), "#070B16")
    gdraw = ImageDraw.Draw(glow)
    gdraw.ellipse((1120, -280, 1940, 540), fill="#2A1554")
    gdraw.ellipse((-260, 440, 680, 1180), fill="#101D3A")
    glow = glow.filter(ImageFilter.GaussianBlur(120))
    image = Image.blend(image, glow, 0.55)
    draw = ImageDraw.Draw(image)

    # Faint grid
    grid = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grid)
    for x in range(0, width, 45):
        gd.line([(x, 0), (x, height)], fill=(167, 139, 250, 14), width=1)
    for y in range(0, height, 45):
        gd.line([(0, y), (width, y)], fill=(167, 139, 250, 14), width=1)
    image = Image.alpha_composite(image.convert("RGBA"), grid)

    # Decorative arcs
    overlay = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    od.arc((900, -120, 1750, 730), 200, 335, fill=(196, 181, 253, 90), width=2)
    od.arc((980, -40, 1670, 650), 195, 330, fill=(139, 92, 246, 110), width=2)
    od.line([(0, 585), (1180, 585)], fill=(167, 139, 250, 45), width=1)
    for cx, cy, radius in [(1070, 180, 5), (1150, 245, 3), (1000, 300, 3)]:
        od.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=(196, 181, 253, 170))
    image = Image.alpha_composite(image, overlay)

    # Brand mark: rounded violet square with a white B
    mark = Image.new("RGBA", (440, 440), (0, 0, 0, 0))
    mdraw = ImageDraw.Draw(mark)
    for y in range(440):
        t = y / 440
        color = (
            int(167 + (109 - 167) * t),
            int(139 + (40 - 139) * t),
            int(250 + (217 - 250) * t),
            255,
        )
        mdraw.rounded_rectangle((0, y, 440, 440), radius=104, fill=color)
    # White B
    mdraw.text((220, 210), "B", font=font(300, True), fill="white", anchor="mm")
    mdraw.ellipse((330, 75, 375, 120), fill="#EDE9FE")

    # Shadow
    shadow = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle((1315, 185, 1705, 575), radius=104, fill=(76, 29, 149, 180))
    shadow = shadow.filter(ImageFilter.GaussianBlur(34))
    image = Image.alpha_composite(image, shadow)
    image.alpha_composite(mark, (1290, 160))

    image.convert("RGB").save(DOCS / "cover-hero.png", quality=94)
    print("cover-hero.png", (DOCS / "cover-hero.png").stat().st_size)


def annotate_overview():
    source = ROOT / "preview.png"
    image = Image.open(source).convert("RGB")
    draw = ImageDraw.Draw(image, "RGBA")
    labels = {
        "A": (34, 400),
        "B": (210, 360),
        "C": (800, 62),
        "D": (510, 151),
        "E": (760, 470),
        "F": (890, 944),
        "G": (1190, 470),
    }
    for letter, (x, y) in labels.items():
        radius = 18
        draw.ellipse(
            (x - radius, y - radius, x + radius, y + radius),
            fill=(139, 92, 246, 245),
            outline=(245, 242, 255, 255),
            width=2,
        )
        draw.text((x, y - 1), letter, font=font(22, True), fill="white", anchor="mm")
    image.save(DOCS / "01-vue-ensemble.png")
    print("01-vue-ensemble.png", (DOCS / "01-vue-ensemble.png").stat().st_size)


def copy_assets():
    Image.open(ROOT.parent / "_scratch" / "mobile3.png").convert("RGB").save(DOCS / "06-mobile.png")
    print("06-mobile.png", (DOCS / "06-mobile.png").stat().st_size)


if __name__ == "__main__":
    cover_hero()
    annotate_overview()
    copy_assets()
