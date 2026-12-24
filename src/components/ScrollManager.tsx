import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

const STORE = 'netflop_scroll';

const load = (): Record<string, number> => {
  try {
    // Gõ / mở link mới thì bắt đầu từ đầu trang, chỉ tải lại hoặc Quay lại mới cần vị trí cũ
    const nav = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (nav?.type === 'navigate') return {};
    return JSON.parse(sessionStorage.getItem(STORE) || '{}');
  } catch {
    return {};
  }
};

/** Mở trang mới thì lên đầu trang, bấm Quay lại thì về đúng chỗ đang xem dở */
export default function ScrollManager() {
  const location = useLocation();
  // Trang mở đầu tiên luôn có key "default" nên phải kèm cả địa chỉ
  const key = `${location.key}|${location.pathname}${location.search}`;
  const type = useNavigationType();
  const positions = useRef<Record<string, number>>(load());
  const keyRef = useRef(key);
  const restoring = useRef(false);

  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    const onScroll = () => {
      if (!restoring.current) positions.current[keyRef.current] = window.pageYOffset;
    };
    const save = () => {
      try {
        sessionStorage.setItem(STORE, JSON.stringify(positions.current));
      } catch {
        // Trình duyệt chặn lưu trữ: chỉ mất phần nhớ vị trí sau khi tải lại trang
      }
    };
    window.addEventListener('scroll', onScroll);
    // Vừa cuộn xong bấm ngay: chốt vị trí trước khi trang đổi, không chờ sự kiện scroll
    document.addEventListener('click', onScroll, true);
    window.addEventListener('pagehide', save);
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('click', onScroll, true);
      window.removeEventListener('pagehide', save);
    };
  }, []);

  useLayoutEffect(() => {
    keyRef.current = key;
    const target = type === 'POP' ? positions.current[key] || 0 : 0;
    if (!target) {
      window.scrollTo(0, 0);
      return;
    }

    // Phim còn đang tải thì trang chưa đủ dài, chờ tới khi cuộn được tới chỗ cũ (tối đa 3 giây)
    restoring.current = true;
    const startedAt = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    const stop = () => {
      clearTimeout(timer);
      restoring.current = false;
    };
    const attempt = () => {
      window.scrollTo(0, target);
      if (Math.abs(window.pageYOffset - target) < 2 || Date.now() - startedAt > 3000) stop();
      else timer = setTimeout(attempt, 60);
    };
    attempt();
    // Người xem tự cuộn thì thôi không giành nữa
    window.addEventListener('wheel', stop);
    window.addEventListener('touchstart', stop);
    return () => {
      stop();
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchstart', stop);
    };
  }, [key, type]);

  return null;
}
