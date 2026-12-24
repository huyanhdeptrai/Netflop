import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Heart, Play, Share2 } from 'lucide-react';
import {
  buildMergedEpisodes,
  cn,
  DEFAULT_SERVER_LABEL,
  episodeKey,
  episodeProgress,
  fetchMovieDetail,
  formatEpisodeDisplay,
  getImageUrl,
  handleImageError,
  MergedEpisode,
  Movie,
  MovieDetail,
  pickEpisodeSource,
  plainText,
} from '../services/api';
import { fetchRelatedMovies } from '../services/related';
import { useFavorites } from '../services/FavoritesContext';
import { resumeUrl, useHistory } from '../services/HistoryContext';
import Backdrop from '../components/Backdrop';
import EpisodeGrid from '../components/EpisodeGrid';
import MovieGrid from '../components/MovieGrid';
import RatingBadge from '../components/RatingBadge';
import SectionHeading from '../components/SectionHeading';
import TrailerModal, { youtubeId } from '../components/TrailerModal';
import NotFoundPage from './NotFoundPage';
import { useTitle } from '../hooks/useTitle';
import { IS_TV } from '../tv/detect';

/** "Tập 10" + tổng 16 → "10/16 tập"; phim lẻ thì không ghi */
function episodeSummary(movie: MovieDetail): string {
  const total = parseInt(movie.episode_total) || 0;
  const current = episodeProgress(movie.episode_current);
  if (/trailer/i.test(movie.episode_current || '')) return 'Sắp chiếu';
  if (isNaN(current) || (total <= 1 && current <= 1)) return '';
  if (total && current >= total) return `Trọn bộ ${total} tập`;
  return total ? `${current}/${total} tập` : `${current} tập`;
}

