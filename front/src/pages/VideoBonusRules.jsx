import {
  calculateUpsolvingBonus,
  calculateVideoBonus,
  OFFICIAL_VIDEO_BONUS_PERCENT,
  UPSOLVING_VIDEO_BONUS_PERCENT,
} from '../utils/upsolving';
import { VIDEO_SUBMISSION_FORM_URL } from '../config/videoSubmissions';

const EXAMPLE_SCORE = 400;

export default function VideoBonusRules({ upsolvingBonus }) {
  const upsolvePoints = Number.isInteger(upsolvingBonus)
    ? calculateUpsolvingBonus(EXAMPLE_SCORE, upsolvingBonus)
    : null;
  const officialVideoPoints = calculateVideoBonus(EXAMPLE_SCORE, false);
  const upsolvedVideoPoints = calculateVideoBonus(EXAMPLE_SCORE, true);

  return (
    <section
      id="soluciones-en-video"
      className="rules-section rules-section-featured card animate-fade-up"
      aria-labelledby="video-bonus-heading"
    >
      <h2 id="video-bonus-heading"><span>05</span> Bonificación por soluciones en video</h2>
      <p>
        Después de obtener Accepted (AC) en AtCoder, puedes grabar una explicación del problema
        y enviarla para revisión. El AC puede haberse obtenido durante el contest oficial o después,
        mediante upsolving. No se puede recibir esta bonificación por un problema que todavía no
        tenga una solución Accepted.
      </p>

      <h3>¿Cuántos puntos suma?</h3>
      <ul className="rules-list">
        <li>Si resolviste el problema durante el contest oficial, un video aprobado suma el {OFFICIAL_VIDEO_BONUS_PERCENT} % del puntaje original de AtCoder.</li>
        <li>Si no lo resolviste durante el contest, primero debes obtener AC mediante upsolving; el video aprobado suma un {UPSOLVING_VIDEO_BONUS_PERCENT} % adicional del puntaje original.</li>
        <li>El bono por video se cuenta dentro de los puntos UPS, aunque el problema se haya resuelto durante el contest.</li>
        <li>La bonificación por video y la de upsolving se suman por separado y se redondean al entero más cercano.</li>
      </ul>

      <div className="rules-table-wrap" role="region" aria-label="Ejemplos de bonificación por video" tabIndex="0">
        <table className="rules-table">
          <thead>
            <tr>
              <th>Situación</th>
              <th>Bonos sobre un problema de {EXAMPLE_SCORE} puntos</th>
              <th>Puntaje de desempeño del problema</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>AC durante el contest + video aprobado</td>
              <td>Video: {officialVideoPoints} puntos ({OFFICIAL_VIDEO_BONUS_PERCENT} %)</td>
              <td>{EXAMPLE_SCORE + officialVideoPoints} puntos</td>
            </tr>
            <tr>
              <td>AC mediante upsolving + video aprobado</td>
              <td>
                Upsolving: {upsolvePoints ?? 'bono vigente'} + video: {upsolvedVideoPoints}
                {' '}puntos ({UPSOLVING_VIDEO_BONUS_PERCENT} %)
              </td>
              <td>
                {upsolvePoints === null
                  ? 'Depende del bono de upsolving vigente'
                  : `${upsolvePoints + upsolvedVideoPoints} puntos`}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="table-note">
        Ejemplo con puntaje original de 400. En la temporada actual el upsolving aporta{' '}
        {Number.isInteger(upsolvingBonus) ? `${upsolvingBonus} %` : 'el porcentaje configurado'}
        {' '}y el video aporta el bono adicional indicado. Estos puntos aumentan el desempeño de la
        ronda, no se agregan directamente a los Puntos de la Copa.
      </p>

      <h3>Envío, revisión y publicación</h3>
      <ul className="rules-list">
        <li>Envía un formulario por cada problema que expliques e incluye el enlace del video y los datos del contest y el problema.</li>
        <li>El video puede ser público o no listado, pero debe permitir reproducción e inserción en la página.</li>
        <li>Los organizadores revisarán la explicación y el funcionamiento del video. Solo los envíos aprobados se publicarán y recibirán puntos.</li>
        <li>La bonificación se aplica una sola vez por participante y problema, aunque se envíe más de una explicación.</li>
        <li>Los videos estarán publicados durante la Copa. Al finalizar, dejarán de mostrarse en la página; cada autor conserva el control de su video original.</li>
      </ul>
      <p>
        <a href={VIDEO_SUBMISSION_FORM_URL} target="_blank" rel="noopener noreferrer">
          Enviar explicación en video ↗
        </a>
      </p>
    </section>
  );
}
