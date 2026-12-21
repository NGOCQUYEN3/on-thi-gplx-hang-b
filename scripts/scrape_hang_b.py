import json
import os
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import requests
from bs4 import BeautifulSoup

BASE_URL = "https://canhsatgiaothong.bocongan.gov.vn"
EXAM_URL = f"{BASE_URL}/trac-nghiem-gplx/de-thi-hang-b"
OUT_PATH = Path("data/raw_hang_b.json")

MAX_WORKERS = 6
BATCH_SIZE = 50
MIN_REQUESTS = 600
STALE_LIMIT = 120
HARD_CAP = 1600
MAX_RETRIES = 3

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
    "Cache-Control": "no-cache",
}


def norm_space(s: str) -> str:
    return re.sub(r"\s+", " ", s or "").strip()


def fetch_exam_html(session: requests.Session) -> Optional[str]:
    for attempt in range(1, MAX_RETRIES + 1):
        try:
            resp = session.get(EXAM_URL, headers=HEADERS, timeout=20)
            if resp.status_code == 200 and len(resp.text) > 20000:
                return resp.text
            if resp.status_code in (429, 500, 502, 503, 504):
                time.sleep(1.5 * attempt)
            else:
                time.sleep(0.8 * attempt)
        except Exception:
            time.sleep(1.2 * attempt)
    return None


def parse_exam(html: str) -> List[dict]:
    soup = BeautifulSoup(html, "lxml")
    items = []
    for slot in range(1, 31):
        div = soup.find(id=f"question-{slot}")
        if not div:
            continue

        q_el = div.select_one(".question-name")
        if not q_el:
            continue

        # Preserve meaningful paragraph breaks while collapsing excess whitespace
        paragraphs = []
        for p in q_el.find_all(["p", "div"]):
            if p.find(["p", "div"]):
                continue
            t = norm_space(p.get_text(" ", strip=True))
            if t:
                paragraphs.append(t)
        q_text = "\n".join(paragraphs) if paragraphs else norm_space(q_el.get_text(" ", strip=True))

        img_url = None
        img_num = None
        img_el = div.find("img")
        if img_el:
            src = (img_el.get("src") or img_el.get("data-src") or "").strip()
            if src:
                if src.startswith("/"):
                    img_url = BASE_URL + src
                elif src.startswith("http"):
                    img_url = src
                else:
                    img_url = f"{BASE_URL}/{src}"
                m = re.search(r"question_(\d+)_", src)
                if m:
                    img_num = int(m.group(1))

        options = []
        correct_from_class = None
        for opt_div in div.select(".option-item"):
            inp = opt_div.find("input", {"type": "radio"})
            if not inp or not inp.get("value"):
                continue
            opt_id = int(inp["value"])
            label = opt_div.find("label") or opt_div
            opt_text = norm_space(label.get_text(" ", strip=True))
            options.append({"id": opt_id, "text": opt_text})
            classes = opt_div.get("class") or []
            if "correct-option" in classes:
                correct_from_class = opt_id

        corr_inp = div.find(id=f"answer-correct-{slot}")
        if not corr_inp or not corr_inp.get("value"):
            continue
        corr_id = int(corr_inp["value"])
        if correct_from_class is not None and corr_id != correct_from_class:
            # Skip inconsistent parse if any
            continue

        if not options or not any(o["id"] == corr_id for o in options):
            continue

        items.append(
            {
                "slot": slot,
                "text": q_text,
                "options": options,
                "correctOptionId": corr_id,
                "imageUrl": img_url,
                "imageQuestionNum": img_num,
            }
        )
    return items


def canonical_key(item: dict) -> str:
    nt = norm_space(item["text"]).lower()
    opts_sorted = tuple(sorted(norm_space(o["text"]).lower() for o in item["options"]))
    img_part = ""
    if item.get("imageQuestionNum") is not None:
        img_part = f"|img:{item['imageQuestionNum']}"
    elif item.get("imageUrl"):
        img_part = f"|imgurl:{item['imageUrl'].split('/')[-1]}"
    return f"{nt}{img_part}||" + "||".join(opts_sorted)


def load_checkpoint() -> Tuple[int, Dict[str, dict]]:
    if OUT_PATH.exists():
        data = json.loads(OUT_PATH.read_text(encoding="utf-8"))
        total_req = data.get("totalRequests", 0)
        qmap = {}
        for q in data.get("questions", []):
            qmap[q["key"]] = q
        return total_req, qmap
    return 0, {}


