/**
 * VocabLab backend — a minimal Express proxy that keeps the Gemini API key
 * server-side so it is never shipped to the browser.
 *
 * The frontend only ever talks to this server (through the Vite dev proxy at
 * `/api/*`). The key lives in `server/.env` (git-ignored, never committed) and
 * is read from `process.env.GEMINI_API_KEY`. When no key is configured the
 * generate endpoint responds 503 so the frontend can fall back to stored
 * sentences / local templates and the mode keeps working offline.
 *
 * Node 22+ is assumed: global `fetch` is used to call Gemini (no node-fetch).
 * Run with:  node --env-file=.env index.js   (see package.json "start").
 */
import express from 'express'
import cors from 'cors'

const app = express()

const PORT = Number(process.env.PORT) || 8787
// A current free-tier model. `gemini-3.5-flash-lite` is fast, cheap and good
// enough for one-sentence generation. Swap via GEMINI_MODEL if a newer model
// is available to your key (run GET /v1beta/models to list them).
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
// Request timeout for the upstream Gemini call.
const GEMINI_TIMEOUT_MS = 30_000
// Retry once on 503 (model overloaded) — usually transient.
const RETRY_ON_503 = 1
const RETRY_DELAY_MS = 800

app.use(cors()) // dev-friendly: allow the Vite dev origin (and the proxy).
app.use(express.json({ limit: '32kb' }))

/** Liveness probe. Works even without an API key. */
app.get('/api/health', (_req, res) => {
  res.json({ ok: true })
})

/**
 * Build the Gemini prompt. We ask for exactly one natural English sentence that
 * uses `word` once, in a form a learner could fill into a blank, plus the exact
 * surface form used (so the frontend can blank that precise token).
 */
function buildPrompt({ word, spanish, definition }) {
  const hints = []
  if (spanish) hints.push(`Spanish translation: "${spanish}".`)
  if (definition) hints.push(`Definition: "${definition}".`)
  return [
    'You create fill-in-the-blank practice sentences for an English learner.',
    `Target word: "${word}".`,
    ...hints,
    '',
    'Write ONE natural, everyday English sentence (8-16 words) that uses the',
    'target word exactly once, in a form a learner could guess and type into a',
    'blank. Prefer the base/dictionary form of the word when it reads naturally.',
    '',
    'Respond with ONLY a JSON object, no markdown, of the exact shape:',
    '{"sentence": "<the full sentence>", "blankWord": "<the exact surface form of the target word as it appears in the sentence>"}',
  ].join('\n')
}

/**
 * Extract and validate the {sentence, blankWord} object from Gemini's reply.
 * Gemini sometimes wraps JSON in ```json fences or extra prose, so we locate
 * the first JSON object. Throws if nothing usable is found.
 */
function parseGeminiReply(text) {
  if (typeof text !== 'string' || text.trim() === '') {
    throw new Error('Empty response from Gemini.')
  }
  const match = text.match(/\{[\s\S]*\}/)
  if (!match) throw new Error('No JSON object found in Gemini response.')
  let parsed
  try {
    parsed = JSON.parse(match[0])
  } catch {
    throw new Error('Gemini response was not valid JSON.')
  }
  const sentence = typeof parsed.sentence === 'string' ? parsed.sentence.trim() : ''
  const blankWord = typeof parsed.blankWord === 'string' ? parsed.blankWord.trim() : ''
  if (!sentence || !blankWord) {
    throw new Error('Gemini response missing sentence or blankWord.')
  }
  return { sentence, blankWord }
}

/**
 * POST /api/generate-sentence
 * Body: { word: string, spanish?: string, definition?: string }
 * Returns: { sentence: string, blankWord: string }
 */
app.post('/api/generate-sentence', async (req, res) => {
  const body = req.body ?? {}
  const word = typeof body.word === 'string' ? body.word.trim() : ''
  if (!word) {
    return res.status(400).json({ error: 'Field "word" (non-empty string) is required.' })
  }
  const spanish = typeof body.spanish === 'string' ? body.spanish.trim() : undefined
  const definition = typeof body.definition === 'string' ? body.definition.trim() : undefined

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    // No key configured: tell the frontend to fall back. 503 = not available.
    return res
      .status(503)
      .json({ error: 'GEMINI_API_KEY is not configured on the server. Falling back client-side.' })
  }

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent` +
    `?key=${encodeURIComponent(apiKey)}`

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS)

  const payload = {
    contents: [{ parts: [{ text: buildPrompt({ word, spanish, definition }) }] }],
    generationConfig: { temperature: 0.9, maxOutputTokens: 200 },
  }

  try {
    let upstream
    // Retry on 503 (model overloaded), the common transient failure.
    for (let attempt = 0; ; attempt++) {
      upstream = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify(payload),
      })
      if (upstream.status === 503 && attempt < RETRY_ON_503) {
        await new Promise((r) => setTimeout(r, RETRY_DELAY_MS))
        continue
      }
      break
    }

    if (!upstream.ok) {
      const detail = await upstream.text().catch(() => '')
      const status = upstream.status === 503 ? 503 : 502
      return res.status(status).json({
        error: `Gemini request failed (${upstream.status}).`,
        detail: detail.slice(0, 500),
      })
    }

    const data = await upstream.json()
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text
    const result = parseGeminiReply(text)
    return res.json(result)
  } catch (err) {
    const aborted = err instanceof Error && err.name === 'AbortError'
    return res.status(aborted ? 504 : 502).json({
      error: aborted ? 'Gemini request timed out.' : 'Could not generate a sentence.',
      detail: err instanceof Error ? err.message : String(err),
    })
  } finally {
    clearTimeout(timeout)
  }
})

// JSON body parse errors (malformed request) must not crash the process.
app.use((err, _req, res, _next) => {
  if (err) return res.status(400).json({ error: 'Invalid request body.' })
  return res.status(500).json({ error: 'Unexpected server error.' })
})

app.listen(PORT, () => {
  const keyState = process.env.GEMINI_API_KEY ? 'configured' : 'MISSING (frontend will fall back)'
  console.log(`VocabLab server listening on http://localhost:${PORT} — GEMINI_API_KEY ${keyState}`)
})
