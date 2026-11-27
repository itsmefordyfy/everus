"""Cuts Evy out of each picture drawn by generate-poses.mjs and writes the app's pose files.

Each input is one Evy on a plain white background (1024 x 1024, Gemini, from the official sheet the owner approved on
2026-11-23, assets/brand/evy-official.jpg). For every <pose>.jpg:
  1. lifted with Apple Vision (`lift.swift`, all instances, so a prop or a floating heart stays with her);
  2. specks dropped (alpha components under 0.5% of the largest) and every edge pixel given the colour of the nearest
     solid pixel, so no white rim from the background shows on a dark page;
  3. the alpha softened a little and firmed with a smoothstep: one clean anti-aliased outline;
  4. trimmed with a small transparent margin, the longer side capped at 640 px (she's drawn at 200 pt at most, 3x),
     and saved as WebP with alpha in assets/images/evy/.
The round avatar is head-content on the brand blush, in a smooth circle (512 px).

usage: python3 -I scripts/evy/evy-cut.py <poses-dir> [<out-dir>]   (needs pillow, numpy, scipy; macOS for Vision)
"""
import glob, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi

SRC = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '../../assets/images/evy')
MAX_SIDE, PAD, AVATAR = 640, 8, 512
BLUSH = (247, 233, 238)  # backgroundSecondary, light


def clean(rgba):
    arr = np.array(rgba).astype(np.float32)
    a = arr[..., 3]
    labels, n = ndi.label(a > 24, structure=np.ones((3, 3), bool))
    if n > 1:
        sizes = ndi.sum(np.ones_like(a), labels, range(1, n + 1))
        keep = [i + 1 for i, s in enumerate(sizes) if s >= 0.005 * sizes.max()]
        a = np.where(ndi.binary_dilation(np.isin(labels, keep), iterations=2), a, 0)
    solid = a >= 250
    if solid.any():
        _, (iy, ix) = ndi.distance_transform_edt(~solid, return_indices=True)
        arr[..., :3] = arr[iy, ix, :3]
    soft = ndi.gaussian_filter(a / 255, 0.7)
    t = np.clip((soft - 0.25) / 0.5, 0, 1)
    arr[..., 3] = t * t * (3 - 2 * t) * 255
    return Image.fromarray(arr.astype(np.uint8))


def trim(rgba):
    box = rgba.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox()
    rgba = rgba.crop(box)
    if max(rgba.size) > MAX_SIDE - 2 * PAD:
        rgba.thumbnail((MAX_SIDE - 2 * PAD, MAX_SIDE - 2 * PAD), Image.LANCZOS)
    out = Image.new('RGBA', (rgba.width + 2 * PAD, rgba.height + 2 * PAD), (0, 0, 0, 0))
    out.paste(rgba, (PAD, PAD))
    return out


def circle_mask(side, factor=4):
    big = Image.new('L', (side * factor, side * factor), 0)
    ImageDraw.Draw(big).ellipse((0, 0, side * factor - 1, side * factor - 1), fill=255)
    return big.resize((side, side), Image.LANCZOS)


def main():
    os.makedirs(OUT, exist_ok=True)
    tmp = tempfile.mkdtemp()
    lift = os.path.join(tmp, 'lift')
    subprocess.run(['swiftc', '-O', os.path.join(HERE, 'lift.swift'), '-o', lift], check=True)
    made = {}
    for src in sorted(glob.glob(os.path.join(SRC, '*.jpg'))):
        name = os.path.splitext(os.path.basename(src))[0]
        png, lifted = os.path.join(tmp, f'{name}.png'), os.path.join(tmp, f'{name}-lifted.png')
        Image.open(src).convert('RGB').save(png)
        subprocess.run([lift, png, lifted, 'all'], check=True, stdout=subprocess.DEVNULL)
        im = trim(clean(Image.open(lifted).convert('RGBA')))
        im.save(os.path.join(OUT, f'{name}.webp'), quality=90, method=6, alpha_quality=100)
        made[name] = im
        print(name, im.size)

    if 'head-content' in made:
        head = made['head-content'].copy()
        # Sized by width so her face fills the circle at 32 px; the tall ears run off the top.
        width = int(AVATAR * 0.96)
        head = head.resize((width, round(head.height * width / head.width)), Image.LANCZOS)
        disc = Image.new('RGBA', (AVATAR, AVATAR), BLUSH + (255,))
        disc.alpha_composite(head, ((AVATAR - head.width) // 2, AVATAR - head.height + int(AVATAR * 0.06)))
        disc.putalpha(circle_mask(AVATAR))
        disc.save(os.path.join(OUT, 'avatar.webp'), quality=90, method=6, alpha_quality=100)
        print('avatar', disc.size)


if __name__ == '__main__':
    main()
