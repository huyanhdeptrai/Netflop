import { useEffect } from 'react';

const DEFAULT_TITLE = 'Netflop - Xem phim miễn phí';

/** Tên tab trình duyệt theo từng trang */
export function useTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} | Netflop` : DEFAULT_TITLE;
  }, [title]);
}
