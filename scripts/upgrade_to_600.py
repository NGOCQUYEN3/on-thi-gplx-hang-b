import json
import math
import re
import sys
import urllib.request
from collections import Counter
from pathlib import Path

OURS_PATH = Path("src/data/questions.json")
R_CACHE = Path("data/ext_600_rinaheart.json")
N_CACHE = Path("data/ext_600_nguyenhoang.json")
PREPARED_OUT = Path("data/prepared_600.json")
BATCH_DIR = Path("data/batches_81")

R_URL = "https://raw.githubusercontent.com/rinaheart/tdytools-gplx/main/data/questions.json"
N_URL = "https://raw.githubusercontent.com/nguyenhoangnguyenazit-commits/on-thi-gplx-600/main/questions.json"


def norm(s: str) -> str:
    return (
        re.sub(r"\s+", " ", (s or "").replace("phải phải", "phải").replace("kỹthuật", "kỹ thuật"))
        .strip()
        .lower()
    )


def clean_text(s: str) -> str:
    s = (s or "").replace("phải phải quan sát", "phải quan sát").replace("kỹthuật", "kỹ thuật")
    return re.sub(r"\s+", " ", s).strip()


def fetch_or_load(url: str, cache: Path):
    if cache.exists():
        return json.loads(cache.read_text(encoding="utf-8"))
    raw = urllib.request.urlopen(url, timeout=25).read().decode("utf-8")
    data = json.loads(raw)
    cache.parent.mkdir(parents=True, exist_ok=True)
    cache.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    return data


