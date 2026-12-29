/**
 * Modo Escucha / Dictado Bilingüe.
 *
 * Plays an English word aloud (shared speech service) and asks the user to type
 * both the English spelling and the Spanish translation. Validation is tolerant
 * to case, whitespace and (for Spanish) missing accents — see ./validate.ts.
 *
 * Session score/streak lives in component state only (no persistence). Word
 * selection reuses the pure `pickWord` helper (uniform here, kept simple).
 */
import { useCallback, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Ear, Eye, EyeOff, PartyPopper, RefreshCw, RotateCcw, Turtle, Volume2, X } from 'lucide-react'
import { Button, Card, Input } from '../../components/ui'
import { useWords } from '../../lib/hooks/useWords'
import { useSpeech } from '../../lib/hooks/useSpeech'
import { useRound } from '../../lib/hooks/useRound'
import { pickWord } from '../../lib/weightedPick'
import type { WordEntry } from '../../types'
import { checkEnglish, checkSpanish } from './validate'

interface Result {
  englishOk: boolean
  spanishOk: boolean
}

export function ListeningMode() {
  const { words, loading, error } = useWords()
  const { isSupported, speak, speakSlow } = useSpeech()
  const round = useRound(words)

  const [selected, setSelected] = useState<WordEntry | null>(null)
  const [englishInput, setEnglishInput] = useState('')
  const [spanishInput, setSpanishInput] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [score, setScore] = useState({ correct: 0, total: 0, streak: 0 })
  // Hidden by default so the English words in the list can't be used to cheat;
  // the user reveals it only when they need to manage which words are active.
  const [showList, setShowList] = useState(false)

  const ready = !loading && !error && round.remaining.length > 0

  // Derive the active word: an explicit pick if the user advanced, otherwise a
  // stable first pick from the words still in play. Avoids setState-in-effect.
  const firstPick = useMemo(
    () => (ready ? pickWord(round.remaining, false) : null),
    [ready, round.remaining],
  )
  const current = selected ?? firstPick

  const nextWord = useCallback(() => {
    const word = pickWord(round.remaining, false)
    setSelected(word)
    setEnglishInput('')
    setSpanishInput('')
    setResult(null)
    if (word && isSupported) speak(word.english)
  }, [round.remaining, isSupported, speak])

  const canCheck = useMemo(
    () => Boolean(current) && englishInput.trim() !== '' && spanishInput.trim() !== '',
    [current, englishInput, spanishInput],
  )

  const check = () => {
    if (!current) return
    // Pin the current word so feedback stays on it even after it's retired
    // from `remaining` (which would otherwise change the derived `firstPick`).
    setSelected(current)
    const englishOk = checkEnglish(englishInput, current.english)
    const spanishOk = checkSpanish(spanishInput, current.spanish)
    setResult({ englishOk, spanishOk })
    const bothOk = englishOk && spanishOk
    setScore((s) => ({
      correct: s.correct + (bothOk ? 1 : 0),
      total: s.total + 1,
      streak: bothOk ? s.streak + 1 : 0,
    }))
    // Correct on both fields: retire the word automatically so it drops out of
    // the active list. It stays shown now (as `selected`) until "Siguiente".
    if (bothOk) round.retire(current.id)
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
          <Ear size={32} />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-slate-100">Nada que escuchar todavía</h2>
          <p className="mx-auto max-w-sm text-sm text-slate-400">
            Añade palabras en la pestaña <strong>Vocabulario</strong> para empezar el dictado.
          </p>
        </div>
      </motion.div>
    )
  }

  if (round.finished) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-16 text-center"
      >
        <div className="rounded-full bg-emerald-500/10 p-4 text-emerald-400">
          <PartyPopper size={32} />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-slate-100">¡Ronda completada!</h2>
          <p className="mx-auto max-w-sm text-sm text-slate-400">
            Retiraste las {round.total} palabras de esta ronda. Durante la sesión acertaste{' '}
            <strong className="text-slate-200">{score.correct}</strong> de {score.total}.
          </p>
        </div>
        <Button onClick={round.reset} leftIcon={<RotateCcw size={18} />}>
          Reiniciar ronda
        </Button>
      </motion.div>
    )
  }

  return (
    <div className={showList ? 'grid gap-5 lg:grid-cols-[1fr_320px]' : 'flex flex-col gap-5'}>
      <Card className="flex flex-col gap-4">
        <div className="flex items-center justify-end">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowList((v) => !v)}
            leftIcon={showList ? <EyeOff size={16} /> : <Eye size={16} />}
            title={
              showList
                ? 'Ocultar la lista de palabras'
                : 'Mostrar la lista de palabras (contiene las respuestas en inglés)'
            }
          >
            {showList ? 'Ocultar lista' : 'Mostrar lista'}
          </Button>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>
            Aciertos: <strong className="text-slate-200">{score.correct}</strong> / {score.total}
          </span>
          <span className="flex items-center gap-3">
            {round.retiredCount > 0 && (
              <span>
                Retiradas: <strong className="text-slate-300">{round.retiredCount}</strong>/
                {round.total}
              </span>
            )}
            <span>
              Racha: <strong className="text-emerald-300">{score.streak}</strong>
            </span>
          </span>
        </div>

        <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/50 py-6">
          <p className="text-sm text-slate-400">Escucha y escribe lo que oyes</p>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => current && speak(current.english)}
              disabled={!isSupported || !current}
              leftIcon={<Volume2 size={18} />}
              title={isSupported ? 'Repetir' : 'Audio no disponible'}
            >
              Repetir
            </Button>
            <Button
              variant="secondary"
              onClick={() => current && speakSlow(current.english)}
              disabled={!isSupported || !current}
              leftIcon={<Turtle size={18} />}
              title={isSupported ? 'Lento (0.75x)' : 'Audio no disponible'}
            >
              Lento (0.75x)
            </Button>
          </div>
          {!isSupported && (
            <p className="max-w-xs text-center text-xs text-amber-300">
              Tu navegador no admite síntesis de voz. Puedes seguir practicando con la palabra
              revelada al comprobar.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <FieldWithFeedback
            label="Palabra en inglés"
            name="listening-english"
            value={englishInput}
            onChange={setEnglishInput}
            status={result ? result.englishOk : null}
            reveal={result && !result.englishOk ? current?.english : undefined}
            onEnter={canCheck && !result ? check : undefined}
          />
          <FieldWithFeedback
            label="Traducción en español"
            name="listening-spanish"
            value={spanishInput}
            onChange={setSpanishInput}
            status={result ? result.spanishOk : null}
            reveal={result && !result.spanishOk ? current?.spanish : undefined}
            onEnter={canCheck && !result ? check : undefined}
          />
        </div>

        {result && current?.definition && (
          <p className="text-center text-xs text-slate-400">{current.definition}</p>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2 border-t border-slate-800 pt-3">
          {!result ? (
            <Button onClick={check} disabled={!canCheck} leftIcon={<Check size={18} />}>
              Comprobar
            </Button>
          ) : (
            <Button onClick={nextWord} leftIcon={<RefreshCw size={18} />}>
              Siguiente
            </Button>
          )}
        </div>
        {result && (result.englishOk && result.spanishOk) && (
          <p className="text-center text-xs text-emerald-300" role="status" aria-live="polite">
            ¡Correcto! La palabra se retiró de la lista de activas.
          </p>
        )}
      </Card>

      {showList && (
        <WordListPanel
          words={words}
          retiredIds={round.retiredIds}
          currentId={current?.id}
          onToggle={round.toggle}
          onReset={round.reset}
        />
      )}
    </div>
  )
}

interface WordListPanelProps {
  words: WordEntry[]
  retiredIds: ReadonlySet<string>
  currentId: string | undefined
  onToggle: (id: string) => void
  onReset: () => void
}

/**
 * Side panel listing every word. A checked box = active (can appear in the
 * dictation); unchecking retires it. Words answered correctly are retired
 * automatically and show up unchecked here.
 */
function WordListPanel({ words, retiredIds, currentId, onToggle, onReset }: WordListPanelProps) {
  const activeCount = words.length - retiredIds.size
  return (
    <Card className="flex max-h-[70vh] flex-col gap-3 lg:sticky lg:top-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-200">Palabras activas</h3>
        <span className="text-xs text-slate-500">
          {activeCount}/{words.length}
        </span>
      </div>
      <p className="text-xs text-slate-500">
        Desmarca una palabra para que no vuelva a salir. Las que aciertas se retiran solas.
      </p>
      <ul className="flex flex-1 flex-col gap-1 overflow-y-auto pr-1">
        {words.map((w) => {
          const retired = retiredIds.has(w.id)
          const isCurrent = w.id === currentId
          return (
            <li key={w.id}>
              <label
                className={
                  'flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors ' +
                  (isCurrent ? 'bg-indigo-500/10 ' : 'hover:bg-slate-800/60 ')
                }
              >
                <input
                  type="checkbox"
                  checked={!retired}
                  onChange={() => onToggle(w.id)}
                  className="h-4 w-4 rounded border-slate-600 bg-slate-800 accent-indigo-500"
                />
                <span
                  className={
                    'flex-1 truncate ' +
                    (retired ? 'text-slate-600 line-through' : 'text-slate-200')
                  }
                  title={`${w.english} — ${w.spanish}`}
                >
                  {w.english}
                </span>
                {isCurrent && <span className="text-[10px] text-indigo-300">actual</span>}
              </label>
            </li>
          )
        })}
      </ul>
      {retiredIds.size > 0 && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onReset}
          leftIcon={<RotateCcw size={14} />}
          className="justify-center"
        >
          Reactivar todas
        </Button>
      )}
    </Card>
  )
}

interface FieldWithFeedbackProps {
  label: string
  name: string
  value: string
  onChange: (value: string) => void
  /** null = not checked yet, true = correct, false = incorrect. */
  status: boolean | null
  /** Correct answer to reveal when the field was wrong. */
  reveal?: string
  /** Called on Enter when provided (lets the user check without reaching the mouse). */
  onEnter?: () => void
}

function FieldWithFeedback({
  label,
  name,
  value,
  onChange,
  status,
  reveal,
  onEnter,
}: FieldWithFeedbackProps) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <Input
            label={label}
            name={name}
            value={value}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            disabled={status !== null}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && onEnter) onEnter()
            }}
          />
        </div>
        {status !== null && (
          <span className="mt-5" role="img" aria-label={status ? 'Correcto' : 'Incorrecto'}>
            {status ? (
              <Check size={20} className="text-emerald-400" />
            ) : (
              <X size={20} className="text-red-400" />
            )}
          </span>
        )}
      </div>
      {status === false && reveal && (
        <span className="text-xs text-slate-400" role="status" aria-live="polite">
          Correcto: <strong className="text-emerald-300">{reveal}</strong>
        </span>
      )}
    </div>
  )
}
