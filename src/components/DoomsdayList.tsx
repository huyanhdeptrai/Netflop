import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import MovieCard from './MovieCard';
import { Movie, cn } from '../services/api';

const KK = 'https://phimimg.com/upload/vod';

/** Phim ôn bài trước Avengers: Doomsday, theo thứ tự nên xem (Loki có 2 phần cùng số 7) */
const WATCH_LIST: [order: number, slug: string, name: string, originName: string, year: number, poster: string, priority?: boolean][] = [
  [1, 'xmen-1-di-nhan', 'X-Men 1: Dị Nhân', 'X-Men', 2000, `${KK}/20250817-1/7596856ff41dce0eebb83d0dae8415fc.jpg`],
  [2, 'xmen-2-lien-minh-di-nhan', 'X-Men 2: Liên Minh Dị Nhân', 'X2', 2003, `${KK}/20250817-1/84d775dcda2b44f1b9660c71fcdb21df.jpg`],
  [3, 'captain-america-ke-bao-thu-dau-tien', 'Captain America: Kẻ Báo Thù Đầu Tiên', 'Captain America: The First Avenger', 2011, `${KK}/20231023-1/c57522ab9758306b8318fc880db5d43d.jpg`],
  [4, 'biet-doi-sieu-anh-hung', 'Biệt Đội Siêu Anh Hùng', 'The Avengers', 2012, `${KK}/20250517-1/2f379fa692f6cdbd440d34bf367cccfb.jpg`],
  [5, 'biet-doi-sieu-anh-hung-3-cuoc-chien-vo-cuc', 'Avengers: Cuộc Chiến Vô Cực', 'Avengers: Infinity War', 2018, `${KK}/20250517-1/ea70303d55b86c6badee2a80b839a739.jpg`],
  // Endgame dùng bản Encore (chiếu lại 2026), chỉ Hiền Hồ có
  [6, 'avengers-hoi-ket-ban-dac-biet', 'Avengers: Hồi Kết (Bản Đặc Biệt)', 'Avengers: Endgame Encore', 2026, 'https://img.nguonc.com/images/img-a9bc0768b2f091ff9ecb900308e34877a256a7d29a23df0719a2035d62db4cf7.png', true],
  [7, 'loki-phan-1', 'Loki (Phần 1)', 'Loki (Season 1)', 2021, 'https://phimimg.com/uploads/movies/20260713/loki-phan-1-poster.webp', true],
  [7, 'loki-phan-2', 'Loki (Phần 2)', 'Loki (Season 2)', 2023, 'https://phimimg.com/uploads/movies/20260713/loki-phan-2-poster.webp', true],
  [8, 'shangchi-va-huyen-thoai-thap-luan', 'Shang-Chi và Huyền Thoại Thập Luân', 'Shang-Chi and the Legend of the Ten Rings', 2021, `${KK}/20231018-1/85c4ec4028a7260b8f0e2ba8114d3c51.jpg`],
  [9, 'nguoi-nhen-khong-con-nha', 'Người Nhện: Không Còn Nhà', 'Spider-Man: No Way Home', 2021, `${KK}/20250828-1/08fd0a68865ce452e959ae2bf58b7a8c.jpg`],
  [10, 'chien-binh-bao-den-wakanda-bat-diet', 'Chiến Binh Báo Đen: Wakanda Bất Diệt', 'Black Panther: Wakanda Forever', 2022, `${KK}/20251211-1/81ec06db5fb6b1c0203870203c146696.jpg`],
  [11, 'captain-america-the-gioi-moi', 'Captain America: Thế Giới Mới', 'Captain America: Brave New World', 2025, `${KK}/20250218-1/3ff8eee9f7443ddc826546772c9b6e4e.jpg`],
  [12, 'deadpool-va-wolverine', 'Deadpool Và Wolverine', 'Deadpool & Wolverine', 2024, `${KK}/20250821-1/45b6b9aad03ae0aa2aceb5d73419831a.jpg`],
  [13, 'phu-thuy-toi-thuong-da-vu-tru-hon-loan', 'Phù Thủy Tối Thượng: Đa Vũ Trụ Hỗn Loạn', 'Doctor Strange in the Multiverse of Madness', 2022, `${KK}/20250917-1/7789e2225cc29a40aa5e520147aa2f05.jpg`, true],
  [14, 'biet-doi-sam-set', 'Biệt Đội Sấm Sét*', 'Thunderbolts*', 2025, `${KK}/20250511-1/10a7c938fbcb8c8bcfd2b136e4ed73f6.jpg`, true],
  [15, 'bo-tu-sieu-dang-buoc-di-dau-tien', 'Bộ Tứ Siêu Đẳng: Bước Đi Đầu Tiên', 'The Fantastic Four: First Steps', 2025, `${KK}/20250731-1/7aed471679716567816ac015ad586391.jpg`, true],
];

