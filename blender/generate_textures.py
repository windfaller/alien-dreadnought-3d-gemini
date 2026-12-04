#!/usr/bin/env python3
"""
Generates 1024x1024 procedural PBR & Emissive textures for the Helios-Phage Alien Dreadnought:
1. hull_albedo.png / hull_roughness.png / hull_normal.png / hull_emissive.png
   - Dark obsidian-gunmetal biomechanical armor plating + beveled panel lines
   - Thousands of warm-gold & cool-white micro-city deck windows for 12km colossal scale
2. claw_albedo.png / claw_normal.png / claw_emissive.png
   - Segmented bio-obsidian dorsal armor + molten-gold inner conduit circuitry
3. astrolabe_albedo.png / astrolabe_normal.png
   - Engraved ancient-futuristic auric gold Dyson ring filigree
4. solar_emissive.png
   - High-contrast boiling captive star plasma granulation & solar filaments
"""

import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "textures")
os.makedirs(OUT_DIR, exist_ok=True)
SIZE = 1024


def height_to_normal(height_arr: np.ndarray, strength: float = 3.0) -> Image.Image:
    """Convert 2D float height array [0..1] into tangent-space OpenGL normal map."""
    h = height_arr.astype(np.float32)
    dx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * strength
    dy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * strength
    nx = -dx
    ny = -dy
    nz = np.ones_like(h)
    length = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-8
    nx /= length
    ny /= length
    nz /= length
    rgb = np.stack([
        np.clip((nx * 0.5 + 0.5) * 255.0, 0, 255),
        np.clip((ny * 0.5 + 0.5) * 255.0, 0, 255),
        np.clip((nz * 0.5 + 0.5) * 255.0, 0, 255),
    ], axis=-1).astype(np.uint8)
    return Image.fromarray(rgb, mode="RGB")


def fbm_noise(size: int, seed: int = 42, octaves: int = 5) -> np.ndarray:
    rng = np.random.default_rng(seed)
    acc = np.zeros((size, size), dtype=np.float32)
    amp = 0.5
    for o in range(octaves):
        grid_n = 4 * (2 ** o)
        small = rng.random((grid_n, grid_n), dtype=np.float32)
        img = Image.fromarray((small * 255).astype(np.uint8), mode="L").resize(
            (size, size), resample=Image.Resampling.BICUBIC
        )
        acc += (np.asarray(img, dtype=np.float32) / 255.0) * amp
        amp *= 0.5
    acc = (acc - acc.min()) / (acc.max() - acc.min() + 1e-8)
    return acc


