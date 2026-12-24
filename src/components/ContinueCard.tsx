import React from 'react';
import { Link } from 'react-router-dom';
import { Play, X } from 'lucide-react';
import { HistoryItem, resumeUrl } from '../services/HistoryContext';
import { formatEpisodeDisplay, getImageUrl, handleImageError } from '../services/api';

/** Thẻ phim đang xem dở: bấm là vào xem tiếp luôn, đúng tập, đúng server, đúng phút */
const ContinueCard: React.FC<{ item: HistoryItem; onRemove?: () => void }> = ({ item, onRemove }) => {
  const minutesLeft = Math.max(0, Math.round((item.duration - item.currentTime) / 60));
  const status = item.isSeries
    ? formatEpisodeDisplay(item.episodeName)
    : item.progress >= 95
      ? 'Đã xem xong'
      : `Còn ${minutesLeft} phút`;

  return (
    <div className="relative group">
      <Link to={resumeUrl(item)} className="block">
        <div className="relative aspect-video overflow-hidden rounded-xl bg-surface">
          <img
            src={getImageUrl(item.thumb_url || item.poster_url)}
            alt={item.name}
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={handleImageError}
          />
          <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
            <div className="w-11 h-11 rounded-full bg-black/60 border border-white/30 group-hover:bg-primary group-hover:border-primary transition-colors flex items-center justify-center">
              <Play className="text-white fill-white ml-0.5" size={18} />
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
            <div className="h-full bg-primary" style={{ width: `${item.progress}%` }} />
          </div>
        </div>
        <h3 className="mt-2.5 text-sm font-bold truncate group-hover:text-primary transition-colors">{item.name}</h3>
        <p className="text-xs text-text-muted mt-0.5 truncate">
          {[status, item.serverName].filter(Boolean).join(' • ')}
        </p>
      </Link>
      {onRemove && (
        <button
          onClick={onRemove}
          aria-label={`Xoá ${item.name} khỏi lịch sử`}
          className="absolute top-2 right-2 w-8 h-8 bg-black/70 rounded-lg flex items-center justify-center text-white hover:bg-primary transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100 touch-visible z-10"
        >
          <X size={18} />
        </button>
      )}
    </div>
  );
};

export default ContinueCard;
