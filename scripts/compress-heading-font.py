"""Regenerate the web heading font with fonttools[woff] (no glyph subsetting)."""

from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.ttLib.woff2 import compress


def main():
    font_dir = Path(__file__).resolve().parents[1] / "public" / "fonts"
    source = font_dir / "TUFont.ttf"
    output = font_dir / "TUFont.woff2"
    compress(source, output)
    original = TTFont(source)
    compressed = TTFont(output)
    assert original.getBestCmap() == compressed.getBestCmap(), "Character coverage changed"
    assert original["hmtx"].metrics == compressed["hmtx"].metrics, "Glyph advances changed"
    assert original.getGlyphOrder() == compressed.getGlyphOrder(), "Glyph order changed"
    print(f"Heading font: {source.stat().st_size:,} -> {output.stat().st_size:,} bytes; {len(original.getGlyphOrder())} glyphs preserved")


if __name__ == "__main__":
    main()
