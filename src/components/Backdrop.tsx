import React from 'react';
import { Movie, cn, getImageUrl, handleImageError } from '../services/api';

/**
 * Ảnh nền ngang cho màn hình rộng. Ảnh của các nguồn chỉ rộng ~780px nên không kéo full màn hình:
 * nền là chính ảnh đó làm mờ, ảnh nét đặt bên phải và mờ dần vào nền.
 */
const Backdrop: React.FC<{ movie: Movie; className?: string }> = ({ movie, className }) => {
  const src = getImageUrl(movie.thumb_url || movie.poster_url);
  return (
    <div className={cn('absolute inset-0 overflow-hidden', className)}>
      <img
        src={src}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-40"
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={handleImageError}
      />
      <img
        src={src}
        alt=""
        className="absolute right-0 top-0 h-full w-full lg:w-[72%] max-w-[1400px] object-cover object-center [mask-image:linear-gradient(to_right,transparent,black_30%)] lg:[mask-image:linear-gradient(to_right,transparent,black_35%,black_85%,transparent)]"
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={handleImageError}
      />
    </div>
  );
};

export default Backdrop;
