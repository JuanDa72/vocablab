/**
 * Emparejamiento rápido — connect two shuffled columns against a countdown.
 *
 * Round design: the whole vocabulary (the eligible pool) is shuffled once and
 * split into batches of MATCH_PAIRS_PER_BATCH pairs. The player clears batch by
 * batch until EVERY word has been matched once — that's a WIN ("won" phase).
 * The clock (MATCH_DURATION_SECONDS) adds pressure: if it hits zero before all
 * words are cleared, the game is OVER ("over" phase). Either way a results
 * screen with "Jugar otra vez" appears.
 *
 * Interaction: click a word on the left, then its translation on the right (or
 * right-then-left — either order works). A correct pair locks/removes both with
 * a success cue and extends the streak; a wrong pair flashes red, clears the
 * selection and resets the streak. All scoring/matching logic is pure
 * (./logic.ts); this component owns selection + timer + session score.
 */
import { useCallback, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Clock, Flame, PartyPopper, RotateCcw, Trophy, Zap } from 'lucide-react'
import { Button, Card } from '../../../components/ui'
import { cn } from '../../../lib/cn'
import type { WordEntry } from '../../../types'
import { useCountdown } from '../useCountdown'
import { formatSeconds } from '../time'
import {
  MATCH_DURATION_SECONDS,
  MATCH_PAIRS_PER_BATCH,
  buildBatchSequence,
  isPairMatch,
  pointsForCorrect,
  type MatchBatch,
  type MatchItem,
} from './logic'

type Side = 'left' | 'right'
type Phase = 'idle' | 'playing' | 'won' | 'over'

interface Score {
  solved: number
  points: number
  streak: number
  bestStreak: number
}

const ZERO_SCORE: Score = { solved: 0, points: 0, streak: 0, bestStreak: 0 }

interface MatchGameProps {
  words: WordEntry[]
}

