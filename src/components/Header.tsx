import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Search, Heart, User, Menu, X, History, Trash2, Loader2, ChevronRight } from 'lucide-react';
import { cn, searchMovies, Movie, getImageUrl, handleImageError, GENRES, COUNTRIES, CATEGORIES, formatEpisodeDisplay } from '../services/api';
import { resumeUrl, useHistory } from '../services/HistoryContext';
import { AnimatePresence } from 'motion/react';
import * as motion from 'motion/react-client'; // bản không cần Proxy, TV cũ mới chạy được
import { createPortal } from 'react-dom';
import Logo from './Logo';

const NAV_LINKS = [
  { to: '/category/phim-bo', label: 'Phim bộ' },
  { to: '/category/phim-le', label: 'Phim lẻ' },
  { to: '/category/hoat-hinh', label: 'Hoạt hình' },
  { to: '/category/tv-shows', label: 'TV Shows' },
];

export default function Header() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [liveResults, setLiveResults] = useState<Movie[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  // Từ khoá trang tìm kiếm đang hiện kết quả, khỏi bật gợi ý đè lên chính kết quả đó
  const searchedRef = useRef('');
  const [isMobileGenresOpen, setIsMobileGenresOpen] = useState(false);
  const [isMobileCountriesOpen, setIsMobileCountriesOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { history, removeFromHistory } = useHistory();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 0);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setIsMenuOpen(false);
    setShowDropdown(false);
    // Chọn xong trong menu xổ xuống thì đóng menu lại
    const active = document.activeElement as HTMLElement | null;
    if (active?.closest('header nav')) active.blur();
    // Ô trên header là ô tìm kiếm duy nhất ở màn rộng, nên luôn khớp với từ khoá trên link
    const q = location.pathname === '/search' ? (new URLSearchParams(location.search).get('q') || '').trim() : '';
    searchedRef.current = q;
    if (q) setSearchQuery(q);
  }, [location]);

  useEffect(() => {
    if (isMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMenuOpen]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setLiveResults([]);
      setShowDropdown(false);
      return;
    }

    // Bỏ qua kết quả của các lần gõ cũ trả về muộn (tránh hiện sai kết quả)
    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const data = await searchMovies(searchQuery.trim());
        if (cancelled) return;
        setLiveResults((data.data?.items || []).slice(0, 5));
        if (searchQuery.trim() !== searchedRef.current) setShowDropdown(true);
      } catch (err) {
        console.error('Live search failed:', err);
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
      setIsMenuOpen(false);
      setShowDropdown(false);
    }
  };

  const highlightText = (text: string, query: string) => {
    if (!query) return text;
    // Escape ký tự đặc biệt, nếu không gõ "(" hay "+" sẽ làm crash trang
    const escaped = query.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!escaped) return text;
    const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
    return parts.map((part, i) => 
      part.toLowerCase() === query.toLowerCase() 
        ? <span key={i} className="text-primary font-black">{part}</span> 
        : part
    );
  };

  const navClass = (to: string) =>
    cn(
      'hover:text-primary transition-colors whitespace-nowrap',
      location.pathname === to ? 'text-white font-bold' : 'text-white/75'
    );

  const mobileNavClass = (to: string) =>
    cn(
      'flex items-center justify-between p-3 rounded-xl font-bold transition-all',
      location.pathname === to ? 'bg-primary/10 text-primary' : 'text-text-muted hover:bg-white/5 hover:text-white'
    );

  return (
    <header className={cn(
      "fixed top-0 left-0 right-0 z-50 transition-all duration-300",
      isScrolled ? "glass h-14 sm:h-16" : "bg-transparent border-b border-transparent h-16 sm:h-20"
    )}>
      <div className="max-w-7xl mx-auto px-4 h-full flex items-center justify-between">
        <div className="flex items-center gap-5 xl:gap-8">
          <Link to="/" className="text-primary text-[26px] sm:text-3xl font-black tracking-tighter shrink-0">
            <Logo />
          </Link>
          
          <nav className="hidden lg:flex items-center gap-3.5 xl:gap-5 text-[13px] xl:text-sm font-medium">
            <Link to="/" className={cn(navClass('/'), 'hidden xl:block')}>Trang chủ</Link>
            
            {/* Phân loại Dropdown */}
            <div className="relative group py-5 cursor-pointer" tabIndex={0}>
              <span className="text-white/75 hover:text-primary transition-colors flex items-center gap-1 whitespace-nowrap">
                Phân loại
                <svg className="w-3 h-3 transition-transform group-hover:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
              </span>
              <div className="absolute top-full left-0 bg-[#1A1A1A] border border-white/10 rounded-2xl p-4 shadow-2xl hidden group-hover:block group-focus-within:block w-[340px] z-50">
                <div className="grid grid-cols-2 gap-1 text-[13px]">
                  {CATEGORIES.map(cat => (
                    <Link
                      key={cat.slug}
                      to={`/category/${cat.slug}`}
                      className="p-2 hover:bg-white/5 rounded-lg transition-colors hover:text-primary"
                    >
                      {cat.name}
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            {NAV_LINKS.map((link) => (
              <Link key={link.to} to={link.to} className={navClass(link.to)}>{link.label}</Link>
            ))}
            
            {/* Thể loại Dropdown */}
            <div className="relative group py-5 cursor-pointer" tabIndex={0}>
              <span className="text-white/75 hover:text-primary transition-colors flex items-center gap-1 whitespace-nowrap">
                Thể loại
                <svg className="w-3 h-3 transition-transform group-hover:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
              </span>
              <div className="absolute top-full left-1/2 -translate-x-1/2 bg-[#1A1A1A] border border-white/10 rounded-2xl p-4 shadow-2xl hidden group-hover:block group-focus-within:block w-[450px] z-50">
                <div className="grid grid-cols-3 gap-1 text-[13px]">
                  {GENRES.map(genre => (
                    <Link
                      key={genre.slug}
                      to={`/category/${genre.slug}`}
                      className="p-2 hover:bg-white/5 rounded-lg transition-colors hover:text-primary"
                    >
                      {genre.name}
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            {/* Quốc gia Dropdown */}
            <div className="relative group py-5 cursor-pointer" tabIndex={0}>
              <span className="text-white/75 hover:text-primary transition-colors flex items-center gap-1 whitespace-nowrap">
                Quốc gia
                <svg className="w-3 h-3 transition-transform group-hover:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
              </span>
              <div className="absolute top-full left-1/2 -translate-x-1/2 bg-[#1A1A1A] border border-white/10 rounded-2xl p-4 shadow-2xl hidden group-hover:block group-focus-within:block w-[320px] z-50">
                <div className="grid grid-cols-2 gap-1 text-[13px]">
                  {COUNTRIES.map(country => (
                    <Link
                      key={country.slug}
                      to={`/category/${country.slug}`}
                      className="p-2 hover:bg-white/5 rounded-lg transition-colors hover:text-primary"
                    >
                      {country.name}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </nav>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-2 xl:gap-3">
          {/* Điện thoại: ô tìm kiếm bị ẩn, nên có nút kính lúp dẫn tới trang tìm kiếm */}
          <Link to="/search" title="Tìm kiếm" className="sm:hidden p-2 hover:text-primary transition-colors">
            <Search size={20} />
          </Link>
          <div className="relative hidden sm:block">
            <form onSubmit={handleSearch} className="relative">
              <input
                type="text"
                placeholder="Tìm kiếm phim..."
                className="bg-[#1F1F1F] border border-white/10 rounded-full py-1.5 pl-4 pr-10 text-sm focus:outline-none focus:border-primary transition-all w-48 lg:w-40 xl:w-56"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => searchQuery.trim() && setShowDropdown(true)}
                onKeyDown={(e) => e.key === 'Escape' && setShowDropdown(false)}
              />
              <button type="submit" aria-label="Tìm kiếm" className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-primary">
                {isSearching ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
              </button>
            </form>

            {/* Live Search Dropdown */}
            <AnimatePresence>
              {showDropdown && (
                <>
                  <div 
                    className="fixed inset-0 z-[-1]" 
                    onClick={() => setShowDropdown(false)} 
                  />
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute top-full mt-2 left-0 right-0 bg-surface border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-50 min-w-[320px]"
                  >
                    <div className="p-2">
                      {liveResults.length > 0 ? (
                        <>
                          <div className="space-y-1">
                            {liveResults.map((movie) => (
                              <Link
                                key={movie._id}
                                to={`/movie/${movie.slug}`}
                                className="flex items-center gap-3 p-2 hover:bg-white/5 rounded-xl transition-colors group"
                                onClick={() => setShowDropdown(false)}
                              >
                                <div className="w-12 aspect-[2/3] rounded-lg overflow-hidden shrink-0 border border-white/5">
                                  <img 
                                    src={getImageUrl(movie.poster_url)} 
                                    alt={movie.name} 
                                    className="w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                    onError={handleImageError}
                                  />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <h4 className="text-xs font-bold truncate group-hover:text-primary transition-colors">
                                    {highlightText(movie.name, searchQuery)}
                                  </h4>
                                  <p className="text-[11px] text-text-muted mt-1 truncate">
                                    {[movie.year || null, movie.episode_current || movie.lang].filter(Boolean).join(' • ')}
                                  </p>
                                </div>
                              </Link>
                            ))}
                          </div>
                          <button
                            onClick={handleSearch}
                            className="w-full mt-2 p-2.5 text-xs font-bold text-primary hover:underline text-left truncate"
                          >
                            Xem tất cả kết quả cho "{searchQuery}"
                          </button>
                        </>
                      ) : (
                        <p className="p-3 text-sm text-text-muted">Không có phim rồi bro ơi</p>
                      )}
                    </div>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>

          <Link to="/favorites" title="Yêu thích" className="hidden sm:block p-2 hover:text-primary transition-colors">
            <Heart size={20} />
          </Link>

          <div 
            className="relative hidden sm:block"
            // Màn cảm ứng không có rê chuột: chạm thì vào thẳng trang lịch sử, không bật popup
            onMouseEnter={() => window.matchMedia('(hover: hover)').matches && setIsHistoryOpen(true)}
            onMouseLeave={() => setIsHistoryOpen(false)}
          >
            <Link 
              to="/resume"
              title="Xem tiếp"
              className="p-2 hover:text-primary transition-colors block"
            >
              <History size={20} className={cn("transition-colors", isHistoryOpen && "text-primary")} />
            </Link>

            <AnimatePresence>
              {isHistoryOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  className="absolute right-0 top-full pt-2 w-80 z-50 pointer-events-auto"
                >
                  <div className="bg-surface border border-white/10 rounded-2xl shadow-2xl overflow-hidden">
                    <div className="p-4 border-b border-white/5 flex items-center justify-between">
                      <h3 className="font-bold text-sm">Xem gần đây</h3>
                      <Link to="/resume" className="text-xs text-primary hover:underline">Xem tất cả</Link>
                    </div>
                    <div className="max-h-96 overflow-y-auto">
                      {history.length > 0 ? (
                        <div className="divide-y divide-white/5">
                          {history.slice(0, 4).map((item) => (
                            <div key={item._id} className="p-3 hover:bg-white/5 transition-colors group relative">
                              <Link to={resumeUrl(item)} className="flex gap-3">
                                <div className="w-20 aspect-video rounded-lg overflow-hidden shrink-0 relative">
                                  <img src={getImageUrl(item.thumb_url || item.poster_url)} alt={item.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" onError={handleImageError} />
                                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/40">
                                    <div className="h-full bg-primary" style={{ width: `${item.progress}%` }} />
                                  </div>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <h4 className="text-xs font-bold truncate group-hover:text-primary transition-colors">{item.name}</h4>
                                  <p className="text-[10px] text-text-muted mt-1">
                                    {item.isSeries ? (
                                      <>{formatEpisodeDisplay(item.episodeName)} {item.serverName && <span className="opacity-60">({item.serverName})</span>}</>
                                    ) : (
                                      <>{`Còn ${Math.max(0, Math.round((item.duration - item.currentTime) / 60))} phút`} {item.serverName && <span className="opacity-60">({item.serverName})</span>}</>
                                    )}
                                  </p>
                                </div>
                              </Link>
                              <button 
                                onClick={(e) => {
                                  e.preventDefault();
                                  removeFromHistory(item._id);
                                }}
                                className="absolute top-2 right-2 p-1.5 bg-black/60 rounded-md opacity-0 group-hover:opacity-100 hover:bg-primary transition-all text-white"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="p-4 text-sm text-text-muted">Chưa có lịch sử xem</p>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          
          <Link 
            to="/account"
            title="Tài khoản"
            className="hidden sm:block p-2 hover:text-primary transition-colors"
          >
            <User size={20} />
          </Link>



          <button 
            aria-label="Menu"
            className="lg:hidden p-2 hover:text-primary transition-colors"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Overlay — render ra body, vì header có backdrop-filter sẽ "nhốt" phần tử fixed bên trong */}
      {createPortal(
      <AnimatePresence>
        {isMenuOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMenuOpen(false)}
              className="fixed inset-0 bg-black/80 backdrop-blur-md z-[70] lg:hidden"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 bottom-0 h-[100dvh] w-[280px] bg-[#1F1F1F] z-[80] lg:hidden flex flex-col shadow-2xl border-l border-white/5"
            >
              <div className="p-4 flex items-center justify-between border-b border-white/5 bg-[#1F1F1F]">
                <Logo className="text-xl font-black text-primary tracking-tighter" />
                <button 
                  onClick={() => setIsMenuOpen(false)}
                  className="p-2 hover:bg-white/5 rounded-full transition-colors text-white"
                >
                  <X size={24} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-6 bg-[#1F1F1F]">
                {/* Mobile Search */}
                <div className="relative">
                  <form onSubmit={handleSearch} className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" size={18} />
                    <input
                      type="text"
                      placeholder="Tìm phim..."
                      className="w-full bg-[#141414] border border-white/10 rounded-xl py-3 pl-10 pr-4 text-sm text-white focus:outline-none focus:border-primary transition-all"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onFocus={() => searchQuery.trim() && setShowDropdown(true)}
                    />
                    {isSearching && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        <Loader2 size={18} className="animate-spin text-primary" />
                      </div>
                    )}
                  </form>

                  {/* Mobile Live Search Dropdown */}
                  <AnimatePresence>
                    {showDropdown && liveResults.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        className="absolute top-full left-0 right-0 mt-2 bg-[#141414] border border-white/10 rounded-xl shadow-2xl z-50 max-h-[50vh] overflow-y-auto"
                      >
                        <div className="p-2 space-y-1">
                          {liveResults.map((movie) => (
                            <Link
                              key={movie._id}
                              to={`/movie/${movie.slug}`}
                              onClick={() => {
                                setShowDropdown(false);
                                setIsMenuOpen(false);
                                setSearchQuery('');
                              }}
                              className="flex gap-3 p-2 hover:bg-white/5 rounded-lg transition-colors group"
                            >
                              <div className="w-12 h-16 rounded overflow-hidden shrink-0">
                                <img
                                  src={getImageUrl(movie.poster_url)}
                                  alt={movie.name}
                                  className="w-full h-full object-cover"
                                  referrerPolicy="no-referrer"
                                  onError={handleImageError}
                                />
                              </div>
                              <div className="flex-1 min-w-0 py-1 text-left">
                                <h4 className="text-sm font-bold truncate text-white group-hover:text-primary transition-colors">
                                  {highlightText(movie.name, searchQuery)}
                                </h4>
                                <p className="text-xs text-text-muted mt-1">
                                  {[movie.year || null, movie.episode_current || movie.lang || 'Phim'].filter(Boolean).join(' • ')}
                                </p>
                              </div>
                            </Link>
                          ))}
                          <button
                            onClick={handleSearch}
                            className="w-full mt-1 p-3 text-xs font-bold text-primary hover:underline text-left"
                          >
                            Xem tất cả kết quả
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <nav className="flex flex-col gap-2 text-left">
                  {[{ to: '/', label: 'Trang chủ' }, ...NAV_LINKS].map((link) => (
                    <Link key={link.to} to={link.to} className={mobileNavClass(link.to)} onClick={() => setIsMenuOpen(false)}>
                      {link.label}
                      <ChevronRight size={16} className="opacity-50" />
                    </Link>
                  ))}

                  {/* Mobile Thể loại Accordion */}
                  <div className="space-y-1">
                    <button
                      onClick={() => setIsMobileGenresOpen(!isMobileGenresOpen)}
                      className="w-full flex items-center justify-between p-3 rounded-xl font-bold transition-all text-text-muted hover:bg-white/5 hover:text-white"
                    >
                      <span>Thể loại</span>
                      <ChevronRight size={16} className={cn("transition-transform duration-300 opacity-50", isMobileGenresOpen && "rotate-90")} />
                    </button>
                    <AnimatePresence>
                      {isMobileGenresOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden bg-black/20 rounded-xl pl-3"
                        >
                          <div className="grid grid-cols-2 gap-1 p-2 text-sm">
                            {GENRES.map(genre => (
                              <Link
                                key={genre.slug}
                                to={`/category/${genre.slug}`}
                                className="px-2 py-2.5 text-text-muted hover:text-primary transition-colors text-left"
                                onClick={() => setIsMenuOpen(false)}
                              >
                                {genre.name}
                              </Link>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Mobile Quốc gia Accordion */}
                  <div className="space-y-1">
                    <button
                      onClick={() => setIsMobileCountriesOpen(!isMobileCountriesOpen)}
                      className="w-full flex items-center justify-between p-3 rounded-xl font-bold transition-all text-text-muted hover:bg-white/5 hover:text-white"
                    >
                      <span>Quốc gia</span>
                      <ChevronRight size={16} className={cn("transition-transform duration-300 opacity-50", isMobileCountriesOpen && "rotate-90")} />
                    </button>
                    <AnimatePresence>
                      {isMobileCountriesOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden bg-black/20 rounded-xl pl-3"
                        >
                          <div className="grid grid-cols-2 gap-1 p-2 text-sm">
                            {COUNTRIES.map(country => (
                              <Link
                                key={country.slug}
                                to={`/category/${country.slug}`}
                                className="px-2 py-2.5 text-text-muted hover:text-primary transition-colors text-left"
                                onClick={() => setIsMenuOpen(false)}
                              >
                                {country.name}
                              </Link>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </nav>
              </div>

              <div className="p-4 border-t border-white/5 bg-[#1F1F1F] space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  <Link 
                    to="/favorites" 
                    onClick={() => setIsMenuOpen(false)}
                    className="flex flex-col items-center gap-1 text-text-muted hover:text-primary transition-colors"
                  >
                    <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center">
                      <Heart size={20} />
                    </div>
                    <span className="text-[10px] font-bold">Yêu thích</span>
                  </Link>
                  <Link 
                    to="/resume" 
                    onClick={() => setIsMenuOpen(false)}
                    className="flex flex-col items-center gap-1 text-text-muted hover:text-primary transition-colors"
                  >
                    <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center">
                      <History size={20} />
                    </div>
                    <span className="text-[10px] font-bold">Lịch sử</span>
                  </Link>
                  <Link 
                    to="/account"
                    onClick={() => setIsMenuOpen(false)}
                    className="flex flex-col items-center gap-1 text-text-muted hover:text-primary transition-colors"
                  >
                    <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center">
                      <User size={20} />
                    </div>
                    <span className="text-[10px] font-bold">Cá nhân</span>
                  </Link>
                </div>


              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>,
        document.body
      )}
    </header>
  );
}
