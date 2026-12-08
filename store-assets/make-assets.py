# Builds the app icons, splash logo and the Play graphics from the logo.
# Usage: python store-assets/make-assets.py store-assets/logo-source.png   (run from the repository root; needs Pillow and numpy)
# The logo is a blue rounded card with a white border on a black square.
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np

src = Image.open(sys.argv[1]).convert("RGB")
N = src.size[0]
rgb = np.array(src)
lit = rgb.max(axis=2) >= 60
# The card alone: a rounded square, measured from the logo, with the black outside it made transparent.
x0 = int(np.argmax(lit[N // 2]))
x1 = N - 1 - int(np.argmax(lit[N // 2][::-1]))
y0 = int(np.argmax(lit[:, N // 2]))
y1 = N - 1 - int(np.argmax(lit[:, N // 2][::-1]))
diagonal = int(np.argmax([lit[y0 + d, x0 + d] for d in range(300)]))  # how far in the corner starts
radius = round(diagonal / (1 - 2 ** -0.5))
card_mask = Image.new("L", (N * 2, N * 2), 0)
ImageDraw.Draw(card_mask).rounded_rectangle((x0 * 2 + 4, y0 * 2 + 4, x1 * 2 - 4, y1 * 2 - 4), radius=radius * 2, fill=255)
logo = src.convert("RGBA")
logo.putalpha(card_mask.resize((N, N), Image.LANCZOS))
logo = logo.crop((x0, y0, x1 + 1, y1 + 1))

# The round emblem, faded at its edge so it melts into a plain square of the logo's blue.
ex0, ex1 = round(N * 0.100), round(N * 0.877)  # the emblem's outer ring, with its glow
ecx, er = (ex0 + ex1) / 2, (ex1 - ex0) / 2
ecy = N / 2
inner = Image.new("L", src.size, 0)
ImageDraw.Draw(inner).ellipse((ecx - er - 4, ecy - er - 4, ecx + er + 4, ecy + er + 4), fill=255)
inner = inner.filter(ImageFilter.GaussianBlur(12))
yy, xx = np.mgrid[0:N, 0:N]
dist = np.hypot(xx - ecx, yy - ecy)
BLUE = tuple(int(v) for v in np.median(rgb[(dist > er + 8) & (dist < er + 24)], axis=0))
print("card", x0, y0, x1, y1, "radius", radius, "emblem", ex0, ex1, "blue", "#%02x%02x%02x" % BLUE)


def on_blue(size, scale):
    """The emblem on a full square of the logo's blue; `scale` is the emblem ring's share of the width."""
    canvas = Image.new("RGB", (size, size), BLUE)
    s = round(size * scale * N / (ex1 - ex0))
    canvas.paste(src.resize((s, s), Image.LANCZOS), ((size - s) // 2, (size - s) // 2), inner.resize((s, s), Image.LANCZOS))
    return canvas


on_blue(1024, 0.86).save("expo-app/assets/icon.png", optimize=True)
on_blue(1024, 0.60).save("expo-app/assets/adaptive-icon.png", optimize=True)  # inside Android's 66% safe zone
logo.resize((1024, 1024), Image.LANCZOS).save("expo-app/assets/splash-icon.png", optimize=True)
on_blue(512, 0.86).convert("RGBA").save("store-assets/android/icon-512.png", optimize=True)  # Play asks for a 32-bit PNG

W, H = 1024, 500
g = np.zeros((H, W, 3), dtype=np.uint8)
t = np.linspace(0, 1, W)[None, :] * 0.7 + np.linspace(0, 1, H)[:, None] * 0.3
for i, (c0, c1) in enumerate(zip((6, 28, 92), (1, 84, 192))):
    g[..., i] = (c0 + (c1 - c0) * t).astype(np.uint8)
fg = Image.fromarray(g).convert("RGBA")
shapes = Image.new("RGBA", (W, H), (0, 0, 0, 0))
draw = ImageDraw.Draw(shapes)
draw.ellipse((700, -260, 1240, 280), fill=(255, 255, 255, 18))
draw.ellipse((820, 250, 1180, 610), fill=(245, 158, 11, 46))
fg.alpha_composite(shapes)
card, cx = 340, 60
cy = (H - card) // 2
shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
ImageDraw.Draw(shadow).rounded_rectangle((cx, cy + 10, cx + card, cy + card + 10), radius=64, fill=(0, 0, 0, 90))
fg.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(14)))
small = logo.resize((card, card), Image.LANCZOS)
fg.paste(small, (cx, cy), small)
draw = ImageDraw.Draw(fg)
font = lambda name, size: ImageFont.truetype(rf"C:\Windows\Fonts\{name}", size)
tx = cx + card + 50
draw.text((tx, 138), "Akbar Academy IT", font=font("segoeuib.ttf", 64), fill="white")
draw.rectangle((tx, 228, tx + 96, 234), fill=(245, 158, 11))
draw.text((tx, 254), "Experience the power of knowledge", font=font("segoeui.ttf", 32), fill=(226, 238, 252))
draw.text((tx, 296), "Courses, lectures, attendance and fees", font=font("segoeui.ttf", 32), fill=(226, 238, 252))
fg.convert("RGB").save("store-assets/android/feature-graphic.png", optimize=True)

# Promotional screenshots: each real screenshot on the brand background with a caption (1080x1920).
import glob, os
CAPTIONS = {
    "01": "Sign in securely", "02": "Your academy at a glance", "03": "Plan batches ahead",
    "04": "Schedule every lecture", "05": "Each student's courses and batches", "06": "Find and assign students",
    "07": "Students mark attendance", "08": "Students see their timetable",
}
os.makedirs("store-assets/android/promotional", exist_ok=True)
for path in sorted(glob.glob("store-assets/android/screenshots/*.png")):
    name = os.path.basename(path)
    PW, PH = 1080, 1920
    bg = np.zeros((PH, PW, 3), dtype=np.uint8)
    t = np.linspace(0, 1, PH)[:, None] * np.ones((1, PW))
    for i, (c0, c1) in enumerate(zip((6, 28, 92), (1, 84, 192))):
        bg[..., i] = (c0 + (c1 - c0) * t).astype(np.uint8)
    promo = Image.fromarray(bg).convert("RGBA")
    shot = Image.open(path).convert("RGB")
    sw = 840
    sh = round(shot.height * sw / shot.width)
    shot = shot.resize((sw, sh), Image.LANCZOS)
    x, y = (PW - sw) // 2, 330
    shade = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
    ImageDraw.Draw(shade).rounded_rectangle((x, y + 16, x + sw, y + sh + 16), radius=48, fill=(0, 0, 0, 110))
    promo.alpha_composite(shade.filter(ImageFilter.GaussianBlur(22)))
    corners = Image.new("L", (sw, sh), 0)
    ImageDraw.Draw(corners).rounded_rectangle((0, 0, sw, sh), radius=48, fill=255)
    promo.paste(shot, (x, y), corners)
    d = ImageDraw.Draw(promo)
    caption = CAPTIONS.get(name[:2], "")
    f = font("segoeuib.ttf", 62)
    d.text(((PW - d.textlength(caption, font=f)) // 2, 120), caption, font=f, fill="white")
    d.rectangle((PW // 2 - 48, 222, PW // 2 + 48, 228), fill=(245, 158, 11))
    promo.convert("RGB").save(f"store-assets/android/promotional/{name}", optimize=True)
