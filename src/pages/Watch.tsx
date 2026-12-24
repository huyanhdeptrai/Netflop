import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { fetchMovieDetail, MovieDetail, cn, Movie, getImageUrl, handleImageError, formatEpisodeDisplay, shortEpisode, DEFAULT_SERVER_LABEL, episodeKey, buildMergedEpisodes, MergedEpisode, pickEpisodeSource, serverRank } from '../services/api';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import * as motion from 'motion/react-client'; // bản không cần Proxy, TV cũ mới chạy được
import { useHistory } from '../services/HistoryContext';
import { IS_TV } from '../tv/detect';
import TvPlayerButton from '../tv/TvPlayerButton';
import TvVideo from '../tv/TvVideo';
import CommentSection from '../components/CommentSection';
import EpisodeGrid from '../components/EpisodeGrid';
import { fetchRelatedMovies } from '../services/related';
import { useTitle } from '../hooks/useTitle';
import NotFoundPage from './NotFoundPage';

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
  // TV: link phim gốc không phát được thì quay về trình phát nhúng
  const [failedStream, setFailedStream] = useState('');
  const realTimeRef = useRef(false);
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

  // Chọn server cho một tập: server đang xem → cùng nguồn → Chính thất → VF3 → Hiền Hồ
  const pickSource = (item: MergedEpisode) => pickEpisodeSource(item, servers, svIndex);
  const episodeLink = (item: MergedEpisode) => {
    const src = pickSource(item);
    return `/watch/${movie?.slug}?ep=${src.ep.slug}&sv=${src.svIdx}`;
  };
  const hasCurrentEp = (idx: number) => !!currentMerged?.sources.some(s => s.svIdx === idx);

  const nextMerged = currentMergedIndex !== -1 ? mergedEpisodes[currentMergedIndex + 1] : undefined;
  const prevMerged = currentMergedIndex > 0 ? mergedEpisodes[currentMergedIndex - 1] : undefined;
  const isSeries = movie?.type === 'series' || mergedEpisodes.length > 1;
  const showNextButton = isSeries && nextMerged;
  useTitle(movie && currentEpisode ? `${isSeries ? `${formatEpisodeDisplay(currentEpisode.name)} - ` : ''}${movie.name}` : undefined);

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
    // Bấm đổi nhanh nhiều lần: bỏ kết quả của lần bấm cũ về muộn, không cho ghi đè lần mới
    let cancelled = false;
    const loadDetail = async () => {
      if (!slug) return;
      // Chỉ hiện skeleton khi đổi phim, đổi tập/server thì không nháy lại cả trang
      const isNewMovie = loadedSlugRef.current !== slug;
      if (isNewMovie) setLoading(true);
      try {
        const data = await fetchMovieDetail(slug);
        if (cancelled) return;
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

          // Thứ tự thử: server trên URL → cùng nguồn → Chính thất → VF3 → Hiền Hồ
          const rank = (i: number) => serverRank(allServers, requestedIdx, i);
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

        }
      } catch (error) {
        console.error('Failed to fetch movie detail:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadDetail();
    return () => { cancelled = true; };
  }, [slug, currentEpSlug, currentSvIndex]);

  // Phim đề xuất chỉ tải lại khi đổi phim, đổi tập / server thì giữ nguyên
  useEffect(() => {
    setRelatedMovies([]);
    if (!movie) return;
    let cancelled = false;
    fetchRelatedMovies(movie, 8).then((items) => !cancelled && setRelatedMovies(items));
    return () => { cancelled = true; };
  }, [movie?._id]);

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
      // Trình phát riêng trên TV báo giờ thật; trình phát nhúng thì ước lượng 5s mỗi 5s
      if (!realTimeRef.current) progressRef.current += 5;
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

  if (!movie || !currentEpisode) return <NotFoundPage message="Phim này chưa có tập nào để xem." />;

  const embedUrl = currentEpisode.link_embed;
  const finalUrl = timeParam 
    ? `${embedUrl}${embedUrl.includes('?') ? '&' : '?'}t=${timeParam}` 
    : embedUrl;
  const streamUrl = currentEpisode.link_m3u8;
  const useTvVideo = IS_TV && !!streamUrl && failedStream !== streamUrl;
  realTimeRef.current = useTvVideo;

  return (
    <div className="pb-20">
      <div className="max-w-7xl mx-auto px-0 sm:px-4 pt-16 sm:pt-24">
        {/* Breadcrumb - Hidden on very small screens */}
        <div className="hidden sm:flex items-center gap-2 text-xs text-text-muted mb-6 px-4 sm:px-0">
          <Link to="/" className="hover:text-primary">Trang chủ</Link>
          <ChevronRight size={12} />
          <Link to={`/movie/${movie.slug}`} className="hover:text-primary">{movie.name}</Link>
          <ChevronRight size={12} />
          <span className="text-white">{formatEpisodeDisplay(currentEpisode.name)}</span>
        </div>

        {/* Player Container */}
        <div className="bg-black sm:rounded-2xl overflow-hidden mb-4 sm:mb-6">
          <div className="aspect-video relative group nf-player">
            {/* key theo link: đổi server/định dạng là tạo iframe mới hẳn,
                tránh trình duyệt/trang player giữ lại video cũ khi chỉ đổi src */}
            {useTvVideo ? (
              <TvVideo
                key={streamUrl}
                src={streamUrl}
                start={progressRef.current}
                onTime={(s) => { progressRef.current = s; }}
                onFail={() => setFailedStream(streamUrl)}
              />
            ) : (
              <iframe
                key={finalUrl}
                src={finalUrl}
                className="w-full h-full"
                allowFullScreen
                // Cho phép toàn màn hình / hình-trong-hình / tự phát trên điện thoại
                allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                frameBorder="0"
              />
            )}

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
                    className="flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5 bg-black/80 rounded-lg text-white font-bold text-xs sm:text-sm transition-colors hover:bg-primary"
                  >
                    Tập tiếp theo
                    <ChevronRight size={16} />
                  </Link>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="px-4 sm:px-0">
          {IS_TV && <TvPlayerButton key={`${currentEpisode.slug}-${svIndex}`} />}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-black">{movie.name}</h1>
              <p className="text-text-muted text-sm sm:text-base mt-1">
                {isSeries ? formatEpisodeDisplay(currentEpisode.name) : movie.origin_name}
              </p>
            </div>

            {/* Chuyển tập ngay dưới khung phim */}
            {isSeries && (prevMerged || nextMerged) && (
              <div className="flex items-center gap-2 shrink-0">
                {([[prevMerged, 'Tập trước'], [nextMerged, 'Tập sau']] as const).map(([item, label], i) =>
                  item ? (
                    <Link
                      key={label}
                      to={episodeLink(item)}
                      className="flex items-center gap-1 px-3 py-2 rounded-lg text-xs sm:text-sm font-bold bg-white/10 hover:bg-primary transition-colors whitespace-nowrap"
                    >
                      {i === 0 && <ChevronLeft size={16} />}
                      {label}
                      {i === 1 && <ChevronRight size={16} />}
                    </Link>
                  ) : null
                )}
              </div>
            )}

          </div>

          <div className="flex flex-wrap items-center gap-x-8 gap-y-3 pb-6 mb-6 sm:mb-8 border-b border-white/10">

            {/* 1. Chọn Server (Chính thất / VF3 / Hiền Hồ) */}
            <div className="flex flex-wrap items-center gap-2 max-w-full">
              <span className="text-text-muted text-sm mr-1">Server</span>
              <div className="flex flex-wrap gap-1.5">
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
                        className="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold border whitespace-nowrap bg-surface border-white/5 text-text-muted/40 cursor-not-allowed line-through decoration-white/20"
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
                        "px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all border whitespace-nowrap",
                        isGroupActive
                          ? "bg-white/15 border-white/50 text-white"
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
              <div className="flex flex-wrap items-center gap-2 max-w-full">
                <span className="text-text-muted text-sm mr-1">Định dạng</span>
                <div className="flex flex-wrap gap-1.5">
                  {availableVersionsInGroup.map(({ srv, idx }) => {
                    const src = currentMerged?.sources.find(s => s.svIdx === idx);
                    if (!src && svIndex !== idx) {
                      return (
                        <span
                          key={idx}
                          title={`Định dạng này chưa có ${formatEpisodeDisplay(currentEpisode.name).toLowerCase()}`}
                          className="px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold border whitespace-nowrap bg-surface border-white/5 text-text-muted/40 cursor-not-allowed line-through decoration-white/20"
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
                        "px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all border whitespace-nowrap",
                        svIndex === idx
                          ? "bg-white/15 border-white/50 text-white"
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
            <div className="lg:col-span-2 space-y-10">
              {/* Episode Selection */}
              <section>
                <h2 className="text-lg font-bold mb-4">Danh sách tập</h2>
                <EpisodeGrid items={mergedEpisodes} currentKey={currentKey} hrefOf={episodeLink} compact />
              </section>

            {/* Comments Section */}
            <CommentSection movieId={movie._id} />
          </div>

          {/* Sidebar */}
          <div className="space-y-8">
            <section>
              <h2 className="text-lg font-bold mb-4">Thông tin phim</h2>
              <div className="space-y-2.5 text-sm">
                {([
                  ['Năm', movie.year || ''],
                  ['Quốc gia', movie.country?.[0]?.name],
                  ['Chất lượng', movie.quality],
                  ['Ngôn ngữ', movie.lang],
                ] as const).map(([label, value]) => value ? (
                  <div key={label} className="flex justify-between gap-4">
                    <span className="text-text-muted">{label}</span>
                    <span className="text-right">{value}</span>
                  </div>
                ) : null)}
              </div>
            </section>

            {/* Related Movies Section */}
            <section>
              <h2 className="text-lg font-bold mb-4">Phim đề xuất</h2>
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
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                          onError={handleImageError}
                        />
                      </div>
                      <div className="flex-1 py-1">
                        <h4 className="text-sm font-bold line-clamp-2 group-hover:text-primary transition-colors">
                          {m.name}
                        </h4>
                        <p className="text-xs text-text-muted mt-1">
                          {[m.year || null, shortEpisode(m.episode_current) || m.origin_name].filter(Boolean).join(' • ')}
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
