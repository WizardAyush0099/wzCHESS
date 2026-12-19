import { useEffect, useMemo, useState, type DragEvent } from 'react';
import { Chess, type Move, type Square } from 'chess.js';
import type { Color } from '../types';
import { getBoardTheme } from '../lib/themes';
import { asset } from '../lib/assets';

export interface BoardArrow {
  from: string;
  to: string;
  color?: string;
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
  className = '',
}: ChessBoardProps) {
  const [selected, setSelected] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string } | null>(null);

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
    setDragFrom(null);
    setPendingPromotion(null);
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

  function attemptMove(from: string, to: string) {
    const move = targets.get(to);
    if (!move) return false;
    if (move.promotion) {
      if (autoQueen) {
        setSelected(null);
        onMove?.(from, to, 'q');
        return true;
      }
      setPendingPromotion({ from, to });
      setSelected(null);
      return false;
    }
    setSelected(null);
    onMove?.(from, to);
    return true;
  }

  function handleSquareClick(sq: string) {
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
        attemptMove(selected, sq);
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

  function handleDragStart(e: DragEvent<HTMLButtonElement>, sq: string) {
    if (isEditor) return;
    const piece = display.get(sq as Square);
    if (!piece || !canControl(piece.color)) {
      e.preventDefault();
      return;
    }
    setSelected(sq);
    setDragFrom(sq);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', sq);
  }

  function handleDrop(e: DragEvent<HTMLButtonElement>, sq: string) {
    if (isEditor) return;
    e.preventDefault();
    const from = dragFrom ?? e.dataTransfer.getData('text/plain') ?? selected;
    setDragFrom(null);
    if (from && from !== sq && display.get(from as Square)) {
      // Temporarily compute legal targets from the dragged square.
      try {
        const r = new Chess(legalFen ?? fen, { skipValidation: Boolean(legalFen) });
        const move = (r.moves({ square: from as Square, verbose: true }) as Move[]).find((m) => m.to === sq);
        if (move) {
          if (move.promotion) {
            if (autoQueen) {
              setSelected(null);
              onMove?.(from, sq, 'q');
            } else {
              setPendingPromotion({ from, to: sq });
              setSelected(null);
            }
          } else {
            setSelected(null);
            onMove?.(from, sq);
          }
          return;
        }
      } catch {
        // fall through
      }
      setSelected(null);
    }
  }

  function promotionColor(sq: string): Color {
    // The pawn belongs to the side that can move in the rules position.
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
      const isAnimateTarget = animate && lastMove?.to === sq;
      const isPromoSquare = pendingPromotion?.to === sq;
      const pieceSrc = piece ? asset(`pieces/${pieceSet}/${piece.color}${piece.type.toUpperCase()}.svg`) : null;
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
            dragFrom === sq ? 'dragging' : '',
            isAnimateTarget ? 'animate-in' : '',
          ].join(' ')}
          style={{
            left: `${dc * 12.5}%`,
            top: `${dr * 12.5}%`,
            backgroundColor: isLight ? theme.light : theme.dark,
            color: isLight ? theme.coordLight : theme.coordDark,
          }}
          onClick={() => handleSquareClick(sq)}
          draggable={!isEditor && controllable}
          onDragStart={(e) => handleDragStart(e, sq)}
          onDragOver={(e) => {
            if (!isEditor && selected) e.preventDefault();
          }}
          onDrop={(e) => handleDrop(e, sq)}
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
          {pieceSrc && <img className="board-piece" src={pieceSrc} alt="" draggable={false} />}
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
                  <img src={asset(`pieces/${pieceSet}/${promotionColor(sq)}${p.toUpperCase()}.svg`)} alt={`Promote to ${p}`} className="board-piece" />
                </button>
              ))}
            </span>
          )}
        </button>,
      );
    }
  }

  return (
    <div
      className={`board-shell ${className}`}
      style={{ ['--board-light' as string]: theme.light, ['--board-dark' as string]: theme.dark, touchAction: 'manipulation' }}
      role="grid"
      aria-label="Chess board"
    >
      {squares}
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
