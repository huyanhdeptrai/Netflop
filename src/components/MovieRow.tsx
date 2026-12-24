import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import MovieCard from './MovieCard';
import SectionHeading from './SectionHeading';
import { Movie, cn } from '../services/api';
import { useRowScroll } from '../hooks/useRowScroll';
import { IS_TV } from '../tv/detect';

const arrowClass =
  'w-9 h-9 rounded-full border border-white/15 flex items-center justify-center text-white transition-colors hover:bg-primary hover:border-primary disabled:opacity-30 disabled:pointer-events-none';

/** Khung hàng phim cuộn ngang, dùng chung cho mọi loại thẻ */
export function ScrollRow({ title, to, count, children }: { title: string; to?: string; count: number; children: React.ReactNode }) {
  const { rowRef, edge, updateEdge, scroll } = useRowScroll(count);
  const scrollable = !(edge.start && edge.end);

  return (
    <section>
      <SectionHeading title={title} to={to}>
        {/* TV dùng remote đi thẳng qua từng poster nên không cần nút */}
        {!IS_TV && scrollable && (
          <div className="hidden sm:flex items-center gap-2">
            <button onClick={() => scroll(-1)} disabled={edge.start} aria-label={`Cuộn ${title} sang trái`} className={arrowClass}>
              <ChevronLeft size={20} />
            </button>
            <button onClick={() => scroll(1)} disabled={edge.end} aria-label={`Cuộn ${title} sang phải`} className={arrowClass}>
              <ChevronRight size={20} />
            </button>
          </div>
        )}
      </SectionHeading>
      {/* Điện thoại: hàng phim chạy ra sát mép màn hình */}
      <div
        ref={rowRef}
        onScroll={updateEdge}
        className="flex gap-3 sm:gap-5 overflow-x-auto snap-x scroll-px-4 sm:scroll-px-0 -mx-4 px-4 sm:mx-0 sm:px-0 py-1 scrollbar-hide"
      >
        {children}
      </div>
    </section>
  );
}

interface MovieRowProps {
  title: string;
  to: string;
  /** Tự tải phim riêng, hàng nào xong trước hiện trước */
  load: () => Promise<{ items: Movie[] }>;
  /** Thẻ ngang 16:9 thay cho poster dọc */
  wide?: boolean;
  /** Phim đã hiện ở mục khác thì bỏ qua cho đỡ trùng */
  exclude?: Set<string>;
}

const LIMIT = 14;

export default function MovieRow({ title, to, load, wide, exclude }: MovieRowProps) {
  const [items, setItems] = useState<Movie[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    load()
      .then((res) => !cancelled && setItems(res.items || []))
      .catch(() => !cancelled && setItems([]));
    return () => {
      cancelled = true;
    };
  }, []);

  const movies = (items || []).filter((m) => !exclude?.has(m.slug)).slice(0, LIMIT);
  if (items && movies.length === 0) return null;

  const cardClass = cn('shrink-0 snap-start', wide ? 'w-[236px] sm:w-[284px]' : 'w-[136px] sm:w-[176px]');

  return (
    <ScrollRow title={title} to={to} count={movies.length}>
      {items
        ? movies.map((movie) => (
            <div key={movie._id} className={cardClass}>
              <MovieCard movie={movie} wide={wide} />
            </div>
          ))
        : Array.from({ length: 8 }, (_, i) => (
            <div key={i} className={cardClass}>
              <div className={cn('skeleton rounded-xl', wide ? 'aspect-video' : 'aspect-[2/3]')} />
              <div className="skeleton rounded h-4 w-3/4 mt-3" />
              <div className="skeleton rounded h-3 w-1/2 mt-2" />
            </div>
          ))}
    </ScrollRow>
  );
}
