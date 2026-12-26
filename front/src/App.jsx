import './App.css';
import { useLayoutEffect, useState } from 'react';
import { Routes, Route, NavLink, useLocation } from 'react-router-dom';
import Home from './pages/Home';
import Standings from './pages/Standings';
import Rules from './pages/Rules';
import About from './pages/About';
import Registration from './pages/Registration';
import RoundDetail from './pages/RoundDetail';
import ParticipantStats from './pages/ParticipantStats';
import Videos from './pages/Videos';
import VideoDetail from './pages/VideoDetail';

function ScrollToTop() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function App() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const closeMenu = () => setIsMenuOpen(false);

  return (
    <>
      <ScrollToTop />
      <div className="scanlines"></div>
      <nav className="navbar">
        <div className="nav-container">
          <NavLink to="/" className="nav-brand" onClick={closeMenu} aria-label="Copa Takeuchi, inicio">
            <span className="nav-brand-icon" aria-hidden="true">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 5h14v6a7 7 0 0 1-14 0V5Z" />
                <path d="M9 8H6a3 3 0 0 0 0 6h4m13-6h3a3 3 0 0 1 0 6h-4" />
                <path d="M16 18v5m-3 0h6m-8 4h10" />
                <path className="nav-brand-code" d="m14 8-2 2 2 2m4-4 2 2-2 2" />
              </svg>
            </span>
            <span className="nav-brand-copy">
              <span className="nav-brand-title">
                <span className="nav-brand-kicker">Copa</span>
                <span className="nav-brand-name">Takeuchi</span>
              </span>
              <span className="nav-brand-tagline">Programación competitiva</span>
            </span>
          </NavLink>
          <button
            type="button"
            className={`nav-toggle ${isMenuOpen ? 'is-open' : ''}`}
            aria-expanded={isMenuOpen}
            aria-controls="primary-navigation"
            aria-label={isMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
            onClick={() => setIsMenuOpen((open) => !open)}
          >
            <span></span>
            <span></span>
            <span></span>
          </button>
          <ul id="primary-navigation" className={`nav-links ${isMenuOpen ? 'is-open' : ''}`}>
            <li><NavLink to="/" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMenu}>Inicio</NavLink></li>
            <li><NavLink to="/standings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMenu}>Clasificación</NavLink></li>
            <li><NavLink to="/videos" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMenu}>Soluciones</NavLink></li>
            <li className="nav-rules-link"><NavLink to="/rules" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMenu}>Reglas</NavLink></li>
            <li><NavLink to="/about" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMenu}>Acerca de</NavLink></li>
            <li className="nav-registration-link"><NavLink to="/registration" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMenu}>Registro</NavLink></li>
          </ul>
        </div>
      </nav>

      <main className="main-content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/standings" element={<Standings />} />
          <Route path="/videos" element={<Videos />} />
          <Route path="/videos/:videoId" element={<VideoDetail />} />
          <Route path="/:season/rounds/:roundNumber" element={<RoundDetail />} />
          <Route path="/:season/participants/:participant" element={<ParticipantStats />} />
          <Route path="/rules" element={<Rules />} />
          <Route path="/about" element={<About />} />
          <Route path="/registration" element={<Registration />} />
        </Routes>
      </main>

      <footer>
        <p>&copy; 2026 Copa Takeuchi UNAL.</p>
      </footer>
    </>
  );
}

export default App;
