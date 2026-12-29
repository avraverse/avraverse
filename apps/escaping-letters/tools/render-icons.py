#!/usr/bin/env python3
"""Render Escaping Letters icons from the SVG sources.

Writes the base64 copies under public/icons and the Home screen copy at
apps/home/public/app-icons/escaping-letters.png.

Needs: pip install cairosvg pillow
"""

from __future__ import annotations

import base64
import io
from pathlib import Path

import cairosvg
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
REPO = ROOT.parents[1]
ICONS = ROOT / "public" / "icons"
HOME_ICON = REPO / "apps" / "home" / "public" / "app-icons" / "escaping-letters.png"


def render_svg(svg_path: Path, size: int) -> Image.Image:
    png = cairosvg.svg2png(url=str(svg_path), output_width=size, output_height=size)
    return Image.open(io.BytesIO(png)).convert("RGBA")


def png_bytes(image: Image.Image, *, rgb: bool = False) -> bytes:
    out = image.convert("RGB") if rgb else image
    buffer = io.BytesIO()
    out.save(buffer, format="PNG", optimize=True)
    return buffer.getvalue()


def write_b64(data: bytes, dest: Path) -> None:
    dest.write_text(base64.encodebytes(data).decode("ascii"))


def main() -> None:
    any_svg = ICONS / "icon.svg"
    mask_svg = ICONS / "icon-maskable.svg"

    icon_192 = png_bytes(render_svg(any_svg, 192))
    write_b64(icon_192, ICONS / "icon-192.png.b64")
    write_b64(png_bytes(render_svg(any_svg, 512)), ICONS / "icon-512.png.b64")
    write_b64(png_bytes(render_svg(any_svg, 180), rgb=True), ICONS / "apple-touch-icon.png.b64")
    write_b64(png_bytes(render_svg(mask_svg, 192), rgb=True), ICONS / "icon-maskable-192.png.b64")
    write_b64(png_bytes(render_svg(mask_svg, 512), rgb=True), ICONS / "icon-maskable-512.png.b64")

    favicon_sizes = (16, 32, 48)
    ico_buffer = io.BytesIO()
    render_svg(any_svg, 48).save(
        ico_buffer,
        format="ICO",
        sizes=[(size, size) for size in favicon_sizes],
    )
    write_b64(ico_buffer.getvalue(), ICONS / "favicon.ico.b64")

    HOME_ICON.write_bytes(icon_192)
    print("rendered Escaping Letters icons")


if __name__ == "__main__":
    main()
