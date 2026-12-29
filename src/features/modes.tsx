/**
 * Central registry of app modes (= tabs). Adding a future phase is a one-line
 * change here: append an entry with an `id`, `label`, `icon` and `element`.
 * The layout renders the tab bar and the active element straight from this list,
 * so no other file needs to change when a new mode ships.
 */
import type { ComponentType, ReactNode } from 'react'
import type { LucideProps } from 'lucide-react'
import { BookOpen, Dices, Ear, Gamepad2, PencilLine } from 'lucide-react'
import { VocabularyManager } from './vocabulary/VocabularyManager'
import { RouletteMode } from './roulette/RouletteMode'
import { ListeningMode } from './listening/ListeningMode'
import { ClozeMode } from './cloze/ClozeMode'
import { GamesMode } from './games/GamesMode'

export interface AppMode {
  id: string
  label: string
  icon: ComponentType<LucideProps>
  /** Rendered when the mode is active. */
  element: ReactNode
}

export const MODES: readonly AppMode[] = [
  {
    id: 'vocabulary',
    label: 'Vocabulario',
    icon: BookOpen,
    element: <VocabularyManager />,
  },
  {
    id: 'roulette',
    label: 'Ruleta',
    icon: Dices,
    element: <RouletteMode />,
  },
  {
    id: 'listening',
    label: 'Escucha',
    icon: Ear,
    element: <ListeningMode />,
  },
  {
    id: 'cloze',
    label: 'Rellenar Frase',
    icon: PencilLine,
    element: <ClozeMode />,
  },
  {
    id: 'games',
    label: 'Juegos',
    icon: Gamepad2,
    element: <GamesMode />,
  },
]
