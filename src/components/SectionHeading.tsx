import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

interface SectionHeadingProps {
  title: string;
  /** Có link thì hiện "Xem tất cả" */
  to?: string;
  /** Nút bấm thêm ở bên phải (vd. mũi tên cuộn hàng phim) */
  children?: React.ReactNode;
}

export default function SectionHeading({ title, to, children }: SectionHeadingProps) {
  return (
    <div className="flex items-center justify-between gap-4 mb-4 sm:mb-5">
      <h2 className="text-lg sm:text-2xl font-bold min-w-0 truncate">{title}</h2>
      <div className="flex items-center gap-3 shrink-0">
        {to && (
          <Link to={to} className="text-text-muted hover:text-primary text-sm font-medium transition-colors flex items-center gap-0.5 py-1">
            Xem tất cả <ChevronRight size={16} />
          </Link>
        )}
        {children}
      </div>
    </div>
  );
}
