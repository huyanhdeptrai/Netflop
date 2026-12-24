import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn, MergedEpisode } from '../services/api';

const CHUNK = 50;

interface EpisodeGridProps {
  items: MergedEpisode[];
  hrefOf: (item: MergedEpisode) => string;
  /** Tập đang xem */
  currentKey?: string;
  isWatched?: (item: MergedEpisode) => boolean;
  /** Ô nhỏ hơn, cho cột hẹp ở trang xem phim */
  compact?: boolean;
}

/** Danh sách tập. Phim quá dài thì chia từng 50 tập, mở sẵn đoạn có tập đang xem */
const EpisodeGrid: React.FC<EpisodeGridProps> = ({ items, hrefOf, currentKey, isWatched, compact }) => {
  const currentIndex = currentKey ? items.findIndex((it) => it.key === currentKey) : -1;
  const currentChunk = Math.max(0, Math.floor(currentIndex / CHUNK));
  const [chunk, setChunk] = useState(currentChunk);
  useEffect(() => setChunk(currentChunk), [currentChunk]);

  const chunked = items.length > CHUNK * 1.2;
  const chunkCount = Math.ceil(items.length / CHUNK);
  const visible = chunked ? items.slice(chunk * CHUNK, (chunk + 1) * CHUNK) : items;

  return (
    <div>
      {chunked && (
        <label className="flex items-center gap-3 mb-4 text-sm text-text-muted">
          Chọn đoạn
          <select
            value={chunk}
            onChange={(e) => setChunk(Number(e.target.value))}
            className="bg-background border border-white/15 rounded-lg px-3 py-2 text-sm font-bold text-white focus:outline-none focus:border-primary"
          >
            {Array.from({ length: chunkCount }, (_, i) => {
              const part = items.slice(i * CHUNK, (i + 1) * CHUNK);
              return (
                <option key={i} value={i}>
                  Tập {part[0].label} - {part[part.length - 1].label}
                </option>
              );
            })}
          </select>
        </label>
      )}

      <div
        className={cn(
          compact ? 'grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-10 gap-2' : 'grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2 sm:gap-3'
        )}
      >
        {visible.map((item) => {
          const isCurrent = item.key === currentKey;
          return (
            <Link
              key={item.key}
              to={hrefOf(item)}
              aria-current={isCurrent ? 'true' : undefined}
              title={isWatched?.(item) ? 'Đã xem' : undefined}
              className={cn(
                'text-center rounded-lg font-bold text-sm transition-colors border px-1 truncate',
                compact ? 'py-2' : 'py-3',
                isCurrent
                  ? 'bg-primary border-primary text-white'
                  : isWatched?.(item)
                    ? 'bg-transparent border-white/5 text-white/40 hover:text-white hover:border-primary'
                    : 'bg-white/5 border-white/5 text-white hover:border-primary hover:bg-primary/20'
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
};

export default EpisodeGrid;
