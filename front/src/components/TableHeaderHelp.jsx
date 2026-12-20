import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './TableHeaderHelp.css';

const OPEN_HELP_EVENT = 'table-header-help-open';

export default function TableHeaderHelp({ label, description }) {
  const tooltipId = useId();
  const buttonRef = useRef(null);
  const panelRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const showHelp = () => {
    document.dispatchEvent(new CustomEvent(OPEN_HELP_EVENT, { detail: tooltipId }));
    setIsOpen(true);
  };

  useEffect(() => {
    const closeOtherHelp = event => {
      if (event.detail !== tooltipId) setIsOpen(false);
    };

    document.addEventListener(OPEN_HELP_EVENT, closeOtherHelp);
    return () => document.removeEventListener(OPEN_HELP_EVENT, closeOtherHelp);
  }, [tooltipId]);

  useLayoutEffect(() => {
    if (!isOpen) return undefined;

    const updatePosition = () => {
      const button = buttonRef.current?.getBoundingClientRect();
      const panel = panelRef.current?.getBoundingClientRect();
      if (!button || !panel) return;

      const margin = 8;
      const left = Math.max(
        margin,
        Math.min(button.left, window.innerWidth - panel.width - margin)
      );
      const below = button.bottom + margin;
      const top = below + panel.height <= window.innerHeight - margin
        ? below
        : Math.max(margin, button.top - panel.height - margin);

      setPosition({ top, left });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const timeout = window.setTimeout(() => setIsOpen(false), 8000);
    const closeOnEscape = event => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    const closeOnOutsideClick = event => {
      if (
        !buttonRef.current?.contains(event.target)
        && !panelRef.current?.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener('keydown', closeOnEscape);
    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener('keydown', closeOnEscape);
      document.removeEventListener('pointerdown', closeOnOutsideClick);
    };
  }, [isOpen]);

  return (
    <span className="table-header-help">
      <button
        ref={buttonRef}
        type="button"
        className="table-header-help-button"
        aria-label={`Información sobre ${label}`}
        aria-expanded={isOpen}
        aria-controls={tooltipId}
        aria-describedby={tooltipId}
        onFocus={showHelp}
        onMouseEnter={showHelp}
        onClick={showHelp}
      >
        ?
      </button>
      {isOpen && createPortal(
        <div
          ref={panelRef}
          id={tooltipId}
          className="table-header-help-panel"
          role="dialog"
          aria-label={`Información sobre ${label}`}
          style={{ top: position.top, left: position.left }}
        >
          <p>{description}</p>
          <button
            type="button"
            className="table-header-help-close"
            aria-label="Cerrar información"
            onClick={() => setIsOpen(false)}
          >
            ×
          </button>
        </div>,
        document.body
      )}
    </span>
  );
}
