"""Tạo logo chữ N (kèm mũ Noel tuỳ chọn) và bộ icon cho trang.

Chạy:  python scripts/gen-icons.py            -> có mũ Noel
       python scripts/gen-icons.py --no-hat   -> logo thường

Kết quả ghi vào thư mục public/: favicon.svg, favicon-48.png,
apple-touch-icon.png, icon-192.png, icon-512.png, icon-maskable-512.png, logo.png
"""
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw

sys.stdout.reconfigure(encoding="utf-8")
PUBLIC = Path(__file__).resolve().parent.parent / "public"
HAT = "--no-hat" not in sys.argv

BG = "#141414"
PINK = "#E5097F"
RED = "#D42426"
RED_DARK = "#A3161B"
WHITE = "#FFFFFF"
FUR_SHADE = "#E6E6E6"

SIZE = 1024  # hệ toạ độ thiết kế

# ---------- Chữ N (nét đậm, khớp kiểu chữ font-black của trang) ----------
H = 560
W = round(H * 0.80)
S = round(H * 0.235)  # độ dày thân dọc
A = round(H * 0.42)  # độ rộng đường chéo ở đỉnh/đáy
C = round(H * 0.37)
if HAT:
    X0, Y0 = 318, 340
else:
    X0, Y0 = (SIZE - W) // 2, (SIZE - H) // 2
N_POLY = [
    (X0, Y0 + H), (X0, Y0), (X0 + A, Y0), (X0 + W - S, Y0 + H - C),
    (X0 + W - S, Y0), (X0 + W, Y0), (X0 + W, Y0 + H), (X0 + W - A, Y0 + H),
    (X0 + S, Y0 + C), (X0 + S, Y0 + H),
]

# ---------- Mũ Noel (toạ độ gốc 0..100, cùng hình với SantaHat.tsx) ----------
HAT_BODY = [  # (điểm đầu, c1, c2, điểm cuối) cho từng đoạn cubic
    ((14, 62), (18, 30), (40, 8), (66, 10)),
    ((66, 10), (84, 12), (94, 26), (95, 42)),
    ((95, 42), (88, 34), (78, 28), (71, 31)),
    ((71, 31), (80, 40), (86, 52), (86, 62)),
]
HAT_SHADE = [  # mảng tối bên phải cho có khối
    ((66, 10), (84, 12), (94, 26), (95, 42)),
    ((95, 42), (88, 34), (78, 28), (71, 31)),
    ((71, 31), (64, 22), (62, 14), (66, 10)),
]
BAND = (8, 58, 92, 76, 9)  # x1, y1, x2, y2, bo góc
POM = (95, 44, 10)  # cx, cy, r
HAT_SCALE = 3.7
HAT_ANGLE = -14  # độ, nghiêng sang trái
HAT_PIVOT = (50, 67)  # tâm vành mũ
HAT_AT = (X0 + 120, Y0 + 14)  # vị trí tâm vành mũ trên canvas


def cubic(p0, p1, p2, p3, n=40):
    pts = []
    for i in range(n + 1):
        t = i / n
        mt = 1 - t
        x = mt**3 * p0[0] + 3 * mt**2 * t * p1[0] + 3 * mt * t**2 * p2[0] + t**3 * p3[0]
        y = mt**3 * p0[1] + 3 * mt**2 * t * p1[1] + 3 * mt * t**2 * p2[1] + t**3 * p3[1]
        pts.append((x, y))
    return pts


def path_points(segs):
    pts = []
    for seg in segs:
        pts.extend(cubic(*seg))
    return pts


