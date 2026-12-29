/**
 * Vercel serverless function: GET /api/health
 * Liveness probe. Works even without an API key configured.
 */
export default function handler(_req, res) {
  return res.status(200).json({ ok: true })
}