export default function MovieDetails() {
  const { slug } = useParams<{ slug: string }>();
  const [movie, setMovie] = useState<MovieDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [relatedMovies, setRelatedMovies] = useState<Movie[] | null>(null);
  const [selectedServerIndex, setSelectedServerIndex] = useState(0);
  const [isCopied, setIsCopied] = useState(false);
  const [showTrailer, setShowTrailer] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const { toggleFavorite, isFavorite } = useFavorites();
  const { history } = useHistory();
  useTitle(movie?.name);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    setLoading(true);
    setRelatedMovies(null);
    setExpanded(false);
    setShowTrailer(false);
    fetchMovieDetail(slug)
      .then((data) => {
        if (cancelled) return;
        if (!data.status) {
          setMovie(null);
          return;
        }
        const detail: MovieDetail = { ...data.movie, episodes: data.episodes || [] };
        setMovie(detail);
        setSelectedServerIndex(0);
        fetchRelatedMovies(detail).then((items) => !cancelled && setRelatedMovies(items));
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="pt-24 sm:pt-40 pb-20 px-4 max-w-7xl mx-auto min-h-screen">
        <div className="flex gap-4 md:gap-10">
          <div className="w-28 sm:w-40 md:w-64 lg:w-72 shrink-0">
            <div className="aspect-[2/3] skeleton rounded-xl" />
          </div>
          <div className="flex-1 space-y-4 pt-4 md:pt-12">
            <div className="h-8 md:h-12 w-3/4 skeleton rounded-lg" />
            <div className="h-5 w-1/2 skeleton rounded-lg" />
            <div className="hidden md:block h-12 w-48 skeleton rounded-lg" />
            <div className="hidden md:block h-32 w-full skeleton rounded-lg" />
          </div>
        </div>
      </div>
    );
  }

  if (!movie) return <NotFoundPage message="Không tìm thấy phim này." />;

  const favorited = isFavorite(movie._id);
  const servers = movie.episodes || [];
  const currentServer = servers[selectedServerIndex] || servers[0];
  const activeServerGroup = currentServer?.server_group || DEFAULT_SERVER_LABEL;
  const serverGroups: string[] = Array.from(new Set(servers.map((e) => e.server_group || DEFAULT_SERVER_LABEL)));
  const availableVersionsInGroup = servers
    .map((srv, idx) => ({ srv, idx }))
    .filter((item) => (item.srv.server_group || DEFAULT_SERVER_LABEL) === activeServerGroup);

  // Danh sách tập gộp theo số tập từ mọi server; server đang chọn chỉ là ưu tiên khi bấm tập
  const mergedEpisodes = buildMergedEpisodes(servers);
  const pickSource = (item: MergedEpisode) => pickEpisodeSource(item, servers, selectedServerIndex);

  const historyItem = history.find((item) => item.slug === slug);
  const historyKey = historyItem
    ? episodeKey({ name: historyItem.episodeName, slug: historyItem.episodeSlug })
    : '';

  const firstEp = currentServer?.server_data?.[0];
  let watchButtonText = 'Xem phim';
  let watchLink = `/watch/${movie.slug}${firstEp ? `?ep=${firstEp.slug}&sv=${selectedServerIndex}` : ''}`;
  if (historyItem && historyItem.progress >= 95) {
    watchButtonText = 'Xem lại từ đầu';
  } else if (historyItem) {
    watchButtonText = historyItem.isSeries ? `Xem tiếp ${formatEpisodeDisplay(historyItem.episodeName)}` : 'Xem tiếp';
    const serverStillThere = historyItem.serverIndex !== undefined && servers[historyItem.serverIndex];
    watchLink = resumeUrl({ ...historyItem, serverIndex: serverStillThere ? historyItem.serverIndex : selectedServerIndex });
  }

  const trailerId = IS_TV ? '' : youtubeId(movie.trailer_url);
  const content = plainText(movie.content);
  const longContent = content.length > 340;
  const episodes = episodeSummary(movie);

  const share = async () => {
    const url = window.location.href;
    // Điện thoại thì mở bảng chia sẻ của máy, còn lại thì sao chép link
    if (navigator.share && window.matchMedia('(hover: none)').matches) {
      try {
        await navigator.share({ title: movie.name, url });
      } catch {
        // Người dùng đóng bảng chia sẻ
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch {
      window.prompt('Sao chép link phim:', url);
    }
  };

  const titleBlock = (
    <>
      <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black leading-tight">{movie.name}</h1>
      {movie.origin_name !== movie.name && (
        <p className="text-sm sm:text-base md:text-xl text-text-muted mt-1 md:mt-2">{movie.origin_name}</p>
      )}
    </>
  );

  const iconButton =
    'btn-secondary p-3 sm:p-3.5 flex items-center justify-center gap-2 flex-1 sm:flex-none relative';

  return (
    <div className="pb-20">
      {/* Ảnh nền: điện thoại để nguyên ảnh ngang cho rõ, màn rộng thì đặt lệch phải */}
      <div className="absolute inset-x-0 top-0 h-[250px] sm:h-[640px] overflow-hidden">
        <img
          src={getImageUrl(movie.thumb_url || movie.poster_url)}
          alt=""
          className="sm:hidden w-full h-full object-cover"
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={handleImageError}
        />
        <Backdrop movie={movie} className="hidden sm:block opacity-60" />
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/60 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 sm:via-background/70 to-transparent" />
        <div className="absolute inset-0 hidden sm:block bg-gradient-to-r from-background via-background/40 to-transparent" />
      </div>

      <div className="max-w-7xl mx-auto px-4 relative z-10 pt-40 sm:pt-32">
        <div className="flex flex-col md:flex-row gap-6 md:gap-10">
          {/* Điện thoại: poster nhỏ nằm cạnh tên phim để nút Xem hiện ngay màn hình đầu */}
          <div className="flex items-end gap-4 md:block md:w-64 lg:w-72 shrink-0">
            <div className="w-28 sm:w-40 md:w-full shrink-0">
              <div className="aspect-[2/3] relative rounded-xl md:rounded-2xl overflow-hidden border border-white/10">
                <img
                  src={getImageUrl(movie.poster_url)}
                  alt={movie.name}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                  onError={handleImageError}
                />
              </div>
            </div>
            <div className="md:hidden flex-1 min-w-0">{titleBlock}</div>
          </div>

          <div className="flex-1 min-w-0 md:pt-8">
            <div className="hidden md:block mb-6">{titleBlock}</div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-sm text-white/80">
              <RatingBadge movie={movie} />
              {[movie.year || null, movie.time, episodes, movie.quality, movie.lang].filter(Boolean).map((item) => (
                <span key={String(item)}>{item}</span>
              ))}
            </div>

            <div className="flex flex-wrap gap-3 mt-6">
              {servers.length > 0 ? (
                <Link to={watchLink} className="btn-primary flex items-center gap-2 text-base px-8 py-3.5 w-full sm:w-auto justify-center">
                  <Play size={20} fill="currentColor" />
                  {watchButtonText}
                </Link>
              ) : (
                <span className="bg-white/10 text-white/70 font-bold rounded-lg px-8 py-3.5 w-full sm:w-auto text-center">Chưa có tập nào</span>
              )}
              {trailerId && (
                <button onClick={() => setShowTrailer(true)} className={cn(iconButton, 'sm:px-6')}>
                  Trailer
                </button>
              )}
              <button
                onClick={() => toggleFavorite(movie)}
                aria-label={favorited ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'}
                aria-pressed={favorited}
                className={cn(iconButton, favorited && 'text-primary')}
              >
                <Heart size={20} className={cn('transition-colors', favorited && 'fill-primary')} />
              </button>
              <button onClick={share} aria-label="Chia sẻ phim" className={iconButton}>
                <Share2 size={20} />
                {isCopied && (
                  <span role="status" className="absolute -top-10 left-1/2 -translate-x-1/2 bg-primary text-white text-xs font-bold px-2 py-1 rounded whitespace-nowrap">
                    Đã sao chép link
                  </span>
                )}
              </button>
            </div>

            {content && (
              <div className="mt-7 max-w-3xl">
                <p className={cn('text-white/80 leading-relaxed whitespace-pre-line', longContent && !expanded && 'line-clamp-4')}>{content}</p>
                {longContent && (
                  <button onClick={() => setExpanded(!expanded)} className="text-primary hover:text-primary-hover text-sm font-bold mt-2 py-1">
                    {expanded ? 'Thu gọn' : 'Xem thêm'}
                  </button>
                )}
              </div>
            )}

            {(movie.category?.length > 0 || movie.country?.length > 0 || movie.director?.length > 0 || movie.actor?.length > 0) && (
              <div className="mt-6 space-y-2 text-sm leading-relaxed max-w-3xl">
                {([['Thể loại', movie.category], ['Quốc gia', movie.country]] as const).map(([label, list]) =>
                  list?.length > 0 ? (
                    <p key={label}>
                      <span className="text-text-muted">{label}: </span>
                      {list.map((c, i) => (
                        <React.Fragment key={c.id || c.slug || i}>
                          {i > 0 && ', '}
                          <Link to={`/category/${c.slug}`} className="hover:text-primary hover:underline">{c.name}</Link>
                        </React.Fragment>
                      ))}
                    </p>
                  ) : null
                )}
                {movie.director?.length > 0 && (
                  <p><span className="text-text-muted">Đạo diễn: </span>{movie.director.join(', ')}</p>
                )}
                {movie.actor?.length > 0 && (
                  <p><span className="text-text-muted">Diễn viên: </span>{movie.actor.join(', ')}</p>
                )}
              </div>
            )}
          </div>
        </div>

        {servers.length > 0 && (
          <section className="mt-12 sm:mt-16">
            <SectionHeading title="Danh sách tập" />

            <div className="flex flex-wrap items-center gap-x-8 gap-y-4 mb-6">
              {/* 1. Chọn Server (Chính thất / VF3 / Hiền Hồ) */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-text-muted text-sm mr-1">Server</span>
                {serverGroups.map((group) => (
                  <button
                    key={group}
                    aria-pressed={activeServerGroup === group}
                    onClick={() => {
                      const sameFormat = servers.findIndex(
                        (s) => (s.server_group || DEFAULT_SERVER_LABEL) === group && s.server_name === currentServer?.server_name
                      );
                      setSelectedServerIndex(
                        sameFormat !== -1 ? sameFormat : servers.findIndex((s) => (s.server_group || DEFAULT_SERVER_LABEL) === group)
                      );
                    }}
                    className={cn(
                      'px-3.5 py-2 rounded-lg text-sm font-bold transition-colors border whitespace-nowrap',
                      activeServerGroup === group
                        ? 'bg-white/15 border-white/50 text-white'
                        : 'bg-surface border-white/5 text-text-muted hover:text-white hover:border-primary/50'
                    )}
                  >
                    {group}
                  </button>
                ))}
              </div>

              {/* 2. Chọn Định dạng (Vietsub, Thuyết minh, Lồng tiếng...) */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-text-muted text-sm mr-1">Định dạng</span>
                {availableVersionsInGroup.map(({ srv, idx }) => (
                  <button
                    key={idx}
                    aria-pressed={selectedServerIndex === idx}
                    onClick={() => setSelectedServerIndex(idx)}
                    className={cn(
                      'px-3.5 py-2 rounded-lg text-sm font-bold transition-colors border whitespace-nowrap',
                      selectedServerIndex === idx
                        ? 'bg-white/15 border-white/50 text-white'
                        : 'bg-surface border-white/5 text-text-muted hover:text-white hover:border-primary/50'
                    )}
                  >
                    {srv.server_name}
                  </button>
                ))}
              </div>
            </div>

            <EpisodeGrid
              items={mergedEpisodes}
              currentKey={historyKey}
              isWatched={(item) => item.sources.some((s) => historyItem?.watchedEpisodes?.includes(s.ep.slug))}
              hrefOf={(item) => {
                const src = pickSource(item);
                return `/watch/${movie.slug}?ep=${src.ep.slug}&sv=${src.svIdx}`;
              }}
            />
          </section>
        )}

        {relatedMovies?.length !== 0 && (
          <section className="mt-14 sm:mt-20">
            <SectionHeading title="Phim đề xuất" />
            <MovieGrid movies={relatedMovies} />
          </section>
        )}
      </div>

      {showTrailer && trailerId && <TrailerModal id={trailerId} title={movie.name} onClose={() => setShowTrailer(false)} />}
    </div>
  );
}
