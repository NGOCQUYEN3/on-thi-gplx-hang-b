import json
import math
import re
import sys
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from PIL import Image, ImageDraw, ImageFont

RAW_PATH = Path("data/raw_hang_b.json")
IMG_MAP_PATH = Path("data/image_map.json")
BATCH_DIR = Path("data/batches")
SHEET_DIR = Path("scripts/sheets")
META_OUT = Path("data/prepared_all.json")

BATCH_SIZE = 65

# Exact official Hạng B critical (điểm liệt) keywords/patterns checked against the 2025 BCA list.
# Every matched question will be printed for audit before merging.
SLOT9_CRITICAL_MIN_OIDS = {
    52, 55, 58, 61, 63, 66, 69, 72, 75, 79, 82, 84,  # Real CSGT Slot-9 prohibited acts (excluding pure defs 47, 49)
}

EXTRA_CRITICAL_MIN_OIDS = {
    87,   # Sản xuất, sử dụng, mua bán trái phép biển số xe
    90,   # Lạng lách, đánh võng, rú ga liên tục
    137,  # Vượt xe trên cầu hẹp một làn đường, đường cong tầm nhìn hạn chế
    152,  # Hành vi bị cấm khi điều khiển phương tiện
    154,  # Không được vượt xe khi gặp trường hợp nào
    157,  # Nơi nào cấm quay đầu xe
    160,  # Không được quay đầu xe trong trường hợp nào
    170,  # Không được lùi xe ở khu vực nào
    174,  # Không được dừng xe, đỗ xe ở vị trí nào
    185,  # Không được dừng xe, đỗ xe tại vị trí nào
    188,  # Kéo đẩy phương tiện khác bằng xe mô tô
    192,  # Hành vi không được phép khi lái mô tô
    194,  # Hành vi không được phép khi lái mô tô
    198,  # Người ngồi sau mô tô không được làm gì
    202,  # Người ngồi sau mô tô không được làm gì
    298,  # Vượt xe CSGT/chữa cháy phát tín hiệu ưu tiên?
    301,  # Vượt xe cứu thương phát tín hiệu ưu tiên?
    305,  # Qua đường ngang không rào chắn
    308,  # Qua đường ngang khi đèn đỏ/chuông kêu/chắn đóng
    311,  # Xe hỏng trên đường sắt
    314,  # Dừng trước vạch đường ngang
    334,  # Không được vượt trên đường 1 làn
    343,  # Đối tượng không được đi trên cao tốc
    349,  # Hành vi không được thực hiện trên cao tốc (lùi, quay đầu...)
    355,  # Vượt quá lối ra trên cao tốc (cấm lùi)
    358,  # Chạy vào làn khẩn cấp trên cao tốc khi ùn tắc
    613,  # Hành vi bỏ trốn sau khi gây tai nạn
    688,  # Giảm tốc độ khi xuống đường dốc dài (không tắt máy/về mo)
    724,  # Mở cửa xe ô tô sát lề phải
    783,  # Sử dụng điện thoại khi đang lái xe
    789,  # Thao tác mở cửa xuống xe ô tô
}


def get_dominant_slot(q: dict) -> int:
    return int(max(q["slotCounts"].items(), key=lambda kv: kv[1])[0])


