import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import Home from './pages/Home';
import MovieDetails from './pages/MovieDetails';
import Watch from './pages/Watch';
import SearchPage from './pages/SearchPage';
import CategoryPage from './pages/CategoryPage';
import FavoritesPage from './pages/FavoritesPage';
import HistoryPage from './pages/HistoryPage';
import AccountPage from './pages/AccountPage';
import NotFoundPage from './pages/NotFoundPage';
import BottomNav from './components/BottomNav';
import ScrollManager from './components/ScrollManager';
import SplashScreen from './components/SplashScreen';
import Snowfall from './components/Snowfall';
import { IS_TV } from './tv/detect';

export default function App() {
  return (
    <Router>
      <ScrollManager />
      <SplashScreen />
      {/* TV chip yếu: bỏ hiệu ứng tuyết cho mượt */}
      {!IS_TV && <Snowfall />}
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/movie/:slug" element={<MovieDetails />} />
            <Route path="/watch/:slug" element={<Watch />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/category/:category" element={<CategoryPage />} />
            <Route path="/favorites" element={<FavoritesPage />} />
            <Route path="/resume" element={<HistoryPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>
        
        <Footer />
        <BottomNav />
      </div>
    </Router>
  );
}