def save_checkpoint(total_req: int, failed_req: int, stale_streak: int, qmap: Dict[str, dict]):
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    questions = sorted(qmap.values(), key=lambda x: (x["minOptionId"], x["key"]))
    payload = {
        "source": EXAM_URL,
        "totalRequests": total_req,
        "failedRequests": failed_req,
        "staleStreak": stale_streak,
        "uniqueCount": len(questions),
        "updatedAt": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "questions": questions,
    }
    tmp = OUT_PATH.with_suffix(".tmp")
    tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(OUT_PATH)


def print_slot_stats(qmap: Dict[str, dict]):
    slot_counts: Dict[int, int] = {s: 0 for s in range(1, 31)}
    slot_img_counts: Dict[int, int] = {s: 0 for s in range(1, 31)}
    for q in qmap.values():
        dom_slot = int(max(q["slotCounts"].items(), key=lambda kv: kv[1])[0])
        slot_counts[dom_slot] += 1
        if q.get("imageUrl"):
            slot_img_counts[dom_slot] += 1
    print("\n--- Per-Dominant-Slot Coverage ---")
    for s in range(1, 31):
        print(f"Slot {s:02d}: {slot_counts[s]:3d} questions ({slot_img_counts[s]:3d} with image)")
    with_img = sum(1 for q in qmap.values() if q.get("imageUrl"))
    print(f"TOTAL UNIQUE: {len(qmap)} ({with_img} with image)")


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    total_req, qmap = load_checkpoint()
    failed_req = 0
    stale_streak = 0
    print(f"Starting scrape from checkpoint: total_req={total_req}, unique={len(qmap)}")

    session = requests.Session()
    t_start = time.time()

    while total_req < HARD_CAP:
        if total_req >= MIN_REQUESTS and stale_streak >= STALE_LIMIT:
            print(f"Converged! {total_req} requests, {stale_streak} consecutive stale requests.")
            break

        batch_new = 0
        batch_fail = 0
        batch_size = min(BATCH_SIZE, HARD_CAP - total_req)

        with ThreadPoolExecutor(max_workers=MAX_WORKERS) as ex:
            futures = [ex.submit(fetch_exam_html, session) for _ in range(batch_size)]
            for fut in as_completed(futures):
                html = fut.result()
                total_req += 1
                if not html:
                    failed_req += 1
                    batch_fail += 1
                    stale_streak += 1
                    continue

                parsed = parse_exam(html)
                if len(parsed) < 25:
                    failed_req += 1
                    batch_fail += 1
                    stale_streak += 1
                    continue

                found_new_in_req = False
                for item in parsed:
                    key = canonical_key(item)
                    slot_str = str(item["slot"])
                    opt_ids = [o["id"] for o in item["options"]]
                    min_oid = min(opt_ids)
                    if key not in qmap:
                        found_new_in_req = True
                        batch_new += 1
                        qmap[key] = {
                            "key": key,
                            "text": item["text"],
                            "options": item["options"],
                            "optionIds": opt_ids,
                            "minOptionId": min_oid,
                            "correctOptionId": item["correctOptionId"],
                            "imageUrl": item["imageUrl"],
                            "imageQuestionNum": item["imageQuestionNum"],
                            "slotCounts": {slot_str: 1},
                            "sightings": 1,
                        }
                    else:
                        rec = qmap[key]
                        rec["sightings"] += 1
                        rec["slotCounts"][slot_str] = rec["slotCounts"].get(slot_str, 0) + 1
                        if min_oid < rec["minOptionId"]:
                            rec["minOptionId"] = min_oid
                        if not rec.get("imageUrl") and item.get("imageUrl"):
                            rec["imageUrl"] = item["imageUrl"]
                            rec["imageQuestionNum"] = item["imageQuestionNum"]

                if found_new_in_req:
                    stale_streak = 0
                else:
                    stale_streak += 1

        elapsed = time.time() - t_start
        save_checkpoint(total_req, failed_req, stale_streak, qmap)
        print(
            f"[req={total_req:4d}/{HARD_CAP}] unique={len(qmap):3d} "
            f"+{batch_new:3d} new | fails={batch_fail} | stale={stale_streak:3d} | {elapsed:.1f}s",
            flush=True,
        )

    print_slot_stats(qmap)
    if len(qmap) == 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
