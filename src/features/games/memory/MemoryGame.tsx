/**
 * Memoria — flip-card concentration game.
 *
 * Board/pairing/match logic is pure (./logic.ts). This component owns only UI
 * state: which tiles are flipped, which are matched, moves, elapsed time, and
 * which words the user chose to include (the WordPicker checklist — the board
 * is drawn only from the ticked words).
 *
 * Flip rendering NOTE: a 3D `preserve-3d` / `backface-visibility` flip did not
 * reliably hide the back face with framer-motion + Tailwind v4 in this project,
 * so each tile crossfades between a face-down layer and a face-up layer using
 * opacity (the two layers are stacked; only one is visible at a time). This
 * guarantees both faces are never shown at once.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Brain, CheckSquare, Clock, ListChecks, PartyPopper, RotateCcw, Sparkles, Square } from 'lucide-react'
import { Button, Card } from '../../../components/ui'
import type { WordEntry } from '../../../types'
import { useElapsedTime } from '../useElapsedTime'
import { formatSeconds } from '../time'
import {
  BOARD_SIZES,
  DEFAULT_BOARD_SIZE,
  buildBoard,
  isMatch,
  largestAffordableSize,
  MIN_WORDS_MEMORY,
  pairsForSize,
  type BoardSizeId,
  type MemoryCard,
} from './logic'

const FLIP_BACK_DELAY_MS = 900

interface MemoryGameProps {
  words: WordEntry[]
}

export function MemoryGame({ words }: MemoryGameProps) {
  // The user picks exactly which words can appear. We track the DESELECTED ids,
  // so newly added words are included by default and deleted words just fall out
  // of the filter — no sync effect needed.
  const [excludedIds, setExcludedIds] = useState<ReadonlySet<string>>(() => new Set())
  const [pickerOpen, setPickerOpen] = useState(false)

  const isSelected = useCallback((id: string) => !excludedIds.has(id), [excludedIds])

  const toggleWord = useCallback((id: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const selectAll = useCallback(() => setExcludedIds(new Set()), [])
  const selectNone = useCallback(
    () => setExcludedIds(new Set(words.map((w) => w.id))),
    [words],
  )

  // The words eligible for this game (the "pool" each board is drawn from).
  const pool = useMemo(() => words.filter((w) => !excludedIds.has(w.id)), [words, excludedIds])
  const maxSize = largestAffordableSize(pool.length)

  // Chosen board size, clamped to what the vocabulary can afford.
  const [requestedSize, setRequestedSize] = useState<BoardSizeId>(DEFAULT_BOARD_SIZE)
  const size: BoardSizeId = useMemo(() => {
    if (!maxSize) return DEFAULT_BOARD_SIZE
    const requestedPairs = pairsForSize(requestedSize)
    const maxPairs = pairsForSize(maxSize)
    return requestedPairs <= maxPairs ? requestedSize : maxSize
  }, [requestedSize, maxSize])

  const [board, setBoard] = useState<MemoryCard[]>(() =>
    maxSize ? buildBoard(pool, pairsForSize(size)) : [],
  )
  const [flipped, setFlipped] = useState<string[]>([])
  const [matched, setMatched] = useState<Set<string>>(new Set())
  const [moves, setMoves] = useState(0)
  const [locked, setLocked] = useState(false)
  const timeoutRef = useRef<number | null>(null)

  const totalPairs = board.length / 2
  const won = totalPairs > 0 && matched.size === board.length
  const { elapsedMs, start, stop, reset: resetTimer } = useElapsedTime()

  const newGame = useCallback(
    (nextSize: BoardSizeId) => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current)
      setBoard(buildBoard(pool, pairsForSize(nextSize)))
      setFlipped([])
      setMatched(new Set())
      setMoves(0)
      setLocked(false)
      resetTimer()
    },
    [pool, resetTimer],
  )

  // Stop the clock as soon as the board is fully matched.
  useEffect(() => {
    if (won) stop()
  }, [won, stop])

  // When the eligible pool or board size changes, deal a fresh board so the
  // active game always reflects the current word selection. A signature ref
  // avoids regenerating on unrelated re-renders.
  const boardSignature = `${size}|${pool.map((w) => w.id).join(',')}`
  const lastSignatureRef = useRef(boardSignature)
  useEffect(() => {
    if (lastSignatureRef.current === boardSignature) return
    lastSignatureRef.current = boardSignature
    newGame(size)
  }, [boardSignature, size, newGame])

  useEffect(() => {
    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current)
    }
  }, [])

  const handleFlip = (card: MemoryCard) => {
    if (locked || won) return
    if (matched.has(card.id) || flipped.includes(card.id)) return
    if (elapsedMs === 0 && flipped.length === 0) start()

    const nextFlipped = [...flipped, card.id]
    setFlipped(nextFlipped)

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1)
      const [firstId, secondId] = nextFlipped
      const first = board.find((c) => c.id === firstId)
      const second = board.find((c) => c.id === secondId)
      if (first && second && isMatch(first, second)) {
        setMatched((prev) => {
          const next = new Set(prev)
          next.add(first.id)
          next.add(second.id)
          return next
        })
        setFlipped([])
      } else {
        setLocked(true)
        timeoutRef.current = window.setTimeout(() => {
          setFlipped([])
          setLocked(false)
        }, FLIP_BACK_DELAY_MS)
      }
    }
  }

  const changeSize = (next: BoardSizeId) => {
    setRequestedSize(next)
    newGame(next)
  }

  // Both supported boards are 4 columns wide.
  const columns = 4

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-800/60 p-1">
          {BOARD_SIZES.map((s) => {
            const affordable = maxSize ? pairsForSize(s.id) <= pairsForSize(maxSize) : false
            const active = s.id === size
            return (
              <button
                key={s.id}
                type="button"
                disabled={!affordable}
                aria-pressed={active}
                onClick={() => changeSize(s.id)}
                className={
                  'rounded-md px-3 py-1.5 text-sm font-medium transition-colors ' +
                  'focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 ' +
                  (active
                    ? 'bg-indigo-600 text-white '
                    : 'text-slate-300 hover:bg-slate-700/60 ') +
                  (!affordable ? 'cursor-not-allowed opacity-40' : '')
                }
                title={affordable ? undefined : 'No hay suficientes palabras para este tamaño'}
              >
                {s.label}
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-4 text-sm text-slate-300">
          <span className="flex items-center gap-1.5">
            <Sparkles size={16} className="text-indigo-400" />
            Movimientos: <strong className="text-slate-100">{moves}</strong>
          </span>
          <span className="flex items-center gap-1.5">
            <Clock size={16} className="text-indigo-400" />
            <strong className="text-slate-100">{formatSeconds(Math.floor(elapsedMs / 1000))}</strong>
          </span>
          <span className="text-xs text-slate-500">
            {matched.size / 2}/{totalPairs} parejas
          </span>
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => newGame(size)}
          leftIcon={<RotateCcw size={16} />}
        >
          Nuevo tablero
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setPickerOpen((v) => !v)}
          leftIcon={<ListChecks size={16} />}
          title="Elegir qué palabras pueden salir en el juego"
        >
          Elegir palabras ({pool.length}/{words.length})
        </Button>
      </Card>

      {pickerOpen && (
        <WordPicker
          words={words}
          isSelected={isSelected}
          onToggle={toggleWord}
          onSelectAll={selectAll}
          onSelectNone={selectNone}
          selectedCount={pool.length}
        />
      )}

      {pool.length < MIN_WORDS_MEMORY ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-12 text-center"
        >
          <div className="rounded-full bg-amber-500/10 p-4 text-amber-400">
            <ListChecks size={28} />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-slate-100">Selecciona más palabras</h2>
            <p className="mx-auto max-w-sm text-sm text-slate-400">
              El tablero más pequeño necesita{' '}
              <strong className="text-slate-200">{MIN_WORDS_MEMORY}</strong> palabras y has
              elegido <strong className="text-slate-200">{pool.length}</strong>. Pulsa{' '}
              <strong>Elegir palabras</strong> y marca al menos {MIN_WORDS_MEMORY}.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setPickerOpen(true)}>
            Elegir palabras
          </Button>
        </motion.div>
      ) : won ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-14 text-center"
        >
          <div className="rounded-full bg-emerald-500/10 p-4 text-emerald-400">
            <PartyPopper size={32} />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-slate-100">¡Completado!</h2>
            <p className="text-sm text-slate-400">
              {totalPairs} parejas en <strong className="text-slate-200">{moves}</strong>{' '}
              movimientos y{' '}
              <strong className="text-slate-200">
                {formatSeconds(Math.floor(elapsedMs / 1000))}
              </strong>
              .
            </p>
          </div>
          <Button onClick={() => newGame(size)} leftIcon={<RotateCcw size={18} />}>
            Jugar de nuevo
          </Button>
        </motion.div>
      ) : (
        <div
          className="grid gap-2 sm:gap-3"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {board.map((card) => (
            <FlipTile
              key={card.id}
              card={card}
              isFaceUp={flipped.includes(card.id) || matched.has(card.id)}
              isMatched={matched.has(card.id)}
              onFlip={() => handleFlip(card)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

interface FlipTileProps {
  card: MemoryCard
  isFaceUp: boolean
  isMatched: boolean
  onFlip: () => void
}

interface WordPickerProps {
  words: WordEntry[]
  isSelected: (id: string) => boolean
  onToggle: (id: string) => void
  onSelectAll: () => void
  onSelectNone: () => void
  selectedCount: number
}

/**
 * Checklist of every word: ticked words form the pool the board is drawn from.
 * Toggling updates the pool live and deals a fresh board.
 */
