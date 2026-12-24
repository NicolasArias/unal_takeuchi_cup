import './Rules.css';
import { useEffect } from 'react';
import ScoringSimulation from '../components/ScoringSimulation';
import DivisionEligibilityStatus from '../components/DivisionEligibilityStatus';
import VideoBonusRules from './VideoBonusRules';
import useCurrentUpsolvingBonus from '../hooks/useCurrentUpsolvingBonus';
import { calculateUpsolvingBonus } from '../utils/upsolving';

const upsolvingExample = [
  ["A", 100],
  ["B", 200],
  ["C", 300],
  ["D", 400],
  ["E", 450],
  ["F", 525],
  ["G", 600],
];

const positionPoints = [
  ["1.º", "25"],
  ["2.º", "20"],
  ["3.º", "17"],
  ["4.º", "14"],
  ["5.º", "12"],
  ["6.º", "10"],
  ["7.º", "9"],
  ["8.º", "8"],
  ["9.º", "7"],
  ["10.º", "6"],
  ["11.º al 15.º", "4"],
  ["16.º al 20.º", "2"],
  ["21.º en adelante", "1"],
];

export default function Rules() {
  const {
    upsolvingBonus,
    divisionEligibility,
    isLoading: bonusLoading,
    error: bonusError,
  } = useCurrentUpsolvingBonus();
  const hasUpsolvingBonus = Number.isInteger(upsolvingBonus);

  useEffect(() => {
    const scrollToSection = () => {
      const sectionId = decodeURIComponent(window.location.hash.slice(1));
      if (!sectionId) {
        return;
      }

      const section = document.getElementById(sectionId);

      if (section) {
        section.scrollIntoView({ block: 'start' });
      }
    };

    scrollToSection();
    window.addEventListener('hashchange', scrollToSection);

    return () => window.removeEventListener('hashchange', scrollToSection);
  }, []);

  return (
    <>
      <header className="page-header animate-fade-in">
        <h1 className="page-title animate-flicker">Reglamento</h1>
        <p className="page-subtitle">Copa Takeuchi — Vacacional Fin de Año 2026</p>
      </header>

      <div className="rules-layout">
        {!hasUpsolvingBonus && <p role={bonusError ? 'alert' : 'status'}>{bonusError ? `No se pudo cargar la bonificación vigente: ${bonusError}` : bonusLoading ? 'Cargando la bonificación vigente...' : 'No hay una bonificación configurada para la temporada actual.'}</p>}
        <aside className="rules-highlights card animate-fade-up" aria-label="Datos destacados del reglamento">
          <h2>Datos destacados</h2>
          <div className="highlight-grid">
            <div>
              <strong>Inicio</strong>
              <span>20 dic. 2026</span>
            </div>
            <div>
              <strong>Rondas</strong>
              <span>8 semanales</span>
            </div>
            <div>
              <strong>Upsolving</strong>
              <span>{hasUpsolvingBonus ? `Bonificación ${upsolvingBonus}%` : 'Bonificación vigente'}</span>
            </div>
            <div>
              <strong>Premiación</strong>
              <span>Hasta 4 categorías</span>
            </div>
          </div>
        </aside>

        <section id="informacion-general" className="rules-section card animate-fade-up" aria-labelledby="general-heading">
          <h2 id="general-heading"><span>01</span> Información general</h2>
          <ul className="rules-list">
            <li>La Copa Takeuchi es una competencia individual de programación competitiva organizada por la comunidad de programación competitiva de la Universidad Nacional de Colombia.</li>
            <li>Esta edición se denomina <strong>Copa Takeuchi — Vacacional Fin de Año 2026</strong>.</li>
            <li>Está compuesta por 8 rondas semanales, con inicio el domingo 20 de diciembre de 2026.</li>
            <li>Los contests se desarrollan principalmente como AtCoder Beginner Contests (ABC) en la plataforma AtCoder.</li>
            <li>La participación está abierta a cualquier integrante de la comunidad, sin importar su afiliación a la UNAL u otra institución.</li>
            <li>Los participantes compiten en rankings independientes según su categoría.</li>
            <li>Cada participante debe tener una cuenta de AtCoder y registrarse mediante el{" "}
              <a href="https://docs.google.com/forms/d/e/1FAIpQLSdv7E_-GNUExebJrUGYBQpDS_mr-mMCMZbHHyC79KfEV3C4WA/viewform?usp=header" target="_blank" rel="noopener noreferrer">
                formulario oficial
              </a>.
            </li>
            <li>El registro debe incluir el nombre de usuario de AtCoder y un correo electrónico de contacto válido.</li>
            <li>Durante toda la Copa, cada participante debe utilizar una única cuenta de AtCoder.</li>
          </ul>
        </section>

        <section id="categorias-divisiones" className="rules-section card animate-fade-up" aria-labelledby="categories-heading">
          <h2 id="categories-heading"><span>02</span> Categorías y divisiones</h2>
          <p>La Copa puede tener hasta cuatro rankings con premiación propia: División 1, División 2, Mujeres División 1 y Mujeres División 2. Puede participar cualquier persona de la comunidad colombiana de programación competitiva, sin importar su universidad, institución o afiliación. En las divisiones generales, la experiencia en competencias regionales determina cuál corresponde a cada participante.</p>

          <h3 id="division-1">División 1 — Avanzados</h3>
          <p>Dirigida a participantes que hayan participado en al menos dos competencias regionales de programación competitiva.</p>
          <DivisionEligibilityStatus eligibility={divisionEligibility?.['division-1']} isLoading={bonusLoading} />

          <h3 id="categoria-mujeres-division-1">Mujeres División 1</h3>
          <p>Dirigida a mujeres que cumplan los requisitos de División 1: haber participado en al menos dos competencias regionales de programación competitiva.</p>
          <DivisionEligibilityStatus eligibility={divisionEligibility?.['division-1-women']} isLoading={bonusLoading} />
          <ul className="rules-list">
            <li>Las participantes compiten simultáneamente en el ranking general de División 1 y en el ranking de Mujeres División 1.</li>
            <li>Cada ranking acumula sus propios Puntos de la Copa, calculados de forma independiente.</li>
            <li>Una participante puede obtener premios en ambas categorías.</li>
          </ul>

          <hr className="rules-divider" />

          <h3 id="division-2">División 2 — Principiantes e intermedios</h3>
          <p>Dirigida a participantes principiantes e intermedios que no hayan participado en ninguna competencia regional de programación competitiva o que hayan participado en una sola.</p>
          <DivisionEligibilityStatus eligibility={divisionEligibility?.['division-2']} isLoading={bonusLoading} />

          <h3 id="categoria-mujeres">Mujeres División 2</h3>
          <p>Dirigida a mujeres que cumplan los requisitos de División 2: ser principiantes o intermedias y no haber participado en ninguna competencia regional de programación competitiva o haber participado en una sola.</p>
          <DivisionEligibilityStatus eligibility={divisionEligibility?.['division-2-women']} isLoading={bonusLoading} />
          <ul className="rules-list">
            <li>Las participantes compiten simultáneamente en el ranking general de División 2 y en el ranking de Mujeres División 2.</li>
            <li>Cada ranking acumula sus propios Puntos de la Copa, calculados de forma independiente.</li>
            <li>Una participante puede obtener premios en ambas categorías.</li>
          </ul>

          <p>El mínimo de 3 personas inscritas se aplica de forma independiente a cada división general y de mujeres. Las divisiones que no lo alcancen no se procesan ni aparecen en las clasificaciones; las inscripciones siguen abiertas y podrán abrirse al llegar al mínimo.</p>
        </section>

        <section id="desarrollo-contests" className="rules-section card animate-fade-up" aria-labelledby="contests-heading">
          <h2 id="contests-heading"><span>03</span> Desarrollo de los contests</h2>
          <ul className="rules-list">
            <li>Cada ronda consiste en un contest de programación competitiva en AtCoder.</li>
            <li>Los participantes deben inscribirse al contest correspondiente utilizando su cuenta personal de AtCoder.</li>
            <li>Se pueden utilizar los lenguajes de programación admitidos por AtCoder.</li>
            <li>Durante el contest oficial, cada participante debe resolver los problemas individualmente.</li>
            <li>No está permitido recibir ayuda de terceros, consultar editoriales ni utilizar herramientas de inteligencia artificial para obtener soluciones.</li>
            <li>Se deben respetar las reglas oficiales de AtCoder.</li>
          </ul>
          <p>
            Reglas oficiales:{" "}
            <a href="https://atcoder.jp/contests/abs/rules" target="_blank" rel="noopener noreferrer">AtCoder Rules</a>
            {" · "}
            <a href="https://info.atcoder.jp/entry/llm-rules-en" target="_blank" rel="noopener noreferrer">AI-Rules</a>.
          </p>
        </section>

        <section id="upsolving" className="rules-section rules-section-featured card animate-fade-up" aria-labelledby="upsolving-heading">
          <h2 id="upsolving-heading"><span>04</span> Upsolving</h2>

          <div className="rules-callout rules-callout-important">
            <strong>Impacto en el ranking:</strong> al hacer upsolving y obtener Accepted, los participantes reciben una bonificación y pueden aumentar su puntaje de desempeño. Esto puede mejorar su posición en el ranking de la ronda y modificar los Puntos de la Copa que recibe.
          </div>

          <h3 id="periodo-upsolving">Período habilitado</h3>
          <ul className="rules-list">
            <li>Se permite realizar upsolving de problemas de cualquiera de las 8 rondas durante toda la duración de la Copa.</li>
            <li>No es necesario realizar el upsolving inmediatamente después de cada contest.</li>
            <li>Después del último contest habrá una semana adicional para resolver problemas pendientes.</li>
            <li>Al finalizar ese período se cerrará el scoreboard y no se admitirán más soluciones para efectos de puntuación.</li>
            <li>Quienes no puedan asistir a una ronda pueden resolver sus problemas posteriormente y recibir las bonificaciones correspondientes.</li>
          </ul>

          <h3 id="recursos-upsolving">Recursos permitidos</h3>
          <p>Durante el upsolving se permite consultar:</p>
          <ul className="rules-list">
            <li>Editoriales oficiales.</li>
            <li>Herramientas de inteligencia artificial como ChatGPT, Claude y Gemini.</li>
            <li>Documentación de lenguajes y bibliotecas.</li>
            <li>Otros recursos de aprendizaje.</li>
          </ul>

          <h3 id="restricciones-contest">Restricciones durante el contest oficial</h3>
          <ul className="rules-list">
            <li>No está permitido recibir ayuda de terceros para resolver los problemas.</li>
            <li>No está permitido consultar editoriales ni soluciones.</li>
            <li>No está permitido utilizar herramientas de inteligencia artificial para obtener soluciones.</li>
          </ul>

          <h3 id="objetivo-upsolving">Objetivo</h3>
          <p>El objetivo principal del upsolving es aprender y comprender los problemas, no simplemente conseguir un Accepted para obtener puntos. Todos los participantes reciben la misma bonificación por resolver un problema mediante upsolving, independientemente de las herramientas o recursos utilizados.</p>
        </section>

        <VideoBonusRules upsolvingBonus={upsolvingBonus} />

        <section id="sistema-puntuacion" className="rules-section rules-section-featured card animate-fade-up" aria-labelledby="scoring-heading">
          <h2 id="scoring-heading"><span>06</span> Sistema de puntuación: los tres conceptos fundamentales</h2>

          <h3 id="puntos-atcoder">A. Puntos de AtCoder</h3>
          <p>Son los puntos originales asignados por AtCoder a cada problema.</p>
          <ul className="rules-list">
            <li>Resolver un problema durante el contest oficial otorga el 100 % de sus Puntos de AtCoder originales.</li>
            <li>Estos puntos forman parte del puntaje de desempeño de la ronda.</li>
          </ul>

          <h3 id="bonificacion-upsolving">B. Bonificación por upsolving</h3>
          <p>Es una bonificación para los problemas que no se resolvieron durante el contest oficial y que se resuelven posteriormente.</p>
          <ul className="rules-list">
            <li>
              Cada problema resuelto mediante upsolving aporta{' '}
              {hasUpsolvingBonus
                ? `${upsolvingBonus} %`
                : 'la bonificación configurada para la temporada'}
              {' '}de su puntaje original de AtCoder.
            </li>
            <li>Se necesita obtener Accepted (AC) para recibir la bonificación.</li>
            <li>No hay penalización por intentos incorrectos ni límite de intentos durante el upsolving.</li>
            <li>Un problema resuelto durante el contest oficial no genera una bonificación adicional por upsolving.</li>
            <li>Si la bonificación produce un decimal, se redondea al entero más cercano.</li>
          </ul>

          <h3 id="puntos-copa">C. Puntos de la Copa</h3>
          <p>Son los únicos puntos que se acumulan para determinar los ganadores de la Copa.</p>
          <ul className="rules-list">
            <li>Se otorgan según la posición en el ranking de desempeño de cada ronda y categoría.</li>
            <li>Se acumulan entre las 8 rondas.</li>
            <li>No corresponden a los Puntos de AtCoder ni a las bonificaciones por upsolving o videos.</li>
          </ul>

          <div className="rules-callout rules-callout-important">
            <strong>Distinción clave:</strong> los Puntos de AtCoder y las bonificaciones por upsolving y videos no se acumulan directamente para determinar al ganador. Se usan para calcular el puntaje de desempeño, que determina una posición; esa posición define cuántos Puntos de la Copa recibe el participante.
          </div>

          <h3 id="flujo-puntuacion">Flujo completo de puntuación</h3>
          <ol className="rules-ordered-list">
            <li>Resolver problemas durante el contest y mediante upsolving.</li>
            <li>Calcular el puntaje de desempeño de la ronda.</li>
            <li>Determinar la posición en el ranking de desempeño.</li>
            <li>Asignar los Puntos de la Copa según esa posición.</li>
            <li>Acumular los Puntos de la Copa de las 8 rondas.</li>
            <li>Determinar los ganadores de cada categoría.</li>
          </ol>

          {hasUpsolvingBonus
            ? <ScoringSimulation upsolvingBonus={upsolvingBonus} />
            : <p role={bonusError ? 'alert' : 'status'}>No se puede cargar la simulación sin la bonificación de la temporada.</p>}
        </section>

        <section id="puntaje-desempeno" className="rules-section card animate-fade-up" aria-labelledby="performance-heading">
          <h2 id="performance-heading"><span>07</span> Puntaje de desempeño</h2>
          <p className="rules-formula">
            <span>Puntaje de desempeño de la ronda</span> = Puntos ATC + bonificaciones por upsolving + bonificaciones por videos
          </p>
          <p>Este puntaje se utiliza para ordenar a los participantes en el ranking de desempeño de cada categoría.</p>

          <div className="rules-table-wrap" role="region" aria-label="Tabla ilustrativa de bonificación por upsolving" tabIndex="0">
            <table className="rules-table">
              <thead>
                <tr>
                  <th>Problema</th>
                  <th>Puntaje original de AtCoder</th>
                  <th>Bonificación por upsolving</th>
                </tr>
              </thead>
              <tbody>
                {upsolvingExample.map(([problem, original]) => (
                  <tr key={problem}>
                    <td>{problem}</td>
                    <td>{original}</td>
                    <td>{hasUpsolvingBonus ? calculateUpsolvingBonus(original, upsolvingBonus) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="table-note">Valores de ejemplo. Siempre se utiliza el puntaje real de cada problema en el contest correspondiente.</p>
        </section>

        <section id="ranking-ronda" className="rules-section card animate-fade-up" aria-labelledby="round-ranking-heading">
          <h2 id="round-ranking-heading"><span>08</span> Ranking de cada ronda y criterios de desempate</h2>
          <p>Los participantes se ordenan en el ranking de desempeño usando el puntaje de desempeño de la ronda.</p>

          <h3>Desempates dentro de una ronda</h3>
          <ol className="rules-ordered-list">
            <li>Mayor puntaje de desempeño de la ronda.</li>
            <li>Mejor posición en el ranking oficial de AtCoder, cuando esté disponible.</li>
            <li>Si ambos no tienen ranking oficial, queda primero quien haya resuelto antes su último problema. Se toma la primera submission Accepted de ese problema.</li>
          </ol>
          <p>Los intentos incorrectos no afectan los desempates. El tiempo de upsolving solo se usa en el último criterio.</p>
          <div className="rules-callout">El ranking de cada ronda es provisional hasta el cierre definitivo del período de upsolving.</div>
        </section>

        <section id="puntos-copa-posicion" className="rules-section rules-section-featured card animate-fade-up" aria-labelledby="cup-points-heading">
          <h2 id="cup-points-heading"><span>09</span> Puntos de la Copa por posición</h2>
          <p>Los participantes reciben Puntos de la Copa según su posición en el ranking de desempeño final de cada ronda.</p>

          <div className="rules-table-wrap" role="region" aria-label="Distribución de Puntos de la Copa por posición" tabIndex="0">
            <table className="rules-table">
              <thead>
                <tr>
                  <th>Posición</th>
                  <th>Puntos de la Copa</th>
                </tr>
              </thead>
              <tbody>
                {positionPoints.map(([position, points]) => (
                  <tr key={position}>
                    <td>{position}</td>
                    <td>{points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3>Condición para recibir al menos un punto</h3>
          <ul className="rules-list">
            <li>Haber realizado al menos una submission durante el contest oficial, o</li>
            <li>Haber resuelto al menos un problema mediante upsolving.</li>
          </ul>
          <p>Los participantes sin ninguna actividad no reciben Puntos de la Copa por esa ronda.</p>
          <p>La distribución se aplica de forma independiente en cada categoría.</p>
        </section>

        <section id="actualizacion-ranking" className="rules-section card animate-fade-up" aria-labelledby="update-heading">
          <h2 id="update-heading"><span>10</span> Actualización automática del ranking</h2>
          <ul className="rules-list">
            <li>Una herramienta automática consulta y actualiza los resultados cada hora.</li>
            <li>En cada actualización se revisan los problemas resueltos durante el contest oficial, los aceptados mediante upsolving y los videos aprobados.</li>
            <li>Se recalcula el puntaje de desempeño de cada participante.</li>
            <li>Se actualiza el ranking de desempeño de cada categoría.</li>
            <li>Se recalculan los Puntos de la Copa según las nuevas posiciones.</li>
          </ul>
          <div className="rules-callout rules-callout-important">
            <strong>Las actualizaciones reemplazan la asignación anterior:</strong> los participantes no reciben Puntos de la Copa adicionales por cada actualización.
          </div>
          <p>Por ejemplo, si un participante pasa del segundo puesto al primero después de realizar upsolving, su asignación se actualiza de 20 a 25 Puntos de la Copa. No conserva los 20 puntos para sumarlos a los 25.</p>
          <p>Mientras estén abiertos los períodos de upsolving y revisión de videos, los rankings y Puntos de la Copa son provisionales. Al finalizar se realizará la última actualización y los resultados quedarán definitivos.</p>
        </section>

        <section id="clasificacion-general" className="rules-section card animate-fade-up" aria-labelledby="general-ranking-heading">
          <h2 id="general-ranking-heading"><span>11</span> Clasificación general de la Copa</h2>
          <p>El ganador de cada categoría se determina por la suma de los <strong>Puntos de la Copa</strong> obtenidos en las 8 rondas.</p>
          <ul className="rules-list">
            <li>Los Puntos de AtCoder y las bonificaciones por upsolving o videos no se suman directamente al ranking general.</li>
            <li>Las participantes de Mujeres División 1 y Mujeres División 2 compiten simultáneamente en el ranking general de su división y en el ranking femenino correspondiente; los Puntos de la Copa se calculan de forma independiente según la posición en cada ranking.</li>
          </ul>

          <h3>Desempates de la clasificación general</h3>
          <ol className="rules-ordered-list">
            <li>Mayor suma de puntos oficiales obtenidos durante los contests.</li>
            <li>Mayor cantidad de primeros puestos en las rondas.</li>
          </ol>
          <div className="rules-callout">Si persiste un empate después de estos dos criterios, no existe una regla final definida. El criterio de desempate final está pendiente de decisión.</div>
        </section>

        <section id="premios" className="rules-section card animate-fade-up" aria-labelledby="awards-heading">
          <h2 id="awards-heading"><span>12</span> Premios</h2>
          <p>Se entregará un trofeo al primer lugar de cada categoría.</p>
          <ul className="rules-list">
            <li>Cada división requiere al menos 3 personas inscritas para procesar sus resultados y otorgar su premio.</li>
            <li>Si no se alcanza el mínimo, la división no aparecerá en las clasificaciones; las inscripciones seguirán abiertas y podrá abrirse cuando lo alcance.</li>
          </ul>
          <div className="rules-callout">
            Una participante puede recibir el premio de su división general y el de Mujeres División 1 o Mujeres División 2 si ocupa el primer lugar en ambos rankings y ambas divisiones alcanzan el mínimo de participación.
          </div>
        </section>

        <section id="juego-limpio" className="rules-section card animate-fade-up" aria-labelledby="fair-play-heading">
          <h2 id="fair-play-heading"><span>13</span> Juego limpio</h2>
          <ul className="rules-list">
            <li>Cada participante debe utilizar correctamente su cuenta de AtCoder.</li>
            <li>No está permitido suplantar identidades ni utilizar múltiples cuentas para obtener ventajas.</li>
            <li>Durante los contests oficiales no se permite compartir código, recibir ayuda externa ni utilizar IA para obtener soluciones.</li>
            <li>Durante el upsolving se permiten los editoriales, recursos y herramientas definidos en este reglamento.</li>
            <li>Los organizadores podrán revisar los resultados y corregir errores justificados en la asignación de puntos o clasificación.</li>
            <li>Cualquier situación no contemplada será evaluada por los organizadores.</li>
          </ul>
        </section>

        <aside className="rules-instagram card animate-fade-up" aria-label="Información de redes sociales">
          <p>
            Recuerden seguirnos en nuestro Instagram{" "}
            <a href="https://www.instagram.com/buhos_icpcun" target="_blank" rel="noopener noreferrer">
              @buhos_icpcun
            </a>{" "}
            para estar al tanto de las novedades.
          </p>
        </aside>
      </div>
    </>
  );
}
