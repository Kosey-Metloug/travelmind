#!/usr/bin/env python3
"""Generate the static Open Graph image and favicon from the exported atlas.

Offline-only utility: the running site never executes Python. Run from the
repository root with `python3 scripts/generate_og_image.py`.
"""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
CITIES = ROOT / "data" / "processed" / "cities.json"
PUBLIC = ROOT / "client" / "public"

BAND_COLORS = {
    "cold": "#2E7C9B",
    "cool": "#3F7D58",
    "mild": "#A67C2E",
    "hot": "#C0563F",
}
BAND_LABELS = {
    "cold": "Cold",
    "cool": "Cool",
    "mild": "Mild",
    "hot": "Hot",
}

SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"
SERIF_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
SANS_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def project(latitude: float, longitude: float, box: tuple[int, int, int, int]) -> tuple[float, float]:
    left, top, right, bottom = box
    x = left + (longitude + 180) / 360 * (right - left)
    y = top + (84 - max(-58, min(84, latitude))) / (84 + 58) * (bottom - top)
    return x, y


def generate_og() -> None:
    width, height = 1200, 630
    image = Image.new("RGB", (width, height), "#F5F0E6")
    draw = ImageDraw.Draw(image, "RGBA")

    # Paper grid.
    for x in range(0, width, 48):
        draw.line([(x, 0), (x, height)], fill=(22, 33, 31, 10), width=1)
    for y in range(0, height, 48):
        draw.line([(0, y), (width, y)], fill=(22, 33, 31, 10), width=1)

    # Real cities, projected onto the right half.
    cities = json.loads(CITIES.read_text())["cities"]
    box = (690, 70, 1150, 560)
    draw.rounded_rectangle(box, radius=28, fill=(252, 250, 245, 220), outline=(216, 205, 186, 255), width=2)
    for city in cities:
        x, y = project(city["latitude"], city["longitude"], (box[0] + 18, box[1] + 18, box[2] - 18, box[3] - 18))
        color = BAND_COLORS[city["climate"]["bands"]["mean"]]
        draw.ellipse([x - 3, y - 3, x + 3, y + 3], fill=color + "CC")

    # Brand mark.
    draw.ellipse([72, 62, 112, 102], outline="#155E55", width=3)
    draw.polygon(
        [(92, 70), (96, 88), (114, 92), (96, 96), (92, 114), (88, 96), (70, 92), (88, 88)],
        fill="#155E55",
    )
    draw.ellipse([88, 88, 96, 96], fill="#C98A2E")
    draw.text((124, 68), "TravelMind", font=font(SERIF_BOLD, 34), fill="#16211F")

    draw.text((72, 154), "FIND THE CITY THAT", font=font(SANS_BOLD, 20), fill="#155E55")
    draw.text((72, 190), "fits the way", font=font(SERIF_BOLD, 70), fill="#16211F")
    draw.text((72, 270), "you travel.", font=font(SERIF_BOLD, 70), fill="#155E55")

    body = (
        "Nine interests. Four fixed climate bands.\n"
        "560 real cities. Every score explained\n"
        "by association rules, never hidden."
    )
    draw.multiline_text((74, 382), body, font=font(SANS, 23), fill="#34433F", spacing=10)

    # Legend.
    y = 548
    x = 74
    for band in ("cold", "cool", "mild", "hot"):
        draw.ellipse([x, y + 6, x + 12, y + 18], fill=BAND_COLORS[band])
        label = BAND_LABELS[band]
        draw.text((x + 20, y), label, font=font(SANS_BOLD, 17), fill="#34433F")
        x += 20 + draw.textlength(label, font=font(SANS_BOLD, 17)) + 34

    image.save(PUBLIC / "og.png", optimize=True)

    # Simple square favicon, also emitted as SVG for crisp tab rendering.
    icon = Image.new("RGB", (64, 64), "#155E55")
    icon_draw = ImageDraw.Draw(icon, "RGBA")
    icon_draw.polygon(
        [(32, 8), (37, 27), (56, 32), (37, 37), (32, 56), (27, 37), (8, 32), (27, 27)],
        fill="#F5F0E6",
    )
    icon_draw.ellipse([27, 27, 37, 37], fill="#C98A2E")
    icon.save(PUBLIC / "favicon.png", optimize=True)


if __name__ == "__main__":
    PUBLIC.mkdir(parents=True, exist_ok=True)
    generate_og()
    print(f"Wrote {PUBLIC / 'og.png'} and {PUBLIC / 'favicon.png'}")
