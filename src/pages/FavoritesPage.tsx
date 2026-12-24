import { Link } from 'react-router-dom';
import { AnimatePresence } from 'motion/react';
import * as motion from 'motion/react-client'; // bản không cần Proxy, TV cũ mới chạy được
import MovieCard from '../components/MovieCard';
import { GRID_CLASS } from '../components/MovieGrid';
import { useFavorites } from '../services/FavoritesContext';
import { useTitle } from '../hooks/useTitle';

export default function FavoritesPage() {
  const { favorites, toggleFavorite } = useFavorites();
  useTitle('Yêu thích');

  return (
    <div className="pt-20 sm:pt-24 pb-20 px-4 max-w-7xl mx-auto min-h-[70vh]">
      <div className="flex items-center justify-between gap-4 mb-6 sm:mb-10">
        <h1 className="text-2xl sm:text-3xl font-black">
          Yêu thích
        </h1>
        {favorites.length > 0 && <span className="text-text-muted text-sm font-medium shrink-0">{favorites.length} phim</span>}
      </div>

      {favorites.length > 0 ? (
        <div className={GRID_CLASS}>
          <AnimatePresence mode="popLayout">
            {/* Phim mới thả tim hiện trước */}
            {favorites.slice().reverse().map((movie) => (
              <motion.div
                key={movie._id}
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
              >
                <MovieCard
                  movie={movie}
                  onRemove={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    toggleFavorite(movie);
                  }}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <h2 className="text-xl sm:text-2xl font-bold mb-3">Chưa thả tim phim nào</h2>
          <p className="text-text-muted max-w-md mb-8">Bấm trái tim ở trang phim để lưu lại, lúc nào rảnh thì vào đây xem.</p>
          <Link to="/" className="btn-primary px-8 py-3">
            Tìm phim xem
          </Link>
        </div>
      )}
    </div>
  );
}
