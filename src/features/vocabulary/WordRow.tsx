import { motion } from 'framer-motion'
import { Pencil, Trash2 } from 'lucide-react'
import { Badge, Button, Card } from '../../components/ui'
import type { WordEntry } from '../../types'
import { getMasteryState } from '../../lib/srs'
import { MasteryBadge } from './masteryBadge'

export interface WordRowProps {
  word: WordEntry
  onEdit: (word: WordEntry) => void
  onDelete: (word: WordEntry) => void
}

export function WordRow({ word, onEdit, onDelete }: WordRowProps) {
  return (
    <motion.div layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <Card className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-100">{word.english}</span>
            <span className="text-slate-500">—</span>
            <span className="text-slate-300">{word.spanish}</span>
            <MasteryBadge state={getMasteryState(word)} />
          </div>
          {word.definition && <p className="text-sm text-slate-400">{word.definition}</p>}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {word.tags.map((tag) => (
              <Badge key={tag} tone="indigo">
                #{tag}
              </Badge>
            ))}
            {word.exampleSentences.length > 0 && (
              <Badge tone="slate">
                {word.exampleSentences.length}{' '}
                {word.exampleSentences.length === 1 ? 'ejemplo' : 'ejemplos'}
              </Badge>
            )}
          </div>
        </div>
        <div className="flex shrink-0 gap-1">
          <Button variant="ghost" size="icon" aria-label="Editar" onClick={() => onEdit(word)}>
            <Pencil size={16} />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Eliminar" onClick={() => onDelete(word)}>
            <Trash2 size={16} className="text-red-400" />
          </Button>
        </div>
      </Card>
    </motion.div>
  )
}
