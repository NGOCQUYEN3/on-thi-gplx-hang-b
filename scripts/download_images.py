import io
import json
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Optional, Tuple

import requests
from PIL import Image

RAW_PATH = Path("data/raw_hang_b.json")
OUT_DIR = Path("public/images/questions")
INDEX_PATH = Path("data/image_map.json")

MAX_WORKERS = 6
MAX_WIDTH = 960
WEBP_QUALITY = 85
MAX_RETRIES = 3

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
    ),
    "Referer": "https://canhsatgiaothong.bocongan.gov.vn/",
}


def img_filename(q: dict, fallback_idx: int) -> str:
    num = q.get("imageQuestionNum")
    if num is not None:
        return f"q_{num}.webp"
    url = q.get("imageUrl") or ""
    m = re.search(r"question_(\d+)_", url)
    if m:
        return f"q_{m.group(1)}.webp"
    return f"q_x_{fallback_idx}.webp"


def download_and_convert(url: str, out_path: Path) -> Tuple[str, bool, str]:
    if out_path.exists() and out_path.stat().st_size > 200:
        return url, True, "cached"

    for attempt in range(1, MAX_RETRIES + 1):
        try:
            resp = requests.get(url, headers=HEADERS, timeout=20)
            if resp.status_code != 200 or len(resp.content) < 100:
                time.sleep(1.0 * attempt)
                continue
            with Image.open(io.BytesIO(resp.content)) as im:
                if im.mode in ("RGBA", "LA", "P"):
                    # Flatten transparency onto clean white background for dark/light contrast safety
                    rgba = im.convert("RGBA")
                    bg = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
                    im_rgb = Image.alpha_composite(bg, rgba).convert("RGB")
                else:
                    im_rgb = im.convert("RGB")

                if im_rgb.width > MAX_WIDTH:
                    new_h = int(round(im_rgb.height * (MAX_WIDTH / im_rgb.width)))
                    im_rgb = im_rgb.resize((MAX_WIDTH, new_h), Image.Resampling.LANCZOS)

                out_path.parent.mkdir(parents=True, exist_ok=True)
                tmp = out_path.with_suffix(".tmp")
                im_rgb.save(tmp, format="WEBP", quality=WEBP_QUALITY, method=4)
                tmp.replace(out_path)
            return url, True, f"ok ({out_path.stat().st_size}B)"
        except Exception as e:
            if attempt == MAX_RETRIES:
                return url, False, str(e)
            time.sleep(1.0 * attempt)
    return url, False, "failed retries"


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    data = json.loads(RAW_PATH.read_text(encoding="utf-8"))
    questions = data["questions"]

    tasks = []
    seen_urls = {}
    for idx, q in enumerate(questions, start=1):
        url = q.get("imageUrl")
        if not url:
            continue
        if url in seen_urls:
            continue
        fname = img_filename(q, idx)
        # Handle unlikely filename collision
        existing_urls = [u for u, f in seen_urls.items() if f == fname]
        if existing_urls:
            fname = f"q_{q.get('imageQuestionNum') or idx}_{len(existing_urls)+1}.webp"
        seen_urls[url] = fname
        tasks.append((url, OUT_DIR / fname))

    print(f"Downloading & converting {len(tasks)} unique images to WebP...")
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    failed = []
    total_bytes = 0
    done = 0
    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as ex:
        futs = [ex.submit(download_and_convert, url, out_path) for url, out_path in tasks]
        for fut in as_completed(futs):
            url, ok, msg = fut.result()
            done += 1
            if not ok:
                failed.append((url, msg))
                print(f"FAIL: {url} -> {msg}")
            else:
                out_path = OUT_DIR / seen_urls[url]
                if out_path.exists():
                    total_bytes += out_path.stat().st_size
            if done % 50 == 0 or done == len(tasks):
                print(f"Progress: {done}/{len(tasks)} | failed={len(failed)} | size={total_bytes/1024/1024:.2f} MB", flush=True)

    INDEX_PATH.write_text(json.dumps(seen_urls, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Done. Total WebP size: {total_bytes/1024/1024:.2f} MB, failed={len(failed)}")
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
