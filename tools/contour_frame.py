"""Render one frame of the contour field (same height function and calm settings as
assets/js/contour-field.js) to a transparent WebP. Blowfish shows it as the native
site-wide background (`backgroundCanvas`), i.e. what visitors see before the shader
starts or when WebGL or JavaScript is unavailable.

Usage: python3 tools/contour_frame.py
Output: assets/images/contour-static.webp
"""
import numpy as np
from PIL import Image

W, H, T, N = 1920, 1080, 40.0, 5.0
C0 = np.array([85, 122, 146]) / 255   # --color-primary-500
C1 = np.array([50, 165, 155]) / 255   # --color-secondary-500


def height(x, y):
    return (np.sin(x * 2.3 + T * .10) * .5
            + np.sin(y * 3.1 - T * .08 + x * 1.1) * .4
            + np.sin((x + y) * 4.2 + T * .06) * .2)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


px, py = np.meshgrid(np.arange(W) + .5, np.arange(H) + .5)
x, y = px / H, 1 - py / H
e = 1 / H
v = height(x, y) * N
g = np.hypot(height(x + e, y) - height(x, y), height(x, y + e) - height(x, y)) * N
d = np.minimum(v % 1, 1 - v % 1) / np.maximum(g, 1e-4)
line = 1 - smoothstep(.4, 1.6, d)
fade = smoothstep(0, .2, y) * (.5 + .5 * smoothstep(1, .86, y))
k = (.5 + .5 * np.sin(v * .35))[..., None]
rgb = C0 * (1 - k) + C1 * k
a = np.clip(line * fade * .9, 0, 1)
img = np.dstack([rgb, a])
Image.fromarray((img * 255).astype(np.uint8), "RGBA").save(
    "assets/images/contour-static.webp", quality=82, method=6)
