import './Registration.css';
import { Link } from 'react-router-dom';
import TournamentCountdown from '../components/TournamentCountdown';
import useTournamentCountdown from '../hooks/useTournamentCountdown';

const googleFormUrl = "https://docs.google.com/forms/d/e/1FAIpQLSdv7E_-GNUExebJrUGYBQpDS_mr-mMCMZbHHyC79KfEV3C4WA/viewform?usp=header";

export default function Registration() {
  const tournamentStatus = useTournamentCountdown();
  const registrationOpen = tournamentStatus.registrationOpen;
  const isCheckingCalendar = tournamentStatus.phase === 'loading';
  const registrationNote = isCheckingCalendar
    ? 'Estamos verificando el calendario del torneo.'
    : registrationOpen
      ? 'Las inscripciones estarán abiertas hasta que termine el torneo. El formulario se abrirá en una pestaña nueva.'
      : 'El torneo terminó y el registro está cerrado.';

  return (
    <>
      <header className="page-header animate-fade-in">
        <h1 className="page-title animate-flicker">Registro</h1>
        <p className="page-subtitle">
          Inscríbete a la Copa Takeuchi — Vacacional Fin de Año 2026.
          Todas las divisiones y categorías están abiertas a la comunidad, sin importar afiliación institucional.
        </p>
      </header>

      <TournamentCountdown {...tournamentStatus} />

      <div className="registration-layout">
        <section className="registration-card registration-main card animate-fade-up" aria-labelledby="registration-heading">
          <div className="registration-icon" aria-hidden="true">
            <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
          <p className="registration-eyebrow">Inscripción oficial</p>
          <h2 id="registration-heading">Reserva tu lugar en la Copa</h2>
          <p className="registration-description">
            Completa el formulario con tu usuario de AtCoder y un correo electrónico de contacto válido.
            No necesitas un correo institucional para participar.
          </p>
          {isCheckingCalendar ? (
            <button type="button" className="btn btn-primary registration-cta" disabled>
              Verificando calendario...
            </button>
          ) : registrationOpen ? (
            <a
              href={googleFormUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary registration-cta"
            >
              Abrir formulario de inscripción
              <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 3h6v6" />
                <path d="m10 14 11-11" />
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
              </svg>
            </a>
          ) : (
            <button type="button" className="btn btn-primary registration-cta" disabled>
              Inscripciones cerradas
            </button>
          )}
          <p className="registration-link-note">{registrationNote}</p>
        </section>

        <aside className="registration-card registration-details card animate-fade-up" aria-label="Requisitos para la inscripción">
          <h2>Antes de inscribirte</h2>
          <ol className="registration-checklist">
            <li>
              <span className="registration-step">1</span>
              <span><strong>Ten una cuenta de AtCoder.</strong> Usarás la misma cuenta durante toda la Copa.</span>
            </li>
            <li>
              <span className="registration-step">2</span>
              <span><strong>Recuerda tu nombre de usuario</strong> de AtCoder; lo necesitarás en el formulario.</span>
            </li>
            <li>
              <span className="registration-step">3</span>
              <span><strong>Indica un correo de contacto válido.</strong> No tiene que ser institucional.</span>
            </li>
          </ol>
          <div className="registration-open-note">
            <strong>¿No perteneces a la UNAL?</strong>
            <span>Puedes participar en cualquier división o categoría si cumples sus requisitos: División 1 es para nivel avanzado con al menos dos regionales y División 2 para nivel principiante o intermedio con máximo una regional.</span>
          </div>
          <Link className="registration-rules-link" to="/rules#categorias-divisiones">
            Consulta las categorías y el reglamento
            <span aria-hidden="true">→</span>
          </Link>
        </aside>
      </div>
    </>
  );
}
