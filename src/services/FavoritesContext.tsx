import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Movie } from './api';
import { AnimatePresence } from 'motion/react';
import * as motion from 'motion/react-client'; // bản không cần Proxy, TV cũ mới chạy được

interface FavoritesContextType {
  favorites: Movie[];
  toggleFavorite: (movie: Movie) => void;
  isFavorite: (movieId: string) => boolean;
}

const FavoritesContext = createContext<FavoritesContextType | undefined>(undefined);

export const useFavorites = () => {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error('useFavorites must be used within a FavoritesProvider');
  }
  return context;
};

interface Toast {
  id: string;
  message: string;
  type: 'add' | 'remove';
}

/** Bỏ danh sách tập, mô tả...: anime dài cả nghìn tập lưu vào sẽ làm đầy localStorage */
const slim = (m: Movie): Movie => ({
  _id: m._id,
  name: m.name,
  slug: m.slug,
  origin_name: m.origin_name,
  poster_url: m.poster_url,
  thumb_url: m.thumb_url,
  year: m.year,
  modified: m.modified,
  type: m.type,
  lang: m.lang,
  quality: m.quality,
  episode_current: m.episode_current,
  tmdb: m.tmdb,
  imdb: m.imdb,
  source: m.source,
});

export const FavoritesProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [favorites, setFavorites] = useState<Movie[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem('netflop_favorites') || '[]');
      return Array.isArray(parsed) ? parsed.map(slim) : [];
    } catch {
      return [];
    }
  });

  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem('netflop_favorites', JSON.stringify(favorites));
    } catch (err) {
      console.warn('Không lưu được danh sách yêu thích:', err);
    }
  }, [favorites]);

  const addToast = (message: string, type: 'add' | 'remove') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  };

  const toggleFavorite = (movie: Movie) => {
    const exists = favorites.find((f) => f._id === movie._id);
    if (exists) {
      setFavorites((prev) => prev.filter((f) => f._id !== movie._id));
      addToast(`Đã xóa ${movie.name} khỏi Danh sách Yêu thích.`, 'remove');
    } else {
      setFavorites((prev) => [...prev, slim(movie)]);
      addToast(`💖 Đã thêm ${movie.name} vào Danh sách Yêu thích.`, 'add');
    }
  };

  const isFavorite = (movieId: string) => {
    return favorites.some((f) => f._id === movieId);
  };

  return (
    <FavoritesContext.Provider value={{ favorites, toggleFavorite, isFavorite }}>
      {children}
      {/* Toast Container */}
      <div className="fixed bottom-24 sm:bottom-8 left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-3 items-center pointer-events-none">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 50, scale: 0.8 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.2 } }}
              className="bg-surface border border-white/10 px-5 py-3 rounded-2xl shadow-2xl w-max max-w-[88vw] flex items-center gap-3 pointer-events-auto"
            >
              <span className="text-sm font-medium text-white">
                {toast.message}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </FavoritesContext.Provider>
  );
};
