/**
 * Web Speech API text-to-speech service (pure service layer, no React).
 *
 * Wraps `window.speechSynthesis` for the English vocabulary in VocabLab. Both the
 * roulette and listening modes speak English words through here, so the voice
 * selection and rate handling live in one reusable place.
 *
 * Known quirks handled here:
 * - `getVoices()` is often empty on first call and only populated after the
 *   `voiceschanged` event fires. We subscribe to it and cache the latest list.
 * - Some browsers have no speech synthesis at all; callers check `isSupported()`
 *   and disable audio controls instead of crashing.
 */

/** Normal and slow playback rates used across modes. */
export const NORMAL_RATE = 1.0
export const SLOW_RATE = 0.75

export interface SpeakOptions {
  /** Playback rate; defaults to NORMAL_RATE. Clamped to the SpeechSynthesis range. */
  rate?: number
}

/** True when the browser exposes a usable speech synthesis engine. */
export function isSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

/** Only English voices are relevant for an English→Spanish vocabulary trainer. */
function isEnglishVoice(voice: SpeechSynthesisVoice): boolean {
  const lang = voice.lang.toLowerCase()
  return lang === 'en-us' || lang === 'en-gb' || lang.startsWith('en-') || lang === 'en'
}

/** Module-level cache of the available English voices, refreshed on voiceschanged. */
let englishVoices: SpeechSynthesisVoice[] = []
/** Listeners notified whenever the voice list changes (so a hook can re-render). */
const voiceListeners = new Set<(voices: SpeechSynthesisVoice[]) => void>()

function refreshVoices(): void {
  if (!isSupported()) return
  const all = window.speechSynthesis.getVoices()
  englishVoices = all.filter(isEnglishVoice)
  for (const listener of voiceListeners) listener(englishVoices)
}

// Populate the cache now (may be empty) and again when the engine reports voices.
if (isSupported()) {
  refreshVoices()
  window.speechSynthesis.addEventListener('voiceschanged', refreshVoices)
}

/** The current list of English voices (en-US / en-GB preferred). */
export function getEnglishVoices(): SpeechSynthesisVoice[] {
  // Trigger a refresh in case voices loaded after module init but before a listener ran.
  if (englishVoices.length === 0) refreshVoices()
  return englishVoices
}

/**
 * Subscribe to voice-list changes. Returns an unsubscribe function. Useful for a
 * React hook that wants to re-render once the browser finishes loading voices.
 * The listener is called immediately with the current list if voices are already
 * available, so a subscriber never misses voices that loaded before it subscribed.
 */
export function onVoicesChanged(listener: (voices: SpeechSynthesisVoice[]) => void): () => void {
  voiceListeners.add(listener)
  const current = getEnglishVoices()
  if (current.length > 0) listener(current)
  return () => {
    voiceListeners.delete(listener)
  }
}

/**
 * Pick a sensible default English voice: prefer a local (offline) en-US voice,
 * then any en-US, then any en-GB, then the first English voice available.
 */
export function pickDefaultVoice(voices: SpeechSynthesisVoice[] = getEnglishVoices()): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null
  const byLang = (lang: string, localOnly: boolean) =>
    voices.find((v) => v.lang.toLowerCase() === lang && (!localOnly || v.localService))
  return (
    byLang('en-us', true) ??
    byLang('en-us', false) ??
    byLang('en-gb', true) ??
    byLang('en-gb', false) ??
    voices[0] ??
    null
  )
}

function clampRate(rate: number): number {
  // SpeechSynthesisUtterance.rate valid range is 0.1–10; keep it sane.
  if (Number.isNaN(rate)) return NORMAL_RATE
  return Math.min(Math.max(rate, 0.1), 4)
}

/** Stop any in-progress speech. Safe to call when unsupported. */
export function cancel(): void {
  if (!isSupported()) return
  window.speechSynthesis.cancel()
}

/**
 * Speak `text` in English. Cancels any pending utterance first so rapid taps
 * (e.g. "Repetir") don't queue up. Resolves when the utterance ends (or rejects
 * on error / when unsupported).
 */
export function speak(text: string, options: SpeakOptions = {}): Promise<void> {
  if (!isSupported()) return Promise.reject(new Error('Speech synthesis no disponible'))
  const trimmed = text.trim()
  if (!trimmed) return Promise.resolve()

  return new Promise<void>((resolve, reject) => {
    const synth = window.speechSynthesis
    synth.cancel()

    const utterance = new SpeechSynthesisUtterance(trimmed)
    const voice = pickDefaultVoice()
    if (voice) {
      utterance.voice = voice
      utterance.lang = voice.lang
    } else {
      utterance.lang = 'en-US'
    }
    utterance.rate = clampRate(options.rate ?? NORMAL_RATE)

    utterance.onend = () => resolve()
    utterance.onerror = (event) => {
      // "interrupted"/"canceled" happen on a normal cancel(); treat as a soft stop.
      if (event.error === 'interrupted' || event.error === 'canceled') {
        resolve()
      } else {
        reject(new Error(`Speech error: ${event.error}`))
      }
    }

    synth.speak(utterance)
  })
}
