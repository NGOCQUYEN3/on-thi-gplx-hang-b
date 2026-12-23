import type { TopicMeta } from '../types/gplx';

export const OFFICIAL_HANG_B_SPEC = {
  license: 'Hạng B',
  sourceName: 'Cục Cảnh sát giao thông – Bộ Công An',
  sourceUrl: 'https://canhsatgiaothong.bocongan.gov.vn/trac-nghiem-gplx/de-thi-hang-b',
  totalQuestions: 30,
  durationMinutes: 20,
  passingScore: 27,
  cooldownExams: 20,
  quotas: {
    'khai-niem': 1,
    'quy-tac': 7,
    'diem-liet': 1,
    'van-hoa': 1,
    'ky-thuat': 1,
    'cau-tao': 1,
    'bien-bao': 9,
    'sa-hinh': 9,
  },
} as const;

export const STUDY_TOPICS: TopicMeta[] = [
  {
    id: 'diem-liet',
    title: 'Câu hỏi Điểm Liệt',
    shortTitle: 'Điểm liệt',
    description:
      'Tập hợp các tình huống mất an toàn giao thông nghiêm trọng. Làm sai dù chỉ 1 câu sẽ bị tính TRƯỢT ngay lập tức.',
    quotaInExam: 1,
    accentColor: 'crimson',
    badge: 'Bắt buộc không sai',
    chapterLabel: 'Trọng tâm sống còn',
  },
  {
    id: 'khai-niem',
    title: 'Khái niệm & Quy định chung',
    shortTitle: 'Khái niệm',
    description:
      'Các định nghĩa nền tảng trong Luật Trật tự, an toàn giao thông đường bộ: khổ giới hạn, dải phân cách, đường cao tốc, GPLX, độ tuổi...',
    quotaInExam: 1,
    accentColor: 'blue',
    badge: '1 câu / đề',
    chapterLabel: 'Chương I (Phần 1)',
  },
  {
    id: 'quy-tac',
    title: 'Quy tắc giao thông đường bộ',
    shortTitle: 'Quy tắc GT',
    description:
      'Tốc độ tối đa, khoảng cách an toàn, vượt xe, chuyển hướng, nhường đường, dừng đỗ xe, hiệu lệnh CSGT và các hành vi bị nghiêm cấm.',
    quotaInExam: 7,
    accentColor: 'indigo',
    badge: '7 câu / đề',
    chapterLabel: 'Chương I (Phần 2)',
  },
  {
    id: 'van-hoa',
    title: 'Văn hóa, Đạo đức & PCCC',
    shortTitle: 'Văn hóa & PCCC',
    description:
      'Văn hóa ứng xử khi tham gia giao thông, trách nhiệm khi gặp tai nạn, kỹ năng phòng cháy chữa cháy và cứu hộ cứu nạn.',
    quotaInExam: 1,
    accentColor: 'emerald',
    badge: '1 câu / đề',
    chapterLabel: 'Chương II',
  },
  {
    id: 'ky-thuat',
    title: 'Kỹ thuật lái xe ô tô',
    shortTitle: 'Kỹ thuật lái xe',
    description:
      'Thao tác khởi hành, đánh lái, lên/xuống dốc, lái xe ban đêm, trời mưa, sương mù, đường trơn trượt và xử lý sự cố khẩn cấp.',
    quotaInExam: 1,
    accentColor: 'amber',
    badge: '1 câu / đề',
    chapterLabel: 'Chương III',
  },
  {
    id: 'cau-tao',
    title: 'Cấu tạo & Sửa chữa ô tô',
    shortTitle: 'Cấu tạo & Sửa chữa',
    description:
      'Công dụng động cơ, hệ thống bôi trơn, làm mát, phanh, lái, truyền lực, đèn báo trên bảng táp-lô và kiểm tra bảo dưỡng cơ bản.',
    quotaInExam: 1,
    accentColor: 'violet',
    badge: '1 câu / đề',
    chapterLabel: 'Chương IV',
  },
  {
    id: 'bien-bao',
    title: 'Hệ thống Biển báo & Vạch kẻ đường',
    shortTitle: 'Biển báo',
    description:
      'Biển báo cấm, biển báo nguy hiểm, biển hiệu lệnh, biển chỉ dẫn, biển phụ và các loại vạch kẻ đường theo QCVN 41:2024.',
    quotaInExam: 9,
    accentColor: 'cyan',
    badge: '9 câu / đề',
    chapterLabel: 'Chương V',
  },
  {
    id: 'sa-hinh',
    title: 'Giải thế Sa hình & Xử lý tình huống',
    shortTitle: 'Sa hình',
    description:
      'Phân tích thứ tự ưu tiên qua ngã tư, xác định xe vi phạm/chấp hành, hướng được phép đi và cách xử lý tình huống giao thông thực tế.',
    quotaInExam: 9,
    accentColor: 'rose',
    badge: '9 câu / đề',
    chapterLabel: 'Chương VI',
  },
];

export const TOPIC_MAP: Record<string, TopicMeta> = Object.fromEntries(
  STUDY_TOPICS.map((t) => [t.id, t]),
);
