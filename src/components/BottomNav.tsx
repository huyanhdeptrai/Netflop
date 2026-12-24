import { Link, useLocation } from 'react-router-dom';
import { Heart, History, Home, Search } from 'lucide-react';
import { cn } from '../services/api';

const ITEMS = [
  { to: '/', label: 'Trang chủ', icon: Home },
  { to: '/search', label: 'Tìm kiếm', icon: Search },
  { to: '/resume', label: 'Xem tiếp', icon: History },
  { to: '/favorites', label: 'Yêu thích', icon: Heart },
];

/** Thanh điều hướng dưới màn hình, chỉ có trên điện thoại */
export default function BottomNav() {
  const { pathname } = useLocation();
  return (
    <nav
      aria-label="Điều hướng nhanh"
      className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-background/95 backdrop-blur-xl border-t border-white/10 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex">
        {ITEMS.map(({ to, label, icon: Icon }) => {
          const active = pathname === to;
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex-1 flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] font-medium transition-colors',
                active ? 'text-primary' : 'text-text-muted'
              )}
            >
              <Icon size={21} className={cn(active && to === '/favorites' && 'fill-primary')} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
