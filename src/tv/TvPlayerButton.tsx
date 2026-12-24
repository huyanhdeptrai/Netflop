import { useEffect, useRef } from 'react';
import { Maximize } from 'lucide-react';

/**
 * Chỉ dùng trên TV: remote không bấm được vào trong khung phim, nên nút này phóng khung phim
 * ra toàn màn hình rồi chuyển phím remote vào trình phát. Bấm Back để thoát ra.
 */
export default function TvPlayerButton() {
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const doc = document as any;
    ref.current?.focus({ preventScroll: true });
    const onChange = () => {
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        document.querySelector('.nf-fill')?.classList.remove('nf-fill');
      }
      if (!doc.fullscreenElement && !doc.webkitFullscreenElement) ref.current?.focus();
    };
    doc.addEventListener('fullscreenchange', onChange);
    doc.addEventListener('webkitfullscreenchange', onChange);
    return () => {
      document.querySelector('.nf-fill')?.classList.remove('nf-fill');
      doc.removeEventListener('fullscreenchange', onChange);
      doc.removeEventListener('webkitfullscreenchange', onChange);
    };
  }, []);

  const open = () => {
    const box = document.querySelector('.nf-player') as any;
    if (!box) return;
    // TV không cho toàn màn hình thật thì phủ khung phim kín trang (Back để quay lại)
    const fill = () => box.classList.add('nf-fill');
    const doc = document as any;
    const request = box.requestFullscreen || box.webkitRequestFullscreen;
    const p = request?.call(box);
    if (p && p.catch) p.catch(() => {});
    // Có TV không báo lỗi mà chỉ lờ đi, nên kiểm tra lại sau một lúc
    setTimeout(() => {
      if (box.isConnected !== false && !doc.fullscreenElement && !doc.webkitFullscreenElement) fill();
    }, 800);
    (box.querySelector('[data-tv-keys]') || box.querySelector('iframe'))?.focus();
  };

  return (
    <button
      ref={ref}
      data-tv-first=""
      onClick={open}
      className="btn-primary flex items-center justify-center gap-2 w-full mb-4"
    >
      <Maximize size={20} />
      Xem toàn màn hình
    </button>
  );
}
