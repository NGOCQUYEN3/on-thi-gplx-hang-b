import json
import sys
from collections import Counter
from pathlib import Path

PREPARED_PATH = Path("data/prepared_600.json")
EXP_NEW_FILES = [
    Path("data/explanations/exp_new_01.json"),
    Path("data/explanations/exp_new_02.json"),
]
OUT_PATH = Path("src/data/questions.json")
PLACEHOLDER_PATTERNS = ["TODO", "TBD", "lorem ipsum", "placeholder", "đang cập nhật"]


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    questions = json.loads(PREPARED_PATH.read_text(encoding="utf-8"))
    assert len(questions) == 600, f"Expected 600 questions, got {len(questions)}"

    new_exp = {}
    for fp in EXP_NEW_FILES:
        chunk = json.loads(fp.read_text(encoding="utf-8"))
        for k, v in chunk.items():
            new_exp[str(k)] = v
        print(f"Loaded {fp.name}: {len(chunk)} explanations")

    merged = []
    errors = []
    img_count = 0

    for idx, q in enumerate(questions, start=1):
        qid = q["id"]
        if qid != idx or q.get("officialNumber") != idx:
            errors.append(f"Expected contiguous ID/officialNumber {idx}, got {qid}/{q.get('officialNumber')}")

        exp = q.get("explanation")
        if exp is None:
            exp = new_exp.get(str(qid))
        if not exp:
            errors.append(f"Missing explanation for ID #{qid}")
            continue

        summary = (exp.get("summary") or "").strip()
        detail = (exp.get("detail") or "").strip()
        tip = (exp.get("tip") or "").strip()
        if len(summary) < 10:
            errors.append(f"ID #{qid}: summary too short ({len(summary)})")
        if len(detail) < 100:
            errors.append(f"ID #{qid}: detail too short ({len(detail)})")
        if len(tip) < 5:
            errors.append(f"ID #{qid}: tip too short ({len(tip)})")
        combined_l = f"{summary} {detail} {tip}".lower()
        for pat in PLACEHOLDER_PATTERNS:
            if pat.lower() in combined_l:
                errors.append(f"ID #{qid}: placeholder '{pat}'")

        opt_ids = [o["id"] for o in q["options"]]
        if q["correctOptionId"] not in opt_ids:
            errors.append(f"ID #{qid}: correctOptionId {q['correctOptionId']} not in options {opt_ids}")

        if q.get("image"):
            img_file = Path("public") / q["image"].lstrip("/")
            if not img_file.exists() or img_file.stat().st_size < 200:
                errors.append(f"ID #{qid}: missing/empty image {img_file}")
            else:
                img_count += 1

        merged.append(
            {
                "id": qid,
                "officialNumber": q["officialNumber"],
                "topicId": q["topicId"],
                "subTopic": q["subTopic"],
                "isCritical": bool(q["isCritical"]),
                "text": q["text"],
                "image": q["image"],
                "options": q["options"],
                "correctOptionId": q["correctOptionId"],
                "dominantSlot": q.get("dominantSlot", 0),
                "explanation": {
                    "summary": summary,
                    "detail": detail,
                    "tip": tip,
                },
            }
        )

    if errors:
        print(f"\nVALIDATION FAILED with {len(errors)} errors:")
        for e in errors[:40]:
            print("  -", e)
        sys.exit(1)

    crit_c = sum(1 for q in merged if q["isCritical"])
    assert crit_c == 60, f"Expected exactly 60 critical questions, got {crit_c}"

    OUT_PATH.write_text(json.dumps(merged, ensure_ascii=False, indent=2), encoding="utf-8")

    quotas = {
        "khai-niem": 1,
        "quy-tac": 7,
        "van-hoa": 1,
        "ky-thuat": 1,
        "cau-tao": 1,
        "bien-bao": 9,
        "sa-hinh": 9,
    }
    tc = Counter(q["topicId"] for q in merged)
    print(f"\nSUCCESS: Merged {len(merged)} validated questions -> {OUT_PATH} ({OUT_PATH.stat().st_size/1024/1024:.2f} MB)")
    print(f"Images verified: {img_count}, Critical questions: {crit_c}")
    for tid, quota in quotas.items():
        non_crit = sum(1 for q in merged if q["topicId"] == tid and not q["isCritical"])
        assert non_crit > 5 * quota, f"Pool {tid} too small: {non_crit} <= {5*quota}"
        print(f"  {tid:10s}: total={tc[tid]:3d}, non_crit={non_crit:3d} (need > {5*quota})")
    avg_detail = sum(len(q["explanation"]["detail"]) for q in merged) / len(merged)
    print(f"  Avg detail length: {avg_detail:.0f} chars")


if __name__ == "__main__":
    main()
