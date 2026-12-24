import React from 'react';
import MovieCard from './MovieCard';
import { Movie } from '../services/api';

export const GRID_CLASS = 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8';

/** Lưới poster cho các trang danh sách; chưa có phim thì hiện khung chờ */
const MovieGrid: React.FC<{ movies: Movie[] | null; placeholders?: number }> = ({ movies, placeholders = 12 }) => (
  <div className={GRID_CLASS}>
    {movies
      ? movies.map((movie) => <MovieCard key={movie._id} movie={movie} />)
      : Array.from({ length: placeholders }, (_, i) => (
          <div key={i}>
            <div className="aspect-[2/3] skeleton rounded-xl" />
            <div className="skeleton rounded h-4 w-3/4 mt-3" />
          </div>
        ))}
  </div>
);

export default MovieGrid;