def round_rect_points(x1, y1, x2, y2, r, n=12):
    pts = []
    for cx, cy, a0 in ((x2 - r, y1 + r, -90), (x2 - r, y2 - r, 0), (x1 + r, y2 - r, 90), (x1 + r, y1 + r, 180)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def circle_points(cx, cy, r, n=64):
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def hat_to_canvas(pts):
    a = math.radians(HAT_ANGLE)
    ca, sa = math.cos(a), math.sin(a)
    out = []
    for x, y in pts:
        dx, dy = (x - HAT_PIVOT[0]) * HAT_SCALE, (y - HAT_PIVOT[1]) * HAT_SCALE
        out.append((HAT_AT[0] + dx * ca - dy * sa, HAT_AT[1] + dx * sa + dy * ca))
    return out


def render(px, maskable=False, transparent=False):
    ss = 4
    big = px * ss
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0) if transparent else BG)
    d = ImageDraw.Draw(img)
    # maskable cần chừa vùng an toàn; bản trong suốt thì phóng to cho kín khung
    zoom = 0.78 if maskable else (FIT_ZOOM if transparent else 1.0)
    cx, cy = FIT_CENTER if transparent else (SIZE / 2, SIZE / 2)
    k = big / SIZE

    def tf(pts):
        return [((x - cx) * zoom * k + big / 2, (y - cy) * zoom * k + big / 2) for x, y in pts]

    d.polygon(tf(N_POLY), fill=PINK)
    if HAT:
        d.polygon(tf(hat_to_canvas(path_points(HAT_BODY))), fill=RED)
        d.polygon(tf(hat_to_canvas(path_points(HAT_SHADE))), fill=RED_DARK)
        x1, y1, x2, y2, r = BAND
        if transparent:  # viền tối mảnh để phần trắng vẫn thấy trên nền sáng
            o = 2.2
            d.polygon(tf(hat_to_canvas(round_rect_points(x1 - o, y1 - o, x2 + o, y2 + o, r + o))), fill="#2B1A20")
            d.polygon(tf(hat_to_canvas(circle_points(POM[0], POM[1], POM[2] + o))), fill="#2B1A20")
        d.polygon(tf(hat_to_canvas(round_rect_points(*BAND))), fill=WHITE)
        d.polygon(tf(hat_to_canvas(round_rect_points(x1 + 1.5, (y1 + y2) / 2 + 2, x2 - 1.5, y2 - 0.5, r * 0.8))), fill=FUR_SHADE)
        d.polygon(tf(hat_to_canvas(circle_points(*POM))), fill=WHITE)
    return img.resize((px, px), Image.LANCZOS)


# Khung bao chữ N + mũ, dùng cho bản không nền
FIT_CENTER = (518, 512) if HAT else (SIZE / 2, SIZE / 2)
FIT_ZOOM = 1.28 if HAT else 1.6


def svg():
    side = SIZE / FIT_ZOOM
    vb = f"{FIT_CENTER[0] - side / 2:.1f} {FIT_CENTER[1] - side / 2:.1f} {side:.1f} {side:.1f}"

    def pts_attr(pts):
        return " ".join(f"{x:.1f},{y:.1f}" for x, y in pts)

    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}">',
        f'<polygon fill="{PINK}" points="{pts_attr(N_POLY)}"/>',
    ]
    if HAT:
        x1, y1, x2, y2, r = BAND
        parts += [
            f'<polygon fill="{RED}" points="{pts_attr(hat_to_canvas(path_points(HAT_BODY)))}"/>',
            f'<polygon fill="{RED_DARK}" points="{pts_attr(hat_to_canvas(path_points(HAT_SHADE)))}"/>',
            f'<polygon fill="#2B1A20" points="{pts_attr(hat_to_canvas(round_rect_points(x1 - 2.2, y1 - 2.2, x2 + 2.2, y2 + 2.2, r + 2.2)))}"/>',
            f'<polygon fill="#2B1A20" points="{pts_attr(hat_to_canvas(circle_points(POM[0], POM[1], POM[2] + 2.2)))}"/>',
            f'<polygon fill="{WHITE}" points="{pts_attr(hat_to_canvas(round_rect_points(*BAND)))}"/>',
            f'<polygon fill="{FUR_SHADE}" points="{pts_attr(hat_to_canvas(round_rect_points(x1 + 1.5, (y1 + y2) / 2 + 2, x2 - 1.5, y2 - 0.5, r * 0.8)))}"/>',
            f'<polygon fill="{WHITE}" points="{pts_attr(hat_to_canvas(circle_points(*POM)))}"/>',
        ]
    parts.append("</svg>")
    return "\n".join(parts) + "\n"


if __name__ == "__main__":
    (PUBLIC / "favicon.svg").write_text(svg(), encoding="utf-8")
    render(48, transparent=True).save(PUBLIC / "favicon-48.png", optimize=True)
    render(180).convert("RGB").save(PUBLIC / "apple-touch-icon.png", optimize=True)
    render(192).save(PUBLIC / "icon-192.png", optimize=True)
    render(512).save(PUBLIC / "icon-512.png", optimize=True)
    render(512, maskable=True).save(PUBLIC / "icon-maskable-512.png", optimize=True)
    render(1024, transparent=True).save(PUBLIC / "logo.png", optimize=True)
    print("Đã tạo icon trong", PUBLIC, "(có mũ Noel)" if HAT else "(không mũ)")