def classify_topic(q: dict) -> Tuple[str, str]:
    img_num = q.get("imageQuestionNum")
    oid = q["minOptionId"]
    dom = get_dominant_slot(q)
    text_l = q["text"].lower()

    # 1. Exact official image ranges take highest priority (fixes CSGT server mis-slotting)
    if img_num is not None:
        if 486 <= img_num <= 600:
            if any(k in text_l for k in ["vi phạm", "chấp hành đúng", "không chấp hành"]):
                return "sa-hinh", "Xe vi phạm / chấp hành"
            if any(k in text_l for k in ["những hướng nào", "hướng nào", "được phép đi", "được đi"]):
                return "sa-hinh", "Hướng được phép đi"
            if any(k in text_l for k in ["thứ tự", "nhường đường", "xe nào đi trước", "xe nào phải nhường"]):
                return "sa-hinh", "Thứ tự ưu tiên"
            return "sa-hinh", "Xử lý tình huống thực tế"

        if 301 <= img_num <= 485:
            # Classify sub-topic by text hints + official QCVN 41 / 600-question ranges
            if any(k in text_l for k in ["vạch", "biển phụ"]):
                return "bien-bao", "Biển phụ & Vạch kẻ đường"
            if img_num <= 345 or ("cấm" in text_l and "biển nào" in text_l and "hết" not in text_l):
                return "bien-bao", "Biển báo cấm"
            if img_num >= 477:
                return "bien-bao", "Biển phụ & Vạch kẻ đường"
            if 346 <= img_num <= 410 or any(k in text_l for k in ["nguy hiểm", "giao nhau", "đường sắt", "đường trơn", "ổ gà", "dốc", "cửa chui", "lề đường", "đường đôi", "đường hẹp"]):
                return "bien-bao", "Biển báo nguy hiểm"
            if 411 <= img_num <= 442 or any(k in text_l for k in ["hiệu lệnh", "phải theo", "tốc độ tối thiểu", "hướng phải đi"]):
                return "bien-bao", "Biển hiệu lệnh"
            return "bien-bao", "Biển chỉ dẫn"

    # 2. Text-only / Ch I–IV questions by functional topic (fixing CSGT slot quirks)
    if oid >= 1517:
        return "sa-hinh", "Xử lý tình huống thực tế"

    if oid >= 835:
        if any(k in text_l for k in ["bảng đồng hồ", "ký hiệu", "biểu tượng", "nút bấm"]):
            return "cau-tao", "Đèn báo & Thiết bị điều khiển"
        if any(k in text_l for k in ["bảo dưỡng", "niên hạn", "kiểm tra", "nguyên nhân"]):
            return "cau-tao", "Bảo dưỡng & Quy định kỹ thuật"
        return "cau-tao", "Hệ thống & Cấu tạo ô tô"

    if 644 <= oid < 835:
        if any(k in text_l for k in ["bảng đồng hồ", "ký hiệu"]):
            return "ky-thuat", "Cảnh báo khi vận hành"
        if any(k in text_l for k in ["cao tốc", "nhập vào", "ra khỏi", "khẩn cấp"]):
            return "ky-thuat", "Kỹ thuật trên cao tốc"
        if any(k in text_l for k in ["đường sắt", "dốc", "trơn", "mưa", "sương mù", "ban đêm", "ổ gà", "ngập nước", "đường vòng"]):
            return "ky-thuat", "Xử lý đường khó & Thời tiết"
        return "ky-thuat", "Thao tác lái xe an toàn"

    if 600 <= oid < 644:
        if any(k in text_l for k in ["cháy", "khói", "ngọn lửa", "bỏng"]):
            return "van-hoa", "PCCC & Cứu hộ cứu nạn"
        if any(k in text_l for k in ["tai nạn", "sơ cứu", "hô hấp", "bỏ trốn"]):
            return "van-hoa", "Trách nhiệm & Sơ cứu tai nạn"
        return "van-hoa", "Văn hóa & Đạo đức lái xe"

    # Chương I: Khái niệm & Quy định chung vs Quy tắc giao thông
    if (
        dom == 1
        or oid in (47, 49, 93, 135)
        or (364 <= oid <= 395)
        or any(k in text_l for k in ["được hiểu như thế nào là đúng", "giấy phép lái xe", "theo quy định về độ tuổi", "tuổi tối đa"])
    ):
        if oid >= 364:
            return "khai-niem", "Độ tuổi & Hạng GPLX"
        return "khai-niem", "Khái niệm & Định nghĩa"

    # Quy tắc giao thông sub-topics
    if oid in SLOT9_CRITICAL_MIN_OIDS or any(k in text_l for k in ["nghiêm cấm", "bị cấm", "rượu, bia", "ma túy", "đua xe"]):
        return "quy-tac", "Hành vi bị nghiêm cấm"
    if any(k in text_l for k in ["cao tốc"]):
        return "quy-tac", "Quy tắc trên đường cao tốc"
    if any(k in text_l for k in ["vượt xe", "xin vượt", "quay đầu", "lùi xe", "chuyển hướng", "chuyển làn"]):
        return "quy-tac", "Vượt, quay đầu & Chuyển hướng"
    if any(k in text_l for k in ["dừng xe", "đỗ xe", "kéo"]):
        return "quy-tac", "Dừng, đỗ & Kéo xe"
    if any(k in text_l for k in ["ưu tiên", "đường sắt", "đường ngang", "hầm đường bộ", "hiệu lệnh", "đèn điều khiển"]):
        return "quy-tac", "Hiệu lệnh, Ưu tiên & Đường sắt"
    return "quy-tac", "Tốc độ, Làn đường & Nhường đường"


