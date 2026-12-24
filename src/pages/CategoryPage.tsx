import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  fetchCategoryMovies,
  fetchGenreMovies,
  fetchCountryMovies,
  Movie,
  GENRES,
  OTHER_GENRES,
  COUNTRIES,
  OTHER_COUNTRIES,
  CATEGORIES,
} from '../services/api';
import MovieGrid from '../components/MovieGrid';
import Pagination from '../components/Pagination';
import { useTitle } from '../hooks/useTitle';

function describe(category: string) {
  const genre = [...GENRES, ...OTHER_GENRES].find((g) => g.slug === category);
  if (genre) return { title: `Phim ${genre.name}`, load: fetchGenreMovies };
  const country = [...COUNTRIES, ...OTHER_COUNTRIES].find((c) => c.slug === category);
  if (country) return { title: `Phim ${country.name}`, load: fetchCountryMovies };
  const known = CATEGORIES.find((c) => c.slug === category);
  return { title: known?.name || 'Danh mục', load: fetchCategoryMovies };
}

export default function CategoryPage() {
  const { category = '' } = useParams<{ category: string }>();
  const [searchParams] = useSearchParams();
  const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
  const [movies, setMovies] = useState<Movie[] | null>(null);
  const [totalPages, setTotalPages] = useState(1);

  const slug = category === 'moi-nhat' ? 'phim-moi-cap-nhat' : category;
  const { title, load } = describe(slug);
  useTitle(page > 1 ? `${title} - Trang ${page}` : title);

  useEffect(() => {
    let cancelled = false;
    setMovies(null);
    load(slug, page)
      .then((res) => {
        if (cancelled) return;
        setMovies(res.items);
        setTotalPages(res.pagination.totalPages);
      })
      .catch((error) => {
        console.error('Failed to fetch category movies:', error);
        if (!cancelled) setMovies([]);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, page]);

  return (
    <div className="pt-20 sm:pt-24 pb-20 px-4 max-w-7xl mx-auto min-h-[70vh]">
      <h1 className="text-2xl sm:text-3xl font-black mb-6 sm:mb-10">
        {title}
      </h1>

      {movies?.length === 0 ? (
        <p className="text-text-muted py-10">Chưa lấy được phim nào ở mục này. Thử tải lại trang hoặc chọn mục khác nhé.</p>
      ) : (
        <MovieGrid movies={movies} placeholders={24} />
      )}

      {!!movies?.length && (
        <Pagination page={page} totalPages={totalPages} hrefOf={(p) => `/category/${category}${p > 1 ? `?page=${p}` : ''}`} />
      )}
    </div>
  );
}
