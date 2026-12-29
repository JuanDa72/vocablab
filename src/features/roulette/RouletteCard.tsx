/**
 * Card shown when the roulette lands on a word.
 *
 * Flips between English (front) and Spanish + definition (back), speaks the word
 * at normal / slow rates via the shared speech hook, and offers "La sé" / "Repasar"
 * / "Retirar". "Repasar" first reveals the Spanish translation (flips the card and
 * shows it as text) and only applies the review when the user confirms, so the
 * translation is always seen. The review update runs through the SM-2 scheduler.
 */
import { useState } from 'react'
import { motion } from 'framer-motion'
import { Check, CircleOff, RefreshCw, RotateCw, Volume2, Turtle } from 'lucide-react'
import type { WordEntry } from '../../types'
import { Button, Card } from '../../components/ui'
import { getMasteryState } from '../../lib/srs'
import { MasteryBadge } from '../vocabulary/masteryBadge'
import { useSpeech } from '../../lib/hooks/useSpeech'

export interface RouletteCardProps {
  word: WordEntry
  /** "La sé": user knew it. */
  onKnown: () => void
  /** "Repasar": user wants it again soon. */
  onReview: () => void
  /** "Retirar de la ronda": take it out of this session so it stops appearing. */
  onRetire: () => void
}

export function RouletteCard({ word, onKnown, onReview, onRetire }: RouletteCardProps) {
  // The parent remounts this with key={word.id}, so local state starts fresh per word.
  const [flipped, setFlipped] = useState(false)
  // "Repasar" reveals the Spanish translation here before applying the review,
  // so the user actually sees it. `reviewing` switches the card to that state.
  const [reviewing, setReviewing] = useState(false)
  const { isSupported, speak, speakSlow } = useSpeech()

  // Show the Spanish side whenever the user flipped it or asked to review.
  const showBack = flipped || reviewing

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <MasteryBadge state={getMasteryState(word)} />
        <span className="text-xs text-slate-500">Toca la tarjeta para voltear</span>
      </div>

      <button
        type="button"
        onClick={() => {
          setReviewing(false)
          setFlipped((f) => !f)
        }}
        className="relative h-40 w-full select-none rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
        style={{ perspective: 1200 }}
        aria-pressed={showBack}
        aria-label={showBack ? 'Ver el inglés' : 'Ver la traducción'}
      >
        {/* Front: English */}
        <motion.div
          aria-hidden={showBack}
          className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-800/70 px-4"
          animate={{ rotateY: showBack ? -180 : 0, opacity: showBack ? 0 : 1 }}
          transition={{ duration: 0.45 }}
          style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
        >
          <span className="text-2xl font-bold text-slate-100">{word.english}</span>
          <span className="text-xs text-slate-400">Inglés</span>
        </motion.div>
        {/* Back: Spanish + definition */}
        <motion.div
          aria-hidden={!showBack}
          className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-xl border border-indigo-700/60 bg-indigo-950/40 px-4 text-center"
          animate={{ rotateY: showBack ? 0 : 180, opacity: showBack ? 1 : 0 }}
          transition={{ duration: 0.45 }}
          style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
        >
          <span className="text-2xl font-bold text-indigo-200">{word.spanish}</span>
          {word.definition && (
            <span className="mt-1 text-xs text-slate-300">{word.definition}</span>
          )}
          <span className="text-xs text-slate-500">Español</span>
        </motion.div>
      </button>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => speak(word.english)}
          disabled={!isSupported}
          leftIcon={<Volume2 size={16} />}
          title={isSupported ? 'Escuchar' : 'Audio no disponible en este navegador'}
        >
          Escuchar
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => speakSlow(word.english)}
          disabled={!isSupported}
          leftIcon={<Turtle size={16} />}
          title={isSupported ? 'Escuchar lento (0.75x)' : 'Audio no disponible en este navegador'}
        >
          Lento
        </Button>
      </div>

      {!isSupported && (
        <p className="text-center text-xs text-amber-300">
          Tu navegador no admite síntesis de voz; los botones de audio están desactivados.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-center gap-2 border-t border-slate-800 pt-3">
        {reviewing ? (
          <div className="flex w-full flex-col items-center gap-3 text-center">
            <p className="text-sm text-slate-300">
              Traducción: <strong className="text-indigo-200">{word.spanish}</strong>
            </p>
            <Button
              variant="primary"
              size="sm"
              onClick={onReview}
              leftIcon={<RotateCw size={16} />}
            >
              Entendido, seguir
            </Button>
          </div>
        ) : (
          <>
            <Button
              variant="primary"
              size="sm"
              onClick={onKnown}
              leftIcon={<Check size={16} />}
            >
              La sé
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setReviewing(true)}
              leftIcon={<RotateCw size={16} />}
              title="Muestra la traducción y la deja para repasar"
            >
              Repasar
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onRetire}
              leftIcon={<CircleOff size={16} />}
              title="Quitarla de esta ronda para que no vuelva a salir (no la borra del vocabulario)"
            >
              Retirar de la ronda
            </Button>
          </>
        )}
      </div>

      <p className="flex items-center justify-center gap-1 text-center text-xs text-slate-500">
        <RefreshCw size={12} /> Acierta y, si quieres, retírala; o vuelve a girar.
      </p>
    </Card>
  )
}