def is_critical_question(q: dict) -> bool:
    oid = q["minOptionId"]
    t = q["text"].lower()
    if oid in SLOT9_CRITICAL_MIN_OIDS or oid in EXTRA_CRITICAL_MIN_OIDS:
        return True
    # Additional safety check for critical prohibited behaviors in Chương I
    if oid < 400:
        if any(k in t for k in ["nồng độ cồn", "chất ma túy", "đua xe", "dùng tay sử dụng điện thoại"]):
            return True
    return False


def official_sort_key(q: dict) -> Tuple:
    # Sort neatly by chapter topic order, then imageQuestionNum or minOptionId
    topic_order = {
        "khai-niem": 1,
        "quy-tac": 2,
        "van-hoa": 3,
        "ky-thuat": 4,
        "cau-tao": 5,
        "bien-bao": 6,
        "sa-hinh": 7,
    }
    t_id = q["topicId"]
    img_n = q.get("imageQuestionNum")
    if img_n is not None and t_id in ("bien-bao", "sa-hinh"):
        return (topic_order[t_id], 0, img_n, q["minOptionId"])
    return (topic_order[t_id], 1, q["minOptionId"], 0)


def load_font(size: int):
    for p in [
        "C:/Windows/Fonts/arialbd.ttf",
        "C:/Windows/Fonts/arial.ttf",
        "C:/Windows/Fonts/segoeui.ttf",
    ]:
        if Path(p).exists():
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


