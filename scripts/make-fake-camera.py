#!/usr/bin/env python3
"""Make a fake camera video for the Me-Model browser test.

Chromium can stand in a video file for the camera
(--use-file-for-fake-video-capture). This turns one photo of a person standing
square to the camera into a looping Y4M video: a few seconds facing the
camera, then a few seconds "turned a little to the left" (the image narrowed
and the head moved towards the person's left), so both Me-Model steps can pass.

Usage: python3 scripts/make-fake-camera.py person.jpg out.y4m [--head 0.22]
  --head  where the neck is, as a fraction of the image height (default 0.22)

Needs Pillow. The photo is not part of the repo: use your own, with permission.
"""
import argparse
from PIL import Image, ImageOps

W, H, FPS, SECONDS = 480, 720, 10, 4


def fit(img: Image.Image) -> Image.Image:
    """Fit into W x H, padding with the photo's own border colour."""
    img = ImageOps.contain(img.convert('RGB'), (W, H))
    border = img.crop((0, 0, 4, img.height)).resize((1, 1)).getpixel((0, 0))
    canvas = Image.new('RGB', (W, H), border)
    canvas.paste(img, ((W - img.width) // 2, (H - img.height) // 2))
    return canvas


def turned(front: Image.Image, head: float) -> Image.Image:
    """Narrow the body (shoulders look closer together) and shift the head right (towards the person's left)."""
    narrow = front.resize((int(W * 0.62), H))
    border = front.getpixel((2, H // 2))
    out = Image.new('RGB', (W, H), border)
    x0 = (W - narrow.width) // 2
    out.paste(narrow, (x0, 0))
    neck = int(H * head)
    shift = int(W * 0.07)
    top = out.crop((0, 0, W, neck))
    out.paste(Image.new('RGB', (W, neck), border), (0, 0))
    out.paste(top, (shift, 0))
    return out


def y4m_frame(img: Image.Image) -> bytes:
    ycc = img.convert('YCbCr')
    y, cb, cr = ycc.split()
    half = (W // 2, H // 2)
    return b'FRAME\n' + y.tobytes() + cb.resize(half, Image.BOX).tobytes() + cr.resize(half, Image.BOX).tobytes()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('photo')
    ap.add_argument('out')
    ap.add_argument('--head', type=float, default=0.22)
    a = ap.parse_args()
    front = fit(Image.open(a.photo))
    side = turned(front, a.head)
    with open(a.out, 'wb') as f:
        f.write(f'YUV4MPEG2 W{W} H{H} F{FPS}:1 Ip A1:1 C420jpeg\n'.encode())
        for img in (front, side):
            frame = y4m_frame(img)
            for _ in range(FPS * SECONDS):
                f.write(frame)


if __name__ == '__main__':
    main()
