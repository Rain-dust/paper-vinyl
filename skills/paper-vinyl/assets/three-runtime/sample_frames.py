"""Render excerpt-relative times and optional platter-angle studies with the project camera."""
import argparse
import base64
import json
import math
import tempfile
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw
from browser_render import Browser, locate


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--at", type=float, nargs="+", required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--width", type=int, default=960)
    parser.add_argument("--rest", action="store_true", help="Hold the principal mechanism at rest")
    parser.add_argument("--yaw-deg", type=float, nargs="+",
                        help="Rotate the platter by these offsets at each fixed song time")
    parser.add_argument("--chrome")
    args = parser.parse_args()
    project = Path(__file__).resolve().parent
    out = args.out.resolve()
    duration = json.loads((project / "score.json").read_text("utf-8-sig"))["duration"]
    if out.exists() or args.width < 2 or any(not 0 <= t < duration for t in args.at):
        parser.error("Use a new output directory, positive size and times inside the excerpt")
    if args.yaw_deg and not all(math.isfinite(a) for a in args.yaw_deg):
        parser.error("Angles must be finite")
    samples = [(t, yaw) for t in args.at for yaw in (args.yaw_deg or [None])]
    rest = str(args.rest).lower()
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent, ignore_cleanup_errors=True) as temp:
        tmp = Path(temp)
        result = tmp / "frames"
        result.mkdir()
        cols = min(3, len(samples))
        sheet = Image.new("RGB", (cols * 448, math.ceil(len(samples) / cols) * 279), "#182027")
        draw = ImageDraw.Draw(sheet)
        with Browser(project, tmp / "profile", locate(args.chrome)) as browser:
            browser.size(args.width, round(args.width * 9 / 16))
            if args.yaw_deg and not browser.js("typeof window.drawAngleStudy === 'function'"):
                raise ValueError("This project needs the angle-study entry in player.js")
            for i, (t, yaw) in enumerate(samples):
                clock = t * 30
                if yaw is None:
                    call = f"window.drawFrame({clock!r},true,{rest})"
                    suffix, caption = "", f"{t:.3f} s"
                else:
                    call = f"window.drawAngleStudy({clock!r},{yaw!r},{rest})"
                    suffix, caption = f"_{yaw:+g}deg", f"{t:.3f} s / {yaw:+g} deg"
                data = base64.b64decode(browser.js(call))
                (result / f"{i+1:02}-{t:.3f}{suffix}.png").write_bytes(data)
                with Image.open(BytesIO(data)) as im:
                    tile = im.convert("RGB").resize((448, 252), Image.Resampling.LANCZOS)
                x, y = (i % cols) * 448, (i // cols) * 279
                sheet.paste(tile, (x, y + 27))
                draw.text((x + 12, y + 7), caption, fill="white")
            if any(mark in e for e in browser.errors for mark in
                   ("'level': 'error'", "'type': 'error'", "'exceptionDetails':")):
                raise RuntimeError(browser.errors)
        sheet.save(result / "sheet.jpg", quality=93)
        result.rename(out)


if __name__ == "__main__":
    main()
