/**
 * Juegos de Emparejar — the "Juegos" tab.
 *
 * A small segmented sub-navigation at the top switches between two games that
 * both draw their word set from the full vocabulary (via `useWords`):
 *  - Memoria (flip cards / concentration)
 *  - Emparejamiento rápido (match two columns against the clock)
 *
 * Data comes from the `useWords` hook (never Dexie directly). A shared empty /
 * too-few-words state points the user to the Vocabulario tab; each game also
 * guards its own minimum independently.
 */
import { useState } from 'react'
import { motion } from 'framer-motion'
import { Brain, Gamepad2, Zap } from 'lucide-react'
import { Card } from '../../components/ui'
import { cn } from '../../lib/cn'
import { useWords } from '../../lib/hooks/useWords'
import { MemoryGame } from './memory/MemoryGame'
import { MIN_WORDS_MEMORY } from './memory/logic'
import { MatchGame } from './match/MatchGame'
import { MIN_WORDS_MATCH } from './match/logic'

type GameId = 'memory' | 'match'

const GAMES: readonly { id: GameId; label: string; icon: typeof Brain; minWords: number }[] = [
  { id: 'memory', label: 'Memoria', icon: Brain, minWords: MIN_WORDS_MEMORY },
  { id: 'match', label: 'Emparejamiento rápido', icon: Zap, minWords: MIN_WORDS_MATCH },
]

export function GamesMode() {
  const { words, loading, error } = useWords()
  const [active, setActive] = useState<GameId>('memory')

  if (loading) {
    return <Card className="text-center text-sm text-slate-400">Cargando vocabulario…</Card>
  }
  if (error) {
    return <Card className="text-center text-sm text-red-400">{error}</Card>
  }

  const activeGame = GAMES.find((g) => g.id === active)
  const minWords = activeGame?.minWords ?? MIN_WORDS_MEMORY
  const hasEnough = words.length >= minWords

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-1 self-start rounded-lg bg-slate-800/60 p-1">
        {GAMES.map((g) => {
          const Icon = g.icon
          const isActive = g.id === active
          return (
            <button
              key={g.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => setActive(g.id)}
              className={cn(
                'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                'focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900',
                isActive ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-700/60',
              )}
            >
              <Icon size={16} />
              {g.label}
            </button>
          )
        })}
      </div>

      {hasEnough ? (
        active === 'memory' ? (
          <MemoryGame words={words} />
        ) : (
          <MatchGame words={words} />
        )
      ) : (
        <NotEnoughWords needed={minWords} have={words.length} />
      )}
    </div>
  )
}

function NotEnoughWords({ needed, have }: { needed: number; have: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-16 text-center"
    >
      <div className="rounded-full bg-indigo-500/10 p-4 text-indigo-400">
        <Gamepad2 size={32} />
      </div>
      <div className="space-y-1">
        <h2 className="text-xl font-semibold text-slate-100">Faltan palabras</h2>
        <p className="mx-auto max-w-sm text-sm text-slate-400">
          Este juego necesita al menos <strong className="text-slate-200">{needed}</strong>{' '}
          palabras y ahora mismo tienes <strong className="text-slate-200">{have}</strong>. Añade
          más en la pestaña <strong>Vocabulario</strong> y vuelve a jugar.
        </p>
      </div>
    </motion.div>
  )
}