export function MatchGame({ words }: MatchGameProps) {
  const [batches, setBatches] = useState<MatchBatch[]>(() =>
    buildBatchSequence(words, MATCH_PAIRS_PER_BATCH),
  )
  const [batchIndex, setBatchIndex] = useState(0)
  const [solvedIds, setSolvedIds] = useState<Set<string>>(new Set())
  const [selected, setSelected] = useState<{ side: Side; item: MatchItem } | null>(null)
  const [wrongIds, setWrongIds] = useState<Set<string>>(new Set())
  const [score, setScore] = useState<Score>(ZERO_SCORE)
  const [phase, setPhase] = useState<Phase>('idle')

  const countdown = useCountdown(MATCH_DURATION_SECONDS, () => setPhase('over'))

  // Total pairs across every batch = all words; the win condition.
  const totalPairs = useMemo(
    () => batches.reduce((sum, b) => sum + b.left.length, 0),
    [batches],
  )

  const batch = batches[batchIndex] ?? { left: [], right: [] }

  const startGame = useCallback(() => {
    const seq = buildBatchSequence(words, MATCH_PAIRS_PER_BATCH)
    setBatches(seq)
    setBatchIndex(0)
    setSolvedIds(new Set())
    setSelected(null)
    setWrongIds(new Set())
    setScore(ZERO_SCORE)
    countdown.reset(MATCH_DURATION_SECONDS)
    countdown.start()
    setPhase('playing')
  }, [words, countdown])

  const batchPairs = batch.left.length

  const registerAttempt = (left: MatchItem, right: MatchItem) => {
    if (isPairMatch(left, right)) {
      // Compute the next solved set here (pure), then decide batch/win outside
      // the state updater so side effects don't run twice under StrictMode.
      const nextSolved = new Set(solvedIds)
      nextSolved.add(left.id)
      nextSolved.add(right.id)
      setSolvedIds(nextSolved)

      setScore((s) => {
        const streak = s.streak + 1
        return {
          solved: s.solved + 1,
          points: s.points + pointsForCorrect(streak),
          streak,
          bestStreak: Math.max(s.bestStreak, streak),
        }
      })
      setSelected(null)

      // Whole current batch solved?
      if (nextSolved.size >= batchPairs * 2) {
        const isLastBatch = batchIndex >= batches.length - 1
        if (isLastBatch) {
          // Every word matched once → win. Stop the clock and show the win screen.
          countdown.stop()
          window.setTimeout(() => setPhase('won'), 180)
        } else {
          window.setTimeout(() => {
            setBatchIndex((i) => i + 1)
            setSolvedIds(new Set())
            setSelected(null)
            setWrongIds(new Set())
          }, 180)
        }
      }
    } else {
      setScore((s) => ({ ...s, streak: 0 }))
      const flash = new Set([left.id, right.id])
      setWrongIds(flash)
      setSelected(null)
      window.setTimeout(() => setWrongIds(new Set()), 450)
    }
  }

  const handlePick = (side: Side, item: MatchItem) => {
    if (phase !== 'playing') return
    if (solvedIds.has(item.id)) return

    if (!selected) {
      setSelected({ side, item })
      return
    }
    // Clicking the same item again deselects it.
    if (selected.item.id === item.id) {
      setSelected(null)
      return
    }
    // Clicking another item on the same side moves the selection.
    if (selected.side === side) {
      setSelected({ side, item })
      return
    }
    // One from each side → evaluate.
    const left = side === 'left' ? item : selected.item
    const right = side === 'right' ? item : selected.item
    registerAttempt(left, right)
  }

  const timeUp = countdown.secondsLeft <= 0
  const lowTime = countdown.secondsLeft <= 10 && phase === 'playing'

  if (phase === 'idle') {
    return (
      <StartScreen onStart={startGame} totalPairs={totalPairs} />
    )
  }

  if (phase === 'won') {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center gap-4 rounded-2xl border border-emerald-700/50 bg-emerald-950/30 px-6 py-14 text-center"
      >
        <motion.div
          initial={{ rotate: -10, scale: 0.8 }}
          animate={{ rotate: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 12 }}
          className="rounded-full bg-emerald-500/15 p-4 text-emerald-300"
        >
          <Trophy size={36} />
        </motion.div>
        <div className="space-y-1">
          <h2 className="text-2xl font-bold text-emerald-200">¡Ganaste! 🎉</h2>
          <p className="mx-auto max-w-sm text-sm text-slate-300">
            Emparejaste las <strong className="text-slate-100">{totalPairs}</strong> palabras.
            Tiempo restante <strong className="text-emerald-300">
              {formatSeconds(countdown.secondsLeft)}
            </strong>{' '}
            · mejor racha <strong className="text-amber-200">{score.bestStreak}</strong> · puntos{' '}
            <strong className="text-indigo-300">{score.points}</strong>.
          </p>
        </div>
        <Button onClick={startGame} leftIcon={<RotateCcw size={18} />}>
          Jugar otra vez
        </Button>
      </motion.div>
    )
  }

  if (phase === 'over') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-14 text-center"
      >
        <div className="rounded-full bg-emerald-500/10 p-4 text-emerald-400">
          <PartyPopper size={32} />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-slate-100">¡Tiempo!</h2>
          <p className="text-sm text-slate-400">
            Resolviste <strong className="text-slate-200">{score.solved}</strong> parejas · mejor
            racha <strong className="text-emerald-300">{score.bestStreak}</strong> · puntos{' '}
            <strong className="text-indigo-300">{score.points}</strong>.
          </p>
        </div>
        <Button onClick={startGame} leftIcon={<RotateCcw size={18} />}>
          Jugar otra vez
        </Button>
      </motion.div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-sm text-slate-300">
          <span className="flex items-center gap-1.5">
            <Zap size={16} className="text-indigo-400" /> Puntos:{' '}
            <strong className="text-slate-100">{score.points}</strong>
          </span>
          <span className="flex items-center gap-1.5">
            <Flame size={16} className="text-amber-400" /> Racha:{' '}
            <strong className="text-amber-200">{score.streak}</strong>
          </span>
          <span className="flex items-center gap-1.5">
            <Trophy size={16} className="text-emerald-400" /> Mejor:{' '}
            <strong className="text-emerald-200">{score.bestStreak}</strong>
          </span>
          <span className="hidden text-xs text-slate-500 sm:inline">
            Progreso: <strong className="text-slate-300">{score.solved}</strong>/{totalPairs}
          </span>
        </div>
        <span
          className={cn(
            'flex items-center gap-1.5 rounded-lg px-3 py-1 text-sm font-semibold tabular-nums',
            lowTime ? 'bg-red-500/15 text-red-300' : 'bg-slate-800/70 text-slate-100',
          )}
        >
          <Clock size={16} />
          {formatSeconds(countdown.secondsLeft)}
        </span>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <Column
          side="left"
          title="Inglés"
          items={batch.left}
          solvedIds={solvedIds}
          wrongIds={wrongIds}
          selectedId={selected?.side === 'left' ? selected.item.id : undefined}
          disabled={timeUp}
          onPick={handlePick}
        />
        <Column
          side="right"
          title="Español"
          items={batch.right}
          solvedIds={solvedIds}
          wrongIds={wrongIds}
          selectedId={selected?.side === 'right' ? selected.item.id : undefined}
          disabled={timeUp}
          onPick={handlePick}
        />
      </div>

      <div className="flex justify-end">
        <Button variant="ghost" size="sm" onClick={startGame} leftIcon={<RotateCcw size={16} />}>
          Reiniciar
        </Button>
      </div>
    </div>
  )
}

