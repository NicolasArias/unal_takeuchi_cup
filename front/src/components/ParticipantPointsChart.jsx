import { useRef, useState } from 'react';
import './ParticipantPointsChart.css';

const CHART_WIDTH = 900;
const CHART_HEIGHT = 340;
const PLOT = { left: 72, right: 72, top: 28, bottom: 56 };

function formatNumber(value) {
  return new Intl.NumberFormat('es-CO').format(value);
}

function formatDate(timestamp) {
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
  }).format(new Date(timestamp));
}

function formatTooltipDate(timestamp) {
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(timestamp));
}

function formatSignedPoints(value) {
  if (value > 0) return `+${formatNumber(value)}`;
  if (value < 0) return `−${formatNumber(Math.abs(value))}`;
  return '0';
}

function getCoordinates(points, key, maxValue) {
  const plotWidth = CHART_WIDTH - PLOT.left - PLOT.right;
  const plotHeight = CHART_HEIGHT - PLOT.top - PLOT.bottom;
  const firstTime = points[0].timestamp;
  const lastTime = points.at(-1).timestamp;
  const timeRange = lastTime - firstTime;

  return points.map((point, index) => {
    const x = timeRange === 0
      ? PLOT.left + plotWidth / 2
      : PLOT.left + ((point.timestamp - firstTime) / timeRange) * plotWidth;
    const y = PLOT.top + plotHeight - (point[key] / maxValue) * plotHeight;
    return { x, y, point, index };
  });
}

function getPath(coordinates) {
  return coordinates.map(({ x, y }, index) => (
    index === 0
      ? `M ${x.toFixed(1)} ${y.toFixed(1)}`
      : `H ${x.toFixed(1)} V ${y.toFixed(1)}`
  )).join(' ');
}

function getChangedPoints(coordinates, key) {
  return coordinates.filter(({ point, index }) => (
    index === 0 || point[key] !== coordinates[index - 1].point[key]
  ));
}

function getEventTypeLabel(type) {
  if (type === 'upsolve') return 'Upsolving';
  if (type === 'video') return 'Video explicativo';
  if (type === 'settle') return 'Fin del contest';
  if (type === 'snapshot') return 'Actualización provisional';
  return 'Inicio';
}

function getMarkerHandlers(point, showTooltip, hideTooltip) {
  return {
    onMouseEnter: event => showTooltip(point, event),
    onFocus: event => showTooltip(point, event),
    onBlur: hideTooltip,
  };
}

function ParticipantChartTooltip({ activePoint, position }) {
  if (!activePoint) return null;
  const { point } = activePoint;

  return (
    <aside
      id="participant-chart-tooltip"
      className="participant-chart-tooltip"
      role="tooltip"
      style={{ left: position.left, top: position.top }}
    >
      <div className="participant-chart-tooltip-heading">
        <strong className={`participant-chart-event-type participant-chart-event-type-${point.type}`}>
          {getEventTypeLabel(point.type)}
        </strong>
        <time dateTime={new Date(point.timestamp).toISOString()}>
          {formatTooltipDate(point.timestamp)}
        </time>
      </div>
      <p>{point.label}</p>
      <div className="participant-chart-tooltip-totals">
        <span>Copa <strong>{formatNumber(point.cupPoints)}</strong></span>
        <span>Ranking <strong>{formatNumber(point.rankPoints)}</strong></span>
      </div>
      <div className="participant-chart-tooltip-changes">
        <span>Cambio Copa: {formatSignedPoints(point.deltaCupPoints)}</span>
        <span>Cambio ranking: {formatSignedPoints(point.deltaRankPoints)}</span>
      </div>
    </aside>
  );
}

