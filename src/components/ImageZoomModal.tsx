import { useEffect } from 'react';
import { X } from 'lucide-react';

interface ImageZoomModalProps {
  src: string | null;
  alt?: string;
  onClose: () => void;
}

export function ImageZoomModal({ src, alt, onClose }: ImageZoomModalProps) {
  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [src, onClose]);

  if (!src) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Phóng to hình ảnh câu hỏi"
    >
      <div
        className="relative max-h-[92vh] max-w-5xl rounded-2xl bg-white p-3 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute -top-3 -right-3 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-slate-900 text-white shadow-lg transition hover:bg-red-600"
          aria-label="Đóng ảnh phóng to"
        >
          <X className="h-5 w-5" />
        </button>
        <img
          src={src}
          alt={alt ?? 'Hình minh họa câu hỏi'}
          className="max-h-[84vh] w-auto rounded-xl object-contain"
        />
        {alt && (
          <p className="mt-2 px-1 text-center text-xs font-medium text-slate-500">
            Nhấn Esc hoặc vùng ngoài để đóng
          </p>
        )}
      </div>
    </div>
  );
}
