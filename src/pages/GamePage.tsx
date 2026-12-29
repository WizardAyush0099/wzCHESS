import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import GameRoom from '../components/GameRoom';
import { clearActiveGame, takeActiveGame } from '../lib/activeGame';

/** Full-screen board page. Every "Start game" button opens this page. */
export default function GamePage() {
  const navigate = useNavigate();
  const [active] = useState(() => takeActiveGame());

  useEffect(() => {
    if (!active) navigate('/play', { replace: true });
  }, [active, navigate]);

  if (!active) return null;
  const { config } = active;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => { clearActiveGame(); navigate(config.backTo ?? '/play'); }}
        >
          <ArrowLeft size={14} /> {config.backLabel ?? 'Back'}
        </button>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[12.5px] font-bold text-muted">{config.contextLabel ?? 'Game'}</span>
          {config.variant !== 'standard' && <span className="badge">Variant</span>}
        </div>
      </div>
      <GameRoom key={active.key} config={config} />
    </div>
  );
}
