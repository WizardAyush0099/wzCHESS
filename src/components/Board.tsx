import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Move, type Square } from 'chess.js';
import type { Color } from '../types';
import { getBoardTheme } from '../lib/themes';
import { asset } from '../lib/assets';

export interface BoardArrow {
  from: string;
  to: string;
  color?: string;
}

export interface BoardMoveEffect {
  kind: 'brilliant' | 'great';
  square: string;
  key: number | string;
}

export interface BoardSquareBadge {
  square: string;
  symbol: string;
  color: string;
  background?: string;
}

export interface ChessBoardProps {
  fen: string;
  orientation?: 'white' | 'black';
  onMove?: (from: string, to: string, promotion?: string) => boolean | void;
  movableColor?: Color | 'both' | 'none';
  legalFen?: string;
  lastMove?: { from: string; to: string } | null;
  checkSquare?: string | null;
  arrows?: BoardArrow[];
  hintMove?: string | null;
  premove?: { from: string; to: string } | null;
  editorMode?: boolean;
  onSquareClick?: (square: string) => void;
  autoQueen?: boolean;
  showCoordinates?: boolean;
  showLegalMoves?: boolean;
  showLastMove?: boolean;
  pieceSet?: string;
  boardTheme?: string;
  animate?: boolean;
  /** Special animation on a square for a brilliant or great move. */
  moveEffect?: BoardMoveEffect | null;
  /** Classification logo (!!, ?, ??, ★ …) shown on the moved piece. */
  squareBadge?: BoardSquareBadge | null;
  className?: string;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'];

function screenPos(sq: string, orientation: 'white' | 'black'): { col: number; row: number } {
  const file = FILES.indexOf(sq[0]);
  const rank = Number(sq[1]) - 1;
  if (file < 0 || rank < 0) return { col: 0, row: 0 };
  return {
    col: orientation === 'white' ? file : 7 - file,
    row: orientation === 'white' ? 7 - rank : rank,
  };
}

const SPARKLES: { sx: number; sy: number; delay: number }[] = [
  { sx: -26, sy: -24, delay: 0 },
  { sx: 26, sy: -22, delay: 0.05 },
  { sx: -28, sy: 20, delay: 0.1 },
  { sx: 28, sy: 22, delay: 0.12 },
  { sx: 0, sy: -34, delay: 0.08 },
  { sx: -34, sy: 0, delay: 0.15 },
  { sx: 34, sy: 0, delay: 0.02 },
  { sx: 0, sy: 34, delay: 0.18 },
];

export default function ChessBoard({
  fen,
  orientation = 'white',
  onMove,
  movableColor,
  legalFen,
  lastMove,
  checkSquare,
  arrows = [],
  hintMove,
  premove,
  editorMode = false,
  onSquareClick,
  autoQueen = false,
  showCoordinates = true,
  showLegalMoves = true,
  showLastMove = true,
  pieceSet = 'cburnett',
  boardTheme = 'wz-green',
  animate = true,
  moveEffect = null,
  squareBadge = null,
  className = '',
}: ChessBoardProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string } | null>(null);
  const [dragRender, setDragRender] = useState<{ from: string; x: number; y: number; size: number } | null>(null);

  const shellRef = useRef<HTMLDivElement | null>(null);
  const orientationRef = useRef(orientation);
  orientationRef.current = orientation;
  const dragRef = useRef<{ from: string; x: number; y: number; startX: number; startY: number; moved: boolean; size: number } | null>(null);
  const suppressClickRef = useRef(false);
  const attemptRef = useRef<(from: string, to: string) => boolean>(() => false);

  const theme = getBoardTheme(boardTheme);
  const display = useMemo(() => {
    try {
      return new Chess(fen, { skipValidation: true });
    } catch {
      return new Chess();
    }
  }, [fen]);

  const rules = useMemo(() => {
    try {
      return new Chess(legalFen ?? fen, { skipValidation: Boolean(legalFen) });
    } catch {
      return null;
    }
  }, [fen, legalFen]);

  useEffect(() => {
    setSelected(null);
    setPendingPromotion(null);
    dragRef.current = null;
    setDragRender(null);
  }, [fen, legalFen, orientation]);

