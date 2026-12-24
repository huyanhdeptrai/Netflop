import { Link } from 'react-router-dom';
import { AnimatePresence } from 'motion/react';
import * as motion from 'motion/react-client'; // bản không cần Proxy, TV cũ mới chạy được
import ContinueCard from '../components/ContinueCard';
import { useHistory } from '../services/HistoryContext';
import { useTitle } from '../hooks/useTitle';

export default function HistoryPage() {
  const { history, removeFromHistory, clearHistory } = useHistory();
  useTitle('Xem tiếp');

  return (
    <div className="pt-20 sm:pt-24 pb-20 px-4 max-w-7xl mx-auto min-h-[70vh]">
      <div className="flex items-center justify-between gap-4 mb-6 sm:mb-10">
        <h1 className="text-2xl sm:text-3xl font-black">
          Lịch sử xem
        </h1>
        {history.length > 0 && (
          <button
            onClick={() => {
              if (window.confirm('Bạn có chắc chắn muốn xóa toàn bộ lịch sử xem?')) clearHistory();
            }}
            className="flex items-center gap-2 text-sm text-text-muted hover:text-primary transition-colors font-bold whitespace-nowrap shrink-0 py-2"
          >
            Xóa tất cả
          </button>
        )}
      </div>

      {history.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-6 sm:gap-x-5 sm:gap-y-8">
          <AnimatePresence mode="popLayout">
            {history.map((item) => (
              <motion.div
                key={item._id}
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
              >
                <ContinueCard item={item} onRemove={() => removeFromHistory(item._id)} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <h2 className="text-xl sm:text-2xl font-bold mb-3">Chưa xem phim nào</h2>
          <p className="text-text-muted max-w-md mb-8">Phim đang xem dở sẽ nằm ở đây, bấm vào là xem tiếp đúng chỗ.</p>
          <Link to="/" className="btn-primary px-8 py-3">
            Tìm phim xem
          </Link>
        </div>
      )}
    </div>
  );
}
