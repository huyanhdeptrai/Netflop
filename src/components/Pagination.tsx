import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../services/api';

interface PaginationProps {
  page: number;
  totalPages: number;
  hrefOf: (page: number) => string;
}

const itemClass =
  'min-w-10 h-10 px-3 rounded-lg text-sm font-bold flex items-center justify-center border transition-colors';

/** Phân trang bằng link thật: bấm Quay lại hay gửi link đều giữ đúng trang */
const Pagination: React.FC<PaginationProps> = ({ page, totalPages, hrefOf }) => {
  if (totalPages <= 1) return null;

  const pages = Array.from(new Set([1, page - 1, page, page + 1, totalPages]))
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b);

  const step = (target: number, label: string, icon: React.ReactNode) =>
    target < 1 || target > totalPages ? (
      <span aria-hidden="true" className={cn(itemClass, 'px-0 border-white/5 text-white/25')}>{icon}</span>
    ) : (
      <Link to={hrefOf(target)} aria-label={label} className={cn(itemClass, 'px-0 bg-surface border-white/5 text-white hover:border-primary')}>
        {icon}
      </Link>
    );

  return (
    <nav aria-label="Phân trang" className="flex items-center justify-center gap-1.5 sm:gap-2 mt-12">
      {step(page - 1, 'Trang trước', <ChevronLeft size={20} />)}
      {pages.map((p, i) => (
        <React.Fragment key={p}>
          {i > 0 && p - pages[i - 1] > 1 && <span className="text-text-muted">…</span>}
          <Link
            to={hrefOf(p)}
            aria-current={p === page ? 'page' : undefined}
            className={cn(itemClass, p === page ? 'bg-primary border-primary text-white' : 'bg-surface border-white/5 text-white hover:border-primary')}
          >
            {p}
          </Link>
        </React.Fragment>
      ))}
      {step(page + 1, 'Trang sau', <ChevronRight size={20} />)}
    </nav>
  );
};

export default Pagination;
