/**
 * Vercel serverless function: POST /api/generate-sentence
 *
 * Production counterpart of server/index.js. Vercel auto-exposes every file in
 * this `api/` folder as an endpoint, so this becomes `/api/generate-sentence`
 * (the same path the frontend already calls, and the same path the Vite dev
 * proxy forwards to the local Express server during development).
 *
 * The Gemini API key is read from `process.env.GEMINI_API_KEY`, set in the
 * Vercel project settings (Environment Variables) — it is NEVER shipped to the
 * browser. With no key configured, this responds 503 so the frontend falls back
 * to stored sentences / local templates and the mode keeps working.
 *
 * Node 18+ runtime on Vercel provides a global `fetch`.
 */

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
const GEMINI_TIMEOUT_MS = 30_000
/** Retry once on 503 (model overloaded) — it's usually transient. */
const RETRY_ON_503 = 1
const RETRY_DELAY_MS = 800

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

/** Read and JSON-parse the request body (Vercel may pass it raw or parsed). */
async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  if (typeof req.body === 'string' && req.body.trim()) {
    try {
      return JSON.parse(req.body)
    } catch {
      return null
    }
  }
  // Fallback: read the stream.
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const raw = Buffer.concat(chunks).toString('utf8').trim()
  if (!raw) return {}
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed.' })
  }

  const body = await readJsonBody(req)
  if (body === null) {
    return res.status(400).json({ error: 'Invalid request body.' })
  }

  const word = typeof body.word === 'string' ? body.word.trim() : ''
  if (!word) {
    return res.status(400).json({ error: 'Field "word" (non-empty string) is required.' })
  }
  const spanish = typeof body.spanish === 'string' ? body.spanish.trim() : undefined
  const definition = typeof body.definition === 'string' ? body.definition.trim() : undefined

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return res
      .status(503)
      .json({ error: 'GEMINI_API_KEY is not configured on the server. Falling back client-side.' })
  }

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent` +
    `?key=${encodeURIComponent(apiKey)}`

  const payload = {
    contents: [{ parts: [{ text: buildPrompt({ word, spanish, definition }) }] }],
    generationConfig: { temperature: 0.9, maxOutputTokens: 200 },
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS)

  try {
    let upstream
    // Retry on 503 (model overloaded), which is the common transient failure.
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
      // 503 → tell the client it's a transient overload (so it can suggest retry).
      const status = upstream.status === 503 ? 503 : 502
      return res.status(status).json({
        error: `Gemini request failed (${upstream.status}).`,
        detail: detail.slice(0, 500),
      })
    }

    const data = await upstream.json()
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text
    const result = parseGeminiReply(text)
    return res.status(200).json(result)
  } catch (err) {
    const aborted = err instanceof Error && err.name === 'AbortError'
    return res.status(aborted ? 504 : 502).json({
      error: aborted ? 'Gemini request timed out.' : 'Could not generate a sentence.',
      detail: err instanceof Error ? err.message : String(err),
    })
  } finally {
    clearTimeout(timeout)
  }
}