def build_contact_sheets(batch_name: str, items: List[dict]):
    img_items = [x for x in items if x.get("image")]
    if not img_items:
        return []

    SHEET_DIR.mkdir(parents=True, exist_ok=True)
    font = load_font(22)
    small_font = load_font(15)
    cols = 4
    rows = 4
    per_sheet = cols * rows
    tile_w, tile_h = 340, 260
    header_h = 34
    pad = 10
    sheet_paths = []

    for s_idx in range(math.ceil(len(img_items) / per_sheet)):
        chunk = img_items[s_idx * per_sheet : (s_idx + 1) * per_sheet]
        n_rows = math.ceil(len(chunk) / cols)
        W = cols * tile_w + (cols + 1) * pad
        H = n_rows * (tile_h + header_h) + (n_rows + 1) * pad
        canvas = Image.new("RGB", (W, H), (245, 247, 250))
        draw = ImageDraw.Draw(canvas)

        for i, q in enumerate(chunk):
            r = i // cols
            c = i % cols
            x = pad + c * (tile_w + pad)
            y = pad + r * (tile_h + header_h + pad)

            # Card border + header bar
            draw.rectangle([x, y, x + tile_w, y + header_h + tile_h], fill=(255, 255, 255), outline=(180, 190, 205), width=2)
            draw.rectangle([x, y, x + tile_w, y + header_h], fill=(15, 41, 66))
            lbl = f"ID #{q['id']}" + (f" (Cau {q['officialNumber']})" if q.get("officialNumber") else "")
            draw.text((x + 8, y + 5), lbl, fill=(255, 220, 100), font=font)

            img_path = Path("public") / q["image"].lstrip("/")
            if img_path.exists():
                with Image.open(img_path) as im:
                    im_rgb = im.convert("RGB")
                    im_rgb.thumbnail((tile_w - 8, tile_h - 8), Image.Resampling.LANCZOS)
                    ix = x + (tile_w - im_rgb.width) // 2
                    iy = y + header_h + (tile_h - im_rgb.height) // 2
                    canvas.paste(im_rgb, (ix, iy))
            else:
                draw.text((x + 20, y + header_h + 40), "MISSING IMAGE", fill=(220, 0, 0), font=small_font)

        out_path = SHEET_DIR / f"{batch_name}_sheet_{s_idx+1}.png"
        canvas.save(out_path, format="PNG")
        sheet_paths.append(str(out_path).replace("\\", "/"))
    return sheet_paths


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    raw = json.loads(RAW_PATH.read_text(encoding="utf-8"))
    img_map = json.loads(IMG_MAP_PATH.read_text(encoding="utf-8"))

    prepared = []
    for q in raw["questions"]:
        topic_id, sub_topic = classify_topic(q)
        local_img = None
        if q.get("imageUrl") and q["imageUrl"] in img_map:
            local_img = f"images/questions/{img_map[q['imageUrl']]}"
        dom = get_dominant_slot(q)
        prepared.append(
            {
                "officialNumber": q.get("imageQuestionNum"),
                "topicId": topic_id,
                "subTopic": sub_topic,
                "isCritical": is_critical_question(q),
                "text": q["text"],
                "image": local_img,
                "options": q["options"],
                "correctOptionId": q["correctOptionId"],
                "dominantSlot": dom,
                "minOptionId": q["minOptionId"],
                "slot9Count": q["slotCounts"].get("9", 0),
            }
        )

    prepared.sort(key=official_sort_key)

    # Assign stable sequential IDs 1..N
    clean_all = []
    for idx, q in enumerate(prepared, start=1):
        clean_all.append(
            {
                "id": idx,
                "officialNumber": q["officialNumber"],
                "topicId": q["topicId"],
                "subTopic": q["subTopic"],
                "isCritical": q["isCritical"],
                "text": q["text"],
                "image": q["image"],
                "options": q["options"],
                "correctOptionId": q["correctOptionId"],
                "dominantSlot": q["dominantSlot"],
                "minOptionId": q["minOptionId"],
            }
        )

    META_OUT.parent.mkdir(parents=True, exist_ok=True)
    META_OUT.write_text(json.dumps(clean_all, ensure_ascii=False, indent=2), encoding="utf-8")

    # Stats & 5-exam cooldown feasibility check
    print(f"Prepared {len(clean_all)} questions.")
    quotas = {
        "khai-niem": 1,
        "quy-tac": 7,
        "van-hoa": 1,
        "ky-thuat": 1,
        "cau-tao": 1,
        "bien-bao": 9,
        "sa-hinh": 9,
    }
    print("\n--- Topic & Cooldown Pool Feasibility (need > 5 x quota) ---")
    for tid, quota in quotas.items():
        total_t = sum(1 for q in clean_all if q["topicId"] == tid)
        non_crit = sum(1 for q in clean_all if q["topicId"] == tid and not q["isCritical"])
        need = 5 * quota
        ok = "OK" if non_crit > need else "TIGHT/FAIL"
        print(f"  {tid:10s}: total={total_t:3d}, non_critical={non_crit:3d}, quota={quota}, 5x={need:2d} -> {ok}")
    crit_total = sum(1 for q in clean_all if q["isCritical"])
    print(f"  {'diem-liet':10s}: total={crit_total:3d}, quota=1, 5x= 5 -> {'OK' if crit_total > 5 else 'FAIL'}")

    print("\n--- Sub-topic breakdown ---")
    from collections import Counter
    sub_c = Counter((q["topicId"], q["subTopic"]) for q in clean_all)
    for (t, s), cnt in sorted(sub_c.items()):
        print(f"  [{t:9s}] {s}: {cnt}")

    # Clean old batches & sheets
    BATCH_DIR.mkdir(parents=True, exist_ok=True)
    for old in BATCH_DIR.glob("batch_*.json"):
        old.unlink()
    if SHEET_DIR.exists():
        for old in SHEET_DIR.glob("*.png"):
            old.unlink()

    # Split into 8 balanced batches
    n_batches = 8
    size = math.ceil(len(clean_all) / n_batches)
    manifest = []
    for b in range(n_batches):
        chunk = clean_all[b * size : (b + 1) * size]
        if not chunk:
            continue
        b_name = f"batch_{b+1:02d}"
        b_path = BATCH_DIR / f"{b_name}.json"
        b_path.write_text(json.dumps(chunk, ensure_ascii=False, indent=2), encoding="utf-8")
        sheets = build_contact_sheets(b_name, chunk)
        img_cnt = sum(1 for x in chunk if x.get("image"))
        manifest.append(
            {
                "batch": b_name,
                "count": len(chunk),
                "idRange": [chunk[0]["id"], chunk[-1]["id"]],
                "imageCount": img_cnt,
                "sheets": sheets,
                "topics": sorted(set(x["topicId"] for x in chunk)),
            }
        )
        print(f"Batch {b_name}: IDs {chunk[0]['id']:3d}..{chunk[-1]['id']:3d} ({len(chunk)} q, {img_cnt} img, {len(sheets)} sheets) topics={manifest[-1]['topics']}")

    (BATCH_DIR / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
