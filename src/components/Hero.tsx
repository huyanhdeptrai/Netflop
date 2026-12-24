import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Play } from 'lucide-react';
import Backdrop from './Backdrop';
import { Movie, MovieDetail, cn, fetchMovieInfo, getImageUrl, handleImageError, plainText } from '../services/api';
import { useFavorites } from '../services/FavoritesContext';
import { resumeUrl, useHistory } from '../services/HistoryContext';
import { IS_TV } from '../tv/detect';

const SLIDE_MS = 9000;

type Info = Omit<MovieDetail, 'episodes'>;

/** Banner đầu trang chủ: vài phim đáng xem nhất trong số phim vừa cập nhật, tự chuyển */
export default function Hero({ movies }: { movies: Movie[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [infos, setInfos] = useState<Record<string, Info>>({});
  // Chỉ tải ảnh của phim đã / sắp hiện, không kéo hết một lượt
  const [seen, setSeen] = useState<number[]>([0]);
  const touchX = useRef<number | null>(null);
  const { toggleFavorite, isFavorite } = useFavorites();
  const { history } = useHistory();

  const movie = movies[index];
  const next = (index + 1) % movies.length;

  useEffect(() => {
    let cancelled = false;
    [movie, movies[next]].forEach((m) => {
      fetchMovieInfo(m).then((info) => {
        if (info && !cancelled) setInfos((prev) => (prev[m.slug] ? prev : { ...prev, [m.slug]: info }));
      });
    });
    const timer = setTimeout(() => setSeen((prev) => Array.from(new Set([...prev, index, next]))), 1500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [index]);

  useEffect(() => {
    if (paused || IS_TV || movies.length < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      // Đang ở tab khác hoặc đã cuộn xuống dưới thì đứng yên
      if (!document.hidden && window.pageYOffset < window.innerHeight * 0.6) goTo(next);
    }, SLIDE_MS);
    return () => clearInterval(timer);
  }, [index, paused, movies.length]);

  const goTo = (i: number) => {
    setSeen((prev) => (prev.includes(i) ? prev : [...prev, i]));
    setIndex(i);
  };

  const info = infos[movie.slug];
  const historyItem = history.find((h) => h.slug === movie.slug);
  const favorited = isFavorite(movie._id);
  const upcoming = /trailer/i.test(info?.episode_current || '');

  return (
    <section
      aria-label="Phim nổi bật"
      className="relative h-[78vh] min-h-[500px] max-h-[860px] w-full overflow-hidden bg-background"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 50) goTo(dx < 0 ? next : (index - 1 + movies.length) % movies.length);
      }}
    >
      {movies.map((m, i) => seen.includes(i) && (
        <div key={m.slug} className={cn('absolute inset-0 transition-opacity duration-700', i === index ? 'opacity-100' : 'opacity-0')}>
          {/* Điện thoại: dùng poster dọc (hợp khung dọc, nét hơn ảnh ngang bị cắt) */}
          <img
            src={getImageUrl(m.poster_url || m.thumb_url)}
            alt=""
            className="sm:hidden absolute inset-0 w-full h-full object-cover object-[center_20%]"
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={handleImageError}
          />
          <Backdrop movie={m} className="hidden sm:block" />
        </div>
      ))}

      {/* Lớp tối: trên (cho header dễ đọc), dưới (hoà vào trang), trái (cho chữ) */}
      <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/60 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 sm:via-background/30 to-transparent" />
      <div className="absolute inset-0 hidden sm:block bg-gradient-to-r from-background/90 via-background/30 to-transparent" />

      <div className="absolute inset-x-0 bottom-0 max-w-7xl mx-auto px-4 pb-8 sm:pb-14">
        <div key={movie.slug} className="hero-in w-full max-w-xl">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black leading-tight line-clamp-3">{movie.name}</h1>
          {movie.origin_name !== movie.name && (
            <p className="text-text-muted text-sm sm:text-base mt-1.5 truncate">{movie.origin_name}</p>
          )}

          {/* Giữ sẵn chỗ để mô tả tải xong không đẩy chữ nhảy lên */}
          <p className="text-white/75 text-sm sm:text-base leading-relaxed mt-3 h-[3.25em] sm:h-[4.875em] line-clamp-2 sm:line-clamp-3">
            {plainText(info?.content)}
          </p>

          <div className="flex items-center gap-3 mt-5">
            {!upcoming && (
              <Link
                to={historyItem ? resumeUrl(historyItem) : `/watch/${movie.slug}`}
                className="btn-primary flex items-center justify-center gap-2 text-sm sm:text-base px-5 sm:px-8 py-3 flex-1 sm:flex-none whitespace-nowrap"
              >
                <Play size={18} fill="currentColor" />
                {historyItem ? 'Xem tiếp' : 'Xem ngay'}
              </Link>
            )}
            <Link
              to={`/movie/${movie.slug}`}
              className="btn-secondary flex items-center justify-center gap-2 text-sm sm:text-base px-5 sm:px-8 py-3 flex-1 sm:flex-none whitespace-nowrap"
            >
              Chi tiết
            </Link>
            <button
              onClick={() => toggleFavorite(movie)}
              aria-label={favorited ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'}
              aria-pressed={favorited}
              className={cn('btn-secondary px-3 sm:px-3.5 py-3 sm:py-3.5 shrink-0', favorited && 'text-primary')}
            >
              <Heart size={20} className={cn(favorited && 'fill-primary')} />
            </button>
          </div>

          {!IS_TV && movies.length > 1 && (
            <div className="flex items-center gap-1 mt-4 -ml-1">
              {movies.map((m, i) => (
                <button key={m.slug} onClick={() => goTo(i)} aria-label={`Xem ${m.name}`} aria-current={i === index} className="py-3 px-1">
                  <span className={cn('block h-1 rounded-full transition-all duration-300', i === index ? 'w-7 bg-primary' : 'w-3 bg-white/30')} />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