  const isEditor = editorMode || Boolean(onSquareClick);
  const turn = rules?.turn();

  function canControl(color: Color): boolean {
    if (isEditor || !onMove) return false;
    if (movableColor === 'none') return false;
    if (movableColor === 'both') return true;
    if (movableColor === 'w' || movableColor === 'b') return color === movableColor && (rules?.turn() === color || Boolean(legalFen));
    return color === turn;
  }

  const legalForSelected: Move[] = useMemo(() => {
    if (!selected || !rules || isEditor) return [];
    try {
      return rules.moves({ square: selected as Square, verbose: true }) as Move[];
    } catch {
      return [];
    }
  }, [selected, rules, isEditor]);

  const targets = useMemo(() => new Map<string, Move>(legalForSelected.map((m) => [m.to as string, m])), [legalForSelected]);

  const checkedKingSquare = useMemo(() => {
    if (checkSquare) return checkSquare;
    try {
      if (!display.inCheck()) return null;
      const kingColor = display.turn();
      const board = display.board();
      for (const row of board) for (const sq of row) if (sq && sq.type === 'k' && sq.color === kingColor) return sq.square as string;
    } catch {
      // ignore
    }
    return null;
  }, [display, checkSquare]);

  /** Move a piece using the current rule position. Returns true when the move was handed to onMove. */
  function moveFromTo(from: string, to: string): boolean {
    if (!rules || !onMove) return false;
    try {
      const legal = (rules.moves({ square: from as Square, verbose: true }) as Move[]).find((m) => m.to === to);
      if (!legal) return false;
      if (legal.promotion) {
        if (autoQueen) {
          setSelected(null);
          onMove(from, to, 'q');
          return true;
        }
        setSelected(null);
        setPendingPromotion({ from, to });
        return false;
      }
      setSelected(null);
      onMove(from, to);
      return true;
    } catch {
      return false;
    }
  }
  attemptRef.current = moveFromTo;

