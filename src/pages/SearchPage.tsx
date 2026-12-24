import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search as SearchIcon } from 'lucide-react';
import { COUNTRIES, fetchMovies, GENRES, Movie, searchMovies } from '../services/api';
import MovieGrid from '../components/MovieGrid';
import Pagination from '../components/Pagination';
import SectionHeading from '../components/SectionHeading';
import { useTitle } from '../hooks/useTitle';

const Chips: React.FC<{ title: string; items: { slug: string; name: string }[] }> = ({ title, items }) => (
  <section>
    <SectionHeading title={title} />
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <Link
          key={item.slug}
          to={`/category/${item.slug}`}
          className="px-4 py-2.5 rounded-xl bg-surface border border-white/5 text-sm font-medium hover:border-primary hover:text-primary transition-colors"
        >
          {item.name}
        </Link>
      ))}
    </div>
  </section>
);

export default function SearchPage() {
  const [searchParams] = useSearchParams();
  const query = (searchParams.get('q') || '').trim();
  const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
  const navigate = useNavigate();
  const [input, setInput] = useState(query);
  const [results, setResults] = useState<Movie[] | null>(null);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [suggestions, setSuggestions] = useState<Movie[]>([]);
  useTitle(query ? `Tìm "${query}"` : 'Tìm kiếm');

  useEffect(() => setInput(query), [query]);

  useEffect(() => {
    fetchMovies(Math.floor(Math.random() * 5) + 1).then((data) =>
      setSuggestions(data.items.slice().sort(() => 0.5 - Math.random()).slice(0, 6))
    );
  }, []);

  useEffect(() => {
    let cancelled = false;
    setResults(null);
    if (!query) return;
    searchMovies(query, page)
      .then((data) => {
        if (cancelled) return;
        setResults(data.items);
        setTotalPages(data.pagination.totalPages);
        setTotalItems(data.pagination.totalItems);
      })
      .catch((error) => {
        console.error('Search failed:', error);
        if (!cancelled) setResults([]);
      });
    return () => {
      cancelled = true;
    };
  }, [query, page]);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const kw = input.trim();
    if (kw) navigate(`/search?q=${encodeURIComponent(kw)}`);
  };

  const empty = !!query && results?.length === 0;

  return (
    <div className="pt-20 sm:pt-24 pb-20 px-4 max-w-7xl mx-auto min-h-[70vh]">
      <div className="space-y-4 mb-8 sm:mb-10">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black">{query ? `"${query}"` : 'Tìm kiếm phim'}</h1>
          {!!results?.length && (
            <p className="text-text-muted text-sm mt-1">Khoảng {Math.max(totalItems, results.length)} kết quả</p>
          )}
        </div>

        {/* Chỉ điện thoại mới cần: màn rộng hơn đã có ô tìm kiếm trên header */}
        <form onSubmit={submitSearch} className="relative w-full sm:hidden">
          <SearchIcon size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
          <input
            type="search"
            enterKeyHint="search"
            autoFocus={!query}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Tên phim tiếng Việt hoặc tiếng Anh"
            aria-label="Tìm phim"
            className="w-full bg-surface border border-white/10 rounded-xl py-3 pl-11 pr-4 text-sm text-white focus:outline-none focus:border-primary transition-colors"
          />
        </form>
      </div>

      {empty && (
        <div className="py-10 text-center max-w-xl mx-auto mb-8">
          <h2 className="text-xl sm:text-2xl font-bold mb-3">Không có phim rồi bro ơi</h2>
          <p className="text-text-muted leading-relaxed">
            Kiểm tra lại chính tả, hoặc thử tên ngắn hơn bằng tiếng Việt hay tiếng Anh. Không thì xem tạm mấy phim bên dưới cũng được.
          </p>
        </div>
      )}

      {query && !empty && (
        <>
          <MovieGrid movies={results} />
          {!!results?.length && (
            <Pagination
              page={page}
              totalPages={totalPages}
              hrefOf={(p) => `/search?q=${encodeURIComponent(query)}${p > 1 ? `&page=${p}` : ''}`}
            />
          )}
        </>
      )}

      {(!query || empty) && (
        <div className="space-y-10 sm:space-y-12">
          {suggestions.length > 0 && (
            <section>
              <SectionHeading title="Gợi ý ngẫu nhiên" />
              <MovieGrid movies={suggestions} />
            </section>
          )}
          <Chips title="Thể loại" items={GENRES} />
          <Chips title="Quốc gia" items={COUNTRIES} />
        </div>
      )}
    </div>
  );
}
