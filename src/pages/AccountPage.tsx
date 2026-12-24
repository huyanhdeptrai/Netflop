import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useFavorites } from '../services/FavoritesContext';
import { useHistory } from '../services/HistoryContext';
import { useTitle } from '../hooks/useTitle';

export default function AccountPage() {
  const { favorites } = useFavorites();
  const { history } = useHistory();
  useTitle('Tài khoản');

  const links = [
    { to: '/resume', label: 'Lịch sử xem', count: history.length },
    { to: '/favorites', label: 'Danh sách yêu thích', count: favorites.length },
  ];

  return (
    <div className="pt-24 pb-20 px-4 max-w-lg mx-auto min-h-[70vh]">
      <h1 className="text-2xl sm:text-3xl font-black mb-2">Tài khoản</h1>
      <p className="text-text-muted mb-8">
        Đăng nhập đang phát triển. Phim yêu thích và lịch sử xem hiện lưu ngay trên máy này.
      </p>
      <div className="border-t border-white/10">
        {links.map(({ to, label, count }) => (
          <Link key={to} to={to} className="flex items-center gap-4 border-b border-white/10 hover:text-primary py-4 transition-colors">
            <span className="flex-1 font-bold">{label}</span>
            <span className="text-sm text-text-muted">{count} phim</span>
            <ChevronRight size={18} className="text-text-muted shrink-0" />
          </Link>
        ))}
      </div>
    </div>
  );
}
