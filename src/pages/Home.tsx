import { useEffect, useMemo, useState } from 'react';
import { fetchMovies, fetchCategoryMovies, fetchCountryMovies, getRating, Movie, cn } from '../services/api';
import Hero from '../components/Hero';
import MovieCard from '../components/MovieCard';
import MovieRow, { ScrollRow } from '../components/MovieRow';
import ContinueCard from '../components/ContinueCard';
import ChristmasList from '../components/ChristmasList';
import SectionHeading from '../components/SectionHeading';
import { useHistory } from '../services/HistoryContext';
import { useTitle } from '../hooks/useTitle';

const NEW_COUNT = 12;
const HERO_COUNT = 6;

/** Phim lên banner: điểm từ 6.5, nhiều người chấm, ưu tiên phim mới */
function pickHeroMovies(movies: Movie[]): Movie[] {
  const recent = new Date().getFullYear() - 1;
  const weight = (m: Movie) =>
    Math.log10(1 + (Number(m.tmdb?.vote_count) || 0)) + (m.year >= recent ? 1 : 0);
  const good = movies
    .filter((m) => m.thumb_url && Number(getRating(m)?.score || 0) >= 6.5)
    .sort((a, b) => weight(b) - weight(a));
  // Ngày nào không đủ phim điểm cao thì lấp bằng phim mới nhất
  return Array.from(new Set([...good, ...movies])).slice(0, HERO_COUNT);
}

export default function Home() {
  const [latest, setLatest] = useState<Movie[] | null>(null);
  const { history } = useHistory();
  useTitle();

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchMovies(1), fetchMovies(2)])
      .then(([p1, p2]) => {
        const seen = new Set<string>();
        const all = [...p1.items, ...p2.items].filter((m) => !seen.has(m.slug) && !!seen.add(m.slug));
        if (!cancelled) setLatest(all);
      })
      .catch(() => !cancelled && setLatest([]));
    return () => {
      cancelled = true;
    };
  }, []);

  const heroMovies = useMemo(() => pickHeroMovies(latest || []), [latest]);
  const newMovies = (latest || []).slice(0, NEW_COUNT);
  const shown = useMemo(() => new Set((latest || []).slice(0, NEW_COUNT).map((m) => m.slug)), [latest]);

  return (
    <div className="pb-20">
      {heroMovies.length > 0 ? (
        <Hero movies={heroMovies} />
      ) : (
        !latest && <div className="h-[78vh] min-h-[500px] max-h-[860px] skeleton" />
      )}

      <div className={cn('max-w-7xl mx-auto px-4 space-y-10 sm:space-y-14', latest?.length === 0 ? 'pt-24' : 'mt-6')}>
        {/* Chút không khí cho đêm Noel cold đơn */}
        <ChristmasList />

        {history.length > 0 && (
          <ScrollRow title="Xem tiếp" to="/resume" count={Math.min(history.length, 10)}>
            {history.slice(0, 10).map((item) => (
              <div key={item._id} className="shrink-0 snap-start w-[236px] sm:w-[284px]">
                <ContinueCard item={item} />
              </div>
            ))}
          </ScrollRow>
        )}

        {(!latest || newMovies.length > 0) && (
          <section>
            <SectionHeading title="Phim mới cập nhật" to="/category/phim-moi-cap-nhat" />
            <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-3 gap-y-5 sm:gap-x-5 sm:gap-y-7">
              {latest
                ? newMovies.map((movie) => <MovieCard key={movie._id} movie={movie} />)
                : Array.from({ length: NEW_COUNT }, (_, i) => <div key={i} className="aspect-[2/3] skeleton rounded-xl" />)}
            </div>
          </section>
        )}

        <MovieRow title="Phim bộ đang chiếu" to="/category/phim-bo-dang-chieu" load={() => fetchCategoryMovies('phim-bo-dang-chieu')} wide />
        <MovieRow title="Phim Hàn Quốc" to="/category/han-quoc" load={() => fetchCountryMovies('han-quoc')} exclude={shown} />
        <MovieRow title="Thuyết minh & lồng tiếng" to="/category/phim-thuyet-minh" load={() => fetchCategoryMovies('phim-thuyet-minh')} />
        <MovieRow title="Phim bộ nổi bật" to="/category/phim-bo" load={() => fetchCategoryMovies('phim-bo')} />
        <MovieRow title="Phim lẻ mới" to="/category/phim-le" load={() => fetchCategoryMovies('phim-le')} exclude={shown} wide />
        <MovieRow title="Hoạt hình" to="/category/hoat-hinh" load={() => fetchCategoryMovies('hoat-hinh')} />
        <MovieRow title="TV show giải trí" to="/category/tv-shows" load={() => fetchCategoryMovies('tv-shows')} />
        <MovieRow title="Phim sắp chiếu" to="/category/phim-sap-chieu" load={() => fetchCategoryMovies('phim-sap-chieu')} />
      </div>
    </div>
  );
}
