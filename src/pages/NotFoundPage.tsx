import { Link } from 'react-router-dom';
import { useTitle } from '../hooks/useTitle';

export default function NotFoundPage({ message = 'Trang này flop quá nên không còn ở đây nữa.' }: { message?: string }) {
  useTitle('Không tìm thấy');
  return (
    <div className="pt-24 pb-20 px-4 min-h-[70vh] flex flex-col items-center justify-center text-center">
      <p className="text-primary text-7xl font-black tracking-tighter mb-4">404</p>
      <h1 className="text-xl sm:text-2xl font-bold mb-8 max-w-md">{message}</h1>
      <div className="flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn-primary px-6 py-3">Về trang chủ</Link>
        <Link to="/search" className="btn-secondary px-6 py-3">Tìm phim khác</Link>
      </div>
    </div>
  );
}
