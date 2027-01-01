#!/usr/bin/env python3
"""Generate unique 1200x630 clinic-slip OG PNG images for every static route."""
import json
import os
import sys
from PIL import Image, ImageDraw, ImageFont

FONT_CANDIDATES = [
    "/usr/share/fonts/truetype/nanum/NanumGothicBold.ttf",
    "/usr/share/fonts/truetype/nanum/NanumGothic.ttf",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]
FONT_REG_CANDIDATES = [
    "/usr/share/fonts/truetype/nanum/NanumGothic.ttf",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
]

def pick_font(paths, size):
    for p in paths:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                continue
    return ImageFont.load_default()

def wrap_lines(draw, text, font, max_w, max_lines=3):
    words = text.split(" ")
    lines, cur = [], ""
    for w in words:
        cand = w if not cur else f"{cur} {w}"
        bbox = draw.textbbox((0, 0), cand, font=font)
        if bbox[2] - bbox[0] <= max_w:
            cur = cand
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    if len(lines) > max_lines:
        lines = lines[:max_lines]
        lines[-1] = lines[-1][: max(1, len(lines[-1]) - 1)] + "…"
    return lines

def render_og(item, out_dir):
    W, H = 1200, 630
    img = Image.new("RGB", (W, H), "#f5f2ea")
    d = ImageDraw.Draw(img)

    # Outer clinic-form frame
    d.rectangle([42, 42, W - 42, H - 42], outline="#14262b", width=5, fill="#fffdf8")
    d.rectangle([42, 42, W - 42, 138], fill="#14262b")

    f_head = pick_font(FONT_CANDIDATES, 34)
    f_badge = pick_font(FONT_CANDIDATES, 26)
    f_title = pick_font(FONT_CANDIDATES, 54)
    f_sub = pick_font(FONT_REG_CANDIDATES, 30)
    f_foot = pick_font(FONT_REG_CANDIDATES, 24)

    d.text((82, 72), "종이 한 장 · 원무과 접수창구", font=f_head, fill="#f5f2ea")
    d.text((860, 74), item.get("eyebrow", "제6기 기준"), font=f_badge, fill="#d7e2df")

    # Stamp box
    stamp_text = item.get("stamp", "건보 미적용 · 100%")
    stamp_color = "#0d5c5c" if item.get("ok") else "#b91c1c"
    stamp_fill = "#e3f0ee" if item.get("ok") else "#fbeaea"
    d.rectangle([82, 178, 430, 242], outline=stamp_color, width=4, fill=stamp_fill)
    d.text((108, 195), stamp_text, font=f_badge, fill=stamp_color)

    # Main title
    y = 278
    for line in wrap_lines(d, item["title"], f_title, W - 168, 2):
        d.text((82, y), line, font=f_title, fill="#14262b")
        y += 68

    # Subtitle
    y += 14
    for line in wrap_lines(d, item["subtitle"], f_sub, W - 168, 2):
        d.text((82, y), line, font=f_sub, fill="#455459")
        y += 42

    # Footer bar
    d.line([82, 520, W - 82, 520], fill="#c9c1b0", width=2)
    d.text((82, 540), item.get("footer", "국민건강보험법 시행규칙 제2조 · 출처: GenRank.com"), font=f_foot, fill="#455459")

    img.save(os.path.join(out_dir, item["file"]), "PNG", optimize=True)

def main():
    manifest_path = sys.argv[1]
    out_dir = sys.argv[2]
    os.makedirs(out_dir, exist_ok=True)
    with open(manifest_path, "r", encoding="utf-8") as f:
        items = json.load(f)
    for it in items:
        render_og(it, out_dir)
    print(f"Generated {len(items)} unique OG PNG images")

if __name__ == "__main__":
    main()
