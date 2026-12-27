import { useState } from 'react'
import { Button, Modal, Textarea } from '../../components/ui'
import { parseQuickImport } from '../../lib/ioFormats'
import type { NewWordInput } from '../../db/wordRepository'

export interface QuickImportModalProps {
  open: boolean
  onClose: () => void
  onImport: (inputs: NewWordInput[]) => Promise<number> | number
}

const PLACEHOLDER = [
  'submit | enviar | to send a document',
  'reliable | fiable',
  'budget | presupuesto | a spending plan',
].join('\n')

export function QuickImportModal({ open, onClose, onImport }: QuickImportModalProps) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)

  const parsed = parseQuickImport(text)

  const handleImport = async () => {
    if (parsed.length === 0 || busy) return
    setBusy(true)
    try {
      await onImport(parsed)
      setText('')
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      title="Importador rápido"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={handleImport} disabled={parsed.length === 0 || busy}>
            Importar {parsed.length > 0 ? `(${parsed.length})` : ''}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-slate-400">
          Una palabra por línea con el formato{' '}
          <code className="rounded bg-slate-800 px-1 py-0.5 text-slate-200">
            palabra | traducción | definición
          </code>
          . La definición es opcional.
        </p>
        <Textarea
          rows={8}
          value={text}
          placeholder={PLACEHOLDER}
          onChange={(e) => setText(e.target.value)}
        />
        <p className="text-xs text-slate-500">
          {parsed.length} palabra{parsed.length === 1 ? '' : 's'} válida
          {parsed.length === 1 ? '' : 's'} detectada{parsed.length === 1 ? '' : 's'}.
        </p>
      </div>
    </Modal>
  )
}
