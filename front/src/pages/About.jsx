import './About.css';
import { Link } from 'react-router-dom';

export default function About() {
  return (
    <>
      <header className="page-header animate-fade-in">
        <p className="about-eyebrow">Educación · Intercambio · Algoritmos</p>
        <h1 className="page-title animate-flicker">El legado detrás de la Copa</h1>
        <p className="page-subtitle">
          Una historia de educación y colaboración que continúa con la programación competitiva.
        </p>
      </header>

      <section className="about-legacy card animate-fade-up" aria-labelledby="legacy-heading">
        <div className="about-legacy-content">
          <p className="about-section-label">Homenaje al profesor Yu Takeuchi</p>
          <h2 id="legacy-heading">Un puente entre Colombia y Japón</h2>
          <p>
            Yu Takeuchi fue un matemático japonés que dedicó su vida a la educación en Colombia.
            La Copa lleva su nombre como homenaje a su legado y al intercambio de conocimiento
            entre ambos países.
          </p>
          <p className="about-legacy-note">
            Su historia nos recuerda que aprender y enseñar también conecta culturas.
          </p>
        </div>
        <div className="about-legacy-emblem" aria-hidden="true">
          <span>YT</span>
          <span>UN PUENTE DE CONOCIMIENTO</span>
        </div>
      </section>

      <section className="about-pillars" aria-label="La Copa Takeuchi en tres ideas">
        <article className="about-pillar card animate-fade-up">
          <span className="about-pillar-number" aria-hidden="true">01</span>
          <h2>Retos para pensar</h2>
          <p>
            En AtCoder, una plataforma japonesa, disputamos AtCoder Beginner Contests (ABC):
            retos para poner en práctica ideas y técnicas de programación.
          </p>
        </article>
        <article className="about-pillar card animate-fade-up">
          <span className="about-pillar-number" aria-hidden="true">02</span>
          <h2>Progreso ronda a ronda</h2>
          <p>
            La Copa se desarrolla a lo largo de varias rondas. Cada una suma una nueva oportunidad
            para competir y avanzar en el ranking de tu categoría.
          </p>
        </article>
        <article className="about-pillar card animate-fade-up">
          <span className="about-pillar-number" aria-hidden="true">03</span>
          <h2>Aprender también cuenta</h2>
          <p>
            El upsolving permite volver a los problemas después del contest, aprender de ellos
            y obtener una bonificación según el reglamento.
          </p>
        </article>
      </section>

      <section className="about-community card animate-fade-up" aria-labelledby="community-heading">
        <div>
          <p className="about-section-label">La comunidad</p>
          <h2 id="community-heading">Una competencia abierta a más personas</h2>
          <p>
            Búhos ICPC, la comunidad de programación competitiva de la Universidad Nacional de
            Colombia, impulsa la Copa para motivar e integrar a quienes se interesan por esta
            disciplina. Pueden participar integrantes de la UNAL y personas externas; cada
            categoría cuenta con su propio ranking.
          </p>
        </div>
        <div className="about-actions">
          <Link to="/rules" className="btn btn-secondary">Explorar el reglamento</Link>
          <Link to="/registration" className="btn btn-primary">Quiero participar</Link>
        </div>
      </section>

      <aside className="about-contact" aria-label="Contacto">
        <span>¿Tienes preguntas?</span>
        <a href="mailto:cpclub@unal.edu.co">Escríbenos a cpclub@unal.edu.co</a>
      </aside>
    </>
  );
}
