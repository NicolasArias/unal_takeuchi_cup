import './Home.css';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { mockStandingsData } from '../data/mockStandings';
import StandingsTable from '../components/StandingsTable';

export default function Home() {
  const seasons = Object.keys(mockStandingsData).reverse();
  const [selectedSeason, setSelectedSeason] = useState(seasons[0]);
  const [selectedDivision, setSelectedDivision] = useState(null);
  const seasonData = mockStandingsData[selectedSeason];
  const divisions = [...new Set(
    seasonData
      ?.filter(row => row.division !== undefined && row.division !== null)
      .map(row => row.division)
  )].sort((a, b) => a - b);
  const hasDivisions = divisions.length > 0;
  const activeDivision = divisions.includes(selectedDivision) ? selectedDivision : divisions[0];
  const visibleData = hasDivisions
    ? seasonData.filter(row => row.division === activeDivision)
    : seasonData;
  const topCompetitors = visibleData.slice(0, 6);

  return (
    <>
      <section className="home-hero card animate-fade-in" aria-labelledby="home-heading">
        <div className="home-hero-copy">
          <p className="home-eyebrow">Una iniciativa de Búhos ICPC</p>
          <h1 id="home-heading" className="home-hero-title">
            Copa Takeuchi
            <span>Resuelve. Aprende. Avanza.</span>
          </h1>
          <p className="home-hero-description">
            La Copa Takeuchi es una competencia individual en AtCoder ABC, abierta a la comunidad
            de programación competitiva de toda Colombia. Las personas avanzadas compiten en
            División 1, sin importar su afiliación institucional.
          </p>
          <p className="home-open-note">También hay categorías para principiantes e intermedios de la UNAL y participantes externos elegibles.</p>
          <div className="home-actions animate-fade-up">
            <Link to="/registration" className="btn btn-primary">Inscríbete</Link>
            <Link to="/rules" className="btn btn-secondary">Reglamento</Link>
          </div>
        </div>

        <aside className="home-journey" aria-label="Cómo progresas en la Copa">
          <p className="home-journey-label">Tu ruta en la Copa</p>
          <ol className="home-journey-steps">
            <li><span>01</span><strong>Resuelve</strong><small>Compite en AtCoder ABC</small></li>
            <li><span>02</span><strong>Aprende</strong><small>Haz upsolving después del contest</small></li>
            <li><span>03</span><strong>Avanza</strong><small>Mejora tu posición y suma puntos de la Copa</small></li>
          </ol>
        </aside>
      </section>

      <section className="home-ranking animate-fade-up delay-300" aria-labelledby="ranking-heading">
        <div className="home-section-heading">
          <div>
            <p className="home-eyebrow">Clasificación</p>
            <h2 id="ranking-heading">Participantes destacados</h2>
            <p>Explora los seis primeros lugares por temporada y división.</p>
          </div>
          <Link to="/standings" className="home-text-link">Ver todos los resultados <span aria-hidden="true">→</span></Link>
        </div>

        <label className="home-season-control">
          <span>Temporada</span>
          <select
            value={selectedSeason}
            onChange={(event) => setSelectedSeason(event.target.value)}
            aria-label="Selecciona una temporada"
          >
            {seasons.map(season => (
              <option key={season} value={season}>{season}</option>
            ))}
          </select>
        </label>

        {hasDivisions && (
          <div className="division-tabs" role="tablist" aria-label="Divisiones">
            {divisions.map(division => (
              <button
                key={division}
                type="button"
                role="tab"
                aria-selected={activeDivision === division}
                className={`division-tab ${activeDivision === division ? 'active' : ''}`}
                onClick={() => setSelectedDivision(division)}
              >
                División {division}
              </button>
            ))}
          </div>
        )}

        {topCompetitors && topCompetitors.length > 0 ? (
          <StandingsTable rows={topCompetitors} />
        ) : (
          <div className="home-empty-state" role="status">
            <h3>Aún no hay resultados</h3>
            <p>Cuando se registren puntuaciones para esta temporada y división, aparecerán aquí.</p>
            <Link to="/registration" className="home-text-link">Anímate a participar <span aria-hidden="true">→</span></Link>
          </div>
        )}
      </section>

      <section className="home-features" aria-label="Conoce el formato de la Copa">
        <article className="home-feature card animate-fade-up">
          <span className="home-feature-index" aria-hidden="true">01 / PUNTUACIÓN</span>
          <h2>El resultado se construye ronda a ronda</h2>
          <p>
            Los problemas resueltos y el upsolving determinan tu posición en cada ronda.
            Los Puntos de la Copa que recibes por esa posición se acumulan para definir el ranking general.
          </p>
          <Link to="/rules#sistema-puntuacion" className="home-text-link">Entiende la puntuación <span aria-hidden="true">→</span></Link>
        </article>
        <article className="home-feature card animate-fade-up">
          <span className="home-feature-index" aria-hidden="true">02 / CATEGORÍAS</span>
          <h2>Encuentra tu categoría</h2>
          <p>
            Hay División 1 abierta a participantes avanzados de toda Colombia, División 2 para
            principiantes e intermedios de la UNAL, Mujeres División 1 y Mujeres División 2 como
            rankings adicionales, y Externos División 2 para participantes externos elegibles.
          </p>
          <Link to="/rules#categorias-divisiones" className="home-text-link">Conoce las categorías <span aria-hidden="true">→</span></Link>
        </article>
        <article className="home-feature card animate-fade-up">
          <span className="home-feature-index" aria-hidden="true">03 / APRENDIZAJE</span>
          <h2>Sigue aprendiendo después del contest</h2>
          <p>
            El upsolving te permite volver a los problemas pendientes, usar recursos de aprendizaje
            y obtener una bonificación según el reglamento.
          </p>
          <Link to="/rules#upsolving" className="home-text-link">Descubre cómo funciona <span aria-hidden="true">→</span></Link>
        </article>
      </section>
    </>
  );
}
