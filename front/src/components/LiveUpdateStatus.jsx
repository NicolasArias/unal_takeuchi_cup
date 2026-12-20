import './LiveUpdateStatus.css';

export default function LiveUpdateStatus() {
  return (
    <p className="live-update-status" role="status">
      <span className="live-update-dot" aria-hidden="true" />
      <strong>EN VIVO</strong>
      <span>Actualización automática</span>
    </p>
  );
}