def classify_new_question(num: int, ch_id: int, text: str) -> tuple[str, str]:
    tl = text.lower()
    if ch_id == 1:
        if (
            (1 <= num <= 18)
            or (120 <= num <= 145)
            or any(
                k in tl
                for k in [
                    "được hiểu như thế nào là đúng",
                    "là gì?",
                    "giấy phép lái xe",
                    "theo quy định về độ tuổi",
                    "tuổi tối đa",
                    "tập lái",
                    "điểm giấy phép lái xe",
                    "mang theo các giấy tờ",
                ]
            )
        ):
            if (
                120 <= num <= 145
                or "giấy phép lái xe" in tl
                or "độ tuổi" in tl
                or "tuổi tối đa" in tl
                or "tập lái" in tl
                or "giấy tờ" in tl
            ):
                return "khai-niem", "Độ tuổi & Hạng GPLX"
            return "khai-niem", "Khái niệm & Định nghĩa"

        if any(k in tl for k in ["nghiêm cấm", "bị cấm", "rượu, bia", "ma túy", "đua xe"]):
            return "quy-tac", "Hành vi bị nghiêm cấm"
        if any(k in tl for k in ["vận tải", "hàng hóa", "hành khách", "siêu trường", "siêu trọng", "cứu hộ", "nguy hiểm", "trẻ em mầm non"]):
            return "quy-tac", "Quy định vận tải & Cứu hộ"
        if any(k in tl for k in ["cao tốc"]):
            return "quy-tac", "Quy tắc trên đường cao tốc"
        if any(k in tl for k in ["vượt xe", "xin vượt", "quay đầu", "lùi xe", "chuyển hướng", "chuyển làn"]):
            return "quy-tac", "Vượt, quay đầu & Chuyển hướng"
        if any(k in tl for k in ["dừng xe", "đỗ xe", "kéo"]):
            return "quy-tac", "Dừng, đỗ & Kéo xe"
        if any(k in tl for k in ["còi", "đèn"]):
            return "quy-tac", "Quy tắc đèn, còi & Tín hiệu"
        if any(k in tl for k in ["ưu tiên", "đường sắt", "đường ngang", "hầm đường bộ", "hiệu lệnh"]):
            return "quy-tac", "Hiệu lệnh, Ưu tiên & Đường sắt"
        return "quy-tac", "Tốc độ, Làn đường & Nhường đường"

    if ch_id == 2:
        if any(k in tl for k in ["cháy", "khói", "ngọn lửa", "bỏng"]):
            return "van-hoa", "PCCC & Cứu hộ cứu nạn"
        if any(k in tl for k in ["tai nạn", "sơ cứu", "hô hấp", "bỏ trốn"]):
            return "van-hoa", "Trách nhiệm & Sơ cứu tai nạn"
        return "van-hoa", "Văn hóa & Đạo đức lái xe"

    if ch_id == 3:
        if any(k in tl for k in ["bảng đồng hồ", "ký hiệu"]):
            return "ky-thuat", "Cảnh báo khi vận hành"
        if any(k in tl for k in ["cao tốc", "nhập vào", "ra khỏi", "khẩn cấp"]):
            return "ky-thuat", "Kỹ thuật trên cao tốc"
        if any(k in tl for k in ["đường sắt", "dốc", "trơn", "mưa", "sương mù", "ban đêm", "ổ gà", "ngập nước", "đường vòng", "đường xấu"]):
            return "ky-thuat", "Xử lý đường khó & Thời tiết"
        return "ky-thuat", "Thao tác lái xe an toàn"

    if ch_id == 4:
        if any(k in tl for k in ["bảng đồng hồ", "ký hiệu", "biểu tượng", "nút bấm"]):
            return "cau-tao", "Đèn báo & Thiết bị điều khiển"
        if any(k in tl for k in ["bảo dưỡng", "niên hạn", "kiểm tra", "nguyên nhân", "chất lượng", "yêu cầu", "kính chắn gió", "bánh xe", "lốp", "ống xả"]):
            return "cau-tao", "Bảo dưỡng & Quy định kỹ thuật"
        return "cau-tao", "Hệ thống & Cấu tạo ô tô"

    if ch_id == 5:
        return "bien-bao", "Biển báo hiệu đường bộ"
    return "sa-hinh", "Xử lý tình huống thực tế"


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ours = json.loads(OURS_PATH.read_text(encoding="utf-8"))
    r_data = fetch_or_load(R_URL, R_CACHE)
    n_data = fetch_or_load(N_URL, N_CACHE)

    assert len(r_data) == 600, f"Expected 600 in rinaheart, got {len(r_data)}"
    assert len(n_data) == 600, f"Expected 600 in nguyenhoang, got {len(n_data)}"

    r_by_num = {q["questionNumber"]: q for q in r_data}
    n_by_num = {q["n"]: q for q in n_data}

    # Strict cross-check between the two 600-question sources
    crit_r = set()
    crit_n = set()
    for num in range(1, 601):
        rq = r_by_num[num]
        nq = n_by_num[num]
        r_corr_idx = next(o["id"] for o in rq["options"] if o.get("isCorrect"))
        assert r_corr_idx == nq["a"], f"Answer mismatch at #{num}: {r_corr_idx} vs {nq['a']}"
        if rq.get("isCritical"):
            crit_r.add(num)
        if nq.get("l"):
            crit_n.add(num)
    assert crit_r == crit_n and len(crit_r) == 60, f"Critical mismatch: r={len(crit_r)}, n={len(crit_n)}"
    print("Cross-check OK: 600/600 exact answer match, 60/60 identical critical questions.")

    # Map our existing 519 questions to official questionNumber 1..600
    our_by_num = {}
    for oq in ours:
        rq = None
        if oq.get("officialNumber") and oq["officialNumber"] in r_by_num:
            rq = r_by_num[oq["officialNumber"]]
        else:
            nt = norm(oq["text"])
            cands = [x for x in r_data if norm(x["content"]) == nt]
            if len(cands) == 1:
                rq = cands[0]
            elif len(cands) > 1:
                o_texts = set(norm(o["text"]) for o in oq["options"])
                rq = max(cands, key=lambda x: len(o_texts & set(norm(o["text"]) for o in x["options"])))
        assert rq is not None, f"Could not match existing Q #{oq['id']}"
        num = rq["questionNumber"]
        assert num not in our_by_num, f"Duplicate officialNumber match: {num}"
        # Verify answer agreement
        our_corr_idx = next(i + 1 for i, o in enumerate(oq["options"]) if o["id"] == oq["correctOptionId"])
        r_corr_idx = next(o["id"] for o in rq["options"] if o.get("isCorrect"))
        assert our_corr_idx == r_corr_idx, f"Answer diff at official #{num}: {our_corr_idx} vs {r_corr_idx}"
        our_by_num[num] = oq

    print(f"Matched {len(our_by_num)}/519 existing CSGT questions with 0 answer diffs.")

    # Build unified 600-question prepared array
    prepared_600 = []
    new_questions = []

    for num in range(1, 601):
        rq = r_by_num[num]
        is_crit = num in crit_r
        r_corr_idx = next(o["id"] for o in rq["options"] if o.get("isCorrect"))
        opts = [{"id": num * 10 + o["id"], "text": clean_text(o["text"])} for o in rq["options"]]
        corr_id = num * 10 + r_corr_idx

        if num in our_by_num:
            oq = our_by_num[num]
            # Keep our verified CSGT text, WebP image, options/order, topic, subTopic & explanation
            our_opts = [{"id": num * 10 + (i + 1), "text": o["text"]} for i, o in enumerate(oq["options"])]
            our_corr_pos = next(i + 1 for i, o in enumerate(oq["options"]) if o["id"] == oq["correctOptionId"])
            entry = {
                "id": num,
                "officialNumber": num,
                "topicId": oq["topicId"],
                "subTopic": oq["subTopic"],
                "isCritical": is_crit,
                "text": clean_text(oq["text"]),
                "image": oq["image"],
                "options": our_opts,
                "correctOptionId": num * 10 + our_corr_pos,
                "dominantSlot": oq.get("dominantSlot", 0),
                "explanation": oq["explanation"],
            }
        else:
            q_text = clean_text(rq["content"])
            topic_id, sub_topic = classify_new_question(num, rq["chapterId"], q_text)
            entry = {
                "id": num,
                "officialNumber": num,
                "topicId": topic_id,
                "subTopic": sub_topic,
                "isCritical": is_crit,
                "text": q_text,
                "image": None,
                "options": opts,
                "correctOptionId": corr_id,
                "dominantSlot": 0,
                "explanation": None,
            }
            new_questions.append(entry)

        prepared_600.append(entry)

    PREPARED_OUT.write_text(json.dumps(prepared_600, ensure_ascii=False, indent=2), encoding="utf-8")

    # Split the new questions into 2 balanced batches
    BATCH_DIR.mkdir(parents=True, exist_ok=True)
    for old in BATCH_DIR.glob("*.json"):
        old.unlink()
    half = math.ceil(len(new_questions) / 2)
    b1 = new_questions[:half]
    b2 = new_questions[half:]
    (BATCH_DIR / "new_batch_01.json").write_text(json.dumps(b1, ensure_ascii=False, indent=2), encoding="utf-8")
    (BATCH_DIR / "new_batch_02.json").write_text(json.dumps(b2, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"\nPrepared 600 questions -> {PREPARED_OUT}")
    print(f"New questions to explain: {len(new_questions)} (batch 01: {len(b1)}, batch 02: {len(b2)})")
    print(f"Critical total: {sum(1 for q in prepared_600 if q['isCritical'])}")
    print("Topic distribution (all 600):")
    tc = Counter(q["topicId"] for q in prepared_600)
    nc = Counter(q["topicId"] for q in prepared_600 if not q["isCritical"])
    for tid in ["khai-niem", "quy-tac", "van-hoa", "ky-thuat", "cau-tao", "bien-bao", "sa-hinh"]:
        print(f"  {tid:10s}: total={tc[tid]:3d}, non_critical={nc[tid]:3d}")
    print(f"New batch 01 IDs: {[x['id'] for x in b1]}")
    print(f"New batch 02 IDs: {[x['id'] for x in b2]}")


if __name__ == "__main__":
    main()