export default function ParticipantPointsChart({ points }) {
  const chartRef = useRef(null);
  const [activePoint, setActivePoint] = useState(null);
  const [tooltipPosition, setTooltipPosition] = useState({ left: 8, top: 8 });
  const [visibleSeries, setVisibleSeries] = useState({ cup: true, rank: true });

  if (points.length === 0) {
    return (
      <p className="participant-chart-empty" role="status">
        Aún no hay resultados para mostrar la evolución de puntos.
      </p>
    );
  }

  const maxCupPoints = Math.max(1, ...points.map(point => point.cupPoints));
  const maxRankPoints = Math.max(1, ...points.map(point => point.rankPoints));
  const cupCoordinates = getCoordinates(points, 'cupPoints', maxCupPoints);
  const rankCoordinates = getCoordinates(points, 'rankPoints', maxRankPoints);
  const cupChanges = getChangedPoints(cupCoordinates, 'cupPoints');
  const rankChanges = getChangedPoints(rankCoordinates, 'rankPoints');
  const plotHeight = CHART_HEIGHT - PLOT.top - PLOT.bottom;

  const showTooltip = (point, event) => {
    const bounds = chartRef.current?.getBoundingClientRect();
    if (!bounds) return;

    const tooltipWidth = Math.min(300, bounds.width - 16);
    const hasPointer = Number.isFinite(event.clientX)
      && Number.isFinite(event.clientY)
      && (event.clientX !== 0 || event.clientY !== 0);
    const pointerX = hasPointer ? event.clientX - bounds.left + 12 : bounds.width / 2;
    const pointerY = hasPointer ? event.clientY - bounds.top + 12 : bounds.height / 2;
    setTooltipPosition({
      left: Math.min(Math.max(8, pointerX), Math.max(8, bounds.width - tooltipWidth - 8)),
      top: Math.min(Math.max(8, pointerY), Math.max(8, bounds.height - 155)),
    });
    setActivePoint({ point });
  };

  const toggleSeries = key => {
    setVisibleSeries(current => ({ ...current, [key]: !current[key] }));
    setActivePoint(null);
  };

  const hideTooltip = () => setActivePoint(null);

  return (
    <div className="participant-chart" ref={chartRef} onMouseLeave={hideTooltip}>
      <div className="participant-chart-legend">
        <button
          type="button"
          className="participant-chart-legend-button"
          aria-pressed={visibleSeries.cup}
          onClick={() => toggleSeries('cup')}
        >
          <i className="participant-chart-legend-cup" /> Puntos de la Copa
        </button>
        <button
          type="button"
          className="participant-chart-legend-button"
          aria-pressed={visibleSeries.rank}
          onClick={() => toggleSeries('rank')}
        >
          <i className="participant-chart-legend-rank" /> Ranking (ATC + UPS + videos)
        </button>
        <span className="participant-chart-event-legend">
          <i className="participant-chart-marker-contest" /> Contest
          <i className="participant-chart-marker-upsolve" /> Upsolving
          <i className="participant-chart-marker-video" /> Video
        </span>
      </div>
      <svg
        className="participant-chart-svg"
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        role="img"
        aria-label="Evolución de puntos de la Copa y puntos de desempeño, incluidos upsolving y videos, a lo largo del torneo"
      >
        {[0, 0.5, 1].map(fraction => {
          const y = PLOT.top + plotHeight * (1 - fraction);
          return (
            <g key={fraction}>
              <line
                className="participant-chart-gridline"
                x1={PLOT.left}
                x2={CHART_WIDTH - PLOT.right}
                y1={y}
                y2={y}
              />
              <text className="participant-chart-axis-label" x={PLOT.left - 10} y={y + 4} textAnchor="end">
                {formatNumber(Math.round(maxCupPoints * fraction))}
              </text>
              <text className="participant-chart-axis-label" x={CHART_WIDTH - PLOT.right + 10} y={y + 4}>
                {formatNumber(Math.round(maxRankPoints * fraction))}
              </text>
            </g>
          );
        })}
        <text
          className="participant-chart-axis-title"
          transform={`translate(17 ${PLOT.top + plotHeight / 2}) rotate(-90)`}
          textAnchor="middle"
        >
          Copa
        </text>
        <text
          className="participant-chart-axis-title"
          transform={`translate(${CHART_WIDTH - 17} ${PLOT.top + plotHeight / 2}) rotate(90)`}
          textAnchor="middle"
        >
          Ranking
        </text>
        {visibleSeries.cup && (
          <>
            <path className="participant-chart-line participant-chart-line-cup" d={getPath(cupCoordinates)} />
            {cupChanges.map(({ x, y, point, index }) => (
              <circle
                className="participant-chart-dot-cup"
                cx={x}
                cy={y}
                r="4"
                key={`cup-${index}`}
                tabIndex={0}
                aria-describedby="participant-chart-tooltip"
                aria-label={`${point.label}. ${getEventTypeLabel(point.type)}. Copa ${formatNumber(point.cupPoints)}, ranking ${formatNumber(point.rankPoints)}.`}
                {...getMarkerHandlers(point, showTooltip, hideTooltip)}
              />
            ))}
          </>
        )}
        {visibleSeries.rank && (
          <>
            <path className="participant-chart-line participant-chart-line-rank" d={getPath(rankCoordinates)} />
            {rankChanges.map(({ x, y, point, index }) => (
              point.type === 'upsolve' ? (
                <rect
                  className="participant-chart-dot-rank participant-chart-dot-rank-upsolve"
                  x={x - 4}
                  y={y - 4}
                  width="8"
                  height="8"
                  transform={`rotate(45 ${x} ${y})`}
                  key={`rank-${index}`}
                  tabIndex={0}
                  aria-describedby="participant-chart-tooltip"
                  aria-label={`${point.label}. Upsolving. Ranking ${formatNumber(point.rankPoints)}, Copa ${formatNumber(point.cupPoints)}.`}
                  {...getMarkerHandlers(point, showTooltip, hideTooltip)}
                />
              ) : point.type === 'video' ? (
                <polygon
                  className="participant-chart-dot-rank participant-chart-dot-rank-video"
                  points={`${x},${y - 5} ${x + 5},${y + 4} ${x - 5},${y + 4}`}
                  key={`rank-${index}`}
                  tabIndex={0}
                  aria-describedby="participant-chart-tooltip"
                  aria-label={`${point.label}. Video explicativo. Ranking ${formatNumber(point.rankPoints)}, Copa ${formatNumber(point.cupPoints)}.`}
                  {...getMarkerHandlers(point, showTooltip, hideTooltip)}
                />
              ) : (
                <circle
                  className="participant-chart-dot-rank participant-chart-dot-rank-contest"
                  cx={x}
                  cy={y}
                  r="4"
                  key={`rank-${index}`}
                  tabIndex={0}
                  aria-describedby="participant-chart-tooltip"
                  aria-label={`${point.label}. ${getEventTypeLabel(point.type)}. Ranking ${formatNumber(point.rankPoints)}, Copa ${formatNumber(point.cupPoints)}.`}
                  {...getMarkerHandlers(point, showTooltip, hideTooltip)}
                />
              )
            ))}
          </>
        )}
        <text className="participant-chart-date" x={PLOT.left} y={CHART_HEIGHT - 18}>
          {formatDate(points[0].timestamp)}
        </text>
        <text
          className="participant-chart-date"
          x={CHART_WIDTH - PLOT.right}
          y={CHART_HEIGHT - 18}
          textAnchor="end"
        >
          {formatDate(points.at(-1).timestamp)}
        </text>
      </svg>
      <ParticipantChartTooltip activePoint={activePoint} position={tooltipPosition} />
    </div>
  );
}