const ITEMS = WATCH_LIST.map(([order, slug, name, origin_name, year, poster_url, priority]) => ({
  order,
  priority,
  movie: { _id: slug, slug, name, origin_name, year, poster_url, thumb_url: poster_url, modified: { time: '' } } as Movie,
}));

const arrowClass =
  'absolute top-[113px] sm:top-[143px] -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/80 border border-white/10 hidden sm:flex items-center justify-center opacity-0 group-hover/section:opacity-100 focus:opacity-100 transition-opacity hover:bg-emerald-600 text-white';

export default function DoomsdayList() {
  const rowRef = useRef<HTMLDivElement>(null);
  const scroll = (dir: 1 | -1) => {
    const el = rowRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' });
  };

  return (
    <section className="relative group/section rounded-2xl bg-[#10221a] p-4 sm:p-6">
      {/* Đủ chỗ thì 1 hàng; thiếu chỗ thì cả cụm "Avengers: Doomsday" cùng xuống dòng */}
      <h2 className="flex flex-wrap items-baseline gap-x-2.5 font-black leading-tight mb-4 text-xl sm:text-4xl">
        <span className="whitespace-nowrap text-white">Ôn bài trước</span>
        <span className="doomsday-glow whitespace-nowrap text-[length:min(7.4vw,30px)] sm:text-4xl text-emerald-400">
          Avengers: Doomsday
        </span>
      </h2>

      <div className="relative">
        <button onClick={() => scroll(-1)} aria-label="Cuộn sang trái" className={`${arrowClass} -left-3`}>
          <ChevronLeft size={24} />
        </button>
        <button onClick={() => scroll(1)} aria-label="Cuộn sang phải" className={`${arrowClass} -right-3`}>
          <ChevronRight size={24} />
        </button>

        <div ref={rowRef} className="flex gap-2 sm:gap-4 overflow-x-auto py-5 -my-3 px-1 scrollbar-hide scroll-smooth">
          {ITEMS.map(({ order, movie, priority }) => (
            <div key={movie.slug} className={cn('group/item relative shrink-0', order < 10 ? 'pl-9 sm:pl-[52px]' : 'pl-[60px] sm:pl-[88px]')}>
              {/* Mép phải của số luôn chui dưới poster một đoạn bằng nhau, đáy số ngang đáy poster.
                  Rê chuột / chọn bằng remote: số được tô đặc và nhích ra.
                  Lớp ::after tô đè lên viền: font của iPhone có nét chồng nhau, chỉ viền thì lộ vệt bên trong số. */}
              <span
                aria-hidden="true"
                data-n={order}
                className="absolute right-[128px] sm:right-[164px] top-[210px] sm:top-[270px] -translate-y-full text-[84px] sm:text-[120px] font-black leading-[0.74] tracking-tighter text-emerald-950 [-webkit-text-stroke:4px_#34d399] after:content-[attr(data-n)] after:absolute after:left-0 after:top-0 after:[-webkit-text-stroke:0px] transition-[color,translate] duration-300 group-hover/item:text-emerald-400 group-hover/item:-translate-x-1.5 group-focus-within/item:text-emerald-400 group-focus-within/item:-translate-x-1.5 pointer-events-none select-none"
              >
                {order}
              </span>
              <div className="relative w-[140px] sm:w-[180px]">
                {/* Bóng poster đổ sang trái, đè lên số cho có chiều sâu */}
                <div className="absolute inset-x-0 top-0 h-[210px] sm:h-[270px] rounded-xl shadow-[-12px_0_18px_rgba(0,0,0,0.75)]" />
                <MovieCard movie={movie} />
                <span className="sr-only">Thứ tự xem: {order}</span>
                {priority && (
                  <span className="pointer-events-none absolute top-2 right-2 z-10 inline-flex items-center gap-1.5 rounded-full border border-emerald-300/30 bg-[#0b1c16]/95 px-2 py-0.5 text-xs leading-4 font-semibold whitespace-nowrap text-emerald-50">
                    <Star aria-hidden="true" size={12} className="shrink-0 fill-emerald-300 text-emerald-300" />
                    Ưu tiên
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
