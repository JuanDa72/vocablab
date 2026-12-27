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
import { ComingSoon } from '../components/ComingSoon'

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
    element: (
      <ComingSoon
        icon={Dices}
        title="Ruleta de palabras"
        description="Gira la ruleta para practicar palabras al azar con repetición espaciada."
      />
    ),
  },
  {
    id: 'listening',
    label: 'Escucha',
    icon: Ear,
    element: (
      <ComingSoon
        icon={Ear}
        title="Modo escucha y dictado"
        description="Escucha la pronunciación y escribe lo que oyes para entrenar el oído."
      />
    ),
  },
  {
    id: 'cloze',
    label: 'Rellenar Frase',
    icon: PencilLine,
    element: (
      <ComingSoon
        icon={PencilLine}
        title="Rellenar la frase"
        description="Completa el hueco de cada frase de ejemplo con la palabra correcta."
      />
    ),
  },
  {
    id: 'games',
    label: 'Juegos',
    icon: Gamepad2,
    element: (
      <ComingSoon
        icon={Gamepad2}
        title="Juegos de emparejamiento"
        description="Empareja palabras y traducciones en minijuegos cronometrados."
      />
    ),
  },
]