interface ColumnProps {
  side: Side
  title: string
  items: MatchItem[]
  solvedIds: ReadonlySet<string>
  wrongIds: ReadonlySet<string>
  selectedId: string | undefined
  disabled: boolean
  onPick: (side: Side, item: MatchItem) => void
}

function Column({ side, title, items, solvedIds, wrongIds, selectedId, disabled, onPick }: ColumnProps) {
  const headingId = `match-col-${side}`
  return (
    <div className="flex flex-col gap-2" role="group" aria-labelledby={headingId}>
      <h3 id={headingId} className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
        {title}
      </h3>
      <ul className="flex flex-col gap-2">
        {items.map((item) => {
          const solved = solvedIds.has(item.id)
          const wrong = wrongIds.has(item.id)
          const selected = item.id === selectedId
          return (
            <li key={item.id}>
              <motion.button
                type="button"
                layout
                animate={wrong ? { x: [0, -4, 4, -4, 0] } : { x: 0 }}
                transition={{ duration: 0.3 }}
                disabled={disabled || solved}
                aria-pressed={selected}
                onClick={() => onPick(side, item)}
                className={cn(
                  'w-full rounded-lg border px-3 py-3 text-left text-sm font-medium transition-colors',
                  'focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400',
                  solved && 'cursor-default border-emerald-500/40 bg-emerald-500/10 text-emerald-300 opacity-60',
                  !solved && wrong && 'border-red-500/60 bg-red-500/15 text-red-200',
                  !solved && !wrong && selected && 'border-indigo-400 bg-indigo-500/20 text-indigo-100',
                  !solved && !wrong && !selected && 'border-slate-700 bg-slate-800/50 text-slate-200 hover:border-slate-600 hover:bg-slate-800',
                )}
              >
                {item.text}
              </motion.button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function StartScreen({ onStart, totalPairs }: { onStart: () => void; totalPairs: number }) {
  const summary = useMemo(
    () =>
      `Empareja las ${totalPairs} palabras, en tandas de ${MATCH_PAIRS_PER_BATCH}, antes de que se acaben los ${MATCH_DURATION_SECONDS} segundos. Si las completas todas, ¡ganas!`,
    [totalPairs],
  )
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-14 text-center"
    >
      <div className="rounded-full bg-indigo-500/10 p-4 text-indigo-400">
        <Zap size={32} />
      </div>
      <div className="space-y-1">
        <h2 className="text-xl font-semibold text-slate-100">Emparejamiento rápido</h2>
        <p className="mx-auto max-w-sm text-sm text-slate-400">{summary}</p>
      </div>
      <Button onClick={onStart} leftIcon={<Zap size={18} />}>
        Empezar
      </Button>
    </motion.div>
  )
}
