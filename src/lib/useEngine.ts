import { useEffect, useRef, useState } from 'react';
import { StockfishEngine, type EngineStatus } from './engine';

/** Create one Stockfish worker for the lifetime of a component. */
export function useStockfish() {
  const engineRef = useRef<StockfishEngine | null>(null);
  const [status, setStatus] = useState<EngineStatus>('loading');
  const [generation, setGeneration] = useState(0);

  useEffect(() => {
    const engine = new StockfishEngine();
    engineRef.current = engine;
    engine.onStatus = (s) => setStatus(s);
    return () => {
      engine.onStatus = null;
      engine.terminate();
      if (engineRef.current === engine) engineRef.current = null;
    };
  }, [generation]);

  function retry() {
    engineRef.current?.terminate();
    setStatus('loading');
    setGeneration((g) => g + 1);
  }

  return { engineRef, status, retry, generation };
}
