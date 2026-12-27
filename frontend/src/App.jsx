import React, { createContext, useState, useEffect, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, NavLink, useLocation, useParams } from 'react-router-dom';
import { useJsApiLoader } from '@react-google-maps/api';
import ErrorBoundary from './components/ErrorBoundary';
import Dashboard from './pages/Dashboard';
import CourseSelect from './pages/CourseSelect';
import HoleDetail from './pages/HoleDetail';

// holeId が変わるたびに HoleDetail を完全に再マウントさせるラッパー
function HoleDetailWrapper() {
  const { holeId } = useParams();
  return <HoleDetail key={holeId} />;
}
import Rounds from './pages/Rounds';
import ManualScore from './pages/ManualScore';
import RoundMemo from './pages/RoundMemo';
import ScoreAnalysis from './pages/ScoreAnalysis';
import ShotAnalysisPage from './pages/ShotAnalysisPage';
import './styles/app.css';

// Google Maps のロード状態を共有する Context
export const GoogleMapsContext = createContext({ isLoaded: false, loadError: null });

function GoogleMapsProvider({ children }) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const hasValidKey = apiKey && apiKey !== 'YOUR_API_KEY_HERE';

  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: hasValidKey ? apiKey : '',
    id: 'google-map-script',
  });

  return (
    <GoogleMapsContext.Provider value={{ isLoaded: hasValidKey && isLoaded, loadError, hasValidKey }}>
      {children}
    </GoogleMapsContext.Provider>
  );
}

function AppContent() {
  const [navHidden, setNavHidden] = useState(false);
  const lastScrollY = useRef(0);
  const { pathname } = useLocation();

  useEffect(() => {
    const onScroll = () => {
      const currentY = window.scrollY;
      if (currentY > lastScrollY.current && currentY > 60) {
        setNavHidden(true);
      } else {
        setNavHidden(false);
      }
      lastScrollY.current = currentY;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="app">
      <nav className={`navbar${navHidden ? ' navbar--hidden' : ''}`}>
        <div className="nav-container">
          <Link to="/" className="nav-logo">Golfys</Link>
          <ul className="nav-menu">
            <li className="nav-item"><NavLink to="/" end className="nav-link">ホーム</NavLink></li>
            <li className="nav-item"><NavLink to="/manual-score" className={({ isActive }) => `nav-link${isActive || pathname.startsWith('/memo') ? ' active' : ''}`}>スコア登録</NavLink></li>
            <li className="nav-item"><NavLink to="/analysis" className="nav-link">スコア分析</NavLink></li>
            <li className="nav-item"><NavLink to="/courses" className={({ isActive }) => `nav-link${isActive || pathname.startsWith('/hole/') ? ' active' : ''}`}>コース分析</NavLink></li>
            <li className="nav-item"><NavLink to="/shot-analysis" className="nav-link">ショット分析</NavLink></li>
          </ul>
        </div>
      </nav>

      <main className="main-content">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/courses" element={<CourseSelect />} />
          <Route path="/hole/:holeId" element={<HoleDetailWrapper />} />
          <Route path="/rounds" element={<Rounds />} />
          <Route path="/rounds/:roundId" element={<Rounds />} />
          <Route path="/manual-score" element={<ManualScore />} />
          <Route path="/memo" element={<RoundMemo />} />
          <Route path="/memo/:holeId" element={<RoundMemo />} />
          <Route path="/analysis" element={<ScoreAnalysis />} />
          <Route path="/shot-analysis" element={<ShotAnalysisPage />} />
        </Routes>
      </main>

      <footer className="footer">
        <p>&copy; 2025 Golfys</p>
      </footer>
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <GoogleMapsProvider>
        <Router basename="/Golf_Analytics">
          <AppContent />
        </Router>
      </GoogleMapsProvider>
    </ErrorBoundary>
  );
}

export default App;
