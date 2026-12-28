#!/usr/bin/env python3
"""Generate the app icons (PNG) with no third-party libraries.
A football pitch mark on the brand green, so the icon is recognisable at 48px."""
import os, zlib, struct, math

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "icons")
os.makedirs(OUT, exist_ok=True)

BRAND = (31, 111, 74)
BRAND_D = (18, 66, 45)
WHITE = (255, 255, 255)
GOLD = (214, 168, 74)


def write_png(path, w, h, px):
    raw = b"".join(b"\x00" + bytes([c for pxl in px[y] for c in pxl]) for y in range(h))
    def chunk(tag, data):
        c = struct.pack(">I", len(data)) + tag + data
        return c + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
    png = (b"\x89PNG\r\n\x1a\n"
           + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
           + chunk(b"IDAT", zlib.compress(raw, 9))
           + chunk(b"IEND", b""))
    with open(path, "wb") as f:
        f.write(png)


def render(size, maskable=False):
    """RGBA buffer. maskable keeps the artwork inside the safe zone."""
    w = h = size
    px = [[(0, 0, 0, 0)] * w for _ in range(h)]
    cx = cy = size / 2.0
    radius = size * (0.5 if maskable else 0.235)   # maskable: full bleed square
    pad = size * (0.20 if maskable else 0.0)

    def in_round_rect(x, y, pad_):
        left, top = pad_, pad_
        right, bottom = size - pad_, size - pad_
        r = radius
        if x < left or x > right or y < top or y > bottom:
            return False
        # corners
        for ox, oy in ((left + r, top + r), (right - r, top + r), (left + r, bottom - r), (right - r, bottom - r)):
            if (x < ox and y < oy) or (x > ox and y < oy and x > right - r) or \
               (x < ox and y > bottom - r) or (x > right - r and y > bottom - r):
                pass
        # simpler: rounded corner test only near corners
        if (x < left + r and y < top + r and (x - (left + r)) ** 2 + (y - (top + r)) ** 2 > r * r):
            return False
        if (x > right - r and y < top + r and (x - (right - r)) ** 2 + (y - (top + r)) ** 2 > r * r):
            return False
        if (x < left + r and y > bottom - r and (x - (left + r)) ** 2 + (y - (bottom - r)) ** 2 > r * r):
            return False
        if (x > right - r and y > bottom - r and (x - (right - r)) ** 2 + (y - (bottom - r)) ** 2 > r * r):
            return False
        return True

    for y in range(h):
        for x in range(w):
            if maskable:
                # full-bleed background, no transparency at all
                base = BRAND
                t = y / h
                col = (int(BRAND[0] * (1 - t * .45) + BRAND_D[0] * t * .45),
                       int(BRAND[1] * (1 - t * .45) + BRAND_D[1] * t * .45),
                       int(BRAND[2] * (1 - t * .45) + BRAND_D[2] * t * .45))
                px[y][x] = (col[0], col[1], col[2], 255)
            else:
                if not in_round_rect(x, y, 0):
                    px[y][x] = (0, 0, 0, 0)
                    continue
                t = y / h
                col = (int(BRAND[0] * (1 - t * .45) + BRAND_D[0] * t * .45),
                       int(BRAND[1] * (1 - t * .45) + BRAND_D[1] * t * .45),
                       int(BRAND[2] * (1 - t * .45) + BRAND_D[2] * t * .45))
                px[y][x] = (col[0], col[1], col[2], 255)

    # pitch artwork inside the safe area
    inner = size - 2 * pad
    lw = max(2.0, size * 0.022)          # line width
    m = pad + inner * 0.20               # pitch margin inside the tile
    left, right = m, size - m
    top, bottom = m, size - m
    midx, midy = size / 2.0, size / 2.0
    circle_r = inner * 0.155

    def dist_seg(px_, py_, x1, y1, x2, y2):
        dx, dy = x2 - x1, y2 - y1
        L2 = dx * dx + dy * dy
        t = 0 if L2 == 0 else max(0, min(1, ((px_ - x1) * dx + (py_ - y1) * dy) / L2))
        return math.hypot(px_ - (x1 + t * dx), py_ - (y1 + t * dy))

    def paint(x, y, r, dist):
        a = px[y][x]
        if a[3] == 0:
            return
        alpha = max(0.0, min(1.0, r - dist))
        if alpha <= 0:
            return
        px[y][x] = (int(a[0] * (1 - alpha) + WHITE[0] * alpha),
                    int(a[1] * (1 - alpha) + WHITE[1] * alpha),
                    int(a[2] * (1 - alpha) + WHITE[2] * alpha), 255)

    for y in range(int(top) - 4, int(bottom) + 5):
        for x in range(int(left) - 4, int(right) + 5):
            if not (0 <= x < w and 0 <= y < h):
                continue
            dist = min(
                dist_seg(x, y, left, top, right, top),
                dist_seg(x, y, left, bottom, right, bottom),
                dist_seg(x, y, left, top, left, bottom),
                dist_seg(x, y, right, top, right, bottom),
                dist_seg(x, y, left, midy, right, midy),
                abs(math.hypot(x - midx, y - midy) - circle_r),
            )
            paint(x, y, lw / 2, dist)

    # gold ball at the centre
    ball_r = inner * 0.075
    for y in range(int(midy - ball_r - 2), int(midy + ball_r + 3)):
        for x in range(int(midx - ball_r - 2), int(midx + ball_r + 3)):
            if not (0 <= x < w and 0 <= y < h):
                continue
            d = math.hypot(x - midx, y - midy)
            if d <= ball_r:
                a = px[y][x]
                px[y][x] = (GOLD[0], GOLD[1], GOLD[2], 255 if a[3] else 0)
    return px


for size, name, mask in ((192, "icon-192.png", False), (512, "icon-512.png", False),
                         (512, "icon-maskable-512.png", True)):
    px = render(size, mask)
    p = os.path.join(OUT, name)
    write_png(p, size, size, px)
    print(name, os.path.getsize(p), "bytes")
