import type { MasteryState } from '../../types'
import { Badge } from '../../components/ui'

const TONE: Record<MasteryState, 'slate' | 'amber' | 'emerald'> = {
  Nuevo: 'slate',
  Aprendiendo: 'amber',
  Dominado: 'emerald',
}

export function MasteryBadge({ state }: { state: MasteryState }) {
  return <Badge tone={TONE[state]}>{state}</Badge>
}
