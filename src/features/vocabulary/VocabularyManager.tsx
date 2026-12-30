import { useMemo, useRef, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import {
  Download,
  FileDown,
  FileUp,
  ListPlus,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import { Badge, Button, Card, Input } from '../../components/ui'
import type { MasteryState, WordEntry } from '../../types'
import { useWords } from '../../lib/hooks/useWords'
import { getMasteryState, MASTERY_STATES } from '../../lib/srs'
import {
  fromCSV,
  fromJSON,
  toCSV,
  toJSON,
} from '../../lib/ioFormats'
import { dateStamp, downloadTextFile, readFileAsText } from '../../lib/fileDownload'
import { WordRow } from './WordRow'
import { WordFormModal } from './WordFormModal'
import { QuickImportModal } from './QuickImportModal'

type MasteryFilter = MasteryState | 'Todos'

export function VocabularyManager() {
  const {
    words,
    loading,
    error,
    addWord,
    updateWord,
    removeWord,
    bulkAddInputs,
    importEntries,
    clearAll,
  } = useWords()

  const [query, setQuery] = useState('')
  const [tagFilter, setTagFilter] = useState<string | null>(null)
  const [masteryFilter, setMasteryFilter] = useState<MasteryFilter>('Todos')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<WordEntry | null>(null)
  const [quickOpen, setQuickOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const jsonInputRef = useRef<HTMLInputElement>(null)
  const csvInputRef = useRef<HTMLInputElement>(null)

  const allTags = useMemo(() => {
    const set = new Set<string>()
    for (const w of words) for (const t of w.tags) set.add(t)
    return [...set].sort((a, b) => a.localeCompare(b))
  }, [words])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return words.filter((w) => {
      if (tagFilter && !w.tags.includes(tagFilter)) return false
      if (masteryFilter !== 'Todos' && getMasteryState(w) !== masteryFilter) return false
      if (q) {
        const haystack = `${w.english} ${w.spanish} ${w.definition ?? ''} ${w.tags.join(' ')}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [words, query, tagFilter, masteryFilter])

  const flash = (message: string) => {
    setNotice(message)
    window.setTimeout(() => setNotice(null), 3500)
  }

  // ----- CRUD handlers -----
  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }
  const openEdit = (word: WordEntry) => {
    setEditing(word)
    setFormOpen(true)
  }
  const handleDelete = async (word: WordEntry) => {
    const ok = window.confirm(`¿Eliminar "${word.english}"? Esta acción no se puede deshacer.`)
    if (!ok) return
    await removeWord(word.id)
  }

  const handleClearAll = async () => {
    if (words.length === 0) return
    const ok = window.confirm(
      `¿Eliminar TODAS las ${words.length} palabras del vocabulario?\n\n` +
        'Esta acción no se puede deshacer. Si quieres conservarlas, exporta primero a JSON.',
    )
    if (!ok) return
    await clearAll()
    flash('Se eliminaron todas las palabras. (Las de ejemplo volverán al recargar la página.)')
  }

  // ----- Export -----
  const handleExportJSON = () => {
    downloadTextFile(`vocablab-${dateStamp()}.json`, toJSON(words), 'application/json')
  }
  const handleExportCSV = () => {
    downloadTextFile(`vocablab-${dateStamp()}.csv`, toCSV(words), 'text/csv')
  }

  // ----- Import -----
  const handleImportFile = async (
    file: File | undefined,
    parse: (text: string) => WordEntry[],
  ) => {
    if (!file) return
    try {
      const text = await readFileAsText(file)
      const entries = parse(text)
      if (entries.length === 0) {
        flash('El archivo no contenía palabras.')
        return
      }
      const replace = window.confirm(
        `Se encontraron ${entries.length} palabras.\n\nAceptar: reemplazar TODO el vocabulario.\nCancelar: combinar con el vocabulario actual.`,
      )
      await importEntries(entries, replace ? 'replace' : 'merge')
      flash(`Importadas ${entries.length} palabras (${replace ? 'reemplazo' : 'combinación'}).`)
    } catch (e) {
      flash(e instanceof Error ? e.message : 'No se pudo importar el archivo.')
    }
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button leftIcon={<Plus size={16} />} onClick={openCreate}>
            Añadir palabra
          </Button>
          <Button
            variant="secondary"
            leftIcon={<ListPlus size={16} />}
            onClick={() => setQuickOpen(true)}
          >
            Importador rápido
          </Button>
          <div className="ml-auto flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" leftIcon={<Download size={15} />} onClick={handleExportJSON}>
              JSON
            </Button>
            <Button variant="ghost" size="sm" leftIcon={<FileDown size={15} />} onClick={handleExportCSV}>
              CSV
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<Upload size={15} />}
              onClick={() => jsonInputRef.current?.click()}
            >
              Importar JSON
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<FileUp size={15} />}
              onClick={() => csvInputRef.current?.click()}
            >
              Importar CSV
            </Button>
            <Button
              variant="danger"
              size="sm"
              leftIcon={<Trash2 size={15} />}
              onClick={handleClearAll}
              disabled={words.length === 0}
              title="Eliminar todas las palabras del vocabulario"
            >
              Eliminar todas
            </Button>
          </div>
        </div>

        {/* Search + mastery filter */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <Input
              className="pl-9"
              placeholder="Buscar por inglés, español, definición o etiqueta…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-1.5" role="group" aria-label="Filtrar por dominio">
            {(['Todos', ...MASTERY_STATES] as MasteryFilter[]).map((state) => (
              <button
                key={state}
                type="button"
                aria-pressed={masteryFilter === state}
                onClick={() => setMasteryFilter(state)}
                className={
                  'rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ' +
                  'focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 ' +
                  (masteryFilter === state
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-400 hover:text-slate-200')
                }
              >
                {state}
              </button>
            ))}
          </div>
        </div>

        {/* Tag filter */}
        {allTags.length > 0 && (
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filtrar por etiqueta"
          >
            <button
              type="button"
              aria-pressed={tagFilter === null}
              onClick={() => setTagFilter(null)}
              className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
            >
              <Badge tone={tagFilter === null ? 'indigo' : 'slate'}>Todas las etiquetas</Badge>
            </button>
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                aria-pressed={tag === tagFilter}
                onClick={() => setTagFilter(tag === tagFilter ? null : tag)}
                className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
              >
                <Badge tone={tag === tagFilter ? 'indigo' : 'slate'}>#{tag}</Badge>
              </button>
            ))}
          </div>
        )}
      </Card>

      {notice && (
        <div className="rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-4 py-2 text-sm text-indigo-200">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-200">
          {error}
        </div>
      )}

      {/* List */}
      <div className="flex items-center justify-between px-1 text-sm text-slate-400">
        <span>
          {filtered.length} de {words.length} palabra{words.length === 1 ? '' : 's'}
        </span>
      </div>

      {loading ? (
        <p className="px-1 text-sm text-slate-500">Cargando vocabulario…</p>
      ) : filtered.length === 0 ? (
        <Card className="py-12 text-center text-sm text-slate-400">
          {words.length === 0
            ? 'Aún no hay palabras. Añade la primera o usa el importador rápido.'
            : 'Ninguna palabra coincide con los filtros.'}
        </Card>
      ) : (
        <div className="space-y-2">
          <AnimatePresence initial={false}>
            {filtered.map((word) => (
              <WordRow key={word.id} word={word} onEdit={openEdit} onDelete={handleDelete} />
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Modals */}
      <WordFormModal
        open={formOpen}
        editing={editing}
        onClose={() => setFormOpen(false)}
        onSubmit={async (values) => {
          if (editing) {
            await updateWord(editing.id, {
              english: values.english,
              spanish: values.spanish,
              definition: values.definition,
              tags: values.tags ?? [],
            })
          } else {
            await addWord(values)
          }
        }}
      />
      <QuickImportModal
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        onImport={async (inputs) => {
          const n = await bulkAddInputs(inputs)
          flash(`Añadidas ${n} palabras.`)
          return n
        }}
      />

      {/* Hidden file inputs */}
      <input
        ref={jsonInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          void handleImportFile(e.target.files?.[0], fromJSON)
          e.target.value = ''
        }}
      />
      <input
        ref={csvInputRef}
        type="file"
        accept="text/csv,.csv"
        className="hidden"
        onChange={(e) => {
          void handleImportFile(e.target.files?.[0], fromCSV)
          e.target.value = ''
        }}
      />
    </div>
  )
}
