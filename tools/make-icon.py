#!/usr/bin/env python3
"""Draws the app icon for Windows and Linux: the same picture as makeIcon in mac/Sources/GrammarTree/main.swift,
so those builds need no Mac.

  python3 tools/make-icon.py icon.png     256 x 256 picture
  python3 tools/make-icon.py icon.ico     Windows icon, 16 to 256
"""
import math
import struct
import sys
import zlib

# on a 1024 x 1024 page with y upwards, as on the Mac
POINTS = [(512, 760), (340, 540), (684, 540), (580, 320), (788, 320)]
EDGES = [(0, 1), (0, 2), (2, 3), (2, 4)]
CURVE = [(340, 470), (330, 330), (420, 260), (540, 270)]
TOP, BOTTOM = (0.20, 0.56, 1.0), (0.30, 0.27, 0.86)


def dashes(on, off):
    """The dashed lowering arrow as short straight pieces."""
    def at(t):
        u = 1 - t
        k = (u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t)
        return tuple(sum(c * p[i] for c, p in zip(k, CURVE)) for i in (0, 1))
    pieces, gone, a = [], 0.0, at(0)
    for i in range(1, 81):
        b = at(i / 80)
        if gone % (on + off) < on:
            pieces.append((a, b))
        gone += math.dist(a, b)
        a = b
    return pieces


DASHES = dashes(40, 34)


def to_line(x, y, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    t = max(0.0, min(1.0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)))
    return math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)


def draw(px):
    """RGBA rows. Each shape covers a pixel by how far inside its edge the pixel's middle is."""
    unit = 1024 / px
    cover = lambda outside: max(0.0, min(1.0, 0.5 - outside / unit))
    rows = []
    for row in range(px):
        y = 1024 - (row + 0.5) * unit
        line = bytearray()
        for col in range(px):
            x = (col + 0.5) * unit
            qx, qy = abs(x - 512) - 412 + 185, abs(y - 512) - 412 + 185
            tile = cover(math.hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - 185)
            t = max(0.0, min(1.0, (924 - y) / 824))
            white = 0.0
            if tile:
                white = max(cover(to_line(x, y, POINTS[a], POINTS[b]) - 17) for a, b in EDGES)
                white = max(white, max(cover(math.hypot(x - p[0], y - p[1]) - (60 if i else 74)) for i, p in enumerate(POINTS)))
                if 300 < x < 580 and 230 < y < 500:
                    white = max(white, 0.85 * max(cover(to_line(x, y, a, b) - 11) for a, b in DASHES))
            line += bytes(round(255 * (white + (1 - white) * (c0 + (c1 - c0) * t))) for c0, c1 in zip(TOP, BOTTOM))
            line.append(round(255 * tile))
        rows.append(bytes(line))
    return rows


def png(px):
    def part(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    return (b"\x89PNG\r\n\x1a\n" + part(b"IHDR", struct.pack(">IIBBBBB", px, px, 8, 6, 0, 0, 0))
            + part(b"IDAT", zlib.compress(b"".join(b"\0" + r for r in draw(px)), 9)) + part(b"IEND", b""))


def ico(sizes):
    pictures = [png(s) for s in sizes]
    out, at = struct.pack("<HHH", 0, 1, len(sizes)), 6 + 16 * len(sizes)
    for s, p in zip(sizes, pictures):
        out += struct.pack("<BBBBHHII", s % 256, s % 256, 0, 0, 1, 32, len(p), at)
        at += len(p)
    return out + b"".join(pictures)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    with open(sys.argv[1], "wb") as f:
        f.write(ico([16, 24, 32, 48, 64, 128, 256]) if sys.argv[1].endswith(".ico") else png(256))
