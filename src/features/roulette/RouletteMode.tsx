/**
 * Modo Ruleta — spin a wheel to practise a random vocabulary word.
 *
 * Data comes from the `useWords` hook (never Dexie directly). Selection/weighting
 * lives in the pure `pickIndex` helper (src/lib/weightedPick.ts). The "La sé" /
 * "Repasar" actions apply the SM-2 scheduler (src/lib/srs.ts) and persist the
 * updated stats through the hook's `updateWord`.
 */
import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Dices, PartyPopper, RotateCcw, Sparkles } from 'lucide-react'
import { Button, Card } from '../../components/ui'
import { useWords } from '../../lib/hooks/useWords'
import { useRound } from '../../lib/hooks/useRound'
import { pickIndex } from '../../lib/weightedPick'
import { reviewCorrect, reviewWrong } from '../../lib/srs'
import type { WordEntry } from '../../types'
import { Wheel } from './Wheel'
import { LABEL_LIMIT, computeLandingRotation } from './selection'
import { RouletteCard } from './RouletteCard'

const SPIN_MS = 4000

export function RouletteMode() {
  const { words, loading, error, updateWord } = useWords()
  const round = useRound(words)

  const [prioritizeDifficult, setPrioritizeDifficult] = useState(false)
  const [rotation, setRotation] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [landed, setLanded] = useState<WordEntry | null>(null)
  // Holds the pending spin timeout so it can be cleared on unmount / re-spin.
  const spinTimeoutRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (spinTimeoutRef.current) window.clearTimeout(spinTimeoutRef.current)
    }
  }, [])

  // The wheel shows every word still in play this round (retired words drop out).
  // All of them spin; when there are too many to label legibly we hide the text
  // and show colour-only slices instead.
  const segments = round.remaining
  const showLabels = segments.length <= LABEL_LIMIT

  const spin = () => {
    if (spinning || segments.length === 0) return
    // Clear any stale pending timeout defensively.
    if (spinTimeoutRef.current) window.clearTimeout(spinTimeoutRef.current)
    setLanded(null)
    const index = pickIndex(segments, prioritizeDifficult)
    if (index < 0) return
    const chosen = segments[index] ?? null
    const target = computeLandingRotation(index, segments.length, rotation)
    setSpinning(true)
    setRotation(target)
    spinTimeoutRef.current = window.setTimeout(() => {
      spinTimeoutRef.current = null
      setSpinning(false)
      setLanded(chosen)
    }, SPIN_MS)
  }

  const applyReview = async (word: WordEntry, known: boolean) => {
    // SM-2: "La sé" → high quality, "Repasar" → low quality (lapse).
    const nextStats = known ? reviewCorrect(word.stats) : reviewWrong(word.stats)
    // Clear the card immediately so the "Girar" button is interactive again
    // without waiting for the DB write to resolve.
    setLanded(null)
    await updateWord(word.id, { stats: nextStats })
  }

  // "Retirar de la ronda": take the word out of this session (memory only, no
  // DB delete). Still records the review stats so progress isn't lost.
  const retireWord = async (word: WordEntry) => {
    round.retire(word.id)
    await applyReview(word, true)
  }

  if (loading) {
    return <Card className="text-center text-sm text-slate-400">Cargando vocabulario…</Card>
  }

  if (error) {
    return <Card className="text-center text-sm text-red-400">{error}</Card>
  }

  if (words.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-16 text-center"
      >
        <div className="rounded-full bg-indigo-500/10 p-4 text-indigo-400">
          <Dices size={32} />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-slate-100">La ruleta está vacía</h2>
          <p className="mx-auto max-w-sm text-sm text-slate-400">
            Añade algunas palabras en la pestaña <strong>Vocabulario</strong> y vuelve para girar.
          </p>
        </div>
      </motion.div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <Card className="flex flex-col items-center gap-4">
        <div className="flex w-full items-center justify-between">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={prioritizeDifficult}
              onChange={(e) => setPrioritizeDifficult(e.target.checked)}
              className="h-4 w-4 rounded border-slate-600 bg-slate-800 accent-indigo-500"
            />
            Priorizar palabras difíciles
          </label>
          <div className="flex items-center gap-3 text-xs text-slate-500">
            {round.retiredCount > 0 && (
              <span>
                Retiradas: <strong className="text-slate-300">{round.retiredCount}</strong>/
                {round.total}
              </span>
            )}
            {!showLabels && segments.length > 0 && (
              <span>
                {segments.length} palabras · toca girar
              </span>
            )}
          </div>
        </div>

        {round.finished ? (
          <div className="flex w-full flex-col items-center gap-4 py-10 text-center">
            <div className="rounded-full bg-emerald-500/10 p-4 text-emerald-400">
              <PartyPopper size={32} />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-slate-100">¡Ronda completada!</h2>
              <p className="mx-auto max-w-sm text-sm text-slate-400">
                Retiraste las {round.total} palabras de esta ronda. Reiníciala para volver a
                practicarlas todas.
              </p>
            </div>
            <Button onClick={round.reset} leftIcon={<RotateCcw size={18} />}>
              Reiniciar ronda
            </Button>
          </div>
        ) : (
          <>
            <Wheel
              segments={segments}
              rotation={rotation}
              spinning={spinning}
              showLabels={showLabels}
            />

            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                onClick={spin}
                disabled={spinning}
                leftIcon={<Sparkles size={18} />}
                className="min-w-40 justify-center"
              >
                {spinning ? 'Girando…' : 'Girar la ruleta'}
              </Button>
              {round.retiredCount > 0 && (
                <Button
                  variant="ghost"
                  onClick={round.reset}
                  leftIcon={<RotateCcw size={16} />}
                  title="Devolver todas las palabras retiradas a la ruleta"
                >
                  Reiniciar ronda
                </Button>
              )}
            </div>
          </>
        )}
      </Card>

      {landed && !round.finished && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          <RouletteCard
            key={landed.id}
            word={landed}
            onKnown={() => void applyReview(landed, true)}
            onReview={() => void applyReview(landed, false)}
            onRetire={() => void retireWord(landed)}
          />
        </motion.div>
      )}
    </div>
  )
}
