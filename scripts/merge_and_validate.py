import json
import sys
from collections import Counter
from pathlib import Path

PREPARED_PATH = Path("data/prepared_all.json")
EXP_DIR = Path("data/explanations")
OUT_PATH = Path("src/data/questions.json")

PLACEHOLDER_PATTERNS = ["TODO", "TBD", "lorem ipsum", "placeholder", "đang cập nhật"]


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    questions = json.loads(PREPARED_PATH.read_text(encoding="utf-8"))

    # Load all exp_*.json files
    exp_map = {}
    exp_files = sorted(EXP_DIR.glob("exp_*.json"))
    if not exp_files:
        print("ERROR: No explanation files found in data/explanations/")
        sys.exit(1)

    for fp in exp_files:
        chunk = json.loads(fp.read_text(encoding="utf-8"))
        for k, v in chunk.items():
            exp_map[str(k)] = v
        print(f"Loaded {fp.name}: {len(chunk)} explanations")

    merged = []
    errors = []

    for q in questions:
        qid = q["id"]
        sid = str(qid)
        if sid not in exp_map:
            errors.append(f"Missing explanation for ID #{qid}")
            continue

        exp = exp_map[sid]
        summary = (exp.get("summary") or "").strip()
        detail = (exp.get("detail") or "").strip()
        tip = (exp.get("tip") or "").strip()

        if len(summary) < 10:
            errors.append(f"ID #{qid}: summary too short ({len(summary)})")
        if len(detail) < 80:
            errors.append(f"ID #{qid}: detail too short ({len(detail)})")
        if len(tip) < 5:
            errors.append(f"ID #{qid}: tip too short ({len(tip)})")
        combined_l = f"{summary} {detail} {tip}".lower()
        for pat in PLACEHOLDER_PATTERNS:
            if pat.lower() in combined_l:
                errors.append(f"ID #{qid}: contains placeholder '{pat}'")

        # Clean known source-database blemishes from CSGT server
        q_text = q["text"].replace("phải phải quan sát", "phải quan sát")
        q_opts = q["options"]
        q_corr = q["correctOptionId"]
        if qid == 390 and len(q_opts) > 4:
            q_opts = [
                {"id": 1468, "text": "Biển 1 và biển 2."},
                {"id": 1469, "text": "Biển 1 và biển 3."},
                {"id": 1470, "text": "Biển 2."},
                {"id": 1471, "text": "Biển 3."},
            ]
        if qid == 402 and q_corr == 1869:
            # QCVN 41:2024: Biển 1 (P.103a) & Biển 2 (P.107) prohibit trucks; Biển 3 (P.108) only prohibits trailers.
            q_corr = 1872
            summary = "Đáp án đúng là ý 4 (Biển 1 và biển 2). Theo QCVN 41:2024/BGTVT, Biển 1 (P.103a) và Biển 2 (P.107) đều cấm xe ô tô tải; riêng Biển 3 (P.108) chỉ cấm xe kéo rơ-moóc."
            detail = detail.replace(
                "cần đối chiếu lại đáp án lưu trên hệ thống nếu đang đánh dấu ý 1.",
                "Hệ thống đã hiệu chỉnh đáp án chuẩn là ý 4 (lưu ý trang thi thử trực tuyến CSGT từng đánh dấu nhầm ý 1)."
            )
        q_sub = q["subTopic"]
        if qid in (57, 58, 59):
            q_sub = "Quy tắc đèn, còi & Tín hiệu"

        opt_ids = [o["id"] for o in q_opts]
        if q_corr not in opt_ids:
            errors.append(f"ID #{qid}: correctOptionId {q_corr} not in options {opt_ids}")

        if q.get("image"):
            img_file = Path("public") / q["image"].lstrip("/")
            if not img_file.exists() or img_file.stat().st_size < 200:
                errors.append(f"ID #{qid}: image missing or empty: {img_file}")

        merged.append(
            {
                "id": qid,
                "officialNumber": q.get("officialNumber"),
                "topicId": q["topicId"],
                "subTopic": q_sub,
                "isCritical": bool(q["isCritical"]),
                "text": q_text,
                "image": q.get("image"),
                "options": q_opts,
                "correctOptionId": q_corr,
                "dominantSlot": q["dominantSlot"],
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

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(merged, ensure_ascii=False, indent=2), encoding="utf-8")

    # Verify cooldown pool sizes (need > 5 * quota)
    quotas = {
        "khai-niem": 1,
        "quy-tac": 7,
        "van-hoa": 1,
        "ky-thuat": 1,
        "cau-tao": 1,
        "bien-bao": 9,
        "sa-hinh": 9,
    }
    print(f"\nSUCCESS: Merged {len(merged)} validated questions -> {OUT_PATH} ({OUT_PATH.stat().st_size/1024/1024:.2f} MB)")
    topic_c = Counter(q["topicId"] for q in merged)
    crit_c = sum(1 for q in merged if q["isCritical"])
    for tid, quota in quotas.items():
        non_crit = sum(1 for q in merged if q["topicId"] == tid and not q["isCritical"])
        assert non_crit > 5 * quota, f"Pool {tid} too small for 5-exam cooldown: {non_crit} <= {5*quota}"
        print(f"  {tid:10s}: total={topic_c[tid]:3d}, non_crit={non_crit:3d} (need > {5*quota})")
    assert crit_c > 5, f"Critical pool too small: {crit_c}"
    print(f"  {'diem-liet':10s}: total={crit_c:3d} (need > 5)")
    avg_detail = sum(len(q["explanation"]["detail"]) for q in merged) / len(merged)
    print(f"  Avg detail length: {avg_detail:.0f} chars")


if __name__ == "__main__":
    main()
