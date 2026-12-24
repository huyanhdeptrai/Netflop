import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import MovieCard from './MovieCard';
import { Movie } from '../services/api';

const KK = 'https://phimimg.com/upload/vod';

/** Phim Giáng Sinh xem đêm Noel. Snow Bride (2013) không có ở nguồn nào nên không đưa vào */
const FILMS: [slug: string, name: string, originName: string, year: number, poster: string][] = [
  ['o-nha-mot-minh', 'Ở Nhà Một Mình', 'Home Alone', 1990, `${KK}/20250722-1/0512d7259ae9cf8cbdac6faa3f761430.jpg`],
  ['chang-tien-dang-yeu', 'Chàng Tiên Đáng Yêu', 'Elf', 2003, `${KK}/20231231-1/c807877d9b0afd39777fb42846f8b5fd.jpg`],
  ['ke-cap-giang-sinh', 'Kẻ Cắp Giáng Sinh', 'The Grinch', 2018, `${KK}/20231021-1/7ad605d6d76711b4a1f72b1c82b54a0c.jpg`],
  ['tinh-yeu-dich-thuc-2003', 'Tình Yêu Đích Thực', 'Love Actually', 2003, `${KK}/20231030-1/22f594247327bdd649f02eae36ea28a1.jpg`],
  ['chuyen-tau-bac-cuc', 'Chuyến Tàu Bắc Cực', 'The Polar Express', 2004, `${KK}/20231023-1/40c24a325af55fed6e3223b43993e5ea.jpg`],
  ['giang-sinh-nam-ay', 'Giáng Sinh Năm Ấy', 'Last Christmas', 2019, `${KK}/20251226-1/3c9464915be45b8dd499a8dbc60bf90d.jpg`],
  ['giang-sinh-yeu-thuong', 'Giáng Sinh Yêu Thương', 'A Christmas Carol', 2009, `${KK}/20230915-1/1da71d5245a95be6865a9a94ce206cdf.jpg`],
  ['cuoc-chien-giang-sinh', 'Cuộc Chiến Giáng Sinh', 'Jingle All the Way', 1996, `${KK}/20231108-1/f61694a19e02f0698eee8bfa12a1c941.jpg`],
  ['noelle', 'Noelle', 'Noelle', 2019, `${KK}/20231211-1/7474b44d7525a29705910c3fd99283d4.jpg`],
  ['hiep-si-giang-sinh', 'Hiệp Sĩ Giáng Sinh', 'The Knight Before Christmas', 2019, `${KK}/20240207-1/f37e0a25df16c4b9c914f046406e52b3.jpg`],
  ['duyen-so', 'Duyên Số', 'Serendipity', 2001, `${KK}/20240126-1/920b4725e9f709735004e217a1dc55d9.jpg`],
  ['noi-tinh-yeu-bat-dau', 'Nơi Tình Yêu Bắt Đầu', 'The Holiday', 2006, `${KK}/20251227-1/5dea492d392ecbf76d67078e4718ba87.jpg`],
  ['bon-le-giang-sinh', 'Bốn Lễ Giáng Sinh', 'Four Christmases', 2008, `${KK}/20231103-1/bb337415da3fff797d3aa1b539f4182a.jpg`],
  ['bien-nien-su-giang-sinh', 'Biên Niên Sử Giáng Sinh', 'The Christmas Chronicles', 2018, `${KK}/20240102-1/a4b45dc3ccc6db5ad136f0b2d2d76e89.jpg`],
];

const MOVIES = FILMS.map(
  ([slug, name, origin_name, year, poster_url]) =>
    ({ _id: slug, slug, name, origin_name, year, poster_url, thumb_url: poster_url, modified: { time: '' } }) as Movie
);

const arrowClass =
  'absolute top-[113px] sm:top-[143px] -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/80 border border-white/10 hidden sm:flex items-center justify-center opacity-0 group-hover/section:opacity-100 focus:opacity-100 transition-opacity hover:bg-primary text-white';

export default function ChristmasList() {
  const rowRef = useRef<HTMLDivElement>(null);
  const scroll = (dir: 1 | -1) => {
    const el = rowRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' });
  };

  return (
    <section className="relative group/section rounded-2xl bg-[#111a2e] p-4 sm:p-6">
      {/* Thiếu chỗ thì cả cụm "Noel cô đơn" cùng xuống dòng */}
      <h2 className="flex flex-wrap items-baseline gap-x-1.5 sm:gap-x-2.5 font-black leading-tight mb-4 text-[22px] sm:text-4xl">
        <span className="whitespace-nowrap text-white">Phim cho đêm</span>
        <span className="noel-glow whitespace-nowrap text-amber-300">Noel cô đơn</span>
      </h2>

      <div className="relative">
        <button onClick={() => scroll(-1)} aria-label="Cuộn sang trái" className={`${arrowClass} -left-3`}>
          <ChevronLeft size={24} />
        </button>
        <button onClick={() => scroll(1)} aria-label="Cuộn sang phải" className={`${arrowClass} -right-3`}>
          <ChevronRight size={24} />
        </button>

        <div ref={rowRef} className="flex gap-3 sm:gap-5 overflow-x-auto py-5 -my-3 px-1 scrollbar-hide scroll-smooth">
          {MOVIES.map((movie) => (
            <div key={movie.slug} className="shrink-0 w-[140px] sm:w-[180px]">
              <MovieCard movie={movie} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
