import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import MovieCard from './MovieCard';
import { Movie, cn } from '../services/api';
import { IS_TV } from '../tv/detect';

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

/** Cây thông phủ tuyết, gốc cây nằm ở (x, y) */
const Pine: React.FC<{ x: number; y: number; s?: number; fill?: string }> = ({ x, y, s = 1, fill = '#0f1c3a' }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-2.5" y="-8" width="5" height="10" fill="#0a1226" />
    <path d="M0-74 C6-58 13-50 19-45 Q12-46 11-45 C15-34 20-29 26-24 Q17-26 15-25 C19-16 25-11 32-7 Q0 1-32-7 C-25-11-19-16-15-25 Q-17-26-26-24 C-20-29-15-34-11-45 Q-12-46-19-45 C-13-50-6-58 0-74Z" fill={fill} />
    <path d="M0-74 C-6-58-13-50-19-45 Q-9-48-4-55 Q-2-62 0-74Z M-11-44 C-15-34-20-29-26-24 Q-14-27-8-35Z M-15-24 C-19-16-25-11-32-7 Q-18-9-10-16Z" fill="#a9c1ea" />
  </g>
);

/** Dấu chân của đúng một người, đi về phía cửa nhà */
const FOOTPRINTS = Array.from({ length: 17 }, (_, i) => {
  const t = i / 16;
  return {
    x: 640 + 452 * t,
    y: 194 - 27 * t + Math.sin(t * Math.PI) * 5 + (i % 2 ? 2.6 : -2.6) * (1 - t * 0.55),
    r: 3.6 - 1.9 * t,
  };
});

/** Đêm tuyết vắng, một căn nhà sáng đèn, một người ngồi trong cửa sổ. Neo mép phải nên điện thoại vẫn thấy nhà */
const NightScene = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 1248 200"
    preserveAspectRatio="xMaxYMax slice"
    className="absolute inset-0 w-full h-full pointer-events-none"
  >
    <defs>
      <radialGradient id="noel-window-halo">
        <stop offset="0" stopColor="#ffc861" stopOpacity="0.6" />
        <stop offset="1" stopColor="#ffc861" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="noel-snow" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3f5f9c" />
        <stop offset="1" stopColor="#2a4274" />
      </linearGradient>
      <radialGradient id="noel-moon-halo">
        <stop offset="0" stopColor="#dfe9ff" stopOpacity="0.22" />
        <stop offset="1" stopColor="#dfe9ff" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="noel-window-beam" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffc861" stopOpacity="0.38" />
        <stop offset="1" stopColor="#ffc861" stopOpacity="0" />
      </linearGradient>
    </defs>

    <circle cx="1204" cy="38" r="36" fill="url(#noel-moon-halo)" />
    <path d="M1207 24a15 15 0 1 0 9 22 12.5 12.5 0 0 1-9-22Z" fill="#f2f5ff" />
    {[[804, 40], [872, 74], [936, 30], [985, 66], [1062, 34], [1120, 70], [742, 82], [1150, 22]].map(([x, y]) => (
      <circle key={x} cx={x} cy={y} r="1.3" fill="#dfe9ff" opacity="0.75" />
    ))}

    <path d="M0 152 C160 112 300 128 470 146 S760 92 930 122 S1150 140 1248 104 V200 H0Z" fill="#243c6e" />
    {[[96, 138, 0.42], [128, 134, 0.55], [168, 131, 0.4], [596, 142, 0.45], [632, 134, 0.6], [672, 127, 0.42], [860, 118, 0.4]].map(([x, y, s]) => (
      <Pine key={x} x={x} y={y} s={s} fill="#192c55" />
    ))}

    <path d="M0 176 C200 148 380 168 600 176 S900 150 1050 160 S1200 172 1248 162 V201 H0Z" fill="url(#noel-snow)" />

    {FOOTPRINTS.map((f) => (
      <ellipse key={f.x} cx={f.x} cy={f.y} rx={f.r} ry={f.r * 0.45} fill="#1b2d57" />
    ))}

    <Pine x={1022} y={164} s={0.95} />
    <Pine x={1192} y={170} s={1.15} />
    <Pine x={1226} y={168} s={0.8} />

    {/* Nhà */}
    <path d="M1138 92 C1132 82 1146 78 1140 68 S1152 56 1146 46" fill="none" stroke="#c9d8f5" strokeWidth="4" strokeLinecap="round" opacity="0.28" />
    <rect x="1132" y="94" width="12" height="24" fill="#4a2c33" />
    <rect x="1130" y="91" width="16" height="5" rx="2.5" fill="#e4edff" />
    <rect x="1062" y="122" width="92" height="46" fill="#6b3a3a" />
    <rect x="1062" y="122" width="92" height="9" fill="#3d2230" />
    <path d="M1052 128 L1076 98 H1140 L1164 128Z" fill="#e4edff" />
    <path d="M1052 128 H1164 Q1158 134 1150 129 Q1140 137 1128 129 Q1116 135 1104 129 Q1092 137 1080 129 Q1066 135 1052 128Z" fill="#b9ccef" />
    <rect x="1084" y="139" width="17" height="29" rx="1.5" fill="#33202a" />
    <circle cx="1097" cy="155" r="1.2" fill="#ffc861" />

    {/* Cửa sổ sáng đèn + bóng người */}
    <path d="M1112 166 H1144 L1164 194 H1094Z" fill="url(#noel-window-beam)" />
    <circle className="noel-window" cx="1128" cy="147" r="46" fill="url(#noel-window-halo)" />
    <rect x="1112" y="136" width="32" height="22" fill="#ffd27a" />
    <path d="M1119 158 C1119 151 1123 149.5 1128 149.5 S1137 151 1137 158Z" fill="#4a2a2c" />
    <circle cx="1128" cy="145.5" r="4" fill="#4a2a2c" />
    <rect x="1112" y="136" width="32" height="22" fill="none" stroke="#33202a" strokeWidth="2.5" />
    <rect x="1109" y="158" width="38" height="4" rx="2" fill="#e4edff" />
  </svg>
);

