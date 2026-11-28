import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { fetchMovieDetail, MovieDetail, cn, fetchCategoryMovies, Movie, getImageUrl, handleImageError, fetchGenreMovies, fetchMovies, formatEpisodeDisplay, cleanEpisodeName, DEFAULT_SERVER_LABEL } from '../services/api';
import { List, ChevronRight, Info, Sparkles, ChevronsRight, Server, Volume2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useHistory } from '../services/HistoryContext';
import CommentSection from '../components/CommentSection';

type EpisodeSource = { svIdx: number; ep: any };
type MergedEpisode = { key: string; label: string; sources: EpisodeSource[] };

/** Khoá so khớp tập giữa các server: "Tập 01" / "tap-01" / "1" → "1" */
const episodeKey = (ep: any): string => {
  const fromName = cleanEpisodeName(ep?.name);
  const fromSlug = String(ep?.slug || '').replace(/^tap-0*(?=\d)/i, '').replace(/^tap-/i, '');
  return (fromName || fromSlug).toLowerCase().trim();
};

const episodeNumber = (key: string): number => {
  const m = key.match(/^(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : NaN;
};

function buildMergedEpisodes(servers: { server_data?: any[] }[]): MergedEpisode[] {
  const map = new Map<string, MergedEpisode>();
  servers.forEach((srv, svIdx) => {
    (srv.server_data || []).forEach(ep => {
      const key = episodeKey(ep);
      if (!key) return;
      let item = map.get(key);
      if (!item) {
        item = { key, label: cleanEpisodeName(ep.name) || ep.name || key, sources: [] };
        map.set(key, item);
      }
      if (!item.sources.some(s => s.svIdx === svIdx)) item.sources.push({ svIdx, ep });
    });
  });
  // Sắp theo số tập; tập không có số (Full, Đặc biệt...) giữ thứ tự gốc và nằm cuối
  return Array.from(map.values()).sort((a, b) => {
    const na = episodeNumber(a.key);
    const nb = episodeNumber(b.key);
    if (isNaN(na) && isNaN(nb)) return 0;
    if (isNaN(na)) return 1;
    if (isNaN(nb)) return -1;
    return na - nb;
  });
}

export default function Watch() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const currentEpSlug = searchParams.get('ep');
  const currentSvIndex = parseInt(searchParams.get('sv') || '0');
  const timeParam = searchParams.get('t');
  
  const [movie, setMovie] = useState<MovieDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentEpisode, setCurrentEpisode] = useState<any>(null);
  const [relatedMovies, setRelatedMovies] = useState<Movie[]>([]);
  const [showControls, setShowControls] = useState(true);
  const { updateHistory, history } = useHistory();
  const progressRef = useRef<number>(0);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadedSlugRef = useRef<string | null>(null);

  // Server thực sự đang phát (có thể khác ?sv= trên URL nếu server đó chưa có tập này)
  const [svIndex, setSvIndex] = useState(0);

  const servers = movie?.episodes || [];
  const currentServer = servers[svIndex] || servers[0];
  const activeServerGroup = currentServer?.server_group || DEFAULT_SERVER_LABEL;
  const serverGroups = servers.length
    ? Array.from(new Set(servers.map(e => e.server_group || DEFAULT_SERVER_LABEL)))
    : [DEFAULT_SERVER_LABEL];
  const availableVersionsInGroup = servers
    .map((srv, idx) => ({ srv, idx }))
    .filter(item => (item.srv.server_group || DEFAULT_SERVER_LABEL) === activeServerGroup);

  // Danh sách tập gộp theo số tập từ tất cả server (nguồn nào ra sớm thì có tập sớm)
  const mergedEpisodes = useMemo(() => buildMergedEpisodes(movie?.episodes || []), [movie]);
  const currentKey = currentEpisode ? episodeKey(currentEpisode) : '';
  const currentMergedIndex = mergedEpisodes.findIndex(item => item.key === currentKey);
  const currentMerged = mergedEpisodes[currentMergedIndex];

  // Chọn server cho một tập: ưu tiên server đang xem → cùng nguồn → cùng định dạng → server đầu tiên có tập
  const pickSource = (item: MergedEpisode) => {
    const cur = servers[svIndex];
    const group = cur?.server_group || DEFAULT_SERVER_LABEL;
    return (
      item.sources.find(s => s.svIdx === svIndex) ||
      item.sources.find(s => (servers[s.svIdx]?.server_group || DEFAULT_SERVER_LABEL) === group) ||
      item.sources.find(s => servers[s.svIdx]?.server_name === cur?.server_name) ||
      item.sources[0]
    );
  };
  const episodeLink = (item: MergedEpisode) => {
    const src = pickSource(item);
    return `/watch/${movie?.slug}?ep=${src.ep.slug}&sv=${src.svIdx}`;
  };
  const hasCurrentEp = (idx: number) => !!currentMerged?.sources.some(s => s.svIdx === idx);

  const nextMerged = currentMergedIndex !== -1 ? mergedEpisodes[currentMergedIndex + 1] : undefined;
  const isSeries = movie?.type === 'series' || mergedEpisodes.length > 1;
  const showNextButton = isSeries && nextMerged;

  // Handle idle state for controls
  useEffect(() => {
    const resetTimer = () => {
      setShowControls(true);
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      idleTimerRef.current = setTimeout(() => {
        setShowControls(false);
      }, 3000);
    };

    window.addEventListener('mousemove', resetTimer);
    window.addEventListener('touchstart', resetTimer);
    resetTimer();

    return () => {
      window.removeEventListener('mousemove', resetTimer);
      window.removeEventListener('touchstart', resetTimer);
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const loadDetail = async () => {
      if (!slug) return;
      // Chỉ hiện skeleton khi đổi phim, đổi tập/server thì không nháy lại cả trang
      const isNewMovie = loadedSlugRef.current !== slug;
      if (isNewMovie) setLoading(true);
      try {
        const data = await fetchMovieDetail(slug);
        if (!data.status) {
          setMovie(null);
          return;
        }
        const movieData = { ...data.movie, episodes: data.episodes };
        setMovie(movieData);
        loadedSlugRef.current = slug;
        
        // Select episode and server
        if (movieData.episodes && movieData.episodes.length > 0) {
          const allServers = movieData.episodes;
          const requestedIdx = allServers[currentSvIndex] ? currentSvIndex : 0;
          const requested = allServers[requestedIdx];
          const requestedGroup = requested.server_group || DEFAULT_SERVER_LABEL;

          // Thứ tự thử: server trên URL → cùng nguồn → cùng định dạng → còn lại
          const rank = (i: number) => {
            const s = allServers[i];
            if (i === requestedIdx) return 0;
            if ((s.server_group || DEFAULT_SERVER_LABEL) === requestedGroup) return 1;
            if (s.server_name === requested.server_name) return 2;
            return 3;
          };
          const order = allServers.map((_: any, i: number) => i).sort((a: number, b: number) => rank(a) - rank(b));

          let finalEp: any = null;
          let finalIdx = requestedIdx;
          if (currentEpSlug) {
            const target = currentEpSlug.replace(/^tap-0*(?=\d)/i, '').replace(/^tap-/i, '').toLowerCase().trim();
            const matches = (e: any) =>
              e.slug === currentEpSlug || episodeKey(e) === target ||
              String(e.slug || '').replace(/^tap-0*(?=\d)/i, '').replace(/^tap-/i, '').toLowerCase() === target;
            for (const i of order) {
              const found = (allServers[i].server_data || []).find(matches);
              if (found) { finalEp = found; finalIdx = i; break; }
            }
          }
          if (!finalEp) {
            finalIdx = requested.server_data?.length ? requestedIdx : order.find((i: number) => allServers[i].server_data?.length) ?? requestedIdx;
            finalEp = allServers[finalIdx]?.server_data?.[0] || null;
          }
          setSvIndex(finalIdx);
          setCurrentEpisode(finalEp);

          // Restore progress from history or URL
          const existing = history.find(h => h._id === movieData._id);
          if (timeParam) {
            progressRef.current = parseInt(timeParam);
          } else if (existing && existing.episodeSlug === finalEp?.slug) {
            progressRef.current = existing.currentTime;
          } else {
            progressRef.current = 0;
          }

          // Robust fetching for related movies
          const fetchRelated = async () => {
            try {
              let items: Movie[] = [];
              
              // 1. Try by genre first
              if (movieData.category && movieData.category.length > 0) {
                const genreSlug = movieData.category[0].slug;
                const genreData = await fetchGenreMovies(genreSlug, 1);
                if (genreData.data?.items?.length > 0) {
                  items = genreData.data.items;
                }
              }

              // 2. If no genre items, try by type
              if (items.length === 0) {
                const typeMap: Record<string, string> = {
                  'series': 'phim-bo',
                  'single': 'phim-le',
                  'hoathinh': 'hoat-hinh',
                  'tvshows': 'tv-shows'
                };
                const typeSlug = typeMap[movieData.type] || 'phim-moi';
                const typeData = await fetchCategoryMovies(typeSlug, 1);
                if (typeData.data?.items?.length > 0) {
                  items = typeData.data.items;
                }
              }

              // 3. Final fallback: Latest movies
              if (items.length === 0) {
                const latestData = await fetchMovies(1);
                if (latestData.items?.length > 0) {
                  items = latestData.items;
                }
              }

              const filtered = items
                .filter((m: Movie) => m.slug !== slug)
                .slice(0, 8);
              setRelatedMovies(filtered);
            } catch (err) {
              console.error('Failed to fetch related movies:', err);
              // Fallback to latest on error
              fetchMovies(1).then(d => setRelatedMovies(d.items?.slice(0, 8) || []));
            }
          };

          if (isNewMovie) fetchRelated();
        }
      } catch (error) {
        console.error('Failed to fetch movie detail:', error);
      } finally {
        setLoading(false);
      }
    };
    loadDetail();
    window.scrollTo(0, 0);
  }, [slug, currentEpSlug, currentSvIndex]);

  // Đổi phim thì xoá danh sách đề xuất cũ
  useEffect(() => {
    setRelatedMovies([]);
  }, [slug]);

  // Helper to parse duration string (e.g., "45 phút", "120 phút", "2 giờ")
  const parseDuration = (timeStr: string): number => {
    if (!timeStr) return 2700; // Default 45 mins
    const minutesMatch = timeStr.match(/(\d+)\s*phút/i);
    if (minutesMatch) return parseInt(minutesMatch[1]) * 60;
    const hoursMatch = timeStr.match(/(\d+)\s*giờ/i);
    if (hoursMatch) return parseInt(hoursMatch[1]) * 3600;
    const fallbackMatch = timeStr.match(/(\d+)/);
    if (fallbackMatch) return parseInt(fallbackMatch[1]) * 60;
    return 2700;
  };

  // Mock progress tracking
  useEffect(() => {
    if (!movie || !currentEpisode) return;

    const saveProgress = () => {
      const duration = parseDuration(movie.time);
      const progress = Math.min(100, (progressRef.current / duration) * 100);
      const svIdx = movie.episodes?.[svIndex] ? svIndex : 0;
      const server = movie.episodes?.[svIdx];
      const next = nextMerged ? pickSource(nextMerged).ep : undefined;

      updateHistory({
        ...movie,
        serverIndex: svIdx,
        nextEpisode: next ? { slug: next.slug, name: next.name } : null,
        currentTime: progressRef.current,
        duration: duration,
        progress: progress,
        lastUpdated: Date.now(),
        episodeSlug: currentEpisode.slug,
        episodeName: currentEpisode.name,
        serverName: server?.server_name,
        isSeries,
      });
    };

    const interval = setInterval(() => {
      progressRef.current += 5; // Increment by 5s every 5s
      saveProgress();
    }, 5000);

    // Capture beforeunload to save last timestamp
    const handleBeforeUnload = () => {
      saveProgress();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearInterval(interval);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      saveProgress(); // Also save on component unmount
    };
  }, [movie, currentEpisode, svIndex]);

  if (loading) {
    return (
      <div className="pt-24 px-4 max-w-7xl mx-auto">
        <div className="aspect-video skeleton rounded-2xl mb-8" />
        <div className="h-10 w-1/3 skeleton rounded-lg mb-4" />
        <div className="h-20 w-full skeleton rounded-lg" />
      </div>
    );
  }

  if (!movie || !currentEpisode) return <div className="pt-24 text-center">Không tìm thấy tập phim.</div>;

  const embedUrl = currentEpisode.link_embed;
  const finalUrl = timeParam 
    ? `${embedUrl}${embedUrl.includes('?') ? '&' : '?'}t=${timeParam}` 
    : embedUrl;

  return (
    <div className="pb-20">
      <div className="max-w-7xl mx-auto px-0 sm:px-4 pt-16 sm:pt-24">
        {/* Breadcrumb - Hidden on very small screens */}
        <div className="hidden sm:flex items-center gap-2 text-xs text-text-muted mb-6 px-4 sm:px-0">
          <Link to="/" className="hover:text-primary">Trang chủ</Link>
          <ChevronRight size={12} />
          <Link to={`/movie/${movie.slug}`} className="hover:text-primary">{movie.name}</Link>
          <ChevronRight size={12} />
          <span className="text-primary font-bold">{formatEpisodeDisplay(currentEpisode.name)}</span>
          {currentServer && (
            <>
              <ChevronRight size={12} />
              <span className="text-text-muted">({currentServer.server_group || DEFAULT_SERVER_LABEL} - {currentServer.server_name})</span>
            </>
          )}
        </div>

        {/* Player Container */}
        <div className="bg-black sm:rounded-2xl overflow-hidden shadow-2xl border-y sm:border border-white/5 mb-4 sm:mb-8">
          <div className="aspect-video relative group">
            <iframe
              src={finalUrl}
              className="w-full h-full"
              allowFullScreen
              frameBorder="0"
            />

            {/* Next Episode Overlay Button */}
            <AnimatePresence>
              {showNextButton && showControls && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="absolute top-[10px] sm:top-[20px] right-[10px] sm:right-[20px] z-50"
                >
                  <Link
                    to={episodeLink(nextMerged)}
                    className="flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5 bg-black/60 backdrop-blur-md border border-white/10 rounded-lg text-white font-bold text-xs sm:text-sm transition-all hover:bg-[#E5097F] hover:shadow-[0_0_20px_rgba(229,9,127,0.6)] group/btn"
                  >
                    <span className="tracking-wide">Tập tiếp theo</span>
                    <ChevronsRight size={16} className="sm:w-[18px] sm:h-[18px] transition-transform group-hover/btn:translate-x-1" />
                  </Link>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="px-4 sm:px-0">
          {/* Dual Selection: Server & Sub/Audio Format below player */}
          <div className="bg-surface p-3 sm:p-4 rounded-2xl border border-white/5 mb-6 sm:mb-8 flex flex-wrap items-center gap-3 sm:gap-5">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
              <span className="text-text-muted">Đang phát:</span>
              <span className="text-primary">{formatEpisodeDisplay(currentEpisode.name)}</span>
            </div>

            <div className="h-4 w-px bg-white/10 hidden sm:block" />

            {/* 1. Chọn Server (Chính thất / Hiền Hồ / VF3) */}
            <div className="flex items-center gap-2 bg-[#1A1A1A] px-3 py-1.5 rounded-xl border border-white/5">
              <span className="text-text-muted text-xs font-semibold flex items-center gap-1">
                <Server size={13} className="text-primary" />
                Server:
              </span>
              <div className="flex gap-1.5">
                {serverGroups.map((group) => {
                  const isGroupActive = activeServerGroup === group;
                  // Chỉ nhảy sang server trong nguồn này có tập đang xem (ưu tiên cùng định dạng)
                  const inGroup = (currentMerged?.sources || []).filter(
                    s => (servers[s.svIdx]?.server_group || DEFAULT_SERVER_LABEL) === group
                  );
                  const dest = inGroup.find(s => servers[s.svIdx]?.server_name === currentServer?.server_name) || inGroup[0];

                  if (!dest && !isGroupActive) {
                    return (
                      <span
                        key={group}
                        title={`Nguồn này chưa có ${formatEpisodeDisplay(currentEpisode.name).toLowerCase()}`}
                        className="px-3 py-1 rounded-lg text-xs font-bold border bg-surface border-white/5 text-text-muted/40 cursor-not-allowed line-through decoration-white/20"
                      >
                        {group}
                      </span>
                    );
                  }

                  return (
                    <Link
                      key={group}
                      to={dest ? `/watch/${movie.slug}?ep=${dest.ep.slug}&sv=${dest.svIdx}` : `/watch/${movie.slug}?ep=${currentEpisode.slug}&sv=${svIndex}`}
                      className={cn(
                        "px-3 py-1 rounded-lg text-xs font-bold transition-all border",
                        isGroupActive
                          ? "bg-primary border-primary text-white shadow-[0_0_10px_rgba(229,9,127,0.3)]"
                          : "bg-surface border-white/5 text-text-muted hover:text-white hover:border-primary/50"
                      )}
                    >
                      {group}
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* 2. Chọn Định dạng (Vietsub, Thuyết minh, Lồng tiếng...) */}
            {availableVersionsInGroup.length > 0 && (
              <div className="flex items-center gap-2 bg-[#1A1A1A] px-3 py-1.5 rounded-xl border border-white/5">
                <span className="text-text-muted text-xs font-semibold flex items-center gap-1">
                  <Volume2 size={13} className="text-primary" />
                  Định dạng:
                </span>
                <div className="flex gap-1.5">
                  {availableVersionsInGroup.map(({ srv, idx }) => {
                    const src = currentMerged?.sources.find(s => s.svIdx === idx);
                    if (!src && svIndex !== idx) {
                      return (
                        <span
                          key={idx}
                          title={`Định dạng này chưa có ${formatEpisodeDisplay(currentEpisode.name).toLowerCase()}`}
                          className="px-3 py-1 rounded-lg text-xs font-bold border bg-surface border-white/5 text-text-muted/40 cursor-not-allowed line-through decoration-white/20"
                        >
                          {srv.server_name}
                        </span>
                      );
                    }
                    return (
                    <Link
                      key={idx}
                      to={`/watch/${movie.slug}?ep=${src?.ep.slug || currentEpisode.slug}&sv=${idx}`}
                      className={cn(
                        "px-3 py-1 rounded-lg text-xs font-bold transition-all border",
                        svIndex === idx
                          ? "bg-white/20 border-white text-white shadow-sm"
                          : "bg-surface border-white/5 text-text-muted hover:text-white hover:border-primary/50"
                      )}
                    >
                      {srv.server_name}
                    </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Main Content */}
            <div className="lg:col-span-2 space-y-6 sm:space-y-8">
              <div>
                <h1 className="text-xl sm:text-2xl md:text-3xl font-black mb-1 sm:mb-2">{movie.name}</h1>
                <p className="text-primary font-bold text-sm sm:text-base">
                  {formatEpisodeDisplay(currentEpisode.name)} • {currentServer?.server_group || DEFAULT_SERVER_LABEL} ({currentServer?.server_name})
                </p>
              </div>

              {/* Episode Selection */}
              <section className="bg-surface p-4 sm:p-6 rounded-2xl border border-white/5">
                <h3 className="text-base sm:text-lg font-bold mb-4 flex items-center gap-2">
                  <List size={18} className="text-primary sm:w-5 sm:h-5" />
                  Danh sách tập
                </h3>
                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2">
                  {mergedEpisodes.map((item) => (
                    <Link
                      key={item.key}
                      to={episodeLink(item)}
                      className={cn(
                        "text-center py-2 rounded-lg text-xs sm:text-sm font-bold transition-all border",
                        currentKey === item.key
                          ? "bg-primary/20 border-primary text-primary"
                          : "bg-background border-white/5 hover:border-primary/50"
                      )}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </section>

            {/* Comments Section */}
            <CommentSection movieId={movie._id} />
          </div>

          {/* Sidebar */}
          <div className="space-y-8">
            <section className="bg-surface p-6 rounded-2xl border border-white/5">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <Info size={20} className="text-primary" />
                Thông tin phim
              </h3>
              <div className="space-y-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-text-muted">Năm:</span>
                  <span>{movie.year}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Quốc gia:</span>
                  <span>{movie.country?.[0]?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Chất lượng:</span>
                  <span className="text-primary">{movie.quality}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Ngôn ngữ:</span>
                  <span>{movie.lang}</span>
                </div>
              </div>
            </section>

            {/* Related Movies Section */}
            <section>
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <Sparkles size={20} className="text-primary" />
                Phim Đề Xuất
              </h3>
              <div className="space-y-4">
                {relatedMovies.length > 0 ? (
                  relatedMovies.map((m) => (
                    <Link 
                      key={m._id} 
                      to={`/movie/${m.slug}`}
                      className="flex gap-3 group cursor-pointer"
                    >
                      <div className="w-24 aspect-[2/3] rounded-lg overflow-hidden shrink-0 border border-white/5">
                        <img 
                          src={getImageUrl(m.poster_url)} 
                          alt={m.name} 
                          className="w-full h-full object-cover transition-transform group-hover:scale-110"
                          referrerPolicy="no-referrer"
                          onError={handleImageError}
                        />
                      </div>
                      <div className="flex-1 py-1">
                        <h4 className="text-sm font-bold line-clamp-2 group-hover:text-primary transition-colors">
                          {m.name}
                        </h4>
                        <p className="text-xs text-text-muted mt-1">
                          {m.year} • {movie.category?.[0]?.name || 'Phim'}
                        </p>
                      </div>
                    </Link>
                  ))
                ) : (
                  [1, 2, 3].map((i) => (
                    <div key={i} className="flex gap-3 animate-pulse">
                      <div className="w-24 aspect-[2/3] bg-surface rounded-lg shrink-0" />
                      <div className="flex-1 py-1 space-y-2">
                        <div className="h-4 bg-surface rounded w-full" />
                        <div className="h-3 bg-surface rounded w-1/2" />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  </div>
);
}
