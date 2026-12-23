import React, { useMemo, useRef, useState } from 'react';
import { SimulationRecord, prepareSimulationSrcDoc } from '../utils/simulationHelper';
import { ArrowLeft, Code2, Maximize2, Minimize2, RotateCcw } from 'lucide-react';

interface SimulationPlayerModalProps {
  lang: 'bn' | 'en';
  simulation: SimulationRecord;
  canEdit: boolean;
  onEdit: (sim: SimulationRecord) => void;
  onClose: () => void;
}

export const SimulationPlayerModal: React.FC<SimulationPlayerModalProps> = ({
  lang,
  simulation,
  canEdit,
  onEdit,
  onClose,
}) => {
  const isBn = lang === 'bn';
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [reloadCount, setReloadCount] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const srcDoc = useMemo(() => {
    const dark =
      typeof document !== 'undefined' &&
      document.documentElement.getAttribute('data-theme') === 'dark';
    return prepareSimulationSrcDoc(simulation.htmlContent, dark ? 'dark' : 'light');
  }, [simulation.htmlContent]);

  async function toggleFullscreen() {
    const el = stageRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  }

  return (
    <div
      ref={stageRef}
      className={`sim-player-overlay ${isFullscreen ? 'is-fullscreen' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="sim-player-title"
    >
      <header className="sim-player-topbar">
        <button
          type="button"
          className="icon-btn"
          onClick={onClose}
          aria-label={isBn ? 'ফিরে যান' : 'Back'}
        >
          <ArrowLeft size={20} />
        </button>

        <div className="sim-player-heading">
          <h2 id="sim-player-title" className="sim-player-title">
            {simulation.title}
          </h2>
          <div className="sim-player-meta">
            <span>{simulation.subject}</span>
            {simulation.description && (
              <>
                <span aria-hidden="true">·</span>
                <span className="sim-player-desc">{simulation.description}</span>
              </>
            )}
          </div>
        </div>

        <div className="sim-player-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setReloadCount((c) => c + 1)}
            title={isBn ? 'রিসেট করুন' : 'Reset'}
          >
            <RotateCcw size={14} />
            <span className="hide-on-xs">{isBn ? 'রিসেট' : 'Reset'}</span>
          </button>

          {canEdit && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onEdit(simulation)}
              title={isBn ? 'HTML এডিট' : 'Edit HTML'}
            >
              <Code2 size={14} />
              <span className="hide-on-xs">{isBn ? 'এডিট' : 'Edit'}</span>
            </button>
          )}

          <button
            type="button"
            className="icon-btn"
            onClick={() => void toggleFullscreen()}
            aria-label={isBn ? 'ফুলস্ক্রিন' : 'Fullscreen'}
            title={isBn ? 'ফুলস্ক্রিন' : 'Fullscreen'}
          >
            {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
        </div>
      </header>

      <div className="sim-player-stage">
        <iframe
          key={`${simulation.id}_${reloadCount}`}
          title={simulation.title}
          className="sim-sandbox-iframe"
          sandbox="allow-scripts allow-forms"
          srcDoc={srcDoc}
        />
      </div>
    </div>
  );
};