def generate_hull_textures():
    rng = np.random.default_rng(101)
    noise = fbm_noise(SIZE, seed=101, octaves=5)

    # Base obsidian-gunmetal with subtle blue-violet cosmic sheen
    albedo = np.zeros((SIZE, SIZE, 3), dtype=np.float32)
    albedo[..., 0] = 16 + noise * 22
    albedo[..., 1] = 20 + noise * 25
    albedo[..., 2] = 28 + noise * 32

    height_img = Image.new("L", (SIZE, SIZE), 140)
    h_draw = ImageDraw.Draw(height_img)

    rough_img = Image.new("L", (SIZE, SIZE), 92)
    r_draw = ImageDraw.Draw(rough_img)

    alb_img = Image.fromarray(np.clip(albedo, 0, 255).astype(np.uint8), mode="RGB")
    a_draw = ImageDraw.Draw(alb_img)

    emissive_img = Image.new("RGB", (SIZE, SIZE), (0, 0, 0))
    e_draw = ImageDraw.Draw(emissive_img)

    # Layered alien hull plates & biomechanical longitudinal ribs
    y_cursor = 0
    while y_cursor < SIZE:
        band_h = int(rng.integers(36, 88))
        y2 = min(SIZE, y_cursor + band_h)
        shade = int(rng.integers(-8, 12))
        plate_col = (
            max(10, min(55, 22 + shade)),
            max(12, min(62, 26 + shade)),
            max(18, min(74, 36 + shade)),
        )
        a_draw.rectangle([0, y_cursor, SIZE, y2], fill=plate_col)
        h_draw.line([(0, y_cursor), (SIZE, y_cursor)], fill=45, width=3)
        r_draw.rectangle([0, y_cursor, SIZE, y2], fill=int(rng.integers(68, 125)))

        # Diagonal/stepped alien armor seams across band
        x_cursor = 0
        while x_cursor < SIZE:
            seg_w = int(rng.integers(64, 180))
            skew = int(rng.integers(-24, 25))
            x2 = x_cursor + seg_w
            h_draw.line([(x_cursor, y_cursor), (x_cursor + skew, y2)], fill=50, width=2)
            a_draw.line([(x_cursor, y_cursor), (x_cursor + skew, y2)], fill=(10, 12, 17), width=2)

            # Occasional thin auric-bronze trim strip on armor edge
            if rng.random() < 0.24:
                a_draw.line(
                    [(x_cursor + 4, y_cursor + 3), (min(SIZE - 1, x2 - 6), y_cursor + 3)],
                    fill=(175, 128, 48),
                    width=2,
                )
                r_draw.line(
                    [(x_cursor + 4, y_cursor + 3), (min(SIZE - 1, x2 - 6), y_cursor + 3)],
                    fill=52,
                    width=2,
                )

            # Ultra-fine micro-city battleship deck pinprick lights (true 12km scale!)
            if band_h >= 40 and rng.random() < 0.78:
                rows = int(rng.integers(2, 6))
                wy0 = y_cursor + 7
                for r_idx in range(rows):
                    wy = wy0 + r_idx * 5
                    if wy + 2 >= y2 - 4:
                        break
                    wx = x_cursor + 8
                    wx_end = min(SIZE - 8, x2 - 8)
                    while wx < wx_end:
                        if rng.random() < 0.65:
                            w_len = 1 if rng.random() < 0.68 else 2
                            if rng.random() < 0.85:
                                ecol = (255, int(rng.integers(175, 215)), int(rng.integers(55, 100)))
                            else:
                                ecol = (255, 244, 214)
                            e_draw.rectangle([wx, wy, wx + w_len, wy], fill=ecol)
                            a_draw.rectangle([wx, wy, wx + w_len, wy], fill=(185, 148, 80))
                        wx += int(rng.integers(3, 8))

            x_cursor = x2
        y_cursor = y2

    # Biomechanical ribbed conduit channels
    for rib_y in [128, 384, 640, 896]:
        a_draw.rectangle([0, rib_y - 10, SIZE, rib_y + 10], fill=(14, 16, 22))
        h_draw.rectangle([0, rib_y - 10, SIZE, rib_y + 10], fill=75)
        for rx in range(0, SIZE, 14):
            h_draw.rectangle([rx, rib_y - 8, rx + 7, rib_y + 8], fill=205)
            a_draw.rectangle([rx, rib_y - 8, rx + 7, rib_y + 8], fill=(34, 39, 50))
            if (rx // 14) % 8 == 0:
                e_draw.rectangle([rx + 1, rib_y - 2, rx + 5, rib_y + 2], fill=(255, 168, 42))

    # Blend subtle surface micro-noise into height & albedo
    h_arr = (np.asarray(height_img, dtype=np.float32) / 255.0) * 0.82 + noise * 0.18
    norm_img = height_to_normal(h_arr, strength=3.6)

    alb_arr = np.asarray(alb_img, dtype=np.float32) * (0.88 + noise[..., None] * 0.24)
    alb_final = Image.fromarray(np.clip(alb_arr, 0, 255).astype(np.uint8), mode="RGB")

    alb_final.save(os.path.join(OUT_DIR, "hull_albedo.png"))
    rough_img.save(os.path.join(OUT_DIR, "hull_roughness.png"))
    norm_img.save(os.path.join(OUT_DIR, "hull_normal.png"))
    emissive_img.save(os.path.join(OUT_DIR, "hull_emissive.png"))


def generate_claw_textures():
    """Obsidian segmented carapace + molten-gold inner conduit veins."""
    noise = fbm_noise(SIZE, seed=202, octaves=5)
    alb_img = Image.new("RGB", (SIZE, SIZE), (18, 20, 27))
    a_draw = ImageDraw.Draw(alb_img)
    h_img = Image.new("L", (SIZE, SIZE), 128)
    h_draw = ImageDraw.Draw(h_img)
    e_img = Image.new("RGB", (SIZE, SIZE), (0, 0, 0))
    e_draw = ImageDraw.Draw(e_img)

    # Carapace chevrons & golden energy veins
    for y in range(0, SIZE, 32):
        h_draw.line([(0, y), (SIZE, y)], fill=40, width=3)
        a_draw.line([(0, y), (SIZE, y)], fill=(9, 10, 14), width=3)
        for x in range(0, SIZE, 64):
            h_draw.rectangle([x + 6, y + 5, x + 58, y + 27], fill=185)
            a_draw.rectangle([x + 6, y + 5, x + 58, y + 27], fill=(25, 29, 39))
            # Fine golden circuitry trace along edge
            if (x // 64 + y // 32) % 3 == 0:
                e_draw.line([(x + 10, y + 16), (x + 54, y + 16)], fill=(255, 182, 52), width=2)
                a_draw.line([(x + 10, y + 16), (x + 54, y + 16)], fill=(205, 150, 52), width=2)

    h_arr = (np.asarray(h_img, dtype=np.float32) / 255.0) * 0.80 + noise * 0.20
    norm_img = height_to_normal(h_arr, strength=4.0)
    alb_arr = np.asarray(alb_img, dtype=np.float32) * (0.86 + noise[..., None] * 0.28)
    Image.fromarray(np.clip(alb_arr, 0, 255).astype(np.uint8), mode="RGB").save(
        os.path.join(OUT_DIR, "claw_albedo.png")
    )
    norm_img.save(os.path.join(OUT_DIR, "claw_normal.png"))
    e_img.save(os.path.join(OUT_DIR, "claw_emissive.png"))


def generate_astrolabe_textures():
    """Polished auric-brass Dyson ring filigree."""
    noise = fbm_noise(SIZE, seed=303, octaves=4)
    alb_img = Image.new("RGB", (SIZE, SIZE), (212, 164, 68))
    a_draw = ImageDraw.Draw(alb_img)
    h_img = Image.new("L", (SIZE, SIZE), 160)
    h_draw = ImageDraw.Draw(h_img)

    for y in range(0, SIZE, 64):
        a_draw.rectangle([0, y, SIZE, y + 8], fill=(155, 112, 38))
        h_draw.rectangle([0, y, SIZE, y + 8], fill=70)
        for x in range(0, SIZE, 48):
            h_draw.ellipse([x + 10, y + 16, x + 38, y + 44], outline=90, width=3)
            a_draw.ellipse([x + 10, y + 16, x + 38, y + 44], outline=(242, 204, 112), width=2)

    h_arr = (np.asarray(h_img, dtype=np.float32) / 255.0) * 0.85 + noise * 0.15
    norm_img = height_to_normal(h_arr, strength=2.8)
    alb_arr = np.asarray(alb_img, dtype=np.float32) * (0.90 + noise[..., None] * 0.18)
    Image.fromarray(np.clip(alb_arr, 0, 255).astype(np.uint8), mode="RGB").save(
        os.path.join(OUT_DIR, "astrolabe_albedo.png")
    )
    norm_img.save(os.path.join(OUT_DIR, "astrolabe_normal.png"))


def generate_solar_texture():
    """Boiling captive miniature star surface."""
    n1 = fbm_noise(SIZE, seed=404, octaves=6)
    n2 = fbm_noise(SIZE, seed=505, octaves=5)
    cells = np.abs(n1 - n2)
    cells = 1.0 - np.clip(cells * 2.4, 0.0, 1.0)
    plasma = np.clip(cells * 0.65 + n1 * 0.45, 0.0, 1.0)

    rgb = np.zeros((SIZE, SIZE, 3), dtype=np.float32)
    rgb[..., 0] = 255.0
    rgb[..., 1] = np.clip(125.0 + plasma * 130.0, 0, 255)
    rgb[..., 2] = np.clip(25.0 + (plasma ** 2.2) * 230.0, 0, 255)
    img = Image.fromarray(rgb.astype(np.uint8), mode="RGB").filter(ImageFilter.GaussianBlur(radius=1.0))
    img.save(os.path.join(OUT_DIR, "solar_emissive.png"))


if __name__ == "__main__":
    generate_hull_textures()
    generate_claw_textures()
    generate_astrolabe_textures()
    generate_solar_texture()
    print(f"[Textures] Generated all dreadnought PBR & emissive maps in {OUT_DIR}")
