import React from 'react';
import { Star, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Movie, getImageUrl, getRating, handleImageError, shortEpisode, audioBadge, cn } from '../services/api';

interface MovieCardProps {
  movie: Movie;
  onRemove?: (e: React.MouseEvent) => void;
  /** Thẻ ngang 16:9 thay cho poster dọc */
  wide?: boolean;
}

const MovieCard: React.FC<MovieCardProps> = ({ movie, onRemove, wide }) => {
  const audio = audioBadge(movie.lang);
  const episode = shortEpisode(movie.episode_current);
  const rating = getRating(movie);

  return (
    <Link to={`/movie/${movie.slug}`} className="block relative group cursor-pointer">
      <div className={cn('relative overflow-hidden rounded-xl bg-surface', wide ? 'aspect-video' : 'aspect-[2/3]')}>
        <img
          src={getImageUrl(wide ? movie.thumb_url || movie.poster_url : movie.poster_url)}
          alt={movie.name}
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={handleImageError}
        />

        {audio && (
          <span className="absolute top-2 left-2 bg-primary text-white text-[10px] font-bold px-1.5 py-0.5 rounded pointer-events-none">
            {audio}
          </span>
        )}

        {(episode || rating) && (
          <div className="absolute inset-x-0 bottom-0 px-2 pb-2 pt-8 bg-gradient-to-t from-black/85 to-transparent flex items-center justify-between gap-2 text-[11px] font-bold text-white pointer-events-none">
            <span className="truncate">{episode}</span>
            {rating && (
              <span className="flex items-center gap-1 shrink-0">
                <Star size={11} className="text-yellow-500 fill-yellow-500" />
                {rating.score}
              </span>
            )}
          </div>
        )}

        {/* Viền mảnh cho poster nền tối không bị chìm vào trang, rê chuột thì thành hồng */}
        <div className="absolute inset-0 rounded-xl border border-white/10 group-hover:border-primary transition-colors pointer-events-none" />

        {onRemove && (
          <button
            onClick={onRemove}
            aria-label={`Bỏ ${movie.name} khỏi danh sách`}
            className="absolute top-2 right-2 w-8 h-8 bg-black/70 rounded-lg flex items-center justify-center text-white hover:bg-primary transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100 touch-visible z-10"
          >
            <X size={18} />
          </button>
        )}
      </div>

      <h3 className="mt-2.5 text-sm font-bold truncate group-hover:text-primary transition-colors">{movie.name}</h3>
      <p className="text-xs text-text-muted mt-0.5 truncate">
        {[movie.year || null, movie.origin_name].filter(Boolean).join(' • ')}
      </p>
    </Link>
  );
};

export default MovieCard;
