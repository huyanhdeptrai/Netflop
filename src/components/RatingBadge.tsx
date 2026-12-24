import React from 'react';
import { Movie, getRating } from '../services/api';

/** Điểm IMDb / TMDB thật; phim chưa đủ lượt chấm thì không hiện gì */
const RatingBadge: React.FC<{ movie: Pick<Movie, 'imdb' | 'tmdb'> }> = ({ movie }) => {
  const rating = getRating(movie);
  if (!rating) return null;
  return (
    <span
      title={`${rating.votes.toLocaleString('vi-VN')} lượt chấm trên ${rating.source}`}
    >
      {rating.source} <b className="text-white">{rating.score}</b>
    </span>
  );
};

export default RatingBadge;
