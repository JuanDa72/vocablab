import { useEffect, useState } from 'react'
import { Button, Input, Modal, Textarea } from '../../components/ui'
import type { WordEntry } from '../../types'
import type { NewWordInput } from '../../db/wordRepository'

export interface WordFormModalProps {
  open: boolean
  /** When provided, the form edits this entry; otherwise it creates a new one. */
  editing?: WordEntry | null
  onClose: () => void
  onSubmit: (values: NewWordInput) => Promise<void> | void
}

interface FormState {
  english: string
  spanish: string
  definition: string
  tags: string
}

const EMPTY: FormState = { english: '', spanish: '', definition: '', tags: '' }

export function WordFormModal({ open, editing, onClose, onSubmit }: WordFormModalProps) {
  const [form, setForm] = useState<FormState>(EMPTY)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    if (editing) {
      setForm({
        english: editing.english,
        spanish: editing.spanish,
        definition: editing.definition ?? '',
        tags: editing.tags.join(', '),
      })
    } else {
      setForm(EMPTY)
    }
  }, [open, editing])

  const canSubmit = form.english.trim() !== '' && form.spanish.trim() !== ''

  const handleSubmit = async () => {
    if (!canSubmit || submitting) return
    setSubmitting(true)
    try {
      await onSubmit({
        english: form.english,
        spanish: form.spanish,
        definition: form.definition.trim() || undefined,
        tags: form.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      })
      onClose()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      title={editing ? 'Editar palabra' : 'Añadir palabra'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit || submitting}>
            {editing ? 'Guardar cambios' : 'Añadir'}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          void handleSubmit()
        }}
      >
        <Input
          label="Inglés"
          name="english"
          value={form.english}
          autoFocus
          placeholder="submit"
          onChange={(e) => setForm((f) => ({ ...f, english: e.target.value }))}
        />
        <Input
          label="Español"
          name="spanish"
          value={form.spanish}
          placeholder="enviar / entregar"
          onChange={(e) => setForm((f) => ({ ...f, spanish: e.target.value }))}
        />
        <Textarea
          label="Definición (opcional)"
          name="definition"
          rows={2}
          value={form.definition}
          placeholder="To send a document to someone in authority."
          onChange={(e) => setForm((f) => ({ ...f, definition: e.target.value }))}
        />
        <Input
          label="Etiquetas (separadas por comas)"
          name="tags"
          value={form.tags}
          placeholder="trabajo, verbos"
          onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
        />
        {/* Hidden submit lets Enter submit the form. */}
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}
