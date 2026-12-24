import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export const youtubeId = (url?: string): string =>
  url?.match(/(?:youtu\.be\/|[?&]v=|\/embed\/)([\w-]{11})/)?.[1] || '';

/** Xem trailer ngay trong trang. Bấm ra ngoài, nút X hoặc Esc để đóng */
const TrailerModal: React.FC<{ id: string; title: string; onClose: () => void }> = ({ id, title, onClose }) => {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
      opener?.focus();
    };
  }, []);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Trailer ${title}`}
      onClick={onClose}
      className="fixed inset-0 z-[90] bg-black/90 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-4 mb-3">
          <p className="font-bold truncate">Trailer: {title}</p>
          <button ref={closeRef} onClick={onClose} aria-label="Đóng trailer" className="p-2 rounded-full bg-white/10 hover:bg-primary transition-colors shrink-0">
            <X size={20} />
          </button>
        </div>
        <div className="aspect-video relative rounded-xl overflow-hidden bg-black">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
            title={`Trailer ${title}`}
            className="w-full h-full"
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
          />
        </div>
      </div>
    </div>,
    document.body
  );
};

export default TrailerModal;
