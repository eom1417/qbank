"""Writes the experience prototype's synthetic figures (SVG) into a git-ignored folder.

Everything drawn here is invented for the prototype: ECG-like strips built from simple
waveforms and an abstract "radiograph". None of it is patient data or a real image.
Usage: python3 scripts/prototype/make_media.py <output-dir>
"""

import math
import sys
from pathlib import Path

PAPER = "#fff6f4"
GRID_MINOR = "#f3c9c1"
GRID_MAJOR = "#e59c90"
TRACE = "#1d1d1f"
WIDTH, HEIGHT = 1200, 260
BASE = 150
MM = 8  # pixels per "millimetre" of synthetic ECG paper


def grid() -> str:
    lines = []
    for i in range(0, WIDTH + 1, MM):
        colour, w = (GRID_MAJOR, 1.2) if i % (MM * 5) == 0 else (GRID_MINOR, 0.6)
        lines.append(f'<line x1="{i}" y1="0" x2="{i}" y2="{HEIGHT}" stroke="{colour}" stroke-width="{w}"/>')
    for j in range(0, HEIGHT + 1, MM):
        colour, w = (GRID_MAJOR, 1.2) if j % (MM * 5) == 0 else (GRID_MINOR, 0.6)
        lines.append(f'<line x1="0" y1="{j}" x2="{WIDTH}" y2="{j}" stroke="{colour}" stroke-width="{w}"/>')
    return "".join(lines)


def bump(t: float, centre: float, width: float, height: float) -> float:
    return height * math.exp(-(((t - centre) / width) ** 2))


def qrs(t: float, at: float, wide: bool = False) -> float:
    k = 2.2 if wide else 1.0
    return bump(t, at - 0.025 * k, 0.008 * k, -12) + bump(t, at, 0.012 * k, 95) + bump(t, at + 0.03 * k, 0.01 * k, -22)


def beat(t: float, at: float, p_wave: bool = True) -> float:
    value = qrs(t, at) + bump(t, at + 0.28, 0.05, 22)
    if p_wave:
        value += bump(t, at - 0.16, 0.035, 12)
    return value


def sinus(t: float) -> float:
    return sum(beat(t, at) for at in [0.4 + 0.8 * n for n in range(8)])


def fibrillation(t: float) -> float:
    beats = [0.3, 0.92, 1.38, 2.21, 2.69, 3.52, 4.05, 4.61, 5.4]
    noise = 4 * math.sin(t * 41) + 3 * math.sin(t * 67 + 1) + 2 * math.sin(t * 89 + 2)
    return noise + sum(beat(t, at, p_wave=False) for at in beats)


def flutter(t: float) -> float:
    saw = 14 * ((t * 5) % 1) - 7
    return saw + sum(beat(t, at, p_wave=False) for at in [0.3 + 0.8 * n for n in range(8)])


def ventricular(t: float) -> float:
    return sum(qrs(t, at, wide=True) * 1.1 + bump(t, at + 0.2, 0.07, -30) for at in [0.2 + 0.4 * n for n in range(15)])


def inferior_st(t: float) -> float:
    beats = [0.4 + 0.85 * n for n in range(7)]
    return sum(beat(t, at) + bump(t, at + 0.14, 0.09, 26) for at in beats)


def trace(fn, label: str) -> str:
    seconds = WIDTH / (MM * 25)
    points = []
    for x in range(0, WIDTH, 2):
        t = x / WIDTH * seconds
        points.append(f"{x},{BASE - fn(t):.1f}")
    path = " ".join(points)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH} {HEIGHT}" role="img">'
        f'<rect width="{WIDTH}" height="{HEIGHT}" fill="{PAPER}"/>{grid()}'
        f'<polyline points="{path}" fill="none" stroke="{TRACE}" stroke-width="2.2" stroke-linejoin="round"/>'
        f'<text x="14" y="28" font-family="sans-serif" font-size="20" fill="{TRACE}">{label}</text>'
        f'<text x="{WIDTH - 14}" y="{HEIGHT - 14}" text-anchor="end" font-family="sans-serif" '
        f'font-size="16" fill="{GRID_MAJOR}">SIMULATED · not a patient record</text></svg>'
    )