function WordPicker({
  words,
  isSelected,
  onToggle,
  onSelectAll,
  onSelectNone,
  selectedCount,
}: WordPickerProps) {
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-200">
          Palabras del juego{' '}
          <span className="text-xs font-normal text-slate-500">
            ({selectedCount}/{words.length} marcadas)
          </span>
        </h3>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={onSelectAll}
            leftIcon={<CheckSquare size={14} />}
          >
            Todas
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onSelectNone}
            leftIcon={<Square size={14} />}
          >
            Ninguna
          </Button>
        </div>
      </div>
      <p className="text-xs text-slate-500">
        Marca las palabras que pueden salir. Cada partida toma al azar las parejas del tablero de
        entre las marcadas.
      </p>
      <ul className="grid max-h-72 grid-cols-1 gap-1 overflow-y-auto pr-1 sm:grid-cols-2">
        {words.map((w) => {
          const selected = isSelected(w.id)
          return (
            <li key={w.id}>
              <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-slate-800/60">
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={() => onToggle(w.id)}
                  className="h-4 w-4 rounded border-slate-600 bg-slate-800 accent-indigo-500"
                />
                <span
                  className={'truncate ' + (selected ? 'text-slate-200' : 'text-slate-500')}
                  title={`${w.english} — ${w.spanish}`}
                >
                  <span className="font-medium">{w.english}</span>
                  <span className="text-slate-500"> · {w.spanish}</span>
                </span>
              </label>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

/**
 * Opacity crossfade flip: a face-down layer and a face-up layer are stacked;
 * only one is visible (opacity 1) at a time, so both faces never show together.
 */
function FlipTile({ card, isFaceUp, isMatched, onFlip }: FlipTileProps) {
  return (
    <button
      type="button"
      onClick={onFlip}
      disabled={isFaceUp}
      aria-label={isFaceUp ? card.text : 'Carta boca abajo'}
      className="relative aspect-[3/4] w-full select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 rounded-xl"
    >
      {/* Face-down layer */}
      <motion.div
        aria-hidden={isFaceUp}
        animate={{ opacity: isFaceUp ? 0 : 1 }}
        transition={{ duration: 0.18 }}
        className="absolute inset-0 flex items-center justify-center rounded-xl border border-slate-700 bg-gradient-to-br from-slate-800 to-slate-900 text-slate-600"
      >
        <Brain size={24} className="opacity-60" />
      </motion.div>

      {/* Face-up layer */}
      <motion.div
        aria-hidden={!isFaceUp}
        initial={false}
        animate={{ opacity: isFaceUp ? 1 : 0, scale: isMatched ? 1.02 : 1 }}
        transition={{ duration: 0.18 }}
        className={
          'absolute inset-0 flex items-center justify-center rounded-xl border p-1.5 text-center text-xs font-semibold sm:text-sm ' +
          (isMatched
            ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
            : card.face === 'english'
              ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-100'
              : 'border-sky-500/50 bg-sky-500/15 text-sky-100')
        }
      >
        <span className="break-words leading-tight">{card.text}</span>
      </motion.div>
    </button>
  )
}