  function handleSquareClick(sq: string) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (isEditor) {
      onSquareClick?.(sq);
      return;
    }
    if (!onMove) return;
    if (selected) {
      if (sq === selected) {
        setSelected(null);
        return;
      }
      if (targets.has(sq)) {
        moveFromTo(selected, sq);
        return;
      }
    }
    const piece = display.get(sq as Square);
    if (piece && canControl(piece.color)) {
      setSelected(sq);
      setPendingPromotion(null);
    } else {
      setSelected(null);
    }
  }

  function handlePointerDown(e: React.PointerEvent<HTMLButtonElement>, sq: string) {
    if (isEditor || !onMove || e.button !== 0) return;
    const piece = display.get(sq as Square);
    if (!piece || !canControl(piece.color)) return;
    const rect = shellRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = {
      from: sq,
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      size: rect.width / 8,
    };
  }

  // Drag with mouse, pen or touch. Taps still fall through to onClick.
  useEffect(() => {
    function squareAtPoint(x: number, y: number): string | null {
      const el = shellRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (x < rect.left || x >= rect.right || y < rect.top || y >= rect.bottom) return null;
      const col = Math.min(7, Math.max(0, Math.floor(((x - rect.left) / rect.width) * 8)));
      const row = Math.min(7, Math.max(0, Math.floor(((y - rect.top) / rect.height) * 8)));
      const white = orientationRef.current === 'white';
      const fileIdx = white ? col : 7 - col;
      const rankIdx = white ? 7 - row : row;
      return `${FILES[fileIdx]}${RANKS[rankIdx]}`;
    }
    function onPointerMove(e: PointerEvent) {
      const d = dragRef.current;
      if (!d) return;
      d.x = e.clientX;
      d.y = e.clientY;
      if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 5) d.moved = true;
      if (d.moved) {
        if (e.cancelable) e.preventDefault();
        setDragRender({ from: d.from, x: d.x, y: d.y, size: d.size });
      }
    }
    function onPointerUp(e: PointerEvent) {
      const d = dragRef.current;
      if (!d) return;
      dragRef.current = null;
      setDragRender(null);
      if (!d.moved) return;
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 80);
      const sq = squareAtPoint(e.clientX, e.clientY);
      if (sq && sq !== d.from) {
        const ok = attemptRef.current(d.from, sq);
        if (!ok) setSelected(null);
      } else {
        setSelected(null);
      }
    }
    function onPointerCancel() {
      dragRef.current = null;
      setDragRender(null);
    }
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
    };
  }, []);

  function promotionColor(): Color {
    return (rules?.turn() ?? display.turn()) as Color;
  }

  const arrowList: BoardArrow[] = [...arrows];
  if (hintMove && hintMove.length >= 4) arrowList.unshift({ from: hintMove.slice(0, 2), to: hintMove.slice(2, 4), color: '#2e9e68' });

  const squares: React.ReactNode[] = [];
  for (let dr = 0; dr < 8; dr++) {
    for (let dc = 0; dc < 8; dc++) {
      const fileIdx = orientation === 'white' ? dc : 7 - dc;
      const rankIdx = orientation === 'white' ? 7 - dr : dr;
      const sq = `${FILES[fileIdx]}${RANKS[rankIdx]}`;
      const piece = display.get(sq as Square);
      const isLight = (fileIdx + rankIdx) % 2 === 1;
      const isSelected = selected === sq;
      const isTarget = targets.has(sq);
      const isCaptureTarget = isTarget && Boolean(piece);
      const isLast = showLastMove && lastMove && (lastMove.from === sq || lastMove.to === sq);
      const isCheck = checkedKingSquare === sq;
      const isPremove = premove && (premove.from === sq || premove.to === sq);
      const controllable = piece ? canControl(piece.color) : false;
      const isPromoSquare = pendingPromotion?.to === sq;
      const badge = squareBadge && squareBadge.square === sq ? squareBadge : null;
      const pieceSrc = piece ? asset(`pieces/${pieceSet}/${piece.color}${piece.type.toUpperCase()}.svg`) : null;

      // Slide the moved piece from its old square to the new square.
      let slideStyle: React.CSSProperties | undefined;
      let slideKey = '';
      if (animate && showLastMove && lastMove && lastMove.to === sq && lastMove.from !== lastMove.to && piece) {
        const fromPos = screenPos(lastMove.from, orientation);
        const toPos = screenPos(lastMove.to, orientation);
        slideStyle = {
          ['--slide-x' as string]: `${(fromPos.col - toPos.col) * 100}%`,
          ['--slide-y' as string]: `${(fromPos.row - toPos.row) * 100}%`,
        };
        slideKey = `${lastMove.from}-${lastMove.to}-${sq}`;
      }

      squares.push(
        <button
          key={sq}
          type="button"
          aria-label={`${sq}${piece ? `, ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}` : ', empty'}`}
          className={[
            'board-sq',
            isLight ? 'sq-light' : 'sq-dark',
            controllable || isEditor ? 'can-move' : '',
            isSelected ? 'selected' : '',
            isLast ? 'last-move' : '',
            isCheck ? 'in-check' : '',
            isPremove ? 'premove' : '',
            dragRender?.from === sq ? 'dragging' : '',
            slideStyle ? 'piece-slide' : '',
          ].join(' ')}
          style={{
            left: `${dc * 12.5}%`,
            top: `${dr * 12.5}%`,
            backgroundColor: isLight ? theme.light : theme.dark,
            color: isLight ? theme.coordLight : theme.coordDark,
          }}
          onClick={() => handleSquareClick(sq)}
          onPointerDown={(e) => handlePointerDown(e, sq)}
          onContextMenu={(e) => {
            if (!isEditor) {
              e.preventDefault();
              setSelected(null);
            }
          }}
        >
          {showCoordinates && dr === 7 && (
            <span className="board-coord-file">{FILES[fileIdx]}</span>
          )}
          {showCoordinates && dc === 0 && (
            <span className="board-coord-rank">{RANKS[rankIdx]}</span>
          )}
          {isTarget && showLegalMoves && !isCaptureTarget && <span className="move-dot" />}
          {isTarget && showLegalMoves && isCaptureTarget && <span className="capture-ring" />}
          {badge && <span className="board-badge-tint" style={{ background: badge.background ?? 'transparent' }} aria-hidden="true" />}
          {pieceSrc && (
            <img
              key={slideKey || undefined}
              className="board-piece"
              src={pieceSrc}
              alt=""
              draggable={false}
              style={slideStyle}
            />
          )}
          {badge && (
            <span className="board-badge" style={{ background: badge.color }} aria-hidden="true">{badge.symbol}</span>
          )}
          {isPromoSquare && (
            <span
              className="promo-menu"
              style={{
                left: '50%',
                top: dr >= 4 ? 'auto' : '100%',
                bottom: dr >= 4 ? '100%' : 'auto',
                transform: 'translateX(-50%)',
              }}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
            >
              {(['q', 'r', 'b', 'n'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-label={`Promote to ${p}`}
                  onClick={() => {
                    const pending = pendingPromotion;
                    setPendingPromotion(null);
                    if (pending) onMove?.(pending.from, pending.to, p);
                  }}
                >
                  <img src={asset(`pieces/${pieceSet}/${promotionColor()}${p.toUpperCase()}.svg`)} alt={`Promote to ${p}`} className="board-piece" />
                </button>
              ))}
            </span>
          )}
        </button>,
      );
    }
  }

  const dragPiece = dragRender ? display.get(dragRender.from as Square) : null;
  const dragPieceSrc = dragPiece ? asset(`pieces/${pieceSet}/${dragPiece.color}${dragPiece.type.toUpperCase()}.svg`) : null;
  const effectPos = moveEffect ? screenPos(moveEffect.square, orientation) : null;

  return (
    <div
      ref={shellRef}
      className={`board-shell ${dragRender ? 'is-dragging' : ''} ${className}`}
      style={{ ['--board-light' as string]: theme.light, ['--board-dark' as string]: theme.dark }}
      role="grid"
      aria-label="Chess board"
    >
      {squares}
      {dragPieceSrc && dragRender && (
        <img
          className="board-drag-ghost"
          src={dragPieceSrc}
          alt=""
          draggable={false}
          style={{ left: dragRender.x, top: dragRender.y, width: dragRender.size, height: dragRender.size }}
        />
      )}
      {moveEffect && effectPos && (
        <div
          key={moveEffect.key}
          className={`board-effect ${moveEffect.kind === 'brilliant' ? 'board-effect-brilliant' : 'board-effect-great'}`}
          style={{ left: `${effectPos.col * 12.5}%`, top: `${effectPos.row * 12.5}%` }}
          aria-hidden="true"
        >
          <span className="board-effect-ring" />
          {SPARKLES.map((s, i) => (
            <span
              key={i}
              className="board-effect-spark"
              style={{ ['--sx' as string]: `${s.sx}px`, ['--sy' as string]: `${s.sy}px`, animationDelay: `${s.delay}s` }}
            />
          ))}
          <span className="board-effect-badge">{moveEffect.kind === 'brilliant' ? 'Brilliant!!' : 'Great!'}</span>
        </div>
      )}
      {arrowList.length > 0 && (
        <svg className="board-arrow-layer" viewBox="0 0 8 8" aria-hidden="true">
          <defs>
            {arrowList.map((a, i) => (
              <marker key={i} id={`arrowhead-${i}`} markerWidth="4" markerHeight="4" refX="2.2" refY="2" orient="auto" markerUnits="strokeWidth">
                <path d="M0,0 L4,2 L0,4 Z" fill={a.color ?? '#2e9e68'} />
              </marker>
            ))}
          </defs>
          {arrowList.map((a, i) => {
            const from = screenPos(a.from, orientation);
            const to = screenPos(a.to, orientation);
            const dx = to.col - from.col;
            const dy = to.row - from.row;
            const len = Math.hypot(dx, dy) || 1;
            const sx = from.col + 0.5 + (dx / len) * 0.34;
            const sy = from.row + 0.5 + (dy / len) * 0.34;
            const ex = to.col + 0.5 - (dx / len) * 0.38;
            const ey = to.row + 0.5 - (dy / len) * 0.38;
            return (
              <line
                key={i}
                x1={sx}
                y1={sy}
                x2={ex}
                y2={ey}
                stroke={a.color ?? '#2e9e68'}
                strokeWidth="0.14"
                strokeLinecap="round"
                opacity="0.82"
                markerEnd={`url(#arrowhead-${i})`}
              />
            );
          })}
        </svg>
      )}
    </div>
  );
}