def radiograph() -> str:
    """An abstract chest-film-like figure: dark field, two lung fields, a visible pleural line."""
    w, h = 900, 1000
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img">'
        '<defs><radialGradient id="lung" cx="50%" cy="45%" r="60%">'
        '<stop offset="0" stop-color="#3a3a3a"/><stop offset="1" stop-color="#111"/></radialGradient>'
        '<linearGradient id="soft" x1="0" x2="0" y1="0" y2="1">'
        '<stop offset="0" stop-color="#9a9a9a"/><stop offset="1" stop-color="#c8c8c8"/></linearGradient></defs>'
        f'<rect width="{w}" height="{h}" fill="#050505"/>'
        '<ellipse cx="450" cy="520" rx="400" ry="470" fill="url(#soft)" opacity="0.55"/>'
        '<path d="M250 230 C130 330 120 640 170 830 L410 860 L420 250 Z" fill="#060606"/>'
        '<path d="M650 230 C770 330 790 640 740 830 L490 860 L480 250 Z" fill="url(#lung)"/>'
        '<path d="M300 300 C230 420 230 640 270 790 L400 820 L405 300 Z" fill="url(#lung)" opacity="0.9"/>'
        '<path d="M300 300 C230 420 230 640 270 790" fill="none" stroke="#d9d9d9" stroke-width="3"/>'
        '<rect x="425" y="140" width="50" height="760" rx="20" fill="#bdbdbd" opacity="0.75"/>'
        '<ellipse cx="500" cy="700" rx="150" ry="120" fill="#cfcfcf" opacity="0.6"/>'
        '<text x="24" y="44" font-family="sans-serif" font-size="26" fill="#e8e8e8">PA · R</text>'
        '<text x="876" y="976" text-anchor="end" font-family="sans-serif" font-size="22" fill="#8a8a8a">'
        "SIMULATED · not a patient image</text></svg>"
    )


def book_page() -> str:
    """An abstract printed page: grey text lines and a numbered question block, no real text."""
    rows = []
    for i in range(22):
        y = 120 + i * 34
        width = 520 if i % 6 == 5 else 600 - (i * 37) % 90
        rows.append(f'<rect x="80" y="{y}" width="{width}" height="12" rx="3" fill="#c9c4bb"/>')
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 980" role="img">'
        '<rect width="760" height="980" fill="#fbf8f2"/>'
        '<text x="80" y="70" font-family="serif" font-size="22" fill="#6b655c">Simulated page image</text>'
        + "".join(rows)
        + '<rect x="64" y="424" width="632" height="230" fill="none" stroke="#c2410c" stroke-width="3" stroke-dasharray="10 6"/>'
        '</svg>'
    )


FIGURES = {
    "ecg-inferior.svg": lambda: trace(inferior_st, "Lead II · simulated"),
    "ecg-sinus.svg": lambda: trace(sinus, "Rhythm strip · simulated"),
    "ecg-af.svg": lambda: trace(fibrillation, "Rhythm strip · simulated"),
    "ecg-flutter.svg": lambda: trace(flutter, "Rhythm strip · simulated"),
    "ecg-vt.svg": lambda: trace(ventricular, "Rhythm strip · simulated"),
    "cxr-pneumothorax.svg": radiograph,
    "book-page.svg": book_page,
}


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else ".data/xr-prototype-media") / "media"
    out.mkdir(parents=True, exist_ok=True)
    for name, draw in FIGURES.items():
        (out / name).write_text(draw(), encoding="utf-8")
    print(f"wrote {len(FIGURES)} figures to {out}")


if __name__ == "__main__":
    main()
