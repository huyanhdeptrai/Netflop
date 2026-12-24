import { fetchCategoryMovies, fetchGenreMovies, fetchMovies, Movie, MovieDetail } from './api';

const TYPE_SLUG: Record<string, string> = {
  series: 'phim-bo',
  single: 'phim-le',
  hoathinh: 'hoat-hinh',
  tvshows: 'tv-shows',
};

/** Phim đề xuất: cùng thể loại → cùng loại phim → phim mới cập nhật */
export async function fetchRelatedMovies(movie: MovieDetail, limit = 12): Promise<Movie[]> {
  const steps = [
    () => (movie.category?.[0] ? fetchGenreMovies(movie.category[0].slug) : null),
    () => fetchCategoryMovies(TYPE_SLUG[movie.type] || 'phim-moi'),
    () => fetchMovies(1),
  ];
  for (const step of steps) {
    const items = (await step())?.items.filter((m) => m.slug !== movie.slug) || [];
    if (items.length) return items.slice(0, limit);
  }
  return [];
}
