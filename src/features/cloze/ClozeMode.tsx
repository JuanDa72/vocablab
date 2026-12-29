/**
 * Modo Rellenar Frase (cloze).
 *
 * Picks a word (reusing the pure `pickWord` helper, optionally difficult-first),
 * fetches a cloze sentence via `aiService` (stored example → backend AI →
 * local template) and shows the sentence with a `_____` blank plus one input.
 *
 * The answer check reuses `checkEnglish` from the listening validator (the hidden
 * word is English). Each answer records an SM-2 review through `updateWord`
 * (correct → high quality, wrong → low quality), keeping mastery consistent with
 * `getMasteryState`.
 *
 * Score/streak live in component state (no persistence), like ListeningMode.
 *
 * Data flow / oxlint note: the active word is derived (not stored) the same way
 * ListeningMode does it, so there is no derive-then-setState loop. The ONE effect
 * here performs a genuine async side effect (fetching a sentence for the current
 * word) with an `active` guard; it is keyed to the word id and does not set state
 * derived from props/state in the render path.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Eye, Lightbulb, PencilLine, RefreshCw, RotateCw, Sparkles, X } from 'lucide-react'
import { Button, Card, Input } from '../../components/ui'
import { useWords } from '../../lib/hooks/useWords'
import { useRound } from '../../lib/hooks/useRound'
import { pickWord } from '../../lib/weightedPick'
import { reviewCorrect, reviewWrong, getMasteryState } from '../../lib/srs'
import { MasteryBadge } from '../vocabulary/masteryBadge'
import { checkEnglish } from '../listening/validate'
import type { WordEntry } from '../../types'
import { generateClozeSentence, type ClozeSentence } from './aiService'
import { makeCloze, BLANK } from './clozeText'

const SOURCE_LABEL: Record<ClozeSentence['source'], string> = {
  stored: 'ejemplo guardado',
  ai: 'IA',
  template: 'plantilla',
}

export function ClozeMode() {
  const { words, loading, error, updateWord } = useWords()
  const round = useRound(words)

  const [prioritizeDifficult, setPrioritizeDifficult] = useState(false)
  const [preferAI, setPreferAI] = useState(false)
  const [selected, setSelected] = useState<WordEntry | null>(null)
  const [cloze, setCloze] = useState<ClozeSentence | null>(null)
  const [fetching, setFetching] = useState(false)
  const [answer, setAnswer] = useState('')
  const [result, setResult] = useState<boolean | null>(null)
  const [hintLevel, setHintLevel] = useState(0)
  const [score, setScore] = useState({ correct: 0, total: 0, streak: 0 })
  // Bumped to force a re-fetch of the sentence for the SAME word (the Regenerar
  // button), so the user can ask Gemini for another sentence.
  const [regenToken, setRegenToken] = useState(0)

  const ready = !loading && !error && round.remaining.length > 0

  // Derive the active word: an explicit pick once the user advances, otherwise a
  // stable first pick from the words still in play. Mirrors ListeningMode so we
  // never setState-to-derive in an effect.
  const firstPick = useMemo(
    () => (ready ? pickWord(round.remaining, prioritizeDifficult) : null),
    [ready, round.remaining, prioritizeDifficult],
  )
  const current = selected ?? firstPick

  // Fetch a cloze sentence whenever the active word changes OR the user asks to
  // regenerate. This is a real async side effect (network/template), guarded so
  // a late response for a stale word is ignored. The cloze result is set only in
  // the async callback, so no derived state is set synchronously in the effect.
  useEffect(() => {
    if (!current) return
    let active = true
    // A regeneration (regenToken > 0 for this word) always prefers AI so the
    // user gets a fresh Gemini sentence rather than the same stored example.
    const wantAI = preferAI || regenToken > 0
    Promise.resolve()
      .then(() => {
        if (active) setFetching(true)
        return generateClozeSentence(current, { preferAI: wantAI })
      })
      .then((c) => {
        if (active) setCloze(c)
      })
      .finally(() => {
        if (active) setFetching(false)
      })
    return () => {
      active = false
    }
  }, [current, preferAI, regenToken])

  // The prompt (sentence with the blank) and the exact answer word.
  const clozeText = useMemo(() => {
    if (!cloze) return null
    return makeCloze(cloze.sentence, cloze.blankWord, current?.english)
  }, [cloze, current?.english])

  const canCheck = Boolean(current) && !fetching && clozeText !== null && answer.trim() !== ''

  const check = useCallback(() => {
    if (!current || !clozeText) return
    // Pin the current word so feedback survives it leaving `remaining`.
    setSelected(current)
    const ok = checkEnglish(answer, clozeText.answer)
    setResult(ok)
    setScore((s) => ({
      correct: s.correct + (ok ? 1 : 0),
      total: s.total + 1,
      streak: ok ? s.streak + 1 : 0,
    }))
    const nextStats = ok ? reviewCorrect(current.stats) : reviewWrong(current.stats)
    void updateWord(current.id, { stats: nextStats })
    if (ok) round.retire(current.id)
  }, [current, clozeText, answer, updateWord, round])

  const nextWord = useCallback(() => {
    const word = pickWord(round.remaining, prioritizeDifficult)
    setSelected(word)
    setAnswer('')
    setResult(null)
    setHintLevel(0)
    setRegenToken(0)
  }, [round.remaining, prioritizeDifficult])

  // Ask for another sentence for the SAME word (prefers AI). Clears any answer.
  const regenerate = useCallback(() => {
    setAnswer('')
    setResult(null)
    setHintLevel(0)
    setRegenToken((t) => t + 1)
  }, [])

  const hint = useCallback(() => setHintLevel((l) => Math.min(l + 1, 2)), [])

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
          <PencilLine size={32} />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-slate-100">Nada que rellenar todavía</h2>
          <p className="mx-auto max-w-sm text-sm text-slate-400">
            Añade palabras en la pestaña <strong>Vocabulario</strong> para completar frases.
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
          <Sparkles size={32} />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-slate-100">¡Ronda completada!</h2>
          <p className="mx-auto max-w-sm text-sm text-slate-400">
            Completaste las {round.total} palabras de esta ronda. Acertaste{' '}
            <strong className="text-slate-200">{score.correct}</strong> de {score.total}.
          </p>
        </div>
        <Button onClick={round.reset} leftIcon={<RefreshCw size={18} />}>
          Reiniciar ronda
        </Button>
      </motion.div>
    )
  }

  // First-letter hint on the answer word.
  const firstLetter = clozeText?.answer ? clozeText.answer.charAt(0).toUpperCase() : ''

  return (
    <div className="flex flex-col gap-5">
      <Card className="flex flex-col gap-4">
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
              <input
                type="checkbox"
                checked={prioritizeDifficult}
                onChange={(e) => setPrioritizeDifficult(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-slate-800 accent-indigo-500"
              />
              Priorizar palabras difíciles
            </label>
            <label
              className="flex cursor-pointer items-center gap-2 text-sm text-slate-300"
              title="Genera la frase con IA aunque la palabra ya tenga un ejemplo guardado"
            >
              <input
                type="checkbox"
                checked={preferAI}
                onChange={(e) => setPreferAI(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-slate-800 accent-indigo-500"
              />
              Preferir frases de IA
            </label>
          </div>
          <span className="flex items-center gap-3 text-xs text-slate-400">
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

        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>
            Aciertos: <strong className="text-slate-200">{score.correct}</strong> / {score.total}
          </span>
          {current && <MasteryBadge state={getMasteryState(current)} />}
        </div>

        <div className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900/50 px-5 py-6 text-center">
          {fetching || !clozeText || !cloze ? (
            <p className="flex items-center gap-2 text-sm text-slate-500">
              <RefreshCw size={16} className="animate-spin" /> Generando frase…
            </p>
          ) : (
            <>
              <p className="text-lg leading-relaxed text-slate-100">{clozeText.prompt}</p>
              {cloze.source === 'template' ? (
                <span className="text-[11px] uppercase tracking-wide text-amber-400">
                  Fuente: plantilla · la IA no respondió, pulsa Regenerar
                </span>
              ) : (
                <span className="text-[11px] uppercase tracking-wide text-slate-600">
                  Fuente: {SOURCE_LABEL[cloze.source]}
                </span>
              )}
            </>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <Input
                label={`Escribe la palabra que falta (${BLANK})`}
                name="cloze-answer"
                value={answer}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                disabled={result !== null || !clozeText || fetching}
                onChange={(e) => setAnswer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && canCheck && result === null) check()
                }}
              />
            </div>
            {result !== null && (
              <span className="mt-5" role="img" aria-label={result ? 'Correcto' : 'Incorrecto'}>
                {result ? (
                  <Check size={20} className="text-emerald-400" />
                ) : (
                  <X size={20} className="text-red-400" />
                )}
              </span>
            )}
          </div>

          {result === false && clozeText && (
            <span className="text-xs text-slate-400" role="status" aria-live="polite">
              Correcto: <strong className="text-emerald-300">{clozeText.answer}</strong>
            </span>
          )}

          {/* Progressive hints: 1) Spanish translation, 2) first letter. */}
          {result === null && hintLevel >= 1 && current && (
            <span className="text-xs text-indigo-300">
              Pista: significa <strong>{current.spanish}</strong>
            </span>
          )}
          {result === null && hintLevel >= 2 && firstLetter && (
            <span className="text-xs text-indigo-300">
              Empieza por <strong>{firstLetter}</strong>…
            </span>
          )}
        </div>

        {result !== null && current?.definition && (
          <p className="text-center text-xs text-slate-400">{current.definition}</p>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2 border-t border-slate-800 pt-3">
          {result === null ? (
            <>
              <Button onClick={check} disabled={!canCheck} leftIcon={<Check size={18} />}>
                Comprobar
              </Button>
              <Button
                variant="secondary"
                onClick={hint}
                disabled={hintLevel >= 2 || fetching || !clozeText}
                leftIcon={<Lightbulb size={18} />}
                title="Primero muestra la traducción, luego la primera letra"
              >
                {hintLevel === 0 ? 'Pista' : hintLevel === 1 ? 'Otra pista' : 'Sin más pistas'}
              </Button>
              <Button
                variant="ghost"
                onClick={regenerate}
                disabled={fetching || !current}
                leftIcon={<RotateCw size={18} />}
                title="Pide otra frase a la IA para esta palabra"
              >
                Regenerar
              </Button>
            </>
          ) : (
            <Button onClick={nextWord} leftIcon={<RefreshCw size={18} />}>
              Siguiente
            </Button>
          )}
        </div>

        {result === true && (
          <p
            className="flex items-center justify-center gap-1 text-center text-xs text-emerald-300"
            role="status"
            aria-live="polite"
          >
            <Eye size={12} /> ¡Correcto! La palabra se retiró de la ronda.
          </p>
        )}
      </Card>
    </div>
  )
}