const arrowClass =
  'absolute top-[149px] -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-[#0b1530] border border-white/20 hidden sm:flex items-center justify-center transition-colors hover:bg-primary hover:border-primary text-white';

export default function ChristmasList() {
  const rowRef = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  const updateEdge = () => {
    const el = rowRef.current;
    if (!el) return;
    const start = el.scrollLeft < 8;
    const end = el.scrollLeft + el.clientWidth > el.scrollWidth - 8;
    setEdge((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
  };

  useEffect(() => {
    updateEdge();
    window.addEventListener('resize', updateEdge);
    return () => window.removeEventListener('resize', updateEdge);
  }, []);

  const scroll = (dir: 1 | -1) => {
    const el = rowRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' });
  };

  return (
    <section className="relative overflow-hidden rounded-2xl bg-[#2a4274]">
      <div className="relative h-[164px] sm:h-[200px] bg-gradient-to-b from-[#0c1733] to-[#1d3364]">
        <NightScene />
        {/* Thiếu chỗ thì cả cụm "Noel cold đơn" cùng xuống dòng */}
        <h2 className="relative flex flex-wrap gap-x-1.5 sm:gap-x-2.5 px-4 sm:px-6 pt-4 sm:pt-6 font-black leading-tight text-[22px] sm:text-4xl text-white">
          <span>Chút không khí cho đêm</span>{' '}
          <span className="whitespace-nowrap">
            Noel <span className="noel-cold">cold</span> đơn
          </span>
        </h2>
      </div>

      <div className="relative bg-gradient-to-b from-[#2a4274] to-[#16254a]">
        {/* TV dùng remote đi thẳng qua từng poster nên không cần nút */}
        {!IS_TV && (
          <>
            <button onClick={() => scroll(-1)} aria-label="Cuộn sang trái" className={cn(arrowClass, 'left-3', edge.start && 'invisible')}>
              <ChevronLeft size={24} />
            </button>
            <button onClick={() => scroll(1)} aria-label="Cuộn sang phải" className={cn(arrowClass, 'right-3', edge.end && 'invisible')}>
              <ChevronRight size={24} />
            </button>
          </>
        )}

        {/* Hàng phim chạy tới sát mép khung, poster cuối luôn ló ra để biết còn cuộn được */}
        <div
          ref={rowRef}
          onScroll={updateEdge}
          className="flex gap-3 sm:gap-5 overflow-x-auto px-4 sm:px-6 pt-5 pb-6 [scroll-padding:0_24px] scrollbar-hide scroll-smooth"
        >
          {MOVIES.map((movie) => (
            <div key={movie.slug} className="noel-card shrink-0 w-[140px] sm:w-[172px]">
              <MovieCard movie={movie} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
