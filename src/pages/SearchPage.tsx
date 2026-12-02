import React, { useEffect, useState } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { searchMovies, Movie, cn, fetchMovies, getImageUrl, handleImageError } from '../services/api';
import MovieCard from '../components/MovieCard';
import { Search as SearchIcon, Home, Sparkles, AlertCircle } from 'lucide-react';

export default function SearchPage() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const navigate = useNavigate();
  const [input, setInput] = useState(query);
  useEffect(() => setInput(query), [query]);
  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const kw = input.trim();
    if (kw) navigate(`/search?q=${encodeURIComponent(kw)}`);
  };
  
  const [results, setResults] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [randomMovies, setRandomMovies] = useState<Movie[]>([]);

  // Đổi từ khoá thì quay về trang 1
  useEffect(() => {
    setPage(1);
  }, [query]);

  useEffect(() => {
    const loadRandom = async () => {
      try {
        const data = await fetchMovies(Math.floor(Math.random() * 5) + 1);
        setRandomMovies([...(data.items || [])].sort(() => 0.5 - Math.random()).slice(0, 6));
      } catch (err) {
        console.error(err);
      }
    };
    loadRandom();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const performSearch = async () => {
      if (!query) {
        setResults([]);
        setTotalItems(0);
        setTotalPages(1);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const data = await searchMovies(query, page);
        if (cancelled) return;
        setResults(data.data?.items || []);
        setTotalPages(data.data?.params?.pagination?.totalPages || 1);
        setTotalItems(data.data?.params?.pagination?.totalItems || 0);
      } catch (error) {
        console.error('Search failed:', error);
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    performSearch();
    window.scrollTo(0, 0);
    return () => {
      cancelled = true;
    };
  }, [query, page]);

  return (
    <div className="pt-24 pb-20 px-4 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
        <div>
          <h1 className="text-3xl font-black mb-2 text-white">{query ? 'Kết quả tìm kiếm' : 'Tìm kiếm phim'}</h1>
          {query && <p className="text-[#B3B3B3] text-sm md:text-base">
            Tìm thấy <span className="text-primary font-bold">{Math.max(totalItems, results.length)}</span> kết quả cho từ khóa "<span className="text-primary font-bold">{query}</span>"
          </p>}
        </div>

        {/* Ô tìm kiếm ngay trên trang (điện thoại không có ô tìm kiếm ở header) */}
        <form onSubmit={submitSearch} className="relative w-full md:w-80">
          <SearchIcon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            type="search"
            enterKeyHint="search"
            autoFocus={!query}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Tìm phim..."
            className="w-full bg-surface border border-white/10 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white focus:outline-none focus:border-primary transition-all"
          />
        </form>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-3 gap-y-5 sm:gap-6">
          {[...Array(12)].map((_, i) => (
            <div key={i} className="aspect-[2/3] skeleton rounded-xl" />
          ))}
        </div>
      ) : results.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-3 gap-y-5 sm:gap-6">
          {results.map((movie) => (
            <MovieCard key={movie._id} movie={movie} />
          ))}
        </div>
      ) : !query ? (
        <p className="text-text-muted text-center py-16">Gõ tên phim vào ô tìm kiếm ở trên nhé 🍿</p>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-center max-w-2xl mx-auto">
          <div className="relative mb-8">
            <div className="absolute inset-0 bg-primary/20 blur-3xl rounded-full" />
            <div className="relative bg-surface p-8 rounded-full border border-white/10 shadow-2xl">
              <AlertCircle size={80} className="text-primary animate-pulse" />
            </div>
          </div>
          
          <h2 className="text-3xl font-black mb-4 text-white tracking-tight">
            Không tìm thấy phim phù hợp
          </h2>
          
          <p className="text-text-muted text-base mb-8 leading-relaxed">
            Rất tiếc, chúng tôi không tìm thấy bộ phim nào trùng khớp với từ khóa "<span className="text-white font-semibold">{query}</span>". Bạn vui lòng kiểm tra lại chính tả hoặc thử tìm với tên tiếng Việt / tiếng Anh ngắn hơn nhé.
          </p>
          
          <div className="flex flex-wrap items-center justify-center gap-4 mb-20">
            <Link 
              to="/" 
              className="flex items-center gap-2 bg-primary hover:bg-primary-hover text-white px-8 py-3 rounded-full font-black transition-all shadow-[0_0_20px_rgba(229,9,127,0.4)] hover:scale-105 active:scale-95"
            >
              <Home size={20} />
              QUAY LẠI TRANG CHỦ
            </Link>
          </div>

          {randomMovies.length > 0 && (
            <div className="w-full pt-12 border-t border-white/5">
              <h3 className="text-xl font-bold mb-8 flex items-center justify-center gap-2">
                <span className="w-8 h-1 bg-primary rounded-full" />
                Hoặc là có một vài gợi ý ở đây xem tạm cũng được nhé
                <span className="w-8 h-1 bg-primary rounded-full" />
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
                {randomMovies.map((movie) => (
                  <Link 
                    key={movie._id} 
                    to={`/movie/${movie.slug}`}
                    className="group relative aspect-[2/3] rounded-lg overflow-hidden border border-white/5"
                  >
                    <img 
                      src={getImageUrl(movie.poster_url)} 
                      alt={movie.name} 
                      className="w-full h-full object-cover transition-transform group-hover:scale-110"
                      referrerPolicy="no-referrer"
                      onError={handleImageError}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2">
                      <p className="text-[10px] font-bold text-white line-clamp-2">{movie.name}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center mt-12 gap-2">
          {(() => {
            // Cửa sổ 5 trang quanh trang hiện tại (trước đây chỉ bấm được trang 1-5)
            const start = Math.max(1, Math.min(page - 2, totalPages - 4));
            const end = Math.min(totalPages, start + 4);
            return Array.from({ length: end - start + 1 }, (_, i) => start + i).map((p) => (
              <button
                key={p}
                onClick={() => setPage(p)}
                className={cn(
                  "w-10 h-10 rounded-lg font-bold transition-all",
                  page === p ? "bg-primary text-white" : "bg-surface hover:bg-primary/20"
                )}
              >
                {p}
              </button>
            ));
          })()}
        </div>
      )}
    </div>
  );
}
